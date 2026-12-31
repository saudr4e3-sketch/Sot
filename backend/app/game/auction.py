"""
OSM FUT Dual Battle - Advanced Auction & Game Logic Engine
==========================================================
نظام إدارة المزادات، الجلسات، قاعدة البيانات الضخمة (لاعبين ومدربين)، والذكاء الاصطناعي للبوت.
"""

import json
import os
import random
import math
import string
import time
import urllib.parse
import uuid
from datetime import datetime, timezone
from typing import Dict, List, Any, Optional

# ==================== ثوابت وتصنيفات اللعبة ====================
# تسلسل الجولات التسع: حارس، مدافعان، وسط×3، مهاجمان، ومدرب واحد فقط في الجولة الأخيرة
# (قرار سعود 2026-12-30: لا يظهر إلا مدرب واحد للمزايدة من الأساس)
AUCTION_POSITIONS = ["GK", "DEF", "DEF", "MID", "MID", "MID", "ATT", "ATT", "MGR"]
# مراكز قاعدة البيانات الفريدة (COACH في البيانات يقابل MGR في التسلسل)
DATABASE_POSITIONS = ["GK", "DEF", "MID", "ATT", "COACH"]
POSITION_DISPLAY = {
    "GK": "حارس مرمى",
    "DEF": "مدافع",
    "MID": "خط وسط",
    "ATT": "مهاجم",
    "COACH": "مدرب تكتيكي",
    "MGR": "مدرب"
}

# أوزان المباراة المعتمدة من سعود: 45٪ قوة الفريق + 25٪ تكتيك المدرب + 30٪ حظ
MATCH_WEIGHTS = {"luck": 0.30, "squad_strength": 0.45, "manager_tactic": 0.25}

def compute_squad_ovr(squad):
    """قوة الفريق من التشكيلة المشتراة: متوسط OVR اللاعبين + دفعة المدرب."""
    ratings=[c.get("ovr") for c in squad if isinstance(c.get("ovr"),(int,float))]
    boosts=[c.get("boost",0) for c in squad if c.get("position") in ("COACH","MGR")]
    if not ratings:
        return 0
    return round(sum(ratings)/len(ratings) + sum(boosts), 1)

def compute_tactic_score(squad):
    boosts=[c.get("boost",0) for c in squad if c.get("position") in ("COACH","MGR")]
    return min(100, 50 + sum(boosts)*5) if boosts else 50

def squad_breakdown(squad):
    """تفصيل قوة الفريق: متوسط البطاقات + دفعة المدرب - عقوبة اختلال المراكز."""
    ratings=[c.get("ovr") for c in squad if isinstance(c.get("ovr"),(int,float))]
    boosts=[c.get("boost",0) for c in squad if c.get("position") in ("COACH","MGR")]
    counts={p:0 for p in ("GK","DEF","MID","ATT","MGR")}
    for c in squad:
        pos="MGR" if c.get("position") in ("COACH","MGR") else c.get("position")
        if pos in counts:
            counts[pos]+=1
    # فريق بلا حارس يتضرر فعليًا، وغياب أي خط أساسي له ثمن واضح
    penalties={"GK":8,"DEF":4,"MID":3,"ATT":4,"MGR":3}
    balance_penalty=sum(v for p,v in penalties.items() if counts[p]==0)
    base=round(sum(ratings)/len(ratings),1) if ratings else 0
    coach_boost=sum(boosts)
    effective=round(max(0, base+coach_boost-balance_penalty),1)
    return {
        "base_average": base,
        "coach_boost": coach_boost,
        "balance_penalty": balance_penalty,
        "effective_ovr": effective,
        "counts": counts,
        "missing_positions": [p for p,n in counts.items() if n==0],
    }

def _poisson(lam):
    limit=math.exp(-lam); k=0; p=1.0
    while True:
        p*=random.random()
        if p<=limit:
            return k
        k+=1

# ==================== قاعدة البيانات الضخمة (اللاعبين والمدربين) ====================
def _player_image(name: str, position: str) -> str:
    """صورة بطاقة مولّدة بالاسم (أفاتار أحرف) تعمل دائمًا ولا تنكسر."""
    colors = {"GK": "0E6B57", "DEF": "2B1A0E", "MID": "B9822E", "ATT": "C63B2A", "COACH": "3B2413", "MGR": "3B2413"}
    q = urllib.parse.urlencode({"name": name, "background": colors.get(position, "2B1A0E"),
                                "color": "FFF8E8", "size": 512, "bold": "true", "format": "png"})
    return f"https://ui-avatars.com/api/?{q}"


def load_players_database() -> Dict[str, List[Dict[str, Any]]]:
    """يقرأ بيانات سعود الأصلية players.json (120 لاعبًا ومدربًا بقوى واقعية).

    القوة (rating/ovr) داخلية: تُستخدم في قوة الفريق والمحاكاة،
    ولا تُرسل للواجهة أثناء المزاد (مزاد أعمى: الاسم والصورة فقط).
    """
    here = os.path.dirname(os.path.abspath(__file__))
    candidates = [
        os.path.join(here, "..", "data", "players.json"),          # backend/app/data/
        os.path.join(here, "..", "..", "..", "app", "data", "players.json"),  # repo root app/data/
        os.path.join(os.getcwd(), "app", "data", "players.json"),
        os.path.join(os.getcwd(), "backend", "app", "data", "players.json"),
    ]
    raw = None
    for path in candidates:
        try:
            with open(os.path.normpath(path), encoding="utf-8") as fh:
                raw = json.load(fh)
            break
        except Exception:
            continue
    db = {"GK": [], "DEF": [], "MID": [], "ATT": [], "COACH": []}
    if not isinstance(raw, dict):
        return db
    for key, items in raw.items():
        pos = "COACH" if key in ("MGR", "COACH") else key
        if pos not in db or not isinstance(items, list):
            continue
        for i, item in enumerate(items, 1):
            if not isinstance(item, dict) or not item.get("name"):
                continue
            rating = item.get("rating", item.get("ovr", 80))
            # تفاوت أوضح حسب المستوى الحقيقي (طلب سعود): البيانات الأصلية
            # متقاربة 81-95، فتُمدَّد القوة الفعلية بترتيبها نفسه إلى مدى
            # أوسع يقارب 59-97 حتى يفرق النجم عن العادي بالمزاد والمحاكاة.
            # الأسماء والصور والترتيب كما هي، والقوة تبقى مخفية حتى المحاكاة.
            strength = max(45, min(97, round(50 + (rating - 78) * 3)))
            card = {
                "id": f"{pos.lower()}_{i}",
                "name": item["name"],
                "position": pos,
                "ovr": strength,
                "rating": strength,
                "club": item.get("club", ""),
                "nationality": item.get("nationality", ""),
                "base_price": max(3, rating - 78),
                "image": item.get("image") or _player_image(item["name"], pos),
            }
            if pos == "COACH":
                card["boost"] = max(0, round((strength - 75) / 3))
                card["tactics"] = item.get("tactics", "")
            db[pos].append(card)
    return db


def generate_massive_database() -> Dict[str, List[Dict[str, Any]]]:
    return load_players_database()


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

    def create_session(self, player_id: str, vs_bot: bool = False, bot_difficulty: str = "normal") -> Dict[str, Any]:
        session_id = self._generate_unique_code(6)
        
        auction_pool = []
        used_ids = set()
        for pos in AUCTION_POSITIONS:
            db_pos = "COACH" if pos == "MGR" else pos
            candidates = [c for c in GLOBAL_PLAYERS_DB[db_pos] if c["id"] not in used_ids]
            if candidates:
                card = dict(random.choice(candidates))
                card["position"] = pos
                used_ids.add(card["id"])
                auction_pool.append(card)

        players = {
            player_id: {"budget": 150, "squad": [], "ovr": 0}
        }
        if vs_bot:
            players["Bot_AI"] = {"budget": 150, "squad": [], "ovr": 0}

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
            "turn": player_id,
            "awarded_cards": [],
            "timer": 30,
            "round_deadline": None,
            "players": players,
            "bid_log": [],
            "last_result": None,
            "bot_difficulty": bot_difficulty if bot_difficulty in ("easy","normal","hard") else "normal",
            "bot_aggression": round(random.uniform(0.85,1.15),2),
            "match_result": None,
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

        session["players"][player_id] = {"budget": 150, "squad": [], "ovr": 0}
        session["guest"] = player_id
        session["vs_bot"] = False

        return {"success": True, "session": session}

    def start_auction(self, session_id: str) -> Dict[str, Any]:
        session = self.get_session(session_id)
        if not session:
            return {"error": "الجلسة غير موجودة"}
        
        if session["status"] == "active" and session.get("current_card"):
            return {"success": True, "card": session["current_card"], "status": "bidding"}
        # أونلاين: ما يبدأ المزاد ولا المؤقت قبل دخول الخصم فعليًا
        real_players = [p for p in session["players"] if p != "Bot_AI"]
        if not session.get("vs_bot") and len(real_players) < 2:
            session["status"] = "waiting"
            return {"success": False, "status": "waiting", "error": "ننتظر دخول خصمك"}
        session["status"] = "active"
        result = self.load_next_card(session["session_id"])
        self._bot_opening_bid(session)
        return result

    def load_next_card(self, session_id: str) -> Dict[str, Any]:
        session = self.get_session(session_id)
        if not session:
            return {"error": "الجلسة غير موجودة"}

        pool = session["auction_pool"]
        if session["current_round"] < len(pool):
            session["current_card"] = pool[session["current_round"]]
            session["current_bid"] = session["current_card"]["base_price"]
            session["highest_bidder"] = None
            _players = list(session["players"].keys())
            session["turn"] = _players[session["current_round"] % len(_players)] if _players else session["host"]
            session["timer"] = 30
            session["round_deadline"] = time.time() + 30
            session["current_round"] += 1
            return {"success": True, "card": session["current_card"], "status": "bidding"}
        else:
            self._ensure_complete_squads(session)
            session["status"] = "finished"
            return {"success": True, "status": "auction_ended"}

    def _log(self, session, action, player, amount=None):
        card = session.get("current_card") or {}
        session.setdefault("bid_log", []).append({
            "round": session.get("current_round"),
            "action": action,
            "player": player,
            "amount": amount,
            "card_name": card.get("name"),
        })
        session["bid_log"] = session["bid_log"][-30:]

    def _replacement_card(self, session, position):
        """بديل الخاسر: لاعب عشوائي آخر من نفس المركز من بيانات اللعبة.

        نسب سعود: 20٪ أسطوري، 30٪ قوي، 40٪ عادي، 10٪ حظ (أي لاعب).
        حدود الفئات على القوة الممدودة: أسطوري 85+، قوي 76-84، عادي 75 وتحت.
        """
        db_pos = "COACH" if position in ("MGR", "COACH") else position
        used = {c.get("id") for c in session.get("auction_pool", [])}
        for p in session["players"].values():
            used.update(c.get("id") for c in p.get("squad", []))
        candidates = [c for c in GLOBAL_PLAYERS_DB.get(db_pos, []) if c["id"] not in used]
        if not candidates:
            # ضمان التشكيلة كاملة: لا يبقى مركز فارغ أبدًا (خصوصًا الحارس)
            in_squads = {c.get("id") for pl in session["players"].values() for c in pl.get("squad", [])}
            candidates = [c for c in GLOBAL_PLAYERS_DB.get(db_pos, []) if c["id"] not in in_squads]
        if not candidates:
            candidates = list(GLOBAL_PLAYERS_DB.get(db_pos, []))
        if not candidates:
            return None
        # نسب سعود للبديل: 20٪ أسطوري، 30٪ قوي، 40٪ عادي، 10٪ حظ (أي لاعب)
        # الفئات بالقوة الممدودة: أسطوري 85+، قوي 76-84، عادي 75 وتحت
        roll = random.random()
        if roll < 0.20:
            tier, pool = "أسطوري", [c for c in candidates if (c.get("ovr") or 0) >= 85]
        elif roll < 0.50:
            tier, pool = "قوي", [c for c in candidates if 76 <= (c.get("ovr") or 0) <= 84]
        elif roll < 0.90:
            tier, pool = "عادي", [c for c in candidates if (c.get("ovr") or 0) <= 75]
        else:
            tier, pool = "حظ", candidates
        if not pool:  # فئة فارغة بهذا المركز: أي بديل متاح
            pool = candidates
        card = dict(random.choice(pool))
        if card.get("id") in used:
            card["id"] = f"{card.get('id')}-repl-{random.randint(100000, 999999)}"
        card["position"] = position
        card["replacement"] = True
        card["replacement_tier"] = tier
        return card


    def _ensure_complete_squads(self, session):
        """كل تشكيلة كاملة قبل المحاكاة: GK + DEF×2 + MID×3 + ATT×2 + مدرب."""
        required = {"GK": 1, "DEF": 2, "MID": 3, "ATT": 2, "MGR": 1}
        for pid, pl in session["players"].items():
            for pos, need in required.items():
                have = sum(1 for c in pl.get("squad", [])
                           if ("MGR" if c.get("position") in ("COACH", "MGR") else c.get("position")) == pos)
                while have < need:
                    repl = self._replacement_card(session, pos)
                    if not repl:
                        break
                    pl["squad"].append(repl)
                    have += 1
            pl["ovr"] = squad_breakdown(pl.get("squad", []))["effective_ovr"]

    def _award_current_card(self, session, winner, price, allow_replacement=True):
        card = session.get("current_card")
        if not card or winner not in session["players"]:
            return
        if card.get("id") in session.setdefault("awarded_cards", []):
            return
        session["awarded_cards"].append(card.get("id"))
        session["players"][winner]["squad"].append(card)
        session["players"][winner]["budget"] -= min(price, session["players"][winner]["budget"])
        session["players"][winner]["ovr"] = squad_breakdown(session["players"][winner]["squad"])["effective_ovr"]
        # الخاسر (المنسحب) يحصل بديلًا مجانيًا من نفس المركز حسب الحظ
        replacement = None
        losers = [p for p in session["players"] if p != winner]
        if losers and allow_replacement:
            loser = losers[0]
            repl = self._replacement_card(session, card.get("position"))
            if repl:
                session["players"][loser]["squad"].append(repl)
                session["players"][loser]["ovr"] = squad_breakdown(session["players"][loser]["squad"])["effective_ovr"]
                replacement = {"player": loser, "card_name": repl.get("name"),
                               "position": repl.get("position"),
                               "replacement_tier": repl.get("replacement_tier")}
                self._log(session, "replacement", loser, 0)
                session["bid_log"][-1]["card_name"] = repl.get("name")
        session["last_result"] = {
            "round": session.get("current_round"),
            "winner": winner,
            "card_name": card.get("name"),
            "position": card.get("position"),
            "price": price,
            "replacement": replacement,
        }
        self._log(session, "won", winner, price)

    def _bot_cap(self, session):
        """سقف البوت: قيمة البطاقة + حاجة المركز + تخطيط ميزانية للجولات الباقية."""
        card = session.get("current_card") or {}
        ovr = card.get("ovr", 80)
        difficulty = session.get("bot_difficulty", "normal")
        factor = {"easy": 1.2, "normal": 2.0, "hard": 2.8}[difficulty]
        value = card.get("base_price", 10) + max(0, ovr - 78) * factor
        value *= session.get("bot_aggression", 1.0)
        # وعي بالمراكز: يحتاج المركز الناقص أكثر، ويقل حماسه لمركز يملكه
        pos = "MGR" if card.get("position") in ("COACH", "MGR") else card.get("position")
        bot_squad = session["players"].get("Bot_AI", {}).get("squad", [])
        owned = sum(1 for c in bot_squad if ("MGR" if c.get("position") in ("COACH", "MGR") else c.get("position")) == pos)
        needed = {"GK": 1, "DEF": 2, "MID": 3, "ATT": 2, "MGR": 1}.get(pos, 1)
        if owned == 0:
            value *= 1.25
        elif owned >= needed:
            value *= 0.55
        remaining = max(0, len(session["auction_pool"]) - session["current_round"])
        budget = session["players"].get("Bot_AI", {}).get("budget", 0)
        # احجز متوسطًا واقعيًا لكل جولة باقية، ويقل الحجز قرب النهاية
        reserve_per_round = {"easy": 7, "normal": 10, "hard": 9}[difficulty]
        reserve = remaining * reserve_per_round if remaining > 1 else remaining
        return max(0, min(budget - reserve, round(value)))

    def _bot_increment(self, session, cap):
        difficulty = session.get("bot_difficulty", "normal")
        weights = {"easy": [6, 3, 1], "normal": [4, 4, 2], "hard": [2, 5, 3]}[difficulty]
        inc = random.choices([1, 3, 7], weights=weights)[0]
        # لا يتجاوز سقفه: إن تجاوزت الزيادة الكبيرة جرّب الأصغر
        while inc > 1 and session["current_bid"] + inc > cap:
            inc = 3 if inc == 7 else 1
        return inc

    def _bot_opening_bid(self, session):
        if not session.get("vs_bot") or session["status"] != "active":
            return
        if session.get("highest_bidder") is None and session.get("current_card"):
            cap = self._bot_cap(session)
            opening = session["current_card"].get("base_price", 5)
            # أحيانًا يفتح أعلى قليلًا، وأحيانًا يترك الافتتاح للاعب
            if random.random() < 0.35:
                opening += random.choice([1, 3])
            if opening <= cap and random.random() < 0.75:
                session["current_bid"] = opening
                session["highest_bidder"] = "Bot_AI"
                session["turn"] = session["host"]
                self._log(session, "bid", "Bot_AI", opening)

    def _bot_respond(self, session):
        """بوت بتفكير: تأخير بشري، زيادات متنوعة، وانسحاب عند تجاوز قيمته."""
        if not session.get("vs_bot") or session["status"] != "active":
            return
        if session.get("highest_bidder") in (None, "Bot_AI"):
            return
        human = session["highest_bidder"]
        cap = self._bot_cap(session)
        inc = self._bot_increment(session, cap)
        nxt = session["current_bid"] + inc
        # تأخير بشري قصير حتى لا يبدو الرد آليًا فوريًا
        time.sleep(random.uniform(0.25, 0.6))
        if nxt <= cap and random.random() < 0.92:
            session["current_bid"] = nxt
            session["highest_bidder"] = "Bot_AI"
            session["turn"] = human
            session["timer"] = min(30, max(session.get("timer", 30), 10))
            session["round_deadline"] = max(session.get("round_deadline") or 0, time.time() + 10)
            self._log(session, "bid", "Bot_AI", nxt)
        else:
            self._log(session, "withdraw", "Bot_AI")
            self._award_current_card(session, human, session["current_bid"])
            self.load_next_card(session["session_id"])
            self._bot_opening_bid(session)

    def place_bid(self, session_id: str, player_id: str, amount: float) -> Dict[str, Any]:
        session = self.get_session(session_id)
        if not session or session["status"] != "active":
            return {"success": False, "result": {"error": "المزاد غير فعال"}}

        if player_id not in session["players"]:
            return {"success": False, "result": {"error": "اللاعب غير مسجل في هذه الغرفة"}}

        if session.get("highest_bidder") == player_id:
            return {"success": False, "result": {"error": "أنت صاحب أعلى مزايدة بالفعل"}}
        if session.get("turn") and session["turn"] != player_id:
            return {"success": False, "result": {"error": f"الدور الآن عند {session['turn']}"}}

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
        _others = [p for p in session["players"] if p != player_id]
        session["turn"] = _others[0] if _others else player_id
        # المؤقت يُمدَّد لحد أدنى 10 ثوانٍ فقط، لا يُصفَّر إلى 30 مع كل مزايدة
        session["timer"] = min(30, max(session.get("timer", 30), 10))
        session["round_deadline"] = max(session.get("round_deadline") or 0, time.time() + 10)
        self._log(session, "bid", player_id, amount)
        self._bot_respond(session)

        return {
            "success": True,
            "current_bid": session["current_bid"],
            "highest_bidder": session["highest_bidder"],
            "turn": session.get("turn"),
            "timer": session.get("timer", 30),
            "last_result": session.get("last_result"),
            "bid_log": session.get("bid_log", []),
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
        card = session["current_card"]
        if session.get("highest_bidder") == player_id:
            return {"success": False, "result": {"error": "أنت صاحب أعلى مزايدة، ما تقدر تنسحب وتكسب البطاقة"}}
        if session.get("turn") and session["turn"] != player_id:
            return {"success": False, "result": {"error": f"الدور الآن عند {session['turn']}"}}
        self._log(session, "withdraw", player_id)
        if session["highest_bidder"] and card:
            winner = session["highest_bidder"]
            self._award_current_card(session, winner, session["current_bid"])
        elif other_players and card:
            # انسحاب قبل أي مزايدة: الخصم يأخذها بالسعر الأساسي والمنسحب يأخذ بديلًا من نفس المركز دائمًا
            winner = other_players[0]
            self._award_current_card(session, winner, card.get("base_price", 5), allow_replacement=True)
        else:
            winner = session["host"]

        next_result = self.load_next_card(session["session_id"])
        self._bot_opening_bid(session)
        return {
            "success": True,
            "message": f"انتهت الجولة لصالح {winner}",
            "next_card_data": next_result
        }

    def timeout_round(self, session_id: str) -> Dict[str, Any]:
        """حسم الجولة عند انتهاء المؤقت حتى لو الخصم غير متصل."""
        session = self.get_session(session_id)
        if not session or session["status"] != "active" or not session.get("current_card"):
            return {"success": False, "result": {"error": "لا توجد جولة فعالة"}}
        deadline = session.get("round_deadline")
        if deadline and time.time() < deadline - 1:
            return {"success": False, "result": {"error": "المؤقت ما انتهى بعد"}}
        card = session["current_card"]
        if session.get("highest_bidder"):
            winner = session["highest_bidder"]
            self._award_current_card(session, winner, session["current_bid"])
        else:
            # ما أحد زايد: البطاقة تروح للضيف/البوت بالأساسي والخاسر يأخذ بديلًا من نفس المركز دائمًا
            others = [p for p in session["players"] if p != session["host"]]
            winner = others[0] if others else session["host"]
            self._award_current_card(session, winner, card.get("base_price", 5), allow_replacement=True)
        self._log(session, "timeout", winner, session.get("current_bid"))
        next_result = self.load_next_card(session["session_id"])
        self._bot_opening_bid(session)
        return {"success": True, "message": f"انتهى الوقت وحُسمت الجولة لصالح {winner}", "next_card_data": next_result}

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
        if session.get("match_result"):
            return {"match_result": session["match_result"]}
        self._ensure_complete_squads(session)

        player_ids = list(session["players"].keys())
        p1 = player_ids[0]
        p2 = player_ids[1] if len(player_ids) > 1 else "Bot_AI"
        squads = {pid: session["players"].get(pid, {}).get("squad", []) for pid in (p1, p2)}
        breakdown = {pid: squad_breakdown(squads[pid]) for pid in (p1, p2)}
        ovr = {pid: breakdown[pid]["effective_ovr"] for pid in (p1, p2)}
        tactic = {pid: compute_tactic_score(squads[pid]) for pid in (p1, p2)}
        for pid in (p1, p2):
            if pid in session["players"]:
                session["players"][pid]["ovr"] = ovr[pid]

        # النسب المعتمدة من سعود: 45٪ قوة الفريق + 25٪ مدرب + 30٪ حظ
        luck = {pid: round(random.uniform(0, 100), 1) for pid in (p1, p2)}
        score = {pid: (MATCH_WEIGHTS["luck"] * luck[pid]
                       + MATCH_WEIGHTS["squad_strength"] * ovr[pid]
                       + MATCH_WEIGHTS["manager_tactic"] * tactic[pid]) for pid in (p1, p2)}

        def line_avg(squad, positions, default=72):
            vals=[c.get("ovr") for c in squad if c.get("position") in positions and isinstance(c.get("ovr"),(int,float))]
            return sum(vals)/len(vals) if vals else default

        goals = {}
        for pid, opp in ((p1, p2), (p2, p1)):
            attack = line_avg(squads[pid], ("ATT", "MID"), default=55)
            defence = line_avg(squads[opp], ("GK", "DEF"), default=62)  # بلا حارس/دفاع دفاعه أضعف
            lam = 1.35 + (score[pid] - score[opp]) / 35 + (attack - defence) / 28
            outfield = [c for c in squads[pid] if c.get("position") in ("DEF", "MID", "ATT")]
            if not outfield:
                goals[pid] = 0  # بلا لاعبين ميدانيين لا أهداف، مهما كان الحظ
            else:
                goals[pid] = min(6, _poisson(max(0.1, min(3.8, lam))))

        def pick_scorer(squad):
            weights={"ATT":5,"MID":3,"DEF":1,"GK":0.05,"MGR":0,"COACH":0}
            pool=[c for c in squad if weights.get(c.get("position"),0)>0]
            if not pool:
                return None
            return random.choices(pool, weights=[weights[c["position"]]*(0.7+(c.get("ovr",80)-75)/50) for c in pool])[0]

        def pick_assist(squad, scorer_name):
            pool=[c for c in squad if c.get("position") in ("MID","ATT","DEF") and c.get("name")!=scorer_name]
            if not pool:
                return None
            weights={"MID":5,"ATT":3,"DEF":1}
            return random.choices(pool, weights=[weights[c["position"]] for c in pool])[0]

        events=[]
        running={p1:0,p2:0}
        goal_events=[]
        for pid in (p1,p2):
            for _ in range(goals[pid]):
                scorer=pick_scorer(squads[pid])
                scorer_name=scorer.get("name") if scorer else pid
                assist=pick_assist(squads[pid], scorer_name)
                goal_events.append({"minute": random.randint(3,90), "type":"goal", "team":pid,
                                    "player": scorer_name,
                                    "assist": assist.get("name") if assist else None})
        goal_events.sort(key=lambda e:e["minute"])
        for e in goal_events:
            running[e["team"]]+=1
            e["score"]={p1:running[p1],p2:running[p2]}
            events.append(e)
            # تقنية الفيديو أحيانًا بعد الهدف: تأكيد دون تغيير النتيجة
            if random.random() < 0.35 and e["minute"] < 90:
                events.append({"minute": e["minute"]+1, "type":"var", "team": e["team"],
                               "player": e["player"]})
        # أحداث متنوعة: فرص، تصديات، بطاقات
        for pid,opp in ((p1,p2),(p2,p1)):
            for _ in range(random.randint(1,3)):
                outfield=[c for c in squads[pid] if c.get("position") in ("DEF","MID","ATT")]
                shooter=pick_scorer(outfield) if outfield else None
                gk=next((c for c in squads[opp] if c.get("position")=="GK"),None)
                kind=random.choice(["chance","save","yellow"])
                if kind=="save" and gk:
                    events.append({"minute":random.randint(5,89),"type":"save","team":opp,"player":gk.get("name")})
                elif kind=="yellow" and shooter:
                    events.append({"minute":random.randint(10,89),"type":"yellow","team":pid,"player":shooter.get("name")})
                elif shooter:
                    events.append({"minute":random.randint(5,89),"type":"chance","team":pid,"player":shooter.get("name")})
            # تبديل في الشوط الثاني إن وجد لاعبان ميدانيان على الأقل
            outfield=[c for c in squads[pid] if c.get("position") in ("DEF","MID","ATT")]
            if len(outfield) >= 2 and random.random() < 0.8:
                out_c, in_c = random.sample(outfield, 2)
                events.append({"minute":random.randint(55,82),"type":"sub","team":pid,
                               "player":out_c.get("name"),"player_in":in_c.get("name")})
        events.sort(key=lambda e:e["minute"])

        # تعادل بعد 90: أشواط إضافية 91-120، وإن بقى التعادل بلنتيات
        extra_time = goals[p1] == goals[p2]
        penalties = None
        if extra_time:
            events.append({"minute": 90, "type": "extra_time", "team": None, "player": None})
            for pid, opp in ((p1, p2), (p2, p1)):
                attack = line_avg(squads[pid], ("ATT", "MID"), default=55)
                defence = line_avg(squads[opp], ("GK", "DEF"), default=62)
                lam = 0.5 + (score[pid] - score[opp]) / 90 + (attack - defence) / 70
                outfield = [c for c in squads[pid] if c.get("position") in ("DEF", "MID", "ATT")]
                et_goals = min(3, _poisson(max(0.05, min(1.6, lam)))) if outfield else 0
                for _ in range(et_goals):
                    scorer = pick_scorer(squads[pid])
                    scorer_name = scorer.get("name") if scorer else pid
                    assist = pick_assist(squads[pid], scorer_name)
                    events.append({"minute": random.randint(92, 120), "type": "goal", "team": pid,
                                   "player": scorer_name,
                                   "assist": assist.get("name") if assist else None, "extra": True})
            events.sort(key=lambda e: e["minute"])
            running = {p1: 0, p2: 0}
            for e in events:
                if e["type"] == "goal":
                    running[e["team"]] += 1
                    e["score"] = {p1: running[p1], p2: running[p2]}
            goals = dict(running)
        if goals[p1] == goals[p2]:
            # بلنتيات: أفضل 5 ثم موت مفاجئ، الحارس والقوة يرجحان كفة
            pens = {p1: 0, p2: 0}
            events.append({"minute": 120, "type": "penalties_start", "team": None, "player": None})
            def pen_takers(pid):
                pool = [c for c in squads[pid] if c.get("position") in ("ATT", "MID", "DEF")]
                pool.sort(key=lambda c: -(c.get("ovr") or 80))
                return pool or [{"name": pid, "ovr": 80}]
            takers = {pid: pen_takers(pid) for pid in (p1, p2)}
            gk_ovr = {}
            for pid in (p1, p2):
                gk = next((c for c in squads[pid] if c.get("position") == "GK"), None)
                gk_ovr[pid] = (gk.get("ovr") if gk else 72) or 72
            minute = 121
            round_no = 0
            while True:
                round_no += 1
                for pid, opp in ((p1, p2), (p2, p1)):
                    taker = takers[pid][(round_no - 1) % len(takers[pid])]
                    chance = 0.74 + ((taker.get("ovr") or 80) - gk_ovr[opp]) / 220
                    scored = random.random() < max(0.5, min(0.92, chance))
                    if scored:
                        pens[pid] += 1
                    events.append({"minute": minute, "type": "penalty", "team": pid,
                                   "player": taker.get("name"), "scored": scored,
                                   "pens": {p1: pens[p1], p2: pens[p2]}})
                    minute += 1
                if round_no >= 5 and pens[p1] != pens[p2]:
                    break
                if round_no >= 12:  # سقف أمان: الحظ يحسم
                    if pens[p1] == pens[p2]:
                        pens[random.choice([p1, p2])] += 1
                    break
            penalties = pens

        # لاعب خرج بتبديل ما يسجل بعده، وبديله ما يسجل قبله
        subs=[e for e in events if e.get("type")=="sub"]
        for e in events:
            if e.get("type") in ("goal","chance","yellow"):
                for s in subs:
                    if s.get("team")!=e.get("team"): continue
                    if e.get("player")==s.get("player") and e["minute"]>s["minute"]: e["player"]=s.get("player_in")
                    elif e.get("player")==s.get("player_in") and e["minute"]<s["minute"]: e["player"]=s.get("player")
                    if e.get("assist")==s.get("player") and e["minute"]>s["minute"]: e["assist"]=s.get("player_in")
        label={p1:p1, p2:("البوت" if p2=="Bot_AI" else p2)}
        commentary=["🏟️ انطلقت مباراة المحاكاة النهائية، والتشكيلتان على الملعب!"]
        for e in events:
            m=e["minute"]
            if e["type"]=="goal":
                assist_txt=f" بصناعة {e['assist']}" if e.get("assist") else ""
                commentary.append(f"⚽ الدقيقة {m}: هدف! سجّله {e['player']}{assist_txt} — النتيجة الآن {e['score'][p1]}-{e['score'][p2]}")
            elif e["type"]=="save":
                commentary.append(f"🧤 الدقيقة {m}: تصدٍّ رائع من الحارس {e['player']}!")
            elif e["type"]=="yellow":
                commentary.append(f"🟨 الدقيقة {m}: بطاقة صفراء على {e['player']}")
            elif e["type"]=="sub":
                commentary.append(f"🔁 الدقيقة {m}: تبديل في {label[e['team']]}: يخرج {e['player']} ويدخل {e.get('player_in')}")
            elif e["type"]=="var":
                commentary.append(f"📺 الدقيقة {m}: تقنية الفيديو VAR تراجع الهدف… الهدف مؤكد!")
            elif e["type"]=="extra_time":
                commentary.append("⏱️ تعادل! نروح لأشواط إضافية")
            elif e["type"]=="penalties_start":
                commentary.append("🎯 لسه تعادل! الحسم بضربات الترجيح")
            elif e["type"]=="penalty":
                commentary.append(f"{'✅' if e.get('scored') else '❌'} بلنتي {label[e['team']]}: {e['player']} {'سجّلها!' if e.get('scored') else 'ضيّعها!'} ({e['pens'][p1]}-{e['pens'][p2]})")
            else:
                commentary.append(f"❌ الدقيقة {m}: فرصة ضائعة من {e['player']} تمر بجوار المرمى!")
        if penalties:
            commentary.append(f"🏁 صافرة النهاية: {label[p1]} {goals[p1]} - {goals[p2]} {label[p2]}، والبلنتيات {penalties[p1]}-{penalties[p2]}")
        else:
            commentary.append(f"🏁 صافرة النهاية: {label[p1]} {goals[p1]} - {goals[p2]} {label[p2]}")

        if penalties:
            winner = p1 if penalties[p1] > penalties[p2] else p2
        else:
            winner = p1 if goals[p1] > goals[p2] else (p2 if goals[p2] > goals[p1] else "تعادل")
        result = {
            p1: goals[p1], p2: goals[p2], "winner": winner,
            "weights": MATCH_WEIGHTS, "ovr": ovr, "tactic": tactic,
            "luck": luck, "score": {k: round(v,1) for k,v in score.items()},
            "breakdown": breakdown, "events": events, "commentary": commentary,
            "extra_time": extra_time, "penalties": penalties,
            "squads": squads,
        }
        session["match_result"] = result
        return {"match_result": result}
