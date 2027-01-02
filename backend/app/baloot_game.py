"""بلوت جلسة حنكة — قواعد سعودية بكودنا الأصلي وروح مشابهة لا نسخ.

٤ لاعبين شركاء (٠+٢ ضد ١+٣)، ٣٢ ورقة، شراء مرحلتين بس/صن/حكم/أشكل،
دبل/ثري/فور/قهوة، مشاريع سرا/خمسين/مية/أربعمية/بلوت، سوا وقيد،
حساب ١٦ حكم / ٢٦ صن نحو ١٥٢. بوتات شركاء وغرفة أصدقاء برمز.
"""
import hashlib, random, string, time
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from app.room_store import load_rooms as _load, save_rooms as _save_rooms

router = APIRouter(tags=["Baloot"])
ROOMS = _load("baloot")
SUITS = ["♠", "♥", "♦", "♣"]
SUIT_AR = {"♠": "سبيت", "♥": "هاص", "♦": "ديمن", "♣": "شيريا"}
RANKS = ["7", "8", "9", "10", "J", "Q", "K", "A"]  # تتالي المشاريع: ٧٨٩١٠ ولد بنت شايب إكة
SUN_ORDER = ["A", "10", "K", "Q", "J", "9", "8", "7"]
TRUMP_ORDER = ["J", "9", "A", "10", "K", "Q", "8", "7"]
SUN_PTS = {"A": 11, "10": 10, "K": 4, "Q": 3, "J": 2, "9": 0, "8": 0, "7": 0}
TRUMP_PTS = {"J": 20, "9": 14, "A": 11, "10": 10, "K": 4, "Q": 3, "8": 0, "7": 0}
TARGET = 152
TURN_SEC = 25
def turn_sec(room):
    return {"fast": 12, "normal": 20, "slow": 30}.get(room.get("speed", "normal"), 20)
BOTS = ["خويّك البوت", "خصم البوت ١", "خصم البوت ٢"]
QUICK = ["كفووو", "سرّع اللعب", "الصكة لنا", "الخوي قوي", "نعم الطرا", "الله بالخير", "ههههه", "لعب نظيف",
         "جولة نظيفة", "الثأر قريب", "خلّصنا", "يا سلام", "وش ذا اللعب", "لعبة محنكين", "مجلسنا عامر",
         "قهوتك علينا", "كفو يا وحش", "ما قصّرت", "العبها صح", "نقطة بنقطة", "الصكة طويلة", "ركّز يا بطل",
         "شراكة ذهب", "فريقنا نار", "رجعنا بالصكة", "قربنا من ١٥٢", "لا تستعجل", "احسبها زين", "إعادة؟",
         "لعبة نظيفة", "خويّي فاهم", "وش هالحنكة", "طاولة نار", "جولة للتاريخ",
         "لا ترحم", "شد حيلك", "العب على المضمون", "خاطر فيها", "لعبة كبيرة", "مجلس المحنكين",
         "يا هلا بالشلة", "صكة ما تنسى", "العب وخل الباقي عليّ", "ثقة كبيرة", "ما يهزنا شي",
         "الجو حامي", "نار يا حبيبي", "كفو الشلة", "لعبتك حلوة", "خصم محترم", "جولة ممتعة"]
# بوتات بشخصيات: اسم وأسلوب شراء/لعب يظهر باللوبي
BOT_POOL = [
    ("خويّك البوت", "متوازن يغذّي خويه"), ("صقر المجلس", "جريء بالصن"), ("أبو حكم", "يحب الحكم الطويل"),
    ("نورة البلوت", "هادئة وتحسب المشاريع"), ("فهد الدبل", "يدبّل بسرعة"), ("سارة السرا", "صاحبة مشاريع"),
    ("خالد القصّاص", "يقص بالحكم بدري"), ("ريم الحنكة", "تقرأ الأكلات"), ("عمر الأشكل", "يشكل لخويه"),
    ("ليان القهوة", "ما تخاف القهوة"), ("يوسف الثري", "يرد بالثري"), ("هند الهدوء", "تلعب على المضمون"),
    ("ماجد الصن", "صنّاع من أول لفة"), ("دانة الدق", "تقصّ بأول فرصة"), ("سلطان السوا", "يختم بالسوا"),
    ("جواهر الجولة", "ثابتة تحت الضغط"), ("بدر البلوت", "يجمع الشايب والبنت"), ("لمى اللفة", "تقرأ لفة الشراء"),
    ("راكان الرمي", "يرمي الثقيل بوقته"), ("شهد الشريك", "أفضل خويّة بالطاولة"), ("طارق التكتيك", "يحسب كل أكلة"),
    ("منى المشاريع", "مشاريعها ما تخيب"), ("زياد الزيد", "يزايد بثقة"), ("هيا الحنكة", "حنكة وهدوء"),
]
MISSIONS = [
    {"id": "daily", "name": "العب تحدي اليوم", "reward": "شارة اليوم"},
    {"id": "project", "name": "أعلن مشروعًا", "reward": "نقاط تصنيف"},
    {"id": "gift", "name": "اهدِ خويك هدية رمزية", "reward": "قلب المجلس"},
    {"id": "win", "name": "اكسب جولة", "reward": "نجمة صكة"},
    {"id": "kaboot", "name": "سوِّ كبوت", "reward": "شارة الكبوت"},
    {"id": "sawa", "name": "اختم بسوا", "reward": "شارة السوا"},
    {"id": "double", "name": "اكسب دبل", "reward": "شارة الدبل"},
    {"id": "friend", "name": "العب مع صديق برمز", "reward": "شارة الشلة"},
    {"id": "sun", "name": "اكسب جولة صن", "reward": "شارة الصن"},
    {"id": "trump", "name": "اكسب جولة حكم", "reward": "شارة الحكم"},
    {"id": "baloot", "name": "أعلن بلوت", "reward": "شارة البلوت"},
    {"id": "streak", "name": "اكسب جولتين متتاليتين", "reward": "سلسلة نار"},
    {"id": "qaid", "name": "راجع أكلة بالقيد", "reward": "عين المحنك"},
    {"id": "emotes", "name": "أرسل إيموت لخويك", "reward": "روح المجلس"},
    {"id": "public", "name": "العب طاولة عامة", "reward": "نجم اللوبي"},
    {"id": "rematch", "name": "العب إعادة صكة", "reward": "روح الثأر"},
]
BADGES = ["أول صكة", "ثلاث صكك", "فوز أول", "خمسة انتصارات", "صاحب مشاريع", "ملك الكبوت",
          "خاتم السوا", "صاحب الدبل", "نجم اليوم", "روح الشلة", "محنك التصنيف", "سلسلة نار",
          "صنّاع المجلس", "ملك الحكم", "صاحب البلوت", "عين المحنك", "نجم اللوبي", "روح الثأر",
          "شريك ذهب", "قصّاص الحكم", "حاسب الأكلات", "بطل الجولة", "أسطورة الصكة", "حارس القيد"]
GIFTS = ["🎁", "🌹", "☕", "🏆", "👏", "🔥", "❤️", "⭐", "👑", "💎", "🌙", "🍵"]
PROFILES = _load("baloot_profiles")
EMOTES = ["🔥", "😎", "😂", "😭", "👏", "☕", "🎁", "🌹", "🏆", "❤️", "⭐", "👀", "🤔", "😤", "🥳", "👑", "💎", "🌙"]

def card(suit, rank): return {"suit": suit, "rank": rank}
def cid(c): return c["suit"] + c["rank"]
def team(seat): return seat % 2
def partner(seat): return (seat + 2) % 4

def strength(c, trump):
    order = TRUMP_ORDER if trump and c["suit"] == trump else SUN_ORDER
    return len(order) - order.index(c["rank"])

def points(c, trump):
    return (TRUMP_PTS if trump and c["suit"] == trump else SUN_PTS)[c["rank"]]

def sort_hand(hand, trump=None):
    return sorted(hand, key=lambda c: (SUITS.index(c["suit"]), -strength(c, trump)))


def projects_for(hand, trump):
    """أفضل مشروعين بلا تداخل: سرا/خمسين/مية/أربعمية + بلوت منفصل."""
    sun = trump is None
    cands = []  # (قيمة مقارنة, نقاط, اسم, ورقات)
    for suit in SUITS:
        ranks = [r for r in RANKS if any(c["suit"] == suit and c["rank"] == r for c in hand)]
        # أطول تتالٍ
        best = []
        cur = []
        for r in RANKS:
            cur = cur + [r] if r in ranks else []
            if len(cur) > len(best): best = list(cur)
        if len(best) >= 3:
            n = min(len(best), 5)
            seq = best[-5:] if len(best) > 5 else best
            name = {3: "سرا", 4: "خمسين", 5: "مية"}[n]
            pts = {3: (4 if sun else 2), 4: (10 if sun else 5), 5: (20 if sun else 10)}[n]
            top = max(seq, key=lambda r: SUN_ORDER.index(r) * -1)
            cands.append(((5.5 if n == 5 else n), pts, name, [card(suit, r) for r in seq], RANKS.index(seq[-1])))
    for rank in ["10", "J", "Q", "K", "A"]:
        if sum(1 for c in hand if c["rank"] == rank) == 4:
            if rank == "A" and sun:
                cands.append((6.5, 40, "أربعمية", [card(s, "A") for s in SUITS], 9))
            elif rank != "A" or not sun:
                cands.append((5, 10 if not sun else 20, "مية", [card(s, rank) for s in SUITS], RANKS.index(rank)))
    cands.sort(key=lambda x: (x[0], x[4]), reverse=True)
    chosen, used = [], set()
    for n, pts, name, cards, top in cands:
        if len(chosen) >= 2: break
        if any(cid(c) in used for c in cards): continue
        chosen.append({"name": name, "points": pts, "cards": cards, "rank_key": n, "top": top})
        used |= {cid(c) for c in cards}
    baloot = bool(trump) and any(c["suit"] == trump and c["rank"] == "K" for c in hand) \
        and any(c["suit"] == trump and c["rank"] == "Q" for c in hand)
    return chosen, baloot


def legal_cards(hand, trick, trump, seat, closed=False):
    """trick: [{seat,card}] الأكلة الحالية. يرجع الورقات القانونية."""
    if not trick:
        if closed and trump and any(c["suit"] != trump for c in hand):
            return [c for c in hand if c["suit"] != trump]
        return list(hand)
    led = trick[0]["card"]["suit"]
    follow = [c for c in hand if c["suit"] == led]
    if follow:
        if trump and led == trump:
            win = trick_winner(trick, trump)
            best = next(p["card"] for p in trick if p["seat"] == win)
            higher = [c for c in follow if strength(c, trump) > strength(best, trump)]
            return higher or follow
        return follow
    if not trump:
        return list(hand)
    trumps = [c for c in hand if c["suit"] == trump]
    if not trumps:
        return list(hand)
    win = trick_winner(trick, trump)
    if team(win) == team(seat):
        # خويك ماسك: أنت حر، إلا ثالثًا وخويك بدأ بإكة فالدق إلزامي لحمايتها
        if len(trick) == 2 and trick[0]["seat"] == partner(seat) and trick[0]["card"]["rank"] == "A":
            return trumps
        return list(hand)
    # الخصم ماسك: دق وكبّر إن قدرت
    best_trump = [p["card"] for p in trick if p["card"]["suit"] == trump]
    if best_trump:
        top = max(strength(c, trump) for c in best_trump)
        higher = [c for c in trumps if strength(c, trump) > top]
        return higher or trumps
    return trumps


def trick_winner(trick, trump):
    led = trick[0]["card"]["suit"]
    def key(p):
        c = p["card"]
        if trump and c["suit"] == trump: return (2, strength(c, trump))
        if c["suit"] == led: return (1, strength(c, trump))
        return (0, 0)
    return max(trick, key=key)["seat"]


def round_points(abnat_opp, trump):
    """نقاط الخصم من أبناطه؛ المشتري ياخذ الباقي من ١٦/٢٦."""
    if trump:
        return max(0, min(16, int(abnat_opp / 10 + 0.5 - 1e-9) if abnat_opp % 10 != 5 else abnat_opp // 10))
    # صن: أقرب عشرة والخمسة تبقى، ثم /٥
    r = abnat_opp % 10
    rounded = abnat_opp if r == 5 else (abnat_opp - r if r < 5 else abnat_opp + (10 - r))
    return max(0, min(26, rounded // 5))


def score_round(buyer_team, trump, abnat, proj_pts, baloot_pts, tricks_won, mult=1, qahwa=False):
    """يرجع (نقاط [فريق0,فريق1], شرح). كبوت/خسارة/دبل حسب القوانين."""
    total = 16 if trump else 26
    opp = 1 - buyer_team
    # كبوت
    for t in (0, 1):
        if tricks_won[t] == 8:
            base = 25 if trump else 44
            pts = [0, 0]
            pts[t] = base + proj_pts[t] + baloot_pts[t]  # الكبوت لا يتضاعف
            return pts, f"كبوت! {base} + مشاريع"
    opp_pts = round_points(abnat[opp], trump)
    buyer_pts = total - opp_pts
    raw = [0, 0]; raw[buyer_team] = buyer_pts; raw[opp] = opp_pts
    tot = [raw[t] + proj_pts[t] + baloot_pts[t] for t in (0, 1)]
    buyer_wins = tot[buyer_team] > tot[opp] or (tot[buyer_team] == tot[opp] and abnat[buyer_team] > abnat[opp])
    if mult == 1 and not qahwa:
        if buyer_wins:
            return tot, "المشتري كسب"
        pts = [0, 0]; pts[opp] = total + proj_pts[0] + proj_pts[1] + baloot_pts[opp]
        return pts, "خسارة المشتري: النقاط والمشاريع للخصم"
    winner = buyer_team if buyer_wins else opp
    pts = [0, 0]
    pts[winner] = total * mult + (proj_pts[0] + proj_pts[1]) * 2 + baloot_pts[winner]
    return pts, f"مدبّلة ×{mult}: الفائز ياخذ الكل"


# ---------- الغرف ----------
def _code():
    while True:
        c = "".join(random.choices(string.ascii_uppercase + string.digits, k=5))
        if c not in ROOMS: return c

def _room(code):
    r = ROOMS.get((code or "").upper())
    if not r: raise HTTPException(404, "غرفة بلوت غير موجودة")
    return r

def _save(): _save_rooms("baloot", ROOMS)
def _err(m): raise HTTPException(400, m)

class CreateIn(BaseModel):
    name: str = Field(max_length=40)
    mode: str = "bots"  # bots | room | single | tutorial | normal | daily | tournament
    level: str = "normal"  # easy | normal | hard
    speed: str = "normal"  # slow | normal | fast
    public: bool = False
    table_name: str = Field(default="", max_length=40)
    target: int = 152
    token: str = Field(default="", max_length=64)
class JoinIn(BaseModel):
    code: str = Field(max_length=8); name: str = Field(max_length=40)
class NameIn(BaseModel):
    name: str = Field(max_length=40)
    paused: bool | None = None
    reason: str = Field(default="manual", max_length=40)
class BidIn(BaseModel):
    name: str = Field(max_length=40); action: str = Field(max_length=20); suit: str = ""
class PlayIn(BaseModel):
    name: str = Field(max_length=40); suit: str; rank: str
class ChatIn(BaseModel):
    name: str = Field(max_length=40); text: str = Field(max_length=80); to_seat: int = -1; scope: str = "table"; msg_id: str = Field(default="", max_length=64)
class SeatIn(BaseModel):
    name: str = Field(max_length=40); seat: int


def new_room(name, mode, level="normal", speed="normal", public=False, table_name="", target=152):
    seats = [name, None, None, None]
    if mode in ("bots", "single", "tutorial", "normal", "daily", "tournament"):
        pool = random.sample(BOT_POOL, 3)
        seats = [name, pool[1][0], pool[0][0], pool[2][0]]
    return {"code": _code(), "host": name, "mode": mode, "seats": seats,
            "bots": [False, mode != "room", mode != "room", mode != "room"], "level": level, "speed": speed,
            "public": bool(public), "table_name": table_name.strip() or ("طاولة " + name),
            "target": 0 if mode in ("single", "tutorial") else 76 if mode == "daily" else 228 if mode == "tournament" else target if target in (76, 152, 228) else 152,
            "created_at": time.time(), "ready": [False] * 4, "spectators": [], "gifts": [],
            "rematch": [], "presence": {},
            "phase": "lobby", "scores": [0, 0], "dealer": 3, "round_no": 0,
            "history": [], "chat": [], "paused": False, "pause_reasons": [], "pause_remaining": None, "g": None, "winner": None,
            "stats": {"rounds": 0, "projects": 0, "sakkah": [], "kaboot": 0, "sawa": 0, "doubles": 0}}


def bot_delay(room):
    # فرق محسوس بين السرعات: سريعة لحظية، عادية مريحة، هادئة متأنية
    lo, hi = {"slow": (1.1, 1.5), "normal": (0.45, 0.65), "fast": (0.12, 0.20)}.get(room.get("speed", "normal"), (0.45, 0.65))
    return random.uniform(lo, hi)

def trick_show_sec(room):
    return {"slow": 1.5, "normal": 1.1, "fast": 0.7}.get(room.get("speed", "normal"), 1.1)

def deal(room):
    deck = [card(s, r) for s in SUITS for r in RANKS]
    rng = random.Random(time.strftime("%Y-%m-%d") + str(room["round_no"])) if room.get("mode") == "daily" else random
    seed = str(random.getrandbits(128)) if room.get("mode") != "daily" else time.strftime("%Y-%m-%d") + str(room["round_no"])
    if room.get("mode") != "daily":
        rng = random.Random(seed); rng.shuffle(deck)
    else:
        rng.shuffle(deck)
    deck_hash = hashlib.sha256((seed + "|" + ",".join(cid(c) for c in deck)).encode()).hexdigest()
    room["dealer"] = (room["dealer"] + 1) % 4
    hands = [sort_hand(deck[i * 5:(i + 1) * 5]) for i in range(4)]
    room["g"] = {"hands": hands, "rest": deck[20:], "upcard": deck[20],
                 "phase": "bid1", "turn": (room["dealer"] + 1) % 4, "passes": 0, "bid_events": [],
                 "buyer": None, "trump": None, "sun": False, "bid_log": [],
                 "mult": 1, "closed": False, "qahwa": False, "double_stage": 0,
                 "trick": [], "leader": (room["dealer"] + 1) % 4, "tricks": [],
                 "abnat": [0, 0], "tricks_won": [0, 0], "projects": {}, "baloot": {},
                 "proj_revealed": False, "declared": [], "baloot_declared": [], "last_trick": None, "deadline": time.time() + turn_sec(room),
                 "bot_due": time.time() + bot_delay(room), "result": None, "sawa_by": None,
                 "deck_seed": seed, "deck_hash": deck_hash, "deck_order": [cid(c) for c in deck]}
    room["phase"] = "playing"
    room["paused"] = False; room["pause_reasons"] = []; room["pause_remaining"] = None
    room["round_no"] += 1


def finish_bidding(room, buyer, trump, sun, upcard_seat=None):
    g = room["g"]
    g["buyer"], g["trump"], g["sun"] = buyer, trump, sun
    upcard_seat = buyer if upcard_seat is None else upcard_seat
    g["upcard_seat"] = upcard_seat
    rest = g["rest"][1:]  # بعد ورقة المشترى ١١ ورقة: مستلم المكشوفة +٢ والباقون +٣
    g["hands"][upcard_seat].append(g["upcard"])
    idx = 0
    for seat in range(4):
        n = 2 if seat == upcard_seat else 3
        g["hands"][seat] += rest[idx:idx + n]; idx += n
    for seat in range(4):
        g["hands"][seat] = sort_hand(g["hands"][seat], trump)
        proj, bal = projects_for(g["hands"][seat], trump)
        g["projects"][str(seat)] = proj
        g["baloot"][str(seat)] = bal
    g["phase"] = "double"
    g["double_stage"] = 0
    g["turn"] = (buyer + 1) % 4  # خصم يبدأ الدبل
    g["deadline"] = time.time() + turn_sec(room)
    g["bot_due"] = time.time() + bot_delay(room)
    g["buyer_had_ace"] = any(c["rank"] == "A" for c in g["hands"][buyer])
    g["bid_log"].append(f"المشتري {room['seats'][buyer]}: {'صن' if sun else 'حكم ' + SUIT_AR[trump]}")


def bid_actions(room, seat):
    g = room["g"]
    if g["phase"] == "bid1":
        acts = ["بس"]
        if g["buyer"] is None: acts.append("حكم")
        acts.append("صن")
        if (seat in (room["dealer"], (room["dealer"] - 1) % 4) and g["upcard"]["rank"] != "A"
                and (g["buyer"] is None or team(g["buyer"]) != team(seat))):
            acts.append("أشكل")
        return acts
    if g["phase"] == "bid2":
        return ["بس", "صن"] if g["buyer"] is not None else ["بس", "صن", "حكم ثاني"]
    if g["phase"] == "double":
        return double_actions(room, seat)
    return []


def double_actions(room, seat):
    g = room["g"]
    buyer_team = team(g["buyer"])
    stage = g["double_stage"]
    if stage == 0 and team(seat) != buyer_team:
        if g["sun"] and not (room["scores"][buyer_team] > 100 and room["scores"][1 - buyer_team] <= 100):
            return ["بس"]
        return ["بس", "دبل", "دبل مقفول"] if not g["sun"] else ["بس", "دبل"]
    if stage == 1 and team(seat) == buyer_team:
        return ["بس"] if g["sun"] else ["بس", "ثري"]
    if stage == 2 and seat == g.get("doubler"):
        return ["بس", "فور", "فور مقفول"]
    if stage == 3 and team(seat) == buyer_team:
        return ["بس", "قهوة"]
    return ["بس"]


def apply_bid(room, seat, action, suit=""):
    g = room["g"]
    name = room["seats"][seat]
    label = action + (f" {SUIT_AR[suit]}" if action == "حكم ثاني" and suit in SUIT_AR else "")
    g.setdefault("bid_events", []).append({"seat": seat, "text": label, "at": time.time()})
    if g["phase"] in ("bid1", "bid2"):
        if action == "صن":
            g["bid_log"].append(f"{name}: صن")
            finish_bidding(room, seat, None, True); return
        if action == "أشكل":
            g["bid_log"].append(f"{name}: أشكل صن، والمكشوفة لخويه {room['seats'][partner(seat)]}")
            # القائل هو المشتري في الحساب والدبل، وخويه يستلم المكشوفة
            finish_bidding(room, seat, None, True, upcard_seat=partner(seat)); return
        if action == "حكم" and g["phase"] == "bid1":
            g["buyer"] = seat; g["trump"] = g["upcard"]["suit"]
            g["bid_log"].append(f"{name}: حكم {SUIT_AR[g['trump']]}")
            g["passes"] = 0
        elif action == "حكم ثاني" and g["phase"] == "bid2":
            if suit not in SUITS or suit == g["upcard"]["suit"]:
                _err("اختر نوع حكم غير نوع المشترى")
            g["buyer"] = seat; g["trump"] = suit
            g["bid_log"].append(f"{name}: حكم ثاني {SUIT_AR[suit]}")
            g["passes"] = 0
        elif action == "بس":
            g["bid_log"].append(f"{name}: بس")
            g["passes"] += 1
        else:
            _err("حركة شراء غير متاحة")
        # انتهاء المرحلة؟
        if g["buyer"] is not None and g["passes"] >= 3:
            finish_bidding(room, g["buyer"], g["trump"], False); return
        if g["buyer"] is not None and (seat + 1) % 4 == g["buyer"] and action == "بس":
            finish_bidding(room, g["buyer"], g["trump"], False); return
        if g["buyer"] is None and g["passes"] >= 4:
            if g["phase"] == "bid1":
                g["phase"] = "bid2"; g["passes"] = 0
                g["turn"] = (room["dealer"] + 1) % 4
                g["bid_log"].append("الدورة الثانية")
            else:
                deal(room)
                room["g"]["bid_events"].append({"seat": seat, "text": "ولا", "at": time.time()})
                room["g"]["bid_log"].append("ولا: توزيعة جديدة")
                return
        else:
            g["turn"] = (seat + 1) % 4
        g["deadline"] = time.time() + turn_sec(room); g["bot_due"] = time.time() + bot_delay(room)
        return
    if g["phase"] == "double":
        if action not in double_actions(room, seat):
            _err("هالحركة مو متاحة لك في مرحلة الدبل الحالية")
        stage = g["double_stage"]
        if action == "بس":
            start_play(room); return
        if action in ("دبل", "دبل مقفول") and stage == 0:
            g["mult"] = 2; g["closed"] = action.endswith("مقفول"); g["doubler"] = seat
            g["double_stage"] = 1; g["turn"] = g["buyer"]  # المشتري وحده يرد بثري
        elif action == "ثري" and stage == 1:
            g["mult"] = 3; g["closed"] = False; g["double_stage"] = 2; g["turn"] = g["doubler"]
        elif action in ("فور", "فور مقفول") and stage == 2:
            g["mult"] = 4; g["closed"] = g["closed"] or action.endswith("مقفول")
            g["double_stage"] = 3; g["turn"] = g["buyer"]
        elif action == "قهوة" and stage == 3:
            g["qahwa"] = True; g["closed"] = False; start_play(room); return
        else:
            _err("حركة دبل غير متاحة")
        g["bid_log"].append(f"{name}: {action}")
        g["deadline"] = time.time() + turn_sec(room); g["bot_due"] = time.time() + bot_delay(room)
        return
    _err("مو وقت شراء")


def start_play(room):
    g = room["g"]
    g["phase"] = "play"
    g["leader"] = (room["dealer"] + 1) % 4
    g["turn"] = g["leader"]
    g["deadline"] = time.time() + turn_sec(room); g["bot_due"] = time.time() + bot_delay(room)


def sawa_reason(room, seat):
    """سبب محدد لرفض السوا، أو None إذا كان متاحًا."""
    g = room.get("g")
    if not g or g["phase"] != "play":
        return "السوا وقت اللعب بس، بعد ما تخلص الشرية"
    if g["trick"]:
        return "الأكلة جارية: خلّصها أول ثم سوّا على دورك"
    if g["turn"] != seat:
        return f"مو دورك: الدور عند {room['seats'][g['turn']]}"
    if not g["hands"][seat]:
        return "ما باقي بيدك ورق"
    others = [(s2, c) for s2 in range(4) if s2 != seat for c in g["hands"][s2]]
    for c in g["hands"][seat]:
        for s2, o in others:
            if g["trump"] and o["suit"] == g["trump"] and c["suit"] != g["trump"]:
                return "لسه باقي حكم برا يدك يقدر يقصّك، السوا مو مضمون"
            if o["suit"] == c["suit"] and strength(o, g["trump"]) > strength(c, g["trump"]):
                return "لسه باقي ورق أقوى من يدك برا، السوا مو مضمون"
    return None

def can_sawa(room, seat):
    return seat is not None and sawa_reason(room, seat) is None

def apply_play(room, seat, c):
    g = room["g"]
    hand = g["hands"][seat]
    match = next((x for x in hand if x["suit"] == c["suit"] and x["rank"] == c["rank"]), None)
    if not match: _err("الورقة مو بيدك")
    legal = legal_cards(hand, g["trick"], g["trump"], seat, g["closed"])
    if match not in legal:
        _err("ورقة غير قانونية: العب من النوع المطلوب أو دق بالحكم")
    led = g["trick"][0]["card"]["suit"] if g["trick"] else match["suit"]
    had_led = any(x["suit"] == led for x in hand)
    hand.remove(match)
    g["trick"].append({"seat": seat, "card": match, "led": led, "had_led": had_led})
    if len(g["trick"]) == 1 and len(g["tricks"]) == 0:
        pass
    if len(g["trick"]) < 4:
        g["turn"] = (seat + 1) % 4
        g["deadline"] = time.time() + turn_sec(room); g["bot_due"] = time.time() + bot_delay(room) * 0.8
        return
    # اكتملت الأكلة: تبقى معروضة وتُبرز الفائزة، ثم تُجمع عند الحركة التالية/المهلة القصيرة
    win = trick_winner(g["trick"], g["trump"])
    pts = sum(points(p["card"], g["trump"]) for p in g["trick"])
    if len(g["tricks"]) == 7: pts += 10  # الأرض
    g["abnat"][team(win)] += pts
    g["tricks_won"][team(win)] += 1
    g["tricks"].append({"plays": list(g["trick"]), "winner": win, "points": pts})
    g["last_trick"] = g["tricks"][-1]; g["last_trick_until"] = time.time() + trick_show_sec(room)
    g["trick"] = []
    if len(g["tricks"]) == 1:
        g["proj_revealed"] = True
    if len(g["tricks"]) == 8:
        finish_round(room); return
    g["leader"] = win; g["turn"] = win
    g["deadline"] = time.time() + turn_sec(room); g["bot_due"] = max(time.time() + bot_delay(room), g["last_trick_until"] + bot_delay(room) * 0.5)


def qaid_review(room, seat, trick_index):
    """اعتراض قيد على أكلة: يتحقق من اتباع النوع والفائز والأبناط ويعيد حكمًا مفسّرًا."""
    g = room.get("g")
    if not g or not g.get("tricks"):
        _err("ما في أكلة مكتملة تعترض عليها بعد")
    if trick_index < 0 or trick_index >= len(g["tricks"]):
        _err("رقم الأكلة غير صحيح")
    t = g["tricks"][trick_index]
    plays = t["plays"]
    led = plays[0]["card"]["suit"]
    violations = []
    for p in plays[1:]:
        if p["card"]["suit"] != led and p.get("had_led"):
            violations.append(f"{room['seats'][p['seat']]} ما لعب من {SUIT_AR[led]} وكان عنده منه")
    real_winner = trick_winner(plays, g["trump"])
    pts = sum(points(p["card"], g["trump"]) for p in plays) + (10 if trick_index == 7 else 0)
    if real_winner != t["winner"]:
        violations.append(f"الفائز الصحيح {room['seats'][real_winner]} لا {room['seats'][t['winner']]}")
    if pts != t["points"]:
        violations.append(f"أبناط الأكلة الصحيحة {pts} لا {t['points']}")
    verdict = ("قيدك صحيح: " + "؛ ".join(violations)) if violations else \
        f"راجعنا الأكلة {trick_index + 1}: الكل لعب قانونيًا، الفائز {room['seats'][t['winner']]} والأبناط {t['points']} صحيحة، فلا قيد"
    entry = {"seat": seat, "name": room["seats"][seat], "trick": trick_index + 1,
             "verdict": verdict, "upheld": bool(violations), "at": time.time()}
    room.setdefault("qaid_log", []).append(entry)
    if g["phase"] == "play":
        g["deadline"] = max(g["deadline"], time.time() + 20)  # وقت للقراءة بلا خسارة دور
    return entry


def finish_round(room, sawa_seat=None):
    g = room["g"]
    if sawa_seat is not None:
        # السوا ياخذ باقي الأكلات وأبناطها
        rest = [c for s in range(4) for c in g["hands"][s]]
        pts = sum(points(c, g["trump"]) for c in rest) + 10
        g["abnat"][team(sawa_seat)] += pts
        g["tricks_won"][team(sawa_seat)] += 8 - len(g["tricks"])
        g["sawa_by"] = sawa_seat
        for s in range(4): g["hands"][s] = []
    # المشاريع: لفريق صاحب أقوى مشروع فقط
    declared = set(g.get("declared", []))
    best = None
    for seat in range(4):
        if seat not in declared: continue
        for p in g["projects"].get(str(seat), []):
            key = (p["rank_key"], p["top"], -((seat - room["dealer"] - 1) % 4))
            if best is None or key > best[0]: best = (key, team(seat))
    proj_pts = [0, 0]
    if best and g["tricks_won"][best[1]] > 0:
        for seat in range(4):
            if seat in declared and team(seat) == best[1]:
                proj_pts[best[1]] += sum(p["points"] for p in g["projects"].get(str(seat), []))
    baloot_pts = [0, 0]
    for seat in range(4):
        in_project = seat in declared and any(
            {cid(c) for c in p["cards"]} >= {g["trump"] + "K", g["trump"] + "Q"}
            for p in g["projects"].get(str(seat), [])) if g["trump"] else False
        if g["baloot"].get(str(seat)) and (seat in g.get("baloot_declared", []) or in_project):
            baloot_pts[team(seat)] += 2
    pts, why = score_round(team(g["buyer"]), g["trump"], g["abnat"], proj_pts,
                           baloot_pts, g["tricks_won"], g["mult"], g["qahwa"])
    if (g["sun"] and g["buyer"] == (room["dealer"] + 1) % 4 and g.get("buyer_had_ace")
            and g["tricks_won"][team(g["buyer"])] == 0):
        pts = [0, 0]; pts[1 - team(g["buyer"])] = 88 + proj_pts[1 - team(g["buyer"])]
        why = "كبوت معكوس: ٨٨ + مشاريع"
    room["scores"] = [room["scores"][t] + pts[t] for t in (0, 1)]
    room["stats"]["rounds"] += 0 if room.get("mode") == "tutorial" else 1
    room["stats"]["projects"] += sum(len(v) for v in g["projects"].values())
    if 8 in g["tricks_won"]: room["stats"]["kaboot"] = room["stats"].get("kaboot", 0) + 1
    if sawa_seat is not None: room["stats"]["sawa"] = room["stats"].get("sawa", 0) + 1
    if g["mult"] > 1: room["stats"]["doubles"] = room["stats"].get("doubles", 0) + 1
    if sawa_seat is not None:
        why = f"سوا من {room['seats'][sawa_seat]}: أخذ باقي الأكلات · " + why
    g["result"] = {"points": pts, "why": why, "sawa_by": sawa_seat, "abnat": list(g["abnat"]),
                   "proj": proj_pts, "baloot": baloot_pts, "scores": list(room["scores"]),
                   "buyer": g["buyer"], "sun": g["sun"], "trump": g["trump"], "mult": g["mult"]}
    room["history"].append({"round": room["round_no"], "points": pts,
                            "scores": list(room["scores"]), "why": why,
                            "kind": "صن" if g["sun"] else "حكم " + SUIT_AR[g["trump"]]})
    if not g.get("profile_recorded") and room.get("mode") != "tutorial":
        g["profile_recorded"] = True
        for seat, pname in enumerate(room["seats"]):
            if not pname or room["bots"][seat]: continue
            pr = _profile(pname); won_round = pts[team(seat)] > pts[1-team(seat)]
            pr["rounds"] += 1
            declared_projects = len(g["projects"].get(str(seat), [])) if seat in declared else 0
            pr["projects"] += declared_projects
            if declared_projects: _mission_event(pname, "project")
            if seat in g.get("baloot_declared", []):
                pr["baloot"] += 1; _mission_event(pname, "baloot")
            if won_round:
                pr["round_wins"] += 1; pr["round_streak"] += 1
                pr["best_round_streak"] = max(pr["best_round_streak"], pr["round_streak"])
                _mission_event(pname, "win")
                if pr["round_streak"] >= 2: _mission_event(pname, "streak")
                if g["sun"]: pr["sun_wins"] += 1; _mission_event(pname, "sun")
                else: pr["trump_wins"] += 1; _mission_event(pname, "trump")
                if g["mult"] > 1: pr["doubles_won"] += 1; _mission_event(pname, "double")
                if g["tricks_won"][team(seat)] == 8:
                    pr["kaboot"] += 1; _mission_event(pname, "kaboot")
            else:
                pr["round_streak"] = 0
            if sawa_seat == seat:
                pr["sawa"] += 1; _mission_event(pname, "sawa")
        _save_rooms("baloot_profiles", PROFILES)
    g["phase"] = "round_end"
    if g["qahwa"]:
        room["winner"] = team(g["buyer"]) if pts[team(g["buyer"])] > 0 else 1 - team(g["buyer"])
        room["phase"] = "finished"; room["stats"].setdefault("sakkah", []).append(list(room["scores"]))
    elif room["mode"] in ("single", "tutorial") or max(room["scores"]) >= room.get("target", TARGET):
        room["winner"] = 0 if room["scores"][0] >= room["scores"][1] else 1
        room["phase"] = "finished"


# ---------- البوت ----------
def hand_power(hand, trump):
    return sum(points(c, trump) for c in hand) + sum(6 for c in hand if trump and c["suit"] == trump)

def seen_cards(room):
    g = room["g"]
    return [p["card"] for t in g["tricks"] for p in t["plays"]] + [p["card"] for p in g["trick"]]

def bot_bid(room, seat):
    g = room["g"]; acts = bid_actions(room, seat); hand = g["hands"][seat]
    level = room.get("level", "normal")
    proj, bal = projects_for(hand + [g["upcard"]], g["upcard"]["suit"])
    if g["phase"] == "double":
        power = hand_power(hand, g["trump"]) + sum(p["points"] for p in g["projects"].get(str(seat), []))
        threshold = {"easy": 76, "normal": 58, "hard": 48}.get(level, 58)
        if "دبل" in acts and power > threshold and random.random() < (0.2 if level == "easy" else 0.7 if level == "normal" else 0.92):
            return ("دبل مقفول" if "دبل مقفول" in acts and level == "hard" and power > 66 else "دبل"), ""
        if "ثري" in acts and power > threshold + 8: return "ثري", ""
        if "فور" in acts and power > threshold + 14: return "فور", ""
        return "بس", ""
    sun_power = sum(points(c, None) for c in hand) + sum(5 for c in hand if c["rank"] == "A") + sum(2 for c in hand if c["rank"] == "10")
    sun_need = {"easy": 44, "normal": 34, "hard": 29}.get(level, 34)
    if "أشكل" in acts and sun_power >= sun_need + 6 and level != "easy": return "أشكل", ""
    if "صن" in acts and sun_power >= sun_need: return "صن", ""
    if g["phase"] == "bid1" and "حكم" in acts:
        t = g["upcard"]["suit"]; mine = [c for c in hand if c["suit"] == t]
        power = sum(points(c, t) for c in mine) + len(mine) * 4 + sum(p["points"] for p in proj)
        need = {"easy": 40, "normal": 27, "hard": 21}.get(level, 27)
        if power >= need and random.random() < (0.45 if level == "easy" else 0.9 if level == "normal" else 1.0): return "حكم", ""
    if g["phase"] == "bid2" and "حكم ثاني" in acts:
        best = None
        for suit in SUITS:
            if suit == g["upcard"]["suit"]: continue
            mine = [c for c in hand if c["suit"] == suit]
            power = sum(points(c, suit) for c in mine) + len(mine) * 4
            if best is None or power > best[0]: best = (power, suit)
        if best and best[0] >= {"easy": 44, "normal": 31, "hard": 25}.get(level, 31): return "حكم ثاني", best[1]
    return "بس", ""

def bot_play(room, seat):
    g = room["g"]; trump = g["trump"]; level = room.get("level", "normal")
    legal = legal_cards(g["hands"][seat], g["trick"], trump, seat, g["closed"])
    if level == "easy" and random.random() < 0.5:
        return random.choice(legal)
    seen = seen_cards(room)
    def is_master(c):
        # أعلى ورقة باقية من نوعها (مع حساب الحكم)
        return not any(o["suit"] == c["suit"] and strength(o, trump) > strength(c, trump)
                       and o not in g["hands"][seat] and o not in seen for o in
                       [card(s, r) for s in SUITS for r in RANKS])
    if not g["trick"]:
        masters = [c for c in legal if is_master(c) and points(c, trump) >= 10]
        if masters: return max(masters, key=lambda c: points(c, trump))
        # إشارة للخوي: ابدأ بحكم صغير إذا خويك المشتري، وإلا نوع طويل
        if trump and g["buyer"] == partner(seat):
            small_trump = [c for c in legal if c["suit"] == trump and points(c, trump) == 0]
            if small_trump and level == "hard": return small_trump[0]
        by_suit = {}
        for c in legal: by_suit.setdefault(c["suit"], []).append(c)
        longest = max(by_suit.values(), key=len)
        return max(longest, key=lambda c: (strength(c, trump), points(c, trump)))
    win = trick_winner(g["trick"], trump)
    trick_pts = sum(points(p["card"], trump) for p in g["trick"])
    last = len(g["trick"]) == 3
    if team(win) == team(seat):
        # خويك ماسك: غذّه بورقة ثقيلة إذا الأكلة مضمونة وآخر، وإلا خفيف
        if last: return max(legal, key=lambda c: points(c, trump))
        return min(legal, key=lambda c: (points(c, trump), strength(c, trump)))
    winning = [c for c in legal if trick_winner(g["trick"] + [{"seat": seat, "card": c}], trump) == seat]
    if winning and (trick_pts >= 8 or last or level == "hard"):
        return min(winning, key=lambda c: (points(c, trump), strength(c, trump)))
    # لا تحرق ورقة ثقيلة على أكلة رخيصة
    return min(legal, key=lambda c: (points(c, trump), strength(c, trump)))

def advance(room):
    for _ in range(16):
        if not _advance_once(room):
            break

def _advance_once(room):
    if room["phase"] != "playing" or room.get("paused") or not room.get("g"):
        return False
    g = room["g"]
    if g.get("last_trick") and time.time() > g.get("last_trick_until", 0) and g["phase"] == "play":
        g["last_trick"] = None
    if g["phase"] in ("round_end",):
        return False
    now = time.time()
    seat = g["turn"]
    if room["bots"][seat] and now >= g.get("bot_due", 0):
        overdue = now - g.get("bot_due", now) > 3  # رجوع بعد غياب: لحّق بلا تعليق
        if g["phase"] in ("bid1", "bid2", "double"):
            action, suit = bot_bid(room, seat)
            apply_bid(room, seat, action, suit)
        elif g["phase"] == "play":
            if len(g["tricks"]) == 0 and g["projects"].get(str(seat)) and seat not in g.setdefault("declared", []):
                g["declared"].append(seat)
            if g["baloot"].get(str(seat)) and seat not in g.setdefault("baloot_declared", []):
                g["baloot_declared"].append(seat)
            if can_sawa(room, seat):
                finish_round(room, sawa_seat=seat)
            else:
                apply_play(room, seat, bot_play(room, seat))
        if overdue and room.get("g"): room["g"]["bot_due"] = time.time()
        _save(); return True
    if now >= g.get("deadline", now + 1):
        # غياب: إكمال هادئ قانوني
        if g["phase"] in ("bid1", "bid2", "double"):
            apply_bid(room, seat, "بس")
        elif g["phase"] == "play":
            legal = legal_cards(g["hands"][seat], g["trick"], g["trump"], seat, g["closed"])
            if legal:
                apply_play(room, seat, min(legal, key=lambda c: points(c, g["trump"])))
        _save(); return True
    return False


def hint(room, seat):
    g = room.get("g")
    if not g: return "اختر نمطك وابدأ، وخويك مقابلّك دائمًا."
    hand = g["hands"][seat]
    if g["phase"] in ("bid1", "bid2"):
        aces = sum(1 for c in hand if c["rank"] == "A"); tens = sum(1 for c in hand if c["rank"] == "10")
        t = g["upcard"]["suit"]; trumps = [c for c in hand if c["suit"] == t]
        proj, bal = projects_for(hand + [g["upcard"]], t)
        lap = "اللفة الأولى" if g["phase"] == "bid1" else "اللفة الثانية"
        turn = "دورك والقرار عندك الحين" if g["turn"] == seat else f"الدور والقرار عند {room['seats'][g['turn']]}"
        bought = f" المشتري الحالي {room['seats'][g['buyer']]} حكم {SUIT_AR[g['trump']]}." if g["buyer"] is not None else ""
        return f"{lap} · {turn}: عندك {aces} إكة و{tens} عشرة و{len(trumps)} من {SUIT_AR[t]}" + (f" ومشروع محتمل {proj[0]['name']}" if proj else "") + f".{bought} الصن للإكك، والحكم لولد/تسعة أو طول النوع."
    if g["phase"] == "double":
        stage_txt = ["الخصم يقرر الدبل", "المشتري يرد بثري أو يقبل", "المدبّل يرد بفور أو يقبل", "المشتري يقرر القهوة أو يقبل"][g.get("double_stage", 0)]
        mine = sum(p["points"] for p in g["projects"].get(str(seat), []))
        turn = "دورك والقرار عندك" if g["turn"] == seat else f"الدور والقرار عند {room['seats'][g['turn']]}"
        return f"الدبل ×{g['mult']} · {stage_txt} · {turn}: المشتري {room['seats'][g['buyer']]} {'صن' if g['sun'] else 'حكم ' + SUIT_AR[g['trump']]}، ومشاريعك {mine} نقطة. لا ترفع إلا ويدك تستاهل."
    if g["phase"] == "round_end":
        r = g.get("result") or {}; return f"انتهت الجولة: {r.get('why','')}، النقاط {r.get('points',[0,0])}. راجع القيد قبل الجولة التالية."
    if g["phase"] == "play":
        if g["turn"] != seat:
            win = trick_winner(g["trick"], g["trump"]) if g["trick"] else None
            return f"الدور عند {room['seats'][g['turn']]}" + (f"، والماسك الحين {room['seats'][win]}" if win is not None else "") + ". جهّز ورقتك وراقب الحكم الرايح."
        c = bot_play(room, seat); win = trick_winner(g["trick"], g["trump"]) if g["trick"] else None
        if not g["trick"]: why = "ابدأ بورقة ماسكة أو نوع طويل، ولا تحرق حكمك بدري"
        elif team(win) == team(seat): why = "خويك ماسك الأكلة، غذّه إذا مضمونة أو احفظ الثقيل"
        else: why = "اكسب بأرخص ورقة ممكنة، ولا تحرق ثقيلًا على أكلة رخيصة"
        proj = g["projects"].get(str(seat), [])
        extra = f" مشروعك {proj[0]['name']} أعلنه قبل أول ورقة." if proj and not g["tricks"] and seat not in g.get("declared", []) else ""
        return f"المقترحة {c['rank']}{c['suit']}: {why}.{extra}"
    return "راقب الشراء والمشاريع المعلنة، وخويك مقابلّك."

def _profile(name):
    pr = PROFILES.setdefault(name, {"name": name, "played": 0, "won": 0, "rounds": 0,
        "projects": 0, "kaboot": 0, "sawa": 0, "rating": 1000, "streak": 0,
        "best_streak": 0, "gifts": 0, "daily": "", "last": 0})
    for k, v in {"gifts_sent": 0, "gifts_received": pr.get("gifts", 0), "doubles_won": 0,
                 "sun_wins": 0, "trump_wins": 0, "baloot": 0, "round_wins": 0,
                 "round_streak": 0, "best_round_streak": 0, "mission_date": "",
                 "mission_counts": {}}.items():
        pr.setdefault(k, v)
    return pr

def _mission_event(name, event, amount=1):
    if not name: return
    pr = _profile(name); today = time.strftime("%Y-%m-%d")
    if pr.get("mission_date") != today:
        pr["mission_date"] = today; pr["mission_counts"] = {}
    pr["mission_counts"][event] = pr["mission_counts"].get(event, 0) + amount
    life = pr.setdefault("lifetime", {})
    life[event] = life.get(event, 0) + amount
    _save_rooms("baloot_profiles", PROFILES)

def _missions_view(pr):
    counts = pr.get("mission_counts", {}) if pr.get("mission_date") == time.strftime("%Y-%m-%d") else {}
    return [{**m, "progress": min(1, counts.get(m["id"], 0)), "target": 1,
             "done": counts.get(m["id"], 0) >= 1} for m in MISSIONS]

def _badges_view(pr):
    checks = [pr.get("played",0)>=1, pr.get("played",0)>=3, pr.get("won",0)>=1, pr.get("won",0)>=5,
              pr.get("projects",0)>=5, pr.get("kaboot",0)>=1, pr.get("sawa",0)>=1, pr.get("doubles_won",0)>=1,
              bool(pr.get("daily")), pr.get("lifetime",{}).get("friend",0)>=1, pr.get("rating",1000)>=1050,
              pr.get("best_streak",0)>=3, pr.get("sun_wins",0)>=1, pr.get("trump_wins",0)>=1,
              pr.get("baloot",0)>=1, pr.get("lifetime",{}).get("qaid",0)>=1,
              pr.get("lifetime",{}).get("public",0)>=1, pr.get("lifetime",{}).get("rematch",0)>=1,
              pr.get("won",0)>=3, pr.get("trump_wins",0)>=3, pr.get("rounds",0)>=10, pr.get("round_wins",0)>=5,
              pr.get("played",0)>=10, pr.get("lifetime",{}).get("qaid",0)>=3]
    return [b for b, ok in zip(BADGES, checks) if ok]

def _profile_view(name):
    pr = dict(_profile(name)); pr["level"] = 1 + pr.get("played", 0) // 3
    pr["missions"] = _missions_view(pr); pr["badges"] = _badges_view(pr)
    pr["gifts"] = pr.get("gifts_received", 0)
    return pr

def _record_profiles(room):
    if room.get("recorded") or room.get("mode") in ("tutorial", "single"): return
    room["recorded"] = True
    for seat, name in enumerate(room["seats"]):
        if not name or room["bots"][seat]: continue
        pr = _profile(name); won = room["winner"] == team(seat)
        pr["played"] += 1; pr["won"] += 1 if won else 0
        pr["streak"] = pr["streak"] + 1 if won else 0
        pr["best_streak"] = max(pr["best_streak"], pr["streak"])
        if room["mode"] != "bots":  # الودية للتجربة بلا تصنيف، والباقي مصنّف
            pr["rating"] = max(100, pr["rating"] + (18 if won else -12))
        if room["mode"] == "daily":
            pr["daily"] = time.strftime("%Y-%m-%d"); _mission_event(name, "daily")
        if room.get("public") or room["mode"] == "tournament": _mission_event(name, "public")
        pr["last"] = time.time()
    _save_rooms("baloot_profiles", PROFILES)

def leaderboard(limit=20):
    rows = sorted([x for x in PROFILES.values() if x.get("played",0)>0], key=lambda x: (x.get("rating", 1000), x.get("won", 0), x.get("played",0)), reverse=True)
    return [{**r, "level": 1 + r.get("played", 0) // 3} for r in rows[:limit]]

def public_tables():
    now = time.time(); out = []
    for room in ROOMS.values():
        if not room.get("public") or room["phase"] == "finished": continue
        if now - room.get("created_at", now) > 86400: continue
        out.append({"code": room["code"], "table_name": room.get("table_name", "طاولة بلوت"),
                    "host": room["host"], "seats": room["seats"], "bots": room["bots"],
                    "phase": room["phase"], "scores": room["scores"], "mode": room["mode"],
                    "level": room.get("level", "normal"), "speed": room.get("speed", "normal"), "target": room.get("target", TARGET),
                    "spectators": len(room.get("spectators", []))})
    return sorted(out, key=lambda x: x["phase"] != "lobby")[:30]

def state(room, name=""):
    advance(room)
    if room["phase"] == "finished": _record_profiles(room)
    if name: room.setdefault("presence", {})[name] = time.time()
    g = room.get("g")
    my_seat = room["seats"].index(name) if name in room["seats"] else None
    data = {"code": room["code"], "host": room["host"], "mode": room["mode"],
            "seats": room["seats"], "bots": room["bots"], "phase": room["phase"],
            "scores": room["scores"], "dealer": room["dealer"], "round_no": room["round_no"],
            "history": room["history"], "chat": [c for c in room["chat"] if c.get("scope","table")=="table" or my_seat is not None and c.get("seat") in (my_seat, partner(my_seat))][-20:], "paused": room["paused"],
            "winner": room["winner"], "my_seat": my_seat, "target": room.get("target", TARGET),
            "public": room.get("public", False), "table_name": room.get("table_name", "طاولة بلوت"),
            "ready": room.get("ready", [False] * 4), "spectators": room.get("spectators", []),
            "gifts": room.get("gifts", [])[-12:], "rematch": room.get("rematch", []), "pause_reasons": room.get("pause_reasons", []),
            "presence": room.get("presence", {}), "server_now": time.time(),
            "quick": QUICK, "emotes": EMOTES, "missions": MISSIONS, "badges": BADGES,
            "bot_styles": {n: st for n, st in BOT_POOL}, "gift_options": GIFTS, "stats": room["stats"], "level": room.get("level","normal"), "speed": room.get("speed","normal")}
    if g:
        data["g"] = {
            "phase": g["phase"], "turn": g["turn"], "upcard": g["upcard"] if g["phase"] in ("bid1", "bid2") else None,
            "buyer": g["buyer"], "upcard_seat": g.get("upcard_seat", g["buyer"]), "trump": g["trump"], "sun": g["sun"], "mult": g["mult"], "double_stage": g.get("double_stage", 0),
            "closed": g["closed"], "qahwa": g["qahwa"], "bid_log": g["bid_log"][-10:], "bid_events": g.get("bid_events", [])[-12:],
            "trick": g["trick"], "last_trick": g["last_trick"], "tricks": g["tricks"],
            "abnat": g["abnat"], "tricks_won": g["tricks_won"], "result": g["result"], "sawa_by": g.get("sawa_by"),
            "seconds_left": max(0, round(g["deadline"] - time.time())), "turn_sec": turn_sec(room),
            "hand_counts": [len(h) for h in g["hands"]],
            "my_hand": sort_hand(g["hands"][my_seat], g["trump"]) if my_seat is not None else [],
            "legal": [cid(c) for c in legal_cards(g["hands"][my_seat], g["trick"], g["trump"], my_seat, g["closed"])]
                     if my_seat is not None and g["phase"] == "play" and g["turn"] == my_seat else [],
            "bid_actions": bid_actions(room, my_seat) if my_seat is not None and g["turn"] == my_seat else [],
            "can_sawa": can_sawa(room, my_seat) if my_seat is not None else False,
            "sawa_reason": sawa_reason(room, my_seat) if my_seat is not None else "أنت مشاهد",
            "qaid_log": room.get("qaid_log", [])[-8:],
            # لا تُكشف مشاريع الخصوم/الشريك إلا إذا أُعلنت وحان وقت كشفها
            "projects": {s: [{"name": p["name"], "points": p["points"]} for p in v]
                         for s, v in g["projects"].items() if int(s) in g.get("declared", [])}
                        if g["proj_revealed"] or g["phase"] == "round_end" else {},
            "baloot_seats": [s for s in g.get("baloot_declared", [])] if g["proj_revealed"] or g["phase"] == "round_end" else [],
            "my_projects": [{"name": p["name"], "points": p["points"], "cards": p.get("cards", [])} for p in g["projects"].get(str(my_seat), [])] if my_seat is not None else [],
            "my_baloot": bool(g["baloot"].get(str(my_seat))) if my_seat is not None else False,
            "declared": g.get("declared", []) if (g["proj_revealed"] or g["phase"] == "round_end") else ([my_seat] if my_seat in g.get("declared", []) else []),
            "baloot_declared": g.get("baloot_declared", []) if (g["proj_revealed"] or g["phase"] == "round_end") else ([my_seat] if my_seat in g.get("baloot_declared", []) else []),
            # إعلان «مشروع» فقط بلا كشف النوع حتى وقت الكشف/نهاية الجولة
            "project_announcements": [{"seat": int(s), "name": room["seats"][int(s)], "types": [p["name"] for p in v] if (g["proj_revealed"] or g["phase"] == "round_end") else []} for s, v in g["projects"].items() if int(s) in g.get("declared", [])] + ([{"seat": s, "name": room["seats"][s], "types": ["بلوت"] if (g["proj_revealed"] or g["phase"] == "round_end") else []} for s in g.get("baloot_declared", [])]),
            "can_declare": bool(my_seat is not None and g["phase"] == "play" and len(g["tricks"]) == 0
                                and my_seat not in g.get("declared", []) and (g["projects"].get(str(my_seat)) or g["baloot"].get(str(my_seat)))),
            "deck_hash": g.get("deck_hash", ""),
            "deck_proof": ({"seed": g.get("deck_seed")} if g["phase"] == "round_end" else None),
            "can_kawesh": bool(my_seat is not None and g["phase"] in ("bid1", "bid2")
                               and all(c["rank"] in ("7", "8", "9") for c in g["hands"][my_seat])),
        }
    return data


@router.post("/baloot/create")
@router.post("/api/baloot/create")
async def create(body: CreateIn):
    name = body.name.strip()
    if not name: _err("اكتب اسمك أول")
    mode = body.mode if body.mode in ("bots", "room", "single", "tutorial", "normal", "daily", "tournament") else "bots"
    level = body.level if body.level in ("easy", "normal", "hard") else "normal"
    speed = body.speed if body.speed in ("slow", "normal", "fast") else "normal"
    if body.token:
        for r in ROOMS.values():
            if r.get("client_token") == body.token and r["host"] == name:
                return {"success": True, "data": state(r, name)}  # إعادة إرسال لا تنشئ طاولة ثانية
    room = new_room(name, mode, level, speed, body.public, body.table_name, body.target)
    room["client_token"] = body.token
    ROOMS[room["code"]] = room
    if mode in ("bots", "single", "tutorial", "normal", "daily", "tournament"): deal(room)
    _save()
    return {"success": True, "data": state(room, name)}

@router.post("/baloot/join")
@router.post("/api/baloot/join")
async def join(body: JoinIn):
    room = _room(body.code); name = body.name.strip()
    if not name: _err("اكتب اسمك أول")
    if name not in room["seats"]:
        empty = [i for i, s in enumerate(room["seats"]) if not s]
        if room["phase"] == "lobby" and empty:
            host_seat = room["seats"].index(room["host"]) if room["host"] in room["seats"] else 0
            preferred = [(host_seat + 2) % 4, (host_seat + 1) % 4, (host_seat + 3) % 4, host_seat]
            seat = next(i for i in preferred if i in empty)  # أول صديق يجلس شريكًا للمضيف
            room["seats"][seat] = name; room["bots"][seat] = False
            _mission_event(name, "friend")
        elif name not in room.setdefault("spectators", []):
            room["spectators"].append(name)  # مشاهدة بلا كشف يد أحد
        _save()
    return {"success": True, "data": state(room, name)}

@router.get("/baloot/{code}/state")
@router.get("/api/baloot/{code}/state")
async def get_state(code: str, name: str = ""):
    return {"success": True, "data": state(_room(code), name.strip())}

def _seat(room, name):
    if name not in room["seats"]: raise HTTPException(403, "أنت مو على الطاولة")
    return room["seats"].index(name)

@router.post("/baloot/{code}/seat")
@router.post("/api/baloot/{code}/seat")
async def choose_seat(code: str, body: SeatIn):
    room = _room(code); me = _seat(room, body.name.strip())
    if room["phase"] != "lobby": _err("اختيار الشريك قبل البدء بس")
    if body.seat not in range(4): _err("مقعد غير صحيح")
    if body.seat != me and room["seats"][body.seat] and not room["bots"][body.seat]:
        _err("المقعد مشغول بلاعب، اختر مقعدًا فارغًا أو بوتًا")
    room["seats"][me], room["seats"][body.seat] = room["seats"][body.seat], room["seats"][me]
    room["bots"][me], room["bots"][body.seat] = room["bots"][body.seat], room["bots"][me]
    room.setdefault("ready", [False] * 4)[me] = False
    room["ready"][body.seat] = False
    _save(); return {"success": True, "data": state(room, body.name.strip())}

@router.post("/baloot/{code}/fill")
@router.post("/api/baloot/{code}/fill")
async def fill_bots(code: str, body: NameIn):
    room = _room(code)
    if body.name.strip() != room["host"]: raise HTTPException(403, "المضيف بس")
    used = {s for s in room["seats"] if s}
    pool = [n for n, _ in BOT_POOL if n not in used]
    random.shuffle(pool)
    for i, s in enumerate(room["seats"]):
        if not s:
            room["seats"][i] = pool.pop() if pool else f"بوت {i + 1}"; room["bots"][i] = True
    _save(); return {"success": True, "data": state(room, body.name.strip())}

@router.post("/baloot/{code}/start")
@router.post("/api/baloot/{code}/start")
async def start(code: str, body: NameIn):
    room = _room(code)
    if body.name.strip() != room["host"]: raise HTTPException(403, "المضيف بس يبدأ")
    if room["phase"] == "playing" and room.get("g") and room["g"]["phase"] != "round_end":
        return {"success": True, "data": state(room, body.name.strip())}  # ضغطة مكررة لا تخرب الجولة
    if any(not s for s in room["seats"]): _err("في مقعد فارغ: ادعُ أصدقاءك أو عبّه ببوت")
    if room["phase"] == "finished":
        room["scores"] = [0, 0]; room["history"] = []; room["winner"] = None; room["round_no"] = 0
    deal(room); _save()
    return {"success": True, "data": state(room, body.name.strip())}

@router.post("/baloot/{code}/bid")
@router.post("/api/baloot/{code}/bid")
async def bid(code: str, body: BidIn):
    room = _room(code); seat = _seat(room, body.name.strip()); advance(room)
    g = room["g"]
    if not g or g["turn"] != seat: _err("مو دورك")
    if body.action not in bid_actions(room, seat): _err("هالحركة مو متاحة لك الحين")
    apply_bid(room, seat, body.action, body.suit); _save()
    return {"success": True, "data": state(room, body.name.strip())}

@router.post("/baloot/{code}/play")
@router.post("/api/baloot/{code}/play")
async def play(code: str, body: PlayIn):
    room = _room(code); seat = _seat(room, body.name.strip()); advance(room)
    g = room["g"]
    if not g or g["phase"] != "play" or g["turn"] != seat: _err("مو دورك")
    apply_play(room, seat, card(body.suit, body.rank)); _save()
    return {"success": True, "data": state(room, body.name.strip())}

@router.post("/baloot/{code}/sawa")
@router.post("/api/baloot/{code}/sawa")
async def sawa(code: str, body: NameIn):
    room = _room(code); seat = _seat(room, body.name.strip())
    reason = sawa_reason(room, seat)
    if reason: _err(reason)
    finish_round(room, sawa_seat=seat); _save()
    return {"success": True, "data": state(room, body.name.strip())}

@router.post("/baloot/{code}/next")
@router.post("/api/baloot/{code}/next")
async def next_round(code: str, body: NameIn):
    room = _room(code); _seat(room, body.name.strip())
    if room["phase"] == "finished": _err("انتهت الصكة")
    if not room["g"] or room["g"]["phase"] != "round_end": _err("خلّصوا الجولة أول")
    deal(room); _save()
    return {"success": True, "data": state(room, body.name.strip())}

def set_paused(room, paused, reason):
    reasons = room.setdefault("pause_reasons", [])
    was = bool(reasons)
    if paused and reason not in reasons: reasons.append(reason)
    if not paused and reason in reasons: reasons.remove(reason)
    room["paused"] = bool(reasons)
    g = room.get("g")
    if g and room["paused"] and not was:
        room["pause_remaining"] = [max(0, g.get("deadline", time.time()) - time.time()),
                                   max(0, g.get("bot_due", time.time()) - time.time())]
    if g and was and not room["paused"]:
        left, bot_left = room.get("pause_remaining") or [turn_sec(room), bot_delay(room)]
        g["deadline"] = time.time() + max(3, left); g["bot_due"] = time.time() + max(0.25, bot_left)
        room["pause_remaining"] = None

@router.post("/baloot/{code}/pause")
@router.post("/api/baloot/{code}/pause")
async def pause(code: str, body: NameIn):
    room = _room(code); _seat(room, body.name.strip())
    reason = (body.reason or "manual")[:40]
    target = (reason not in room.get("pause_reasons", [])) if body.paused is None else body.paused
    set_paused(room, target, reason)
    _save(); return {"success": True, "data": state(room, body.name.strip())}

@router.post("/baloot/{code}/leave")
@router.post("/api/baloot/{code}/leave")
async def leave(code: str, body: NameIn):
    room = _room(code); name = body.name.strip()
    if name in room.get("spectators", []):
        room["spectators"].remove(name)
    elif name in room["seats"]:
        seat = room["seats"].index(name)
        room.get("presence", {}).pop(name, None)
        room["pause_reasons"] = [r for r in room.get("pause_reasons", []) if not r.endswith(":" + name)]
        room["paused"] = bool(room["pause_reasons"])
        if not room["paused"] and room.get("pause_remaining") and room.get("g"):
            left, bot_left = room["pause_remaining"]
            room["g"]["deadline"] = time.time() + max(3, left); room["g"]["bot_due"] = time.time() + max(0.25, bot_left)
            room["pause_remaining"] = None
        room.setdefault("ready", [False] * 4)[seat] = False
        if room["phase"] == "lobby":
            room["seats"][seat] = None; room["bots"][seat] = False
        else:
            # يكمل بوت مكانه حتى لا تعلق الصكة على الشلة
            room["seats"][seat] = f"{name} (بوت)"; room["bots"][seat] = True
            if room.get("g"): room["g"]["bot_due"] = time.time() + 0.4
        if room["host"] == name:
            humans = [s for i, s in enumerate(room["seats"]) if s and not room["bots"][i]]
            room["host"] = humans[0] if humans else (next((s for s in room["seats"] if s), name))
    else:
        raise HTTPException(403, "أنت مو على الطاولة")
    _save(); data = state(room, ""); data["left"] = True; data["my_seat"] = None
    return {"success": True, "data": data}

@router.post("/baloot/{code}/chat")
@router.post("/api/baloot/{code}/chat")
async def chat(code: str, body: ChatIn):
    room = _room(code); seat = _seat(room, body.name.strip())
    text = " ".join(body.text.strip().split())[:80]
    if not text: _err("اكتب رسالة")
    g = room.get("g")
    if g and g["phase"] in ("bid1", "bid2", "double", "play"):
        import re as _re
        signal = _re.search(r"(سرا|خمسين|مية|أربعمية|بلوت|مشروع).{0,10}(عندي|معي|لي)|"
                            r"(عندي|معي).{0,10}(سرا|خمسين|مية|أربعمية|بلوت|مشروع|حكم|صن)|"
                            r"(ولد|تسعة|شايب|بنت|إكة|عشرة).{0,10}(الحكم|عندي|معي)|"
                            r"(معي|عندي).{0,10}(ولد|تسعة|شايب|بنت|إكة|عشرة)|"
                            r"(غذّ?ني|غذّ? خوي|احفظ الحكم|دقّ?ها|قصّ?ها|العب إكتك|عشرتك|يدي (قوية|خفيفة|نار)|"
                            r"ما عندي (حكم|شي|نوع)|أول بأول|ثاني على طول|مشروعك قوي|القيد عندي)", text)
        if signal:
            _err("ممنوع الإشارة لورقك أو مشروعك أثناء اللعب، خلّها بعد الجولة")
    scope = "partner" if body.scope == "partner" else "table"
    # إعادة الإرسال عند انقطاع الشبكة لا تكرر الرسالة ولا الهدية
    if body.msg_id and any(c.get("msg_id") == body.msg_id for c in room["chat"]):
        return {"success": True, "data": state(room, body.name.strip())}
    room["chat"].append({"seat": seat, "name": body.name.strip(), "text": text, "at": time.time(), "scope": scope, "msg_id": body.msg_id})
    if text in GIFTS and 0 <= body.to_seat < 4 and body.to_seat != seat:
        room.setdefault("gifts", []).append({"from_seat": seat, "to_seat": body.to_seat,
            "gift": text, "name": body.name.strip(), "at": time.time()})
        sender = _profile(body.name.strip()); sender["gifts_sent"] += 1
        recipient_name = room["seats"][body.to_seat]
        if recipient_name and not room["bots"][body.to_seat]:
            pr = _profile(recipient_name); pr["gifts_received"] += 1; pr["gifts"] = pr["gifts_received"]
        _mission_event(body.name.strip(), "gift")
        _save_rooms("baloot_profiles", PROFILES)
    elif text in EMOTES:
        _mission_event(body.name.strip(), "emotes")
    _save(); return {"success": True, "data": state(room, body.name.strip())}

@router.get("/baloot/{code}/hint")
@router.get("/api/baloot/{code}/hint")
async def get_hint(code: str, name: str = ""):
    room = _room(code); seat = _seat(room, name.strip())
    return {"success": True, "data": {"hint": hint(room, seat)}}


@router.get("/baloot/lobby/tables")
@router.get("/api/baloot/lobby/tables")
async def lobby_tables():
    return {"success": True, "data": {"tables": public_tables(), "leaderboard": leaderboard()}}

@router.get("/baloot/profile/{name}")
@router.get("/api/baloot/profile/{name}")
async def profile(name: str):
    return {"success": True, "data": {"profile": _profile_view(name.strip()), "leaderboard": leaderboard()}}

@router.post("/baloot/{code}/ready")
@router.post("/api/baloot/{code}/ready")
async def ready(code: str, body: NameIn):
    room = _room(code); seat = _seat(room, body.name.strip())
    room.setdefault("ready", [False] * 4)[seat] = not room["ready"][seat]
    _save(); return {"success": True, "data": state(room, body.name.strip())}

@router.post("/baloot/{code}/rematch")
@router.post("/api/baloot/{code}/rematch")
async def rematch(code: str, body: NameIn):
    room = _room(code); seat = _seat(room, body.name.strip())
    votes = room.setdefault("rematch", [])
    if seat not in votes: votes.append(seat); _mission_event(body.name.strip(), "rematch")
    humans = [i for i in range(4) if not room["bots"][i] and room["seats"][i]]
    if room["phase"] == "finished" and all(i in votes for i in humans):
        room["scores"] = [0, 0]; room["history"] = []; room["winner"] = None
        room["round_no"] = 0; room["rematch"] = []; room["recorded"] = False
        room["stats"] = {"rounds": 0, "projects": 0, "sakkah": [], "kaboot": 0, "sawa": 0, "doubles": 0}
        deal(room)
    _save(); return {"success": True, "data": state(room, body.name.strip())}

@router.post("/baloot/{code}/kick")
@router.post("/api/baloot/{code}/kick")
async def kick(code: str, body: SeatIn):
    room = _room(code)
    if body.name.strip() != room["host"]: raise HTTPException(403, "المضيف بس")
    if room["phase"] != "lobby" or body.seat not in range(4): _err("الإبعاد قبل البدء بس")
    if room["seats"][body.seat] == room["host"]: _err("ما تقدر تبعد نفسك")
    room["seats"][body.seat] = None; room["bots"][body.seat] = False
    room.setdefault("ready", [False] * 4)[body.seat] = False
    _save(); return {"success": True, "data": state(room, body.name.strip())}


@router.post("/baloot/{code}/declare")
@router.post("/api/baloot/{code}/declare")
async def declare(code: str, body: NameIn):
    room = _room(code); seat = _seat(room, body.name.strip()); g = room["g"]
    if not g or g["phase"] != "play" or len(g["tricks"]) != 0:
        _err("إعلان المشاريع مع أول ورقة بس")
    if seat not in g.setdefault("declared", []):
        g["declared"].append(seat); _mission_event(body.name.strip(), "project")
    if g["baloot"].get(str(seat)) and seat not in g.setdefault("baloot_declared", []):
        g["baloot_declared"].append(seat)
    _save(); return {"success": True, "data": state(room, body.name.strip())}

@router.post("/baloot/{code}/kawesh")
@router.post("/api/baloot/{code}/kawesh")
async def kawesh(code: str, body: NameIn):
    room = _room(code); seat = _seat(room, body.name.strip()); g = room["g"]
    if not g or g["phase"] not in ("bid1", "bid2") or not all(
            c["rank"] in ("7", "8", "9") for c in g["hands"][seat]):
        _err("الكوش ليد كلها سبعات وثمانيات وتسعات بس")
    room["dealer"] = (room["dealer"] - 1) % 4  # إعادة توزيع بنفس الموزع
    deal(room); room["g"]["bid_log"].append(f"{body.name.strip()}: كوش، توزيعة جديدة")
    _save(); return {"success": True, "data": state(room, body.name.strip())}


class QaidIn(BaseModel):
    name: str = Field(max_length=40); trick_index: int = 0

@router.post("/baloot/{code}/qaid")
@router.post("/api/baloot/{code}/qaid")
async def qaid(code: str, body: QaidIn):
    room = _room(code); seat = _seat(room, body.name.strip())
    qaid_review(room, seat, body.trick_index); _mission_event(body.name.strip(), "qaid"); _save()
    return {"success": True, "data": state(room, body.name.strip())}
