"""لعبة «مين المحتال؟»: الكل يعرف الكلمة السرية إلا المحتال، توصله
كلمة قريبة وتصنيفها. تلميح واحد لكل لاعب، تصويت سري، وإذا انكشف
المحتال يخمّن الكلمة ويسرق الفوز. جولة انتقام بنفس الغرفة.
البنك: بنك كلمات حصة الفنية الحالي بتصنيفاته.
"""
import random
import string

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.drawing_game import WORDS, _norm, guess_matches

router = APIRouter(tags=["Imposter"])
from app.room_store import load_rooms as _load_rooms
ROOMS = _load_rooms("imposter")
BOT_NAMES = ["بوت فطين 🤖", "بوت نبيه 🤖", "بوت حذر 🤖", "بوت شكاك 🤖",
             "بوت هادي 🤖", "بوت سريع 🤖", "بوت دقيق 🤖"]
MIN_PLAYERS = 3
MAX_PLAYERS = 8
DEFAULT_BOTS = 3
DEFAULT_TOTAL_WITH_BOTS = 1 + DEFAULT_BOTS  # أنت + ٣ بوتات = ٤ افتراضيًا
CLUE_POOL = {
    "رمضان": ["أجواء الشهر", "قبل المغرب", "سهرة عائلية"],
    "يوم وطني": ["احتفال أخضر", "فخر وطن", "مناسبة سنوية"],
    "كأس عالم": ["حماس مدرجات", "بطولة عالمية", "أعصاب مشدودة"],
    "أكلات": ["ينوكل", "على السفرة", "طعمه معروف"],
    "حيوانات": ["يتحرك", "له روح", "تشوفه بالبر أو البيت"],
    "أماكن": ["تروح له", "مكان معروف", "تزوره"],
    "معالم": ["مشهور", "تصوره", "علامة مكان"],
    "تراث": ["من زماننا", "أصالة", "يذكرنا بالأولين"],
    "رياضة": ["حركة ونشاط", "فيه فوز وخسارة", "لياقة"],
    "تقنية": ["يشتغل بكهرباء", "حديث", "بيدك كل يوم"],
    "طبيعة": ["برا البيت", "من خلق الله", "تشوفه بالسماء أو الأرض"],
    "مهن": ["شخص يشتغل", "له دور بالمجتمع", "تقابله بحياتك"],
    "نقل": ["يوصلك", "يتحرك فيك", "له عجلات أو أجنحة"],
    "أشياء": ["بالبيت", "تستخدمه بيدك", "غرض يومي"],
    "مشاهد": ["مشهد مضحك", "صورة بخيالك", "مو شي عادي"],
    "كشتة": ["بالبر", "جلسة شتوية", "سوالف ونار"],
    "مدينة": ["وسط الزحمة", "تمر عليه كل يوم", "خدمات وناس"],
    "مغامرة": ["حماس وخطر خفيف", "تجربة ما تنسى", "برا المألوف"],
    "عيد": ["فرحة صباح", "جديد ومعايدة", "حلا وزيارات"],
    "جلسة": ["سوالف وضيافة", "مع الشلة", "قهوة وضحك"],
}

# أزواج متقاربة مقصودة: كلمة المحتال قريبة بما يكفي لتخدع، وبعيدة بما يكفي لتنكشف
NEAR_PAIRS = {
    "مرسة": "معصوب", "معصوب": "مرسة", "كليجا": "معمول على صحن",
    "حنيذ": "مندي", "مندي": "حنيذ", "فنجان قهوة وتمر": "دلة", "دلة": "فنجان قهوة وتمر",
    "مبخرة ودخان بخور": "مبخرة", "سيف عرضة": "خنجر", "خنجر": "سيف عرضة",
    "طبل سامري": "عود", "هلال فوق مسجد": "هلال رمضان", "فانوس على طاولة": "فانوس",
    "طفل يحمل عيدية": "معمول على صحن", "علم يرفرف فوق برج": "علم السعودية",
    "حارس يصد كرة": "لاعب يحتفل بهدف", "خيمة تحت النجوم": "خيمة كشتة",
    "إبريق شاي على حطب": "دلة على النار", "واحة نخيل": "نخلة", "نخلة": "واحة نخيل",
    "غروب على البحر": "شاطئ", "ضب عند جحره": "جمل", "مها في الصحراء": "حصان",
    "خفاش يطير ليلا": "بومة", "سلطعون على الشاطئ": "سمكة", "جوال يشحن": "هاتف",
    "سماعة بلوتوث": "سماعات", "سوق تمر": "سوق شعبي", "ازدحام سيارات": "سيارة",
    "قطة نائمة على كنبة": "قطة تحمل مظلة", "جمل يشرب من بئر": "جمل يركب دراجة",
}
DEFAULT_CLUES = ["معروف عندنا", "تشوفه بحياتك", "قريب منك"]
_EXTRA_CLUES = ["لو شفته تعرفه على طول", "يخطر ببالك بسرعة", "مرّ عليك قبل كذا",
                "له حضور واضح", "مو غريب على أحد", "تفكر فيه بدون ما تدور"]


def _code():
    while True:
        c = "".join(random.choices(string.ascii_uppercase + string.digits, k=5))
        if c not in ROOMS:
            return c


def _pick_word(used):
    pool = [w for w in WORDS if w["id"] not in used] or WORDS
    word = random.choice(pool)
    curated = NEAR_PAIRS.get(word["word"])
    near = next((w for w in WORDS if w["word"] == curated), None)
    if near is None:
        near_pool = [w for w in WORDS if w["cat"] == word["cat"] and w["id"] != word["id"]]
        near = random.choice(near_pool) if near_pool else word
    return word, near


def _bot_clue(room, bot):
    cat = room["word"]["cat"]
    pool = list(CLUE_POOL.get(cat, DEFAULT_CLUES)) + _EXTRA_CLUES
    if bot != room["imposter"]:
        pool += [f"من عالم {cat}", "أعرفه زين", f"تصنيفه {cat} ويمثّله زين"]
    else:
        near_cat = room["near"]["cat"]
        pool += [f"قريب من عالم {near_cat}", "أحسّه مألوف"]
    # تنويع فعلي: ما يكرر تلميح انقال بالجولة، ويدوّر البداية حسب البوت
    used = set(room["clues"].values())
    fresh = [c for c in pool if c not in used and not guess_matches(c, room["word"])]
    if not fresh:
        fresh = [c for c in pool if not guess_matches(c, room["word"])] or DEFAULT_CLUES
    offset = BOT_NAMES.index(bot) % len(fresh) if bot in BOT_NAMES else 0
    rotated = fresh[offset:] + fresh[:offset]
    return random.choice(rotated[:max(3, len(rotated) // 2)])


def _bot_vote(room, bot):
    others = [p for p in room["players"] if p != bot]
    if bot == room["imposter"]:
        return random.choice(others)
    # بوت صادق: غالبًا يصيب المحتال، أحيانًا يغلط
    if random.random() < 0.55:
        return room["imposter"]
    return random.choice(others)


def _advance(room):
    """البوتات تلمّح وتصوّت تلقائيًا، والمرحلة تتقدم عند اكتمال البشر."""
    if room["phase"] == "clue":
        for p in room["players"]:
            if p in BOT_NAMES and p not in room["clues"]:
                room["clues"][p] = _bot_clue(room, p)
        if len(room["clues"]) >= len(room["players"]):
            room["phase"] = "vote"
    if room["phase"] == "vote":
        for p in room["players"]:
            if p in BOT_NAMES and p not in room["votes"]:
                room["votes"][p] = _bot_vote(room, p)
        if len(room["votes"]) >= len(room["players"]):
            _resolve_vote(room)


def _resolve_vote(room):
    counts = {}
    for v in room["votes"].values():
        counts[v] = counts.get(v, 0) + 1
    top = max(counts.values())
    accused = [p for p, c in counts.items() if c == top]
    room["accused"] = accused
    if room["imposter"] in accused and len(accused) == 1:
        room["phase"] = "imposter_guess"
        if room["imposter"] in BOT_NAMES:
            # بوت محتال انكشف: يخمّن من التصنيف، فرصة محدودة
            pool = [w for w in WORDS if w["cat"] == room["word"]["cat"]]
            guess = random.choice(pool)["word"] if pool and random.random() < 0.35 else room["near"]["word"]
            _imposter_guess(room, guess)
    else:
        room["phase"] = "result"
        room["winner"] = room["imposter"]
        room["result_text"] = "المحتال ما انكشف وكسب الجولة 🕵️"
        room["scores"][room["imposter"]] = room["scores"].get(room["imposter"], 0) + 30


def _imposter_guess(room, text):
    room["imposter_guess_text"] = text
    room["phase"] = "result"
    if guess_matches(text, room["word"]):
        room["winner"] = room["imposter"]
        room["result_text"] = f"انكشف المحتال بس خمّن «{room['word']['word']}» وسرق الفوز 🕵️💨"
        room["scores"][room["imposter"]] = room["scores"].get(room["imposter"], 0) + 20
    else:
        room["winner"] = "الصادقون"
        room["result_text"] = f"انكشف المحتال وخمّن غلط! الكلمة كانت «{room['word']['word']}» 🎉"
        for p in room["players"]:
            if p != room["imposter"]:
                room["scores"][p] = room["scores"].get(p, 0) + 10


def _start_round(room):
    word, near = _pick_word(room["used"])
    room["used"].add(word["id"])
    room["word"], room["near"] = word, near
    room["imposter"] = random.choice(room["players"])
    room["clues"], room["votes"], room["accused"] = {}, {}, []
    room["winner"], room["result_text"], room["imposter_guess_text"] = None, "", ""
    room["phase"] = "clue"
    _advance(room)


def _new_room(host, with_bots, bots=DEFAULT_BOTS):
    players = [host]
    if with_bots:
        players += BOT_NAMES[:max(2, min(int(bots or DEFAULT_BOTS), MAX_PLAYERS - 1))]
    room = {"code": _code(), "host": host, "players": players, "scores": {host: 0},
            "used": set(), "round": 1, "phase": "lobby", "word": None, "near": None,
            "imposter": None, "clues": {}, "votes": {}, "accused": [],
            "winner": None, "result_text": "", "imposter_guess_text": ""}
    for p in players:
        room["scores"].setdefault(p, 0)
    ROOMS[room["code"]] = room
    if with_bots:
        _start_round(room)
    return room


def state_for(room, name):
    mine_imposter = name == room["imposter"] and room["phase"] != "lobby"
    reveal = room["phase"] == "result"
    # الكلمة السرية ما تبقى مكشوفة: تظهر وقت التلميح قبل تثبيته بس
    word_visible = bool(room["word"]) and room["phase"] == "clue" and name not in room["clues"]
    return {
        "code": room["code"], "host": room["host"], "players": room["players"],
        "scores": room["scores"], "round": room["round"], "phase": room["phase"],
        "waiting": room["phase"] == "lobby",
        "my_role": ("imposter" if mine_imposter else "honest") if room["phase"] != "lobby" else None,
        "my_word": (room["near"]["word"] if mine_imposter else room["word"]["word"])
                   if word_visible else None,
        "word_visible": word_visible,
        "player_count": len(room["players"]), "min_players": MIN_PLAYERS,
        "max_players": MAX_PLAYERS, "default_bots": DEFAULT_BOTS,
        "default_total_with_bots": DEFAULT_TOTAL_WITH_BOTS,
        "cat": room["word"]["cat"] if room["word"] else None,
        "clues": room["clues"], "clued": sorted(room["clues"].keys()),
        "voted": sorted(room["votes"].keys()),
        "votes": room["votes"] if reveal or room["phase"] == "imposter_guess" else {},
        "accused": room["accused"], "winner": room["winner"],
        "result_text": room["result_text"],
        "secret_word": room["word"]["word"] if reveal and room["word"] else None,
        "imposter": room["imposter"] if reveal or room["phase"] == "imposter_guess" else None,
        "imposter_guess_text": room["imposter_guess_text"],
    }


class CreateReq(BaseModel):
    name: str
    with_bots: bool = False
    bots: int = Field(default=DEFAULT_BOTS, ge=2, le=MAX_PLAYERS - 1)


class JoinReq(BaseModel):
    code: str
    name: str


class NameReq(BaseModel):
    name: str


class TextReq(BaseModel):
    name: str
    text: str = Field(..., max_length=80)


def _room(code):
    room = ROOMS.get((code or "").strip().upper())
    if not room:
        raise HTTPException(status_code=404, detail="الغرفة غير موجودة، تأكد من الكود")
    return room


@router.get("/imposter/local-setup")
@router.get("/api/imposter/local-setup")
async def local_setup():
    """إعداد جولة شاشة وحدة: كلمة وسرية وقريبة وتصنيف من البنك الحالي."""
    word, near = _pick_word(set())
    return {"success": True, "data": {"word": word["word"], "alts": word["alts"],
                                      "near": near["word"], "cat": word["cat"],
                                      "min_players": MIN_PLAYERS, "max_players": MAX_PLAYERS,
                                      "default_count": DEFAULT_TOTAL_WITH_BOTS}}


@router.post("/imposter/create")
@router.post("/api/imposter/create")
async def create(req: CreateReq):
    name = req.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="اكتب اسمك أول")
    room = _new_room(name, req.with_bots, req.bots)
    return {"success": True, "data": state_for(room, name)}


@router.post("/imposter/join")
@router.post("/api/imposter/join")
async def join(req: JoinReq):
    room = _room(req.code)
    name = req.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="اكتب اسمك أول")
    if name not in room["players"]:
        if room["phase"] != "lobby":
            raise HTTPException(status_code=400, detail="الجولة بدأت، انتظر جولة الانتقام أو غرفة جديدة")
        if len(room["players"]) >= MAX_PLAYERS:
            raise HTTPException(status_code=400, detail="الغرفة مليانة (٨ لاعبين)")
        room["players"].append(name)
        room["scores"].setdefault(name, 0)
    return {"success": True, "data": state_for(room, name)}


@router.get("/imposter/{code}")
@router.get("/api/imposter/{code}")
async def get_state(code: str, name: str = ""):
    return {"success": True, "data": state_for(_room(code), name.strip())}


@router.post("/imposter/{code}/start")
@router.post("/api/imposter/{code}/start")
async def start(code: str, req: NameReq):
    room = _room(code)
    if req.name.strip() != room["host"]:
        raise HTTPException(status_code=400, detail="المضيف هو اللي يبدأ")
    if len(room["players"]) < MIN_PLAYERS:
        raise HTTPException(status_code=400, detail="تحتاجون ٣ لاعبين على الأقل")
    _start_round(room)
    return {"success": True, "data": state_for(room, req.name.strip())}


@router.post("/imposter/{code}/clue")
@router.post("/api/imposter/{code}/clue")
async def clue(code: str, req: TextReq):
    room = _room(code)
    name, text = req.name.strip(), req.text.strip()
    if room["phase"] != "clue" or name not in room["players"]:
        raise HTTPException(status_code=400, detail="مو وقت التلميحات")
    if name in room["clues"]:
        raise HTTPException(status_code=400, detail="تلميح واحد بس لكل لاعب")
    if not text:
        raise HTTPException(status_code=400, detail="اكتب تلميحك")
    word_tokens = set(_norm(room["word"]["word"]).split())
    if guess_matches(text, room["word"]) or (word_tokens and word_tokens <= set(_norm(text).split())):
        raise HTTPException(status_code=400, detail="لا تكتب الكلمة نفسها! لمّح حولها بس")
    room["clues"][name] = text[:80]
    _advance(room)
    return {"success": True, "data": state_for(room, name)}


@router.post("/imposter/{code}/vote")
@router.post("/api/imposter/{code}/vote")
async def vote(code: str, req: TextReq):
    room = _room(code)
    name, target = req.name.strip(), req.text.strip()
    if room["phase"] != "vote" or name not in room["players"]:
        raise HTTPException(status_code=400, detail="مو وقت التصويت")
    if target not in room["players"] or target == name:
        raise HTTPException(status_code=400, detail="صوّت على لاعب غيرك")
    room["votes"][name] = target
    _advance(room)
    return {"success": True, "data": state_for(room, name)}


@router.post("/imposter/{code}/guess")
@router.post("/api/imposter/{code}/guess")
async def guess(code: str, req: TextReq):
    room = _room(code)
    name = req.name.strip()
    if room["phase"] != "imposter_guess" or name != room["imposter"]:
        raise HTTPException(status_code=400, detail="التخمين للمحتال المكشوف بس")
    _imposter_guess(room, req.text.strip())
    return {"success": True, "data": state_for(room, name)}


@router.post("/imposter/{code}/revenge")
@router.post("/api/imposter/{code}/revenge")
async def revenge(code: str, req: NameReq):
    room = _room(code)
    if room["phase"] != "result":
        raise HTTPException(status_code=400, detail="خلّصوا الجولة أول")
    room["round"] += 1
    _start_round(room)
    return {"success": True, "data": state_for(room, req.name.strip())}
