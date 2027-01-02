"""
OSM FUT Dual Battle - Main Application Server (Ultimate Extended Edition)
==========================================================================
FastAPI Application Entry Point with Advanced Features & Unified Room/WS Sync

الميزات المتكاملة والإضافات:
- نظام تخزين مؤقت ودائم متكامل (JSON files + Redis optional) مع استعادة تلقائية
- توحيد كامل لحالة الغرف والجلسات بين REST API واتصالات WebSocket
- نظام إنشاء الغرف والانضمام عبر كود الغرفة (Room Code Normalization & Validation)
- مسار تاريخ المباريات مع ترقيم الصفحات والتصفية والفرز
- WebSocket محسّن مع heartbeat، وإعادة الاتصال التلقائي، وبث آمن ضد تضارب الطلبات
- دعم JWT للمصادقة (اختياري)
- مراقبة شاملة للأداء والموارد ونقاط فحص النظام (/api/metrics, /api/diagnostics)
- توثيق API موسع مع أمثلة
- إدارة متقدمة للجلسات (حذف فردي وبالجملة، تنظيف الجلسات المنتهية، إحصائيات)
- معالجة أخطاء محسنة مع رموز خطأ مخصصة وتتبع الطلبات (X-Request-ID)
- تكامل كامل مع الراوترات الأصلية (players, websocket)
- دعم تحميل والوصول للملفات الثابتة
- نظام إشعارات فوري عبر WebSocket لجميع أطراف الغرفة
- تكوين مرن عبر متغيرات البيئة
- تشخيص ذاتي شامل عند بدء التشغيل
"""

import os
import sys
import time
import json
import logging
import platform
import traceback
import asyncio
import hashlib
import uuid
import shutil
import pickle
import base64
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, Optional, List, Union, Tuple
from contextlib import asynccontextmanager
from collections import defaultdict, OrderedDict
from functools import wraps
from pathlib import Path

from fastapi import (
    FastAPI, Request, Response, status, HTTPException,
    Path as FastPath, Query, WebSocket, WebSocketDisconnect,
    Depends, BackgroundTasks, UploadFile, File, Form
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse, HTMLResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from pydantic import BaseModel, Field
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint

# محاولة استيراد redis (اختياري)
try:
    import redis.asyncio as redis
    REDIS_AVAILABLE = True
except ImportError:
    REDIS_AVAILABLE = False

# ==================== استيراد الراوترات الأصلية ====================
try:
    from app.api import players, websocket
    ROUTERS_AVAILABLE = True
except ImportError as e:
    logging.getLogger("main").error(
        "Failed to import original routers (players, websocket): %s", e
    )
    players = None
    websocket = None
    ROUTERS_AVAILABLE = False

try:
    from app.utils.constants import CORS_ORIGINS
except ImportError:
    CORS_ORIGINS = [
        origin.strip().rstrip("/")
        for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
        if origin.strip()
    ] or ["*"]

# ==================== استيراد نظام المزاد ====================
try:
    from app.game.auction import (
        OSMDualBattle,
        AUCTION_POSITIONS,
        POSITION_DISPLAY,
        normalize_room_code,
    )
    GAME_AVAILABLE = True
except Exception:
    try:
        from .game.auction import (
            OSMDualBattle,
            AUCTION_POSITIONS,
            POSITION_DISPLAY,
            normalize_room_code,
        )
        GAME_AVAILABLE = True
    except Exception:
        try:
            from app.game.auction import OSMDualBattle, AUCTION_POSITIONS, POSITION_DISPLAY

            def normalize_room_code(code: Optional[str]) -> str:
                return str(code).strip().upper() if code else ""

            GAME_AVAILABLE = True
        except Exception as e:
            GAME_AVAILABLE = False
            try:
                logging.getLogger("main").error("FATAL: auction module not found: %s", e)
            except Exception:
                pass
            print("FATAL: auction module not found. System cannot start.")
            sys.exit(1)

# تطبيق إصلاح دور البوت غير الحاجب صراحة عند بدء التشغيل (idempotent، والملف باقٍ)
try:
    from app.game.auction_monkeypatch import apply_patch as _apply_bot_patch
    _apply_bot_patch(OSMDualBattle)
except Exception as _patch_error:
    logging.getLogger("main").warning("auction monkeypatch not applied: %s", _patch_error)


def public_state(state, viewer=None):
    """نسخة آمنة للواجهة: الاسم والصورة والمركز يظهرون، والقوة مخفية حتى المحاكاة."""
    import copy as _copy
    if not isinstance(state, dict):
        return state
    s = _copy.deepcopy(state)
    # بطاقات الجولات القادمة لا تتسرب: مراكزها فقط
    pool = s.pop("auction_pool", []) or []
    s["remaining_positions"] = [c.get("position") for c in pool[s.get("current_round", 0):]]
    # نتيجة المحاكاة تكشف القوة عمدًا بعد النهاية، فلا تُجرَّد
    match_result = s.pop("match_result", None)
    def _strip(obj):
        if isinstance(obj, dict):
            for k in ("ovr", "rating", "boost", "tier", "replacement_tier", "luck_roll", "weaker_by", "replacement_capped", "skills", "category"):
                obj.pop(k, None)
            for v in obj.values():
                _strip(v)
        elif isinstance(obj, list):
            for v in obj:
                _strip(v)
    _strip(s)
    # الميزانية مخفية للإثارة: تظهر لراعيها فقط، والبث المشترك بلا ميزانيات
    for pid, pl in (s.get("players") or {}).items():
        if isinstance(pl, dict) and pid != viewer:
            pl.pop("budget", None)
    if match_result is not None:
        def _strip_skills(obj):
            if isinstance(obj, dict):
                for _k in ("skills", "tier", "replacement_tier", "category"):
                    obj.pop(_k, None)
                for v in obj.values():
                    _strip_skills(v)
            elif isinstance(obj, list):
                for v in obj:
                    _strip_skills(v)
        _strip_skills(match_result)
        s["match_result"] = match_result
    # مؤقت واحد من الخادم، وواقف أثناء تفكير البوت/المعالجة
    import time as _t
    s["server_now"] = _t.time()
    deadline = s.get("round_deadline")
    if s.get("timer_paused") or s.get("bot_thinking") or not deadline:
        s["seconds_left"] = s.get("timer")
    else:
        s["seconds_left"] = max(0, round(deadline - s["server_now"], 1))
    return s


def public_match_result(result):
    """نسخة نتيجة المحاكاة للواجهة: المهارات المخفية لا تغادر الخادم أبدًا."""
    import copy as _copy
    r = _copy.deepcopy(result)
    def _strip(obj):
        if isinstance(obj, dict):
            for _k in ("skills", "tier", "replacement_tier", "category"):
                obj.pop(_k, None)
            for v in obj.values():
                _strip(v)
        elif isinstance(obj, list):
            for v in obj:
                _strip(v)
    _strip(r)
    return r

# ==================== إعداد التسجيل المتقدم ====================
LOG_FORMAT = (
    "%(asctime)s | %(levelname)-8s | %(name)-30s | "
    "%(funcName)-25s | %(message)s"
)
LOG_DATE_FORMAT = "%Y-%m-%d %H:%M:%S"


def setup_logging():
    """تكوين شامل لنظام التسجيل (Console + Error + Server + Performance)"""
    root_logger = logging.getLogger()
    if root_logger.handlers:
        return
    root_logger.setLevel(logging.DEBUG)

    # معالج الكونسول
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setLevel(logging.INFO)
    console_handler.setFormatter(logging.Formatter(LOG_FORMAT, LOG_DATE_FORMAT))
    root_logger.addHandler(console_handler)

    # معالج الملف للأخطاء
    error_handler = logging.FileHandler("error.log", encoding="utf-8")
    error_handler.setLevel(logging.ERROR)
    error_handler.setFormatter(logging.Formatter(LOG_FORMAT, LOG_DATE_FORMAT))
    root_logger.addHandler(error_handler)

    # معالج الملف العام
    file_handler = logging.FileHandler("server.log", encoding="utf-8")
    file_handler.setLevel(logging.DEBUG)
    file_handler.setFormatter(logging.Formatter(LOG_FORMAT, LOG_DATE_FORMAT))
    root_logger.addHandler(file_handler)

    # معالج ملف الأداء
    perf_handler = logging.FileHandler("performance.log", encoding="utf-8")
    perf_handler.setLevel(logging.INFO)
    perf_handler.setFormatter(logging.Formatter(LOG_FORMAT, LOG_DATE_FORMAT))
    perf_logger_inst = logging.getLogger("performance")
    perf_logger_inst.addHandler(perf_handler)
    perf_logger_inst.propagate = False


setup_logging()

logger = logging.getLogger("main")
error_logger = logging.getLogger("error")
perf_logger = logging.getLogger("performance")


# ==================== أدوات التشخيص المتقدمة ====================
def get_diagnostics_snapshot() -> Dict[str, Any]:
    """جمع لقطة تشخيصية كاملة لحالة الخادم والبيئة والموارد"""
    env_vars = [
        "PORT", "ENVIRONMENT", "DATABASE_URL", "REDIS_URL",
        "SECRET_KEY", "JWT_ALGORITHM", "MAX_WORKERS", "LOG_LEVEL", "CORS_ORIGINS"
    ]
    env_summary: Dict[str, str] = {}
    for var in env_vars:
        value = os.environ.get(var)
        if value:
            if var in ("PORT", "ENVIRONMENT", "JWT_ALGORITHM", "MAX_WORKERS", "LOG_LEVEL"):
                env_summary[var] = value
            else:
                env_summary[var] = "***HIDDEN***"
        else:
            env_summary[var] = "[NOT SET]"

    critical_paths = [
        ("app/game/auction.py", "Game Engine"),
        ("app/static", "Static Files"),
        ("app/api", "API Routers"),
        ("app/utils", "Utilities"),
        ("app/game", "Game Logic"),
        ("sessions", "Session Storage"),
        ("uploads", "Upload Directory"),
    ]
    paths_summary = []
    for path, desc in critical_paths:
        full = os.path.join(os.getcwd(), path)
        exists = os.path.exists(full)
        item_count = None
        if exists and os.path.isdir(full):
            try:
                item_count = len(os.listdir(full))
            except Exception:
                item_count = None
        paths_summary.append({
            "path": path,
            "description": desc,
            "exists": exists,
            "items": item_count,
        })

    resources: Dict[str, Any] = {"available": False}
    try:
        import psutil
        mem = psutil.virtual_memory()
        disk = psutil.disk_usage(os.getcwd())
        resources = {
            "available": True,
            "cpu_percent": psutil.cpu_percent(interval=0.1),
            "memory_percent": mem.percent,
            "memory_total_gb": round(mem.total / 1e9, 2),
            "disk_percent": disk.percent,
            "disk_total_gb": round(disk.total / 1e9, 2),
        }
    except ImportError:
        pass

    return {
        "platform": f"{platform.platform()} ({platform.machine()})",
        "python": sys.version,
        "working_directory": os.getcwd(),
        "environment_variables": env_summary,
        "critical_paths": paths_summary,
        "components": {
            "routers_available": ROUTERS_AVAILABLE,
            "game_available": GAME_AVAILABLE,
            "redis_available": REDIS_AVAILABLE,
        },
        "system_resources": resources,
    }


def print_extended_diagnostics():
    """طباعة تشخيصات شاملة عند إقلاع السيرفر"""
    sep = "=" * 80
    diag = get_diagnostics_snapshot()
    print(f"\n{sep}")
    print("🔍 EXTENDED SYSTEM DIAGNOSTICS")
    print(f"{sep}")
    print(f"🖥️  Platform: {diag['platform']}")
    print(f"🐍 Python: {diag['python']}")
    print(f"📁 Working Directory: {diag['working_directory']}")

    print("\n📋 Environment Variables:")
    for var, val in diag["environment_variables"].items():
        print(f"   {var}: {val}")

    print("\n📂 Critical Paths:")
    for item in diag["critical_paths"]:
        icon = "✅" if item["exists"] else "❌"
        print(f"   {icon} {item['description']}: {item['path']}")
        if item["items"] is not None:
            print(f"      Files: {item['items']} items")

    print("\n🔌 Component Status:")
    print(f"   {'✅' if ROUTERS_AVAILABLE else '❌'} Original Routers (players, websocket)")
    print(f"   {'✅' if GAME_AVAILABLE else '❌'} Game Engine (auction.py)")
    print(f"   {'✅' if REDIS_AVAILABLE else '❌'} Redis Support")

    res = diag["system_resources"]
    if res.get("available"):
        print("\n💻 System Resources:")
        print(f"   CPU: {res['cpu_percent']}%")
        print(f"   Memory: {res['memory_percent']}% used of {res['memory_total_gb']} GB")
        print(f"   Disk: {res['disk_percent']}% used of {res['disk_total_gb']} GB")
    else:
        print("\n💻 System Resources: [psutil not installed]")

    print(f"\n{sep}\n")


print_extended_diagnostics()


# ==================== نظام التخزين المتقدم ====================
class StorageProvider:
    """فئة أساسية لجميع مزودي التخزين"""

    async def save(self, key: str, data: dict) -> bool:
        raise NotImplementedError

    async def load(self, key: str) -> Optional[dict]:
        raise NotImplementedError

    async def delete(self, key: str) -> bool:
        raise NotImplementedError

    async def list_keys(self, pattern: str = "*") -> List[str]:
        raise NotImplementedError

    async def exists(self, key: str) -> bool:
        raise NotImplementedError

    async def clear(self) -> bool:
        raise NotImplementedError


class FileStorageProvider(StorageProvider):
    """تطبيق تخزين قائم على الملفات JSON"""

    def __init__(self, base_dir: str = "sessions"):
        self.base_dir = Path(base_dir)
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def _resolve_path(self, key: str) -> Path:
        safe_key = normalize_room_code(key).replace("/", "_").replace("\\", "_")
        return self.base_dir / f"{safe_key}.json"

    async def save(self, key: str, data: dict) -> bool:
        try:
            path = self._resolve_path(key)
            tmp_path = path.with_suffix(".json.tmp")
            with open(tmp_path, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
            tmp_path.replace(path)
            PERFORMANCE_METRICS["storage_operations"] += 1
            return True
        except Exception as e:
            logger.error(f"FileStorage save failed for {key}: {e}")
            return False

    async def load(self, key: str) -> Optional[dict]:
        try:
            path = self._resolve_path(key)
            if not path.exists():
                return None
            with open(path, "r", encoding="utf-8") as f:
                PERFORMANCE_METRICS["storage_operations"] += 1
                return json.load(f)
        except Exception as e:
            logger.error(f"FileStorage load failed for {key}: {e}")
            return None

    async def delete(self, key: str) -> bool:
        try:
            path = self._resolve_path(key)
            if path.exists():
                path.unlink()
                PERFORMANCE_METRICS["storage_operations"] += 1
                return True
            return False
        except Exception as e:
            logger.error(f"FileStorage delete failed for {key}: {e}")
            return False

    async def list_keys(self, pattern: str = "*") -> List[str]:
        try:
            return [f.stem for f in self.base_dir.glob(f"{pattern}.json")]
        except Exception:
            return []

    async def exists(self, key: str) -> bool:
        return self._resolve_path(key).exists()

    async def clear(self) -> bool:
        try:
            for f in self.base_dir.glob("*.json"):
                f.unlink()
            return True
        except Exception:
            return False


class RedisStorageProvider(StorageProvider):
    """تطبيق تخزين قائم على Redis (اختياري)"""

    def __init__(self, url: str = None):
        if not REDIS_AVAILABLE:
            raise RuntimeError("redis not installed")
        self.redis = redis.from_url(url or os.environ.get("REDIS_URL", "redis://localhost"))

    async def save(self, key: str, data: dict) -> bool:
        try:
            clean_key = normalize_room_code(key)
            await self.redis.set(clean_key, json.dumps(data, ensure_ascii=False))
            PERFORMANCE_METRICS["storage_operations"] += 1
            return True
        except Exception as e:
            logger.error(f"Redis save failed for {key}: {e}")
            return False

    async def load(self, key: str) -> Optional[dict]:
        try:
            clean_key = normalize_room_code(key)
            raw = await self.redis.get(clean_key)
            PERFORMANCE_METRICS["storage_operations"] += 1
            return json.loads(raw) if raw else None
        except Exception as e:
            logger.error(f"Redis load failed for {key}: {e}")
            return None

    async def delete(self, key: str) -> bool:
        try:
            clean_key = normalize_room_code(key)
            PERFORMANCE_METRICS["storage_operations"] += 1
            return await self.redis.delete(clean_key) > 0
        except Exception:
            return False

    async def list_keys(self, pattern: str = "*") -> List[str]:
        try:
            return [k.decode() for k in await self.redis.keys(pattern)]
        except Exception:
            return []

    async def exists(self, key: str) -> bool:
        try:
            clean_key = normalize_room_code(key)
            return await self.redis.exists(clean_key) > 0
        except Exception:
            return False

    async def clear(self) -> bool:
        try:
            await self.redis.flushdb()
            return True
        except Exception:
            return False


def get_storage_provider() -> StorageProvider:
    """اختيار مزود التخزين المناسب بناءً على الإعدادات.

    الأولوية: PostgreSQL دائم (DATABASE_URL) حتى لا تضيع الحسابات
    والأصدقاء عند إعادة النشر، ثم Redis، ثم الملفات.
    """
    db_url = os.environ.get("DATABASE_URL", "")
    if db_url.startswith(("postgres://", "postgresql://")):
        try:
            from app.persistent_storage import PostgresKVStorage
            return PostgresKVStorage(db_url)
        except Exception as e:
            logger.warning(f"Falling back from Postgres storage because it failed: {e}")
    if REDIS_AVAILABLE and os.environ.get("REDIS_URL"):
        try:
            return RedisStorageProvider()
        except Exception as e:
            logger.warning(f"Falling back to FileStorageProvider because Redis failed: {e}")
    return FileStorageProvider()


storage = get_storage_provider()

# ==================== إعدادات الخادم ومقاييس الأداء ====================
SERVER_INFO = {
    "application": "OSM FUT Dual Battle",
    "version": "2.4.0-extended-unified",
    "environment": os.environ.get("ENVIRONMENT", "development"),
    "python_version": sys.version,
    "platform": platform.platform(),
    "start_time": None,
    "requests_processed": 0,
    "errors_encountered": 0,
    "websocket_connections": 0,
}

PERFORMANCE_METRICS = {
    "total_requests": 0,
    "total_errors": 0,
    "endpoints": {},
    "websocket_messages": 0,
    "active_sessions": 0,
    "completed_sessions": 0,
    "storage_operations": 0,
    "api_calls": defaultdict(int),
}

# ==================== نظام اللعبة الرئيسي الموحد ====================
game = OSMDualBattle()
match_history_store: List[Dict[str, Any]] = []


async def ensure_session_loaded(session_id: str) -> Optional[Dict[str, Any]]:
    """البحث عن الجلسة في الذاكرة أو استرجاعها من التخزين الدائم وتوحيد مفتاحها"""
    clean_id = normalize_room_code(session_id)
    if not clean_id:
        return None
    session = game.get_session(clean_id)
    if session:
        return session
    stored = await storage.load(clean_id)
    if stored and isinstance(stored, dict):
        game.sessions[clean_id] = stored
        return stored
    return None


def sync_session_metrics():
    """تحديث عدادات الجلسات النشطة والمكتملة في المقاييس"""
    active = sum(1 for s in game.sessions.values() if s.get("status") != "finished")
    completed = sum(1 for s in game.sessions.values() if s.get("status") == "finished")
    PERFORMANCE_METRICS["active_sessions"] = active
    PERFORMANCE_METRICS["completed_sessions"] = completed


# ==================== WebSocket Manager المتقدم ====================
class AdvancedWebSocketManager:
    """مدير اتصالات WebSocket موحد مع أقفال تزامن ونبضات قلب وإعادة اتصال"""

    def __init__(self):
        self.connections: Dict[str, List[WebSocket]] = defaultdict(list)
        self.socket_meta: Dict[WebSocket, Dict[str, Optional[str]]] = {}
        self.player_sockets: Dict[Tuple[str, str], WebSocket] = {}
        self.heartbeat_task: Optional[asyncio.Task] = None
        self.reconnect_tokens: Dict[str, str] = {}
        self._lock = asyncio.Lock()

    async def connect(self, session_id: str, websocket: WebSocket, player_id: Optional[str] = None):
        clean_id = normalize_room_code(session_id)
        await websocket.accept()
        async with self._lock:
            self.connections[clean_id].append(websocket)
            self.socket_meta[websocket] = {"session_id": clean_id, "player_id": player_id}
            if player_id:
                self.player_sockets[(clean_id, player_id)] = websocket
            SERVER_INFO["websocket_connections"] = self._count_all()
            token = hashlib.sha256(f"{clean_id}:{time.time()}".encode()).hexdigest()[:12]
            self.reconnect_tokens[clean_id] = token

        await websocket.send_json({
            "type": "connected",
            "session": clean_id,
            "session_id": clean_id,
            "room_code": clean_id,
            "player_id": player_id,
            "token": token,
            "timestamp": time.time(),
        })

    async def register_player(self, session_id: str, websocket: WebSocket, player_id: str):
        clean_id = normalize_room_code(session_id)
        async with self._lock:
            if websocket in self.socket_meta:
                self.socket_meta[websocket]["player_id"] = player_id
            self.player_sockets[(clean_id, player_id)] = websocket

    async def disconnect(self, session_id: str, websocket: WebSocket, reason: str = ""):
        clean_id = normalize_room_code(session_id)
        async with self._lock:
            if websocket in self.connections.get(clean_id, []):
                self.connections[clean_id].remove(websocket)
            meta = self.socket_meta.pop(websocket, None)
            if meta and meta.get("player_id"):
                key = (clean_id, meta["player_id"])
                if self.player_sockets.get(key) is websocket:
                    del self.player_sockets[key]
            SERVER_INFO["websocket_connections"] = self._count_all()
            if clean_id in self.connections and not self.connections[clean_id]:
                del self.connections[clean_id]
                self.reconnect_tokens.pop(clean_id, None)
        if reason:
            logger.debug(f"WebSocket disconnected [{clean_id}] reason={reason}")

    async def broadcast(self, session_id: str, message: dict):
        clean_id = normalize_room_code(session_id)
        async with self._lock:
            sockets_snapshot = list(self.connections.get(clean_id, []))

        stale: List[WebSocket] = []
        for ws in sockets_snapshot:
            try:
                await ws.send_json(message)
                PERFORMANCE_METRICS["websocket_messages"] += 1
            except Exception:
                stale.append(ws)

        for ws in stale:
            await self.disconnect(clean_id, ws, reason="broadcast_send_failed")

    async def send_to_player(self, session_id: str, player_id: str, message: dict):
        clean_id = normalize_room_code(session_id)
        async with self._lock:
            target_ws = self.player_sockets.get((clean_id, player_id))

        if target_ws is not None:
            try:
                await target_ws.send_json(message)
                PERFORMANCE_METRICS["websocket_messages"] += 1
                return
            except Exception:
                await self.disconnect(clean_id, target_ws, reason="direct_send_failed")

        await self.broadcast(clean_id, message)

    def _count_all(self) -> int:
        return sum(len(v) for v in self.connections.values())

    async def start_heartbeat(self, interval: int = 30):
        while True:
            await asyncio.sleep(interval)
            async with self._lock:
                session_ids = list(self.connections.keys())

            for session_id in session_ids:
                async with self._lock:
                    sockets_snapshot = list(self.connections.get(session_id, []))
                stale: List[WebSocket] = []
                for ws in sockets_snapshot:
                    try:
                        await ws.send_json({"type": "ping", "timestamp": time.time()})
                    except Exception:
                        stale.append(ws)
                for ws in stale:
                    await self.disconnect(session_id, ws, reason="heartbeat_timeout")

    async def get_session_info(self, session_id: str) -> dict:
        clean_id = normalize_room_code(session_id)
        async with self._lock:
            conns = self.connections.get(clean_id, [])
            connected_players = [
                self.socket_meta[ws].get("player_id")
                for ws in conns
                if ws in self.socket_meta and self.socket_meta[ws].get("player_id")
            ]
            return {
                "session_id": clean_id,
                "connections": len(conns),
                "connected_players": connected_players,
                "token": self.reconnect_tokens.get(clean_id, None),
            }


ws_manager = AdvancedWebSocketManager()


# ==================== نماذج البيانات (Pydantic Models) ====================
class BidRequest(BaseModel):
    player_id: str = Field(..., description="معرف اللاعب")
    amount: float = Field(..., gt=0, description="مبلغ العرض (أكبر من صفر)")


class SkipRequest(BaseModel):
    player_id: str = Field(..., description="معرف اللاعب")


class EmojiRequest(BaseModel):
    player_id: str = Field(..., description="معرف اللاعب")
    emoji: str = Field(..., description="الإيموجي المرسل")


class CreateSessionRequest(BaseModel):
    player_id: str = Field(..., description="معرف اللاعب المضيف")
    session_id: Optional[str] = Field(None, description="كود غرفة اختياري ثابت للاعبين")
    vs_bot: Optional[bool] = Field(False, description="اللعب ضد البوت أم انتظار لاعب حقيقي")
    bot_name: Optional[str] = Field("Goat_Bot", description="اسم البوت")
    bot_difficulty: Optional[str] = Field("normal", description="مستوى صعوبة البوت: easy/normal/hard")


class JoinSessionRequest(BaseModel):
    room_code: Optional[str] = Field(None, description="كود الغرفة المراد الانضمام إليها")
    session_id: Optional[str] = Field(None, description="معرف الجلسة البديل")
    player_id: str = Field(..., description="معرف اللاعب المنضم")


class BulkDeleteRequest(BaseModel):
    session_ids: List[str] = Field(default_factory=list, description="قائمة معرفات الجلسات للحذف")
    only_finished: bool = Field(False, description="حذف الجلسات المنتهية فقط")


# ==================== مساعدات الأمان ====================
security = HTTPBearer(auto_error=False)


async def verify_auth(credentials: HTTPAuthorizationCredentials = Depends(security)):
    if credentials:
        pass
    return True


# ==================== دورة حياة التطبيق ====================
@asynccontextmanager
async def lifespan(app: FastAPI):
    startup_start = time.time()
    logger.info("=" * 60)
    logger.info("🎮 OSM FUT Dual Battle Server Starting...")
    SERVER_INFO["start_time"] = datetime.now(timezone.utc)

    # استعادة الجلسات من التخزين الدائم
    try:
        keys = await storage.list_keys()
        restored = 0
        for key in keys:
            if key.startswith(("ACCT-", "PLAYERID-", "ROOMS-")):
                continue
            data = await storage.load(key)
            if data and isinstance(data, dict):
                clean_id = normalize_room_code(data.get("session_id") or key)
                if clean_id:
                    game.sessions[clean_id] = data
                    restored += 1
        sync_session_metrics()
        logger.info(f"✅ Restored {restored} sessions from storage")
    except Exception as e:
        logger.error(f"Session restoration error: {e}")

    # بدء مهمة نبضات القلب للـ WebSocket
    heartbeat_task = asyncio.create_task(ws_manager.start_heartbeat())

    startup_duration = time.time() - startup_start
    logger.info(f"✅ Server initialized in {startup_duration:.2f}s")
    logger.info("=" * 60)

    yield

    # إيقاف الخادم وحفظ الحالة
    logger.info("🛑 Server shutting down...")
    heartbeat_task.cancel()
    try:
        await heartbeat_task
    except asyncio.CancelledError:
        pass

    saved_count = 0
    for session_id, session_data in list(game.sessions.items()):
        if await storage.save(session_id, session_data):
            saved_count += 1

    logger.info(f"💾 Saved {saved_count} sessions. Shutdown complete.")


# ==================== إنشاء التطبيق ====================
app = FastAPI(
    title="OSM FUT Dual Battle API",
    description="⚔️ نظام المزاد والمباريات المتكامل - واجهة برمجة تطبيقات متطورة",
    version="2.4.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

# ==================== Middleware ====================
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID", "X-Response-Time", "X-Server-Version"],
)

class _NoGzipStreamMiddleware(GZipMiddleware):
    """GZip يجمّع بث SSE في مخزنه ولا يفرّغه، فتصل الرسائل متأخرة جدًا.
    البث اللحظي يمر بلا ضغط، وبقية الردود مضغوطة كما هي."""
    async def __call__(self, scope, receive, send):
        if scope.get("type") == "http" and scope.get("path", "").endswith("/stream"):
            await self.app(scope, receive, send)
            return
        await super().__call__(scope, receive, send)

app.add_middleware(_NoGzipStreamMiddleware, minimum_size=1000)

if SERVER_INFO["environment"] == "production":
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["*"])


@app.middleware("http")
async def global_middleware(request: Request, call_next):
    request_id = str(uuid.uuid4())[:8]
    request.state.request_id = request_id
    start = time.time()

    SERVER_INFO["requests_processed"] += 1
    PERFORMANCE_METRICS["total_requests"] += 1

    try:
        response = await call_next(request)
        process_time = time.time() - start
        path = request.url.path

        # غرف دائمة: لقطة بعد كل تعديل حتى تنجو من إعادة تشغيل الخادم
        try:
            _seg = [x for x in path.split("/") if x and x != "api"]
            _game = _seg[0] if _seg else ""
            if _game in ROOM_MODULES and request.method in ("POST", "GET"):
                from app.room_store import save_rooms as _save_rooms
                _now = time.time()
                _last = globals().setdefault("_ROOM_SAVE_AT", {})
                _force = any(x in path for x in ("/create", "/join", "/start", "/revenge", "/rematch", "/action", "/guess", "/choose"))
                if _force or _now - _last.get(_game, 0) > 2:
                    _last[_game] = _now
                    await asyncio.to_thread(_save_rooms, _game, ROOM_MODULES[_game].ROOMS)
        except Exception:
            pass
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Response-Time"] = f"{process_time:.3f}s"
        response.headers["X-Server-Version"] = SERVER_INFO["version"]
        if path not in PERFORMANCE_METRICS["endpoints"]:
            PERFORMANCE_METRICS["endpoints"][path] = {"count": 0, "total_time": 0.0, "errors": 0}
        PERFORMANCE_METRICS["endpoints"][path]["count"] += 1
        PERFORMANCE_METRICS["endpoints"][path]["total_time"] += process_time
        PERFORMANCE_METRICS["api_calls"][f"{request.method} {path}"] += 1

        if process_time > 1.0:
            perf_logger.info(f"SLOW REQUEST [{request_id}] {request.method} {path} took {process_time:.3f}s")

        return response
    except Exception as e:
        SERVER_INFO["errors_encountered"] += 1
        PERFORMANCE_METRICS["total_errors"] += 1
        path = request.url.path
        if path in PERFORMANCE_METRICS["endpoints"]:
            PERFORMANCE_METRICS["endpoints"][path]["errors"] += 1
        logger.error(f"❌ Request [{request_id}] failed: {e}")
        raise


# ==================== معالجات الأخطاء ====================
@app.exception_handler(StarletteHTTPException)
async def http_handler(request: Request, exc):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "success": False,
            "error": {"code": exc.status_code, "message": str(exc.detail)},
            "request_id": getattr(request.state, "request_id", "unknown"),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc):
    errors = [{"field": " → ".join(str(loc) for loc in e["loc"]), "message": e["msg"]} for e in exc.errors()]
    return JSONResponse(
        status_code=422,
        content={
            "success": False,
            "error": {"code": 422, "message": "فشل التحقق من المدخلات", "details": errors},
            "request_id": getattr(request.state, "request_id", "unknown"),
        },
    )


@app.exception_handler(Exception)
async def general_handler(request: Request, exc):
    error_logger.critical(f"Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error": {"code": 500, "message": "خطأ داخلي في الخادم"},
            "request_id": getattr(request.state, "request_id", "unknown"),
        },
    )


# ==================== Static Files ====================
STATIC_DIR = Path(__file__).resolve().parent / "static"
if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

# ==================== Original Routers ====================
if ROUTERS_AVAILABLE and players is not None:
    app.include_router(players.router, prefix="/api/players", tags=["Players"])
if ROUTERS_AVAILABLE and websocket is not None:
    app.include_router(websocket.router, prefix="/api/ws-legacy", tags=["WebSocket Legacy"])

# ==================== لعبة تحدي الصور ====================
ROOM_MODULES = {}
try:
    from app.picture_decode import router as picture_decode_router
    app.include_router(picture_decode_router)
except Exception as _dec_err:
    logging.getLogger("main").error("picture_decode router failed: %s", _dec_err)
try:
    from app import picture_game as _picture_module
    from app.picture_game import router as picture_router
    ROOM_MODULES["picture"] = _picture_module
    app.include_router(picture_router)
except Exception as _pic_err:  # لا توقف المزاد لو تعطلت اللعبة الجديدة
    logging.getLogger("main").error("picture_game router failed: %s", _pic_err)
try:
    from app import drawing_game as _fannia_module
    from app.drawing_game import router as fannia_router
    ROOM_MODULES["fannia"] = _fannia_module
    app.include_router(fannia_router)
except Exception as _fan_err:
    logging.getLogger("main").error("drawing_game router failed: %s", _fan_err)
try:
    from app import imposter_game as _imposter_module
    from app.imposter_game import router as imposter_router
    ROOM_MODULES["imposter"] = _imposter_module
    app.include_router(imposter_router)
except Exception as _imp_err:
    logging.getLogger("main").error("imposter_game router failed: %s", _imp_err)
try:
    from app import basta_game as _basta_module
    from app.basta_game import router as basta_router
    ROOM_MODULES["basta"] = _basta_module
    app.include_router(basta_router)
except Exception as _basta_err:
    logging.getLogger("main").error("basta_game router failed: %s", _basta_err)
try:
    from app.tahneeka_game import router as tahneeka_router
    app.include_router(tahneeka_router)
except Exception as _tah_err:
    logging.getLogger("main").error("tahneeka_game router failed: %s", _tah_err)
try:
    from app.baloot_game import router as baloot_router
    app.include_router(baloot_router)
except Exception as _bal_err:
    logging.getLogger("main").error("baloot_game router failed: %s", _bal_err)


# ==================== مسارات المراقبة والتشخيص ====================
@app.get("/", tags=["Root"])
async def root():
    return {
        "application": SERVER_INFO["application"],
        "version": SERVER_INFO["version"],
        "status": "operational",
        "active_rooms": len(game.sessions),
    }


@app.get("/health", tags=["Monitoring"])
@app.get("/api/health", tags=["Monitoring"])
async def health():
    sync_session_metrics()
    uptime = 0.0
    if SERVER_INFO["start_time"]:
        uptime = (datetime.now(timezone.utc) - SERVER_INFO["start_time"]).total_seconds()
    return {
        "status": "healthy",
        "uptime_seconds": round(uptime, 2),
        "websocket_connections": SERVER_INFO["websocket_connections"],
        "active_sessions": PERFORMANCE_METRICS["active_sessions"],
        "storage": type(storage).__name__,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/metrics", tags=["Monitoring"])
async def metrics():
    sync_session_metrics()
    return {
        "success": True,
        "server": {
            **SERVER_INFO,
            "start_time": SERVER_INFO["start_time"].isoformat() if SERVER_INFO["start_time"] else None,
        },
        "metrics": {
            **PERFORMANCE_METRICS,
            "api_calls": dict(PERFORMANCE_METRICS["api_calls"]),
        },
    }


@app.get("/api/diagnostics", tags=["Monitoring"])
async def diagnostics():
    return {
        "success": True,
        "diagnostics": get_diagnostics_snapshot(),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/ws/{session_id}/status", tags=["WebSocket"])
async def websocket_room_status(session_id: str):
    info = await ws_manager.get_session_info(session_id)
    return {"success": True, "data": info}


# ==================== مسار تاريخ المباريات ====================
@app.get("/api/matches/history", tags=["Matches"])
async def match_history(
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    sort: str = Query("desc"),
    player_id: Optional[str] = Query(None),
):
    history = list(match_history_store)
    if player_id:
        history = [
            m for m in history
            if m.get("team1_info", {}).get("player_id") == player_id
            or m.get("team2_info", {}).get("player_id") == player_id
            or player_id in m.get("match_result", {})
        ]

    reverse_sort = str(sort).lower() != "asc"
    history = sorted(history, key=lambda x: x.get("played_at", 0), reverse=reverse_sort)
    total = len(history)
    page = history[offset : offset + limit]

    return {
        "success": True,
        "data": page,
        "pagination": {
            "total": total,
            "limit": limit,
            "offset": offset,
            "has_more": (offset + limit) < total,
        },
    }


# ==================== WebSocket الموحد للغرف والمزاد ====================
@app.websocket("/api/ws/game/{session_id}/{player_id}")
@app.websocket("/api/ws/{session_id}")
@app.websocket("/ws/{session_id}")
async def ws_endpoint(websocket_conn: WebSocket, session_id: str, player_id: Optional[str] = None):
    clean_id = normalize_room_code(session_id)
    await ws_manager.connect(clean_id, websocket_conn, player_id=player_id)

    # إرسال حالة الغرفة فور الاتصال إذا كانت موجودة
    session = await ensure_session_loaded(clean_id)
    if session:
        await websocket_conn.send_json({
            "type": "state_update",
            "session_id": clean_id,
            "room_code": clean_id,
            "data": public_state(session),
        })

    try:
        while True:
            try:
                raw_data = await websocket_conn.receive_json()
            except WebSocketDisconnect:
                raise
            except Exception as parse_err:
                logger.warning(f"Invalid JSON payload on WS room={clean_id}: {parse_err}")
                await websocket_conn.send_json({
                    "type": "error",
                    "message": "تنسيق رسالة JSON غير صالح",
                })
                continue

            if not isinstance(raw_data, dict):
                await websocket_conn.send_json({
                    "type": "error",
                    "message": "يجب أن تكون الرسالة كائن JSON",
                })
                continue

            action = raw_data.get("action") or raw_data.get("type")
            action = {"place_bid": "bid", "start_auction": "start", "skip_bid": "skip",
                      "join_room": "join", "init_bot_match": "start",
                      "create_room": "join", "start_match": "match"}.get(action, action)
            msg_player_id = raw_data.get("player_id") or player_id

            if msg_player_id:
                await ws_manager.register_player(clean_id, websocket_conn, msg_player_id)

            if action == "join":
                if not msg_player_id:
                    await websocket_conn.send_json({"type": "error", "message": "معرف اللاعب مطلوب للانضمام"})
                    continue

                await ensure_session_loaded(clean_id)
                if hasattr(game, "join_session"):
                    join_res = game.join_session(clean_id, msg_player_id)
                else:
                    s = game.get_session(clean_id)
                    if not s:
                        join_res = {"success": False, "error": "الغرفة غير موجودة"}
                    else:
                        s["players"].setdefault(msg_player_id, {"budget": 160, "squad": [], "ovr": 0})
                        join_res = {"success": True, "session": s}

                if join_res.get("success"):
                    updated = join_res["session"]
                    await storage.save(clean_id, updated)
                    sync_session_metrics()
                    await ws_manager.broadcast(
                        clean_id,
                        {
                            "type": "player_joined",
                            "player_id": msg_player_id,
                            "session_id": clean_id,
                            "room_code": clean_id,
                            "data": public_state(updated),
                        },
                    )
                else:
                    await websocket_conn.send_json({
                        "type": "error",
                        "message": join_res.get("error", "تعذر الانضمام إلى الغرفة"),
                    })

            elif action == "get_state":
                state = await ensure_session_loaded(clean_id)
                if state:
                    await websocket_conn.send_json({
                        "type": "state_update",
                        "session_id": clean_id,
                        "room_code": clean_id,
                        "data": public_state(state),
                    })
                else:
                    await websocket_conn.send_json({
                        "type": "error",
                        "message": f"الغرفة ({clean_id}) غير موجودة",
                    })

            elif action == "start":
                await ensure_session_loaded(clean_id)
                result = game.start_auction(clean_id)
                if "error" in result:
                    await websocket_conn.send_json({"type": "error", "message": result["error"]})
                else:
                    state = game.get_auction_state(clean_id)
                    await storage.save(clean_id, state)
                    await ws_manager.broadcast(clean_id, {"type": "auction_started", "data": public_state(state)})

            elif action == "bid":
                if not msg_player_id:
                    await websocket_conn.send_json({"type": "error", "message": "معرف اللاعب مطلوب للمزايدة"})
                    continue
                await ensure_session_loaded(clean_id)
                try:
                    amount = float(raw_data.get("amount", 0))
                except (TypeError, ValueError):
                    await websocket_conn.send_json({"type": "error", "message": "قيمة العرض غير صالحة"})
                    continue

                result = game.place_bid(clean_id, msg_player_id, amount)
                if result.get("success"):
                    state = game.get_auction_state(clean_id)
                    await storage.save(clean_id, state)
                    await ws_manager.broadcast(clean_id, {"type": "bid_placed", "data": public_state(state)})
                else:
                    await websocket_conn.send_json({
                        "type": "error",
                        "message": result.get("result", {}).get("error", "فشل تنفيذ العرض"),
                    })

            elif action == "skip":
                if not msg_player_id:
                    await websocket_conn.send_json({"type": "error", "message": "معرف اللاعب مطلوب للتخطي"})
                    continue
                await ensure_session_loaded(clean_id)
                result = game.skip_turn(clean_id, msg_player_id)
                if result.get("success"):
                    state = game.get_auction_state(clean_id)
                    await storage.save(clean_id, state)
                    await ws_manager.broadcast(clean_id, {"type": "turn_skipped", "data": public_state(state)})
                else:
                    await websocket_conn.send_json({
                        "type": "error",
                        "message": result.get("result", {}).get("error", "فشل تخطي الدور"),
                    })

            elif action == "match":
                await ensure_session_loaded(clean_id)
                result = game.play_match(clean_id)
                await ws_manager.broadcast(clean_id, {"type": "match_result", "data": public_match_result(result)})

            elif action == "ping":
                await websocket_conn.send_json({"type": "pong", "timestamp": time.time()})

            elif action == "pong":
                pass

            else:
                await websocket_conn.send_json({
                    "type": "error",
                    "message": f"إجراء غير معروف: {action}",
                })

    except WebSocketDisconnect:
        await ws_manager.disconnect(clean_id, websocket_conn, reason="client_disconnect")
    except Exception as e:
        logger.error(f"WebSocket unexpected error in room {clean_id}: {e}")
        await ws_manager.disconnect(clean_id, websocket_conn, reason="unexpected_error")


# ==================== API الجلسات والغرف ====================
@app.post("/session", tags=["Sessions"])
@app.post("/api/session", tags=["Sessions"])
async def create_session(request: CreateSessionRequest):
    try:
        requested = normalize_room_code(request.session_id) if request.session_id else ""
        if requested:
            existing = await ensure_session_loaded(requested)
            if existing:
                if request.player_id not in existing.get("players", {}):
                    join_res = game.join_session(requested, request.player_id)
                    if not join_res.get("success"):
                        raise HTTPException(status_code=400, detail=join_res.get("error", "تعذر الانضمام"))
                    existing = join_res["session"]
                await storage.save(requested, existing)
                return {"success": True, "session_id": requested, "room_code": requested,
                        "data": public_state(existing)}
        try:
            data = game.create_session(request.player_id, vs_bot=bool(request.vs_bot), bot_difficulty=request.bot_difficulty or "normal")
        except TypeError:
            data = game.create_session(request.player_id)

        sid = requested or normalize_room_code(data.get("session_id"))
        data["session_id"] = sid
        data["room_code"] = sid
        data["created_at"] = time.time()
        game.sessions[sid] = data

        await storage.save(sid, data)
        sync_session_metrics()

        return {
            "success": True,
            "session_id": sid,
            "room_code": sid,
            "data": public_state(data),
        }
    except Exception as e:
        error_logger.error(f"Create session error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/session/join", tags=["Sessions"])
@app.post("/api/session/join", tags=["Sessions"])
async def join_session(request: JoinSessionRequest):
    raw_code = request.room_code or request.session_id
    clean_code = normalize_room_code(raw_code)
    if not clean_code:
        raise HTTPException(status_code=400, detail="يرجى إدخال كود الغرفة")

    await ensure_session_loaded(clean_code)

    if hasattr(game, "join_session"):
        result = game.join_session(clean_code, request.player_id)
    else:
        session = game.get_session(clean_code)
        if not session:
            result = {"success": False, "error": f"الغرفة ({clean_code}) غير موجودة"}
        else:
            session["players"].setdefault(request.player_id, {"budget": 160, "squad": [], "ovr": 0})
            result = {"success": True, "session": session}

    if not result.get("success"):
        raise HTTPException(status_code=400, detail=result.get("error", "تعذر الانضمام للغرفة"))

    session_data = result["session"]
    await storage.save(clean_code, session_data)
    sync_session_metrics()

    await ws_manager.broadcast(
        clean_code,
        {
            "type": "player_joined",
            "player_id": request.player_id,
            "session_id": clean_code,
            "room_code": clean_code,
            "data": public_state(session_data),
        },
    )

    return {
        "success": True,
        "session_id": clean_code,
        "room_code": clean_code,
        "data": public_state(session_data),
    }


@app.get("/sessions", tags=["Sessions"])
@app.get("/api/sessions", tags=["Sessions"])
async def list_sessions():
    active = [sid for sid, s in game.sessions.items() if s.get("status") != "finished"]
    completed = [sid for sid, s in game.sessions.items() if s.get("status") == "finished"]
    sync_session_metrics()
    return {
        "success": True,
        "data": {
            "active": active,
            "completed": completed,
            "count": len(game.sessions),
        },
    }


@app.post("/api/sessions/cleanup", tags=["Sessions"])
async def bulk_delete_sessions(payload: BulkDeleteRequest):
    deleted: List[str] = []
    if payload.only_finished:
        targets = [sid for sid, s in list(game.sessions.items()) if s.get("status") == "finished"]
    else:
        targets = [normalize_room_code(sid) for sid in payload.session_ids if sid]

    for sid in targets:
        if sid in game.sessions:
            del game.sessions[sid]
            await storage.delete(sid)
            deleted.append(sid)

    sync_session_metrics()
    return {
        "success": True,
        "deleted_count": len(deleted),
        "deleted_sessions": deleted,
    }


@app.delete("/session/{session_id}", tags=["Sessions"])
@app.delete("/api/session/{session_id}", tags=["Sessions"])
async def delete_session(session_id: str):
    clean_id = normalize_room_code(session_id)
    if clean_id in game.sessions:
        del game.sessions[clean_id]
    elif session_id in game.sessions:
        del game.sessions[session_id]
    else:
        raise HTTPException(status_code=404, detail="الجلسة غير موجودة")
    await storage.delete(clean_id)
    sync_session_metrics()
    return {"success": True, "message": "تم حذف الجلسة"}


@app.post("/session/{session_id}/start", tags=["Auction"])
@app.post("/api/session/{session_id}/start", tags=["Auction"])
async def start_auction(session_id: str):
    clean_id = normalize_room_code(session_id)
    await ensure_session_loaded(clean_id)
    result = game.start_auction(clean_id)
    if result.get("status") == "waiting":
        state = game.get_auction_state(clean_id)
        return {"success": False, "status": "waiting", "data": public_state(state)}
    if "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])
    state = game.get_auction_state(clean_id)
    await storage.save(clean_id, state)
    await ws_manager.broadcast(clean_id, {"type": "auction_started", "data": public_state(state)})
    return {"success": True, "data": public_state(state)}


@app.post("/session/{session_id}/bid", tags=["Auction"])
@app.post("/api/session/{session_id}/bid", tags=["Auction"])
async def place_bid(session_id: str, bid: BidRequest):
    clean_id = normalize_room_code(session_id)
    await ensure_session_loaded(clean_id)
    result = game.place_bid(clean_id, bid.player_id, bid.amount)
    if not result.get("success"):
        raise HTTPException(status_code=400, detail=result.get("result", {}).get("error", "فشل العرض"))
    state = game.get_auction_state(clean_id)
    await ws_manager.broadcast(clean_id, {"type": "bid_placed", "data": public_state(state)})
    await storage.save(clean_id, state)
    return {**result, "data": public_state(state)}


@app.post("/session/{session_id}/skip", tags=["Auction"])
@app.post("/api/session/{session_id}/skip", tags=["Auction"])
async def skip_turn(session_id: str, skip: SkipRequest):
    clean_id = normalize_room_code(session_id)
    await ensure_session_loaded(clean_id)
    result = game.skip_turn(clean_id, skip.player_id)
    if not result.get("success"):
        raise HTTPException(status_code=400, detail=result.get("result", {}).get("error", "فشل التخطي"))
    state = game.get_auction_state(clean_id)
    await ws_manager.broadcast(clean_id, {"type": "turn_skipped", "data": public_state(state)})
    await storage.save(clean_id, state)
    return {**public_state(result), "data": public_state(state)}


@app.post("/session/{session_id}/timeout", tags=["Auction"])
@app.post("/api/session/{session_id}/timeout", tags=["Auction"])
async def timeout_round(session_id: str):
    clean_id = normalize_room_code(session_id)
    await ensure_session_loaded(clean_id)
    result = game.timeout_round(clean_id)
    if not result.get("success"):
        raise HTTPException(status_code=400, detail=result.get("result", {}).get("error", "تعذر حسم الجولة"))
    state = game.get_auction_state(clean_id)
    await ws_manager.broadcast(clean_id, {"type": "round_timeout", "data": public_state(state)})
    await storage.save(clean_id, state)
    return {**public_state(result), "data": public_state(state)}


ALLOWED_EMOJIS = {"😂", "😭", "🔥", "😎"}

@app.post("/session/{session_id}/emoji", tags=["Auction"])
@app.post("/api/session/{session_id}/emoji", tags=["Auction"])
async def send_emoji(session_id: str, req: EmojiRequest):
    clean_id = normalize_room_code(session_id)
    state = await ensure_session_loaded(clean_id)
    if not state:
        raise HTTPException(status_code=404, detail="الجلسة غير موجودة")
    if req.emoji not in ALLOWED_EMOJIS:
        raise HTTPException(status_code=400, detail="إيموجي غير مسموح")
    import time as _time
    reaction = {"player": req.player_id, "emoji": req.emoji, "ts": _time.time()}
    state["last_emoji"] = reaction
    await ws_manager.broadcast(clean_id, {"type": "emoji", "data": reaction})
    return {"success": True, "data": reaction}


# ==================== الأصدقاء: حضور ومحادثة خاصة ====================
# ذاكرة مؤقتة بالاسم فقط، بدون كلمات مرور أو بيانات حساسة
PRESENCE = {}
PRESENCE_SAVED = {}
PRESENCE_META = {}  # username -> (status, game) حي في الذاكرة
CHAT_MESSAGES = []

class PresenceRequest(BaseModel):
    name: str = Field(..., description="اسم اللاعب")
    token: Optional[str] = None
    status: Optional[str] = None
    game: Optional[str] = None

class ChatRequest(BaseModel):
    sender: str = Field(..., description="المرسل")
    recipient: str = Field(..., description="المستقبل")
    text: str = Field(..., description="نص الرسالة")

@app.post("/presence", tags=["Friends"])
@app.post("/api/presence", tags=["Friends"])
async def heartbeat(req: PresenceRequest):
    import time as _t
    # الحضور بحساب مسجل يحتاج توكنه، وإلا أي أحد يظهر غيره متصلًا باسمه
    if req.token:
        acct = await storage.load(_acct_key(req.name))
        if acct and _hmac.compare_digest(
                _hashlib.sha256(req.token.encode()).hexdigest(), acct.get("token_hash", "")):
            PRESENCE[acct["username"]] = _t.time()
            acct["last_seen"] = _t.time()
            old = (acct.get("presence_status"), acct.get("presence_game"))
            if req.status in ("online", "in_game", "busy"):
                acct["presence_status"] = req.status
            game = (req.game or "")[:40] or None
            acct["presence_game"] = game
            PRESENCE_META[acct["username"]] = (acct.get("presence_status"), game)
            changed = old != (acct.get("presence_status"), game)
            # الحضور الحي في الذاكرة؛ الحفظ الدائم عند تغيّر الحالة أو كل ٥ دقائق بس
            last_save = PRESENCE_SAVED.get(acct["username"], 0)
            if changed or _t.time() - last_save > 300:
                PRESENCE_SAVED[acct["username"]] = _t.time()
                await storage.save(_acct_key(req.name), acct)
    return {"success": True}

@app.get("/presence", tags=["Friends"])
@app.get("/api/presence", tags=["Friends"])
async def presence(names: str = ""):
    import time as _t
    now = _t.time()
    wanted = [n.strip() for n in names.split(",") if n.strip()]
    return {"success": True, "data": {n: (now - PRESENCE.get(n, 0) < 45) for n in wanted}}

@app.post("/chat", tags=["Friends"])
@app.post("/api/chat", tags=["Friends"])
async def send_chat(req: ChatRequest):
    import time as _t
    text = req.text.strip()[:300]
    if not text or not req.sender.strip() or not req.recipient.strip():
        raise HTTPException(status_code=400, detail="رسالة ناقصة")
    # دعوة ضيف فقط: اسم حساب مسجل لا يُنتحل بلا تسجيل دخول
    if await storage.load(_acct_key(req.sender)):
        raise HTTPException(status_code=403, detail="سجّل دخولك عشان تدعو باسم حسابك")
    msg = {"from": req.sender.strip(), "to": req.recipient.strip(), "text": text, "ts": _t.time()}
    CHAT_MESSAGES.append(msg)
    try:
        _target = await storage.load(_acct_key(req.recipient))
        if _target and req.sender.strip() not in (_target.get("blocked") or []):
            import re as _re
            _m = _re.search(r"https?://[^/\s]+(/[^\s]*)", text)
            _is_invite = any(w in text for w in ("ادخل", "دعوة", "أدعوك", "غرفت"))
            _notify(_target, "room_invite" if _is_invite else "chat",
                    "دعوة لعب 🎮" if _is_invite else "رسالة جديدة 💬",
                    text[:160], _m.group(1) if _m else "/",
                    {"from": req.sender.strip()})
            await storage.save(_acct_key(req.recipient), _target)
    except Exception:
        pass
    del CHAT_MESSAGES[:-500]
    return {"success": True, "data": msg}

@app.get("/chat", tags=["Friends"])
@app.get("/api/chat", tags=["Friends"])
async def get_chat(me: str = "", friend: str = ""):
    # محادثات خاصة لا تُقرأ بلا تسجيل دخول؛ الدردشة الحقيقية في /friends/chat/state
    raise HTTPException(status_code=403, detail="سجّل دخولك لقراءة محادثاتك")


# ==================== حساب ثابت: اسم مستخدم وكلمة مرور مشفرة ====================
# كلمة المرور لا تُخزن نصًا أبدًا: PBKDF2-HMAC-SHA256 بملح عشوائي
import hashlib as _hashlib
import hmac as _hmac
import secrets as _secrets

class AuthRequest(BaseModel):
    username: str = Field(..., description="اسم المستخدم")
    password: str = Field(..., description="كلمة المرور")
    club: Optional[dict] = None
    friends: Optional[list] = None

class TokenRequest(BaseModel):
    username: str
    display_name: Optional[str] = None
    token: str
    club: Optional[dict] = None
    friends: Optional[list] = None

class StatsRequest(BaseModel):
    username: str
    token: str
    game: str
    won: bool = False
    points: int = 0

GAMES = ("mazad", "picture", "takhmeen", "fannia")

def _empty_stats():
    return {g: {"played": 0, "wins": 0, "points": 0} for g in GAMES}

def _acct_key(username):
    return "ACCT-" + username.strip().upper()

def _hash_pw(password, salt_hex):
    return _hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt_hex), 200_000).hex()

def _clean_friends(friends, me=""):
    out = []
    for x in (friends or []):
        n = str(x).strip()[:50]
        if n and n != me and n not in out:
            out.append(n)
    return out[:100]

def _public_profile(acct):
    stats = _empty_stats()
    for g, v in (acct.get("stats") or {}).items():
        if g in stats and isinstance(v, dict):
            stats[g] = {"played": int(v.get("played", 0)), "wins": int(v.get("wins", 0)),
                        "points": int(v.get("points", 0))}
    return {"username": acct["username"], "display_name": acct.get("display_name") or acct["username"],
            "player_id": acct.get("player_id"),
            "club": acct.get("club"), "friends": _clean_friends(acct.get("friends", []), acct["username"]),
            "privacy": _privacy(acct) if "_privacy" in globals() else {"who_can_add": "everyone", "show_presence": True},
            "created_at": acct.get("created_at"), "last_login": acct.get("last_login"), "stats": stats}

@app.post("/auth/register", tags=["Auth"])
@app.post("/api/auth/register", tags=["Auth"])
async def auth_register(req: AuthRequest):
    username = req.username.strip()
    if len(username) < 2 or len(req.password) < 4:
        raise HTTPException(status_code=400, detail="اسم المستخدم حرفين على الأقل وكلمة المرور 4 على الأقل")
    if await storage.load(_acct_key(username)):
        raise HTTPException(status_code=409, detail="اسم المستخدم مأخوذ، سجّل دخولك أو غيّر الاسم")
    salt = _secrets.token_hex(16)
    token = _secrets.token_hex(24)
    acct = {"username": username, "salt": salt, "pw_hash": _hash_pw(req.password, salt),
            "blocked": [], "friend_requests_in": [], "friend_requests_out": [],
            "notifications": [], "privacy": {"who_can_add": "everyone", "show_presence": True},
            "last_seen": __import__("time").time(), "presence_status": "online",
            "token_hash": _hashlib.sha256(token.encode()).hexdigest(),
            "club": req.club, "friends": _clean_friends(req.friends, username),
            "created_at": __import__("time").time(), "last_login": __import__("time").time()}
    await _ensure_player_id(acct)
    await storage.save(_acct_key(username), acct)
    PRESENCE[username] = __import__("time").time()
    return {"success": True, "data": {**_public_profile(acct), "token": token}}

@app.post("/auth/login", tags=["Auth"])
@app.post("/api/auth/login", tags=["Auth"])
async def auth_login(req: AuthRequest):
    acct = await storage.load(_acct_key(req.username))
    if not acct or not _hmac.compare_digest(_hash_pw(req.password, acct["salt"]), acct["pw_hash"]):
        raise HTTPException(status_code=401, detail="اسم المستخدم أو كلمة المرور غلط")
    token = _secrets.token_hex(24)
    acct["token_hash"] = _hashlib.sha256(token.encode()).hexdigest()
    acct["last_login"] = __import__("time").time()
    acct["last_seen"] = acct["last_login"]
    await _ensure_player_id(acct)
    await storage.save(_acct_key(req.username), acct)
    PRESENCE[acct["username"]] = __import__("time").time()
    return {"success": True, "data": {**_public_profile(acct), "token": token}}

@app.post("/auth/session", tags=["Auth"])
@app.post("/api/auth/session", tags=["Auth"])
async def auth_session(req: TokenRequest):
    """استعادة الجلسة: حساب واحد ثابت يغطي الألعاب الثلاث، الاسم والشعار والأصدقاء يرجعون."""
    acct = await storage.load(_acct_key(req.username))
    if not acct or not _hmac.compare_digest(_hashlib.sha256(req.token.encode()).hexdigest(), acct.get("token_hash", "")):
        raise HTTPException(status_code=401, detail="الجلسة منتهية، سجّل دخولك من جديد")
    await _ensure_player_id(acct)
    acct["last_seen"] = __import__("time").time()
    await storage.save(_acct_key(req.username), acct)
    PRESENCE[acct["username"]] = acct["last_seen"]
    return {"success": True, "data": _public_profile(acct)}

@app.post("/auth/profile", tags=["Auth"])
@app.post("/api/auth/profile", tags=["Auth"])
async def auth_profile(req: TokenRequest):
    acct = await storage.load(_acct_key(req.username))
    if not acct or not _hmac.compare_digest(_hashlib.sha256(req.token.encode()).hexdigest(), acct.get("token_hash", "")):
        raise HTTPException(status_code=401, detail="الجلسة منتهية، سجّل دخولك من جديد")
    if req.club is not None:
        acct["club"] = req.club
    if req.friends is not None:
        _keep = set(_clean_friends(req.friends, acct["username"]))
        acct["friends"] = [f for f in _clean_friends(acct.get("friends", []), acct["username"])
                           if f in _keep]
    if req.display_name is not None:
        dn = req.display_name.strip()[:50]
        if len(dn) >= 2:
            acct["display_name"] = dn
    await storage.save(_acct_key(req.username), acct)
    PRESENCE[acct["username"]] = __import__("time").time()
    return {"success": True, "data": _public_profile(acct)}


@app.post("/auth/stats", tags=["Auth"])
@app.post("/api/auth/stats", tags=["Auth"])
async def auth_stats(req: StatsRequest):
    """تسجيل نتيجة مباراة في إحصائيات الحساب (لعب/فوز/نقاط لكل لعبة)."""
    if req.game not in GAMES:
        raise HTTPException(status_code=400, detail="لعبة غير معروفة")
    acct = await storage.load(_acct_key(req.username))
    if not acct or not _hmac.compare_digest(_hashlib.sha256(req.token.encode()).hexdigest(), acct.get("token_hash", "")):
        raise HTTPException(status_code=401, detail="الجلسة منتهية، سجّل دخولك من جديد")
    stats = acct.get("stats") or _empty_stats()
    g = stats.setdefault(req.game, {"played": 0, "wins": 0, "points": 0})
    g["played"] = int(g.get("played", 0)) + 1
    g["wins"] = int(g.get("wins", 0)) + (1 if req.won else 0)
    g["points"] = int(g.get("points", 0)) + max(0, min(int(req.points), 1000))
    acct["stats"] = stats
    await storage.save(_acct_key(req.username), acct)
    return {"success": True, "data": _public_profile(acct)}



# ==================== ID اللاعب والأصدقاء والدعوات والإشعارات ====================
# كلها في حساب اللاعب نفسه داخل التخزين الدائم (Postgres عند توفره):
# player_id ثابت، طلبات واردة/صادرة، محظورون، خصوصية، إشعارات، آخر ظهور.

def _privacy(acct):
    p = acct.get("privacy") or {}
    who = p.get("who_can_add") if p.get("who_can_add") in ("everyone", "friends_of_friends", "nobody") else "everyone"
    return {"who_can_add": who, "show_presence": p.get("show_presence", True) is not False}

async def _ensure_player_id(acct):
    """ID رقمي ثابت لكل حساب، يُعطى عند التسجيل أو أول دخول للحسابات القديمة."""
    if acct.get("player_id"):
        return acct["player_id"]
    for _ in range(50):
        pid = "SOT-" + str(_secrets.randbelow(900000) + 100000)
        if not await storage.load("PLAYERID-" + pid):
            await storage.save("PLAYERID-" + pid, {"username": acct["username"]})
            acct["player_id"] = pid
            return pid
    acct["player_id"] = "SOT-" + _secrets.token_hex(4).upper()
    await storage.save("PLAYERID-" + acct["player_id"], {"username": acct["username"]})
    return acct["player_id"]

SOCIAL_EVENTS = {}  # username -> asyncio.Event لبث قائمة الأصدقاء لحظيًا
def _social_bump(username):
    for ev in list(SOCIAL_EVENTS.get(username, ())):
        ev.set()

async def _load_many(keys):
    keys = [k for k in dict.fromkeys(keys or []) if k]
    if not keys:
        return {}
    fn = getattr(storage, "load_many", None)
    if fn is not None:
        try:
            return await fn(keys) or {}
        except Exception:
            pass
    vals = await asyncio.gather(*(storage.load(k) for k in keys), return_exceptions=True)
    return {k: v for k, v in zip(keys, vals) if isinstance(v, dict)}

def _notify(acct, ntype, title, text, action_url=None, data=None):
    notes = acct.setdefault("notifications", [])
    note = {"id": _secrets.token_hex(6), "type": ntype, "title": title, "text": text,
            "action_url": action_url, "data": data or {}, "ts": time.time(), "read": False}
    notes.append(note)
    del notes[:-100]
    _social_bump(acct.get("username", ""))
    return note

async def _save_acct(acct, invalidate_chat=True):
    await storage.save(_acct_key(acct["username"]), acct)
    # أي تغيير حساب (حظر/صداقة/خصوصية) يبطل تحقق الدردشة المخزّن فورًا
    if invalidate_chat:
        fn = globals().get("_invalidate_chat_pair")
        if fn:
            fn(acct["username"])
    # أيقظ البث بعد الحفظ لا قبله، وإلا قرأ الحالة القديمة وفاته التحديث
    _social_bump(acct["username"])

async def _auth_acct(username, token):
    acct = await storage.load(_acct_key(username or ""))
    if not acct or not token or not _hmac.compare_digest(
            _hashlib.sha256(token.encode()).hexdigest(), acct.get("token_hash", "")):
        raise HTTPException(status_code=401, detail="الجلسة منتهية، سجّل دخولك من جديد")
    await _ensure_player_id(acct)
    acct["last_seen"] = time.time()
    PRESENCE[acct["username"]] = acct["last_seen"]
    return acct

async def _find_account(query):
    """بحث دقيق برقم ID أو اسم المستخدم."""
    q = (query or "").strip()
    if not q:
        return None
    digits = "".join(ch for ch in q if ch.isdigit())
    for cand in (q.upper(), "SOT-" + digits if digits else ""):
        if cand.startswith("SOT-"):
            idx = await storage.load("PLAYERID-" + cand)
            if idx and idx.get("username"):
                return await storage.load(_acct_key(idx["username"]))
    return await storage.load(_acct_key(q))

def _presence_view(acct, viewer=""):
    if not acct:
        return {"online": False, "status": "offline", "game": None, "last_seen": None}
    show = _privacy(acct)["show_presence"] or viewer == acct["username"]
    last = max(float(acct.get("last_seen") or 0), float(PRESENCE.get(acct["username"], 0)))
    online = bool(show and time.time() - last < 45)
    meta = PRESENCE_META.get(acct["username"])
    status = (meta[0] if meta else acct.get("presence_status")) or "online"
    if not online:
        status = "offline"
    elif status not in ("online", "in_game", "busy"):
        status = "online"
    return {"online": online, "status": status,
            "game": (meta[1] if meta else acct.get("presence_game")) if online and status == "in_game" else None,
            "last_seen": last if show and last else None}

def _friend_view_from(acct, username, viewer=""):
    if not acct:
        last = float(PRESENCE.get(username, 0))
        return {"username": username, "display_name": username, "player_id": None,
                "club": None, "online": time.time() - last < 45,
                "status": "online" if time.time() - last < 45 else "offline",
                "game": None, "last_seen": last or None, "legacy": True}
    return {"username": acct["username"], "display_name": acct.get("display_name") or acct["username"],
            "player_id": acct.get("player_id"), "club": acct.get("club"),
            **_presence_view(acct, viewer)}

async def _friend_view(username, viewer=""):
    acct = await storage.load(_acct_key(username))
    if acct:
        await _ensure_player_id(acct)
    return _friend_view_from(acct, username, viewer)

class FriendSearchRequest(BaseModel):
    username: str
    token: str
    query: str = ""

class FriendTargetRequest(BaseModel):
    username: str
    token: str
    target: str

class FriendRespondRequest(BaseModel):
    username: str
    token: str
    request_id: str
    accept: bool = True

class PrivacyRequest(BaseModel):
    username: str
    token: str
    who_can_add: str = "everyone"
    show_presence: bool = True

class RoomInviteRequest(BaseModel):
    username: str
    token: str
    friend: str
    game: str = "لعبة"
    room_code: Optional[str] = None
    url: str = "/"

class NotificationsReadRequest(BaseModel):
    username: str
    token: str
    ids: Optional[list] = None

async def _social_state(acct):
    me = acct["username"]
    names = _clean_friends(acct.get("friends", []), me)
    blocked_names = list(acct.get("blocked", []) or [])
    # استعلام واحد لكل حسابات الأصدقاء والمحظورين وخيوط الشات بدل رحلة لكل واحد
    keys = [_acct_key(n) for n in names + blocked_names] + [_chat_key(me, n) for n in names]
    batch = await _load_many(keys)
    friends = []
    chat_unread = 0
    for n in names:
        f = _friend_view_from(batch.get(_acct_key(n)), n, me)
        thread = batch.get(_chat_key(me, n)) or {}
        msgs = thread.get("messages", []) if isinstance(thread, dict) else []
        f["unread_chat"] = sum(1 for m in msgs if m.get("to") == me and not m.get("read_at"))
        last = msgs[-1] if msgs else None
        f["last_message"] = ({"text": last.get("text", "")[:80], "ts": last.get("ts"),
                              "from": last.get("from")} if last else None)
        chat_unread += f["unread_chat"]
        friends.append(f)
    incoming = [r for r in acct.get("friend_requests_in", []) if r.get("status") == "pending"]
    outgoing = [r for r in acct.get("friend_requests_out", []) if r.get("status") == "pending"]
    blocked = [_friend_view_from(batch.get(_acct_key(b)), b, me) for b in blocked_names]
    notes = list(reversed(acct.get("notifications", [])[-50:]))
    return {"player_id": acct.get("player_id"), "friends": friends,
            "incoming_requests": incoming, "outgoing_requests": outgoing,
            "blocked": blocked, "privacy": _privacy(acct), "notifications": notes,
            "unread": sum(1 for n in acct.get("notifications", []) if not n.get("read")),
            "chat_unread": chat_unread}

@app.post("/friends/state", tags=["Friends"])
@app.post("/api/friends/state", tags=["Friends"])
async def friends_state(req: TokenRequest):
    acct = await _auth_acct(req.username, req.token)
    return {"success": True, "data": {**_public_profile(acct), **await _social_state(acct)}}

@app.post("/friends/stream", tags=["Friends"])
@app.post("/api/friends/stream", tags=["Friends"])
async def friends_stream(req: TokenRequest):
    """بث قائمة الأصدقاء: حالة فورية ثم تحديث عند إشعار/رسالة/طلب، ونبضة كل ٢٠ ثانية."""
    acct = await _auth_acct(req.username, req.token)
    me = acct["username"]
    async def gen():
        import json as _json
        last = None
        while True:
            # سجّل الحدث قبل حساب الحالة حتى لا يضيع تنبيه رسالة أثناء الحساب
            ev = asyncio.Event(); SOCIAL_EVENTS.setdefault(me, set()).add(ev)
            try:
                fresh = await storage.load(_acct_key(me)) or acct
                data = {**_public_profile(fresh), **await _social_state(fresh)}
                sig = _json.dumps([data.get("chat_unread"), data.get("unread"),
                                   [(f.get("username"), f.get("online"), f.get("status"), f.get("game"),
                                     f.get("unread_chat"),
                                     (f.get("last_message") or {}).get("ts")) for f in data.get("friends", [])],
                                   [r.get("id") for r in data.get("incoming_requests", [])],
                                   [r.get("id") for r in data.get("outgoing_requests", [])],
                                   [b.get("username") for b in data.get("blocked", [])],
                                   [(n.get("id"), n.get("read")) for n in data.get("notifications", [])[:5]]],
                                  ensure_ascii=False, sort_keys=True)
                if sig != last:
                    last = sig
                    yield "data: " + _json.dumps(data, ensure_ascii=False) + "\n\n"
                if not ev.is_set():
                    # حدث الرسالة يوقظ فورًا؛ الانتظار الطويل بس نبضة وحضور
                    await asyncio.wait_for(ev.wait(), timeout=20)
            except asyncio.TimeoutError:
                yield ": ping\n\n"
            finally:
                SOCIAL_EVENTS.get(me, set()).discard(ev)
    from fastapi.responses import StreamingResponse
    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})

@app.post("/friends/search", tags=["Friends"])
@app.post("/api/friends/search", tags=["Friends"])
async def friends_search(req: FriendSearchRequest):
    me = await _auth_acct(req.username, req.token)
    q = req.query.strip().lower()
    if len(q) < 2:
        return {"success": True, "data": []}
    digits = "".join(ch for ch in q if ch.isdigit())
    my_friends = set(_clean_friends(me.get("friends", []), me["username"]))
    my_blocked = set(me.get("blocked", []))
    pending_out = {r["to"] for r in me.get("friend_requests_out", []) if r.get("status") == "pending"}
    pending_in = {r["from"] for r in me.get("friend_requests_in", []) if r.get("status") == "pending"}
    out = []
    try:
        keys = await storage.list_keys("ACCT-*")
    except Exception:
        keys = []
    # استعلام واحد لكل الحسابات بدل رحلة قاعدة لكل حساب (كان البحث ثواني)
    batch = await _load_many((keys or [])[:1000])
    for k in (keys or [])[:1000]:
        acct = batch.get(k)
        if not acct or acct["username"] == me["username"]:
            continue
        if me["username"] in (acct.get("blocked") or []):
            continue
        hay = " ".join([acct["username"], acct.get("display_name") or "",
                        acct.get("player_id") or ""]).lower()
        if q not in hay and not (digits and digits in (acct.get("player_id") or "")):
            continue
        await _ensure_player_id(acct)
        view = _friend_view_from(acct, acct["username"], me["username"])
        view["relation"] = ("friend" if acct["username"] in my_friends else
                            "blocked" if acct["username"] in my_blocked else
                            "pending_out" if acct["username"] in pending_out else
                            "pending_in" if acct["username"] in pending_in else "none")
        out.append(view)
        if len(out) >= 20:
            break
    return {"success": True, "data": out}

async def _accept_friendship(a, b):
    for x, y in ((a, b), (b, a)):
        friends = _clean_friends(x.get("friends", []), x["username"])
        if y["username"] not in friends:
            friends.append(y["username"])
        x["friends"] = friends[:100]
        for r in x.get("friend_requests_in", []):
            if r.get("from") == y["username"] and r.get("status") == "pending":
                r["status"] = "accepted"
        for r in x.get("friend_requests_out", []):
            if r.get("to") == y["username"] and r.get("status") == "pending":
                r["status"] = "accepted"

@app.post("/friends/request", tags=["Friends"])
@app.post("/api/friends/request", tags=["Friends"])
async def friends_request(req: FriendTargetRequest):
    me = await _auth_acct(req.username, req.token)
    target = await _find_account(req.target)
    if not target:
        raise HTTPException(status_code=404, detail="ما لقينا لاعب بهذا الاسم أو رقم ID")
    await _ensure_player_id(target)
    if target["username"] == me["username"]:
        raise HTTPException(status_code=400, detail="ما تقدر تضيف نفسك يا بطل")
    if target["username"] in _clean_friends(me.get("friends", []), me["username"]):
        raise HTTPException(status_code=409, detail="هو صديقك أصلًا 👥")
    if target["username"] in (me.get("blocked") or []):
        raise HTTPException(status_code=409, detail="أنت حاظره، فك الحظر أول")
    if me["username"] in (target.get("blocked") or []):
        raise HTTPException(status_code=403, detail="ما تقدر ترسل طلب لهذا اللاعب")
    who = _privacy(target)["who_can_add"]
    if who == "nobody":
        raise HTTPException(status_code=403, detail="هذا اللاعب قافل طلبات الصداقة")
    if who == "friends_of_friends":
        mine = set(_clean_friends(me.get("friends", []), me["username"]))
        theirs = set(_clean_friends(target.get("friends", []), target["username"]))
        if not (mine & theirs):
            raise HTTPException(status_code=403, detail="هذا اللاعب يستقبل طلبات أصدقاء الأصدقاء بس")
    # طلب عكسي معلق؟ قبول فوري للطرفين
    if any(r.get("from") == target["username"] and r.get("status") == "pending"
           for r in me.get("friend_requests_in", [])):
        await _accept_friendship(me, target)
        _notify(target, "friend_accepted", "صارت صداقة 👥",
                f"{me.get('display_name') or me['username']} قبل طلبك", "/")
        await _save_acct(me); await _save_acct(target)
        return {"success": True, "data": {"status": "accepted", **await _social_state(me)}}
    if any(r.get("to") == target["username"] and r.get("status") == "pending"
           for r in me.get("friend_requests_out", [])):
        raise HTTPException(status_code=409, detail="طلبك واصله وينتظر قبوله ⏳")
    rid = _secrets.token_hex(6)
    base = {"id": rid, "ts": time.time(), "status": "pending"}
    me.setdefault("friend_requests_out", []).append(
        {**base, "to": target["username"], "to_id": target.get("player_id"),
         "to_name": target.get("display_name") or target["username"]})
    target.setdefault("friend_requests_in", []).append(
        {**base, "from": me["username"], "from_id": me.get("player_id"),
         "from_name": me.get("display_name") or me["username"]})
    _notify(target, "friend_request", "طلب صداقة جديد 👥",
            f"{me.get('display_name') or me['username']} ({me.get('player_id')}) يبي يضيفك",
            "/", {"request_id": rid, "from": me["username"]})
    await _save_acct(me); await _save_acct(target)
    return {"success": True, "data": {"status": "pending", "request_id": rid,
                                      **await _social_state(me)}}

@app.post("/friends/respond", tags=["Friends"])
@app.post("/api/friends/respond", tags=["Friends"])
async def friends_respond(req: FriendRespondRequest):
    me = await _auth_acct(req.username, req.token)
    incoming = next((r for r in me.get("friend_requests_in", [])
                     if r.get("id") == req.request_id and r.get("status") == "pending"), None)
    if not incoming:
        raise HTTPException(status_code=404, detail="الطلب مو موجود أو انحسم")
    sender = await storage.load(_acct_key(incoming["from"]))
    if req.accept:
        if not sender:
            raise HTTPException(status_code=404, detail="حساب المرسل مو موجود")
        await _ensure_player_id(sender)
        await _accept_friendship(me, sender)
        _notify(sender, "friend_accepted", "انقبل طلبك 👥",
                f"{me.get('display_name') or me['username']} صار صديقك", "/")
        await _save_acct(sender)
    else:
        incoming["status"] = "rejected"
        if sender:
            for r in sender.get("friend_requests_out", []):
                if r.get("id") == req.request_id:
                    r["status"] = "rejected"
            await _save_acct(sender)
    await _save_acct(me)
    return {"success": True, "data": await _social_state(me)}

@app.post("/friends/remove", tags=["Friends"])
@app.post("/api/friends/remove", tags=["Friends"])
async def friends_remove(req: FriendTargetRequest):
    me = await _auth_acct(req.username, req.token)
    target = await _find_account(req.target)
    name = target["username"] if target else req.target.strip()
    me["friends"] = [f for f in _clean_friends(me.get("friends", []), me["username"]) if f != name]
    await _save_acct(me)
    if target:
        target["friends"] = [f for f in _clean_friends(target.get("friends", []), name)
                             if f != me["username"]]
        await _save_acct(target)
    return {"success": True, "data": await _social_state(me)}

@app.post("/friends/block", tags=["Friends"])
@app.post("/api/friends/block", tags=["Friends"])
async def friends_block(req: FriendTargetRequest):
    me = await _auth_acct(req.username, req.token)
    target = await _find_account(req.target)
    if not target:
        raise HTTPException(status_code=404, detail="ما لقينا هذا اللاعب")
    if target["username"] == me["username"]:
        raise HTTPException(status_code=400, detail="ما تحظر نفسك")
    blocked = list(dict.fromkeys((me.get("blocked") or []) + [target["username"]]))
    me["blocked"] = blocked[:100]
    me["friends"] = [f for f in _clean_friends(me.get("friends", []), me["username"])
                     if f != target["username"]]
    for r in me.get("friend_requests_in", []):
        if r.get("from") == target["username"] and r.get("status") == "pending":
            r["status"] = "rejected"
    for r in me.get("friend_requests_out", []):
        if r.get("to") == target["username"] and r.get("status") == "pending":
            r["status"] = "cancelled"
    target["friends"] = [f for f in _clean_friends(target.get("friends", []), target["username"])
                         if f != me["username"]]
    await _save_acct(me); await _save_acct(target)
    return {"success": True, "data": await _social_state(me)}

@app.post("/friends/unblock", tags=["Friends"])
@app.post("/api/friends/unblock", tags=["Friends"])
async def friends_unblock(req: FriendTargetRequest):
    me = await _auth_acct(req.username, req.token)
    target = await _find_account(req.target)
    name = target["username"] if target else req.target.strip()
    me["blocked"] = [b for b in (me.get("blocked") or []) if b != name]
    await _save_acct(me)
    return {"success": True, "data": await _social_state(me)}

@app.post("/friends/privacy", tags=["Friends"])
@app.post("/api/friends/privacy", tags=["Friends"])
async def friends_privacy(req: PrivacyRequest):
    me = await _auth_acct(req.username, req.token)
    if req.who_can_add not in ("everyone", "friends_of_friends", "nobody"):
        raise HTTPException(status_code=400, detail="خيار خصوصية غير معروف")
    me["privacy"] = {"who_can_add": req.who_can_add, "show_presence": bool(req.show_presence)}
    await _save_acct(me)
    return {"success": True, "data": await _social_state(me)}

@app.post("/friends/invite-room", tags=["Friends"])
@app.post("/api/friends/invite-room", tags=["Friends"])
async def friends_invite_room(req: RoomInviteRequest):
    me = await _auth_acct(req.username, req.token)
    target = await _find_account(req.friend)
    if not target:
        raise HTTPException(status_code=404, detail="ما لقينا صديقك")
    if target["username"] not in _clean_friends(me.get("friends", []), me["username"]):
        raise HTTPException(status_code=403, detail="ادعُ أصدقاءك بس، أضفه أول")
    if me["username"] in (target.get("blocked") or []):
        raise HTTPException(status_code=403, detail="ما تقدر تدعو هذا اللاعب")
    url = (req.url or "/").strip()
    if not url.startswith("/") or url.startswith("//"):
        url = "/"
    game = (req.game or "لعبة").strip()[:40]
    note = _notify(target, "room_invite", f"دعوة لعب: {game} 🎮",
                   f"{me.get('display_name') or me['username']} يدعوك الحين، اضغط وادخل على طول",
                   url, {"from": me["username"], "game": game,
                         "room_code": (req.room_code or "")[:20]})
    await _save_acct(target)
    return {"success": True, "data": {"notification_id": note["id"],
                                      "friend": target["username"], "url": url}}

@app.post("/notifications/read", tags=["Friends"])
@app.post("/api/notifications/read", tags=["Friends"])
async def notifications_read(req: NotificationsReadRequest):
    me = await _auth_acct(req.username, req.token)
    ids = set(req.ids or [])
    for n in me.get("notifications", []):
        if not ids or n.get("id") in ids:
            n["read"] = True
    await _save_acct(me)
    return {"success": True, "data": await _social_state(me)}



# ==================== دردشة صديق كاملة: تاريخ دائم وقراءة وكتابة ====================
CHAT_TYPING = {}
CHAT_TYPING_PUBLISHED = {}
CHAT_SUBS = {}  # مفتاح المحادثة -> طوابير أحداث صغيرة (رسالة/كتابة/قراءة فقط)
CHAT_LOCKS = {}  # قفل لكل محادثة: رسالتان بنفس اللحظة ما تمسح وحدة الثانية
CHAT_THREAD_CACHE = {}  # خيط المحادثة بالذاكرة: الإرسال ما يعيد تحميل ٣٠٠ رسالة من Neon
CHAT_PAIR_CACHE = {}  # تحقق صديق/توكن لثوانٍ: الكتابة كل ثانيتين ما ترجع للقاعدة
CHAT_PAIR_TTL = 20
def _chat_lock(a, b):
    return CHAT_LOCKS.setdefault(_chat_key(a, b), asyncio.Lock())
def _chat_publish(a, b, event):
    for q in list(CHAT_SUBS.get(_chat_key(a, b), ())):
        try:
            q.put_nowait(event)
        except asyncio.QueueFull:
            try:
                q.get_nowait(); q.put_nowait(event)
            except Exception:
                pass
def _chat_bump(a, b):
    _chat_publish(a, b, {"type": "refresh"})
def _invalidate_chat_pair(username):
    u = str(username or "").strip().upper()
    for k in [k for k in CHAT_PAIR_CACHE if k[1] == u or k[3] == u]:
        CHAT_PAIR_CACHE.pop(k, None)
def _cache_put(cache, key, value, cap=200):
    cache[key] = value
    while len(cache) > cap:
        cache.pop(next(iter(cache)), None)

class FriendChatRequest(BaseModel):
    username: str
    token: str
    friend: str
    text: Optional[str] = None
    typing: bool = False
    client_id: Optional[str] = None

def _chat_key(a, b):
    pair = sorted([str(a).strip().upper(), str(b).strip().upper()])
    return "CHAT-" + _hashlib.sha256("|".join(pair).encode()).hexdigest()[:40]

async def _load_chat_thread(a, b):
    ckey = (id(storage), _chat_key(a, b))
    cached = CHAT_THREAD_CACHE.get(ckey)
    if isinstance(cached, dict) and isinstance(cached.get("messages"), list):
        return cached
    thread = await storage.load(_chat_key(a, b))
    if not isinstance(thread, dict) or not isinstance(thread.get("messages"), list):
        # ترحيل رسائل الذاكرة القديمة لهذا الزوج عند أول فتح
        legacy = [dict(m) for m in CHAT_MESSAGES
                  if {m.get("from"), m.get("to")} == {a, b}]
        for m in legacy:
            m.setdefault("id", _secrets.token_hex(6))
            m.setdefault("delivered_at", m.get("ts"))
            m.setdefault("read_at", None)
        thread = {"users": sorted([a, b]), "messages": legacy[-300:]}
    _cache_put(CHAT_THREAD_CACHE, ckey, thread)
    return thread

def _light_acct(acct):
    return {k: acct.get(k) for k in
            ("username", "display_name", "player_id", "club", "friends", "blocked",
             "privacy", "last_seen", "presence_status", "presence_game")}

async def _chat_pair(req, cached=False):
    ckey = (id(storage), str(req.username or "").strip().upper(),
            _hashlib.sha256((req.token or "").encode()).hexdigest(),
            str(req.friend or "").strip().upper())
    if cached:
        hit = CHAT_PAIR_CACHE.get(ckey)
        if hit and hit[0] > time.time():
            me, target = hit[1], hit[2]
            PRESENCE[me["username"]] = time.time()
            return dict(me), dict(target)
    me, target = await asyncio.gather(_auth_acct(req.username, req.token), _find_account(req.friend))
    if not target:
        raise HTTPException(status_code=404, detail="ما لقينا صديقك")
    if target["username"] == me["username"]:
        raise HTTPException(status_code=400, detail="ما تراسل نفسك")
    if target["username"] in (me.get("blocked") or []):
        raise HTTPException(status_code=403, detail="أنت حاظره، فك الحظر عشان تراسله")
    if me["username"] in (target.get("blocked") or []):
        raise HTTPException(status_code=403, detail="ما تقدر تراسل هذا اللاعب")
    if target["username"] not in _clean_friends(me.get("friends", []), me["username"]):
        raise HTTPException(status_code=403, detail="الدردشة للأصدقاء بس، أضفه أول")
    _cache_put(CHAT_PAIR_CACHE, ckey,
               (time.time() + CHAT_PAIR_TTL, _light_acct(me), _light_acct(target)), cap=500)
    return me, target

async def _chat_state(me, target, mark_read=True):
    async with _chat_lock(me["username"], target["username"]):
        return await _chat_state_locked(me, target, mark_read)

async def _chat_state_locked(me, target, mark_read=True):
    thread = await _load_chat_thread(me["username"], target["username"])
    now = time.time(); changed = False; read_ids = []
    for m in thread["messages"]:
        if m.get("to") == me["username"] and not m.get("read_at"):
            if mark_read:
                m["read_at"] = now; changed = True; read_ids.append(m.get("id"))
        if m.get("from") == me["username"] and not m.get("delivered_at"):
            m["delivered_at"] = m.get("ts") or now; changed = True
    notes_changed = False
    if mark_read:
        for n in me.get("notifications", []):
            if n.get("type") == "chat" and (n.get("data") or {}).get("from") == target["username"] and not n.get("read"):
                n["read"] = True; notes_changed = True
    saves = []
    if changed:
        saves.append(storage.save(_chat_key(me["username"], target["username"]), thread))
    if notes_changed:
        saves.append(_save_acct(me, invalidate_chat=False))
    if saves:
        await asyncio.gather(*saves)
    if read_ids:
        _chat_publish(me["username"], target["username"],
                      {"type": "read", "reader": me["username"], "read_at": now,
                       "message_ids": read_ids})
        _social_bump(me["username"]); _social_bump(target["username"])
    view = _friend_view_from(target, target["username"], me["username"])
    typing_until = float(CHAT_TYPING.get((target["username"], me["username"]), 0))
    return {"friend": view, "messages": thread["messages"][-200:],
            "version": f"{len(thread['messages'])}:{thread['messages'][-1].get('id','') if thread['messages'] else ''}:{thread['messages'][-1].get('read_at','') if thread['messages'] else ''}",
            "typing": typing_until > now,
            "privacy": _privacy(me), "blocked": False}

async def _mark_chat_read_bg(me_name, target_name):
    """رسالة وصلت والمحادثة مفتوحة: علّمها مقروءة بالخلفية وابعث حدث قراءة صغير."""
    try:
        async with _chat_lock(me_name, target_name):
            thread = await _load_chat_thread(me_name, target_name)
            now = time.time(); read_ids = []
            for m in thread["messages"]:
                if m.get("to") == me_name and not m.get("read_at"):
                    m["read_at"] = now; read_ids.append(m.get("id"))
            if not read_ids:
                return
            await storage.save(_chat_key(me_name, target_name), thread)
        _chat_publish(me_name, target_name,
                      {"type": "read", "reader": me_name, "read_at": now,
                       "message_ids": read_ids})
        _social_bump(me_name); _social_bump(target_name)
        acct = await storage.load(_acct_key(me_name))
        if acct:
            changed = False
            for n in acct.get("notifications", []):
                if n.get("type") == "chat" and (n.get("data") or {}).get("from") == target_name and not n.get("read"):
                    n["read"] = True; changed = True
            if changed:
                await _save_acct(acct, invalidate_chat=False)
    except Exception:
        pass

@app.post("/friends/chat/state", tags=["Friends"])
@app.post("/api/friends/chat/state", tags=["Friends"])
async def friend_chat_state(req: FriendChatRequest):
    me, target = await _chat_pair(req)
    return {"success": True, "data": await _chat_state(me, target)}

@app.post("/friends/chat/send", tags=["Friends"])
@app.post("/api/friends/chat/send", tags=["Friends"])
async def friend_chat_send(req: FriendChatRequest):
    me, target = await _chat_pair(req, cached=True)
    text = (req.text or "").strip()[:1000]
    if not text:
        raise HTTPException(status_code=400, detail="اكتب رسالة أول")
    async with _chat_lock(me["username"], target["username"]):
        thread = await _load_chat_thread(me["username"], target["username"])
        cid = (req.client_id or "")[:64] or None
        if cid:
            old = next((m for m in thread["messages"] if m.get("client_id") == cid and m.get("from") == me["username"]), None)
            if old:
                return {"success": True, "data": {"message": old}}
        now = time.time()
        msg = {"id": _secrets.token_hex(8), "client_id": cid, "from": me["username"], "to": target["username"],
               "text": text, "ts": now, "delivered_at": now, "read_at": None}
        thread["messages"] = (thread["messages"] + [msg])[-300:]
        await storage.save(_chat_key(me["username"], target["username"]), thread)
    CHAT_TYPING.pop((me["username"], target["username"]), None)
    CHAT_TYPING_PUBLISHED.pop((me["username"], target["username"]), None)
    # حدث صغير للمستقبل فور حفظ الرسالة، قبل تحميل حسابه للإشعار وحفظه —
    # الوصول ما ينتظر أي رحلة قاعدة بعد حفظ الخيط
    _chat_publish(me["username"], target["username"],
                  {"type": "message", "message": msg, "typing": False,
                   "from": me["username"]})
    _social_bump(target["username"]); _social_bump(me["username"])
    fresh_target = target if "notifications" in target else await storage.load(_acct_key(target["username"]))
    if fresh_target:
        _notify(fresh_target, "chat", f"رسالة من {me.get('display_name') or me['username']} 💬",
                text[:160], f"/?chat={me['username']}", {"from": me["username"]})
        await _save_acct(fresh_target, invalidate_chat=False)
    return {"success": True, "data": {"message": msg}}

@app.post("/friends/chat/typing", tags=["Friends"])
@app.post("/api/friends/chat/typing", tags=["Friends"])
async def friend_chat_typing(req: FriendChatRequest):
    me, target = await _chat_pair(req, cached=True)
    now = time.time(); key = (me["username"], target["username"])
    was = float(CHAT_TYPING.get(key, 0)) > now
    if req.typing:
        CHAT_TYPING[key] = now + 4
    else:
        CHAT_TYPING.pop(key, None); CHAT_TYPING_PUBLISHED.pop(key, None)
    # حدث كتابة صغير فقط، بلا إعادة حالة/رسائل وبلا قاعدة عند التحقق المخزّن
    if was != bool(req.typing) or (req.typing and now - CHAT_TYPING_PUBLISHED.get(key, 0) > 2.5):
        CHAT_TYPING_PUBLISHED[key] = now
        _chat_publish(me["username"], target["username"],
                      {"type": "typing", "from": me["username"],
                       "typing": bool(req.typing)})
    return {"success": True, "data": {"typing": bool(req.typing)}}

@app.post("/friends/chat/stream", tags=["Friends"])
@app.post("/api/friends/chat/stream", tags=["Friends"])
async def friend_chat_stream(req: FriendChatRequest):
    """حالة كاملة مرة واحدة، ثم أحداث صغيرة: رسالة/كتابة/قراءة. نبضة ١٠ ثوانٍ بلا قاعدة."""
    me, target = await _chat_pair(req)
    key = _chat_key(me["username"], target["username"])
    async def gen():
        import json as _json
        q = asyncio.Queue(maxsize=100)
        CHAT_SUBS.setdefault(key, set()).add(q)
        try:
            state = await _chat_state(me, target)
            yield "data: " + _json.dumps({"type": "state", **state}, ensure_ascii=False) + "\n\n"
            pings = 0
            while True:
                try:
                    event = await asyncio.wait_for(q.get(), timeout=10)
                except asyncio.TimeoutError:
                    pings += 1
                    if pings % 3 == 0:
                        view = _friend_view_from(target, target["username"], me["username"])
                        yield "data: " + _json.dumps(
                            {"type": "presence", "friend": view}, ensure_ascii=False) + "\n\n"
                    else:
                        yield ": ping\n\n"
                    continue
                if event.get("type") == "message":
                    msg = event.get("message") or {}
                    if msg.get("to") == me["username"] and not msg.get("read_at"):
                        asyncio.create_task(_mark_chat_read_bg(me["username"], target["username"]))
                yield "data: " + _json.dumps(event, ensure_ascii=False) + "\n\n"
        finally:
            CHAT_SUBS.get(key, set()).discard(q)
    from fastapi.responses import StreamingResponse
    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})

@app.get("/leaderboard", tags=["Auth"])
@app.get("/api/leaderboard", tags=["Auth"])
async def leaderboard():
    """صدارة خفيفة من إحصائيات الحسابات: مجموع النقاط والفوز، الاسم فقط."""
    rows = []
    try:
        keys = await storage.list_keys("ACCT-*")
    except Exception:
        keys = []
    for k in (keys or [])[:500]:
        acct = await storage.load(k)
        if not acct:
            continue
        stats = acct.get("stats") or {}
        pts = sum(int((v or {}).get("points", 0)) for v in stats.values() if isinstance(v, dict))
        wins = sum(int((v or {}).get("wins", 0)) for v in stats.values() if isinstance(v, dict))
        played = sum(int((v or {}).get("played", 0)) for v in stats.values() if isinstance(v, dict))
        if played:
            rows.append({"name": acct.get("display_name") or acct.get("username"),
                         "player_id": acct.get("player_id"),
                         "points": pts, "wins": wins, "played": played})
    rows.sort(key=lambda r: (-r["points"], -r["wins"]))
    return {"success": True, "data": rows[:20]}


@app.get("/session/{session_id}/state", tags=["Auction"])
@app.get("/api/session/{session_id}/state", tags=["Auction"])
async def get_state(session_id: str, viewer: str = ""):
    clean_id = normalize_room_code(session_id)
    state = await ensure_session_loaded(clean_id)
    if not state:
        raise HTTPException(status_code=404, detail="الجلسة غير موجودة")
    return {"success": True, "data": public_state(state, viewer=viewer or None)}


@app.get("/session/{session_id}/team/{player_id}", tags=["Teams"])
@app.get("/api/session/{session_id}/team/{player_id}", tags=["Teams"])
async def reveal_team(session_id: str, player_id: str):
    clean_id = normalize_room_code(session_id)
    await ensure_session_loaded(clean_id)
    team = game.reveal_team(clean_id, player_id)
    if "error" in team:
        raise HTTPException(status_code=404, detail=team["error"])
    return {"success": True, "data": team}


@app.post("/session/{session_id}/match", tags=["Match"])
@app.post("/api/session/{session_id}/match", tags=["Match"])
async def play_match(session_id: str):
    clean_id = normalize_room_code(session_id)
    await ensure_session_loaded(clean_id)
    result = game.play_match(clean_id)
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    state = game.get_auction_state(clean_id)
    public_result = public_match_result(result)
    match_history_store.append({"session_id": clean_id, "played_at": time.time(), **public_result})
    await ws_manager.broadcast(clean_id, {"type": "match_result", "data": public_result})
    await storage.save(clean_id, state)
    sync_session_metrics()
    return {"success": True, "data": public_result}


# ==================== نقطة الدخول ====================
if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", 8080))
    host = os.environ.get("HOST", "0.0.0.0")
    debug = SERVER_INFO["environment"] == "development"
    workers = int(os.environ.get("WORKERS", 1))

    logger.info(f"🚀 Starting Uvicorn on {host}:{port} (workers={workers})")
    uvicorn_target = "app.main:app"
    uvicorn.run(
        uvicorn_target if not debug else app,
        host=host,
        port=port,
        workers=workers,
        log_level="debug" if debug else "info",
        access_log=True,
        reload=debug,
    )
