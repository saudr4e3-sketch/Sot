"""
OSM FUT Dual Battle - Advanced Auction & Game Logic Engine
==========================================================
نظام إدارة المزادات، الجلسات، قاعدة البيانات الضخمة (لاعبين ومدربين)، والذكاء الاصطناعي للبوت.
"""

import random
import string
import uuid
from datetime import datetime, timezone
from typing import Dict, List, Any, Optional

# ==================== ثوابت وتصنيفات اللعبة ====================
AUCTION_POSITIONS = ["GK", "DEF", "MID", "ATT", "COACH"]
POSITION_DISPLAY = {
    "GK": "حارس مرمى",
    "DEF": "مدافع",
    "MID": "خط وسط",
    "ATT": "مهاجم",
    "COACH": "مدرب تكتيكي"
}

# ==================== قاعدة البيانات الضخمة (اللاعبين والمدربين) ====================
def generate_massive_database() -> Dict[str, List[Dict[str, Any]]]:
    db = {"GK": [], "DEF": [], "MID": [], "ATT": [], "COACH": []}
    
    first_names = [
        "محمد", "أحمد", "عمر", "خالد", "يوسف", "إبراهيم", "كريستيانو",
        "ليونيل", "كيفين", "كيليان", "جود", "فينيسيوس", "رودري", "إيرلينغ", "لامين"
    ]
    last_names = [
        "الدوسري", "العمري", "البلوي", "المالكي", "الشهري", "سيلفا",
        "موسيالا", "رودريغو", "بيلينغهام", "مبابي", "هالاند", "يامال", "ميسي", "رونالدو"
    ]

    for pos in ["GK", "DEF", "MID", "ATT"]:
        for i in range(1, 51):
            name = f"{random.choice(first_names)} {random.choice(last_names)} {i}"
            if i <= 15:
                tier = "weak"
                ovr = random.randint(70, 76)
                base_price = random.randint(5, 15)
            elif i <= 35:
                tier = "mid"
                ovr = random.randint(77, 85)
                base_price = random.randint(16, 35)
            else:
                tier = "strong"
                ovr = random.randint(86, 95)
                base_price = random.randint(36, 75)

            db[pos].append({
                "id": f"{pos.lower()}_{i}",
                "name": name,
                "position": pos,
                "ovr": ovr,
                "tier": tier,
                "base_price": base_price,
                "image": f"https://cdn.sofifa.net/players/0{random.randint(100,999)}/24_120.png"
            })

    coach_styles = ["هجومي شامل", "دفاع حديدي", "استحواذ وسط", "مرتدات سريعة"]
    for i in range(1, 51):
        db["COACH"].append({
            "id": f"coach_{i}",
            "name": f"المدرب {random.choice(first_names)} {i}",
            "position": "COACH",
            "tactics": random.choice(coach_styles),
            "boost": random.randint(2, 6),
            "base_price": random.randint(10, 30),
            "image": f"https://cdn.sofifa.net/teams/0{random.randint(10,99)}/60.png"
        })

    return db

GLOBAL_PLAYERS_DB = generate_massive_database()


def normalize_room_code(code: Optional[str]) -> str:
    """تنظيف كود الغرفة من المسافات وتوحيده لحروف كبيرة"""
    if not code:
        return ""
    return str(code).strip().upper()


# ==================== كلاس إدارة نظام المزاد واللعبة ====================
class OSMDualBattle:
    def __init__(self):
        self.sessions: Dict[str, Dict[str, Any]] = {}

    def _generate_unique_code(self, length: int = 6) -> str:
        chars = string.ascii_uppercase + string.digits
        while True:
            code = "".join(random.choices(chars, k=length))
            if code not in self.sessions:
                return code

    def create_session(self, player_id: str, vs_bot: bool = False) -> Dict[str, Any]:
        session_id = self._generate_unique_code(6)
        
        auction_pool = []
        for pos in AUCTION_POSITIONS:
            if GLOBAL_PLAYERS_DB[pos]:
                auction_pool.append(random.choice(GLOBAL_PLAYERS_DB[pos]))

        players = {
            player_id: {"budget": 150, "squad": [], "ovr": 85}
        }
        if vs_bot:
            players["Bot_AI"] = {"budget": 150, "squad": [], "ovr": 85}

        self.sessions[session_id] = {
            "session_id": session_id,
            "room_code": session_id,
            "host": player_id,
            "guest": "Bot_AI" if vs_bot else None,
            "vs_bot": vs_bot,
            "status": "waiting",  # waiting, active, finished
            "current_round": 0,
            "auction_pool": auction_pool,
            "current_card": None,
            "current_bid": 0,
            "highest_bidder": None,
            "timer": 30,
            "players": players
        }
        return self.sessions[session_id]

    def get_session(self, session_id: str) -> Optional[Dict[str, Any]]:
        clean_id = normalize_room_code(session_id)
        return self.sessions.get(clean_id) or self.sessions.get(session_id)

    def join_session(self, room_code: str, player_id: str) -> Dict[str, Any]:
        clean_code = normalize_room_code(room_code)
        if not clean_code:
            return {"success": False, "error": "يرجى إدخال كود الغرفة"}

        session = self.get_session(clean_code)
        if not session:
            return {"success": False, "error": f"الغرفة ({clean_code}) غير موجودة أو انتهت"}

        # السماح بإعادة الاتصال لنفس اللاعب الموجود مسبقاً في الغرفة
        if player_id in session["players"]:
            return {"success": True, "session": session, "reconnected": True}

        # التحقق إذا كانت الغرفة ممتلئة
        real_players = [p for p in session["players"].keys() if p != "Bot_AI"]
        if len(real_players) >= 2:
            return {"success": False, "error": "الغرفة ممتلئة بالفعل"}

        # إزالة البوت إذا كان موجوداً واستبداله باللاعب الحقيقي
        if "Bot_AI" in session["players"]:
            del session["players"]["Bot_AI"]

        session["players"][player_id] = {"budget": 150, "squad": [], "ovr": 85}
        session["guest"] = player_id
        session["vs_bot"] = False

        return {"success": True, "session": session}

    def start_auction(self, session_id: str) -> Dict[str, Any]:
        session = self.get_session(session_id)
        if not session:
            return {"error": "الجلسة غير موجودة"}
        
        session["status"] = "active"
        return self.load_next_card(session["session_id"])

    def load_next_card(self, session_id: str) -> Dict[str, Any]:
        session = self.get_session(session_id)
        if not session:
            return {"error": "الجلسة غير موجودة"}

        pool = session["auction_pool"]
        if session["current_round"] < len(pool):
            session["current_card"] = pool[session["current_round"]]
            session["current_bid"] = session["current_card"]["base_price"]
            session["highest_bidder"] = None
            session["timer"] = 30
            session["current_round"] += 1
            return {"success": True, "card": session["current_card"], "status": "bidding"}
        else:
            session["status"] = "finished"
            return {"success": True, "status": "auction_ended"}

    def place_bid(self, session_id: str, player_id: str, amount: float) -> Dict[str, Any]:
        session = self.get_session(session_id)
        if not session or session["status"] != "active":
            return {"success": False, "result": {"error": "المزاد غير فعال"}}

        if player_id not in session["players"]:
            return {"success": False, "result": {"error": "اللاعب غير مسجل في هذه الغرفة"}}

        if session.get("highest_bidder") == player_id:
            return {"success": False, "result": {"error": "أنت صاحب أعلى مزايدة بالفعل"}}

        # حجز حد أدنى لكل مركز متبقٍ بعد هذه الجولة حتى لا تُستنزف الميزانية
        remaining_rounds = max(0, len(session["auction_pool"]) - session["current_round"])
        min_reserve_per_round = 1
        if session["players"][player_id]["budget"] - amount < remaining_rounds * min_reserve_per_round:
            return {"success": False, "result": {"error": "يجب حجز ميزانية للمراكز المتبقية"}}

        if amount <= session["current_bid"]:
            return {"success": False, "result": {"error": "مبلغ العرض يجب أن يكون أكبر من السعر الحالي"}}

        if session["players"][player_id]["budget"] < amount:
            return {"success": False, "result": {"error": "الميزانية لا تكفي"}}

        session["current_bid"] = amount
        session["highest_bidder"] = player_id
        session["timer"] = 30

        return {
            "success": True,
            "current_bid": amount,
            "highest_bidder": player_id,
            "timer": 30
        }

    def skip_turn(self, session_id: str, player_id: str) -> Dict[str, Any]:
        session = self.get_session(session_id)
        if not session:
            return {"success": False, "result": {"error": "الجلسة غير موجودة"}}

        if player_id not in session["players"]:
            return {"success": False, "result": {"error": "اللاعب غير مسجل في هذه الغرفة"}}

        if session["status"] != "active" or not session.get("current_card"):
            return {"success": False, "result": {"error": "لا توجد جولة مزاد فعالة"}}

        other_players = [p for p in session["players"].keys() if p != player_id]
        winner = other_players[0] if other_players else session["host"]
        card = session["current_card"]
        
        if session["highest_bidder"] and card:
            winner = session["highest_bidder"]
            winning_price = session["current_bid"]
            session["players"][winner]["squad"].append(card)
            session["players"][winner]["budget"] -= winning_price

        next_result = self.load_next_card(session["session_id"])
        return {
            "success": True,
            "message": f"انتهت الجولة لصالح {winner}",
            "next_card_data": next_result
        }

    def get_auction_state(self, session_id: str) -> Dict[str, Any]:
        session = self.get_session(session_id)
        if not session:
            return {"error": "الجلسة غير موجودة"}
        return session

    def reveal_team(self, session_id: str, player_id: str) -> Dict[str, Any]:
        session = self.get_session(session_id)
        if not session:
            return {"error": "الجلسة غير موجودة"}
        return {"player_id": player_id, "squad": session["players"].get(player_id, {}).get("squad", [])}

    def play_match(self, session_id: str) -> Dict[str, Any]:
        session = self.get_session(session_id)
        if not session:
            return {"error": "الجلسة غير موجودة"}

        player_ids = list(session["players"].keys())
        p1 = player_ids[0]
        p2 = player_ids[1] if len(player_ids) > 1 else "Bot_AI"

        p1_ovr = session["players"][p1]["ovr"]
        p2_ovr = session["players"].get(p2, {"ovr": 85})["ovr"]

        p1_goals = random.randint(0, 4) if p1_ovr >= p2_ovr else random.randint(0, 2)
        p2_goals = random.randint(0, 3)

        winner = p1 if p1_goals > p2_goals else (p2 if p2_goals > p1_goals else "تعادل")

        return {
            "match_result": {
                p1: p1_goals,
                p2: p2_goals,
                "winner": winner
            }
        }
