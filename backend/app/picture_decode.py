"""طور «فك الصورة» داخل تحدي الصور: معادلة بصرية أصلية من عندنا.

صورة + صورة / حرف / تكرار / داخل / ترتيب = عبارة. فردي بخريطة مراحل
وفئات، وجماعي كل ضد كل بمؤقت 30 ثانية ونقاط سرعة. لا يمس طور الصورة
المخفية إطلاقًا؛ غرفه وحالته منفصلة وتُحفظ لقطتها وحدها.
"""
import random
import string
import time
import unicodedata
import re

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.picture_game import _norm, _edit_dist, _phonetic

router = APIRouter(tags=["PictureDecode"])
from app.room_store import load_rooms as _load_rooms, save_rooms as _save_rooms
ROOMS = _load_rooms("decode")
ROUND_SECONDS = 30
ROUNDS = 8
MAX_PLAYERS = 8

# (أجزاء المعادلة مفصولة بـ |، الجواب، بدائل، فئة، صعوبة، شرح الفك)
_RAW = [
    # سعودي وجلسة
    ("☕|+|🫖", "ضيافة عربية", ["ضيافة"], "سعودي وجلسة", 1, "قهوة ودلة يعني ضيافة"),
    ("🧕|+|⚫", "زي سعودي", ["لبس سعودي"], "سعودي وجلسة", 2, "شماغ وعقال"),
    ("🌴|+|🌰", "تمر النخلة", ["تمر"], "سعودي وجلسة", 1, "النخلة تعطي التمر"),
    ("🐪|+|🏜️", "سفينة الصحراء", ["جمل الصحراء"], "سعودي وجلسة", 1, "لقب الجمل"),
    ("⛺|+|🔥", "كشتة برية", ["كشتة"], "سعودي وجلسة", 1, "خيمة وشبة نار"),
    ("⚔️|×2|+|🌴", "سيفان ونخلة", ["شعار السعودية"], "سعودي وجلسة", 2, "سيفان مكرران ونخلة"),
    ("🇸🇦|+|🎆", "احتفال وطني", ["اليوم الوطني"], "سعودي وجلسة", 1, "علم وألعاب نارية"),
    ("🛋️|+|☕", "مجلس وسوالف", ["مجلس"], "سعودي وجلسة", 1, "مجلس وقهوة"),
    ("🃏|+|👥", "بلوت الشلة", ["بلوت"], "سعودي وجلسة", 1, "ورق والشلة"),
    ("🌰|قبل|☕", "ضيافة سعودية", ["تمر وقهوة"], "سعودي وجلسة", 2, "التمر قبل القهوة عادة الضيافة"),
    # أكل وسفرة
    ("🍚|+|🍗", "كبسة دجاج", ["كبسة"], "أكل وسفرة", 1, "رز ودجاج"),
    ("🍞|+|🧀", "ساندويتش جبن", ["ساندوتش جبن"], "أكل وسفرة", 1, "خبز وجبن"),
    ("🌰|+|🥛", "فطور صحي", ["تمر وحليب"], "أكل وسفرة", 1, "تمر وحليب"),
    ("🥟|+|🍲", "سفرة رمضان", ["إفطار رمضان"], "أكل وسفرة", 1, "سمبوسة وشوربة"),
    ("☕|+|🥛", "لاتيه", ["قهوة بالحليب"], "أكل وسفرة", 1, "قهوة وحليب"),
    ("🍵|+|🌿", "شاي بالنعناع", ["شاهي نعناع"], "أكل وسفرة", 1, "شاي ونعناع"),
    ("🥔|+|🫒", "بطاطس مقلية", ["بطاطس"], "أكل وسفرة", 1, "بطاطس وزيت"),
    ("🥚|+|🍅", "شكشوكة", ["شكشوكه"], "أكل وسفرة", 2, "بيض وطماطم"),
    ("🍯|+|🥞", "عسل وفطير", ["فطير بالعسل"], "أكل وسفرة", 2, "عسل على فطير"),
    ("🍌|+|🍯", "مرسة", ["مرسه"], "أكل وسفرة", 3, "موز وعسل"),
    # طبيعة وطقس
    ("☀️|+|🌙", "ليل ونهار", ["نهار وليل"], "طبيعة وطقس", 1, "شمس وقمر"),
    ("🌧️|+|🌈", "قوس قزح", ["قوس المطر"], "طبيعة وطقس", 1, "مطر وألوان"),
    ("🌊|+|🏖️", "يوم على البحر", ["يوم بحر"], "طبيعة وطقس", 1, "بحر وشاطئ"),
    ("⛰️|+|❄️", "قمة ثلجية", ["جبل ثلجي"], "طبيعة وطقس", 1, "جبل وثلج"),
    ("🌹|+|🐝", "عسل طبيعي", ["عسل"], "طبيعة وطقس", 2, "وردة ونحلة"),
    ("🌳|+|🍎", "شجرة تفاح", ["تفاح"], "طبيعة وطقس", 1, "شجرة وتفاح"),
    ("🎣|+|🐟", "صيد سمك", ["صيد السمك"], "طبيعة وطقس", 1, "صنارة وسمكة"),
    ("☁️|+|⚡", "عاصفة رعدية", ["رعد وبرق"], "طبيعة وطقس", 1, "غيمة وبرق"),
    ("⭐|داخل|🌙", "نجمة الليل", ["نجمة ليل"], "طبيعة وطقس", 2, "نجمة داخل الليل"),
    ("🐟|داخل|🌊", "سمكة في البحر", ["سمكة بحر"], "طبيعة وطقس", 1, "سمكة داخل البحر"),
    # عبارات ومشاعر
    ("❤️|+|🏠", "بيت الحب", ["بيت دافئ"], "عبارات ومشاعر", 1, "قلب وبيت"),
    ("🔑|+|❤️", "مفتاح القلب", ["مفتاح قلبي"], "عبارات ومشاعر", 1, "مفتاح وقلب"),
    ("👁️|+|❤️", "حب من أول نظرة", ["أول نظرة"], "عبارات ومشاعر", 3, "عين وقلب"),
    ("🤝|+|🤝", "تعاون", ["يد بيد"], "عبارات ومشاعر", 2, "يدان تتصافحان"),
    ("📖|+|☕", "وقت القراءة", ["قراءة وقهوة"], "عبارات ومشاعر", 1, "كتاب وقهوة"),
    ("🕐|+|😴", "وقت النوم", ["نوم"], "عبارات ومشاعر", 1, "ساعة ونوم"),
    ("💡|+|🧠", "فكرة ذكية", ["لمبة الفكرة"], "عبارات ومشاعر", 1, "لمبة ودماغ"),
    ("❤️|+|🔥", "حب مشتعل", ["قلب مشتعل"], "عبارات ومشاعر", 2, "قلب ونار"),
    ("🎁|+|❤️", "هدية حب", ["هدية"], "عبارات ومشاعر", 1, "هدية وقلب"),
    ("❤️|داخل|🏠", "دفء العائلة", ["حب داخل البيت"], "عبارات ومشاعر", 2, "قلب داخل بيت"),
    # رمضان وعيد
    ("🌙|+|🏮", "ليالي رمضان", ["رمضان"], "رمضان وعيد", 1, "هلال وفانوس"),
    ("🕌|+|🌙", "صلاة التراويح", ["تراويح"], "رمضان وعيد", 1, "مسجد وهلال"),
    ("💥|+|🌅", "مدفع الإفطار", ["مدفع رمضان"], "رمضان وعيد", 1, "مدفع وغروب"),
    ("🌰|+|💧", "إفطار صائم", ["إفطار"], "رمضان وعيد", 1, "تمر وماء"),
    ("🥟|+|🍯", "قطايف بالعسل", ["قطايف"], "رمضان وعيد", 1, "قطايف وعسل"),
    ("💵|+|🧒", "فرحة العيد", ["عيدية"], "رمضان وعيد", 1, "عيدية وطفل"),
    ("🍪|+|☕", "ضيافة العيد", ["معمول وقهوة"], "رمضان وعيد", 1, "معمول وقهوة"),
    ("👕|+|🎉", "لبس العيد", ["ثوب العيد"], "رمضان وعيد", 1, "ثوب واحتفال"),
    ("🌙|قبل|🎉", "ليلة العيد", ["ليلة عيد"], "رمضان وعيد", 2, "هلال قبل الاحتفال"),
    ("🤲|+|🌙", "ليلة القدر", ["ليلة قدر"], "رمضان وعيد", 2, "دعاء وهلال"),
    # رياضة وحماس
    ("⚽|+|🥅", "هدف", ["هدف الفوز"], "رياضة وحماس", 1, "كرة وشبكة"),
    ("👟|+|⚽", "لاعب كرة", ["لاعب"], "رياضة وحماس", 1, "حذاء وكرة"),
    ("🏆|+|🥇", "بطل العالم", ["بطل"], "رياضة وحماس", 1, "كأس وذهب"),
    ("🟥|+|🟨", "بطاقات الحكم", ["حكم مباراة"], "رياضة وحماس", 1, "حمراء وصفراء"),
    ("📣|+|🏟️", "أجواء المدرجات", ["جمهور المنتخب"], "رياضة وحماس", 2, "جمهور وملعب"),
    ("🏎️|+|🏁", "سباق سيارات", ["سباق"], "رياضة وحماس", 1, "سيارة وعلم نهاية"),
    ("🚲|+|⛑️", "ركوب آمن", ["دراجة وخوذة"], "رياضة وحماس", 2, "دراجة وخوذة"),
    ("🏊|+|🥽", "سباحة", ["نظارة سباحة"], "رياضة وحماس", 1, "سباح ونظارة"),
    ("⚽|×2", "كورتين", ["كرتين"], "رياضة وحماس", 1, "كرة مكررة مرتين"),
    ("👏|×2", "تصفيق حار", ["تصفيق"], "رياضة وحماس", 1, "تصفيق مكرر"),
    # مدينة ويومي
    ("🚗|+|🚦", "زحمة الطريق", ["زحمة"], "مدينة ويومي", 1, "سيارة وإشارة"),
    ("📱|+|🔌", "شحن الجوال", ["شاحن"], "مدينة ويومي", 1, "جوال وشاحن"),
    ("🎒|+|🏫", "حقيبة مدرسة", ["شنطة مدرسة"], "مدينة ويومي", 1, "حقيبة ومدرسة"),
    ("✏️|+|📓", "واجب مدرسي", ["واجب"], "مدينة ويومي", 1, "قلم ودفتر"),
    ("🚉|+|🧳", "محطة قطار", ["محطة سفر"], "مدينة ويومي", 1, "قطار وحقيبة"),
    ("🧺|+|💍", "سوق الذهب", ["سوق"], "مدينة ويومي", 1, "سوق وذهب"),
    ("✈️|+|🧳", "رحلة سفر", ["سفر"], "مدينة ويومي", 1, "طائرة وحقيبة"),
    ("📚|+|✍️", "وقت المذاكرة", ["مذاكرة"], "مدينة ويومي", 1, "كتب وكتابة"),
    ("☕|+|🌅", "قهوة الصباح", ["قهوة صباح"], "مدينة ويومي", 1, "قهوة وشروق"),
    ("😴|+|☀️", "نومة العصر", ["قيلولة"], "مدينة ويومي", 2, "نوم وشمس العصر"),
    # حروف وترتيب
    ("🍞|+|ة", "خبزة", ["خبزه"], "حروف وترتيب", 2, "خبز زائد تاء مربوطة"),
    ("🐱|+|ة", "قطة", ["قطه"], "حروف وترتيب", 1, "قط زائد تاء مربوطة"),
    ("🌹|+|ة", "وردة", ["ورده"], "حروف وترتيب", 1, "ورد زائد تاء مربوطة"),
    ("☀️|+|ية", "شمسية", ["شمسيه"], "حروف وترتيب", 2, "شمس زائد ية"),
    ("🏠|+|ي", "بيتي", ["بيتنا"], "حروف وترتيب", 1, "بيت زائد ياء"),
    ("📖|+|ي", "كتابي", ["كتابنا"], "حروف وترتيب", 1, "كتاب زائد ياء"),
    ("🔑|داخل|🚪", "مفتاح الباب", ["مفتاح"], "حروف وترتيب", 1, "مفتاح داخل الباب"),
    ("☀️|قبل|🌙", "من الصباح إلى الليل", ["ليل ونهار"], "حروف وترتيب", 3, "شمس قبل قمر"),
    ("❤️|×2", "قلبين", ["قلبان"], "حروف وترتيب", 1, "قلب مكرر مرتين"),
    ("🔥|×2", "نار مشتعلة", ["نار"], "حروف وترتيب", 1, "نار مكررة"),
]



# صور حقيقية مميزة من Wikimedia Commons فقط، بترخيص موثق لكل صورة.
# لا Pinterest ولا صور محمية ولا منشورة بلا ترخيص.
def _photo(file, label, license_name):
    import urllib.parse as _up
    return {"img": "https://commons.wikimedia.org/wiki/Special:FilePath/"
            + _up.quote(file) + "?width=600",
            "label": label, "license": license_name,
            "source": "https://commons.wikimedia.org/wiki/File:" + _up.quote(file),
            "credit": "Wikimedia Commons"}

_PHOTOS = {
    "قهوة": _photo("Cup_of_coffee.jpg", "قهوة", "CC BY-SA 3.0"),
    "تمر": _photo("Dates_fruit.jpg", "تمر", "CC BY-SA 4.0"),
    "جمل": _photo("Camel.jpg", "جمل", "CC BY 2.0"),
    "صحراء": _photo("Desert.jpg", "صحراء", "CC BY-SA 3.0"),
    "كبسة": _photo("Kabsa.jpg", "كبسة", "Public domain"),
    "سمبوسة": _photo("Samosa_4.jpg", "سمبوسة", "CC BY-SA 4.0"),
    "تفاح": _photo("Red_Apple.jpg", "تفاح", "CC BY 2.0"),
    "موز": _photo("Bananas.jpg", "موز", "CC BY-SA 2.5"),
    "بطيخ": _photo("Watermelon.jpg", "بطيخ", "Public domain"),
    "خبز": _photo("Bread.jpg", "خبز", "CC BY-SA 3.0"),
    "حليب": _photo("Milk_glass.jpg", "حليب", "CC BY-SA 3.0"),
    "بيتزا": _photo("Pizza-3007395.jpg", "بيتزا", "CC0"),
    "برجر": _photo("Hamburger_(black_bg).jpg", "برجر", "Public domain"),
    "شاي": _photo("Tea_cup.jpg", "شاي", "CC BY-SA 1.0"),
    "دراجة": _photo("Bicycle.jpg", "دراجة", "CC BY-SA 4.0"),
    "جسر": _photo("Bridge.jpg", "جسر", "CC BY 3.0"),
    "قطار": _photo("Train.jpg", "قطار", "Public domain"),
    "قارب": _photo("Boat.jpg", "قارب", "CC BY-SA 3.0"),
    "بحر": _photo("Sea.jpg", "بحر", "CC BY-SA 3.0"),
    "بيت": _photo("House.jpg", "بيت", "CC BY 3.0"),
    "نخلة": _photo("Palm_tree.jpg", "نخلة", "CC BY 2.5"),
    "كرسي": _photo("Chair.jpg", "كرسي", "CC BY-SA 3.0"),
    "مصباح": _photo("Lamp.jpg", "مصباح", "CC BY-SA 3.0"),
    "كتاب": _photo("Book.jpg", "كتاب", "Public domain"),
    "قلم": _photo("Pencil.jpg", "قلم", "CC BY 2.0"),
    "مفتاح": _photo("Key.jpg", "مفتاح", "Public domain"),
    "نظارة": _photo("Sunglasses.jpg", "نظارة شمسية", "CC BY 2.5"),
    "قبعة": _photo("Hat.jpg", "قبعة", "CC BY-SA 3.0"),
    "حذاء": _photo("Shoe.jpg", "حذاء", "CC BY-SA 3.0"),
    "كرة": _photo("Ball.jpg", "كرة", "CC BY-SA 3.0"),
    "وردة": _photo("Flower.jpg", "وردة", "CC BY 2.0"),
    "شمس": _photo("Sun.jpg", "شمس", "CC BY 3.0"),
    "قمر": _photo("Moon.jpg", "قمر", "Public domain"),
    "جبل": _photo("Mountain.jpg", "جبل", "Public domain"),
    "مسجد": _photo("Mosque.jpg", "مسجد", "CC BY 3.0 br"),
    "ثوب": _photo("Dishdasha.jpg", "ثوب", "CC BY 2.0"),
    "سبحة": _photo("Masbaha.jpg", "سبحة", "Public domain"),
    "صقر": _photo("Falcon.jpg", "صقر", "CC BY 2.0"),
    "قطة": _photo("Cat03.jpg", "قطة", "GFDL 1.2"),
    "مظلة": _photo("Umbrella.jpg", "مظلة", "Public domain"),
    "قيثارة": _photo("Guitar.jpg", "قيثارة", "CC BY-SA 3.0"),
    "سنارة": _photo("Fishing_rod.jpg", "سنارة", "CC BY-SA 4.0"),
    "يويو": _photo("Yo-yo.jpg", "يويو", "CC BY-SA 2.0"),
    "باب": _photo("Door.jpg", "باب", "CC BY-SA 3.0"),
    "نار": _photo("Fire.jpg", "نار", "Public domain"),
    "عين": _photo("Eye.jpg", "عين", "Public domain"),
    "عنب": _photo("Grapes.jpg", "عنب", "GFDL 1.2"),
    "أسد": _photo("Lion.jpg", "أسد", "Public domain"),
    "ساعة": _photo("Clock.jpg", "ساعة", "CC BY 2.5"),
    "يد": _photo("Hand.jpg", "يد", "CC BY-SA 4.0"),
    "قدم": _photo("Foot.jpg", "قدم", "CC BY 3.0"),
}
_PHOTO_RAW = [
    ("قهوة", "تمر", "قهوة وتمر", ["ضيافة"], "قهوة حقيقية وتمر حقيقي"),
    ("جمل", "صحراء", "جمل الصحراء", ["سفينة الصحراء"], "جمل في الصحراء"),
    ("كبسة", "سمبوسة", "سفرة سعودية", ["سفرة"], "كبسة وسمبوسة"),
    ("تفاح", "موز", "فواكه", ["فاكهة"], "تفاح وموز"),
    ("بطيخ", "تفاح", "سلطة فواكه", ["فواكه"], "بطيخ وتفاح"),
    ("خبز", "حليب", "فطور", ["فطور صحي"], "خبز وحليب"),
    ("بيتزا", "برجر", "وجبة سريعة", ["أكل سريع"], "بيتزا وبرجر"),
    ("شاي", "تمر", "ضيافة شاي", ["شاي وتمر"], "شاي وتمر"),
    ("دراجة", "جسر", "عبور الجسر", ["دراجة وجسر"], "دراجة تعبر جسرًا"),
    ("قطار", "جسر", "رحلة قطار", ["قطار"], "قطار وجسر"),
    ("قارب", "بحر", "رحلة بحرية", ["قارب"], "قارب في البحر"),
    ("بيت", "نخلة", "بيت ونخلة", ["بيت"], "بيت بجانب نخلة"),
    ("كرسي", "مصباح", "ركن قراءة", ["ركن"], "كرسي ومصباح"),
    ("كتاب", "قلم", "كتابة", ["كتاب وقلم"], "كتاب وقلم"),
    ("مفتاح", "بيت", "مفتاح البيت", ["مفتاح"], "مفتاح وبيت"),
    ("نظارة", "قبعة", "لبس صيفي", ["صيف"], "نظارة وقبعة"),
    ("كرة", "حذاء", "حذاء رياضي", ["حذاء كورة"], "كرة وحذاء"),
    ("وردة", "نخلة", "حديقة", ["حديقه"], "وردة ونخلة"),
    ("شمس", "بحر", "غروب البحر", ["غروب"], "شمس وبحر"),
    ("جبل", "قمر", "ليلة جبلية", ["جبل وقمر"], "جبل وقمر"),
    ("مسجد", "نخلة", "مسجد ونخلة", ["مسجد"], "مسجد ونخلة"),
    ("ثوب", "سبحة", "زي تراثي", ["تراث"], "ثوب وسبحة"),
    ("صقر", "جبل", "صقر الجبل", ["صقر"], "صقر وجبل"),
    ("قطة", "حليب", "قطة وحليب", ["قطة"], "قطة وحليب"),
    ("مظلة", "بحر", "شاطئ", ["شاطي"], "مظلة وبحر"),
    ("قيثارة", "قمر", "ليلة موسيقية", ["موسيقى"], "قيثارة وقمر"),
    # معادلات صوتية بصور واقعية: ادمج صوت الصورة الأولى مع الثانية/الحرف
    ("سنارة", "يويو", "سيناريو", ["سناريو"], "سنا من سنارة + ريو من يويو بالتقريب الصوتي"),
    ("بحر", "ين", "البحرين", ["بحرين"], "بحر + ين"),
    ("كتاب", "ة", "كتابة", ["كتابه"], "كتاب + تاء مربوطة"),
    ("باب", "ا", "بابا", [], "باب + ألف"),
    ("ساعة", "يد", "ساعة يد", ["ساعة اليد"], "ساعة + يد"),
    ("كرة", "قدم", "كرة قدم", ["كرة القدم"], "كرة + قدم"),
    ("مفتاح", "باب", "مفتاح الباب", ["مفتاح باب"], "مفتاح + باب"),
    ("نظارة", "شمس", "نظارة شمسية", ["نظارة شمس"], "نظارة + شمس"),
    ("قهوة", "حليب", "لاتيه", ["قهوة بالحليب"], "قهوة + حليب"),
    ("خبز", "ة", "خبزة", ["خبزه"], "خبز + تاء مربوطة"),
    ("تمر", "ة", "تمرة", ["تمره"], "تمر + تاء مربوطة"),
    ("موز", "ة", "موزة", ["موزه"], "موز + تاء مربوطة"),
    ("تفاح", "ة", "تفاحة", ["تفاحه"], "تفاح + تاء مربوطة"),
    ("قمر", "ية", "قمرية", ["قمريه"], "قمر + ية"),
    ("شمس", "ية", "شمسية", ["شمسيه"], "شمس + ية"),
    ("عين", "عنب", "عين وعنب", ["عنب"], "عين + عنب"),
    ("أسد", "جبل", "أسد الجبل", ["أسد"], "أسد + جبل"),
    ("نار", "مظلة", "نار ومظلة", [], "نار + مظلة"),
    ("قهوة", "كتاب", "قهوة وكتاب", ["قراءة وقهوة"], "قهوة + كتاب"),
    ("تمر", "حليب", "تمر وحليب", ["فطور صحي"], "تمر + حليب"),
    ("جمل", "نخلة", "جمل ونخلة", ["جمل النخلة"], "جمل + نخلة"),
    ("سمبوسة", "شاي", "سمبوسة وشاي", ["سمبوسة وشاهي"], "سمبوسة + شاي"),
    ("بطيخ", "بحر", "بطيخ على البحر", ["بطيخ وبحر"], "بطيخ + بحر"),
    ("دراجة", "شمس", "جولة صباحية", ["دراجة وشمس"], "دراجة + شمس"),
    ("قطار", "جبل", "قطار الجبل", ["قطار وجبل"], "قطار + جبل"),
    ("بيت", "وردة", "بيت الورد", ["بيت ووردة"], "بيت + وردة"),
    ("مصباح", "كتاب", "مصباح القراءة", ["مصباح وكتاب"], "مصباح + كتاب"),
    ("باب", "مصباح", "باب ومصباح", ["مصباح الباب"], "باب + مصباح"),
    ("حذاء", "جبل", "حذاء التسلق", ["حذاء وجبل"], "حذاء + جبل"),
    ("كرة", "قمر", "مباراة ليلية", ["كرة وقمر"], "كرة + قمر"),
    ("وردة", "قمر", "وردة الليل", ["وردة وقمر"], "وردة + قمر"),
    ("صقر", "شمس", "صقر الشمس", ["صقر وشمس"], "صقر + شمس"),
    ("قطة", "كرسي", "قطة على كرسي", ["قطة وكرسي"], "قطة + كرسي"),
    ("نار", "قهوة", "قهوة على النار", ["قهوة نار"], "نار + قهوة"),
]

def _slots(answer):
    return [len(w) for w in answer.split()]


def _build():
    # صور حقيقية موثقة فقط: ألغاز الإيموجي القديمة (_RAW) معزولة ولا تدخل اللعب
    items, seen = [], set()
    for a, b, answer, aliases, explain in _PHOTO_RAW:
        key = _norm(answer)
        if key in seen:
            continue
        seen.add(key)
        items.append({"id": len(items), "parts": [_PHOTOS.get(a, a), "+", _PHOTOS.get(b, b)],
                      "answer": answer, "aliases": aliases, "cat": "صور حقيقية",
                      "diff": 2 if "+" in explain else 1, "explain": explain})
    return items


PUZZLES = _build()
BY_ID = {p["id"]: p for p in PUZZLES}
CATEGORIES = []
for _p in PUZZLES:
    if _p["cat"] not in CATEGORIES:
        CATEGORIES.append(_p["cat"])


def public(p):
    return {"id": p["id"], "parts": p["parts"], "cat": p["cat"], "diff": p["diff"],
            "slots": _slots(p["answer"]), "words": len(p["answer"].split())}


def matches(guess, puzzle):
    g = _norm(guess)
    if not g:
        return False
    names = [_norm(puzzle["answer"])] + [_norm(a) for a in puzzle["aliases"]]
    if g in names or g.replace(" ", "") in [n.replace(" ", "") for n in names]:
        return True
    for n in names:
        cap = 1 if len(n) < 7 else 2
        if len(n) >= 4 and _edit_dist(g, n, cap) <= cap:
            return True
        if len(_phonetic(n)) >= 4 and _edit_dist(_phonetic(guess), _phonetic(n), cap) <= cap:
            return True
    return False


def closeness(guess, puzzle):
    """إيقاع الحلقات: تغذية فورية قرّبت/بعيد دون كشف أي حرف من الجواب."""
    g = _norm(guess).replace(" ", "")
    if not g:
        return "far"
    for name in [puzzle["answer"]] + puzzle["aliases"]:
        n = _norm(name).replace(" ", "")
        if g[:2] == n[:2] or g in n or n in g:
            return "near"
        if len(n) >= 5 and _edit_dist(g, n, 4) <= 4:
            return "near"
    return "far"


def hint_text(puzzle, level):
    answer = puzzle["answer"]
    if level <= 1:
        return f"الفئة: {puzzle['cat']}"
    if level == 2:
        return f"الجواب عربي، {len(answer.split())} كلمة و{len(answer.replace(' ', ''))} حرف"
    if level == 3:
        return f"يبدأ بحرف «{answer[0]}»"
    # نصف الحروف مكشوفة
    out, shown = [], 0
    total = len(answer.replace(" ", ""))
    for ch in answer:
        if ch == " ":
            out.append(" ")
        elif shown < (total + 1) // 2:
            out.append(ch); shown += 1
        else:
            out.append("ـ")
    return "نصف الجواب: " + "".join(out)


def points_for(hints_used, seconds_left):
    return max(10, 100 - 15 * min(4, hints_used)) + max(0, min(50, int(seconds_left)))


class GuessIn(BaseModel):
    puzzle_id: int
    text: str = Field(max_length=80)
    hints_used: int = 0
    seconds_left: float = 0


class HintIn(BaseModel):
    puzzle_id: int
    level: int


@router.get("/picture/decode/bank")
@router.get("/api/picture/decode/bank")
async def decode_bank():
    return {"success": True, "data": {"total": len(PUZZLES), "categories": CATEGORIES,
            "puzzles": [public(p) for p in PUZZLES], "round_seconds": ROUND_SECONDS}}


@router.post("/picture/decode/guess")
@router.post("/api/picture/decode/guess")
async def decode_guess(body: GuessIn):
    p = BY_ID.get(body.puzzle_id)
    if not p:
        raise HTTPException(404, "اللغز غير موجود")
    ok = matches(body.text, p)
    return {"success": True, "data": {"correct": ok, "closeness": "exact" if ok else closeness(body.text, p),
            "points": points_for(body.hints_used, body.seconds_left) if ok else 0,
            "answer": p["answer"] if ok else None, "explain": p["explain"] if ok else None}}


@router.post("/picture/decode/hint")
@router.post("/api/picture/decode/hint")
async def decode_hint(body: HintIn):
    p = BY_ID.get(body.puzzle_id)
    if not p:
        raise HTTPException(404, "اللغز غير موجود")
    level = max(1, min(4, body.level))
    return {"success": True, "data": {"level": level, "hint": hint_text(p, level),
            "cost": 15}}


# ---------------- جماعي: كل ضد كل ----------------
class CreateIn(BaseModel):
    name: str = Field(max_length=40)
    categories: list = Field(default_factory=list)
    team_names: list = Field(default_factory=list)


class JoinIn(BaseModel):
    code: str = Field(max_length=8)
    name: str = Field(max_length=40)
    team: int = 0


class RoomGuessIn(BaseModel):
    name: str = Field(max_length=40)
    text: str = Field(max_length=80)


class RoomHintIn(BaseModel):
    name: str = Field(max_length=40)


def _code():
    while True:
        c = "".join(random.choices(string.ascii_uppercase + string.digits, k=5))
        if c not in ROOMS:
            return c


def _room(code):
    room = ROOMS.get((code or "").upper())
    if not room:
        raise HTTPException(404, "غرفة فك الصورة غير موجودة")
    return room


def _advance(room):
    """ينهي الجولة إذا حلها الجميع أو انتهى وقتها، وينتقل للتالية."""
    if room["phase"] != "playing":
        return
    solved = room["solved"]
    if len(solved) >= len(room["players"]) or time.time() >= room["deadline"]:
        room["phase"] = "reveal"
        room["reveal_until"] = time.time() + 6


def _next(room):
    room["round"] += 1
    if room["round"] >= len(room["puzzle_ids"]):
        room["phase"] = "finished"
        room["winner"] = max(room["scores"], key=room["scores"].get) if room["scores"] else None
    else:
        room["phase"] = "playing"
        room["solved"] = {}
        room["hints"] = {}
        room["buzz"] = None
        room["deadline"] = time.time() + ROUND_SECONDS


def state(room, name=""):
    _advance(room)
    if room["phase"] == "reveal" and time.time() >= room.get("reveal_until", 0):
        _next(room)
    puzzle = BY_ID[room["puzzle_ids"][min(room["round"], len(room["puzzle_ids"]) - 1)]] \
        if room["puzzle_ids"] else None
    data = {
        "code": room["code"], "host": room["host"], "players": room["players"],
        "scores": room["scores"], "phase": room["phase"], "round": room["round"] + 1,
        "rounds_total": len(room["puzzle_ids"]) or ROUNDS,
        "seconds_left": max(0, round(room.get("deadline", 0) - time.time())) if room["phase"] == "playing" else 0,
        "solved": sorted(room["solved"].keys()), "winner": room.get("winner"),
        "player_teams": room.get("player_teams", {}),
        "team_names": room.get("team_names", ["فريق ١", "فريق ٢"]),
        "team_scores": room.get("team_scores", [0, 0]),
        "categories": room.get("categories", []), "buzz": room.get("buzz"),
        "my_hints": room.get("hints", {}).get(name, []),
        "puzzle": public(puzzle) if puzzle and room["phase"] in ("playing", "reveal") else None,
    }
    if room["phase"] in ("reveal", "finished") and puzzle:
        data["answer"] = puzzle["answer"]
        data["explain"] = puzzle["explain"]
    return data


def _save():
    _save_rooms("decode", ROOMS)


@router.post("/picture/decode/create")
@router.post("/api/picture/decode/create")
async def decode_create(body: CreateIn):
    name = body.name.strip()
    if not name:
        raise HTTPException(400, "اكتب اسمك أول")
    code = _code()
    cats = [c for c in body.categories if c in CATEGORIES]
    names = [str(x).strip()[:24] for x in body.team_names][:2]
    ROOMS[code] = {"code": code, "host": name, "players": [name], "scores": {name: 0},
                   "player_teams": {name: 0},
                   "team_names": (names + ["فريق ١", "فريق ٢"])[:2],
                   "team_scores": [0, 0], "categories": cats, "buzz": None,
                   "phase": "waiting", "round": 0, "puzzle_ids": [], "solved": {},
                   "hints": {}, "deadline": 0, "winner": None, "created": time.time()}
    _save()
    return {"success": True, "data": state(ROOMS[code], name)}


@router.post("/picture/decode/join")
@router.post("/api/picture/decode/join")
async def decode_join(body: JoinIn):
    room = _room(body.code)
    name = body.name.strip()
    if not name:
        raise HTTPException(400, "اكتب اسمك أول")
    if name not in room["players"]:
        if room["phase"] != "waiting":
            raise HTTPException(400, "بدأت اللعبة، انتظر الجولة الجاية أو أنشئ غرفة")
        if len(room["players"]) >= MAX_PLAYERS:
            raise HTTPException(400, "الغرفة مليانة")
        room["players"].append(name)
        room["scores"][name] = 0
        room.setdefault("player_teams", {})[name] = 1 if body.team else 0
        _save()
    return {"success": True, "data": state(room, name)}


@router.post("/picture/decode/{code}/start")
@router.post("/api/picture/decode/{code}/start")
async def decode_start(code: str, body: CreateIn):
    room = _room(code)
    if body.name.strip() != room["host"]:
        raise HTTPException(403, "المضيف بس يبدأ اللعبة")
    if room["phase"] not in ("waiting", "finished"):
        raise HTTPException(400, "اللعبة شغالة")
    pool = [p for p in PUZZLES if not room.get("categories") or p["cat"] in room["categories"]] or PUZZLES
    room["puzzle_ids"] = [p["id"] for p in random.sample(pool, min(ROUNDS, len(pool)))]
    room["scores"] = {p: 0 for p in room["players"]}
    room["team_scores"] = [0, 0]
    room["round"] = -1
    room["winner"] = None
    _next(room)
    _save()
    return {"success": True, "data": state(room, body.name.strip())}


@router.get("/picture/decode/{code}/state")
@router.get("/api/picture/decode/{code}/state")
async def decode_state(code: str, name: str = ""):
    return {"success": True, "data": state(_room(code), name.strip())}


@router.post("/picture/decode/{code}/buzz")
@router.post("/api/picture/decode/{code}/buzz")
async def decode_room_buzz(code: str, body: RoomHintIn):
    room = _room(code)
    name = body.name.strip()
    _advance(room)
    if room["phase"] != "playing" or name not in room["players"]:
        raise HTTPException(400, "الجرس وقت اللعب وللاعبين بس")
    if room.get("buzz"):
        raise HTTPException(400, f"الجرس انقفل على {room['buzz']['name']}")
    room["buzz"] = {"name": name, "team": room.get("player_teams", {}).get(name, 0)}
    _save()
    return {"success": True, "data": state(room, name)}


@router.post("/picture/decode/{code}/presenter")
@router.post("/api/picture/decode/{code}/presenter")
async def decode_presenter(code: str, body: RoomGuessIn):
    """تحكم المقدّم: text = skip أو reveal أو next."""
    room = _room(code)
    if body.name.strip() != room["host"]:
        raise HTTPException(403, "المقدّم بس")
    if body.text.strip() in ("skip", "reveal", "next") and room["phase"] == "playing":
        room["phase"] = "reveal"
        room["reveal_until"] = time.time() + 6
        _save()
    return {"success": True, "data": state(room, body.name.strip())}


@router.post("/picture/decode/{code}/guess")
@router.post("/api/picture/decode/{code}/guess")
async def decode_room_guess(code: str, body: RoomGuessIn):
    room = _room(code)
    name = body.name.strip()
    _advance(room)
    if room["phase"] != "playing":
        raise HTTPException(400, "الجولة منتهية")
    if name not in room["players"]:
        raise HTTPException(403, "أنت مو لاعب بهالغرفة")
    if room.get("buzz") and room["buzz"]["name"] != name:
        raise HTTPException(400, f"الجرس عند {room['buzz']['name']}، انتظر دوره")
    if name in room["solved"]:
        return {"success": True, "data": {**state(room, name), "correct": True, "already": True}}
    puzzle = BY_ID[room["puzzle_ids"][room["round"]]]
    if matches(body.text, puzzle):
        left = max(0, room["deadline"] - time.time())
        pts = points_for(len(room["hints"].get(name, [])), left)
        room["solved"][name] = pts
        room["scores"][name] = room["scores"].get(name, 0) + pts
        team = room.get("player_teams", {}).get(name, 0)
        room.setdefault("team_scores", [0, 0])[team] += pts
        room["buzz"] = None
        _advance(room)
        _save()
        return {"success": True, "data": {**state(room, name), "correct": True, "points": pts}}
    room["scores"][name] = max(0, room["scores"].get(name, 0) - 10)
    room["buzz"] = None
    _save()
    return {"success": True, "data": {**state(room, name), "correct": False, "points": -10}}


@router.post("/picture/decode/{code}/hint")
@router.post("/api/picture/decode/{code}/hint")
async def decode_room_hint(code: str, body: RoomHintIn):
    room = _room(code)
    name = body.name.strip()
    _advance(room)
    if room["phase"] != "playing" or name not in room["players"]:
        raise HTTPException(400, "التلميح وقت اللعب وللاعبين بس")
    hints = room["hints"].setdefault(name, [])
    if len(hints) >= 4:
        raise HTTPException(400, "خلصت تلميحاتك الأربعة")
    puzzle = BY_ID[room["puzzle_ids"][room["round"]]]
    hints.append(hint_text(puzzle, len(hints) + 1))
    _save()
    return {"success": True, "data": state(room, name)}
