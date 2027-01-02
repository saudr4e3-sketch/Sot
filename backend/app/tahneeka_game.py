"""لعبة «تحنيكة»: فريقان يتناوبان على أكبر 6 إجابات، بكودنا وبياناتنا الأصلية.

اختيار 5 فئات، 5 جولات، نقاط معكوسة 100 للأشهر حتى 600 للأندر،
إجابة مميزة مضاعفة بموضع متغير، دور 30 ثانية وجولة بحد 10 دقائق،
مساعدتا تلميح وإجابتين مرة واحدة لكل فريق.
"""
import datetime
import hashlib
import random
import string
import time

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.basta_data import matches as _matches

router = APIRouter(tags=["Tahneeka"])
from app.room_store import load_rooms as _load_rooms, save_rooms as _save_rooms
ROOMS = _load_rooms("tahneeka")
TURN_SECONDS = 30
ROUND_CAP = 600
POINTS = [100, 200, 300, 400, 500, 600]  # معكوسة: الأشهر أرخص والأندر أغلى
BOT = "البوت ⭐"

# بنك أصلي: سؤال + أكبر 6 إجابات مرتبة من الأشهر للأندر
_BANK = {
    "عامة": [
        ("اذكر شيئًا تجده في كل بيت سعودي", ["القهوة", "التمر", "المجلس", "المبخرة", "السجاد", "الدلة"]),
        ("اذكر سببًا يجعل الناس يسهرون", ["الجوال", "المباراة", "السوالف", "العمل", "الأرق", "الضيوف"]),
        ("اذكر شيئًا ينساه الناس عند الخروج", ["المفاتيح", "الجوال", "المحفظة", "النظارة", "الشاحن", "الماء"]),
        ("اذكر هواية مشهورة عند الشباب", ["كرة القدم", "الألعاب الإلكترونية", "التصوير", "الطبخ", "السباحة", "ركوب الخيل"]),
        ("اذكر شيئًا يفعله الناس صباح الجمعة", ["الفطور الجماعي", "صلاة الجمعة", "زيارة الأهل", "النوم", "القهوة", "التمشية"]),
        ("اذكر تطبيقًا لا يستغني عنه السعودي", ["واتساب", "سناب شات", "إكس", "تيك توك", "أبشر", "تطبيق البنك"]),
    ],
    "رياضة": [
        ("اذكر رياضة يمارسها السعوديون", ["كرة القدم", "المشي", "الجري", "السباحة", "البادل", "ركوب الخيل"]),
        ("اذكر شيئًا يحتاجه لاعب كرة القدم", ["الكرة", "الحذاء", "القميص", "واقي الساق", "الماء", "الشراب الطويل"]),
        ("اذكر سببًا لخسارة فريق مباراة", ["ضعف الدفاع", "إضاعة الفرص", "الإصابات", "الحكم", "التعب", "سوء الحظ"]),
        ("اذكر شيئًا يفعله المشجع في الملعب", ["الهتاف", "رفع العلم", "التصوير", "التصفيق", "لبس قميص الفريق", "الطبول"]),
        ("اذكر لعبة جماعية بالكرة", ["كرة القدم", "كرة السلة", "كرة الطائرة", "كرة اليد", "الرجبي", "الهوكي"]),
        ("اذكر شيئًا يميز البطل الرياضي", ["الانضباط", "السرعة", "القوة", "التركيز", "الروح القتالية", "التواضع"]),
    ],
    "دين": [
        ("اذكر شيئًا يحرص عليه الناس في رمضان", ["الصيام", "التراويح", "قراءة القرآن", "الصدقة", "السحور", "قيام الليل"]),
        ("اذكر عملًا يقرب إلى الله", ["الصلاة", "الصدقة", "بر الوالدين", "الذكر", "الصيام", "صلة الرحم"]),
        ("اذكر سورة قصيرة يحفظها الأطفال", ["الفاتحة", "الإخلاص", "الفلق", "الناس", "الكوثر", "العصر"]),
        ("اذكر شيئًا يفعله المسلم يوم الجمعة", ["صلاة الجمعة", "قراءة الكهف", "الصلاة على النبي", "الاغتسال", "التطيب", "التبكير للمسجد"]),
        ("اذكر ركنًا من أركان الإسلام", ["الشهادتان", "الصلاة", "الزكاة", "الصوم", "الحج", "الشهادة"]),
        ("اذكر شيئًا يقال عند الإفطار", ["بسم الله", "الدعاء", "الحمد لله", "التمر", "الماء", "اللبن"]),
    ],
    "كرة سعودية": [
        ("اذكر ناديًا سعوديًا مشهورًا", ["الهلال", "النصر", "الاتحاد", "الأهلي", "الشباب", "الاتفاق"]),
        ("اذكر مدينة فيها نادٍ كبير", ["الرياض", "جدة", "الدمام", "مكة", "المدينة", "بريدة"]),
        ("اذكر شيئًا يميز الديربي السعودي", ["الحماس", "الجمهور", "المنافسة", "الإعلام", "الضغط", "الأهداف"]),
        ("اذكر مركزًا في تشكيلة كرة القدم", ["حارس مرمى", "مدافع", "ظهير", "وسط", "جناح", "مهاجم"]),
        ("اذكر بطولة يتنافس عليها الأندية السعودية", ["الدوري", "كأس الملك", "كأس السوبر", "دوري أبطال آسيا", "كأس ولي العهد", "دوري يلو"]),
        ("اذكر شيئًا يطلبه الجمهور من فريقه", ["الفوز", "البطولة", "القتال", "النجوم", "المدرب", "الوفاء"]),
    ],
    "جغرافيا": [
        ("اذكر مدينة سعودية ساحلية", ["جدة", "الدمام", "الخبر", "ينبع", "الوجه", "الجبيل"]),
        ("اذكر منطقة سعودية إدارية", ["الرياض", "مكة", "الشرقية", "عسير", "القصيم", "حائل"]),
        ("اذكر دولة خليجية", ["السعودية", "الكويت", "قطر", "الإمارات", "البحرين", "عمان"]),
        ("اذكر معلمًا طبيعيًا في السعودية", ["الربع الخالي", "جبال السروات", "وادي حنيفة", "حافة العالم", "واحة الأحساء", "جزر فرسان"]),
        ("اذكر عاصمة عربية", ["الرياض", "القاهرة", "بغداد", "دمشق", "عمان", "الكويت"]),
        ("اذكر بحرًا يطل على السعودية", ["البحر الأحمر", "الخليج العربي", "بحر العرب", "خليج العقبة", "المحيط الهندي", "البحر المتوسط"]),
    ],
    "طعام سعودي": [
        ("اذكر أكلة سعودية في العزائم", ["الكبسة", "المندي", "المظبي", "الجريش", "المرقوق", "الحنيذ"]),
        ("اذكر شيئًا يقدم مع القهوة العربية", ["التمر", "الكليجا", "المعمول", "المكسرات", "الحلا", "الفواكه"]),
        ("اذكر أكلة سعودية شعبية", ["الكبسة", "الجريش", "القرصان", "المطازيز", "الحنيني", "المرقوق"]),
        ("اذكر مشروبًا على سفرة الإفطار", ["اللبن", "الفيمتو", "السوبيا", "التمر الهندي", "الكركديه", "الماء"]),
        ("اذكر حلا سعوديًا مشهورًا", ["الكليجا", "المعمول", "اللقيمات", "الحنيني", "العريكة", "المهلبية"]),
        ("اذكر بهارًا في المطبخ السعودي", ["الهيل", "الكمون", "الكركم", "القرفة", "الزعفران", "الليمون الأسود"]),
    ],
    "تاريخ وتراث": [
        ("اذكر شيئًا من التراث السعودي", ["العرضة", "بيت الشعر", "الدلة", "الشماغ", "السيف", "المبخرة"]),
        ("اذكر مدينة تاريخية سعودية", ["الدرعية", "العلا", "حائل", "جدة التاريخية", "الأحساء", "تيماء"]),
        ("اذكر مهنة تراثية قديمة", ["الغوص", "الحدادة", "النجارة", "الخياطة", "الصقارة", "الزراعة"]),
        ("اذكر شيئًا يستخدم في الكشتة قديمًا", ["بيت الشعر", "الحطب", "الدلة", "الفانوس", "الفرشة", "القدر"]),
        ("اذكر مناسبة وطنية سعودية", ["اليوم الوطني", "يوم التأسيس", "يوم العلم", "موسم الرياض", "الجنادرية", "مهرجان الهجن"]),
        ("اذكر حرفة يدوية تراثية", ["السدو", "الفخار", "الخوص", "الجلديات", "النسيج", "المشالح"]),
    ],
    "تقنية وجوال": [
        ("اذكر شيئًا يزعجك في الجوال", ["نفاد البطارية", "الإعلانات", "بطء الإنترنت", "الإشعارات", "امتلاء الذاكرة", "حرارة الجهاز"]),
        ("اذكر سببًا لشراء جوال جديد", ["كسر الشاشة", "ضعف البطارية", "كاميرا أفضل", "بطء الجهاز", "الضياع", "عرض تخفيض"]),
        ("اذكر شيئًا تحمله مع جوالك", ["الشاحن", "السماعات", "الكفر", "الحماية", "الباور بانك", "السماعة"]),
        ("اذكر استخدامًا للذكاء الاصطناعي", ["الترجمة", "الصور", "الكتابة", "البرمجة", "التلخيص", "الدردشة"]),
        ("اذكر شيئًا يفعله الناس قبل النوم بالجوال", ["التصفح", "المحادثات", "المقاطع", "المنبه", "الألعاب", "الأخبار"]),
        ("اذكر ملحقًا للجوال", ["السماعات", "الشاحن", "الكفر", "حامل الجوال", "الباور بانك", "عدسة الكاميرا"]),
    ],
}
CATEGORIES = list(_BANK)


def _code():
    while True:
        c = "".join(random.choices(string.ascii_uppercase + string.digits, k=5))
        if c not in ROOMS:
            return c


def _room(code):
    room = ROOMS.get((code or "").upper())
    if not room:
        raise HTTPException(404, "غرفة تحنيكة غير موجودة")
    return room


def _err(msg):
    raise HTTPException(400, msg)


class CreateIn(BaseModel):
    name: str = Field(max_length=40)
    team_name: str = Field(default="فريق ١", max_length=24)
    icon: str = Field(default="🦅", max_length=8)
    color: str = Field(default="#0E7C7B", max_length=9)
    vs_bot: bool = False


class JoinIn(BaseModel):
    code: str = Field(max_length=8)
    name: str = Field(max_length=40)
    team: int = 0


class TeamIn(BaseModel):
    name: str = Field(max_length=40)
    team: int
    team_name: str = Field(max_length=24)
    icon: str = Field(default="🦅", max_length=8)
    color: str = Field(default="#0E7C7B", max_length=9)


class StartIn(BaseModel):
    name: str = Field(max_length=40)
    categories: list = Field(default_factory=list)


class GuessIn(BaseModel):
    name: str = Field(max_length=40)
    text: str = Field(max_length=80)


class NameIn(BaseModel):
    name: str = Field(max_length=40)


def _new_round(room):
    cat = room["categories"][room["round"]]
    pool = [q for q in _BANK[cat] if q[0] not in room["used"]] or _BANK[cat]
    question, answers = random.choice(pool)
    room["used"].append(question)
    room["g"] = {"cat": cat, "question": question, "answers": answers,
                 "revealed": [False] * 6, "featured": random.randrange(6),
                 "turn": room["round"] % 2, "deadline": time.time() + TURN_SECONDS,
                 "round_started": time.time(), "round_scores": [0, 0],
                 "double_guess": False, "attempts_left": 1, "last": "", "guesses": [],
                 "bot_due": (time.time() + 2) if room.get("vs_bot") and room["round"] % 2 == 1 else None}
    room["phase"] = "playing"


def _finish_round(room):
    g = room["g"]
    room["history"].append({"round": room["round"] + 1, "cat": g["cat"],
                            "question": g["question"], "scores": list(g["round_scores"])})
    room["phase"] = "reveal"


def _bot_team(room):
    return 1 if room.get("vs_bot") else None


def _apply_guess(room, team, name, text):
    """تطبيق تخمين واحد. يرجع idx الصح أو None. إجابتان = محاولتان بنفس الدور."""
    g = room["g"]
    idx = next((i for i, a in enumerate(g["answers"])
                if not g["revealed"][i] and _matches(text, a, [])), None)
    if idx is not None:
        pts = POINTS[idx] * (2 if idx == g["featured"] else 1)
        g["revealed"][idx] = True
        g["round_scores"][team] += pts
        room["scores"][team] += pts
        g["guesses"].append({"name": name, "team": team, "text": text, "ok": True, "points": pts})
        base = POINTS[idx]
        if idx == g["featured"]:
            g["last"] = f"✅ {g['answers'][idx]} +{pts} (الأساس {base} ×٢ ⭐ إجابة مميزة مضاعفة = {pts})"
        else:
            g["last"] = f"✅ {g['answers'][idx]} +{pts} (الأساس {base}: الأشهر أرخص والأندر أغلى)"
    else:
        g["guesses"].append({"name": name, "team": team, "text": text, "ok": False, "points": 0})
        g["last"] = "❌ مو من أكبر 6"
    g["attempts_left"] = g.get("attempts_left", 1) - 1
    if all(g["revealed"]):
        g["double_guess"] = False
        _finish_round(room)
    elif g["attempts_left"] > 0:
        # لسه عند الفريق محاولة ثانية: الدور والحقل يبقون له، ما ينعطل
        g["double_guess"] = False
        g["deadline"] = time.time() + TURN_SECONDS
        g["last"] += " · عندكم محاولة ثانية ✌️"
        g["bot_due"] = time.time() + 2 if _bot_team(room) == team else None
    else:
        g["attempts_left"] = 1
        g["double_guess"] = False
        g["turn"] = 1 - team
        g["deadline"] = time.time() + TURN_SECONDS
        g["bot_due"] = time.time() + 2 if _bot_team(room) == g["turn"] else None
    return idx


def _bot_guess(room):
    g = room["g"]
    hidden = [i for i, r in enumerate(g["revealed"]) if not r]
    if hidden and random.random() < 0.85:
        # يميل للإجابات الأشهر (أرخص) مثل لاعب طبيعي
        idx = random.choices(hidden, weights=[len(hidden) - k for k in range(len(hidden))])[0]
        text = g["answers"][idx]
    else:
        text = "محاولة من البوت"
    _apply_guess(room, 1, BOT, text)


def _advance(room):
    if room["phase"] != "playing":
        return
    g = room["g"]
    if all(g["revealed"]) or time.time() - g["round_started"] >= ROUND_CAP:
        _finish_round(room)
    elif _bot_team(room) == g["turn"] and g.get("bot_due") and time.time() >= g["bot_due"]:
        _bot_guess(room)
        _save()
    elif time.time() >= g["deadline"]:
        g["turn"] = 1 - g["turn"]
        g["double_guess"] = False
        g["attempts_left"] = 1
        g["deadline"] = time.time() + TURN_SECONDS
        g["bot_due"] = time.time() + 2 if _bot_team(room) == g["turn"] else None
        g["last"] = "انتهى وقت الدور، انتقل للفريق الثاني ⏱️"


def state(room, name=""):
    _advance(room)
    g = room.get("g")
    data = {"code": room["code"], "host": room["host"], "players": room["players"],
            "teams": room["teams"], "scores": room["scores"], "phase": room["phase"],
            "round": room["round"] + 1, "rounds_total": 5,
            "categories": room["categories"], "all_categories": CATEGORIES,
            "history": room["history"], "winner": room.get("winner"),
            "lifelines": room["lifelines"], "vs_bot": bool(room.get("vs_bot")),
            "team_counts": [sum(1 for p in room["players"] if p["team"] == t) for t in (0, 1)],
            "can_start": all(any(p["team"] == t for p in room["players"]) for t in (0, 1))}
    if g and room["phase"] in ("playing", "reveal"):
        reveal_all = room["phase"] == "reveal"
        data["g"] = {"cat": g["cat"], "question": g["question"], "turn": g["turn"],
                     "seconds_left": max(0, round(g["deadline"] - time.time())) if room["phase"] == "playing" else 0,
                     "round_seconds_left": max(0, round(ROUND_CAP - (time.time() - g["round_started"]))),
                     "round_scores": g["round_scores"], "last": g["last"],
                     "double_guess": g["double_guess"], "attempts_left": g.get("attempts_left", 1),
                     "input_enabled": room["phase"] == "playing",
                     "answers": [{"text": a if (g["revealed"][i] or reveal_all) else None,
                                  "points": POINTS[i], "revealed": g["revealed"][i],
                                  "featured": i == g["featured"] and (g["revealed"][i] or reveal_all)}
                                 for i, a in enumerate(g["answers"])],
                     "guesses": g["guesses"][-8:]}
    return data


def _save():
    _save_rooms("tahneeka", ROOMS)


@router.get("/tahneeka/bank")
@router.get("/api/tahneeka/bank")
async def tahneeka_bank():
    return {"success": True, "data": {"categories": CATEGORIES,
            "questions": {c: len(v) for c, v in _BANK.items()},
            "total": sum(len(v) for v in _BANK.values())}}


@router.post("/tahneeka/create")
@router.post("/api/tahneeka/create")
async def tahneeka_create(body: CreateIn):
    name = body.name.strip()
    if not name:
        _err("اكتب اسمك أول")
    code = _code()
    room = {"code": code, "host": name,
            "players": [{"name": name, "team": 0}] + ([{"name": BOT, "team": 1}] if body.vs_bot else []),
            "vs_bot": bool(body.vs_bot),
            "teams": [{"name": body.team_name.strip() or "فريق ١", "icon": body.icon, "color": body.color},
                      {"name": "فريق ٢", "icon": "🐪", "color": "#C05621"}],
            "scores": [0, 0], "phase": "lobby", "round": 0, "categories": [],
            "used": [], "history": [], "winner": None, "g": None,
            "lifelines": [{"hint": True, "double": True}, {"hint": True, "double": True}]}
    ROOMS[code] = room
    _save()
    return {"success": True, "data": state(room, name)}


@router.post("/tahneeka/join")
@router.post("/api/tahneeka/join")
async def tahneeka_join(body: JoinIn):
    room = _room(body.code)
    name = body.name.strip()
    if not name:
        _err("اكتب اسمك أول")
    if not any(p["name"] == name for p in room["players"]):
        if room["phase"] != "lobby":
            _err("بدأت اللعبة، انتظر غرفة جديدة")
        room["players"].append({"name": name, "team": 1 if body.team else 0})
        _save()
    return {"success": True, "data": state(room, name)}


@router.post("/tahneeka/{code}/team")
@router.post("/api/tahneeka/{code}/team")
async def tahneeka_team(code: str, body: TeamIn):
    room = _room(code)
    if room["phase"] != "lobby":
        _err("تعديل الفريق قبل البدء بس")
    team = 1 if body.team else 0
    room["teams"][team] = {"name": body.team_name.strip()[:24] or f"فريق {team + 1}",
                           "icon": body.icon[:8], "color": body.color[:9]}
    _save()
    return {"success": True, "data": state(room, body.name.strip())}


@router.post("/tahneeka/{code}/start")
@router.post("/api/tahneeka/{code}/start")
async def tahneeka_start(code: str, body: StartIn):
    room = _room(code)
    if body.name.strip() != room["host"]:
        raise HTTPException(403, "المضيف بس يبدأ")
    if room["phase"] not in ("lobby", "finished"):
        _err("اللعبة شغالة أصلًا")
    for t in (0, 1):
        if not any(p["team"] == t for p in room["players"]):
            _err(f"ما يبدأ بفريق واحد: {room['teams'][t]['name']} فاضي، يحتاج لاعب أو فعّل البوت")
    cats = [c for c in body.categories if c in _BANK]
    cats = list(dict.fromkeys(cats))
    if len(cats) != 5:
        _err("اختر 5 فئات بالضبط")
    room["categories"] = cats
    room["scores"] = [0, 0]
    room["history"] = []
    room["used"] = []
    room["round"] = 0
    room["winner"] = None
    room["lifelines"] = [{"hint": True, "double": True}, {"hint": True, "double": True}]
    _new_round(room)
    _save()
    return {"success": True, "data": state(room, body.name.strip())}


@router.get("/tahneeka/{code}/state")
@router.get("/api/tahneeka/{code}/state")
async def tahneeka_state(code: str, name: str = ""):
    return {"success": True, "data": state(_room(code), name.strip())}


def _my_team(room, name):
    player = next((p for p in room["players"] if p["name"] == name), None)
    if not player:
        raise HTTPException(403, "أنت مو لاعب بهالغرفة")
    return player["team"]



def _daily():
    """تحدي اليوم ثابت بتاريخ السعودية: نفس السؤال للكل طول اليوم."""
    day = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=3)).date().isoformat()
    seed = int(hashlib.sha256(day.encode()).hexdigest()[:8], 16)
    rng = random.Random(seed)
    cat = rng.choice(CATEGORIES)
    question, answers = rng.choice(_BANK[cat])
    return day, cat, question, answers


@router.get("/tahneeka/daily")
@router.get("/api/tahneeka/daily")
async def tahneeka_daily():
    day, cat, question, answers = _daily()
    return {"success": True, "data": {"date": day, "cat": cat, "question": question,
            "answers_count": len(answers), "points": POINTS}}


@router.post("/tahneeka/daily/guess")
@router.post("/api/tahneeka/daily/guess")
async def tahneeka_daily_guess(body: GuessIn):
    day, cat, question, answers = _daily()
    text = body.text.strip()
    if not text:
        _err("اكتب إجابة لتحدي اليوم أول")
    idx = next((i for i, a in enumerate(answers) if _matches(text, a, [])), None)
    if idx is None:
        return {"success": True, "data": {"date": day, "correct": False, "points": 0,
                "message": f"«{text}» مو من أكبر 6 لهالسؤال، جرّب إجابة أشهر"}}
    return {"success": True, "data": {"date": day, "correct": True, "points": POINTS[idx],
            "answer": answers[idx], "message": f"✅ {answers[idx]} +{POINTS[idx]}"}}


@router.post("/tahneeka/{code}/guess")
@router.post("/api/tahneeka/{code}/guess")
async def tahneeka_guess(code: str, body: GuessIn):
    room = _room(code)
    name = body.name.strip()
    team = _my_team(room, name)
    _advance(room)
    if room["phase"] != "playing":
        _err("الجولة منتهية")
    g = room["g"]
    if team != g["turn"]:
        _err("مو دور فريقك")
    text = body.text.strip()
    if not text:
        _err("اكتب إجابة أول، الدور ما يضيع على فراغ")
    idx = _apply_guess(room, team, name, text)
    _save()
    return {"success": True, "data": {**state(room, name), "correct": idx is not None}}


@router.post("/tahneeka/{code}/lifeline")
@router.post("/api/tahneeka/{code}/lifeline")
async def tahneeka_lifeline(code: str, body: GuessIn):
    """مساعدة: text = hint أو double، مرة واحدة لكل فريق في اللعبة."""
    room = _room(code)
    name = body.name.strip()
    team = _my_team(room, name)
    _advance(room)
    if room["phase"] != "playing":
        _err("المساعدة وقت اللعب بس")
    g = room["g"]
    if team != g["turn"]:
        _err("مو دور فريقك")
    kind = body.text.strip()
    if kind not in ("hint", "double"):
        _err("مساعدة غير معروفة: hint أو double")
    if not room["lifelines"][team].get(kind):
        _err("المساعدة مستخدمة خلاص")
    room["lifelines"][team][kind] = False
    if kind == "hint":
        hidden = [i for i, r in enumerate(g["revealed"]) if not r]
        idx = min(hidden, key=lambda i: POINTS[i])
        g["last"] = f"💡 تلميح: إجابة تبدأ بحرف «{g['answers'][idx][0]}» وقيمتها {POINTS[idx]}"
    else:
        g["double_guess"] = True
        g["attempts_left"] = 2
        g["deadline"] = time.time() + TURN_SECONDS
        g["last"] = "✌️ إجابتين: محاولتان متتاليتان لفريقك، اكتب الأولى"
    _save()
    return {"success": True, "data": state(room, name)}


@router.post("/tahneeka/{code}/next")
@router.post("/api/tahneeka/{code}/next")
async def tahneeka_next(code: str, body: NameIn):
    room = _room(code)
    if body.name.strip() != room["host"]:
        raise HTTPException(403, "المضيف بس ينقل للجولة التالية")
    if room["phase"] != "reveal":
        _err("خلّصوا الجولة أول")
    room["round"] += 1
    if room["round"] >= 5:
        room["phase"] = "finished"
        a, b = room["scores"]
        room["winner"] = None if a == b else room["teams"][0 if a > b else 1]["name"]
    else:
        _new_round(room)
    _save()
    return {"success": True, "data": state(room, body.name.strip())}
