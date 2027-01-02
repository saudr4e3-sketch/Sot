"""«بسطة»: حروف وشنكرة وفيود — غرف ذاكرة، ضيف وبوت وجهاز واحد،
عرض جمعة بلا أسرار ولاعب جوال ومقدّم سري، كود وباركود، تراجع وإعادة اتصال.
"""
import copy
import random
import re
import string
import time

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.basta_data import (FEUD, HUROOF, SHANKARA, bank_stats,
                            canonical_category, matches, norm, record)

router = APIRouter(tags=["Basta"])
from app.room_store import load_rooms as _load_rooms
ROOMS = _load_rooms("basta")
GAMES = ("huroof", "shankara", "feud")
BOT_NAMES = ["بوت بسطة 🤖", "بوت فطين 🤖", "بوت نبيه 🤖", "بوت شكاك 🤖", "بوت هادي 🤖"]
LETTERS_EASY = list("ابتجحدرسشصطعفقكلمنهوي")
LETTERS_ALL = list("ابتثجحخدذرزسشصضطظعغفقكلمنهوي")
LETTERS_CLASSIC = LETTERS_ALL


def _code():
    while True:
        c = "".join(random.choices(string.ascii_uppercase + string.digits, k=5))
        if c not in ROOMS:
            return c


def _err(msg):
    raise HTTPException(status_code=400, detail=msg)


def _room(code):
    room = ROOMS.get((code or "").strip().upper())
    if not room:
        raise HTTPException(status_code=404, detail="غرفة بسطة غير موجودة، تأكد من الكود")
    return room


def _player(room, name):
    return next((p for p in room["players"] if p["name"] == name), None)


def _snapshot(room):
    room["undo"] = copy.deepcopy({k: v for k, v in room.items() if k != "undo"})


# ================================================================ فرق وفئات
TEAM_DEFAULT_NAMES = ["فريق ١", "فريق ٢"]
TEAM_DEFAULT_COLORS = ["#16A34A", "#F97316"]


def _clean_team_names(names):
    out = []
    for t in (0, 1):
        raw = names[t] if isinstance(names, (list, tuple)) and t < len(names) else ""
        out.append(str(raw or "").strip()[:24] or TEAM_DEFAULT_NAMES[t])
    return out


def _clean_team_colors(colors):
    out = []
    for t in (0, 1):
        raw = colors[t] if isinstance(colors, (list, tuple)) and t < len(colors) else ""
        raw = str(raw or "").strip()
        out.append(raw if re.fullmatch(r"#[0-9a-fA-F]{6}", raw) else TEAM_DEFAULT_COLORS[t])
    if out[0].lower() == out[1].lower():  # لون واحد للفريقين يضيّع التمييز
        out[1] = next(c for c in TEAM_DEFAULT_COLORS if c.lower() != out[0].lower())
    return out


def _team_names(room):
    return _clean_team_names(room["settings"].get("team_names"))


def _team_name(room, team):
    return _team_names(room)[team] if team in (0, 1) else f"فريق {team}"


def _cats(room):
    """فئات مختارة موحّدة الاسم (أكلات قديمة ← طعام) بلا تكرار."""
    seen, out = set(), []
    for c in room["settings"].get("categories") or []:
        c = canonical_category(str(c))
        if c and c not in seen:
            seen.add(c)
            out.append(c)
    return out


# ================================================================ حروف
def _huroof_new(room):
    size = room["settings"].get("size", 5)
    pool = LETTERS_CLASSIC if room["settings"].get("classic", True) else (LETTERS_EASY if room["settings"].get("difficulty", 1) <= 1 else LETTERS_ALL)
    cats = _cats(room)
    if cats:  # تغطية حرف×فئة: لا حرف على اللوح بلا سؤال من الفئات المختارة
        covered = [c for c in pool if any(q["letter"] == c and q["cat"] in cats for q in HUROOF)]
        if len(covered) >= min(size * size, 16): pool = covered
    # تكرار حروف أقل: عينة بلا إعادة أولًا ثم إكمال عند الحاجة
    letters = random.sample(pool, min(len(pool), size * size))
    while len(letters) < size * size:
        letters.append(random.choice([c for c in pool if letters.count(c) < 2] or pool))
    random.shuffle(letters)
    jokers = sorted(random.sample(range(size * size),
                                  min(int(room["settings"].get("jokers", 0)), size * size)))
    room["g"] = {"size": size, "letters": letters, "owners": [None] * (size * size),
                 "turn": 0, "phase": "pick", "cell": None, "question": None,
                 "answering": None, "chances": 0, "deadline": None, "buzz": None,
                 "powers": {0: {"erase": True, "shuffle": True}, 1: {"erase": True, "shuffle": True}},
                 "wins": room["g"].get("wins", {0: 0, 1: 0}) if room.get("g") else {0: 0, 1: 0},
                 "jokers": jokers, "numbers": list(range(1, size * size + 1)) if room["settings"].get("numbers_mode") and not room["settings"].get("classic", True) else [],
                 "stats": {0: {"correct": 0, "wrong": 0, "buzz": 0, "fastest_ms": None}, 1: {"correct": 0, "wrong": 0, "buzz": 0, "fastest_ms": None}},
                 "last": "", "bot_at": None, "winning_path": [], "question_started": None}
    room["phase"] = "playing"


def _neighbors(idx, size):
    r, c = divmod(idx, size)
    cand = [(r, c - 1), (r, c + 1), (r - 1, c), (r + 1, c),
            (r - 1, c + (1 if r % 2 else -1)), (r + 1, c + (1 if r % 2 else -1))]
    return [rr * size + cc for rr, cc in cand if 0 <= rr < size and 0 <= cc < size]


def _huroof_win(g, team):
    size = g["size"]
    starts = [i for i in range(size * size) if g["owners"][i] == team and
              (i < size if team == 0 else i % size == 0)]
    parent = {i: None for i in starts}
    stack = list(starts)
    while stack:
        i = stack.pop()
        if (team == 0 and i >= size * (size - 1)) or (team == 1 and i % size == size - 1):
            path=[]
            while i is not None:
                path.append(i); i=parent[i]
            g["winning_path"]=path[::-1]
            return True
        for j in _neighbors(i, size):
            if g["owners"][j] == team and j not in parent:
                parent[j]=i; stack.append(j)
    return False


def _huroof_question(room, letter):
    used = room["used"]
    cats = _cats(room)
    pool = [q for q in HUROOF if q["letter"] == letter and q["id"] not in used
            and (not cats or q["cat"] in cats)]
    if not pool:
        pool = [q for q in HUROOF if q["letter"] == letter and (not cats or q["cat"] in cats)]
    if not pool and cats:
        pool = [q for q in HUROOF if q["letter"] == letter]
    if not pool:  # حرف نادر بلا سؤال: بدّل الحرف نفسه
        return None
    q = random.choice(pool)
    used.add(q["id"])
    record(q["id"])
    return q


def _huroof_pick(room, team, cell):
    g = room["g"]
    if g["phase"] != "pick" or g["turn"] != team:
        _err("مو دور فريقك في اختيار الخلية")
    if not (0 <= cell < len(g["letters"])) or g["owners"][cell] is not None:
        _err("اختر خلية فارغة")
    if cell in g.get("jokers", []):
        # خلية جوكر: سؤال من أي حرف وفئة مختارة
        cats = _cats(room)
        pool = [x for x in HUROOF if x["id"] not in room["used"] and (not cats or x["cat"] in cats)] or HUROOF
        q = random.choice(pool)
        room["used"].add(q["id"])
        record(q["id"])
        g["letters"][cell] = "★"
    else:
        q = _huroof_question(room, g["letters"][cell])
        if q is None:
            g["letters"][cell] = random.choice(LETTERS_EASY)
            q = _huroof_question(room, g["letters"][cell])
    g.update(cell=cell, question=q, answering=team, chances=0, phase="answer", hint_level=0,
             deadline=time.time() + 20, last="", buzz=None, question_started=time.time())
    _maybe_bot(room)


def _huroof_award(room, team):
    """منح الخلية الحالية لفريق (جواب صحيح أو منح المقدّم بعد الكشف)."""
    g = room["g"]
    q = g["question"]
    g["owners"][g["cell"]] = team
    g.setdefault("stats", {0: {"correct": 0, "wrong": 0, "buzz": 0, "fastest_ms": None}, 1: {"correct": 0, "wrong": 0, "buzz": 0, "fastest_ms": None}})[team]["correct"] += 1
    g["last"] = f"صح! الخلية لـ{_team_name(room, team)} 🎉 الجواب: {q['answer']}"
    if _huroof_win(g, team):
        g["wins"][team] += 1
        room["phase"] = "result"
        room["result"] = f"{_team_name(room, team)} وصل حافتيه وكسب حروف مع سعود 🏆"
        g["phase"] = "done"
        g["deadline"] = None
        return
    g["turn"] = 1 - team
    g.update(phase="pick", cell=None, question=None, deadline=None, buzz=None, hint_level=0)


def _huroof_buzz(room, name, team):
    """جرس حروف مع سعود: أول ضاغط يقفل الجرس ويأخذ فرصة الجواب."""
    g = room["g"]
    if g["phase"] != "answer":
        _err("الجرس يشتغل وقت السؤال بس")
    if g.get("buzz"):
        _err(f"الجرس انقفل على {g['buzz']['name']} 🔔")
    elapsed = int(max(0, time.time() - (g.get("question_started") or time.time())) * 1000)
    g["buzz"] = {"name": name, "team": team, "at_ms": int((time.time() % 60) * 1000), "elapsed_ms": elapsed}
    st = g.setdefault("stats", {0: {"correct": 0, "wrong": 0, "buzz": 0, "fastest_ms": None}, 1: {"correct": 0, "wrong": 0, "buzz": 0, "fastest_ms": None}})[team]
    st["buzz"] += 1
    st["fastest_ms"] = elapsed if st["fastest_ms"] is None else min(st["fastest_ms"], elapsed)
    g["answering"] = team
    g["deadline"] = time.time() + (10 if room["settings"].get("steal_timer", True) else 20)
    g["last"] = f"🔔 {name} ضغط الجرس أول، الجواب عند {_team_name(room, team)}"


def _huroof_reveal(room):
    g = room["g"]
    if g["phase"] != "answer":
        _err("الكشف وقت السؤال بس")
    g["bot_at"] = None  # المنح قرار المقدّم، لا فعل بوت معلّق
    g.update(phase="reveal", deadline=None,
             last=(f"الجواب: {g['question']['answer']} — امنح الخلية لـ"
                   f"{_team_name(room, 0)} أو {_team_name(room, 1)} أو تخطَّ"))


def _huroof_grant(room, team):
    g = room["g"]
    if g["phase"] != "reveal":
        _err("المنح بعد كشف الجواب بس")
    if team is None:  # تخطي: الخلية تبقى فارغة والدور ينتقل
        g["last"] = f"تخطينا، الجواب كان: {g['question']['answer']}"
        g["turn"] = 1 - g["turn"]
        g.update(phase="pick", cell=None, question=None, deadline=None, buzz=None, hint_level=0)
        _maybe_bot(room)
        return
    _huroof_award(room, team)
    _maybe_bot(room)


def _huroof_answer(room, team, text, host_judge=None):
    g = room["g"]
    if g["phase"] != "answer" or g["answering"] != team:
        _err("مو دور فريقك في الجواب")
    q = g["question"]
    correct = host_judge if host_judge is not None else matches(text, q["answer"], q["aliases"])
    record(q["id"], bool(correct))
    if correct:
        _huroof_award(room, team)
    else:
        g.setdefault("stats", {0: {"correct": 0, "wrong": 0, "buzz": 0, "fastest_ms": None}, 1: {"correct": 0, "wrong": 0, "buzz": 0, "fastest_ms": None}})[team]["wrong"] += 1
        g["chances"] += 1
        if g["chances"] == 1:
            g["answering"] = 1 - team
            g["buzz"] = None
            g["deadline"] = time.time() + 20
            g["last"] = "غلط! الفرصة للفريق الثاني على نفس السؤال 🔔"
        else:
            g["last"] = f"ما حد جاوب، الجواب كان: {q['answer']}"
            g["turn"] = 1 - g["turn"]
            g.update(phase="pick", cell=None, question=None, deadline=None, buzz=None, hint_level=0)
    _maybe_bot(room)


# ================================================================ شنكرة
def _shankara_round(room):
    used = room["used"]
    pool = [q for q in SHANKARA if q["id"] not in used] or SHANKARA
    q = random.choice(pool)
    used.add(q["id"])
    record(q["id"])
    room["g"] = {"question": q, "phase": "write", "fakes": {}, "votes": {},
                 "options": [], "deadline": time.time() + 45, "revealed": False,
                 "auto": []}  # من مُلئ جوابه عند انتهاء الوقت، لا يُنسب له
    for p in room["players"]:
        if p["bot"]:
            room["g"]["fakes"][p["name"]] = random.choice(q["decoys"])
    room["phase"] = "playing"
    _shankara_advance(room)


def _option_authors(opt):
    """كل كاتبي الخيار؛ غرف قديمة فيها author مفرد فقط."""
    authors = opt.get("authors")
    if authors is None:
        authors = [opt["author"]] if opt.get("author") else []
    return list(authors)


def _shankara_advance(room):
    g = room["g"]
    if g["phase"] == "write" and len(g["fakes"]) >= len(room["players"]):
        opts = [{"text": g["question"]["answer"], "author": None, "authors": [],
                 "correct": True}]
        auto = set(g.get("auto") or [])
        for name, fake in g["fakes"].items():
            if name in auto:
                continue  # حشو انتهاء الوقت لا يُنسب للاعب لم يكتبه
            if matches(fake, g["question"]["answer"], g["question"]["aliases"]):
                room["scores"][name] = room["scores"].get(name, 0) + 1
                if name not in g.setdefault("wrote_correct", []):
                    g["wrote_correct"].append(name)
                continue
            # المكرر يُنسب لكل كاتبيه: البوتات تكتب أولًا، فحذف المكرر
            # كان يُظهر إجابة البشر باسم البوت ويضيّع نسبته ونقاطه.
            twin = next((o for o in opts[1:]
                         if norm(o["text"]).replace(" ", "") == norm(fake).replace(" ", "")),
                        None)
            if twin is not None:
                if name not in twin["authors"]:
                    twin["authors"].append(name)
                    twin["author"] = "، ".join(twin["authors"])
            else:
                opts.append({"text": fake, "author": name, "authors": [name],
                             "correct": False})
        # حشو حتى ٦ خيارات بلا مؤلف لاعب: لا يأخذ نقاط أحد ولا يُنسب لاسم بوت لاعب
        for d in g["question"]["decoys"]:
            if len(opts) >= 6:
                break
            if norm(d).replace(" ", "") not in [norm(o["text"]).replace(" ", "") for o in opts]:
                opts.append({"text": d, "author": None, "authors": [], "correct": False})
        random.shuffle(opts)
        g["options"] = opts
        g["phase"] = "vote"
        g["deadline"] = time.time() + 30
        for p in room["players"]:
            if p["bot"]:
                choices = [i for i, o in enumerate(opts)
                           if p["name"] not in _option_authors(o)]
                # بوت يختار الصحيح أحياناً
                correct_i = next(i for i, o in enumerate(opts) if o["correct"])
                g["votes"][p["name"]] = correct_i if random.random() < 0.35 else random.choice(choices)
    if g["phase"] == "vote" and len(g["votes"]) >= len(room["players"]):
        g["phase"] = "reveal"
        g["revealed"] = True
        g["deadline"] = None
        for name, idx in g["votes"].items():
            opt = g["options"][idx]
            if opt["correct"]:
                room["scores"][name] = room["scores"].get(name, 0) + 2
                record(g["question"]["id"], True)
            else:
                for author in _option_authors(opt):
                    if author in room["scores"]:
                        room["scores"][author] += 1


# ================================================================ فيود
def _feud_round(room):
    used = room["used"]
    pool = [q for q in FEUD if q["id"] not in used] or FEUD
    q = random.choice(pool)
    used.add(q["id"])
    record(q["id"])
    room["round"] = room.get("round", 0) + 1
    room["g"] = {"question": q, "phase": "faceoff", "revealed": [False] * len(q["answers"]),
                 "bank": 0, "strikes": 0, "control": None, "faceoff_winner": None,
                 "faceoff_guess": None, "double": room["round"] >= 5, "last": "",
                 "guesses": [], "bot_at": None}
    room["phase"] = "playing"
    _maybe_bot(room)


def _feud_match(g, text):
    """المطابقة التامة أولًا على كل اللوحة، ثم المتسامحة الصارمة.

    بدونها قد يلتقط ترتيب اللوحة إجابة قريبة الشكل قبل الإجابة المقصودة
    نفسها (الأحياء تُحسب الإحصاء)، وتخمين إجابة مكشوفة قد يكشف غيرها.
    """
    guess = norm(text).replace(" ", "")
    if not guess:
        return None
    for i, a in enumerate(g["question"]["answers"]):
        if any(norm(c).replace(" ", "") == guess
               for c in [a["text"]] + list(a["aliases"] or [])):
            return None if g["revealed"][i] else i
    for i, a in enumerate(g["question"]["answers"]):
        if not g["revealed"][i] and matches(text, a["text"], a["aliases"], strict=True):
            return i
    return None


def _feud_reveal(room, idx):
    g = room["g"]
    g["revealed"][idx] = True
    pts = g["question"]["answers"][idx]["points"] * (2 if g["double"] else 1)
    g["bank"] += pts
    record(g["question"]["id"], True)
    return pts


def _feud_end_round(room, winner_team):
    g = room["g"]
    room["team_scores"][winner_team] += g["bank"]
    g["revealed"] = [True] * len(g["revealed"])
    g["phase"] = "round_end"
    g["last"] = f"البنك {g['bank']} نقطة راح لـ{_team_name(room, winner_team)} 🏆"
    if room["round"] >= 5:
        room["phase"] = "result"
        a, b = room["team_scores"]
        room["result"] = ("تعادل مثير في فيود بسطة 🤝" if a == b else
                          f"{_team_name(room, 0 if a > b else 1)} كسب فيود بسطة {max(a, b)} مقابل {min(a, b)} 🏆")


def _feud_guess(room, team, text, host_idx=None, host_strike=False):
    g = room["g"]
    text = str(text or "").strip()
    if host_idx is None and not host_strike and not text:
        _err("اكتب تخمينك أول، الإدخال الفاضي ما ينحسب غلطة")
    if host_idx is not None and not (0 <= host_idx < len(g["question"]["answers"])):
        _err("اختر إجابة من اللوحة")
    if g["phase"] == "faceoff":
        first = g.get("faceoff_guess")
        if first is not None and first["team"] == team:
            _err(f"المواجهة الحين عند {_team_name(room, 1 - team)}، إدخالك ما انحسب")
        idx = host_idx if host_idx is not None else (None if host_strike else _feud_match(g, text))
        # كل تخمين يُسجَّل حتى لا يضيع إدخال المواجهة عند انتقال الدور
        g.setdefault("guesses", []).append(
            {"team": team, "text": text, "ok": idx is not None, "phase": "faceoff"})
        if first is None:
            if idx is None:
                g["faceoff_guess"] = {"team": team, "idx": None}
                g["last"] = f"غلط! فرصة المواجهة لـ{_team_name(room, 1 - team)} 🔔"
            elif idx == 0:
                pts = _feud_reveal(room, idx)
                g.update(faceoff_winner=team, phase="choose",
                         last=f"أعلى إجابة! +{pts} والمواجهة لـ{_team_name(room, team)}")
            else:
                pts = _feud_reveal(room, idx)
                g["faceoff_guess"] = {"team": team, "idx": idx}
                g["last"] = (f"إجابة على اللوحة +{pts}، نشوف "
                             f"{_team_name(room, 1 - team)} يجيب أعلى؟")
            _maybe_bot(room)
            return
        # التخمين الثاني يحسم المواجهة دائمًا، حتى لو أخطأ الأول
        if idx is not None:
            pts = _feud_reveal(room, idx)
        if first["idx"] is None and idx is None:
            g.update(control=0, phase="play", strikes=0,
                     last=f"ما حد صابها، {_team_name(room, 0)} يبدأ اللعب")
        else:
            if first["idx"] is None:
                winner = team
            elif idx is None:
                winner = first["team"]
            else:
                winner = first["team"] if first["idx"] < idx else team
            g.update(faceoff_winner=winner, phase="choose",
                     last=f"المواجهة لـ{_team_name(room, winner)}، يلعب أو يمرّر؟")
        _maybe_bot(room)
        return
    if g["phase"] in ("play", "steal"):
        if g["control"] != team and g["phase"] == "play":
            _err("مو دور فريقك، إدخالك ما انحسب")
        if g["phase"] == "steal" and team == g["control"]:
            _err("السرقة للفريق الثاني، إدخالك ما انحسب")
        idx = host_idx if host_idx is not None else (None if host_strike else _feud_match(g, text))
        g.setdefault("guesses", []).append(
            {"team": team, "text": text, "ok": idx is not None, "phase": g["phase"]})
        if idx is not None:
            pts = _feud_reveal(room, idx)
            g["last"] = f"على اللوحة! +{pts} للبنك 🎉"
            if g["phase"] == "steal":
                _feud_end_round(room, team)
            elif all(g["revealed"]):
                _feud_end_round(room, g["control"])
        else:
            if g["phase"] == "steal":
                g["last"] = "السرقة فشلت! ❌"
                _feud_end_round(room, g["control"])
            else:
                g["strikes"] += 1
                g["last"] = f"غلط! ❌ ({g['strikes']}/3)"
                if g["strikes"] >= 3:
                    g["phase"] = "steal"
                    g["last"] = (f"ثلاث غلطات! فرصة السرقة لـ"
                                 f"{_team_name(room, 1 - g['control'])} 🥷")
        _maybe_bot(room)
        return
    _err("مو وقت التخمين الحين")


# ================================================================ بوتات
def _bot_team(room, team):
    return any(p["bot"] and p["team"] == team for p in room["players"])


def _maybe_bot(room):
    """يجدول فعل البوت بعد لحظة حتى يراه اللاعب، ويُنفذ عند الاستطلاع."""
    if room["mode"] != "bots" or room["phase"] != "playing":
        return
    g = room["g"]
    due = False
    if room["game"] == "huroof":
        # pick/answer فقط: reveal منحُ مقدّم، لا فعل بوت يعلّق أو يسرق القرار
        due = ((g["phase"] == "pick" and _bot_team(room, g["turn"])) or
               (g["phase"] == "answer" and _bot_team(room, g.get("answering", -1))))
    elif room["game"] == "feud":
        if g["phase"] == "faceoff":
            due = not (g["faceoff_guess"] and g["faceoff_guess"]["team"] == 1)
        elif g["phase"] == "choose":
            due = g["faceoff_winner"] == 1
        elif g["phase"] == "play":
            due = g["control"] == 1
        elif g["phase"] == "steal":
            due = g["control"] == 0
    if due:
        g["bot_at"] = time.time() + 2.2


def _run_bot(room):
    g = room["g"]
    if not g.get("bot_at") or time.time() < g["bot_at"]:
        return
    g["bot_at"] = None
    if room["game"] == "huroof":
        if g["phase"] == "pick" and _bot_team(room, g["turn"]):
            empties = [i for i, o in enumerate(g["owners"]) if o is None]
            if empties:
                _huroof_pick(room, g["turn"], random.choice(empties))
        elif g["phase"] == "answer" and _bot_team(room, g["answering"]):
            q = g["question"]
            ok = random.random() < {1: 0.8, 2: 0.6, 3: 0.4}.get(q["diff"], 0.6)
            _huroof_answer(room, g["answering"], q["answer"] if ok else "ما أعرف")
    elif room["game"] == "feud":
        q = g["question"]
        hidden = [i for i, r in enumerate(g["revealed"]) if not r]
        if g["phase"] == "faceoff":
            if g.get("faceoff_guess") and g["faceoff_guess"]["team"] == 1:
                return  # البوت خمّن خلاص، الدور للبشر
            if random.random() < 0.75 and hidden:
                idx = random.choice(hidden[:3])
                _feud_guess(room, 1, q["answers"][idx]["text"])
            else:
                _feud_guess(room, 1, "شيء مو موجود")
        elif g["phase"] == "choose" and g["faceoff_winner"] == 1:
            g.update(control=1, phase="play", strikes=0, last="البوت اختار يلعب 🤖")
            _maybe_bot(room)
        elif g["phase"] in ("play", "steal"):
            team = 1 if g["phase"] == "play" else 1 - g["control"]
            if team == 1 and hidden and random.random() < 0.7:
                idx = random.choice(hidden)
                _feud_guess(room, 1, q["answers"][idx]["text"])
            elif team == 1:
                _feud_guess(room, 1, "إجابة من عندي")


# ================================================================ حالة العرض
def state_for(room, name="", view="player"):
    g = room.get("g") or {}
    host = view == "host" and name == room["host"]
    display = view == "display"
    out = {
        "code": None if room.get("broadcast") and display else room["code"],
        "game": room["game"], "mode": room["mode"], "host": room["host"],
        "players": room["players"], "phase": room["phase"], "round": room.get("round", 1),
        "scores": room["scores"], "team_scores": room.get("team_scores", [0, 0]),
        "result": room.get("result", ""), "settings": room["settings"],
        "broadcast": room.get("broadcast", False), "is_host": name == room["host"],
        "bank_counts": {"huroof": len(HUROOF), "shankara": len(SHANKARA), "feud": len(FEUD)},
        "buzzer_code": room.get("buzzer_code"),
        "teams": [{"name": _clean_team_names(room["settings"].get("team_names"))[t],
                   "color": _clean_team_colors(room["settings"].get("team_colors"))[t],
                   "players": [p["name"] for p in room["players"] if p.get("team") == t],
                   "online": [p["name"] for p in room["players"]
                              if p.get("team") == t and (p.get("bot") or time.time() - p.get("seen", 0) < 20)]}
                  for t in (0, 1)],
    }
    if room["game"] == "huroof" and g:
        q = g.get("question")
        out["g"] = {k: g[k] for k in ("size", "letters", "owners", "turn", "phase", "cell",
                                      "answering", "chances", "deadline", "wins", "last")}
        out["g"]["buzz"] = g.get("buzz")
        # مسار واضح خصوصًا ضد البوت: من يجاوب، هل البوت على وشك، ومن يُمنح
        out["g"]["bot_pending"] = bool(g.get("bot_at"))
        out["g"]["turn_team_name"] = _team_name(room, g.get("turn"))
        out["g"]["answering_team_name"] = (_team_name(room, g["answering"])
                                           if g.get("answering") in (0, 1) else None)
        out["g"]["grant_teams"] = [0, 1] if g["phase"] == "reveal" else []
        out["g"]["hint_level"] = g.get("hint_level", 0)
        out["g"]["jokers"] = g.get("jokers", [])
        out["g"]["winning_path"] = g.get("winning_path", [])
        out["g"]["numbers"] = g.get("numbers", [])
        decided = sum(1 for o in g["owners"] if o is not None)
        out["g"]["progress"] = {"decided": decided, "total": len(g["owners"]),
                                "percent": round(100 * decided / max(1, len(g["owners"])))}
        out["g"]["powers"] = {str(k): v for k, v in g["powers"].items()}
        stats = g.get("stats") or {0: {"correct": 0, "wrong": 0, "buzz": 0, "fastest_ms": None}, 1: {"correct": 0, "wrong": 0, "buzz": 0, "fastest_ms": None}}
        out["g"]["summary"] = [{"team": t, **stats.get(t, stats.get(str(t), {})),
                                "accuracy": round(100 * stats.get(t, {}).get("correct", 0) / max(1, stats.get(t, {}).get("correct", 0) + stats.get(t, {}).get("wrong", 0)))}
                               for t in (0, 1)]
        out["g"]["question"] = None if not q else {
            "question": q["question"], "cat": q["cat"], "diff": q["diff"], "hints": q["hints"],
            "coverage": sum(1 for x in HUROOF if x["letter"] == q["letter"] and x["cat"] == q["cat"]),
            "letter_total": sum(1 for x in HUROOF if x["letter"] == q["letter"]),
            "answer": q["answer"] if host or g["phase"] in ("reveal", "done") else None}
    elif room["game"] == "shankara" and g:
        q = g["question"]
        out["g"] = {"phase": g["phase"], "deadline": g["deadline"], "round": room.get("round", 1),
                    "question": q["question"], "cat": q["cat"], "diff": q["diff"],
                    "written": sorted(g["fakes"].keys()), "voted": sorted(g["votes"].keys()),
                    "my_fake": g["fakes"].get(name), "my_vote": g["votes"].get(name),
                    "options": [{"text": o["text"],
                                 "author": ("، ".join(_option_authors(o)) or None)
                                           if g["revealed"] else None,
                                 "authors": _option_authors(o) if g["revealed"] else [],
                                 "correct": o["correct"] if g["revealed"] else None,
                                 "mine": name in _option_authors(o),
                                 "voters": [n for n, v in g["votes"].items()
                                            if v == i] if g["revealed"] else []}
                                for i, o in enumerate(g["options"])],
                    "answer": q["answer"] if g["revealed"] or host else None,
                    "explain": q["explain"] if g["revealed"] else None,
                    "wrote_correct": g.get("wrote_correct", []) if g["revealed"] else []}
    elif room["game"] == "feud" and g:
        q = g["question"]
        out["g"] = {"phase": g["phase"], "bank": g["bank"], "strikes": g["strikes"],
                    "control": g["control"], "faceoff_winner": g["faceoff_winner"],
                    "double": g["double"], "last": g["last"],
                    "guesses": g.get("guesses", [])[-8:],
                    "last_guess": (g.get("guesses") or [None])[-1],
                    "faceoff_turn": ((1 - g["faceoff_guess"]["team"])
                                     if g["phase"] == "faceoff" and g.get("faceoff_guess")
                                     else None),
                    "bot_pending": bool(g.get("bot_at")),
                    "question": q["question"], "cat": q["cat"],
                    "answers": [{"text": a["text"] if (g["revealed"][i] or host) else None,
                                 "points": a["points"] if (g["revealed"][i] or host) else None, "revealed": g["revealed"][i]}
                                for i, a in enumerate(q["answers"])],
                    "source_note": "النقاط تقدير تحريري أصلي لأشهب الإجابات، لا إحصاء رسمي"}
    return out


# ================================================================ مسارات
class CreateReq(BaseModel):
    game: str
    name: str
    mode: str = "bots"  # bots | online | device
    settings: dict = Field(default_factory=dict)


class JoinReq(BaseModel):
    code: str
    name: str
    team: int = 0


class ActionReq(BaseModel):
    name: str
    action: str
    payload: dict = Field(default_factory=dict)


def _start(room):
    if room["game"] == "huroof":
        _huroof_new(room)
    elif room["game"] == "shankara":
        room["round"] = 1
        _shankara_round(room)
    else:
        room["round"] = 0
        _feud_round(room)


@router.get("/basta/bank-stats")
@router.get("/api/basta/bank-stats")
async def basta_bank_stats():
    return {"success": True, "data": bank_stats()}


@router.post("/basta/create")
@router.post("/api/basta/create")
async def basta_create(req: CreateReq):
    if req.game not in GAMES:
        _err("اختر لعبة من بسطة: حروف أو شنكرة أو فيود")
    name = req.name.strip() or "ضيف بسطة"
    mode = req.mode if req.mode in ("bots", "online", "device") else "bots"
    settings = {"size": 5, "difficulty": 1, "rounds": 8, "team_names": ["فريق ١", "فريق ٢"],
                "team_colors": ["#16A34A", "#F97316"], "mobile_buzzer": True, "more_questions": False, "jokers": 0, "categories": [], "classic": True, "numbers_mode": False, "steal_timer": True}
    settings.update({k: v for k, v in (req.settings or {}).items() if k in settings})
    settings["size"] = min(6, max(4, int(settings["size"])))
    if settings.get("more_questions"):
        settings["difficulty"] = 2
    settings["team_names"] = _clean_team_names(settings.get("team_names"))
    settings["team_colors"] = _clean_team_colors(settings.get("team_colors"))
    settings["categories"] = _cats({"settings": settings})
    players = [{"name": name, "team": 0, "bot": False}]
    if mode == "bots":
        if req.game == "shankara":
            players += [{"name": b.replace(" 🤖", ""), "team": (i + 1) % 2, "bot": True} for i, b in enumerate(BOT_NAMES[:5])]  # 3 ضد 3 مع المضيف
        else:
            players += [{"name": BOT_NAMES[0], "team": 1, "bot": True}]
    elif mode == "device":
        players = [{"name": settings["team_names"][0], "team": 0, "bot": False},
                   {"name": settings["team_names"][1], "team": 1, "bot": False}] if req.game != "shankara" else \
                  [{"name": n, "team": 0, "bot": False}
                   for n in (req.settings or {}).get("names", ["لاعب ١", "لاعب ٢", "لاعب ٣"])][:10]
        name = players[0]["name"]
    room = {"code": _code(), "buzzer_code": "".join(random.choices(string.digits, k=6)),
            "game": req.game, "mode": mode, "host": name,
            "players": players, "phase": "lobby", "round": 1, "scores": {p["name"]: 0 for p in players},
            "team_scores": [0, 0], "settings": settings, "used": set(), "g": None,
            "result": "", "broadcast": False, "undo": None, "created": time.time()}
    ROOMS[room["code"]] = room
    if mode in ("bots", "device"):
        _start(room)
    return {"success": True, "data": state_for(room, name, "host")}


@router.get("/basta/buzzer/{buzzer_code}")
@router.get("/api/basta/buzzer/{buzzer_code}")
async def basta_buzzer_lookup(buzzer_code: str):
    room = next((r for r in ROOMS.values() if r.get("buzzer_code") == buzzer_code.strip()), None)
    if not room:
        raise HTTPException(status_code=404, detail="كود الجرس غير موجود")
    return {"success": True, "data": {"code": room["code"], "game": room["game"],
            "settings": room["settings"], "players": room["players"]}}


@router.post("/basta/join")
@router.post("/api/basta/join")
async def basta_join(req: JoinReq):
    room = _room(req.code)
    name = req.name.strip()
    if not name:
        _err("اكتب اسمك أول")
    if not _player(room, name):
        if room["phase"] != "lobby":
            _err("الجولة بدأت، انتظر الجولة الجاية أو غرفة جديدة")
        if len(room["players"]) >= 10:
            _err("الغرفة مليانة")
        room["players"].append({"name": name, "team": 1 if req.team else 0, "bot": False, "seen": time.time()})
        room["scores"].setdefault(name, 0)
    return {"success": True, "data": state_for(room, name)}


@router.get("/basta/{code}")
@router.get("/api/basta/{code}")
async def basta_state(code: str, name: str = "", view: str = "player"):
    room = _room(code)
    me = _player(room, name.strip())
    if me:
        me["seen"] = time.time()
    _run_bot(room)
    # مؤقتات: انتهاء وقت الكتابة/التصويت/الجواب يقدّم المرحلة
    g = room.get("g") or {}
    if g.get("deadline") and time.time() > g["deadline"] and room["phase"] == "playing":
        if room["game"] == "shankara":
            for p in room["players"]:
                if g["phase"] == "write" and p["name"] not in g["fakes"]:
                    g["fakes"][p["name"]] = random.choice(g["question"]["decoys"])
                    g.setdefault("auto", []).append(p["name"])
                elif g["phase"] == "vote":
                    g["votes"].setdefault(p["name"], 0)
            _shankara_advance(room)
        elif room["game"] == "huroof" and g["phase"] == "answer":
            _huroof_answer(room, g["answering"], "")
    return {"success": True, "data": state_for(room, name.strip(), view)}


@router.post("/basta/{code}/action")
@router.post("/api/basta/{code}/action")
async def basta_action(code: str, req: ActionReq):
    room = _room(code)
    name, act, p = req.name.strip(), req.action, req.payload or {}
    me = _player(room, name)
    if me:
        me["seen"] = time.time()
    is_host = name == room["host"] or room["mode"] == "device"
    if act != "undo":
        _snapshot(room)
    g = room.get("g") or {}

    if act == "start":
        if not is_host:
            _err("المضيف هو اللي يبدأ")
        if room["game"] == "shankara" and len(room["players"]) < 3:
            _err("شنكرة تحتاج ٣ لاعبين على الأقل، أو العب ضد البوتات")
        _start(room)
    elif act == "undo":
        if not is_host or not room.get("undo"):
            _err("ما فيه خطوة ترجع لها")
        keep = room["undo"]
        room.clear(); room.update(keep); room["undo"] = None
    elif act == "broadcast":
        if not is_host:
            _err("المضيف بس")
        room["broadcast"] = bool(p.get("on"))
    elif act == "teams":
        if not is_host:
            _err("أسماء وألوان الفرق للمضيف بس")
        old_names = _team_names(room)
        if p.get("team_names") is not None:
            room["settings"]["team_names"] = _clean_team_names(p["team_names"])
        if p.get("team_colors") is not None:
            room["settings"]["team_colors"] = _clean_team_colors(p["team_colors"])
        if room["mode"] == "device" and room["game"] != "shankara":
            # لاعبا الجهاز هما الفريقان: الاسم الجديد يمشي على اللاعب والنقاط
            for t in (0, 1):
                new_name = room["settings"]["team_names"][t]
                for pl in room["players"]:
                    if pl.get("team") == t and pl["name"] == old_names[t]:
                        pl["name"] = new_name
                if old_names[t] != new_name and old_names[t] in room["scores"]:
                    room["scores"][new_name] = room["scores"].pop(old_names[t])
                if room["host"] == old_names[t]:
                    room["host"] = new_name
    elif act == "rematch":
        room["scores"] = {pl["name"]: 0 for pl in room["players"]}
        room["team_scores"] = [0, 0]
        room["result"] = ""
        _start(room)
    elif room["game"] == "huroof":
        team = int(p["team"]) if p.get("team") is not None else (me["team"] if me else 0)
        if me and room["mode"] != "device":
            team = me["team"]
        if act == "pick":
            _huroof_pick(room, team, int(p.get("cell", -1)))
        elif act == "answer":
            if not str(p.get("text", "")).strip():
                _err("اكتب جوابك أول، الإدخال الفاضي ما ينحسب غلطة")
            _huroof_answer(room, team, str(p.get("text", "")))
        elif act == "judge":
            if not is_host:
                _err("الحكم للمقدّم")
            # تحكيم مرن: المقدّم يقبل مرادفًا مكتوبًا أو يحكم صح/غلط
            _huroof_answer(room, g["answering"], str(p.get("text", "")),
                           host_judge=True if p.get("accept_synonym") else bool(p.get("correct")))
        elif act == "buzz":
            _huroof_buzz(room, name, team)
        elif act == "reveal":
            if not is_host:
                _err("الكشف للمقدّم")
            _huroof_reveal(room)
        elif act == "grant":
            if not is_host:
                _err("المنح للمقدّم")
            _huroof_grant(room, None if p.get("team") is None else int(p["team"]))
        elif act == "hint":
            if g["phase"] != "answer":
                _err("التلميح وقت السؤال بس")
            g["hint_level"] = min(2, g.get("hint_level", 0) + 1)
            g["last"] = "💡 " + g["question"]["hints"][min(g["hint_level"] - 1, len(g["question"]["hints"]) - 1)]
        elif act == "skip":
            if g["phase"] != "answer":
                _err("التخطي وقت السؤال بس")
            g["last"] = f"تخطينا السؤال، الجواب كان: {g['question']['answer']} ⏭️"
            g["turn"] = 1 - g["turn"]
            g.update(phase="pick", cell=None, question=None, deadline=None, buzz=None, hint_level=0)
            _maybe_bot(room)
        elif act == "switch_turn":
            if not is_host:
                _err("تبديل الدور للمقدّم")
            if g["phase"] == "pick":
                g["turn"] = 1 - g["turn"]
            elif g["phase"] == "answer":
                g["answering"] = 1 - g["answering"]
                g["buzz"] = None
                g["deadline"] = time.time() + 20
            g["last"] = "بدّل المقدّم الدور 🔁"
            _maybe_bot(room)
        elif act == "swap":
            if g["phase"] != "answer":
                _err("التبديل وقت السؤال بس")
            q = _huroof_question(room, g["letters"][g["cell"]])
            if q:
                g["question"] = q
                g["hint_level"] = 0
                g["buzz"] = None
                g["deadline"] = time.time() + 20
                g["question_started"] = time.time()
                g["last"] = "بدّلنا السؤال 🔄"  # يمسح تلميح السؤال القديم
                _maybe_bot(room)
        elif act == "power":
            kind = p.get("kind")
            if not g["powers"][team].get(kind):
                _err("القدرة استُخدمت خلاص")
            g["powers"][team][kind] = False
            if kind == "erase":
                cell = int(p.get("cell", -1))
                if 0 <= cell < len(g["owners"]) and g["owners"][cell] == 1 - team:
                    g["owners"][cell] = None
                    g["last"] = f"{_team_name(room, team)} مسح خلية خصمه 🧹"
                else:
                    g["powers"][team][kind] = True
                    _err("اختر خلية للخصم تمسحها")
            else:
                empties = [i for i, o in enumerate(g["owners"]) if o is None]
                letters = [g["letters"][i] for i in empties]
                random.shuffle(letters)
                for i, l in zip(empties, letters):
                    g["letters"][i] = l
                g["last"] = "انخربطت حروف الخلايا الفارغة 🌀"
        else:
            _err("فعل غير معروف")
    elif room["game"] == "shankara":
        if act == "write":
            if g["phase"] != "write" or not me:
                _err("مو وقت الكتابة")
            text = str(p.get("text", "")).strip()[:60]
            if not text:
                _err("اكتب جواباً غلطاً مقنعاً")
            g["fakes"][name] = text
            _shankara_advance(room)
        elif act == "vote":
            if g["phase"] != "vote" or not me:
                _err("مو وقت التصويت")
            idx = int(p.get("index", -1))
            if not (0 <= idx < len(g["options"])) or name in _option_authors(g["options"][idx]):
                _err("صوّت على جواب غير جوابك")
            g["votes"][name] = idx
            _shankara_advance(room)
        elif act == "next":
            if room["round"] >= int(room["settings"].get("rounds", 8)):
                room["phase"] = "result"
                top = max(room["scores"].items(), key=lambda kv: kv[1])
                room["result"] = f"بطل شنكرة بسطة: {top[0]} بـ{top[1]} نقطة 🏆"
            else:
                room["round"] += 1
                _shankara_round(room)
        else:
            _err("فعل غير معروف")
    elif room["game"] == "feud":
        team = int(p.get("team", me["team"] if me else 0))
        if me and room["mode"] != "device":
            team = me["team"]
        if act == "buzz_guess":
            _feud_guess(room, team, str(p.get("text", "")))
        elif act == "choose":
            if g["phase"] != "choose":
                _err("مو وقت الاختيار")
            winner = g["faceoff_winner"]
            # الاختيار للفائز بالمواجهة فقط: البوت يختار بنفسه، والخاسر ما يقرر عنه
            if room["mode"] == "bots" and winner == 1:
                _err("البوت فاز بالمواجهة وهو اللي يختار")
            if room["mode"] != "device" and me and me.get("team") != winner:
                _err("الاختيار للفائز بالمواجهة بس")
            g.update(control=winner if p.get("play", True) else 1 - winner,
                     phase="play", strikes=0)
            g["last"] = f"{_team_name(room, g['control'])} يلعب الجولة 🎯"
            _maybe_bot(room)
        elif act == "judge":
            if not is_host:
                _err("الحكم للمقدّم")
            judge_team = int(p.get("team", g.get("control") or 0))
            if g["phase"] == "faceoff" and g.get("faceoff_guess"):
                judge_team = 1 - g["faceoff_guess"]["team"]  # دور المواجهة الثاني
            if p.get("strike"):
                _feud_guess(room, judge_team, "", host_strike=True)
            else:
                _feud_guess(room, judge_team, "", host_idx=int(p.get("index", -1)))
        elif act == "next":
            if g["phase"] != "round_end":
                _err("خلّصوا الجولة أول")
            _feud_round(room)
        else:
            _err("فعل غير معروف")
    return {"success": True, "data": state_for(room, name, "host" if is_host else "player")}
