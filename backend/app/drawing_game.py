"""لعبة «حصة الفنية»: رسام يختار من 4 كلمات (أو 4 بديلة فرصة أخيرة) ويرسم،
وصديقه يكتب التقريبي. حكم قواعدي: تطبيع عربي ومرادفات وتقارب إملائي.
"""
import copy
import math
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

_RAW3 = [
    ("ميناء", [], "أماكن", 2), ("شاطئ", ["شاطي"], "أماكن", 1),
    ("فندق", [], "أماكن", 2), ("سينما", [], "أماكن", 2), ("متحف", [], "أماكن", 3),
    ("برج خليفة", [], "معالم", 2), ("أبراج البيت", [], "معالم", 3), ("قلعة المصمك", ["المصمك"], "معالم", 3),
    ("ثوب", [], "تراث", 1), ("عباية", ["عبايه"], "تراث", 1), ("خنجر", [], "تراث", 2),
    ("سبحة", ["سبحه"], "تراث", 2), ("عود", ["عود موسيقي"], "تراث", 2), ("بخاري", [], "أكلات", 2),
    ("برياني", [], "أكلات", 2), ("دونات", [], "أكلات", 1), ("رمان", [], "أكلات", 2),
    ("مانجو", ["منجا"], "أكلات", 1), ("كرز", [], "أكلات", 1), ("باندا", [], "حيوانات", 1),
    ("كنغر", [], "حيوانات", 2), ("قرش", [], "حيوانات", 1), ("حوت", [], "حيوانات", 1),
    ("بطة", ["بطه"], "حيوانات", 1), ("نسر", [], "حيوانات", 2), ("دب", [], "حيوانات", 1),
    ("ممرض", [], "مهن", 2), ("مصور", [], "مهن", 2), ("حلاق", [], "مهن", 2),
    ("رائد فضاء", [], "مهن", 2), ("واحة", ["واحه"], "طبيعة", 2), ("صدفة", ["صدفه"], "طبيعة", 2),
    ("برق", [], "طبيعة", 2), ("أريكة", ["كنبة"], "أشياء", 1), ("طاولة", ["طاوله"], "أشياء", 1),
    ("سلم", [], "أشياء", 1), ("مروحة", ["مروحه"], "أشياء", 2), ("خلاط", [], "أشياء", 2),
    ("بطارية", ["بطاريه"], "تقنية", 2), ("شاحن", [], "تقنية", 2), ("طابعة", ["طابعه"], "تقنية", 2),
    ("قطة تحمل مظلة", ["قطة ومظلة"], "مشاهد", 3), ("جمل يركب دراجة", ["جمل ودراجة"], "مشاهد", 3),
    ("بيت على شكل حذاء", ["بيت حذاء"], "مشاهد", 3), ("سمكة تقرأ جريدة", ["سمكة وجريدة"], "مشاهد", 3),
    ("ساعة نائمة", ["ساعة نايمة"], "مشاهد", 3), ("مطر داخل غرفة", ["مطر وغرفة"], "مشاهد", 3),
]
_RAW4 = [
    ("هلال رمضان", ["هلال"], "رمضان", 1), ("مدفع إفطار", ["مدفع رمضان"], "رمضان", 2),
    ("مائدة إفطار", ["سفرة إفطار", "إفطار"], "رمضان", 2), ("مسحراتي", [], "رمضان", 3),
    ("قطايف", [], "رمضان", 2), ("سجادة صلاة", ["سجادة"], "رمضان", 1),
    ("علم السعودية", ["علم سعودي"], "يوم وطني", 1), ("عرضة", ["عرضة سعودية"], "يوم وطني", 3),
    ("ألعاب نارية", [], "يوم وطني", 1), ("سيفان ونخلة", ["شعار السعودية"], "يوم وطني", 2),
    ("استعراض جوي", ["طائرات استعراضية"], "يوم وطني", 3),
    ("كأس العالم", ["كاس العالم", "مونديال"], "كأس عالم", 1),
    ("حكم مباراة", ["حكم"], "كأس عالم", 2), ("ركلات ترجيح", ["ضربات جزاء"], "كأس عالم", 3),
    ("مشجع يهتف", ["مشجع"], "كأس عالم", 2), ("هدف بالرأس", ["رأسية"], "كأس عالم", 3),
    ("خيمة كشتة", ["خيمة برية"], "كشتة", 1), ("شبة نار", ["نار حطب"], "كشتة", 1),
    ("دلة على النار", ["قهوة برية"], "كشتة", 2), ("كرسي كشتة", [], "كشتة", 2),
    ("سوق شعبي", [], "مدينة", 2), ("محطة قطار", ["محطة"], "مدينة", 2),
    ("منطاد", ["منطاد هوائي"], "مغامرة", 1), ("غواص يسبح", ["غواص"], "مغامرة", 2),
]

# ضخ أصلي إضافي: مواقف وأشياء وموسمي، يغذي الفنية والمحتال معا
_RAW5 = [
    ("قطة نائمة على كنبة", ["قطة نايمة"], "مشاهد", 2), ("جمل يشرب من بئر", ["جمل وبئر"], "مشاهد", 3),
    ("صقر على يد صقار", ["صقر وصقار"], "مشاهد", 3), ("طفل يطير طائرة ورقية", ["طفل وطائرة ورقية"], "مشاهد", 2),
    ("رجل يصب قهوة عربية", ["صب قهوة"], "مشاهد", 2), ("عائلة حول سفرة إفطار", ["سفرة عائلة"], "رمضان", 3),
    ("هلال فوق مسجد", ["هلال ومسجد"], "رمضان", 2), ("فانوس على طاولة", ["فانوس طاولة"], "رمضان", 1),
    ("طفل يحمل عيدية", ["عيدية طفل"], "عيد", 2), ("معمول على صحن", ["صحن معمول"], "عيد", 1),
    ("علم يرفرف فوق برج", ["علم وبرج"], "يوم وطني", 2), ("طفل بثوب أخضر", ["ثوب أخضر"], "يوم وطني", 1),
    ("مشجع يرفع علم منتخبه", ["مشجع وعلم"], "كأس عالم", 2), ("حارس يصد كرة", ["صدة حارس"], "كأس عالم", 2),
    ("لاعب يحتفل بهدف", ["احتفال هدف"], "كأس عالم", 2), ("خيمة تحت النجوم", ["خيمة ونجوم"], "كشتة", 2),
    ("إبريق شاي على حطب", ["شاي حطب"], "كشتة", 2), ("كرسي حول نار", ["كرسي ونار"], "كشتة", 1),
    ("سوق تمر", ["سوق التمر"], "مدينة", 2), ("ازدحام سيارات", ["زحمة"], "مدينة", 2),
    ("برج ساعة", ["برج الساعة"], "معالم", 2), ("واحة نخيل", ["واحة"], "طبيعة", 2),
    ("وادي بين جبلين", ["وادي"], "طبيعة", 2), ("غروب على البحر", ["غروب بحر"], "طبيعة", 1),
    ("سحابة ممطرة", ["سحابة مطر"], "طبيعة", 1), ("نحلة على زهرة", ["نحلة وزهرة"], "حيوانات", 1),
    ("ضب عند جحره", ["ضب"], "حيوانات", 3), ("مها في الصحراء", ["مها"], "حيوانات", 3),
    ("خفاش يطير ليلا", ["خفاش"], "حيوانات", 2), ("سلطعون على الشاطئ", ["سلطعون"], "حيوانات", 2),
    ("مرسة", ["مرسه"], "أكلات", 3), ("كليجا", ["كليجة"], "أكلات", 2),
    ("معصوب", [], "أكلات", 2), ("حنيذ", [], "أكلات", 3),
    ("فنجان قهوة وتمر", ["قهوة وتمر"], "تراث", 1), ("مبخرة ودخان بخور", ["بخور"], "تراث", 2),
    ("سيف عرضة", ["سيف"], "تراث", 1), ("طبل سامري", ["طبل"], "تراث", 1),
    ("جوال يشحن", ["شحن جوال"], "تقنية", 1), ("سماعة بلوتوث", ["سماعة"], "تقنية", 2),
]

# قيود مرح تُعرض مع الكلمة، أصلية من عندنا
CONSTRAINTS = ["بلونين فقط 🎨", "بدون رفع القلم ✏️", "خطوط مستقيمة فقط 📐",
               "دوائر فقط ⭕", "بيدك غير المعتادة 🖐️", "بدون وجوه 🚫",
               "٣٠ ثانية بس ⏱️", "من فوق 🔝"]

def _build_words():
    """عزل المكرر/الناقص قبل اللعب؛ أول نسخة تبقى."""
    words, quarantine, seen = [], [], set()
    for w, a, c, d in (_RAW + _RAW2 + _RAW3 + _RAW4 + _RAW5):
        key = (w or "").strip().replace("ة", "ه").replace("إ", "ا").replace("أ", "ا")
        if not (w and c and d in (1, 2, 3)):
            quarantine.append({"word": w, "reason": "بيانات ناقصة"}); continue
        if key in seen:
            quarantine.append({"word": w, "reason": "كلمة مكررة"}); continue
        seen.add(key)
        words.append({"id": len(words), "word": w, "alts": list(a or []), "cat": c, "diff": d})
    return words, quarantine


WORDS, WORDS_QUARANTINE = _build_words()
from app.room_store import load_rooms as _load_rooms
ROOMS = _load_rooms("fannia")


def _norm(text: str) -> str:
    text = unicodedata.normalize("NFKC", text or "").strip().lower()
    text = re.sub(r"[ً-ٰٟ]", "", text)
    text = text.replace("إ", "ا").replace("أ", "ا").replace("آ", "ا").replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    text = text.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789"))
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


class GalleryVoteReq(BaseModel):
    name: str
    round: int
    category: str = Field(..., max_length=30)


GALLERY_CATEGORIES = ["أوضح رسمة", "أضحك رسمة", "أجمل رسمة"]


# رسومات بوت معروفة للكلمات الشائعة: خطوط بسيطة لكن تشبه الشيء
def _circle(cx, cy, r, n=16):
    import math
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n + 1)]


BOT_DRAWINGS = {
    "مفتاح": [_circle(30, 50, 16), [(46, 50), (85, 50)], [(72, 50), (72, 64)], [(84, 50), (84, 66)]],
    "بيت": [[(25, 55), (50, 30), (75, 55)], [(32, 52), (32, 82), (68, 82), (68, 52)], [(45, 82), (45, 64), (55, 64), (55, 82)]],
    "مدرسة": [[(20, 82), (20, 42), (80, 42), (80, 82), (20, 82)], [(50, 42), (50, 26)], [(50, 26), (66, 30), (50, 35)], [(44, 82), (44, 62), (56, 62), (56, 82)]],
    "مسجد": [[(25, 82), (25, 55), (75, 55), (75, 82)], [(35, 55), (50, 32), (65, 55)], [(50, 32), (50, 20)], [(18, 82), (18, 34)], [(82, 82), (82, 34)]],
    "شجرة": [[(50, 85), (50, 55)], _circle(50, 38, 20), [(50, 68), (36, 54)], [(50, 62), (64, 48)]],
    "نخلة": [[(50, 88), (46, 45)], [(46, 45), (24, 30)], [(46, 45), (36, 24)], [(46, 45), (52, 22)], [(46, 45), (68, 28)], [(46, 45), (72, 42)]],
    "شمس": [_circle(50, 50, 16), [(50, 18), (50, 28)], [(50, 72), (50, 82)], [(18, 50), (28, 50)], [(72, 50), (82, 50)], [(28, 28), (35, 35)], [(72, 28), (65, 35)]],
    "قمر": [[(62, 18), (40, 34), (40, 66), (62, 82), (46, 72), (34, 50), (46, 28), (62, 18)]],
    "جبل": [[(12, 84), (38, 34), (52, 58), (64, 40), (88, 84)], [(32, 46), (38, 34), (44, 46)]],
    "بحر": [[(10, 45), (25, 36), (40, 45), (55, 36), (70, 45), (85, 36)], [(10, 62), (25, 53), (40, 62), (55, 53), (70, 62), (85, 53)], [(10, 79), (25, 70), (40, 79), (55, 70), (70, 79), (85, 70)]],
    "سيارة": [[(18, 66), (24, 48), (40, 46), (48, 34), (66, 34), (76, 48), (84, 52), (84, 66), (18, 66)], _circle(32, 68, 7), _circle(70, 68, 7)],
    "طائرة": [[(14, 58), (70, 44), (88, 40), (74, 54), (52, 60), (60, 76), (48, 76), (40, 62), (22, 68), (14, 58)], [(30, 52), (22, 38), (34, 40)]],
    "قطة": [_circle(50, 55, 22), [(34, 40), (32, 22), (46, 34)], [(66, 40), (68, 22), (54, 34)], [(28, 58), (14, 54)], [(72, 58), (86, 54)]],
    "سمكة": [[(18, 50), (44, 30), (72, 50), (44, 70), (18, 50)], [(72, 50), (88, 34), (88, 66), (72, 50)], _circle(34, 46, 3, 8)],
    "كتاب": [[(30, 22), (70, 22), (70, 80), (30, 80), (30, 22)], [(38, 22), (38, 80)], [(46, 36), (62, 36)], [(46, 48), (62, 48)]],
    "كرة قدم": [_circle(50, 50, 28), [(50, 38), (60, 46), (56, 58), (44, 58), (40, 46), (50, 38)]],
    "تفاح": [_circle(50, 58, 24), [(50, 36), (52, 24)], [(52, 26), (66, 20), (64, 32), (52, 32)]],
    "فراشة": [_circle(34, 42, 15), _circle(66, 42, 15), _circle(36, 66, 12), _circle(64, 66, 12), [(50, 30), (50, 78)]],
    "كرسي": [[(36, 20), (36, 56), (68, 56)], [(36, 56), (68, 56), (68, 84)], [(40, 56), (40, 84)], [(36, 34), (60, 34)]],
    "هاتف": [[(38, 16), (62, 16), (62, 84), (38, 84), (38, 16)], [(46, 76), (54, 76)]],
    "جمل": [[(24, 62), (30, 44), (44, 38), (52, 46), (64, 40), (76, 30), (84, 34), (76, 44), (72, 62)], [(32, 62), (32, 84)], [(66, 62), (66, 84)], [(24, 62), (18, 74)]],
    "حصان": [[(26, 60), (34, 42), (56, 40), (70, 28), (80, 34), (72, 46), (68, 60)], [(34, 60), (34, 84)], [(62, 60), (62, 84)], [(26, 60), (18, 78)]],
    "صقر": [[(50, 30), (30, 52), (14, 48), (34, 66), (50, 60), (66, 66), (86, 48), (70, 52), (50, 30)], [(50, 60), (50, 80)]],
    "قهوة": [[(30, 40), (68, 40), (64, 74), (34, 74), (30, 40)], [(68, 48), (80, 52), (68, 62)], [(42, 30), (42, 20)], [(56, 30), (56, 20)]],
    "دلة": [[(46, 82), (40, 58), (46, 38), (54, 38), (60, 58), (54, 82), (46, 82)], [(46, 44), (28, 34)], [(60, 48), (74, 58), (60, 68)], [(50, 38), (50, 26)]],
    "خيمة": [[(50, 22), (86, 82), (14, 82), (50, 22)], [(50, 48), (64, 82)], [(50, 48), (36, 82)]],
    "سفينة شراعية": [[(22, 72), (78, 72), (68, 86), (32, 86), (22, 72)], [(50, 72), (50, 22)], [(50, 26), (70, 62), (50, 62)], [(50, 32), (34, 62), (50, 62)]],
    "برج المملكة": [[(38, 88), (42, 24), (58, 24), (62, 88)], [(42, 24), (50, 40), (58, 24)]],
    "الكعبة": [[(28, 34), (72, 34), (72, 80), (28, 80), (28, 34)], [(28, 46), (72, 46)], [(58, 80), (58, 58), (66, 58), (66, 80)]],
    "مصباح": [[(38, 30), (62, 30), (56, 52), (44, 52), (38, 30)], [(50, 52), (50, 78)], [(38, 84), (62, 84)], [(50, 16), (50, 22)]],
}


def _msg(room, kind, sender, text):
    room["messages"].append({"kind": kind, "from": sender, "text": text, "ts": time.time()})
    del room["messages"][:-200]


_RECENT = {}


def _options(room, exclude_ids=()):
    used = room["used"] | set(exclude_ids)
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
    room["bot_drawing"] = False
    room["constraint"] = random.choice(CONSTRAINTS)
    room["feedback"] = None
    _options(room)
    if room["drawer"] == BOT:
        _bot_choose(room)


def _new_room(host, vs_bot):
    code = "".join(random.choices("ABCDEFGHJKMNPQRSTUVWXYZ23456789", k=5))
    while code in ROOMS:
        code = "".join(random.choices("ABCDEFGHJKMNPQRSTUVWXYZ23456789", k=5))
    room = {"code": code, "players": [host] + ([BOT] if vs_bot else []), "vs_bot": vs_bot,
            "drawer": host, "round": 1, "scores": {host: 0, BOT: 0} if vs_bot else {host: 0},
            "used": set(), "messages": [], "finished": False, "winner": None, "created": time.time(),
            "gallery": [], "gallery_votes": {c: {} for c in GALLERY_CATEGORIES}, "last_round": None}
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
    drawable = [w for w in room["options"] if w["word"] in BOT_DRAWINGS]
    pick = random.choice(drawable or room["options"])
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


def _bot_strokes(room, full=False):
    word = room.get("word")
    if not room.get("bot_drawing") or not word:
        return []
    shapes = BOT_DRAWINGS.get(word["word"],
                              [[(20, 80), (50, 20), (80, 80), (20, 80)], [(35, 80), (35, 55), (65, 55), (65, 80)],
                               [(50, 20), (50, 8)], [(15, 90), (85, 90)], [(30, 40), (42, 40)], [(58, 40), (70, 40)]])
    if full:
        n = len(shapes)
    else:
        elapsed = ROUND_SECONDS - max(0, (room["deadline"] or time.time()) - time.time())
        n = min(len(shapes), 1 + int(elapsed // 6))
    return [{"points": [{"x": x, "y": y} for x, y in sh], "color": "#111827", "width": 4, "erase": False}
            for sh in shapes[:n]]


def _end_round(room, guesser):
    word = room["word"]
    # حفظ رسم الجولة في المعرض قبل الانتقال، عشان ما يضيع مع الجولة التالية
    entry = {"round": room["round"], "drawer": room["drawer"],
             "word": word["word"] if word else None, "guesser": guesser,
             "strokes": copy.deepcopy(room["strokes"]) + _bot_strokes(room, full=True)}
    room.setdefault("gallery", []).append(entry)
    room["last_round"] = entry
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
    # بوت مخمّن لا يصيب مبكرًا: خطأ واحد على الأقل أولًا، ولا إصابة
    # قبل ٤٥ ثانية من الجولة ورسم كافٍ (٣ ضربات+) مهما كثر الرسم بدري
    if room["vs_bot"] and room["drawer"] != BOT and room.get("bot_guess_at") and now >= room["bot_guess_at"]:
        strokes = len(room["strokes"])
        elapsed = ROUND_SECONDS - max(0, (room.get("deadline") or now) - now)
        if room["bot_wrong"] == 0:
            if strokes == 0:
                room["bot_guess_at"] = now + 10
            else:
                wrong = random.choice([w for w in WORDS if w["cat"] == room["word"]["cat"] and w["id"] != room["word"]["id"]] or WORDS)
                _msg(room, "guess", BOT, wrong["word"])
                _msg(room, "referee", "الحكم ⚖️", f"لا يا {BOT}، مو {wrong['word']}. كمّل رسم!")
                room["bot_wrong"] += 1
                room["bot_guess_at"] = now + 20
        elif elapsed >= 45 and strokes >= 3:
            _msg(room, "guess", BOT, room["word"]["word"])
            _end_round(room, BOT)
            return
        else:
            room["bot_guess_at"] = now + 10
    if room.get("deadline") and now >= room["deadline"]:  # صفر ثانية يعني انتهت، ما تعلّق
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
    _tick(room)  # انتقال الجولة عند الصفر حتى لو ما وصل طلب ثاني
    is_drawer = name == room["drawer"]
    word = room.get("word")
    bot_strokes = _bot_strokes(room) if room["phase"] == "draw" else []
    return {
        "code": room["code"], "players": room["players"], "vs_bot": room["vs_bot"],
        "drawer": room["drawer"], "round": room["round"], "rounds_total": ROUNDS,
        "phase": room["phase"], "scores": room["scores"], "finished": room["finished"],
        "winner": room["winner"], "waiting": len(room["players"]) < 2,
        "options": ([{"id": w["id"], "word": w["word"], "cat": w["cat"], "diff": w["diff"]}
                     for w in room["options"]] if is_drawer and room["phase"] == "choose" else []),
        "swap_used": room["swap_used"], "constraint": room.get("constraint"),
        "my_word": word["word"] if (is_drawer and word) else None,
        "hint": ({"cat": word["cat"], "letters": len(word["word"].replace(" ", "")),
                   "revealed": _revealed(room, word),
                   "free_revealed": int((ROUND_SECONDS - max(0, (room["deadline"] or time.time()) - time.time())) // 30),
                   "paid_revealed": room.get("paid_hints", 0),
                   "next_free_in": max(0, 30 - int((ROUND_SECONDS - max(0, (room["deadline"] or time.time()) - time.time())) % 30))}
                 if word and room["phase"] == "draw" else None),
        "feedback": room.get("feedback"),
        "strokes": room["strokes"] + bot_strokes,
        "seconds_left": max(0, math.ceil((room["deadline"] or time.time()) - time.time())) if room["phase"] == "draw" else None,
        "gallery": [{**e, "votes": {c: sum(1 for r in room.get("gallery_votes", {}).get(c, {}).values() if r == e["round"])
                                     for c in GALLERY_CATEGORIES}}
                    for e in room.get("gallery", [])],
        "gallery_categories": GALLERY_CATEGORIES,
        "my_gallery_votes": {c: room.get("gallery_votes", {}).get(c, {}).get(name) for c in GALLERY_CATEGORIES},
        "last_round": room.get("last_round"),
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
    _options(room, exclude_ids=[w["id"] for w in room.get("options", [])])  # أربع جديدة كليًا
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
        room["feedback"] = None
        _end_round(room, name)
    else:
        g, w = _norm(text), _norm(room["word"]["word"])
        same_cat = any(_norm(x["word"]) == g and x["cat"] == room["word"]["cat"] for x in WORDS)
        near = (_edit(g, w) <= 2 or (len(g) >= 2 and g[:2] == w[:2])
                or g in w or w in g or same_cat
                or any(_edit(g, _norm(a)) <= 2 for a in room["word"]["alts"]))
        known = next((x for x in WORDS if _norm(x["word"]) == g), None)
        why = ("نفس تصنيف الجواب بس مو هو" if same_cat else
               f"اللي قلته من تصنيف «{known['cat']}» والرسمة من «{room['word']['cat']}»" if known else
               "بعيد عن الجواب، ركّز بالرسمة والتصنيف")
        room["feedback"] = (f"🔥 قرّبت يا {name}! «{text}» حول الجواب ({why})، كمّل."
                            if near else f"لا يا {name}، مو «{text}»: {why}.")
        _msg(room, "referee", "الحكم ⚖️", room["feedback"])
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
    _msg(room, "referee", "الحكم ⚖️", f"💡 {name} اشترى حرفًا بـ{cost} نقطة، فوق الحرف المجاني اللي ينكشف كل ٣٠ ثانية")
    return {"success": True, "data": state_for(room, name)}


@router.post("/fannia/{code}/gallery-vote")
@router.post("/api/fannia/{code}/gallery-vote")
async def gallery_vote(code: str, req: GalleryVoteReq):
    """تصويت معرض على رسومات محفوظة فعليًا، صوت واحد لكل اسم بكل فئة."""
    room = _room(code)
    name = req.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="اكتب اسمك أول")
    if req.category not in GALLERY_CATEGORIES:
        raise HTTPException(status_code=400, detail="فئة تصويت غير معروفة")
    if not any(e["round"] == req.round for e in room.get("gallery", [])):
        raise HTTPException(status_code=400, detail="ما في رسمة محفوظة بهالجولة بعد")
    room.setdefault("gallery_votes", {c: {} for c in GALLERY_CATEGORIES})
    room["gallery_votes"].setdefault(req.category, {})[name] = req.round
    return {"success": True, "data": state_for(room, name)}
