"""تخزين دائم في PostgreSQL (Neon المجاني أو أي Postgres).

يُفعَّل تلقائيًا عند وجود DATABASE_URL بصيغة postgres:// أو postgresql://
في متغيرات بيئة Render. بدونه ترجع اللعبة للتخزين بالملفات كما كانت.

الحسابات والأصدقاء والجلسات تُحفظ في جدول kv_store واحد، فلا تضيع
عند إعادة النشر أو إعادة تشغيل الخادم.
"""

import asyncio
import json
import logging
import os
import threading
from typing import List, Optional

logger = logging.getLogger("persistent_storage")


def _normalize_url(url: str) -> str:
    url = url.strip()
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    return url


class PostgresKVStorage:
    """نفس واجهة مزودات التخزين في main.py: save/load/delete/list_keys/exists/clear."""

    def __init__(self, url: Optional[str] = None):
        import psycopg2  # موجود أصلًا في requirements.txt

        self._psycopg2 = psycopg2
        self.url = _normalize_url(url or os.environ["DATABASE_URL"])
        self._lock = threading.Lock()
        self._conn = None
        self._pool = None
        try:
            from psycopg2 import pool as _pgpool
            # تجميعة اتصالات: طلبات الأصدقاء والشات ما تنتظر بعضها على اتصال واحد
            self._pool = _pgpool.ThreadedConnectionPool(1, 6, self.url, connect_timeout=15)
        except Exception as e:
            logger.warning(f"Postgres pool unavailable, single connection: {e}")
        self._ensure_table()

    # ---------- اتصال ----------
    def _connect(self):
        if self._conn is None or self._conn.closed:
            self._conn = self._psycopg2.connect(self.url, connect_timeout=15)
            self._conn.autocommit = True
        return self._conn

    def _run(self, fn):
        """تنفيذ متزامن مع إعادة اتصال واحدة عند انقطاع الاتصال (نوم Neon)."""
        if self._pool is not None:
            conn = self._pool.getconn()
            try:
                conn.autocommit = True
                result = fn(conn)
            except Exception:
                try:
                    self._pool.putconn(conn, close=True)
                except Exception:
                    pass
                conn = self._pool.getconn()
                try:
                    conn.autocommit = True
                    return fn(conn)
                finally:
                    self._pool.putconn(conn)
            self._pool.putconn(conn)
            return result
        with self._lock:
            try:
                return fn(self._connect())
            except Exception:
                try:
                    if self._conn is not None:
                        self._conn.close()
                except Exception:
                    pass
                self._conn = None
                return fn(self._connect())

    def _ensure_table(self):
        def _create(conn):
            with conn.cursor() as cur:
                cur.execute(
                    "CREATE TABLE IF NOT EXISTS kv_store ("
                    "key TEXT PRIMARY KEY, "
                    "data JSONB NOT NULL, "
                    "updated_at TIMESTAMPTZ NOT NULL DEFAULT now())"
                )

        self._run(_create)
        logger.info("PostgresKVStorage ready (durable storage enabled)")

    # ---------- عمليات متزامنة ----------
    def _save_sync(self, key: str, data: dict) -> bool:
        def _op(conn):
            with conn.cursor() as cur:
                cur.execute(
                    "INSERT INTO kv_store (key, data, updated_at) VALUES (%s, %s::jsonb, now()) "
                    "ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = now()",
                    (key, json.dumps(data, ensure_ascii=False)),
                )
            return True

        return self._run(_op)

    def _load_sync(self, key: str) -> Optional[dict]:
        def _op(conn):
            with conn.cursor() as cur:
                cur.execute("SELECT data FROM kv_store WHERE key = %s", (key,))
                row = cur.fetchone()
                return row[0] if row else None

        return self._run(_op)

    def _load_many_sync(self, keys):
        keys = [k for k in dict.fromkeys(keys or []) if k]
        if not keys:
            return {}
        def _op(conn):
            with conn.cursor() as cur:
                cur.execute("SELECT key, data FROM kv_store WHERE key = ANY(%s)", (keys,))
                return {r[0]: r[1] for r in cur.fetchall()}
        return self._run(_op)

    def _delete_sync(self, key: str) -> bool:
        def _op(conn):
            with conn.cursor() as cur:
                cur.execute("DELETE FROM kv_store WHERE key = %s", (key,))
                return cur.rowcount > 0

        return self._run(_op)

    def _list_sync(self, pattern: str) -> List[str]:
        like = pattern.replace("*", "%")

        def _op(conn):
            with conn.cursor() as cur:
                # النمط العام يستبعد الحسابات والفهارس حتى لا تُستعاد كجلسات،
                # أما نمط صريح مثل ACCT-* فيرجع كما طُلب (بحث الأصدقاء والصدارة)
                if pattern == "*":
                    cur.execute(
                        "SELECT key FROM kv_store WHERE key NOT LIKE 'ACCT-%' "
                        "AND key NOT LIKE 'PLAYERID-%' AND key NOT LIKE 'ROOMS-%'"
                    )
                else:
                    cur.execute("SELECT key FROM kv_store WHERE key LIKE %s", (like,))
                return [r[0] for r in cur.fetchall()]

        return self._run(_op)

    def _exists_sync(self, key: str) -> bool:
        def _op(conn):
            with conn.cursor() as cur:
                cur.execute("SELECT 1 FROM kv_store WHERE key = %s", (key,))
                return cur.fetchone() is not None

        return self._run(_op)

    def _clear_sync(self) -> bool:
        def _op(conn):
            with conn.cursor() as cur:
                cur.execute("DELETE FROM kv_store")
            return True

        return self._run(_op)

    # ---------- الواجهة غير المتزامنة ----------
    async def save(self, key: str, data: dict) -> bool:
        try:
            return await asyncio.to_thread(self._save_sync, key, data)
        except Exception as e:
            logger.error(f"Postgres save failed for {key}: {e}")
            return False

    async def load(self, key: str) -> Optional[dict]:
        try:
            return await asyncio.to_thread(self._load_sync, key)
        except Exception as e:
            logger.error(f"Postgres load failed for {key}: {e}")
            return None

    async def load_many(self, keys):
        try:
            return await asyncio.to_thread(self._load_many_sync, list(keys or []))
        except Exception as e:
            logger.error(f"Postgres load_many failed: {e}")
            return {}

    async def delete(self, key: str) -> bool:
        try:
            return await asyncio.to_thread(self._delete_sync, key)
        except Exception as e:
            logger.error(f"Postgres delete failed for {key}: {e}")
            return False

    async def list_keys(self, pattern: str = "*") -> List[str]:
        try:
            return await asyncio.to_thread(self._list_sync, pattern)
        except Exception:
            return []

    async def exists(self, key: str) -> bool:
        try:
            return await asyncio.to_thread(self._exists_sync, key)
        except Exception:
            return False

    async def clear(self) -> bool:
        try:
            return await asyncio.to_thread(self._clear_sync)
        except Exception:
            return False
