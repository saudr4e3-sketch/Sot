"""
نظام WebSocket المتقدم مع عداد زمني تلقائي وإدارة الغرف
Advanced WebSocket System with Background Timer & Room Code Management

المميزات:
- نظام مؤقت تلقائي لكل جلسة مزاد (30 ثانية)
- إدارة متقدمة للاتصالات والجلسات بمفاتيح مركبة آمنة (session_id, player_id)
- إنشاء الغرف والانضمام عبر كود الغرفة (room_pin / room_code / session_id) مع تطبيع الأحرف
- معالجة تلقائية لانتهاء الوقت
- بث مباشر آمن لجميع المتصلين في الغرفة (Snapshot Broadcast)
- تكامل مع بوت الذكاء الاصطناعي Goat
- تنظيف تلقائي للموارد والجلسات غير النشطة
- تصحيح منطق تتابع المزاد وانتقال المؤشر
- حزمة بيانات متكاملة للإرسال للواجهة الأمامية
"""

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
import json
import logging
import asyncio
import random
import string
from typing import Dict, Set, Optional, Any, List, Tuple
from datetime import datetime, timedelta
from uuid import uuid4
from enum import Enum

from app.game.auction import AuctionManager
from app.game.match_engine import MatchEngine
from app.game.goat_bot import goat_ai
from app import schemas

logger = logging.getLogger(__name__)

router = APIRouter()

# ==================== Constants ====================

# إعدادات المؤقت
DEFAULT_TIMER_DURATION = 30  # ثانية
TIMER_CHECK_INTERVAL = 0.5   # فحص المؤقت كل نصف ثانية
BOT_RESPONSE_DELAY = 1.5     # تأخير استجابة البوت (محاكاة تفكير)
MAX_CONSECUTIVE_SKIPS = 2    # الحد الأقصى للتخطيات المتتالية
CLEANUP_INTERVAL = 300       # تنظيف الجلسات غير النشطة كل 5 دقائق
TOTAL_POSITIONS = 9          # إجمالي عدد المراكز في المزاد


def normalize_identifier(value: Optional[str]) -> str:
    """تنظيف المعرّفات من المسافات الزائدة"""
    if not value:
        return ""
    return str(value).strip()


def normalize_room_code(code: Optional[str]) -> str:
    """تنظيف كود الغرفة وتوحيده لحروف كبيرة"""
    if not code:
        return ""
    return str(code).strip().upper()


def generate_room_pin(length: int = 6) -> str:
    """توليد كود غرفة مكون من 6 أحرف وأرقام واضحة"""
    chars = string.ascii_uppercase + string.digits
    return "".join(random.choices(chars, k=length))


class TimerStatus(Enum):
    """حالات المؤقت"""
    RUNNING = "running"
    PAUSED = "paused"
    EXPIRED = "expired"
    STOPPED = "stopped"


class SessionTimer:
    """
    مؤقت جلسة المزاد - يدير الوقت المتبقي لكل دور
    """
    def __init__(self, session_id: str, duration: int = DEFAULT_TIMER_DURATION):
        self.session_id = session_id
        self.duration = duration
        self.remaining = duration
        self.status = TimerStatus.STOPPED
        self.started_at: Optional[datetime] = None
        self.last_activity: Optional[datetime] = None
        self.current_player_id: Optional[str] = None
        self._task: Optional[asyncio.Task] = None

    def start(self, player_id: str) -> None:
        """بدء المؤقت للاعب محدد"""
        self.duration = DEFAULT_TIMER_DURATION
        self.remaining = self.duration
        self.status = TimerStatus.RUNNING
        self.started_at = datetime.utcnow()
        self.last_activity = datetime.utcnow()
        self.current_player_id = player_id
        logger.debug(f"⏱️ Timer started for session {self.session_id}, player {player_id}")

    def pause(self) -> None:
        """إيقاف المؤقت مؤقتاً"""
        if self.status == TimerStatus.RUNNING and self.started_at:
            elapsed = (datetime.utcnow() - self.started_at).total_seconds()
            self.remaining = max(0, self.duration - elapsed)
            self.status = TimerStatus.PAUSED
            logger.debug(f"⏸️ Timer paused for session {self.session_id}, remaining: {self.remaining:.1f}s")

    def resume(self) -> None:
        """استئناف المؤقت"""
        if self.status == TimerStatus.PAUSED:
            self.duration = self.remaining
            self.status = TimerStatus.RUNNING
            self.started_at = datetime.utcnow()
            logger.debug(f"▶️ Timer resumed for session {self.session_id}")

    def reset(self, player_id: str = None) -> None:
        """إعادة تعيين المؤقت"""
        self.duration = DEFAULT_TIMER_DURATION
        self.remaining = self.duration
        self.status = TimerStatus.STOPPED if player_id is None else TimerStatus.RUNNING
        self.started_at = datetime.utcnow() if player_id else None
        self.current_player_id = player_id
        self.last_activity = datetime.utcnow()
        logger.debug(f"🔄 Timer reset for session {self.session_id}")

    def stop(self) -> None:
        """إيقاف المؤقت نهائياً"""
        self.status = TimerStatus.STOPPED
        self.current_player_id = None
        if self._task:
            self._task.cancel()
            self._task = None
        logger.debug(f"⏹️ Timer stopped for session {self.session_id}")

    def is_expired(self) -> bool:
        """التحقق مما إذا كان المؤقت قد انتهى"""
        if self.status != TimerStatus.RUNNING or not self.started_at:
            return False
        elapsed = (datetime.utcnow() - self.started_at).total_seconds()
        self.remaining = max(0, self.duration - elapsed)
        return self.remaining <= 0

    def get_remaining(self) -> float:
        """الحصول على الوقت المتبقي"""
        if self.status == TimerStatus.RUNNING and self.started_at:
            elapsed = (datetime.utcnow() - self.started_at).total_seconds()
            self.remaining = max(0, self.duration - elapsed)
        return self.remaining

    def to_dict(self) -> Dict[str, Any]:
        """تحويل إلى قاموس للإرسال"""
        return {
            "remaining": round(self.get_remaining(), 1),
            "duration": self.duration,
            "status": self.status.value,
            "current_player_id": self.current_player_id,
        }


class ConnectionManager:
    """
    مدير الاتصالات والجلسات المتقدم

    يدير:
    - اتصالات WebSocket النشطة بمفاتيح مركبة (session_id, player_id)
    - جلسات المزاد وأكواد الغرف (room_pin / session_id)
    - المؤقتات الخلفية
    - مهام المراقبة المستمرة
    """
    def __init__(self):
        # الاتصالات النشطة بمفتاح مركب: (session_id, player_id) -> WebSocket
        self.active_connections: Dict[Tuple[str, str], WebSocket] = {}

        # جلسات المزاد: session_id -> AuctionManager
        self.sessions: Dict[str, AuctionManager] = {}

        # ربط أكواد الغرف بالجلسات: normalized_pin -> session_id
        self.pin_to_session: Dict[str, str] = {}
        self.session_to_pin: Dict[str, str] = {}

        # بيانات الغرف المنتظرة قبل بدء المزاد: session_id -> dict
        self.waiting_rooms: Dict[str, Dict[str, Any]] = {}

        # مؤقتات الجلسات
        self.timers: Dict[str, SessionTimer] = {}

        # مهام المراقبة
        self._timer_tasks: Dict[str, asyncio.Task] = {}
        self._cleanup_task: Optional[asyncio.Task] = None

        # تتبع معرفات اللاعبين في كل جلسة: session_id -> Set[player_id]
        self.session_players: Dict[str, Set[str]] = {}

        # قفل للعمليات المتزامنة
        self._lock = asyncio.Lock()

        # بدء مهمة التنظيف الدورية
        self._start_cleanup_task()

    def resolve_session_id(self, identifier: Optional[str]) -> str:
        """
        تحويل أي معرف (كود غرفة أو معرف جلسة) إلى معرف الجلسة الموحد
        """
        raw = normalize_identifier(identifier)
        if not raw:
            return ""
        upper_code = normalize_room_code(raw)

        if upper_code in self.pin_to_session:
            return self.pin_to_session[upper_code]
        if raw in self.sessions or raw in self.waiting_rooms or raw in self.session_players:
            return raw
        if upper_code in self.sessions or upper_code in self.waiting_rooms or upper_code in self.session_players:
            return upper_code
        return upper_code

    def register_room_code(self, session_id: str, room_pin: Optional[str] = None) -> str:
        """تسجيل كود غرفة وربطه بمعرف الجلسة"""
        clean_session = normalize_room_code(session_id)
        pin = normalize_room_code(room_pin) if room_pin else self.session_to_pin.get(clean_session)
        if not pin:
            pin = clean_session if len(clean_session) <= 8 else generate_room_pin(6)
            while pin in self.pin_to_session and self.pin_to_session[pin] != clean_session:
                pin = generate_room_pin(6)

        self.pin_to_session[pin] = clean_session
        self.pin_to_session[clean_session] = clean_session
        self.session_to_pin[clean_session] = pin
        return pin

    async def connect(self, websocket: WebSocket, session_id: str, player_id: str) -> Tuple[str, str]:
        """
        قبول اتصال WebSocket جديد وتخزينه بمفتاح مركب (session_id, player_id)
        """
        clean_session = self.resolve_session_id(session_id)
        clean_player = normalize_identifier(player_id)

        try:
            await websocket.accept()
        except Exception as exc:
            logger.error(f"❌ WebSocket accept failed for ({clean_session}, {clean_player}): {exc}", exc_info=True)
            raise

        old_ws: Optional[WebSocket] = None
        async with self._lock:
            key = (clean_session, clean_player)
            if key in self.active_connections and self.active_connections[key] is not websocket:
                old_ws = self.active_connections[key]

            self.active_connections[key] = websocket

            if clean_session not in self.session_players:
                self.session_players[clean_session] = set()
            self.session_players[clean_session].add(clean_player)

            total_conns = len(self.active_connections)

        if old_ws is not None:
            try:
                await old_ws.close(code=1000, reason="Replaced by newer connection")
            except Exception:
                pass

        logger.info(f"✅ Client connected: player={clean_player}, session={clean_session}")
        logger.info(f"📊 Active connections: {total_conns}")
        return clean_session, clean_player

    async def disconnect(self, session_id: str, player_id: str, websocket: Optional[WebSocket] = None) -> None:
        """
        فصل اتصال WebSocket وتنظيف حالة اللاعب من الجلسة بأمان
        """
        clean_session = self.resolve_session_id(session_id)
        clean_player = normalize_identifier(player_id)
        should_stop_timer = False

        async with self._lock:
            key = (clean_session, clean_player)
            current_ws = self.active_connections.get(key)
            if current_ws is not None and (websocket is None or current_ws is websocket):
                del self.active_connections[key]

            if clean_session in self.session_players:
                self.session_players[clean_session].discard(clean_player)
                if not self.session_players[clean_session]:
                    should_stop_timer = True

            total_conns = len(self.active_connections)

        if should_stop_timer:
            await self.stop_session_timer(clean_session)

        logger.info(f"❌ Client disconnected: player={clean_player}, session={clean_session}")
        logger.info(f"📊 Active connections: {total_conns}")

    async def broadcast(self, data: dict, session_id: str = None) -> None:
        """
        بث رسالة لجميع المتصلين أو لجلسة محددة باستخدام لقطة آمنة (Snapshot)
        """
        clean_session = self.resolve_session_id(session_id) if session_id else None

        async with self._lock:
            if clean_session:
                targets = [
                    (sid, pid, ws)
                    for (sid, pid), ws in self.active_connections.items()
                    if sid == clean_session
                ]
            else:
                targets = [
                    (sid, pid, ws)
                    for (sid, pid), ws in self.active_connections.items()
                ]

        disconnected: List[Tuple[str, str, WebSocket]] = []

        for sid, pid, ws in targets:
            try:
                await ws.send_json(data)
            except Exception as e:
                logger.error(f"❌ Error sending to ({sid}, {pid}): {e}")
                disconnected.append((sid, pid, ws))

        for sid, pid, ws in disconnected:
            await self.disconnect(sid, pid, ws)

    async def send_to_player(
        self,
        session_id: str,
        player_id: str,
        data: dict
    ) -> bool:
        """
        إرسال رسالة للاعب محدد
        """
        clean_session = self.resolve_session_id(session_id)
        clean_player = normalize_identifier(player_id)

        async with self._lock:
            ws = self.active_connections.get((clean_session, clean_player))

        if ws is not None:
            try:
                await ws.send_json(data)
                return True
            except Exception as e:
                logger.error(f"❌ Error sending to player {clean_player}: {e}")
                await self.disconnect(clean_session, clean_player, ws)

        return False

    def get_session(self, session_id: str) -> Optional[AuctionManager]:
        """الحصول على جلسة مزاد"""
        clean_session = self.resolve_session_id(session_id)
        return self.sessions.get(clean_session) or self.sessions.get(session_id)

    def create_session(
        self,
        session_id: str,
        player1_id: str,
        player2_id: str
    ) -> AuctionManager:
        """
        إنشاء جلسة مزاد جديدة وربط كود الغرفة بها
        """
        clean_session = self.resolve_session_id(session_id)
        clean_p1 = normalize_identifier(player1_id)
        clean_p2 = normalize_identifier(player2_id)

        auction = AuctionManager(clean_session, clean_p1, clean_p2)
        self.sessions[clean_session] = auction
        self.register_room_code(clean_session)

        # إنشاء مؤقت للجلسة
        self.timers[clean_session] = SessionTimer(clean_session)

        logger.info(f"🎮 Session created: {clean_session} ({clean_p1} vs {clean_p2})")
        return auction

    def get_timer(self, session_id: str) -> Optional[SessionTimer]:
        """الحصول على مؤقت الجلسة"""
        clean_session = self.resolve_session_id(session_id)
        return self.timers.get(clean_session)

    async def start_session_timer(
        self,
        session_id: str,
        player_id: str
    ) -> None:
        """
        بدء المؤقت الخلفي للجلسة
        """
        clean_session = self.resolve_session_id(session_id)
        timer = self.get_timer(clean_session)
        if not timer:
            timer = SessionTimer(clean_session)
            self.timers[clean_session] = timer

        timer.start(player_id)

        # إلغاء المهمة السابقة إذا وجدت
        if clean_session in self._timer_tasks:
            self._timer_tasks[clean_session].cancel()

        # إنشاء مهمة مراقبة جديدة
        self._timer_tasks[clean_session] = asyncio.create_task(
            self._monitor_timer(clean_session)
        )

        logger.info(f"⏱️ Timer started for session {clean_session}, player {player_id}")

    async def stop_session_timer(self, session_id: str) -> None:
        """
        إيقاف المؤقت الخلفي للجلسة
        """
        clean_session = self.resolve_session_id(session_id)
        timer = self.get_timer(clean_session)
        if timer:
            timer.stop()

        if clean_session in self._timer_tasks:
            self._timer_tasks[clean_session].cancel()
            del self._timer_tasks[clean_session]

        logger.info(f"⏹️ Timer stopped for session {clean_session}")

    async def _monitor_timer(self, session_id: str) -> None:
        """
        مهمة مراقبة المؤقت الخلفي
        """
        logger.info(f"🔍 Timer monitoring started for session {session_id}")

        try:
            while True:
                await asyncio.sleep(TIMER_CHECK_INTERVAL)

                timer = self.get_timer(session_id)
                if not timer or timer.status != TimerStatus.RUNNING:
                    break

                await self.broadcast({
                    "type": "timer_update",
                    "session_id": session_id,
                    "timer": timer.to_dict(),
                    "timestamp": datetime.utcnow().isoformat(),
                }, session_id)

                if timer.is_expired():
                    logger.info(f"⏰ Timer expired for session {session_id}, player {timer.current_player_id}")
                    await self._handle_timer_expiration(session_id)
                    break

        except asyncio.CancelledError:
            logger.info(f"🛑 Timer monitoring cancelled for session {session_id}")
        except Exception as e:
            logger.error(f"❌ Timer monitoring error for session {session_id}: {e}")

    async def _handle_timer_expiration(self, session_id: str) -> None:
        """
        معالجة انتهاء المؤقت
        """
        auction = self.get_session(session_id)
        timer = self.get_timer(session_id)

        if not auction or not timer:
            return

        expired_player = timer.current_player_id

        await self.broadcast({
            "type": "timer_expired",
            "session_id": session_id,
            "player_id": expired_player,
            "message": f"⏰ انتهى وقت اللاعب {expired_player}",
            "timestamp": datetime.utcnow().isoformat(),
        }, session_id)

        try:
            success, state = auction.skip_bid(expired_player)

            if success:
                timer.stop()
                payload = self._build_full_payload(session_id, state)

                if state.get("auction_completed"):
                    await self.broadcast({
                        "type": "auction_completed",
                        "session_id": session_id,
                        **payload,
                        "timestamp": datetime.utcnow().isoformat(),
                    }, session_id)
                    logger.info(f"🏁 Auction completed for session {session_id}")
                else:
                    await self.broadcast({
                        "type": "auction_state",
                        "session_id": session_id,
                        **payload,
                        "timestamp": datetime.utcnow().isoformat(),
                    }, session_id)

                    await self._advance_to_next_player(session_id, state)
            else:
                logger.warning(f"⚠️ Timer expiration handling failed for session {session_id}")

        except Exception as e:
            logger.error(f"❌ Error handling timer expiration: {e}")

    async def _advance_to_next_player(self, session_id: str, state: dict) -> None:
        """
        التقدم إلى اللاعب التالي في المزاد
        """
        next_player = state.get("current_turn_player")
        if next_player:
            await self.start_session_timer(session_id, next_player)

            if next_player == "Goat_Bot" or "bot" in str(next_player).lower():
                asyncio.create_task(self._execute_bot_turn(session_id))

    def _build_full_payload(self, session_id: str, state: dict) -> dict:
        """
        بناء حزمة بيانات متكاملة للإرسال للواجهة الأمامية
        """
        clean_session = self.resolve_session_id(session_id)
        auction = self.get_session(clean_session)
        timer = self.get_timer(clean_session)
        room_pin = self.session_to_pin.get(clean_session, clean_session)

        team1_data = self._build_team_data(getattr(auction, "player1_team", []) if auction else [])
        team2_data = self._build_team_data(getattr(auction, "player2_team", []) if auction else [])

        bot_info = {
            "id": "Goat_Bot",
            "name": goat_ai.name if hasattr(goat_ai, "name") else "Goat_Bot",
            "version": goat_ai.version if hasattr(goat_ai, "version") else "1.0",
            "is_bot": True,
            "team": team2_data,
            "budget": state.get("player2_budget", 100),
            "strategy": state.get("bot_strategy", "balanced"),
        }

        current_position = state.get("current_position", {})
        current_player_info = None
        if isinstance(current_position, dict) and current_position:
            current_player_info = {
                "position": current_position.get("position", "Unknown"),
                "rating": current_position.get("rating", 0),
                "name": current_position.get("name", "Unknown Player"),
                "stats": current_position.get("stats", {}),
            }

        payload = {
            "session_id": clean_session,
            "room_pin": room_pin,
            "room_code": room_pin,
            "data": state,
            "auction_state": state,
            "timer": timer.to_dict() if timer else None,
            "team1": team1_data,
            "team2": team2_data,
            "bot_info": bot_info,
            "current_player": current_player_info,
            "highest_bidder": state.get("highest_bidder", None),
            "current_position_index": state.get("auction_index", 0),
            "total_positions": TOTAL_POSITIONS,
            "is_auction_complete": state.get("auction_completed", False),
        }

        return payload

    def _build_team_data(self, team: List[dict]) -> List[dict]:
        """
        بناء بيانات فريق منظمة للواجهة الأمامية
        """
        team_data = []
        for player in team:
            player_info = {
                "id": player.get("id", str(uuid4())),
                "name": player.get("name", "Unknown"),
                "position": player.get("position", "Unknown"),
                "rating": player.get("rating", 0),
                "stats": player.get("stats", {}),
                "card_type": player.get("card_type", "standard"),
                "acquired_for": player.get("acquired_for", 0),
                "acquired_by": player.get("acquired_by", "unassigned"),
            }
            team_data.append(player_info)
        return team_data

    async def _execute_bot_turn(self, session_id: str) -> None:
        """
        تنفيذ دور البوت تلقائياً مع إرسال تحديثات فورية
        """
        try:
            await asyncio.sleep(BOT_RESPONSE_DELAY)

            auction = self.get_session(session_id)
            if not auction:
                return

            state = auction.get_auction_state()

            if state.get("current_turn_player") != "Goat_Bot":
                return

            if state.get("auction_completed"):
                payload = self._build_full_payload(session_id, state)
                await self.broadcast({
                    "type": "auction_completed",
                    "session_id": session_id,
                    **payload,
                    "timestamp": datetime.utcnow().isoformat(),
                }, session_id)
                return

            current_bid = state.get("highest_bid", 0)
            current_position = state.get("current_position", {})
            player_rating = current_position.get("rating", 80) if isinstance(current_position, dict) else 80
            player_position = current_position.get("position", "MID") if isinstance(current_position, dict) else "MID"
            cards_remaining = TOTAL_POSITIONS - state.get("auction_index", 0)

            bot_decision = goat_ai.decide_bid(
                current_bid=current_bid,
                player_rating=player_rating,
                max_budget=state.get("player2_budget", 100),
                position=player_position,
                cards_remaining=cards_remaining
            )

            if bot_decision.get("should_bid") and bot_decision.get("amount", 0) > current_bid:
                bot_amount = bot_decision["amount"]
                success, state = auction.place_bid("Goat_Bot", bot_amount)

                if success:
                    await self.stop_session_timer(session_id)
                    payload = self._build_full_payload(session_id, state)

                    await self.broadcast({
                        "type": "bid_placed",
                        "session_id": session_id,
                        "player_id": "Goat_Bot",
                        "amount": bot_amount,
                        "bot_strategy": bot_decision.get("strategy", "unknown"),
                        **payload,
                        "timestamp": datetime.utcnow().isoformat(),
                    }, session_id)

                    if state.get("auction_completed"):
                        await self.broadcast({
                            "type": "auction_completed",
                            "session_id": session_id,
                            **self._build_full_payload(session_id, state),
                        }, session_id)
                    else:
                        await self._advance_to_next_player(session_id, state)
            else:
                success, state = auction.skip_bid("Goat_Bot")

                if success:
                    await self.stop_session_timer(session_id)
                    payload = self._build_full_payload(session_id, state)

                    await self.broadcast({
                        "type": "turn_skipped",
                        "session_id": session_id,
                        "player_id": "Goat_Bot",
                        "reason": bot_decision.get("reason", "تخطي استراتيجي"),
                        **payload,
                        "timestamp": datetime.utcnow().isoformat(),
                    }, session_id)

                    if state.get("auction_completed"):
                        await self.broadcast({
                            "type": "auction_completed",
                            "session_id": session_id,
                            **self._build_full_payload(session_id, state),
                        }, session_id)
                    else:
                        await self._advance_to_next_player(session_id, state)

        except Exception as e:
            logger.error(f"❌ Error executing bot turn: {e}", exc_info=True)

    def _start_cleanup_task(self) -> None:
        """بدء مهمة تنظيف الجلسات غير النشطة"""
        if self._cleanup_task is None:
            try:
                self._cleanup_task = asyncio.create_task(self._cleanup_inactive_sessions())
            except RuntimeError:
                pass

    async def _cleanup_inactive_sessions(self) -> None:
        """تنظيف الجلسات غير النشطة بشكل دوري"""
        while True:
            try:
                await asyncio.sleep(CLEANUP_INTERVAL)

                current_time = datetime.utcnow()
                sessions_to_remove = []

                for session_id, timer in list(self.timers.items()):
                    if timer.last_activity:
                        inactive_time = (current_time - timer.last_activity).total_seconds()
                        if inactive_time > 1800:
                            sessions_to_remove.append(session_id)

                for session_id in sessions_to_remove:
                    logger.info(f"🧹 Cleaning up inactive session: {session_id}")
                    await self.stop_session_timer(session_id)

                    self.timers.pop(session_id, None)
                    self.sessions.pop(session_id, None)
                    self.waiting_rooms.pop(session_id, None)
                    self.session_players.pop(session_id, None)
                    pin = self.session_to_pin.pop(session_id, None)
                    if pin:
                        self.pin_to_session.pop(pin, None)
                    self.pin_to_session.pop(session_id, None)

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"❌ Cleanup task error: {e}")


# إنشاء مدير الاتصالات العام
manager = ConnectionManager()


# ==================== WebSocket Endpoint ====================

@router.websocket("/game/{session_id}/{player_id}")
async def websocket_endpoint(
    websocket: WebSocket,
    session_id: str,
    player_id: str
):
    """
    نقطة نهاية WebSocket للتواصل المباشر في اللعبة وإدارة الغرف
    """
    try:
        clean_session, clean_player = await manager.connect(websocket, session_id, player_id)
    except Exception as exc:
        logger.error(f"❌ WebSocket handshake failed for ({session_id}, {player_id}): {exc}", exc_info=True)
        try:
            await websocket.close(code=1011, reason="WebSocket handshake failed")
        except Exception:
            pass
        return

    room_pin = manager.register_room_code(clean_session)

    # إرسال تأكيد الاتصال مع كود الغرفة الموحد
    await websocket.send_json({
        "type": "connected",
        "session_id": clean_session,
        "room_pin": room_pin,
        "room_code": room_pin,
        "player_id": clean_player,
        "message": "تم الاتصال بنجاح",
        "timestamp": datetime.utcnow().isoformat(),
    })

    # إذا كانت هناك جلسة نشطة أو غرفة انتظار، أرسل حالتها الحالية للاعب فوراً
    existing_auction = manager.get_session(clean_session)
    if existing_auction:
        state = existing_auction.get_auction_state()
        payload = manager._build_full_payload(clean_session, state)
        await websocket.send_json({
            "type": "auction_state",
            "session_id": clean_session,
            **payload,
            "timestamp": datetime.utcnow().isoformat(),
        })
    elif clean_session in manager.waiting_rooms:
        await websocket.send_json({
            "type": "room_state",
            "session_id": clean_session,
            "room_pin": room_pin,
            "room_code": room_pin,
            **manager.waiting_rooms[clean_session],
            "timestamp": datetime.utcnow().isoformat(),
        })

    try:
        while True:
            try:
                raw_data = await asyncio.wait_for(
                    websocket.receive_json(),
                    timeout=60
                )
            except asyncio.TimeoutError:
                try:
                    await websocket.send_json({
                        "type": "ping",
                        "timestamp": datetime.utcnow().isoformat()
                    })
                except Exception:
                    break
                continue
            except WebSocketDisconnect:
                raise
            except Exception as parse_exc:
                logger.warning(f"⚠️ Invalid JSON from ({clean_session}, {clean_player}): {parse_exc}")
                try:
                    await websocket.send_json({
                        "type": "error",
                        "message": "تنسيق البيانات المرسلة غير صالح (JSON invalid)",
                        "timestamp": datetime.utcnow().isoformat(),
                    })
                except Exception:
                    break
                continue

            if not isinstance(raw_data, dict):
                await websocket.send_json({
                    "type": "error",
                    "message": "يجب إرسال الرسالة ككائن JSON",
                    "timestamp": datetime.utcnow().isoformat(),
                })
                continue

            action = raw_data.get("action") or raw_data.get("type")

            logger.info(
                f"📩 Received action '{action}' from {clean_player} "
                f"in session {clean_session}"
            )

            if action == "create_room":
                await handle_create_room(websocket, clean_session, clean_player, raw_data)
            elif action == "join_room":
                await handle_join_room(websocket, clean_session, clean_player, raw_data)
            elif action == "start_auction":
                await handle_start_auction(websocket, clean_session, clean_player, raw_data)
            elif action in ("add_bot", "init_bot_match"):
                await handle_add_bot(websocket, clean_session, clean_player, raw_data)
            elif action == "place_bid":
                await handle_place_bid(websocket, clean_session, clean_player, raw_data)
            elif action == "skip_bid":
                await handle_skip_bid(websocket, clean_session, clean_player, raw_data)
            elif action == "start_match":
                await handle_start_match(websocket, clean_session, clean_player, raw_data)
            elif action == "get_state":
                await handle_get_state(websocket, clean_session, clean_player, raw_data)
            elif action == "check_timer":
                await handle_check_timer(websocket, clean_session, clean_player, raw_data)
            elif action == "request_new_player":
                await handle_request_new_player(websocket, clean_session, clean_player, raw_data)
            elif action == "ping":
                await websocket.send_json({
                    "type": "pong",
                    "timestamp": datetime.utcnow().isoformat()
                })
            elif action == "pong":
                pass
            else:
                await websocket.send_json({
                    "type": "error",
                    "message": f"إجراء غير معروف: {action}",
                    "timestamp": datetime.utcnow().isoformat(),
                })

    except WebSocketDisconnect:
        logger.info(f"🔌 WebSocket disconnected: ({clean_session}, {clean_player})")
    except Exception as e:
        logger.error(f"❌ WebSocket error for ({clean_session}, {clean_player}): {e}", exc_info=True)
    finally:
        await manager.disconnect(clean_session, clean_player, websocket)


# ==================== Action Handlers ====================

async def handle_create_room(
    websocket: WebSocket,
    session_id: str,
    player_id: str,
    data: dict
) -> None:
    """
    معالج إنشاء غرفة جديدة وتوليد كود الغرفة الموحد
    """
    requested_code = normalize_room_code(data.get("room_pin") or data.get("room_code") or session_id)
    room_pin = manager.register_room_code(session_id, requested_code)

    room_info = {
        "host_id": player_id,
        "guest_id": None,
        "players": [player_id],
        "status": "waiting",
        "room_pin": room_pin,
        "room_code": room_pin,
    }
    manager.waiting_rooms[session_id] = room_info

    await websocket.send_json({
        "type": "room_created",
        "session_id": session_id,
        "room_pin": room_pin,
        "room_code": room_pin,
        "host_id": player_id,
        "players": [player_id],
        "status": "waiting",
        "timestamp": datetime.utcnow().isoformat(),
    })
    logger.info(f"🏠 Room created: session={session_id}, pin={room_pin}, host={player_id}")


async def handle_join_room(
    websocket: WebSocket,
    session_id: str,
    player_id: str,
    data: dict
) -> None:
    """
    معالج انضمام لاعب ثانٍ إلى الغرفة باستخدام كود الغرفة أو معرف الجلسة
    """
    raw_target = data.get("room_pin") or data.get("room_code") or data.get("session_id") or session_id
    target_code = normalize_room_code(raw_target)

    if not target_code:
        await websocket.send_json({
            "type": "error",
            "message": "يرجى إدخال كود الغرفة",
            "timestamp": datetime.utcnow().isoformat(),
        })
        return

    resolved_session = manager.resolve_session_id(target_code)

    # التحقق من وجود الغرفة في غرف الانتظار أو الجلسات النشطة أو المتصلين
    room = manager.waiting_rooms.get(resolved_session)
    auction = manager.get_session(resolved_session)
    connected_in_room = manager.session_players.get(resolved_session, set())

    if not room and not auction and len(connected_in_room) <= 1 and resolved_session != session_id:
        await websocket.send_json({
            "type": "error",
            "message": f"الغرفة ({target_code}) غير موجودة أو انتهت صلاحيتها",
            "timestamp": datetime.utcnow().isoformat(),
        })
        return

    # ربط اتصال اللاعب الحالي بالجلسة المستهدفة إذا كان قد دخل من معرف مؤقت مختلف
    if resolved_session != session_id:
        async with manager._lock:
            ws_obj = manager.active_connections.pop((session_id, player_id), websocket)
            manager.active_connections[(resolved_session, player_id)] = ws_obj
            if session_id in manager.session_players:
                manager.session_players[session_id].discard(player_id)
            manager.session_players.setdefault(resolved_session, set()).add(player_id)

    room_pin = manager.register_room_code(resolved_session, target_code)

    if room:
        if player_id not in room["players"]:
            if len(room["players"]) >= 2:
                await websocket.send_json({
                    "type": "error",
                    "message": "الغرفة ممتلئة بالفعل (الحد الأقصى لاعبان)",
                    "timestamp": datetime.utcnow().isoformat(),
                })
                return
            room["players"].append(player_id)
            room["guest_id"] = player_id
        room["status"] = "ready" if len(room["players"]) >= 2 else "waiting"

        await manager.broadcast({
            "type": "player_joined",
            "session_id": resolved_session,
            "room_pin": room_pin,
            "room_code": room_pin,
            "player_id": player_id,
            "opponent_id": player_id,
            "host_id": room["host_id"],
            "guest_id": room.get("guest_id"),
            "players": room["players"],
            "status": room["status"],
            "timestamp": datetime.utcnow().isoformat(),
        }, resolved_session)
    elif auction:
        state = auction.get_auction_state()
        payload = manager._build_full_payload(resolved_session, state)
        await manager.broadcast({
            "type": "player_joined",
            "session_id": resolved_session,
            "player_id": player_id,
            **payload,
            "timestamp": datetime.utcnow().isoformat(),
        }, resolved_session)
    else:
        # في حال كان اللاعب الأول متصلاً بالجلسة دون استدعاء create_room مسبقاً
        other_players = [p for p in connected_in_room if p != player_id]
        host_id = other_players[0] if other_players else player_id
        room_info = {
            "host_id": host_id,
            "guest_id": player_id if host_id != player_id else None,
            "players": list(dict.fromkeys([host_id, player_id])),
            "status": "ready" if host_id != player_id else "waiting",
            "room_pin": room_pin,
            "room_code": room_pin,
        }
        manager.waiting_rooms[resolved_session] = room_info
        await manager.broadcast({
            "type": "player_joined",
            "session_id": resolved_session,
            "room_pin": room_pin,
            "room_code": room_pin,
            "player_id": player_id,
            "opponent_id": player_id,
            "host_id": host_id,
            "players": room_info["players"],
            "status": room_info["status"],
            "timestamp": datetime.utcnow().isoformat(),
        }, resolved_session)

    logger.info(f"🤝 Player {player_id} joined room {resolved_session} (PIN: {room_pin})")


async def handle_start_auction(
    websocket: WebSocket,
    session_id: str,
    player_id: str,
    data: dict
) -> None:
    """
    معالج بدء المزاد مع دعم الجلسات المشتركة
    """
    room = manager.waiting_rooms.get(session_id)
    opponent_id = data.get("opponent_id")

    if not opponent_id and room:
        other_players = [p for p in room.get("players", []) if p != player_id]
        opponent_id = other_players[0] if other_players else None

    if not opponent_id:
        connected_others = [p for p in manager.session_players.get(session_id, set()) if p != player_id]
        opponent_id = connected_others[0] if connected_others else "Goat_Bot"

    if session_id not in manager.sessions:
        host_id = room["host_id"] if room and room.get("host_id") else player_id
        guest_id = opponent_id if host_id == player_id else player_id
        auction = manager.create_session(session_id, host_id, guest_id)
        state = auction.start_auction()
        logger.info(f"🆕 New auction session created: {session_id} ({host_id} vs {guest_id})")
    else:
        auction = manager.get_session(session_id)
        state = auction.get_auction_state()
        logger.info(f"🔗 Player {player_id} joined existing session: {session_id}")

    payload = manager._build_full_payload(session_id, state)

    current_turn = state.get("current_turn_player", player_id)
    await manager.start_session_timer(session_id, current_turn)

    await manager.broadcast({
        "type": "auction_started",
        "session_id": session_id,
        **payload,
        "timer": manager.get_timer(session_id).to_dict(),
        "timestamp": datetime.utcnow().isoformat(),
    }, session_id)

    if current_turn == "Goat_Bot" or "bot" in str(current_turn).lower():
        asyncio.create_task(manager._execute_bot_turn(session_id))

    logger.info(f"🚀 Auction started for session {session_id}")


async def handle_add_bot(
    websocket: WebSocket,
    session_id: str,
    player_id: str,
    data: dict
) -> None:
    """
    معالج إضافة البوت كخصم وبدء المباراة ضد البوت
    """
    bot_id = "Goat_Bot"

    if session_id not in manager.sessions:
        auction = manager.create_session(session_id, player_id, bot_id)
        state = auction.start_auction()
    else:
        auction = manager.get_session(session_id)
        state = auction.get_auction_state()

    payload = manager._build_full_payload(session_id, state)

    current_turn = state.get("current_turn_player", player_id)
    await manager.start_session_timer(session_id, current_turn)

    await manager.broadcast({
        "type": "auction_started",
        "session_id": session_id,
        "bot_name": goat_ai.name if hasattr(goat_ai, "name") else "Goat_Bot",
        "bot_version": goat_ai.version if hasattr(goat_ai, "version") else "1.0",
        **payload,
        "timer": manager.get_timer(session_id).to_dict(),
        "timestamp": datetime.utcnow().isoformat(),
    }, session_id)

    if current_turn == bot_id:
        asyncio.create_task(manager._execute_bot_turn(session_id))

    logger.info(f"🤖 Bot Goat joined session {session_id} against {player_id}")


async def handle_place_bid(
    websocket: WebSocket,
    session_id: str,
    player_id: str,
    data: dict
) -> None:
    """
    معالج تقديم المزايدة مع استجابة البوت التلقائية وتحديث المؤشر
    """
    amount = data.get("amount")

    if amount is None or amount <= 0:
        await websocket.send_json({
            "type": "error",
            "message": "قيمة المزايدة غير صالحة",
        })
        return

    auction = manager.get_session(session_id)
    if not auction:
        await websocket.send_json({
            "type": "error",
            "message": "جلسة المزاد غير موجودة",
        })
        return

    success, state = auction.place_bid(player_id, amount)

    if success:
        await manager.stop_session_timer(session_id)
        payload = manager._build_full_payload(session_id, state)

        await manager.broadcast({
            "type": "bid_placed",
            "session_id": session_id,
            "player_id": player_id,
            "amount": amount,
            **payload,
            "timestamp": datetime.utcnow().isoformat(),
        }, session_id)

        if state.get("auction_completed"):
            await manager.broadcast({
                "type": "auction_completed",
                "session_id": session_id,
                **manager._build_full_payload(session_id, state),
            }, session_id)
        else:
            await manager._advance_to_next_player(session_id, state)
    else:
        await websocket.send_json({
            "type": "bid_failed",
            "message": state if isinstance(state, str) else "فشل تنفيذ المزايدة",
        })


async def handle_skip_bid(
    websocket: WebSocket,
    session_id: str,
    player_id: str,
    data: dict
) -> None:
    """
    معالج تخطي الدور في المزاد والانتقال للاعب أو البطاقة التالية
    """
    auction = manager.get_session(session_id)
    if not auction:
        await websocket.send_json({
            "type": "error",
            "message": "جلسة المزاد غير موجودة",
        })
        return

    success, state = auction.skip_bid(player_id)

    if success:
        await manager.stop_session_timer(session_id)
        payload = manager._build_full_payload(session_id, state)

        await manager.broadcast({
            "type": "turn_skipped",
            "session_id": session_id,
            "player_id": player_id,
            **payload,
            "timestamp": datetime.utcnow().isoformat(),
        }, session_id)

        if state.get("auction_completed"):
            await manager.broadcast({
                "type": "auction_completed",
                "session_id": session_id,
                **manager._build_full_payload(session_id, state),
                "timestamp": datetime.utcnow().isoformat(),
            }, session_id)
        else:
            await manager._advance_to_next_player(session_id, state)
    else:
        await websocket.send_json({
            "type": "error",
            "message": state if isinstance(state, str) else "تعذر تخطي الدور",
        })


async def handle_start_match(
    websocket: WebSocket,
    session_id: str,
    player_id: str,
    data: dict
) -> None:
    """
    معالج بدء محاكاة المباراة بعد اكتمال تشكيلات الفريقين
    """
    auction = manager.get_session(session_id)
    if not auction:
        await websocket.send_json({
            "type": "error",
            "message": "جلسة المزاد غير موجودة لبدء المباراة",
        })
        return

    await manager.stop_session_timer(session_id)

    try:
        match_engine = MatchEngine()
        team1 = getattr(auction, "player1_team", [])
        team2 = getattr(auction, "player2_team", [])
        p1_id = getattr(auction, "player1_id", player_id)
        p2_id = getattr(auction, "player2_id", "Goat_Bot")

        if hasattr(match_engine, "simulate_match"):
            result = match_engine.simulate_match(
                team1=team1,
                team2=team2,
                player1_id=p1_id,
                player2_id=p2_id,
            )
        elif hasattr(auction, "play_match"):
            result = auction.play_match()
        else:
            result = {"winner_id": p1_id, "score": "2 - 1"}

        await manager.broadcast({
            "type": "match_completed",
            "session_id": session_id,
            "match_result": result,
            "winner_id": result.get("winner_id") if isinstance(result, dict) else None,
            "commentary": result.get("commentary", []) if isinstance(result, dict) else [],
            "timestamp": datetime.utcnow().isoformat(),
        }, session_id)
    except Exception as exc:
        logger.error(f"❌ Match simulation error in {session_id}: {exc}", exc_info=True)
        await websocket.send_json({
            "type": "error",
            "message": f"حدث خطأ أثناء محاكاة المباراة: {exc}",
        })


async def handle_get_state(
    websocket: WebSocket,
    session_id: str,
    player_id: str,
    data: dict
) -> None:
    """
    معالج طلب الحالة الحالية للجلسة أو الغرفة
    """
    auction = manager.get_session(session_id)
    if auction:
        state = auction.get_auction_state()
        payload = manager._build_full_payload(session_id, state)
        await websocket.send_json({
            "type": "auction_state",
            "session_id": session_id,
            **payload,
            "timestamp": datetime.utcnow().isoformat(),
        })
        return

    room = manager.waiting_rooms.get(session_id)
    if room:
        await websocket.send_json({
            "type": "room_state",
            "session_id": session_id,
            **room,
            "timestamp": datetime.utcnow().isoformat(),
        })
        return

    await websocket.send_json({
        "type": "error",
        "message": f"الجلسة ({session_id}) غير موجودة",
        "timestamp": datetime.utcnow().isoformat(),
    })


async def handle_check_timer(
    websocket: WebSocket,
    session_id: str,
    player_id: str,
    data: dict
) -> None:
    """
    معالج التحقق الفوري من حالة المؤقت
    """
    timer = manager.get_timer(session_id)
    if not timer:
        await websocket.send_json({
            "type": "timer_update",
            "session_id": session_id,
            "timer": {
                "remaining": 0,
                "duration": DEFAULT_TIMER_DURATION,
                "status": TimerStatus.STOPPED.value,
                "current_player_id": None,
            },
            "timestamp": datetime.utcnow().isoformat(),
        })
        return

    await websocket.send_json({
        "type": "timer_update",
        "session_id": session_id,
        "timer": timer.to_dict(),
        "timestamp": datetime.utcnow().isoformat(),
    })


async def handle_request_new_player(
    websocket: WebSocket,
    session_id: str,
    player_id: str,
    data: dict
) -> None:
    """
    معالج طلب بطاقة لاعب بديلة في حال اكتشاف تكرار
    """
    auction = manager.get_session(session_id)
    if not auction:
        return

    exclude_ids = set(data.get("exclude_ids") or [])
    if hasattr(auction, "reroll_current_player"):
        success, state = auction.reroll_current_player(exclude_ids=exclude_ids)
        if success:
            payload = manager._build_full_payload(session_id, state)
            await manager.broadcast({
                "type": "auction_state",
                "session_id": session_id,
                **payload,
                "timestamp": datetime.utcnow().isoformat(),
            }, session_id)
            return

    state = auction.get_auction_state()
    payload = manager._build_full_payload(session_id, state)
    await websocket.send_json({
        "type": "auction_state",
        "session_id": session_id,
        **payload,
        "timestamp": datetime.utcnow().isoformat(),
    })
