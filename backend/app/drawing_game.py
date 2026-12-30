"""لعبة «حصة الفنية»: رسام يختار من 4 كلمات (أو 4 بديلة فرصة أخيرة) ويرسم،
وصديقه يكتب التقريبي. حكم قواعدي: تطبيع عربي ومرادفات وتقارب إملائي.
"""
import random
import re
import time
import unicodedata

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(tags=["HessaFannia"])
BOT = "البوت 🎨"
ROUNDS = 6
ROUND_SECONDS = 90

# (الكلمة، بدائل، تصنيف، صعوبة 1-3)
_RAW = [
    ("مدرسة", ["مدرسه", "مدرسة ابتدائية"], "أماكن", 1), ("مسجد", ["جامع"], "أماكن", 1),
    ("بيت", ["منزل", "دار"], "أماكن", 1), ("مستشفى", ["مستشفي"], "أماكن", 2),
    ("برج المملكة", ["برج المملكه"], "معالم", 2), ("الكعبة", ["الكعبه"], "معالم", 1),
    ("نافورة", ["نافوره"], "معالم", 2), ("جسر", ["كوبري"], "أماكن", 1),
    ("خيمة", ["خيمه", "بيت شعر"], "تراث", 1), ("دلة", ["دله", "دلة قهوة"], "تراث", 1),
    ("شماغ", ["غترة", "غتره"], "تراث", 1), ("فانوس", ["فانوس رمضان"], "تراث", 1),
    ("مبخرة", ["مبخره"], "تراث", 2), ("سفينة شراعية", ["دهو", "سفينة"], "تراث", 2),
    ("كبسة", ["كبسه"], "أكلات", 1), ("شاورما", ["شاورمه"], "أكلات", 1),
    ("سمبوسة", ["سمبوسه"], "أكلات", 1), ("كنافة", ["كنافه"], "أكلات", 2),
    ("لقيمات", [], "أكلات", 2), ("مطبق", [], "أكلات", 2), ("تمر", ["رطب"], "أكلات", 1),
    ("قهوة", ["قهوه"], "أكلات", 1), ("بطيخ", ["حبحب"], "أكلات", 1), ("تفاح", ["تفاحة"], "أكلات", 1),
    ("جمل", ["بعير", "ناقة"], "حيوانات", 1), ("حصان", ["خيل"], "حيوانات", 1),
    ("صقر", ["شاهين"], "حيوانات", 1), ("قطة", ["قط", "بس"], "حيوانات", 1),
    ("سمكة", ["سمكه", "سمك"], "حيوانات", 1), ("فراشة", ["فراشه"], "حيوانات", 1),
    ("سيارة", ["سياره", "موتر"], "نقل", 1), ("طائرة", ["طياره", "طيارة"], "نقل", 1),
    ("دراجة", ["دراجه", "سيكل"], "نقل", 1), ("قطار", [], "نقل", 1),
    ("طبيب", ["دكتور"], "مهن", 1), ("معلم", ["مدرس", "أستاذ"], "مهن", 1),
    ("مهندس", [], "مهن", 2), ("طباخ", ["شيف"], "مهن", 1), ("رجل إطفاء", ["إطفائي"], "مهن", 2),
    ("شجرة", ["شجره"], "طبيعة", 1), ("نخلة", ["نخله"], "طبيعة", 1),
    ("شمس", [], "طبيعة", 1), ("قمر", [], "طبيعة", 1), ("جبل", [], "طبيعة", 1),
    ("بحر", [], "طبيعة", 1), ("مطر", ["غيمة", "سحابة"], "طبيعة", 1),
    ("كرسي", [], "أشياء", 1), ("مصباح", ["كشاف", "لمبة"], "أشياء", 1),
    ("هاتف", ["جوال", "تلفون"], "أشياء", 1), ("كتاب", [], "أشياء", 1),
    ("مفتاح", [], "أشياء", 1), ("نظارة", ["نظاره"], "أشياء", 1),
    ("كرة قدم", ["كرة", "كوره"], "رياضة", 1), ("كأس", ["كاس", "بطولة"], "رياضة", 1),
    ("ملعب", ["استاد"], "رياضة", 2), ("حذاء رياضي", ["حذاء", "جزمة"], "رياضة", 1),
    ("روبوت", [], "تقنية", 2), ("صاروخ", [], "تقنية", 1), ("قمر صناعي", [], "تقنية", 3),
    ("غواصة", ["غواصه"], "تقنية", 3), ("مروحية", ["هليكوبتر"], "تقنية", 2),
    ("بركان", [], "طبيعة", 2), ("شلال", [], "طبيعة", 2), ("جزيرة", ["جزيره"], "طبيعة", 2),
]

_RAW2 = [
("سوق", [], "أماكن", 1), ("مطار", [], "أماكن", 2),
    ("حديقة", ["حديقه", "منتزه"], "أماكن", 1), ("مكتبة", ["مكتبه"], "أماكن", 2),
    ("مزرعة", ["مزرعه"], "أماكن", 2), ("قلعة", ["قلعه", "حصن"], "معالم", 2),
    ("منارة", ["مناره"], "معالم", 2), ("هرم", ["أهرامات"], "معالم", 1),
    ("برج إيفل", ["ايفل"], "معالم", 2), ("عقال", [], "تراث", 2),
    ("سجادة", ["سجاده", "زولية"], "تراث", 2), ("مجلس", ["ديوانية"], "تراث", 2),
    ("مندي", [], "أكلات", 2), ("بيتزا", ["بيتزه"], "أكلات", 1), ("برجر", ["برقر"], "أكلات", 1),
    ("آيسكريم", ["ايسكريم", "بوظة"], "أكلات", 1), ("كيكة", ["كيكه"], "أكلات", 1),
    ("موز", ["موزة"], "أكلات", 1), ("عنب", [], "أكلات", 1), ("ليمون", [], "أكلات", 1),
    ("أرنب", ["ارنب"], "حيوانات", 1), ("زرافة", ["زرافه"], "حيوانات", 1),
    ("بطريق", [], "حيوانات", 2), ("دولفين", [], "حيوانات", 2), ("بومة", ["بومه"], "حيوانات", 1),
    ("سلحفاة", ["سلحفاه"], "حيوانات", 1), ("نحلة", ["نحله"], "حيوانات", 1),
    ("حافلة", ["باص"], "نقل", 1), ("شاحنة", ["شاحنه"], "نقل", 2), ("قارب", ["مركب"], "نقل", 1),
    ("إسعاف", ["اسعاف"], "نقل", 2), ("شرطي", [], "مهن", 1), ("مزارع", ["فلاح"], "مهن", 2),
    ("نجار", [], "مهن", 2), ("رسام", ["فنان"], "مهن", 2), ("ثلج", ["رجل ثلج"], "طبيعة", 1),
    ("قوس قزح", [], "طبيعة", 2), ("وردة", ["ورده", "زهرة"], "طبيعة", 1),
    ("مقص", [], "أشياء", 1), ("مطرقة", ["مطرقه"], "أشياء", 1), ("شمعة", ["شمعه"], "أشياء", 1),
    ("بالون", [], "أشياء", 1), ("مرآة", ["مراية"], "أشياء", 2), ("وسادة", ["مخدة"], "أشياء", 1),
    ("تنس", ["مضرب تنس"], "رياضة", 2), ("ملاكمة", ["قفاز"], "رياضة", 2),
    ("سباحة", ["مسبح"], "رياضة", 2), ("كاميرا", ["تصوير"], "تقنية", 1),
    ("سماعات", ["سماعة"], "تقنية", 1), ("روبوت ذكي", ["روبوت"], "تقنية", 3),
]

def _build_words():
    """عزل المكرر/الناقص قبل اللعب؛ أول نسخة تبقى."""
    words, quarantine, seen = [], [], set()
    for w, a, c, d in (_RAW + _RAW2):
        key = (w or "").strip().replace("ة", "ه").replace("إ", "ا").replace("أ", "ا")
        if not (w and c and d in (1, 2, 3)):
            quarantine.append({"word": w, "reason": "بيانات ناقصة"}); continue
        if key in seen:
            quarantine.append({"word": w, "reason": "كلمة مكررة"}); continue
        seen.add(key)
        words.append({"id": len(words), "word": w, "alts": list(a or []), "cat": c, "diff": d})
    return words, quarantine


WORDS, WORDS_QUARANTINE = _build_words()
ROOMS = {}


def _norm(text: str) -> str:
    text = unicodedata.normalize("NFKC", text or "").strip().lower()
    text = re.sub(r"[ً-ٰٟ]", "", text)
    text = text.replace("إ", "ا").replace("أ", "ا").replace("آ", "ا").replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    text = re.sub(r"[^\w\s]", " ", text)
    return " ".join(w[2:] if w.startswith("ال") and len(w) > 3 else w for w in text.split())


def _edit(a, b, cap=2):
    if abs(len(a) - len(b)) > cap:
        return cap + 1
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def guess_matches(guess, item) -> bool:
    g = _norm(guess)
    if not g:
        return False
    for cand in [item["word"]] + item["alts"]:
        c = _norm(cand)
        if g == c or g.replace(" ", "") == c.replace(" ", ""):
            return True
        if len(c) >= 4 and _edit(g, c) <= 1:
            return True
    return False


class CreateReq(BaseModel):
    name: str
    vs_bot: bool = False


class JoinReq(BaseModel):
    code: str
    name: str


class NameReq(BaseModel):
    name: str


class ChooseReq(BaseModel):
    name: str
    word_id: int


class StrokeReq(BaseModel):
    name: str
    points: list = Field(default_factory=list, max_length=400)
    color: str = "#111827"
    width: int = 4
    erase: bool = False


class GuessReq(BaseModel):
    name: str
    text: str = Field(..., max_length=80)


def _msg(room, kind, sender, text):
    room["messages"].append({"kind": kind, "from": sender, "text": text, "ts": time.time()})
    del room["messages"][:-200]


_RECENT = {}


def _options(room):
    used = room["used"]
    recent = _RECENT.setdefault(room["drawer"], [])
    pool = [w for w in WORDS if w["id"] not in used and w["id"] not in recent]
    if len(pool) < 4:
        pool = [w for w in WORDS if w["id"] not in used] or WORDS
    picks = random.sample(pool, min(4, len(pool)))
    recent.extend(w["id"] for w in picks)
    del recent[:-40]
    room["options"] = picks
    return picks


def _start_round(room):
    room["phase"] = "choose"
    room["word"] = None
    room["strokes"] = []
    room["swap_used"] = False
    room["deadline"] = None
    room["bot_guess_at"] = None
    room["bot_wrong"] = 0
    room["paid_hints"] = 0
    _options(room)
    if room["drawer"] == BOT:
        _bot_choose(room)


def _new_room(host, vs_bot):
    code = "".join(random.choices("ABCDEFGHJKMNPQRSTUVWXYZ23456789", k=5))
    while code in ROOMS:
        code = "".join(random.choices("ABCDEFGHJKMNPQRSTUVWXYZ23456789", k=5))
    room = {"code": code, "players": [host] + ([BOT] if vs_bot else []), "vs_bot": vs_bot,
            "drawer": host, "round": 1, "scores": {host: 0, BOT: 0} if vs_bot else {host: 0},
            "used": set(), "messages": [], "finished": False, "winner": None, "created": time.time()}
    ROOMS[code] = room
    _start_round(room)
    _msg(room, "referee", "الحكم ⚖️", "بدأت حصة الفنية! الرسام يختار كلمة من أربع ويرسم، والثاني يكتب التقريبي.")
    return room


def _room(code):
    room = ROOMS.get((code or "").strip().upper())
    if not room:
        raise HTTPException(status_code=404, detail="ما لقينا غرفة بهالكود")
    _tick(room)
    return room


def _other(room, name):
    ps = room["players"]
    return ps[1] if ps[0] == name else ps[0]


def _bot_choose(room):
    pick = random.choice(room["options"])
    _choose(room, BOT, pick["id"])
    # رسم بوت بسيط: خطوط شكلية تتكشف تدريجيًا عبر الحالة
    room["bot_drawing"] = True


def _choose(room, name, word_id):
    item = next((w for w in room["options"] if w["id"] == word_id), None)
    if not item:
        raise HTTPException(status_code=400, detail="اختر من الخيارات الأربعة")
    room["word"] = item
    room["used"].add(item["id"])
    room["phase"] = "draw"
    room["deadline"] = time.time() + ROUND_SECONDS
    room["bot_guess_at"] = time.time() + 25 if room["vs_bot"] and name != BOT else None
    _msg(room, "referee", "الحكم ⚖️",
         f"🎨 {name} يرسم الآن! التصنيف: {item['cat']} · الحروف: {len(item['word'].replace(' ', ''))}")


def _end_round(room, guesser):
    word = room["word"]
    if guesser:
        left = max(0, int((room["deadline"] or time.time()) - time.time()))
        pts = 50 + word["diff"] * 20 + left
        room["scores"][guesser] = room["scores"].get(guesser, 0) + pts
        room["scores"][room["drawer"]] = room["scores"].get(room["drawer"], 0) + pts // 2
        _msg(room, "referee", "الحكم ⚖️", f"✅ جابها {guesser}! الكلمة: {word['word']} · +{pts} للمخمّن و+{pts // 2} للرسام")
    else:
        _msg(room, "referee", "الحكم ⚖️", f"⏰ خلص الوقت! الكلمة كانت: {word['word'] if word else '؟'}")
    if room["round"] >= ROUNDS:
        room["finished"] = True
        room["phase"] = "finished"
        best = max(room["scores"].values()) if room["scores"] else 0
        winners = [p for p, s in room["scores"].items() if s == best]
        room["winner"] = winners[0] if len(winners) == 1 else None
        _msg(room, "referee", "الحكم ⚖️", f"🏆 انتهت! الفائز: {room['winner'] or 'تعادل'}")
        return
    room["round"] += 1
    room["drawer"] = _other(room, room["drawer"])
    _start_round(room)


def _tick(room):
    if room.get("finished") or room.get("phase") != "draw":
        return
    now = time.time()
    # بوت مخمّن: يخمّن خطأ مرة ثم يجيبها إذا الرسم كافٍ أو قرب الوقت
    if room["vs_bot"] and room["drawer"] != BOT and room.get("bot_guess_at") and now >= room["bot_guess_at"]:
        strokes = len(room["strokes"])
        if room["bot_wrong"] == 0 and strokes < 6:
            wrong = random.choice([w for w in WORDS if w["cat"] == room["word"]["cat"] and w["id"] != room["word"]["id"]] or WORDS)
            _msg(room, "guess", BOT, wrong["word"])
            _msg(room, "referee", "الحكم ⚖️", f"لا يا {BOT}، مو {wrong['word']}. كمّل رسم!")
            room["bot_wrong"] += 1
            room["bot_guess_at"] = now + 20
        elif strokes >= 3:
            _msg(room, "guess", BOT, room["word"]["word"])
            _end_round(room, BOT)
            return
        else:
            room["bot_guess_at"] = now + 10
    if room.get("deadline") and now > room["deadline"]:
        _end_round(room, None)


def _revealed(room, word):
    """حروف تنكشف تدريجيًا مع الوقت، وتلميح مدفوع يكشف حرفًا زيادة."""
    if not word or room["phase"] != "draw":
        return None
    elapsed = ROUND_SECONDS - max(0, (room["deadline"] or time.time()) - time.time())
    n = int(elapsed // 30) + room.get("paid_hints", 0)
    chars = list(word["word"])
    shown = 0
    out = []
    for ch in chars:
        if ch == " ":
            out.append(" ")
        elif shown < n:
            out.append(ch); shown += 1
        else:
            out.append("_")
    return "".join(out)


def state_for(room, name):
    is_drawer = name == room["drawer"]
    word = room.get("word")
    bot_strokes = []
    if room.get("bot_drawing") and room["phase"] == "draw":
        # شكل بوت بسيط يظهر تدريجيًا حسب الوقت
        elapsed = ROUND_SECONDS - max(0, (room["deadline"] or time.time()) - time.time())
        n = min(6, 1 + int(elapsed // 8))
        shapes = [[(20, 80), (50, 20), (80, 80), (20, 80)], [(35, 80), (35, 55), (65, 55), (65, 80)],
                  [(50, 20), (50, 8)], [(15, 90), (85, 90)], [(30, 40), (42, 40)], [(58, 40), (70, 40)]]
        bot_strokes = [{"points": [{"x": x, "y": y} for x, y in s], "color": "#111827", "width": 4, "erase": False}
                       for s in shapes[:n]]
    return {
        "code": room["code"], "players": room["players"], "vs_bot": room["vs_bot"],
        "drawer": room["drawer"], "round": room["round"], "rounds_total": ROUNDS,
        "phase": room["phase"], "scores": room["scores"], "finished": room["finished"],
        "winner": room["winner"], "waiting": len(room["players"]) < 2,
        "options": ([{"id": w["id"], "word": w["word"], "cat": w["cat"], "diff": w["diff"]}
                     for w in room["options"]] if is_drawer and room["phase"] == "choose" else []),
        "swap_used": room["swap_used"],
        "my_word": word["word"] if (is_drawer and word) else None,
        "hint": ({"cat": word["cat"], "letters": len(word["word"].replace(" ", "")),
                   "revealed": _revealed(room, word)}
                 if word and room["phase"] == "draw" else None),
        "strokes": room["strokes"] + bot_strokes,
        "seconds_left": max(0, int((room["deadline"] or time.time()) - time.time())) if room["phase"] == "draw" else None,
        "messages": room["messages"][-80:],
        "bank_total": len(WORDS),
    }


@router.post("/fannia/create")
@router.post("/api/fannia/create")
async def create(req: CreateReq):
    name = req.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="اكتب اسمك أول")
    room = _new_room(name, req.vs_bot)
    return {"success": True, "data": state_for(room, name)}


@router.post("/fannia/join")
@router.post("/api/fannia/join")
async def join(req: JoinReq):
    room = _room(req.code)
    name = req.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="اكتب اسمك أول")
    if name not in room["players"]:
        if len(room["players"]) >= 2:
            raise HTTPException(status_code=400, detail="الغرفة مليانة")
        room["players"].append(name)
        room["scores"][name] = 0
        _msg(room, "referee", "الحكم ⚖️", f"دخل {name}، يلا نبدأ حصة الفنية!")
    return {"success": True, "data": state_for(room, name)}


@router.get("/fannia/{code}/state")
@router.get("/api/fannia/{code}/state")
async def get_state(code: str, name: str = ""):
    room = _room(code)
    return {"success": True, "data": state_for(room, name.strip())}


@router.post("/fannia/{code}/swap")
@router.post("/api/fannia/{code}/swap")
async def swap(code: str, req: NameReq):
    room = _room(code)
    if req.name.strip() != room["drawer"] or room["phase"] != "choose":
        raise HTTPException(status_code=400, detail="التبديل للرسام وقت الاختيار بس")
    if room["swap_used"]:
        raise HTTPException(status_code=400, detail="استخدمت فرصتك الأخيرة، اختر وارسم")
    room["swap_used"] = True
    _options(room)
    _msg(room, "referee", "الحكم ⚖️", "🔀 أربع بديلة! ذي فرصتك الأخيرة، بعدها تختار وترسم.")
    return {"success": True, "data": state_for(room, req.name.strip())}


@router.post("/fannia/{code}/choose")
@router.post("/api/fannia/{code}/choose")
async def choose(code: str, req: ChooseReq):
    room = _room(code)
    if req.name.strip() != room["drawer"] or room["phase"] != "choose":
        raise HTTPException(status_code=400, detail="الاختيار للرسام بس")
    if len(room["players"]) < 2:
        raise HTTPException(status_code=400, detail="ننتظر خويك يدخل الغرفة")
    _choose(room, req.name.strip(), req.word_id)
    return {"success": True, "data": state_for(room, req.name.strip())}


@router.post("/fannia/{code}/stroke")
@router.post("/api/fannia/{code}/stroke")
async def stroke(code: str, req: StrokeReq):
    room = _room(code)
    if req.name.strip() != room["drawer"] or room["phase"] != "draw":
        raise HTTPException(status_code=400, detail="الرسم للرسام بس")
    pts = [{"x": max(0, min(100, float(p.get("x", 0)))), "y": max(0, min(100, float(p.get("y", 0))))}
           for p in req.points if isinstance(p, dict)]
    if pts:
        room["strokes"].append({"points": pts, "color": req.color[:20], "width": max(1, min(30, req.width)),
                                 "erase": bool(req.erase)})
        del room["strokes"][:-600]
    return {"success": True, "data": state_for(room, req.name.strip())}


@router.post("/fannia/{code}/clear")
@router.post("/api/fannia/{code}/clear")
async def clear(code: str, req: NameReq):
    room = _room(code)
    if req.name.strip() != room["drawer"]:
        raise HTTPException(status_code=400, detail="المسح للرسام بس")
    room["strokes"] = []
    return {"success": True, "data": state_for(room, req.name.strip())}


@router.post("/fannia/{code}/undo")
@router.post("/api/fannia/{code}/undo")
async def undo(code: str, req: NameReq):
    room = _room(code)
    if req.name.strip() != room["drawer"]:
        raise HTTPException(status_code=400, detail="التراجع للرسام بس")
    if room["strokes"]:
        room["strokes"].pop()
    return {"success": True, "data": state_for(room, req.name.strip())}


@router.post("/fannia/{code}/guess")
@router.post("/api/fannia/{code}/guess")
async def guess(code: str, req: GuessReq):
    room = _room(code)
    name = req.name.strip()
    text = req.text.strip()
    if room["phase"] != "draw" or not room.get("word"):
        raise HTTPException(status_code=400, detail="ما بدأ الرسم بعد")
    if name == room["drawer"] or name not in room["players"]:
        raise HTTPException(status_code=400, detail="المخمّن هو اللي يكتب، مو الرسام")
    _msg(room, "guess", name, text)
    if guess_matches(text, room["word"]):
        _end_round(room, name)
    else:
        near = _edit(_norm(text), _norm(room["word"]["word"])) <= 2 or _norm(text)[:2] == _norm(room["word"]["word"])[:2]
        _msg(room, "referee", "الحكم ⚖️",
             f"🔥 قريب يا {name}! كمّل، أنت حولها." if near else f"لا يا {name}، مو {text}. ركّز بالرسمة!")
    return {"success": True, "data": state_for(room, name)}


@router.post("/fannia/{code}/hint")
@router.post("/api/fannia/{code}/hint")
async def paid_hint(code: str, req: NameReq):
    room = _room(code)
    name = req.name.strip()
    if room["phase"] != "draw" or name == room["drawer"] or name not in room["players"]:
        raise HTTPException(status_code=400, detail="التلميح للمخمّن وقت الرسم بس")
    cost = 15
    room["scores"][name] = room["scores"].get(name, 0) - cost
    room["paid_hints"] = room.get("paid_hints", 0) + 1
    _msg(room, "referee", "الحكم ⚖️", f"💡 {name} اشترى تلميح حرف بـ{cost} نقطة")
    return {"success": True, "data": state_for(room, name)}
