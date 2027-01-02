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
# تسلسل الجولات الاثنتي عشرة: حارس، ٤ مدافعين، وسط×3، ٣ مهاجمين (4-3-3)، ومدرب واحد فقط في الجولة الأخيرة
# (قرار سعود 2026-12-30: لا يظهر إلا مدرب واحد للمزايدة من الأساس)
AUCTION_POSITIONS = ["GK", "DEF", "DEF", "DEF", "DEF", "MID", "MID", "MID", "ATT", "ATT", "ATT", "MGR"]
FORMATION = "4-3-3"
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
START_BUDGET = 160  # ١٢ جولة: ميزانية تكفي التشكيلة الكاملة وتفرق كل مزايدة فعلًا
TURN_SECONDS = 30
RESERVE_PER_ROUND = 5  # حد احتياط لكل جولة باقية: الميزانية مؤثرة ولا تُستنزف مبكرًا


# ==================== مهارات مخفية (بيانات فقط، لا تُعرض أبدًا) ====================
# سبع مهارات 1-99 لكل لاعب، مضبوطة على نسخته وأدائه مع فريقه: قاعدة من
# تقييمه ومركزه، ثم تعديلات أسلوب معروفة (سرعة/صناعة/إنهاء/صلابة/محرك/
# مخضرم) بأسماء صريحة، ثم تفاوت فردي ثابت بالاسم. القوة العامة تُحسب منها
# بأوزان المركز، والمباراة تستخدمها: التسديد للإنهاء، التمرير للصناعة
# والاستحواذ، المراوغة والسرعة للفرص، الدفاع والبدني للقطع والتصدي،
# واللياقة لتأخر الأحداث والتبديلات. لا تصل الواجهة في أي مرحلة.
SKILL_KEYS = ("pace", "shooting", "passing", "dribbling", "defending", "physical", "stamina")
_POSITION_SKILL_OFFSET = {
    "GK":  {"pace": -35, "shooting": -65, "passing": -8, "dribbling": -45, "defending": 3, "physical": 0, "stamina": -6},
    "DEF": {"pace": -6, "shooting": -38, "passing": -8, "dribbling": -16, "defending": 4, "physical": 3, "stamina": 0},
    "MID": {"pace": -5, "shooting": -16, "passing": 4, "dribbling": 2, "defending": -16, "physical": -8, "stamina": 2},
    "ATT": {"pace": 2, "shooting": 4, "passing": -6, "dribbling": 3, "defending": -48, "physical": -6, "stamina": -1},
    "COACH": {"pace": -45, "shooting": -45, "passing": 2, "dribbling": -35, "defending": 2, "physical": -25, "stamina": -20},
}
_SKILL_WEIGHTS = {
    "GK":  {"defending": .42, "physical": .20, "passing": .16, "stamina": .10, "pace": .07, "dribbling": .03, "shooting": .02},
    "DEF": {"defending": .38, "physical": .20, "pace": .14, "passing": .12, "stamina": .09, "dribbling": .05, "shooting": .02},
    "MID": {"passing": .30, "dribbling": .20, "stamina": .15, "defending": .12, "shooting": .10, "pace": .08, "physical": .05},
    "ATT": {"shooting": .34, "pace": .20, "dribbling": .20, "physical": .10, "passing": .09, "stamina": .05, "defending": .02},
    "COACH": {"passing": .35, "defending": .35, "stamina": .15, "physical": .05, "pace": .04, "dribbling": .03, "shooting": .03},
}
# أسلوب اللاعب المعروف في نسخته الحالية/الأخيرة مع فريقه
_SKILL_STYLES = {
    "pace": ({"pace": 9, "dribbling": 3, "stamina": 2},
             "Kylian Mbappé Vinícius Júnior Cafu Roberto Carlos Thierry Henry Ronaldo Nazário Ronaldinho Romário Pelé Diego Maradona Marco van Basten Alphonso Davies Achraf Hakimi Theo Hernández Kyle Walker Rafael Leão Nico Williams Ousmane Dembélé Marcus Rashford Kingsley Coman Jeremie Frimpong Micky van de Ven Pervis Estupiñán Darwin Núñez Erling Haaland Bukayo Saka Rodrygo Firas Al-Brikan Salem Al-Dawsari João Cancelo Tino Livramento Álvaro Carreras Marcos Llorente Amad Diallo Pierre-Emerick Aubameyang Ángel Di María Dejan Kulusevski"),
    "playmaker": ({"passing": 8, "dribbling": 5, "pace": -8, "defending": -6, "stamina": -5, "shooting": 6},
             "Kevin De Bruyne Luka Modrić Zinedine Zidane Johan Cruyff Michel Platini Xavi Hernández Andrés Iniesta Andrea Pirlo Lothar Matthäus Kaká Toni Kroos Sergio Busquets Diego Maradona Ronaldinho Pelé Toni Kroos Bernardo Silva Martin Ødegaard Pedri Bruno Fernandes Trent Alexander-Arnold Joshua Kimmich Hakan Çalhanoğlu Florian Wirtz Jamal Musiala Phil Foden Cole Palmer Lionel Messi Neymar James Maddison Dejan Kulusevski Mateo Kovačić Lucas Bergvall João Cancelo Ángel Di María Mason Mount"),
    "finisher": ({"shooting": 8, "physical": 7, "passing": -3, "pace": -2, "dribbling": -10},
             "Erling Haaland Harry Kane Pelé Diego Maradona Ronaldo Nazário Marco van Basten Gerd Müller Thierry Henry Romário Ronaldinho Zlatan Ibrahimović Gareth Bale Robert Lewandowski Karim Benzema Cristiano Ronaldo Mohamed Salah Lautaro Martínez Victor Osimhen Alexander Isak Son Heung-min Ivan Toney Alexander Sørloth Luis Suárez Edinson Cavani Zlatan Ibrahimović Saleh Al-Shehri Romelu Lukaku Pierre-Emerick Aubameyang Dominic Solanke Gonçalo Ramos Ángel Di María"),
    "wall": ({"defending": 6, "physical": 6, "pace": -7, "passing": -4, "dribbling": -6},
             "Virgil van Dijk Rúben Dias Paolo Maldini Franz Beckenbauer Franco Baresi Carles Puyol Fabio Cannavaro Alessandro Nesta Philipp Lahm Pepe Mats Hummels Antonio Rüdiger Kalidou Koulibaly Thiago Silva Sergio Ramos Pepe Mats Hummels Kim Min-jae Cristian Romero Ibrahima Konaté Ali Al-Bulayhi Hassan Tambakti Harry Maguire Dan Burn Levi Colwill Jarrad Branthwaite Castello Lukeba João Palhinha Thomas Partey Amadou Onana"),
    "engine": ({"stamina": 9, "defending": 4, "physical": 4},
             "Federico Valverde Declan Rice Lothar Matthäus Philipp Lahm Cafu N'Golo Kanté Rodri Aurélien Tchouaméni Eduardo Camavinga Moisés Caicedo Ryan Gravenberch Leon Goretzka Casemiro Abdullah Al-Khaibari Marcos Llorente Pape Matar Sarr Amadou Onana Manu Koné Tino Livramento Mason Mount"),
    "veteran": ({"pace": -11, "stamina": -9, "passing": 3},
             "Cristiano Ronaldo Lionel Messi Luka Modrić Sergio Ramos Thiago Silva Manuel Neuer Keylor Navas Hugo Lloris Samir Handanović Rui Patrício Kasper Schmeichel Ivan Rakitić Axel Witsel Luis Suárez Edinson Cavani Ángel Di María Pierre-Emerick Aubameyang Thomas Partey David de Gea Neymar"),
    "sweeper_gk": ({"passing": 9, "pace": 10, "dribbling": 8},
             "Ederson Manuel Neuer Marc-André ter Stegen Alisson Becker Mike Maignan David Raya Kepa Arrizabalaga Stefan Ortega Alexander Nübel Mark Flekken"),
    "shot_stopper": ({"defending": 7, "physical": 4, "passing": -5},
             "Thibaut Courtois Jan Oblak Lev Yashin Gianluigi Buffon Iker Casillas Peter Schmeichel Oliver Kahn Edwin van der Sar Gianluigi Donnarumma Emiliano Martínez Yassine Bounou Nick Pope Mohammed Al-Owais David de Gea José Sá Vanja Milinković-Savić Sam Johnstone"),
}
def _style_names(blob):
    # الأسماء مفصولة بمسافتين في القوائم أعلاه ضمنيًا عبر التجميع؛ نطابق بالاحتواء
    return blob
def compute_skills(name_en, position, rating):
    """مهارات مخفية 1-99 دقيقة على نسخة اللاعب وأدائه مع فريقه."""
    pos = "COACH" if position in ("COACH", "MGR") else position
    base = float(rating or 80)
    skills = {k: base + _POSITION_SKILL_OFFSET.get(pos, {}).get(k, 0) for k in SKILL_KEYS}
    for delta, names in _SKILL_STYLES.values():
        if name_en and name_en in names:
            for k, v in delta.items():
                skills[k] += v
    # تفاوت فردي ثابت (نفس اللاعب نفس المهارات دائمًا) ±3
    seed = sum((i + 1) * ord(ch) for i, ch in enumerate(str(name_en or "")))
    for i, k in enumerate(SKILL_KEYS):
        skills[k] += ((seed >> (i * 3)) % 5) - 2
    cap = int(min(99, base + 8))  # لا مهارة تتجاوز نسخة اللاعب بأكثر من ٨
    return {k: max(1, min(cap, round(v))) for k, v in skills.items()}

def overall_from_skills(skills, position):
    pos = "COACH" if position in ("COACH", "MGR") else position
    w = _SKILL_WEIGHTS.get(pos, _SKILL_WEIGHTS["MID"])
    return round(sum(skills.get(k, 70) * w.get(k, 0) for k in SKILL_KEYS), 1)

def skill_of(card, key, default=72):
    sk = (card or {}).get("skills") or {}
    v = sk.get(key)
    return v if isinstance(v, (int, float)) else default

def category_for(strength):
    """مؤشر فئة فقط: يعطي إحساسًا بالمستوى دون كشف رقم القوة."""
    if strength >= 88: return "⭐ نجم كبير"
    if strength >= 80: return "🔥 قوي جدًا"
    if strength >= 72: return "✅ قوي"
    if strength >= 64: return "🟡 عادي"
    return "⚪ متواضع"

def base_price_for(strength):
    return max(5, round((strength - 55) * 0.9))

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

def _draw_goals(lam1, lam2, score_diff, cap=6):
    """سحب أهداف بقوانين صارمة (قرار سعود 2027-01-02).

    الأوزان 45/25/30 كما هي داخل score_diff، لكن سحب الأهداف يحترم
    الفرق: الأقوى مجموعًا/أهدافًا متوقعة لا يخسر بفارق هدفين فأكثر
    إلا نادرًا جدًا، وكلما كبر الفرق صارت تلك النتيجة أندر. الخسارة
    بفارق هدف تبقى ممكنة (مفاجآت الكرة)، والتعادل والفوز الكبير
    للأقوى لا يُمسّان.
    """
    edge = max(abs(score_diff), 7.0 * abs(lam1 - lam2))
    stronger_is_1 = score_diff >= 0
    for _ in range(80):
        g1 = min(cap, _poisson(max(0.05, lam1)))
        g2 = min(cap, _poisson(max(0.05, lam2)))
        margin = (g1 - g2) if stronger_is_1 else (g2 - g1)  # موجب = الأقوى متقدم
        if margin >= -1:
            # خسارة الأقوى بهدف واحد مع فرق ضخم جدًا تُخفَّف قليلًا فقط
            if margin == -1 and edge > 12 and random.random() > math.exp(-0.10 * (edge - 12)):
                continue
            return g1, g2
        # خسارة الأقوى بفارق هدفين فأكثر: قبول نادر يتناقص مع الفرق والفارق
        accept = math.exp(-0.45 * max(0.0, edge - 2.0) - 0.8 * (-margin - 2))
        if random.random() < accept:
            return g1, g2
    # سقف أمان بعد محاولات كثيرة: لا خسارة كبيرة للأقوى بفرق واضح
    g1 = min(cap, _poisson(max(0.05, lam1)))
    g2 = min(cap, _poisson(max(0.05, lam2)))
    if edge >= 5:
        if stronger_is_1:
            g2 = min(g2, g1 + 1)
        else:
            g1 = min(g1, g2 + 1)
    return g1, g2

# ==================== قاعدة البيانات الضخمة (اللاعبين والمدربين) ====================
def _player_image(name: str, position: str) -> str:
    """بديل محترم مرسوم محليًا (قميص وأحرف) عند غياب صورة حرة موثقة.

    لا خدمة خارجية ولا وجه شخص آخر: SVG أصلي مضمّن يعمل دائمًا.
    """
    colors = {"GK": "#0E6B57", "DEF": "#123B7A", "MID": "#B9822E", "ATT": "#C63B2A", "COACH": "#3B2413", "MGR": "#3B2413"}
    pos_ar = {"GK": "حارس", "DEF": "مدافع", "MID": "وسط", "ATT": "مهاجم", "COACH": "مدرب", "MGR": "مدرب"}
    initials = "".join(w[0] for w in str(name or "?").split()[:2]) or "؟"
    svg = (
        "<svg xmlns='http://www.w3.org/2000/svg' width='512' height='512' viewBox='0 0 512 512'>"
        "<defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'>"
        f"<stop offset='0' stop-color='{colors.get(position, '#2B1A0E')}'/>"
        "<stop offset='1' stop-color='#06122E'/></linearGradient></defs>"
        "<rect width='512' height='512' fill='url(#g)'/>"
        "<circle cx='256' cy='196' r='118' fill='rgba(255,248,232,.16)'/>"
        "<path d='M150 430 L196 318 Q256 288 316 318 L362 430 L316 430 L316 356 L196 356 L196 430Z' fill='#FFF8E8'/>"
        f"<path d='M196 318 Q256 288 316 318 L300 356 L212 356Z' fill='{colors.get(position, '#2B1A0E')}'/>"
        "<circle cx='256' cy='212' r='62' fill='#F2C49B'/>"
        "<path d='M194 206 Q198 146 256 144 Q314 146 318 206 L300 188 Q256 168 212 188Z' fill='#17233B'/>"
        f"<text x='256' y='472' text-anchor='middle' font-family='sans-serif' font-size='40' font-weight='900' fill='#F7C65C'>{initials} · {pos_ar.get(position, '')}</text>"
        "</svg>"
    )
    return "data:image/svg+xml;charset=utf-8," + urllib.parse.quote(svg)


# مركز المدافع الدقيق لرسم خط الدفاع: ظهير أيمن/قلب/ظهير أيسر،
# حتى لا يظهر الظهير قلبًا ولا القلب ظهيرًا في الملعب. الباقي قلوب.
DEF_ROLE_RB = {
    "Trent Alexander-Arnold", "Achraf Hakimi", "Kyle Walker", "Benjamin Pavard",
    "Jules Koundé", "Dani Carvajal", "Jeremie Frimpong", "Saud Abdulhamid",
    "Sultan Al-Ghannam", "Denzel Dumfries", "Jurriën Timber", "Reece James",
    "Giovanni Di Lorenzo", "Ben White", "Pedro Porro", "Noussair Mazraoui",
    "Marcos Llorente", "Tino Livramento", "Cafu", "Philipp Lahm",
}
DEF_ROLE_LB = {
    "Theo Hernández", "Alphonso Davies", "Josko Gvardiol", "Ferland Mendy",
    "Andrew Robertson", "Riccardo Calafiori", "Pervis Estupiñán", "Nuno Mendes",
    "Federico Dimarco", "Marc Cucurella", "Alejandro Grimaldo", "Alejandro Balde",
    "Lucas Hernández", "Destiny Udogie", "Luke Shaw", "João Cancelo",
    "Álvaro Carreras", "Roberto Carlos", "Paolo Maldini",
}


def def_role(name_en: str) -> str:
    if name_en in DEF_ROLE_RB:
        return "RB"
    if name_en in DEF_ROLE_LB:
        return "LB"
    return "CB"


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
            skills = compute_skills(item["name"], pos, rating)
            overall_raw = overall_from_skills(skills, pos)
            # القوة العامة من المهارات بأوزان المركز، مدموجة بتقييم النسخة
            blended = 0.55 * overall_raw + 0.45 * rating
            # فئات سعود المخفية بنطاقات منفصلة: أساطير معتزلون (ذروة) فوق
            # الممتازين الحاليين، ثم المواهب، ثم العاديون. لا تُعرض الفئة.
            _anchors = [(70, 52), (75, 60), (80, 68), (85, 76), (88, 82),
                        (90, 86), (92, 90), (93, 92), (95, 95), (98, 99)]
            strength = _anchors[-1][1]
            for (x0, y0), (x1, y1) in zip(_anchors, _anchors[1:]):
                if blended <= x1:
                    strength = round(y0 + (y1 - y0) * max(0.0, blended - x0) / (x1 - x0))
                    break
            strength = max(45, min(99, strength))
            # نطاق كل فئة ثابت مهما اختلفت مهارات المركز (حارس مثلًا)
            _band = {"legend": (92, 99), "excellent": (78, 91),
                     "talent": (68, 77), "ordinary": (52, 67)}.get(item.get("tier"))
            if _band:
                strength = max(_band[0], min(_band[1], strength))
            card = {
                "id": f"{pos.lower()}_{i}",
                "name": item.get("name_ar") or item["name"],
                "name_en": item["name"],
                "position": pos,
                "role": def_role(item["name"]) if pos == "DEF" else pos,
                "ovr": strength,
                "rating": strength,
                "tier": item.get("tier"),  # فئة مخفية: بيانات فقط، لا تُعرض أبدًا
                "skills": skills,  # مخفية: بيانات فقط، تُجرَّد قبل الواجهة
                "club": item.get("club_ar") or item.get("club", ""),
                "club_en": item.get("club", ""),
                "nationality": item.get("nationality", ""),
                "base_price": base_price_for(strength),
                "image": item.get("image") or _player_image(item.get("name_ar") or item["name"], pos),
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
            player_id: {"budget": START_BUDGET, "squad": [], "ovr": 0}
        }
        if vs_bot:
            players["Bot_AI"] = {"budget": START_BUDGET, "squad": [], "ovr": 0}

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
            "version": 1,
            "bot_thinking": False,
            "timer_paused": True,
            "turn_started_at": None,
            "reserve_per_round": RESERVE_PER_ROUND,
            "start_budget": START_BUDGET,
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

        session["players"][player_id] = {"budget": START_BUDGET, "squad": [], "ovr": 0}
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
        self._begin_round(session)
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
            # المؤقت لا يبدأ أثناء المعالجة/تفكير البوت: يُفعَّل في _begin_round عند دور اللاعب
            session["timer"] = TURN_SECONDS
            session["round_deadline"] = None
            session["timer_paused"] = True
            session["bot_thinking"] = False
            session["current_round"] += 1
            return {"success": True, "card": session["current_card"], "status": "bidding"}
        else:
            self._ensure_complete_squads(session)
            session["status"] = "finished"
            session["round_deadline"] = None
            session["timer_paused"] = True
            session["bot_thinking"] = False
            self._touch(session)
            return {"success": True, "status": "auction_ended"}

    def _touch(self, session):
        session["version"] = int(session.get("version") or 0) + 1
        session["updated_at"] = time.time()

    def _start_turn_timer(self, session):
        """مؤقت دور كامل يبدأ فقط عندما يصل الدور للاعب فعليًا."""
        session["bot_thinking"] = False
        if session.get("status") != "active" or not session.get("current_card"):
            session["round_deadline"] = None; session["timer_paused"] = True; return
        if session.get("turn") == "Bot_AI":
            session["round_deadline"] = None; session["timer_paused"] = True
            session["timer"] = TURN_SECONDS; return
        session["timer"] = TURN_SECONDS
        session["round_deadline"] = time.time() + TURN_SECONDS
        session["turn_started_at"] = time.time()
        session["timer_paused"] = False

    def _begin_round(self, session):
        """بداية جولة: البوت يفتتح فقط إن كان دوره، ثم يبدأ مؤقت اللاعب كاملًا."""
        if session.get("status") != "active" or not session.get("current_card"):
            self._start_turn_timer(session); return
        if session.get("vs_bot") and session.get("turn") == "Bot_AI":
            session["bot_thinking"] = True; session["timer_paused"] = True
            session["round_deadline"] = None
            self._bot_opening_bid(session)
            if session.get("highest_bidder") is None and session.get("status") == "active":
                # البوت مرّر الافتتاح: الدور للاعب بسعر الأساس، وسجل صادق بذلك
                self._log(session, "pass_opening", "Bot_AI", session["current_card"].get("base_price"))
                session["turn"] = session["host"]
        self._start_turn_timer(session)
        self._touch(session)

    def _log(self, session, action, player, amount=None, detail=None):
        card = session.get("current_card") or {}
        log = session.setdefault("bid_log", [])
        entry = {
            "seq": len(log) + 1,
            "ts": round(time.time(), 3),
            "round": session.get("current_round"),
            "action": action,
            "player": player,
            "amount": amount,
            "card_name": card.get("name"),
            "position": card.get("position"),
        }
        if detail: entry["detail"] = detail
        log.append(entry)  # سجل كامل بلا قصّ
        self._touch(session)
        return entry

    @staticmethod
    def _hidden_luck_probabilities(price=0):
        """توزيع شريحة الحظ 10% فقط حسب سعر حسم المزاد.

        المزاد الرخيص (10M أو أقل): أسطوري 5 نقاط، قوي 3،
        متوسط/عادي نقطتان. المزاد الغالي (35M أو أكثر): لا أسطوري
        من شريحة الحظ، قوي نقطتان، متوسط/عادي 8 نقاط. بينهما
        انتقال تدريجي، فكلما دفع الفائز أكثر قلّت فرصة الخاسر
        بأسطوري إضافي من الحظ.
        """
        try:
            price = float(price or 0)
        except (TypeError, ValueError):
            price = 0
        cheapness = min(1.0, max(0.0, (35.0 - price) / 25.0))
        legend = 0.05 * cheapness
        excellent = 0.02 + 0.01 * cheapness
        talent_or_ordinary = 0.10 - legend - excellent
        return {
            "legend": legend,
            "excellent": excellent,
            "talent_or_ordinary": talent_or_ordinary,
        }

    def _replacement_card(self, session, position, reference_ovr=None, price=0):
        """اللاعب الخفي للخاسر: نفس المركز، حسب نسب الحظ.

        أسطوري 20% (أسطورة معتزل)، قوي 30% (ممتاز حالي)،
        متوسط/عادي معًا 40% رغم اختلاف طاقاتهما، وحظ 10%
        تتوزع حسب غلاء المزاد والمبلغ المدفوع (انظر
        _hidden_luck_probabilities). ليس أضعف دائمًا؛ قد يكون
        أقوى من المعروض. الفئة لا تُعرض، ومجاني.
        """
        db_pos = "COACH" if position in ("MGR", "COACH") else position
        used = {c.get("id") for c in session.get("auction_pool", [])}
        for pl in session["players"].values():
            used.update(c.get("id") for c in pl.get("squad", []))
        candidates = [c for c in GLOBAL_PLAYERS_DB.get(db_pos, []) if c["id"] not in used]
        if not candidates:
            in_squads = {c.get("id") for pl in session["players"].values() for c in pl.get("squad", [])}
            candidates = [c for c in GLOBAL_PLAYERS_DB.get(db_pos, []) if c["id"] not in in_squads]
        if not candidates:
            candidates = list(GLOBAL_PLAYERS_DB.get(db_pos, []))
        if not candidates:
            return None
        roll = random.random()
        if roll < 0.20:
            tier, pool = "أسطوري", [c for c in candidates if c.get("tier") == "legend"]
        elif roll < 0.50:
            tier, pool = "قوي", [c for c in candidates if c.get("tier") == "excellent"]
        elif roll < 0.90:
            # المتوسط (موهبة) والعادي شريحة حظ واحدة رغم اختلاف طاقاتهما.
            tier, pool = "عادي", [c for c in candidates if c.get("tier") in ("talent", "ordinary")]
        else:
            tier = "حظ"
            luck = self._hidden_luck_probabilities(price)
            luck_roll = (roll - 0.90) / 0.10
            if luck_roll < luck["legend"] / 0.10:
                pool = [c for c in candidates if c.get("tier") == "legend"]
            elif luck_roll < (luck["legend"] + luck["excellent"]) / 0.10:
                pool = [c for c in candidates if c.get("tier") == "excellent"]
            else:
                pool = [c for c in candidates if c.get("tier") in ("talent", "ordinary")]
        if not pool:  # فئة نفدت بالمركز: أقرب قوة متاحة لفئتها
            target = {"أسطوري": 99, "قوي": 80, "عادي": 60}.get(tier, 80)
            pool = sorted(candidates, key=lambda c: abs((c.get("ovr") or 0) - target))[:3]
        card = dict(random.choice(pool))
        if card.get("id") in used:
            card["id"] = f"{card.get('id')}-hidden-{random.randint(100000, 999999)}"
        card["position"] = position
        card["replacement"] = True
        card["hidden_player"] = True
        card["replacement_tier"] = tier
        card["replacement_cost"] = 0
        return card

    def _ensure_complete_squads(self, session):
        """كل تشكيلة كاملة قبل المحاكاة: GK + DEF×4 + MID×3 + ATT×3 + مدرب (4-3-3)."""
        required = {"GK": 1, "DEF": 4, "MID": 3, "ATT": 3, "MGR": 1}
        for pid, pl in session["players"].items():
            for pos, need in required.items():
                have = sum(1 for c in pl.get("squad", [])
                           if ("MGR" if c.get("position") in ("COACH", "MGR") else c.get("position")) == pos)
                while have < need:
                    repl = self._replacement_card(session, pos, reference_ovr=82, price=10)
                    if not repl:
                        break
                    fee = repl.get("replacement_cost", 0)
                    pl["budget"] -= fee
                    repl["replacement_paid"] = fee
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
        paid = price  # السعر كامل حتى لو صارت الميزانية سالبة بحسم قسري: لا خصم للمفلس
        session["players"][winner]["squad"].append(card)
        session["players"][winner]["budget"] -= paid
        session["players"][winner]["ovr"] = squad_breakdown(session["players"][winner]["squad"])["effective_ovr"]
        self._log(session, "won", winner, paid)
        replacement = None
        losers = [pl for pl in session["players"] if pl != winner]
        if losers and allow_replacement:
            loser = losers[0]
            repl = self._replacement_card(session, card.get("position"),
                                           reference_ovr=card.get("ovr"), price=paid)
            if repl:
                fee = repl.get("replacement_cost", 0)
                session["players"][loser]["budget"] -= fee
                repl["replacement_paid"] = fee
                session["players"][loser]["squad"].append(repl)
                session["players"][loser]["ovr"] = squad_breakdown(session["players"][loser]["squad"])["effective_ovr"]
                replacement = {"player": loser, "card_name": repl.get("name"),
                               "position": repl.get("position"),
                               "cost": fee}
                entry = self._log(session, "replacement", loser, fee,
                                  detail="اللاعب الخفي من نفس المركز حسب نسب الحظ")
                entry["card_name"] = repl.get("name")
        session["last_result"] = {
            "round": session.get("current_round"),
            "winner": winner,
            "card_name": card.get("name"),
            "position": card.get("position"),
            "price": paid,
            "replacement": replacement,
        }
        self._touch(session)

    def _bot_cap(self, session):
        """سقف البوت: قيمة + حاجة مركز + تخطيط ميزانية، بصعوبات محسوسة.

        سهل: تقييم مشوّش وسقف منخفض واحتياط ضعيف فيخطئ ويترك النجوم.
        محنك: تقييم قريب واحتياط 5/جولة. وحش: تقييم دقيق، يدفع للنجم
        والمركز النادر، ويوفّر على العادي، ولا يتجاوز سقفه أبدًا.
        """
        card = session.get("current_card") or {}
        ovr = card.get("ovr", 80)
        difficulty = session.get("bot_difficulty", "normal")
        fair = max(5.0, (ovr - 55) * 0.95)
        noise = {"easy": random.uniform(0.55, 1.25), "normal": random.uniform(0.9, 1.12),
                 "hard": random.uniform(0.98, 1.06)}[difficulty]
        mult = {"easy": 0.78, "normal": 1.05, "hard": 1.18}[difficulty]
        value = fair * mult * noise * session.get("bot_aggression", 1.0)
        pos = "MGR" if card.get("position") in ("COACH", "MGR") else card.get("position")
        bot_squad = session["players"].get("Bot_AI", {}).get("squad", [])
        owned = sum(1 for c in bot_squad if ("MGR" if c.get("position") in ("COACH", "MGR") else c.get("position")) == pos)
        needed = {"GK": 1, "DEF": 4, "MID": 3, "ATT": 3, "MGR": 1}.get(pos, 1)
        if owned == 0:
            value *= 1.22 if pos in ("GK", "MGR") else 1.12
        elif owned >= needed:
            value *= 0.5
        if difficulty == "hard":
            value *= 1.18 if ovr >= 85 else (0.82 if ovr < 70 else 1.0)
        remaining = max(0, len(session["auction_pool"]) - session["current_round"])
        budget = session["players"].get("Bot_AI", {}).get("budget", 0)
        if difficulty == "easy":
            reserve = remaining * 2
        elif difficulty == "hard":
            reserve = remaining * (3 if ovr >= 85 else 7)
        else:
            reserve = remaining * RESERVE_PER_ROUND
        cap = max(0, min(budget - reserve, round(value)))
        # الوحش يقرأ ميزانية الخصم العلنية: لا يدفع فوق ما يحتاجه لحسمها
        if difficulty == "hard" and session.get("highest_bidder") not in (None, "Bot_AI"):
            human = session["highest_bidder"]
            human_max = session["players"].get(human, {}).get("budget", 0) - remaining * RESERVE_PER_ROUND
            if human_max > session["current_bid"]:
                cap = min(cap, human_max + 1)
        return cap

    def _bot_increment(self, session, cap):
        difficulty = session.get("bot_difficulty", "normal")
        ovr = (session.get("current_card") or {}).get("ovr", 80)
        if difficulty == "easy":
            inc = random.choices([1, 2, 5], weights=[7, 2, 1])[0]
        elif difficulty == "hard":
            # قفزة تخويف على النجم مبكرًا، و+1 جراحي قرب السقف
            room = cap - session["current_bid"]
            inc = random.choice([7, 10]) if (ovr >= 85 and room >= 14) else (1 if room <= 4 else random.choice([3, 5]))
        else:
            inc = random.choices([1, 3, 5], weights=[4, 4, 2])[0]
        while inc > 1 and session["current_bid"] + inc > cap:
            inc = 5 if inc > 5 else (3 if inc > 3 else 1)
        return inc

    def _bot_opening_bid(self, session):
        """افتتاح متناسب مع الفئة والصعوبة، فقط إن كان دور البوت."""
        if not session.get("vs_bot") or session["status"] != "active":
            return
        if session.get("turn") != "Bot_AI" or session.get("highest_bidder") is not None or not session.get("current_card"):
            return
        card = session["current_card"]
        ovr = card.get("ovr", 80)
        difficulty = session.get("bot_difficulty", "normal")
        open_chance = {"easy": 0.4, "normal": 0.72, "hard": 0.92}[difficulty]
        if ovr >= 85:
            open_chance = min(0.97, open_chance + 0.15)
        elif ovr < 68:
            open_chance *= 0.6
        if random.random() > open_chance:
            return
        cap = self._bot_cap(session)
        bump = {"easy": random.choice([0, 0, 1]), "normal": random.choice([0, 2, 4]),
                "hard": (8 if ovr >= 85 else 5 if ovr >= 78 else 1)}[difficulty]
        opening = min(cap, card.get("base_price", 5) + bump)
        if opening < card.get("base_price", 5):
            return
        session["current_bid"] = opening
        session["highest_bidder"] = "Bot_AI"
        session["turn"] = session["host"]
        self._log(session, "bid", "Bot_AI", opening, detail="افتتاح البوت")

    def _bot_respond(self, session):
        """رد البوت والمؤقت واقف: لا ينقص من وقت اللاعب أثناء التفكير."""
        if not session.get("vs_bot") or session["status"] != "active":
            return
        if session.get("highest_bidder") in (None, "Bot_AI"):
            return
        human = session["highest_bidder"]
        session["bot_thinking"] = True
        session["timer_paused"] = True
        session["round_deadline"] = None
        session["turn"] = "Bot_AI"
        cap = self._bot_cap(session)
        inc = self._bot_increment(session, cap)
        nxt = session["current_bid"] + inc
        difficulty = session.get("bot_difficulty", "normal")
        # أخطاء محسوسة بالسهل فقط: أحيانًا يبالغ قليلًا، والوحش لا يتجاوز سقفه
        overpay = difficulty == "easy" and random.random() < 0.15 and nxt <= cap + 5
        bluff = difficulty == "normal" and random.random() < 0.05 and nxt <= cap + 1
        time.sleep(random.uniform(0.35, 0.8))
        budget = session["players"]["Bot_AI"]["budget"]
        remaining = max(0, len(session["auction_pool"]) - session["current_round"])
        hard_limit = budget - remaining * (2 if difficulty == "easy" else RESERVE_PER_ROUND)
        if (nxt <= cap or overpay or bluff) and nxt <= hard_limit:
            session["current_bid"] = nxt
            session["highest_bidder"] = "Bot_AI"
            session["turn"] = human
            self._log(session, "bid", "Bot_AI", nxt)
            self._start_turn_timer(session)  # وقت اللاعب يبدأ كاملًا بعد رد البوت
        else:
            self._log(session, "withdraw", "Bot_AI")
            self._award_current_card(session, human, session["current_bid"])
            self.load_next_card(session["session_id"])
            self._begin_round(session)
        self._touch(session)

    def max_safe_bid(self, session, player_id):
        remaining = max(0, len(session["auction_pool"]) - session["current_round"])
        return session["players"][player_id]["budget"] - remaining * RESERVE_PER_ROUND

    def place_bid(self, session_id: str, player_id: str, amount: float) -> Dict[str, Any]:
        session = self.get_session(session_id)
        if not session or session["status"] != "active":
            return {"success": False, "result": {"error": "المزاد غير فعال"}}
        if player_id not in session["players"]:
            return {"success": False, "result": {"error": "اللاعب غير مسجل في هذه الغرفة"}}
        if session.get("bot_thinking"):
            return {"success": False, "result": {"error": "البوت يفكر الآن والمؤقت واقف، انتظر رده"}}
        if session.get("highest_bidder") == player_id:
            return {"success": False, "result": {"error": "أنت صاحب أعلى مزايدة بالفعل"}}
        if session.get("turn") and session["turn"] != player_id:
            return {"success": False, "result": {"error": "مو دورك الآن"}}
        amount = int(round(amount))
        if amount <= session["current_bid"]:
            return {"success": False, "result": {"error": "مبلغ العرض يجب أن يكون أكبر من السعر الحالي"}}
        budget = session["players"][player_id]["budget"]
        if budget < amount:
            return {"success": False, "result": {"error": f"ميزانيتك {budget}M ما تكفي عرض {amount}M"}}
        remaining = max(0, len(session["auction_pool"]) - session["current_round"])
        reserve = remaining * RESERVE_PER_ROUND
        if amount > budget - reserve:
            return {"success": False, "result": {"error":
                f"⚠️ حد الاحتياط: لازم تترك {reserve}M للجولات الباقية ({remaining}×{RESERVE_PER_ROUND}M)، أقصى عرض آمن {budget-reserve}M"}}
        # المعالجة/تفكير البوت لا يأكل مؤقت أحد
        session["timer_paused"] = True
        session["round_deadline"] = None
        session["current_bid"] = amount
        session["highest_bidder"] = player_id
        others = [pl for pl in session["players"] if pl != player_id]
        session["turn"] = others[0] if others else player_id
        self._log(session, "bid", player_id, amount)
        if session.get("vs_bot"):
            self._bot_respond(session)
        else:
            self._start_turn_timer(session)  # دور الخصم يبدأ بمؤقت كامل
        self._touch(session)
        return {"success": True, "current_bid": session["current_bid"],
                "highest_bidder": session["highest_bidder"], "turn": session.get("turn"),
                "timer": session.get("timer", TURN_SECONDS), "version": session.get("version"),
                "last_result": session.get("last_result"), "bid_log": session.get("bid_log", [])}

    def skip_turn(self, session_id: str, player_id: str) -> Dict[str, Any]:
        session = self.get_session(session_id)
        if not session:
            return {"success": False, "result": {"error": "الجلسة غير موجودة"}}
        if player_id not in session["players"]:
            return {"success": False, "result": {"error": "اللاعب غير مسجل في هذه الغرفة"}}
        if session["status"] != "active" or not session.get("current_card"):
            return {"success": False, "result": {"error": "لا توجد جولة مزاد فعالة"}}
        if session.get("highest_bidder") == player_id:
            return {"success": False, "result": {"error": "أنت صاحب أعلى مزايدة، ما تقدر تنسحب وتكسب البطاقة"}}
        if session.get("turn") and session["turn"] != player_id:
            return {"success": False, "result": {"error": "مو دورك الآن"}}
        card = session["current_card"]
        session["timer_paused"] = True; session["round_deadline"] = None
        self._log(session, "withdraw", player_id)
        if session["highest_bidder"]:
            winner = session["highest_bidder"]
            self._award_current_card(session, winner, session["current_bid"])
        else:
            others = [pl for pl in session["players"] if pl != player_id]
            winner = others[0] if others else session["host"]
            self._award_current_card(session, winner, card.get("base_price", 5))
        next_result = self.load_next_card(session["session_id"])
        self._begin_round(session)
        return {"success": True, "message": f"انتهت الجولة لصالح {winner}",
                "version": session.get("version"), "next_card_data": next_result}

    def timeout_round(self, session_id: str) -> Dict[str, Any]:
        """حسم عند انتهاء مؤقت صاحب الدور فقط؛ السجل ينسب الانتهاء لصاحبه."""
        session = self.get_session(session_id)
        if not session or session["status"] != "active" or not session.get("current_card"):
            return {"success": False, "result": {"error": "لا توجد جولة فعالة"}}
        deadline = session.get("round_deadline")
        if not deadline or session.get("timer_paused") or session.get("bot_thinking"):
            return {"success": False, "result": {"error": "المؤقت واقف أثناء التفكير/المعالجة، ما ينحسم"}}
        if time.time() < deadline - 0.5:
            return {"success": False, "result": {"error": "المؤقت ما انتهى بعد"}}
        card = session["current_card"]
        actor = session.get("turn")
        session["timer_paused"] = True; session["round_deadline"] = None
        self._log(session, "timeout", actor, session.get("current_bid"),
                  detail="انتهى وقت صاحب الدور")
        if session.get("highest_bidder") and session["highest_bidder"] != actor:
            winner = session["highest_bidder"]
            self._award_current_card(session, winner, session["current_bid"])
        else:
            others = [pl for pl in session["players"] if pl != actor]
            winner = others[0] if others else session["host"]
            self._award_current_card(session, winner, card.get("base_price", 5))
        next_result = self.load_next_card(session["session_id"])
        self._begin_round(session)
        return {"success": True, "message": f"انتهى وقت {actor} وحُسمت الجولة لصالح {winner}",
                "version": session.get("version"), "next_card_data": next_result}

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

        def skill_avg(squad, positions, keys, default=72):
            vals=[skill_of(c, k, default) for c in squad if c.get("position") in positions for k in keys]
            return sum(vals)/len(vals) if vals else default

        def attack_rating(squad):
            # إنهاء المهاجمين + صناعة ومراوغة الوسط + سرعة الهجوم
            return (0.45 * skill_avg(squad, ("ATT",), ("shooting",), 55)
                    + 0.30 * skill_avg(squad, ("MID", "ATT"), ("passing", "dribbling"), 55)
                    + 0.25 * skill_avg(squad, ("ATT", "MID"), ("pace",), 55))

        def defence_rating(squad):
            # دفاع وبدني المدافعين + تصدي الحارس (defending عنده = ردة فعل وتمركز)
            return (0.55 * skill_avg(squad, ("DEF",), ("defending", "physical"), 58)
                    + 0.45 * skill_avg(squad, ("GK",), ("defending", "physical"), 58))

        lam = {}
        for pid, opp in ((p1, p2), (p2, p1)):
            attack = attack_rating(squads[pid])
            defence = defence_rating(squads[opp])
            # حساسية أعلى للفرق: المجموع والهجوم ضد الدفاع ينعكسان بوضوح
            lam[pid] = max(0.1, min(3.8, 1.35 + (score[pid] - score[opp]) / 26 + (attack - defence) / 20))
        outfield_map = {pid: [c for c in squads[pid] if c.get("position") in ("DEF", "MID", "ATT")]
                        for pid in (p1, p2)}
        if not outfield_map[p1] and not outfield_map[p2]:
            goals = {p1: 0, p2: 0}
        elif not outfield_map[p1]:
            goals = {p1: 0, p2: min(6, _poisson(lam[p2]))}  # بلا ميدانيين لا أهداف
        elif not outfield_map[p2]:
            goals = {p1: min(6, _poisson(lam[p1])), p2: 0}
        else:
            g1, g2 = _draw_goals(lam[p1], lam[p2], score[p1] - score[p2])
            goals = {p1: g1, p2: g2}

        # التبديلات تُحسم أولًا: الداخل لاعب دكة حقيقي من نفس المركز،
        # ليس أساسيًا في أيٍّ من التشكيلتين، حتى لا يظهر قبل دخوله
        # ولا يسجل/يصنع/يسدد ركلة من خرج أو طُرد.
        subs = {}
        bench = {}
        events = []
        taken_names = {c.get("name") for pid in (p1, p2) for c in squads[pid]}
        for pid in (p1, p2):
            outfield = [c for c in squads[pid] if c.get("position") in ("DEF", "MID", "ATT")]
            if len(outfield) >= 2 and random.random() < 0.75:
                outfield.sort(key=lambda c: skill_of(c, "stamina") + random.uniform(0, 18))
                out_c = outfield[0]  # الأقل لياقة يخرج غالبًا
                pool = [c for c in GLOBAL_PLAYERS_DB.get(out_c.get("position"), [])
                        if c.get("name") not in taken_names]
                same_role = [c for c in pool if c.get("role") == out_c.get("role")]
                if same_role:
                    pool = same_role
                if not pool:
                    continue
                pool.sort(key=lambda c: abs((c.get("ovr") or 75) - ((out_c.get("ovr") or 75) - 3)))
                in_c = dict(random.choice(pool[:6]))
                in_c["position"] = out_c.get("position")
                taken_names.add(in_c.get("name"))
                sub = {"minute": random.randint(55, 82), "type": "sub", "team": pid,
                       "player": out_c.get("name"), "player_in": in_c.get("name"),
                       "player_in_position": in_c.get("position"),
                       "player_in_role": in_c.get("role"),
                       "player_in_image": in_c.get("image"),
                       "player_in_ovr": in_c.get("ovr")}
                subs[pid] = sub
                bench[pid] = in_c
                events.append(sub)

        # الطرد يُحسم قبل بقية الأحداث: صفراء ثانية = حمراء، والمطرود
        # لا يظهر في أي حدث بعد دقيقة طرده.
        yellows = {}
        dismissed = {}  # (pid, name) -> minute
        card_events = []

        def available(pid, minute):
            sub = subs.get(pid)
            pool = []
            for c in squads[pid]:
                if sub and c.get("name") == sub["player"] and minute > sub["minute"]:
                    continue
                if dismissed.get((pid, c.get("name")), 999) < minute:
                    continue
                pool.append(c)
            in_c = bench.get(pid)
            if in_c and sub and minute > sub["minute"] \
                    and dismissed.get((pid, in_c.get("name")), 999) >= minute:
                pool.append(in_c)
            return pool

        def pick_scorer(pid, minute):
            weights = {"ATT": 5, "MID": 3, "DEF": 1, "GK": 0.03, "MGR": 0, "COACH": 0}
            pool = [c for c in available(pid, minute) if weights.get(c.get("position"), 0) > 0]
            if not pool:
                return None
            return random.choices(pool, weights=[weights[c["position"]] * max(0.15, (skill_of(c, "shooting") + skill_of(c, "pace") + skill_of(c, "dribbling")) / 210) for c in pool])[0]

        def pick_assist(pid, minute, scorer_name):
            # الصانع غير المسجل أبدًا، ومتاح في تلك الدقيقة
            pool = [c for c in available(pid, minute)
                    if c.get("position") in ("MID", "ATT", "DEF") and c.get("name") != scorer_name]
            if not pool:
                return None
            weights = {"MID": 5, "ATT": 3, "DEF": 1}
            return random.choices(pool, weights=[weights[c["position"]] * max(0.15, (skill_of(c, "passing") + skill_of(c, "dribbling")) / 150) for c in pool])[0]

        def make_goal(pid, minute, extra=False):
            scorer = pick_scorer(pid, minute)
            scorer_name = scorer.get("name") if scorer else pid
            assist = pick_assist(pid, minute, scorer_name)
            return {"minute": minute, "type": "goal", "team": pid, "player": scorer_name,
                    "assist": assist.get("name") if assist else None, **({"extra": True} if extra else {})}

        for pid, opp in ((p1, p2), (p2, p1)):
            for minute in sorted(random.randint(5, 89) for _ in range(random.randint(3, 4))):
                shooter = pick_scorer(pid, minute)
                gk = next((c for c in squads[opp] if c.get("position") == "GK"), None)
                gk_def = skill_of(gk, "defending", 72) if gk else 60
                shot = skill_of(shooter, "shooting", 70) if shooter else 70
                kind = random.choices(["chance", "save", "yellow"],
                                       weights=[max(0.4, shot / 70), max(0.4, gk_def / 62), 0.85])[0]
                if kind == "save" and gk and dismissed.get((opp, gk.get("name")), 999) >= minute:
                    events.append({"minute": minute, "type": "save", "team": opp, "player": gk.get("name")})
                elif kind == "yellow" and shooter and shooter.get("position") != "GK":
                    key = (pid, shooter.get("name"))
                    yellows[key] = yellows.get(key, 0) + 1
                    if yellows[key] >= 2:
                        dismissed[key] = minute
                        events.append({"minute": minute, "type": "red", "team": pid,
                                       "player": shooter.get("name"), "second_yellow": True})
                    else:
                        events.append({"minute": minute, "type": "yellow", "team": pid, "player": shooter.get("name")})
                elif shooter:
                    events.append({"minute": minute, "type": "chance", "team": pid, "player": shooter.get("name")})

        total_goals = goals[p1] + goals[p2]
        goal_minutes = sorted(random.sample(range(3, 91), min(total_goals, 88))) if total_goals else []
        goal_teams = [p1] * goals[p1] + [p2] * goals[p2]
        random.shuffle(goal_teams)
        for minute, pid in zip(goal_minutes, goal_teams):
            events.append(make_goal(pid, minute))
        # VAR نادر ومرة واحدة بالكثير، مو بعد كل هدف
        goal_events = [e for e in events if e["type"] == "goal"]
        if goal_events and random.random() < 0.15:
            g = random.choice(goal_events)
            if g["minute"] < 90:
                events.append({"minute": g["minute"] + 1, "type": "var", "team": g["team"],
                               "player": g["player"]})
        # ركنيات وأخطاء من لاعبين متاحين في دقيقتها: أحداث غنية صادقة
        for pid in (p1, p2):
            for kind in ("corner", "foul"):
                minute = random.randint(6, 88)
                actor = pick_scorer(pid, minute)
                if actor:
                    events.append({"minute": minute, "type": kind, "team": pid,
                                   "player": actor.get("name")})
        for pid in list(subs):
            sub = subs[pid]
            if dismissed.get((pid, sub["player"]), 999) <= sub["minute"]:
                events = [e for e in events if e is not sub
                          and not (e.get("team") == pid and e.get("player") == sub["player_in"])
                          and not (e.get("team") == pid and e.get("assist") == sub["player_in"])]
                del subs[pid]
                bench.pop(pid, None)
        extra_time = goals[p1] == goals[p2]
        penalties = None
        if extra_time:
            events.append({"minute": 90, "type": "extra_time", "team": None, "player": None})
            et_lam = {}
            for pid, opp in ((p1, p2), (p2, p1)):
                attack = attack_rating(squads[pid])
                defence = defence_rating(squads[opp])
                et_lam[pid] = max(0.05, min(1.4, 0.45 + (score[pid] - score[opp]) / 60 + (attack - defence) / 40))
            if outfield_map[p1] and outfield_map[p2]:
                e1, e2 = _draw_goals(et_lam[p1], et_lam[p2], score[p1] - score[p2], cap=2)
                et = {p1: e1, p2: e2}
            else:
                et = {pid: (min(2, _poisson(et_lam[pid])) if outfield_map[pid] else 0) for pid in (p1, p2)}
            et_total = et[p1] + et[p2]
            if et_total:
                minutes = sorted(random.sample(range(92, 121), et_total))
                teams = [p1] * et[p1] + [p2] * et[p2]
                random.shuffle(teams)
                for minute, pid in zip(minutes, teams):
                    events.append(make_goal(pid, minute, extra=True))
        # ترتيب ونتيجة جارية واحدة صادقة بعد كل الأحداث
        order = {"goal": 0, "var": 1, "chance": 2, "save": 2, "yellow": 2, "red": 2,
                 "corner": 2, "foul": 2, "offside": 2, "woodwork": 2, "sub": 3,
                 "extra_time": 4, "penalties_start": 5, "penalty": 6}
        events.sort(key=lambda e: (e["minute"], e.get("seq", 0) if e["type"] in ("penalty", "penalties_start") else 0,
                                   order.get(e["type"], 5)))
        running = {p1: 0, p2: 0}
        for e in events:
            if e["type"] == "goal":
                running[e["team"]] += 1
                e["score"] = {p1: running[p1], p2: running[p2]}
        goals = dict(running)

        if goals[p1] == goals[p2]:
            pens = {p1: 0, p2: 0}
            events.append({"minute": 120, "type": "penalties_start", "team": None, "player": None, "seq": 0})
            def pen_takers(pid):
                sub = subs.get(pid)
                roster = list(squads[pid]) + ([bench[pid]] if pid in bench else [])
                pool = [c for c in roster if c.get("position") in ("ATT", "MID", "DEF")
                        and not (sub and c.get("name") == sub["player"])
                        and (pid, c.get("name")) not in dismissed]  # المستبدَل والمطرود خارج الركلات
                pool.sort(key=lambda c: -skill_of(c, "shooting", 70))
                return pool or [{"name": pid, "ovr": 80}]
            takers = {pid: pen_takers(pid) for pid in (p1, p2)}
            gk_ovr = {}
            for pid in (p1, p2):
                gk = next((c for c in squads[pid] if c.get("position") == "GK"), None)
                gk_ovr[pid] = skill_of(gk, "defending", 72) if gk else 72
            round_no = 0
            seq = 0
            while True:
                round_no += 1
                for pid, opp in ((p1, p2), (p2, p1)):
                    taker = takers[pid][(round_no - 1) % len(takers[pid])]
                    chance = 0.74 + (skill_of(taker, "shooting", 80) - gk_ovr[opp]) / 220
                    scored = random.random() < max(0.5, min(0.92, chance))
                    if scored:
                        pens[pid] += 1
                    seq += 1
                    # الركلات بعد 120: دقيقتها 120 وترتيبها seq، لا 121+
                    events.append({"minute": 120, "type": "penalty", "team": pid, "seq": seq,
                                   "player": taker.get("name"), "scored": scored,
                                   "pens": {p1: pens[p1], p2: pens[p2]}})
                if round_no >= 5 and pens[p1] != pens[p2]:
                    break
                if round_no >= 12:
                    if pens[p1] == pens[p2]:
                        pens[random.choice([p1, p2])] += 1
                        last = [e for e in events if e["type"] == "penalty"][-1]
                        last["pens"] = {p1: pens[p1], p2: pens[p2]}
                    break
            penalties = pens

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
            elif e["type"]=="red":
                commentary.append(f"🟥 الدقيقة {m}: صفراء ثانية وحمراء! {e['player']} يغادر الملعب")
            elif e["type"]=="sub":
                commentary.append(f"🔁 الدقيقة {m}: تبديل في {label[e['team']]}: يخرج {e['player']} ويدخل {e.get('player_in')}")
            elif e["type"]=="var":
                commentary.append(f"📺 الدقيقة {m}: تقنية الفيديو VAR تراجع الهدف… الهدف مؤكد!")
            elif e["type"]=="extra_time":
                commentary.append("⏱️ تعادل! نروح لأشواط إضافية")
            elif e["type"]=="penalties_start":
                commentary.append("🎯 لسه تعادل! الحسم بضربات الترجيح")
            elif e["type"]=="corner":
                commentary.append(f"🚩 الدقيقة {m}: ركنية لـ{label[e['team']]} ينفذها {e['player']}")
            elif e["type"]=="foul":
                commentary.append(f"🦵 الدقيقة {m}: خطأ على {e['player']} من {label[e['team']]}")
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
        contributions = {pid: {
            "strength_points": round(MATCH_WEIGHTS["squad_strength"] * ovr[pid], 1),
            "coach_points": round(MATCH_WEIGHTS["manager_tactic"] * tactic[pid], 1),
            "luck_points": round(MATCH_WEIGHTS["luck"] * luck[pid], 1),
            "total": round(score[pid], 1)} for pid in (p1, p2)}
        label_tmp = {p1: p1, p2: ("البوت" if p2 == "Bot_AI" else p2)}
        def _edge(key, fmt):
            a, b = contributions[p1][key], contributions[p2][key]
            if abs(a - b) < 0.05:
                return fmt.format(who="تعادل الطرفان", diff="0")
            who = label_tmp[p1] if a > b else label_tmp[p2]
            return fmt.format(who=f"تفوق {who}", diff=f"{abs(a-b):.1f}")
        explanation = [
            "القوة كانت مخفية أثناء المزاد (فئة فقط) وانكشفت هنا للمحاكاة.",
            f"قوة الفريق 45٪: {label_tmp[p1]} {ovr[p1]} × 0.45 = {contributions[p1]['strength_points']} نقطة، و{label_tmp[p2]} {ovr[p2]} × 0.45 = {contributions[p2]['strength_points']} نقطة. " + _edge("strength_points", "{who} بفارق {diff} نقطة."),
            f"المدرب 25٪: تكتيك {label_tmp[p1]} {tactic[p1]} × 0.25 = {contributions[p1]['coach_points']}، و{label_tmp[p2]} {tactic[p2]} × 0.25 = {contributions[p2]['coach_points']}. المدرب الأقوى يرفع التكتيك وقوة الفريق معًا.",
            f"الحظ 30٪: {label_tmp[p1]} {luck[p1]} × 0.30 = {contributions[p1]['luck_points']}، و{label_tmp[p2]} {luck[p2]} × 0.30 = {contributions[p2]['luck_points']}. الحظ يقدر يقلب مباراة متقاربة، لكنه ما يلغي فرق قوة كبير دائمًا.",
            f"المجموع قبل الأهداف: {label_tmp[p1]} {contributions[p1]['total']} مقابل {label_tmp[p2]} {contributions[p2]['total']}، والأهداف تُسحب باحتمالات تحترم هذا الفرق وهجوم كل فريق ضد دفاع وحارس خصمه: الأقوى قد يتعثر بهدف، لكن خسارته بفارق كبير نادرة جدًا.",
        ]
        # إحصاءات مشتقة من الأحداث نفسها، لا أرقام منفصلة عنها
        def _count(pid, kind):
            return sum(1 for e in events if e["type"] == kind and e.get("team") == pid)
        mid_diff = skill_avg(squads[p1], ("MID",), ("passing", "dribbling")) - skill_avg(squads[p2], ("MID",), ("passing", "dribbling"))
        poss1 = max(32, min(68, round(50 + mid_diff * 0.8 + (score[p1] - score[p2]) * 0.3)))
        stats = {}
        for pid, opp in ((p1, p2), (p2, p1)):
            stats[pid] = {
                "possession": poss1 if pid == p1 else 100 - poss1,
                "shots": goals[pid] + _count(pid, "chance") + _count(opp, "save"),
                "on_target": goals[pid] + _count(opp, "save"),
                "xg": round(goals[pid] * 0.85 + _count(pid, "chance") * 0.18 + _count(opp, "save") * 0.25, 2),
                "corners": _count(pid, "corner"),
                "fouls": _count(pid, "foul"),
                "yellows": _count(pid, "yellow"),
                "reds": _count(pid, "red"),
                "saves": _count(pid, "save"),
            }
        ratings = {}
        for pid in (p1, p2):
            for c in list(squads[pid]) + ([bench[pid]] if pid in bench else []):
                if c.get("position") in ("MGR", "COACH"):
                    continue
                name = c.get("name")
                key = {"GK": "defending", "DEF": "defending", "MID": "passing", "ATT": "shooting"}.get(c.get("position"), "passing")
                r = 6.0 + (skill_of(c, key, 75) - 75) / 25
                r += 0.9 * sum(1 for e in events if e["type"] == "goal" and e.get("player") == name)
                r += 0.5 * sum(1 for e in events if e["type"] == "goal" and e.get("assist") == name)
                r += 0.4 * sum(1 for e in events if e["type"] == "save" and e.get("player") == name)
                r -= 0.3 * sum(1 for e in events if e["type"] == "yellow" and e.get("player") == name)
                r -= 1.0 * sum(1 for e in events if e["type"] == "red" and e.get("player") == name)
                ratings[name] = round(max(4.5, min(9.8, r)), 1)
        man_of_match = max(ratings, key=ratings.get) if ratings else None
        # مدة العرض حسب عدد الأحداث: مباراة هادئة أقصر ومليانة أطول
        duration_seconds = int(round(min(85, max(40, 30 + len(events) * 2.4))))
        result = {
            p1: goals[p1], p2: goals[p2], "winner": winner,
            "formation": FORMATION, "duration_seconds": duration_seconds,
            "stats": stats, "ratings": ratings, "man_of_match": man_of_match,
            "contributions": contributions, "explanation": explanation,
            "weights": MATCH_WEIGHTS, "ovr": ovr, "tactic": tactic,
            "luck": luck, "score": {k: round(v,1) for k,v in score.items()},
            "breakdown": breakdown, "events": events, "commentary": commentary,
            "extra_time": extra_time, "penalties": penalties,
            "squads": squads, "bench": bench,
        }
        session["formation"] = FORMATION
        session["match_result"] = result
        return {"match_result": result}
