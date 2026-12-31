"""حفظ غرف الألعاب في Postgres عند توفره حتى تنجو من إعادة تشغيل الخادم.

بدون DATABASE_URL يرجع لملفات محلية (مفيد للاختبار). الحالة تُرمّز
بعلامات صريحة للـ set والمفاتيح الرقمية حتى ترجع كما كانت تمامًا.
"""
import asyncio
import json
import logging
import os
import threading
from pathlib import Path

logger = logging.getLogger("room_store")
_lock = threading.Lock()
_storage = None
_storage_tried = False


def _get_storage():
    global _storage, _storage_tried
    if _storage_tried:
        return _storage
    _storage_tried = True
    url = os.environ.get("DATABASE_URL", "")
    if url.startswith(("postgres://", "postgresql://")):
        try:
            from app.persistent_storage import PostgresKVStorage
            _storage = PostgresKVStorage(url)
            return _storage
        except Exception as e:  # لا توقف اللعبة لو تعطل التخزين
            logger.warning("room_store postgres unavailable: %s", e)
    _storage = None
    return None


def _file_path(key):
    base = Path(os.environ.get("ROOM_STORE_DIR", "sessions"))
    base.mkdir(parents=True, exist_ok=True)
    return base / (key.replace("/", "_") + ".json")


def encode(obj):
    if isinstance(obj, set):
        return {"__set__": [encode(x) for x in obj]}
    if isinstance(obj, tuple):
        return {"__tuple__": [encode(x) for x in obj]}
    if isinstance(obj, dict):
        if any(isinstance(k, int) for k in obj):
            return {"__intdict__": [[k, encode(v)] for k, v in obj.items()]}
        return {str(k): encode(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [encode(x) for x in obj]
    return obj


def decode(obj):
    if isinstance(obj, dict):
        if set(obj) == {"__set__"}:
            return {decode(x) for x in obj["__set__"]}
        if set(obj) == {"__tuple__"}:
            return tuple(decode(x) for x in obj["__tuple__"])
        if set(obj) == {"__intdict__"}:
            return {int(k): decode(v) for k, v in obj["__intdict__"]}
        return {k: decode(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [decode(x) for x in obj]
    return obj


def _save_sync(key, data):
    storage = _get_storage()
    if storage is not None:
        return asyncio.run(storage.save(key, data))
    path = _file_path(key)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    tmp.replace(path)
    return True


def _load_sync(key):
    storage = _get_storage()
    if storage is not None:
        return asyncio.run(storage.load(key))
    path = _file_path(key)
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def save_rooms(name, rooms):
    """لقطة كاملة لغرف لعبة واحدة تحت مفتاح واحد. لا ترفع أبدًا."""
    try:
        with _lock:
            # احتفظ بآخر 200 غرفة حتى لا تتضخم اللقطة
            items = list(rooms.items())[-200:]
            _save_sync("ROOMS-" + name.upper(), {"rooms": encode(dict(items))})
        return True
    except Exception as e:
        logger.warning("save_rooms %s failed: %s", name, e)
        return False


def load_rooms(name):
    try:
        with _lock:
            data = _load_sync("ROOMS-" + name.upper())
        if data and isinstance(data.get("rooms"), (dict, list)):
            rooms = decode(data["rooms"])
            return rooms if isinstance(rooms, dict) else {}
    except Exception as e:
        logger.warning("load_rooms %s failed: %s", name, e)
    return {}


def storage_kind():
    return "postgres" if _get_storage() is not None else "file"
