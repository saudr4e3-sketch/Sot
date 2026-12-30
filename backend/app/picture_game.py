"""لعبة «تحدي الصور»: لاعبان، كل واحد يرى صورة خصمه ويخمن صورته هو.

الحكم قواعد داخل اللعبة (لا خدمة خارجية): يعرف اسم كل صورة وبدائلها
القريبة وصفاتها وتلميحها، يقبل التخمين القريب، ويراقب إجابات نعم/لا
على الأسئلة السريعة القابلة للفحص من الصفات فينبّه من أخطأ أن يراجع
إجابته دون كشف الصورة. حدوده: لا يفهم كل سؤال حر، فقط الأسئلة السريعة
المهيكلة والتخمينات.
"""
import random
import re
import time
import unicodedata
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(tags=["PictureChallenge"])

IMG = "https://commons.wikimedia.org/wiki/Special:FilePath/{}?width=800"

# الصفات القابلة للفحص: alive حي، edible يؤكل/يشرب، home في البيت، big كبير، nature من الطبيعة، vehicle وسيلة نقل
# (الاسم، بدائل قريبة، إيموجي، ملف صورة، صفات، تلميح)
_RAW = [
    ("قطة", ["قط", "بس", "بسه", "هرة"], "🐱", "Cat03.jpg", "alive home", "حيوان أليف يعيش بالبيت"),
    ("كلب", ["جرو"], "🐶", "Golden_retriever_eating_pigs_foot.jpg", "alive home", "أوفى صديق للإنسان"),
    ("فيل", [], "🐘", "African_Bush_Elephant.jpg", "alive big nature", "أكبر حيوان بري وخرطومه طويل"),
    ("أسد", ["اسد", "ليث"], "🦁", "Lion_waiting_in_Namibia.jpg", "alive big nature", "ملك الغابة"),
    ("نمر", [], "🐯", "Tiger.50.jpg", "alive big nature", "حيوان مخطط مفترس"),
    ("بقرة", ["بقره"], "🐄", "Cow_female_black_white.jpg", "alive big nature edible", "تعطينا الحليب"),
    ("دجاجة", ["دجاجه", "فرخة"], "🐔", "Chicken_7.jpg", "alive nature edible home", "تبيض كل يوم"),
    ("سمكة", ["سمكه", "سمك"], "🐟", "Fish_tank.jpg", "alive nature edible", "تعيش بالماء"),
    ("جمل", ["بعير", "ناقة", "ناقه"], "🐪", "Camel.jpg", "alive big nature", "سفينة الصحراء"),
    ("صقر", ["شاهين"], "🦅", "Falcon.jpg", "alive nature", "طائر صيد سريع"),
    ("تفاح", ["تفاحة", "تفاحه"], "🍎", "Red_Apple.jpg", "edible nature home", "فاكهة حمراء مشهورة"),
    ("موز", ["موزة"], "🍌", "Bananas.jpg", "edible nature home", "فاكهة صفراء طويلة"),
    ("عنب", [], "🍇", "Grapes.jpg", "edible nature home", "فاكهة عناقيد صغيرة"),
    ("بطيخ", ["حبحب", "جح"], "🍉", "Watermelon.jpg", "edible nature big home", "فاكهة الصيف الحمراء من داخل"),
    ("فراولة", ["فراوله"], "🍓", "Strawberry.jpg", "edible nature home", "فاكهة حمراء صغيرة"),
    ("ليمون", ["ليمونة"], "🍋", "Lemon.jpg", "edible nature home", "حامض وأصفر"),
    ("طماطم", ["بندورة", "طماط"], "🍅", "Tomato_je.jpg", "edible nature home", "حمراء وتدخل بالسلطة"),
    ("بطاطس", ["بطاطا"], "🥔", "Potato_and_cross_section.jpg", "edible nature home", "تصير بطاطس مقلية"),
    ("جزر", ["جزرة"], "🥕", "Carrot.jpg", "edible nature home", "برتقالي ويقوي النظر"),
    ("خبز", ["عيش", "صامولي"], "🍞", "Bread.jpg", "edible home", "يؤكل مع كل وجبة"),
    ("بيتزا", ["بيتزه"], "🍕", "Pizza-3007395.jpg", "edible home", "إيطالية وعليها جبن"),
    ("برجر", ["همبرجر", "برقر"], "🍔", "Hamburger_(black_bg).jpg", "edible home", "ساندويتش لحم دائري"),
    ("قهوة", ["قهوه", "كوفي"], "☕", "Cup_of_coffee.jpg", "edible home", "تصحصح الصباح"),
    ("شاي", ["شاهي"], "🍵", "Tea_cup.jpg", "edible home", "مشروب الضيافة الأول"),
    ("حليب", ["لبن"], "🥛", "Milk_glass.jpg", "edible home nature", "أبيض ويقوي العظام"),
    ("دراجة", ["دراجه", "سيكل", "بسكليت"], "🚲", "Bicycle.jpg", "vehicle", "تمشي بعجلتين وبدون بنزين"),
    ("طائرة", ["طياره", "طيارة"], "✈️", "Airplane.jpg", "vehicle big", "تطير بالسماء"),
    ("قطار", [], "🚆", "Train.jpg", "vehicle big", "يمشي على سكة"),
    ("قارب", ["سفينة", "سفينه", "مركب"], "⛵", "Boat.jpg", "vehicle nature", "يمشي بالماء"),
    ("بيت", ["منزل", "دار"], "🏠", "House.jpg", "home big", "تسكن فيه العائلة"),
    ("كرسي", [], "🪑", "Chair.jpg", "home", "تجلس عليه"),
    ("سرير", ["فراش"], "🛏️", "Bed.jpg", "home big", "تنام عليه"),
    ("مصباح", ["كشاف", "لمبة", "لمبه", "نور", "إضاءة"], "💡", "Lamp.jpg", "home", "ينور الغرفة"),
    ("هاتف", ["جوال", "تلفون", "موبايل"], "📱", "Telephone.jpg", "home", "تكلم به وتتصفح"),
    ("كمبيوتر", ["حاسب", "لابتوب"], "💻", "Computer.jpg", "home", "تشتغل وتلعب عليه"),
    ("تلفزيون", ["تلفاز", "شاشة"], "📺", "Television.jpg", "home big", "تشاهد عليه المباريات"),
    ("كتاب", [], "📖", "Book.jpg", "home", "تقرأ منه"),
    ("قلم", ["قلم رصاص"], "✏️", "Pencil.jpg", "home", "تكتب به"),
    ("مفتاح", [], "🔑", "Key.jpg", "home", "يفتح الباب"),
    ("ساعة حائط", ["ساعة", "ساعه"], "🕐", "Clock.jpg", "home", "تعرف منها الوقت"),
    ("مظلة", ["مظله", "شمسية"], "☂️", "Umbrella.jpg", "home", "تحميك من المطر"),
    ("نظارة شمسية", ["نظارة", "نظاره"], "🕶️", "Sunglasses.jpg", "home", "تلبسها على عيونك"),
    ("قبعة", ["قبعه", "كاب"], "🧢", "Hat.jpg", "home", "تلبسها على راسك"),
    ("حذاء", ["جزمة", "جزمه"], "👟", "Shoe.jpg", "home", "تلبسه برجلك"),
    ("كرة", ["كوره", "كرة قدم"], "⚽", "Ball.jpg", "home nature", "تلعب بها كورة"),
    ("قيثارة", ["جيتار", "قيتار"], "🎸", "Guitar.jpg", "home", "آلة موسيقية بأوتار"),
    ("بيانو", [], "🎹", "Piano.jpg", "home big", "آلة مفاتيح بيضاء وسوداء"),
    ("كمان", [], "🎻", "Violin.jpg", "home", "آلة وترية صغيرة"),
    ("شجرة", ["شجره"], "🌳", "Tree.jpg", "nature big", "خضراء ولها ظل"),
    ("وردة", ["ورده", "زهرة", "زهره"], "🌹", "Flower.jpg", "nature home", "جميلة وريحتها حلوة"),
    ("شمس", [], "☀️", "Sun.jpg", "nature big", "تنور النهار"),
    ("قمر", [], "🌙", "Moon.jpg", "nature big", "ينور الليل"),
    ("نجمة", ["نجمه", "نجم"], "⭐", "Star.jpg", "nature", "تلمع بالسماء"),
    ("جبل", [], "⛰️", "Mountain.jpg", "nature big", "عالي وحجري"),
    ("بحر", [], "🌊", "Sea.jpg", "nature big", "ماء واسع ومالح"),
    ("صحراء", ["بر", "رمل"], "🏜️", "Desert.jpg", "nature big", "رمال واسعة"),
    ("نخلة", ["نخله", "تمر"], "🌴", "Palm_tree.jpg", "nature big edible", "شجرة التمر"),
    ("إبريق شاي", ["إبريق", "ابريق", "براد"], "🫖", "Teapot.jpg", "home", "يصب منه الشاي"),
    ("ساعة يد", ["ساعة", "ساعه"], "⌚", "Watch.jpg", "home", "تلبسها بيدك"),
    ("حقيبة", ["حقيبه", "شنطة", "شنطه"], "👜", "Bag.jpg", "home", "تحط فيها أغراضك"),
    ("باب", [], "🚪", "Door.jpg", "home big", "تدخل وتطلع منه"),
    ("نافذة", ["نافذه", "شباك", "دريشة"], "🪟", "Window.jpg", "home big", "تشوف منها برا"),
    ("جسر", ["كوبري"], "🌉", "Bridge.jpg", "big", "يوصلك فوق الماء"),
    ("مسجد", ["جامع"], "🕌", "Mosque.jpg", "home big", "مكان الصلاة"),
]

BANK = [
    {
        "id": i, "name": name, "aliases": aliases, "emoji": emoji,
        "image": IMG.format(file), "attrs": set(attrs.split()), "hint": hint,
    }
    for i, (name, aliases, emoji, file, attrs, hint) in enumerate(_RAW)
]

QUICK_QUESTIONS = [
    {"key": "alive", "text": "هل اللي بصورتي حي؟"},
    {"key": "edible", "text": "هل يؤكل أو يُشرب؟"},
    {"key": "home", "text": "هل يوجد في البيت؟"},
    {"key": "big", "text": "هل هو كبير الحجم؟"},
    {"key": "nature", "text": "هل هو من الطبيعة؟"},
    {"key": "vehicle", "text": "هل هو وسيلة نقل؟"},
]
Q_TEXT = {q["key"]: q["text"] for q in QUICK_QUESTIONS}

ROOMS = {}
BOT = "البوت 🤖"
MAX_QUESTIONS_BEFORE_HINT = 10
EXTRA_QUESTIONS = 5


def _norm(text: str) -> str:
    text = unicodedata.normalize("NFKC", (text or "").strip().lower())
    text = re.sub(r"[ً-ٰٟ]", "", text)
    text = text.replace("إ", "ا").replace("أ", "ا").replace("آ", "ا")
    text = text.replace("ة", "ه").replace("ى", "ي").replace("ؤ", "و").replace("ئ", "ي")
    text = re.sub(r"^(ال|و)", "", text)
    return re.sub(r"\s+", " ", text).strip()


def guess_matches(guess: str, item) -> bool:
    g = _norm(guess)
    if not g:
        return False
    names = [_norm(item["name"])] + [_norm(a) for a in item["aliases"]]
    if g in names:
        return True
    # تخمين قريب: يحتوي الاسم أو يحتويه الاسم (بحد أدنى حرفين)
    return any(len(n) >= 2 and (n in g or g in n) for n in names)


class CreateReq(BaseModel):
    name: str
    vs_bot: bool = False


class JoinReq(BaseModel):
    code: str
    name: str
    spectator: bool = False


class AskReq(BaseModel):
    name: str
    key: str


class AnswerReq(BaseModel):
    name: str
    answer: bool


class ChatReq(BaseModel):
    name: str
    text: str = Field(..., max_length=300)


class GuessReq(BaseModel):
    name: str
    text: str = Field(..., max_length=80)


def _msg(room, kind, sender, text):
    room["messages"].append({"kind": kind, "from": sender, "text": text, "ts": time.time()})
    del room["messages"][:-200]


def _new_room(host: str, vs_bot: bool):
    code = "".join(random.choices("ABCDEFGHJKMNPQRSTUVWXYZ23456789", k=5))
    while code in ROOMS:
        code = "".join(random.choices("ABCDEFGHJKMNPQRSTUVWXYZ23456789", k=5))
    picks = random.sample(BANK, 2)
    room = {
        "code": code, "players": [host], "spectators": [], "vs_bot": vs_bot,
        "pictures": {host: picks[0]}, "turn": host, "pending": None,
        "questions_done": 0, "hint_shown": False, "finished": False,
        "winner": None, "messages": [], "bot_known": {}, "bot_asked": [],
        "created": time.time(),
    }
    if vs_bot:
        room["players"].append(BOT)
        room["pictures"][BOT] = picks[1]
    ROOMS[code] = room
    _msg(room, "referee", "الحكم ⚖️",
         "بدأت لعبة تحدي الصور! كل واحد يشوف صورة خصمه ولا يشوف صورته. "
         "اسألوا بالتناوب وخمنوا صورتكم، والقريب يكفي.")
    return room


def _room(code: str):
    room = ROOMS.get((code or "").strip().upper())
    if not room:
        raise HTTPException(status_code=404, detail="ما لقينا غرفة بهالكود")
    return room


def _public_item(item):
    return {"name": item["name"], "emoji": item["emoji"], "image": item["image"]}


def state_for(room, name: str):
    players = room["players"]
    is_player = name in players
    opponent = None
    if is_player and len(players) == 2:
        opponent = players[1] if players[0] == name else players[0]
    reveal = room["finished"]
    data = {
        "code": room["code"], "players": players, "spectators": room["spectators"],
        "vs_bot": room["vs_bot"], "turn": room["turn"], "pending": room["pending"],
        "questions_done": room["questions_done"],
        "questions_total": MAX_QUESTIONS_BEFORE_HINT + (EXTRA_QUESTIONS if room["hint_shown"] else 0),
        "hint_shown": room["hint_shown"], "finished": reveal, "winner": room["winner"],
        "messages": room["messages"][-80:], "quick_questions": QUICK_QUESTIONS,
        "waiting": len(players) < 2,
        "opponent": opponent,
        "opponent_picture": _public_item(room["pictures"][opponent]) if opponent and opponent in room["pictures"] else None,
        "my_hint": room["pictures"][name]["hint"] if (is_player and room["hint_shown"] and name in room["pictures"]) else None,
        "reveal": {p: _public_item(room["pictures"][p]) for p in players if p in room["pictures"]} if reveal else None,
        "spectator_view": None,
    }
    if not is_player:  # المشاهد يرى الصورتين
        data["spectator_view"] = {p: _public_item(room["pictures"][p]) for p in players if p in room["pictures"]}
    return data


def _finish(room, winner):
    room["finished"] = True
    room["winner"] = winner
    room["pending"] = None
    if winner:
        _msg(room, "referee", "الحكم ⚖️", f"🏆 فاز {winner}! انكشفت الصورتين.")
    else:
        _msg(room, "referee", "الحكم ⚖️", "خلصت الجولات ولا أحد خمن، تعادل! انكشفت الصورتين.")


def _maybe_hint_or_finish(room):
    if room["finished"]:
        return
    if room["questions_done"] >= MAX_QUESTIONS_BEFORE_HINT and not room["hint_shown"]:
        room["hint_shown"] = True
        _msg(room, "referee", "الحكم ⚖️",
             "خلصت 10 جولات! ظهر تلميح لكل لاعب عن صورته، وعندكم 5 جولات زيادة.")
    elif room["hint_shown"] and room["questions_done"] >= MAX_QUESTIONS_BEFORE_HINT + EXTRA_QUESTIONS:
        _finish(room, None)


def _other(room, name):
    ps = room["players"]
    return ps[1] if ps[0] == name else ps[0]


def _bot_candidates(room):
    known = room["bot_known"]
    return [it for it in BANK
            if not known.get(f"not_{it['id']}")
            and all((k in it["attrs"]) == v for k, v in known.items() if not k.startswith("not_"))]


def _bot_turn(room):
    """البوت يسأل أو يخمن بعد دور اللاعب، بتصفية المرشحين من إجاباته."""
    if room["finished"] or not room["vs_bot"] or room["turn"] != BOT or room["pending"]:
        return
    cands = _bot_candidates(room)
    # يخمن إذا ضاقت الخيارات أو قربت النهاية
    if cands and (len(cands) <= 2 or room["questions_done"] >= 12):
        pick = random.choice(cands)
        _msg(room, "guess", BOT, f"أخمن إن صورتي: {pick['name']}")
        if guess_matches(pick["name"], room["pictures"][BOT]):
            _finish(room, BOT)
        else:
            _msg(room, "referee", "الحكم ⚖️", f"لا يا {BOT}، مو {pick['name']}. كمّلوا.")
            room["bot_known"][f"not_{pick['id']}"] = True
            room["turn"] = _other(room, BOT)
        return
    remaining = [q for q in QUICK_QUESTIONS if q["key"] not in room["bot_asked"]]
    if not remaining:
        room["turn"] = _other(room, BOT)
        return
    q = random.choice(remaining)
    room["bot_asked"].append(q["key"])
    room["pending"] = {"asker": BOT, "target": _other(room, BOT), "key": q["key"], "text": q["text"]}
    _msg(room, "question", BOT, q["text"])


@router.post("/picture/create")
@router.post("/api/picture/create")
async def create(req: CreateReq):
    name = req.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="اكتب اسمك أول")
    room = _new_room(name, req.vs_bot)
    return {"success": True, "data": state_for(room, name)}


@router.post("/picture/join")
@router.post("/api/picture/join")
async def join(req: JoinReq):
    room = _room(req.code)
    name = req.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="اكتب اسمك أول")
    if req.spectator:
        if name not in room["spectators"] and name not in room["players"]:
            room["spectators"].append(name)
            _msg(room, "referee", "الحكم ⚖️", f"👀 {name} دخل يتفرج")
    elif name not in room["players"]:
        if len(room["players"]) >= 2:
            raise HTTPException(status_code=400, detail="الغرفة مليانة، ادخل كمشاهد")
        room["players"].append(name)
        used = {it["id"] for it in room["pictures"].values()}
        room["pictures"][name] = random.choice([it for it in BANK if it["id"] not in used])
        _msg(room, "referee", "الحكم ⚖️", f"دخل {name} اللعبة، يلا نبدأ!")
    return {"success": True, "data": state_for(room, name)}


@router.get("/picture/{code}/state")
@router.get("/api/picture/{code}/state")
async def get_state(code: str, name: str = ""):
    room = _room(code)
    _bot_turn(room)
    return {"success": True, "data": state_for(room, name.strip())}


@router.post("/picture/{code}/ask")
@router.post("/api/picture/{code}/ask")
async def ask(code: str, req: AskReq):
    room = _room(code)
    name = req.name.strip()
    if room["finished"]:
        raise HTTPException(status_code=400, detail="اللعبة خلصت")
    if name not in room["players"] or len(room["players"]) < 2:
        raise HTTPException(status_code=400, detail="ننتظر اللاعب الثاني")
    if room["pending"]:
        raise HTTPException(status_code=400, detail="في سؤال ينتظر جواب")
    if room["turn"] != name:
        raise HTTPException(status_code=400, detail="مو دورك، انتظر خصمك")
    if req.key not in Q_TEXT:
        raise HTTPException(status_code=400, detail="سؤال غير معروف")
    target = _other(room, name)
    _msg(room, "question", name, Q_TEXT[req.key])
    if target == BOT:  # البوت يجاوب بصدق من صفات صورته
        truth = req.key in room["pictures"][BOT]["attrs"]
        _msg(room, "answer", BOT, "إي ✅" if truth else "لا ❌")
        room["questions_done"] += 1
        room["turn"] = BOT
        _maybe_hint_or_finish(room)
        _bot_turn(room)
    else:
        room["pending"] = {"asker": name, "target": target, "key": req.key, "text": Q_TEXT[req.key]}
    return {"success": True, "data": state_for(room, name)}


@router.post("/picture/{code}/answer")
@router.post("/api/picture/{code}/answer")
async def answer(code: str, req: AnswerReq):
    room = _room(code)
    name = req.name.strip()
    pending = room["pending"]
    if not pending or pending["target"] != name:
        raise HTTPException(status_code=400, detail="ما في سؤال موجه لك")
    truth = pending["key"] in room["pictures"][name]["attrs"]
    _msg(room, "answer", name, "إي ✅" if req.answer else "لا ❌")
    if req.answer != truth:
        _msg(room, "referee", "الحكم ⚖️",
             f"⚠️ يا {name}، راجع إجابتك: جوابك ما يطابق الصورة اللي عند خصمك. "
             "الصح بينحسب، ولا نكشف الصورة.")
    if pending["asker"] == BOT:
        room["bot_known"][pending["key"]] = truth
    room["pending"] = None
    room["questions_done"] += 1
    room["turn"] = name  # المجيب يصير دوره يسأل أو يخمن
    _maybe_hint_or_finish(room)
    return {"success": True, "data": state_for(room, name)}


@router.post("/picture/{code}/guess")
@router.post("/api/picture/{code}/guess")
async def guess(code: str, req: GuessReq):
    room = _room(code)
    name = req.name.strip()
    text = req.text.strip()
    if room["finished"]:
        raise HTTPException(status_code=400, detail="اللعبة خلصت")
    if name not in room["players"] or len(room["players"]) < 2:
        raise HTTPException(status_code=400, detail="ننتظر اللاعب الثاني")
    if room["pending"]:
        raise HTTPException(status_code=400, detail="جاوب على السؤال أول")
    if room["turn"] != name:
        raise HTTPException(status_code=400, detail="مو دورك، انتظر خصمك")
    if not text:
        raise HTTPException(status_code=400, detail="اكتب تخمينك")
    _msg(room, "guess", name, f"أخمن إن صورتي: {text}")
    if guess_matches(text, room["pictures"][name]):
        _msg(room, "referee", "الحكم ⚖️", f"✅ صح يا {name}! قربت وجبتها.")
        _finish(room, name)
    else:
        _msg(room, "referee", "الحكم ⚖️", f"لا يا {name}، مو {text}. الدور لخصمك.")
        room["turn"] = _other(room, name)
        _bot_turn(room)
    return {"success": True, "data": state_for(room, name)}


@router.post("/picture/{code}/chat")
@router.post("/api/picture/{code}/chat")
async def chat(code: str, req: ChatReq):
    room = _room(code)
    name = req.name.strip()
    text = req.text.strip()
    if not name or not text:
        raise HTTPException(status_code=400, detail="رسالة ناقصة")
    _msg(room, "chat", name, text[:300])
    return {"success": True, "data": state_for(room, name)}
