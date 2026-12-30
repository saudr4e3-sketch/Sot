"""لعبة «تحدي الصور»: لاعبان، كل واحد يرى صورة خصمه ويخمن صورته هو.

الحكم قواعد ذكية داخل اللعبة (لا خدمة خارجية ولا مفاتيح): يفهم الأسئلة
الحرة بالعربي/العامي ويربطها بصفات الصورة (كلمات مفتاحية ونفي)، يقبل
التخمين القريب بمرادفات وتقارب إملائي/صوتي، ويراقب إجابات نعم/لا فينبّه
من كذب أن يراجع إجابته دون كشف الصورة. البوت يضيّق المرشحين من الإجابات
ويختار السؤال الأكثر تفريقًا ويخمّن بثقة محسوبة. حدوده الفعلية: فهمه
قواعدي بالكلمات المفتاحية، لا يفهم كل صياغة حرة أو تلميح غير مباشر.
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

# بنك مميز متداول خليجيًا/سعوديًا + مشاهير وشخصيات معروفة.
# الصور من ويكيميديا كومنز حرة الترخيص فقط، والشخصيات المحمية تُمثَّل
# بإيموجي بأسلوبنا (emoji:) لا بلقطات أو صور أصحابها.
_RAW2 = [
    # سعودي / خليجي
    ("دلة قهوة", ["دلة", "دله", "قهوة عربية"], "☕", "A_dallah_a_traditional_Arabic_coffee_pot_with_cups_and_coffee_beans.jpg", "home edible", "تصب منها القهوة السعودية للضيوف"),
    ("تمر", ["رطب", "سكري"], "🌴", "Dates_fruit.jpg", "edible nature home", "حلو النخلة مع القهوة"),
    ("شماغ", ["غترة", "غتره", "كوفية"], "🧕", "In_Conversation,_Yemen_(12694670333).jpg", "home", "يلبسه الرجال على الراس"),
    ("ثوب", ["دشداشة", "دشداشه"], "👕", "Dishdasha.jpg", "home", "لبس الرجال اليومي بالخليج"),
    ("عباية", ["عبايه"], "🧕", "Islamic_Clothing_Abaya.jpg", "home", "لبس النساء الأسود غالبًا"),
    ("خنجر", ["جنبية", "جنبيه"], "🗡️", "Jambiya.jpg", "home", "سلاح أبيض تراثي منحني"),
    ("سبحة", ["مسبحة", "مسبحه"], "📿", "Masbaha.jpg", "home", "تسبح بها بعد الصلاة"),
    ("مسواك", [], "🪥", "Mishwak.jpg", "home nature", "عود تنظيف الأسنان"),
    ("حناء", ["حنة", "حنه"], "🌿", "Henna_on_foot_in_Morocco.jpg", "home nature", "نقش أحمر على اليد"),
    ("فانوس رمضان", ["فانوس"], "🏮", "Lanterns_from_below.JPG", "home", "ينور ليالي رمضان"),
    ("خيمة بدوية", ["خيمة", "خيمه", "بيت شعر"], "⛺", "Bedouin_Tent,_Syrian_Desert_(5079932783).jpg", "home big nature", "بيت أهل البر"),
    ("سفينة شراعية", ["دهو", "سفينة", "مركب شراعي"], "⛵", "Dhow_boat_Zanzibar.jpg", "vehicle big nature", "مركب الغوص القديم"),
    ("حصان عربي", ["حصان", "خيل"], "🐴", "Halterstandingshotarabianone.jpg", "alive big nature", "أصيل وسريع"),
    ("سباق هجن", ["هجن", "سباق جمال"], "🐪", "DSC_5340_Camel_race_2.jpg", "alive big nature", "رياضة تراثية بالصحراء"),
    ("عود", ["عود بخور"], "🪵", "emoji:🪵", "home nature", "يتبخر به المجلس"),
    ("مبخرة", ["مبخره", "مدخنة"], "♨️", "emoji:♨️", "home", "يحط فيها البخور"),
    ("عقال", [], "⚫", "emoji:⚫", "home", "أسود فوق الشماغ"),
    # أكلات متداولة
    ("كبسة", ["كبسه"], "🍚", "Kabsa.jpg", "edible home", "رز ودجاج أو لحم، ملكة السفرة السعودية"),
    ("مندي", [], "🍖", "Mandi_pit_from_inside.jpg", "edible home", "لحم يندفن بالحفرة"),
    ("مطبق", [], "🥟", "Mutabbaq.jpg", "edible home", "عجينة محشية مقلية حجازية"),
    ("سليق", [], "🍚", "The_Hijazi_Saleeg.jpg", "edible home", "رز أبيض بالحليب من الطائف"),
    ("مجبوس", ["مكبوس"], "🍚", "Machboos.JPG", "edible home", "رز خليجي بالبهارات"),
    ("بلاليط", [], "🍝", "Balaleet_2019.jpg", "edible home", "شعيرية حلوة مع بيض"),
    ("سمبوسة", ["سمبوسه"], "🥟", "Samosa_4.jpg", "edible home", "مثلثات رمضان"),
    ("لقيمات", ["لقيمات بالعسل"], "🍯", "Lokma123.jpg", "edible home", "كرات حلوة مقلية"),
    ("شاورما", ["شاورمه"], "🌯", "Shawarma_2.jpg", "edible home", "سيخ يدور وساندويتش"),
    ("فلافل", ["طعمية", "طعميه"], "🧆", "Falafel_1.JPG", "edible home", "كرات حمص مقلية"),
    ("حمص", [], "🥣", "Lebanese_style_hummus.jpg", "edible home", "غمسة بالطحينة وزيت الزيتون"),
    ("كنافة", ["كنافه"], "🧀", "Künefe.jpg", "edible home", "حلا جبن وشعيرية وقطر"),
    ("بقلاوة", ["بقلاوه"], "🍯", "Baklava(1).png", "edible home", "طبقات وفستق وعسل"),
    ("معمول", [], "🍪", "Mamoul_biscotti_libanesi.jpg", "edible home", "حلا العيد بالتمر"),
    ("شكشوكة", ["شكشوكه"], "🍳", "Shakshuka_by_Calliopejen1.jpg", "edible home", "بيض بصلصة طماطم"),
    ("فول", ["فول مدمس"], "🫘", "Ful_medames_(arabic_meal).jpg", "edible home", "فطور شعبي بالزيت"),
    ("تبولة", ["تبوله"], "🥗", "Tabouleh_1.JPG", "edible home nature", "سلطة بقدونس وبرغل"),
    ("فتوش", [], "🥗", "Fattoush_mixed-salad.jpg", "edible home nature", "سلطة وخبز محمص"),
    ("منسف", [], "🍖", "Mansaf,_the_traditional_dish_of_Jordan.jpg", "edible home big", "لحم وجميد أردني"),
    ("هريس", [], "🥣", "Armenian_Harisa.JPG", "edible home", "قمح ولحم مهروس"),
    ("شاي كرك", ["كرك"], "🍵", "Chai_In_Sakora.jpg", "edible home", "شاي بالحليب والهيل"),
    ("فيمتو", [], "🥤", "Vimto_Can.jpg", "edible home", "مشروب رمضان البنفسجي"),
    # معالم
    ("الكعبة", ["الكعبه", "بيت الله"], "🕋", "The_Ka'ba,_Great_Mosque_of_Mecca,_Saudi_Arabia_(4).jpg", "place big home", "قبلة المسلمين بمكة"),
    ("المسجد النبوي", ["الحرم النبوي"], "🕌", "Masjid_Nabawi_The_Prophet's_Mosque,_Madina.jpg", "place big home", "بالمدينة المنورة وقبته خضراء"),
    ("برج المملكة", ["برج المملكه"], "🏙️", "Kingdom_Centre_Riyadh_2024.jpeg", "place big", "برج الرياض أبو فتحة"),
    ("قلعة المصمك", ["المصمك"], "🏰", "Masmak_Fort_(12753717253).jpg", "place big home", "قلعة طينية تاريخية بالرياض"),
    ("نافورة جدة", ["نافورة الملك فهد"], "⛲", "King_Fahd’s_Fountain.jpg", "place big nature", "أعلى نافورة على البحر بجدة"),
    ("أبراج البيت", ["برج الساعة", "ساعة مكة"], "🕐", "Abraj_Al_Bait_Tower.jpg", "place big", "ساعة عملاقة جنب الحرم"),
    ("برج خليفة", ["برج خليفه"], "🏙️", "Burj_Khalifa_(worlds_tallest_building)_and_the_Dubai_skyline_(25781049892).jpg", "place big", "أطول برج بالعالم بدبي"),
    ("أهرامات الجيزة", ["الأهرامات", "الاهرامات", "هرم"], "🔺", "emoji:🔺", "place big nature", "عجائب مصر القديمة"),
    ("برج إيفل", ["ايفل"], "🗼", "emoji:🗼", "place big", "رمز باريس الحديدي"),
    # مشاهير بصور حرة
    ("كريستيانو رونالدو", ["رونالدو", "الدون", "CR7"], "⚽", "Cristiano_Ronaldo_Croatia_v_Portugal_2_July_2026-075_(cropped).jpg", "alive person", "نجم النصر البرتغالي"),
    ("ميسي", ["ليونيل ميسي"], "⚽", "Leo_Messi_Argentina_v_Egypt_7_July_2026-1.jpg", "alive person", "الأرجنتيني صاحب الكرات الذهبية"),
    ("محمد صلاح", ["صلاح", "مو صلاح"], "⚽", "Mohamed_Salah_2018.jpg", "alive person", "فخر العرب بليفربول"),
    ("نيمار", [], "⚽", "20180610_FIFA_Friendly_Match_Austria_vs._Brazil_Neymar_850_1705.jpg", "alive person", "البرازيلي المهاري"),
    ("مبابي", ["كيليان مبابي"], "⚽", "Kylian_Mbappe_France_v_Senegal_16_June_2026-391_(cropped).jpg", "alive person", "الفرنسي السريع"),
    ("هالاند", ["إيرلينغ هالاند"], "⚽", "Erling_Braut_Haaland_Norway.jpg", "alive person", "وحش مانشستر سيتي النرويجي"),
    ("محمد عبده", ["فنان العرب"], "🎤", "Mohammed_Abdu.jpg", "alive person", "فنان العرب السعودي"),
    ("راشد الماجد", [], "🎤", "Rashed_Al-Majed_(cropped).jpg", "alive person", "مطرب خليجي مشهور"),
    ("عمرو دياب", ["الهضبة"], "🎤", "Amr_Abdul_Baset_Diab.jpg", "alive person", "الهضبة المصري"),
    ("نانسي عجرم", [], "🎤", "Nancy_Ajram_signing_ceremony.jpg", "alive person", "مطربة لبنانية"),
    ("هيفاء وهبي", [], "🎤", "Haifa_Wahbe.jpg", "alive person", "مطربة لبنانية"),
    ("ناصيف زيتون", [], "🎤", "ناصيف_زيتون_07.jpg", "alive person", "مطرب سوري"),
    ("توم كروز", [], "🎬", "Tom_Cruise_at_53rd_Saturn_Awards_2026-01.jpg", "alive person", "نجم مهمة مستحيلة"),
    ("ويل سميث", [], "🎬", "201205025-0812a_Will_Smith.jpg", "alive person", "نجم هوليوود الأسمر"),
    ("ذا روك", ["دوين جونسون"], "💪", "Dwayne_Johnson-1764_(4x5_cropped_with_moderate_headroom).jpg", "alive person big", "المصارع الممثل العضلات"),
    ("جاكي شان", [], "🥋", "Jackie_Chan_2002.jpg", "alive person", "نجم الكونغ فو الكوميدي"),
    ("شاروخان", ["شاه روخ خان"], "🎬", "Shah_Rukh_Khan_graces_the_launch_of_the_new_Santro.jpg", "alive person", "ملك بوليوود"),
    ("مايكل جاكسون", ["ملك البوب"], "🕺", "Michael_Jackson_1983_(3x4_cropped)_(contrast).jpg", "person", "ملك البوب ورقصة القمر"),
    ("ألبرت أينشتاين", ["أينشتاين", "اينشتاين"], "🧠", "Albert_Einstein_Head_cleaned.jpg", "person", "عبقري النسبية وشعره منفوش"),
    ("تايلور سويفت", [], "🎤", "Taylor_Swift_at_the_2023_MTV_Video_Music_Awards_(3).png", "alive person", "مطربة أمريكية عالمية"),
    ("أديل", [], "🎤", "Adele_2016.jpg", "alive person", "صوت بريطاني قوي"),
    ("إيمينيم", [], "🎤", "Eminem_2021_Color_Corrected.jpg", "alive person", "ملك الراب الأبيض"),
    # شخصيات وأعمال معروفة بتمثيل آمن (إيموجي بأسلوبنا أو ملكية عامة)
    ("هاري بوتر", [], "🪄", "emoji:🪄", "person", "الساحر أبو نظارة وندبة"),
    ("سبونج بوب", ["سبونجبوب"], "🧽", "emoji:🧽", "alive person nature", "إسفنجة صفراء بقاع البحر"),
    ("توم وجيري", [], "🐱", "emoji:🐱🐭", "alive person", "قط وفأر يطاردون بعض"),
    ("كونان", ["المحقق كونان"], "🔍", "emoji:🔍", "person", "محقق صغير بنظارة"),
    ("ناروتو", [], "🍥", "emoji:🍥", "person", "نينجا أشقر يحب الرامن"),
    ("لوفي", ["مونكي دي لوفي"], "🏴‍☠️", "emoji:🏴‍☠️", "person", "قرصان القبعة القشية المطاطي"),
    ("غوكو", [], "🐉", "emoji:🐉", "person", "سايان شعر ذهبي"),
    ("سوبرمان", [], "🦸", "emoji:🦸", "person big", "بطل يطير وعباءة حمراء"),
    ("باتمان", [], "🦇", "emoji:🦇", "person", "بطل الوطواط الليلي"),
    ("سبايدرمان", ["الرجل العنكبوت"], "🕷️", "emoji:🕷️", "person", "يتسلق الجدران بالشباك"),
    ("ماريو", [], "🍄", "emoji:🍄", "person", "سباك أحمر يجمع العملات"),
    ("بيكاتشو", [], "⚡", "emoji:⚡", "alive person nature", "بوكيمون أصفر كهربائي"),
    ("شريك", [], "🧅", "emoji:🧅", "person big", "غول أخضر طيب"),
    ("فروزن", ["إلسا", "ملكة الثلج"], "❄️", "emoji:❄️", "person nature", "ملكة الثلج تغني"),
    ("لعبة الحبار", ["سكويد قيم"], "🦑", "emoji:🦑", "person", "مسلسل كوري ألعاب قاتلة"),
    ("تايتانيك", [], "🚢", "RMS_Titanic_3_(cropped_to_ship).jpg", "vehicle big nature", "سفينة غرقت بجبل جليد"),
    ("شرلوك هولمز", ["هولمز"], "🕵️", "Sherlock_Holmes_Portrait_Paget.jpg", "person", "أشهر محقق بريطاني"),
    ("دراكولا", [], "🧛", "emoji:🧛", "person", "مصاص دماء يخاف الشمس"),
    ("ميكي ماوس", ["ميكي"], "🐭", "emoji:🐭", "alive person", "فأر ديزني الأشهر"),
]

# توسعة بنك: فئات إضافية (مهن، رياضة، تقنية، طبيعة، أكل خليجي) بإيموجي آمن.
_RAW3 = [
    ("طبيب", ["دكتور"], "🩺", "emoji:🩺", "person home", "يعالج المرضى بالمستشفى"),
    ("معلم", ["مدرس", "استاذ"], "👨‍🏫", "emoji:👨‍🏫", "person home", "يشرح الدرس بالمدرسة"),
    ("شرطي", ["رجل امن"], "👮", "emoji:👮", "person", "يحفظ الأمن بالشارع"),
    ("رجل إطفاء", ["مطافي", "اطفائي"], "🧑‍🚒", "emoji:🧑‍🚒", "person", "يطفئ الحرائق"),
    ("طيار", ["كابتن"], "🧑‍✈️", "emoji:🧑‍✈️", "person vehicle", "يقود الطائرة"),
    ("طباخ", ["شيف"], "🧑‍🍳", "emoji:🧑‍🍳", "person home edible", "يجهز الأكل بالمطبخ"),
    ("كرة سلة", ["سلة"], "🏀", "emoji:🏀", "home", "تُرمى في حلقة عالية"),
    ("تنس", ["كرة تنس"], "🎾", "emoji:🎾", "nature", "مضرب وكرة صفراء"),
    ("ملاكمة", ["قفاز ملاكمة"], "🥊", "emoji:🥊", "home", "قفازات فوق الحلبة"),
    ("سباحة", ["مسبح"], "🏊", "emoji:🏊", "nature alive", "رياضة بالماء"),
    ("دراجة نارية", ["دباب", "موتور"], "🏍️", "emoji:🏍️", "vehicle", "عجلتين وبنزين وصوت عالي"),
    ("حافلة", ["باص"], "🚌", "emoji:🚌", "vehicle big", "تنقل ركاب كثير"),
    ("هليكوبتر", ["مروحية"], "🚁", "emoji:🚁", "vehicle big", "تطير بمروحة فوقها"),
    ("صاروخ", ["مركبة فضائية"], "🚀", "emoji:🚀", "vehicle big nature", "يطلع للفضاء"),
    ("روبوت", ["انسان الي"], "🤖", "emoji:🤖", "home person", "آلة ذكية تشبه الإنسان"),
    ("كاميرا", ["تصوير"], "📷", "emoji:📷", "home", "تلتقط الصور"),
    ("سماعات", ["سماعة"], "🎧", "emoji:🎧", "home", "تسمع بها لحالك"),
    ("ثلاجة", ["براد"], "🧊", "emoji:🧊", "home big edible", "تحفظ الأكل بارد"),
    ("غسالة", [], "🧺", "emoji:🧺", "home big", "تغسل الملابس"),
    ("مكيف", ["تكييف"], "❄️", "emoji:❄️", "home big", "يبرد الغرفة بالصيف"),
    ("بركان", [], "🌋", "emoji:🌋", "nature big", "جبل يطلع حمم"),
    ("شلال", [], "💦", "emoji:💦", "nature big", "ماء ينزل من عالي"),
    ("قوس قزح", ["قوس المطر"], "🌈", "emoji:🌈", "nature big", "ألوان بعد المطر"),
    ("ثعلب", [], "🦊", "emoji:🦊", "alive nature", "ماكر وبرتقالي"),
    ("بومة", ["بومه"], "🦉", "emoji:🦉", "alive nature", "طائر ليلي عيونه كبيرة"),
    ("سلحفاة", ["سلحفاه"], "🐢", "emoji:🐢", "alive nature", "بطيئة وبيتها على ظهرها"),
    ("فراشة", ["فراشه"], "🦋", "emoji:🦋", "alive nature", "جناحين ملونين"),
    ("جريش", [], "🍲", "emoji:🍲", "edible home", "أكلة نجدية بالقمح واللبن"),
    ("قرصان", ["مصابيب"], "🥞", "emoji:🥞", "edible home", "فطير نجدي مع العسل"),
    ("حنيني", [], "🍮", "emoji:🍮", "edible home", "حلا تمر وخبز بالشتاء"),
    ("عريكة", ["عريكه"], "🍯", "emoji:🍯", "edible home", "حلا جنوبي بالتمر والعسل"),
    ("مرقوق", [], "🍲", "emoji:🍲", "edible home", "عجين وخضار ولحم بقدر واحد"),
    ("برج المملكة", ["المملكة"], "🏙️", "emoji:🏙️", "place big home", "برج الرياض وفيه جسر علوي"),
    ("الكعبة", ["الكعبه", "بيت الله"], "🕋", "emoji:🕋", "place big home", "قبلة المسلمين بمكة"),
    ("المسجد النبوي", ["الحرم النبوي"], "🕌", "emoji:🕌", "place big home", "بالمدينة المنورة وقبته خضراء"),
    ("برج خليفة", ["برج دبي"], "🏗️", "emoji:🏗️", "place big", "أطول برج بالعالم في دبي"),
]

# توسعة منظمة: (الاسم، بدائل، إيموجي، صفات، تلميح، تصنيف، صعوبة 1-3، لون غالب أو None)
# إيموجي آمن بأسلوبنا، لا صور محمية. اللون يخلي الحكم يجاوب أسئلة اللون بثقة،
# وغيابه يعني «ما أعرف» لا جواب غلط.
_RAW4 = [
    ("أرنب", ["ارنب"], "🐰", "alive nature home", "يقفز وأذانه طويلة", "حيوانات", 1, "أبيض"),
    ("زرافة", ["زرافه"], "🦒", "alive big nature", "رقبتها أطول رقبة", "حيوانات", 1, "أصفر"),
    ("بطريق", [], "🐧", "alive nature", "طائر ما يطير ويحب الثلج", "حيوانات", 1, "أسود"),
    ("دولفين", [], "🐬", "alive nature big", "يقفز من البحر وذكي", "حيوانات", 2, "رمادي"),
    ("أخطبوط", ["اخطبوط"], "🐙", "alive nature", "ثمانية أذرع بالبحر", "حيوانات", 2, "وردي"),
    ("نحلة", ["نحله"], "🐝", "alive nature edible", "تصنع العسل وتلسع", "حيوانات", 1, "أصفر"),
    ("عنكبوت", [], "🕷️", "alive nature home", "ينسج شبكة", "حيوانات", 1, "أسود"),
    ("برتقال", ["برتقالة"], "🍊", "edible nature home", "فاكهة الشتاء وفيتامين سي", "أكل", 1, "برتقالي"),
    ("خوخ", [], "🍑", "edible nature home", "فاكهة ناعمة وحلوة", "أكل", 2, "وردي"),
    ("أناناس", ["اناناس"], "🍍", "edible nature home big", "فاكهة استوائية بتاج أخضر", "أكل", 1, "أصفر"),
    ("ذرة", ["ذره"], "🌽", "edible nature home", "صفراء وتشوى على الفحم", "أكل", 1, "أصفر"),
    ("بيض", ["بيضة"], "🥚", "edible home nature", "يُقلى للفطور", "أكل", 1, "أبيض"),
    ("جبن", ["جبنة"], "🧀", "edible home", "أصفر وفيه ثقوب بالرسوم", "أكل", 1, "أصفر"),
    ("عسل", [], "🍯", "edible home nature", "حلو ذهبي من النحل", "أكل", 1, "ذهبي"),
    ("آيسكريم", ["ايسكريم", "بوظة"], "🍦", "edible home", "بارد وحلو بمخروط", "أكل", 1, None),
    ("كيكة", ["كيكه", "كيك"], "🎂", "edible home", "شموع عيد الميلاد عليها", "أكل", 1, None),
    ("مكرونة", ["مكرونه", "باستا"], "🍝", "edible home", "إيطالية طويلة بالصلصة", "أكل", 1, "أصفر"),
    ("سوشي", [], "🍣", "edible home nature", "رز وسمك ني ياباني", "أكل", 2, None),
    ("سيارة", ["سياره", "موتر"], "🚗", "vehicle", "أربع كفرات وتمشي بالشارع", "نقل", 1, None),
    ("شاحنة", ["شاحنه", "تريلا"], "🚚", "vehicle big", "تنقل البضائع بين المدن", "نقل", 1, None),
    ("إسعاف", ["اسعاف", "سيارة اسعاف"], "🚑", "vehicle big", "تجي مع الصافرة للمصابين", "نقل", 1, "أبيض"),
    ("مدرسة", ["مدرسه"], "🏫", "place big home", "يدرس فيها الطلاب", "أماكن", 1, None),
    ("مستشفى", ["مستشفي"], "🏥", "place big home", "يُعالج فيه المرضى", "أماكن", 1, "أبيض"),
    ("مطار", [], "🛫", "place big vehicle", "تقلع منه الطائرات", "أماكن", 1, None),
    ("ملعب", ["استاد"], "🏟️", "place big nature", "تُلعب فيه المباريات الكبيرة", "أماكن", 1, "أخضر"),
    ("سوق", [], "🛍️", "place big home", "تشتري منه أغراضك", "أماكن", 1, None),
    ("مكتبة", ["مكتبه"], "📚", "place home big", "كتب كثيرة وهدوء", "أماكن", 2, None),
    ("ثلج", [], "❄️", "nature", "أبيض وبارد وينزل بالشتاء", "طبيعة", 1, "أبيض"),
    ("مطر", ["غيمة", "سحابة"], "🌧️", "nature big", "ينزل من الغيوم", "طبيعة", 1, "رمادي"),
    ("نار", ["لهب"], "🔥", "nature home", "تحرق وتدفي", "طبيعة", 1, "برتقالي"),
    ("جزيرة", ["جزيره"], "🏝️", "nature place big", "يابسة حولها بحر", "طبيعة", 1, "أخضر"),
    ("كهف", ["غار"], "🕳️", "nature place big", "فتحة مظلمة بالجبل", "طبيعة", 2, "أسود"),
    ("مقص", [], "✂️", "home", "يقص الورق والقماش", "أشياء", 1, None),
    ("مطرقة", ["مطرقه", "شاكوش"], "🔨", "home", "تدق المسامير", "أشياء", 1, None),
    ("فرشاة أسنان", ["فرشاة", "فرشة"], "🪥", "home", "تنظف أسنانك بها", "أشياء", 1, None),
    ("صابون", [], "🧼", "home", "رغوة ونظافة", "أشياء", 1, None),
    ("منشفة", ["منشفه"], "🏖️", "home", "تنشف جسمك بعد الشاور", "أشياء", 2, None),
    ("وسادة", ["وساده", "مخدة"], "🛏️", "home", "تحط راسك عليها بالنوم", "أشياء", 1, "أبيض"),
    ("مرآة", ["مراية", "مرايه"], "🪞", "home", "تشوف وجهك فيها", "أشياء", 1, None),
    ("شمعة", ["شمعه"], "🕯️", "home", "تذوب وتنور بدون كهرباء", "أشياء", 1, "أبيض"),
    ("بالون", ["بالونة"], "🎈", "home nature", "ينفخ ويطير بالحفلات", "أشياء", 1, None),
    ("طائرة ورقية", ["طيارة ورق"], "🪁", "nature home", "تطير بخيط بالهوا", "أشياء", 2, None),
    ("دمية", ["دميه", "عروسة"], "🧸", "home", "لعبة أطفال محشوة", "أشياء", 1, "بني"),
    ("طبل", ["طبلة"], "🥁", "home", "يُدق بالإيقاع بالحفلات", "موسيقى", 1, None),
]

_RAW5 = [
    ("كنغر", [], "🦘", "alive nature big", "يقفز ويحمل صغيره بجيبه", "حيوانات", 2, "بني"),
    ("باندا", [], "🐼", "alive nature big", "أبيض وأسود ويحب الخيزران", "حيوانات", 1, "أبيض"),
    ("ذئب", [], "🐺", "alive nature", "يعوي بالليل ويعيش بقطيع", "حيوانات", 2, "رمادي"),
    ("دب", [], "🐻", "alive nature big", "ضخم ويحب العسل وينام بالشتاء", "حيوانات", 1, "بني"),
    ("غزال", [], "🦌", "alive nature", "رشيق وسريع وله قرون", "حيوانات", 2, "بني"),
    ("خروف", [], "🐑", "alive nature home", "صوفه أبيض ويعطينا اللحم", "حيوانات", 1, "أبيض"),
    ("بطة", ["بطه"], "🦆", "alive nature", "تسبح بالبركة وتقول كواك", "حيوانات", 1, "أصفر"),
    ("نسر", [], "🦅", "alive nature big", "طائر جارح بصره حاد", "حيوانات", 2, "بني"),
    ("قرش", [], "🦈", "alive nature big", "مفترس البحر بأسنان حادة", "حيوانات", 1, "رمادي"),
    ("حوت", [], "🐳", "alive nature big", "أكبر حيوان بالبحر وينفث الماء", "حيوانات", 1, "أزرق"),
    ("سلطعون", ["سرطان البحر"], "🦀", "alive nature", "يمشي بالعرض وله مخالب", "حيوانات", 2, "أحمر"),
    ("مانجو", ["منجا"], "🥭", "edible nature home", "فاكهة صفراء حلوة بالصيف", "أكل", 1, "أصفر"),
    ("رمان", ["رمانة"], "🍎", "edible nature home", "حبات حمراء صغيرة داخل قشرة", "أكل", 2, "أحمر"),
    ("كرز", [], "🍒", "edible nature home", "حبات حمراء صغيرة بعنقود", "أكل", 1, "أحمر"),
    ("تين", [], "🫐", "edible nature home", "فاكهة لينة حلوة من الشام", "أكل", 3, "بنفسجي"),
    ("بخاري", ["رز بخاري"], "🍚", "edible home", "رز بالجزر والزبيب والدجاج", "أكل", 2, "برتقالي"),
    ("برياني", [], "🍛", "edible home", "رز هندي حار بالبهارات", "أكل", 2, "أصفر"),
    ("كشري", [], "🍲", "edible home", "رز وعدس ومكرونة من مصر", "أكل", 2, "بني"),
    ("ورق عنب", ["يالنجي"], "🍃", "edible home nature", "يلف بالرز وينطبخ بالليمون", "أكل", 3, "أخضر"),
    ("دونات", ["دوناتس"], "🍩", "edible home", "حلا دائري بثقب وسكر", "أكل", 1, "وردي"),
    ("كرواسون", [], "🥐", "edible home", "معجنات فرنسية هلالية للفطور", "أكل", 2, "ذهبي"),
    ("مروحة", ["مروحه"], "🌀", "home", "تدور وتبردك بالصيف", "أشياء", 1, None),
    ("خلاط", [], "🥤", "home", "يخلط العصير والفواكه", "أشياء", 2, None),
    ("فرن", [], "🔥", "home big", "يخبز ويشوي بالحرارة", "أشياء", 1, "أسود"),
    ("أريكة", ["كنبة", "صوفا"], "🛋️", "home big", "تجلس عليها بالمجلس", "أشياء", 1, None),
    ("طاولة", ["طاوله", "ميز"], "🪑", "home big", "تحط عليها الأكل والكتب", "أشياء", 1, "بني"),
    ("خزانة", ["دولاب"], "🚪", "home big", "تحفظ فيها الملابس", "أشياء", 2, "بني"),
    ("سلم", ["درج"], "🪜", "home big", "تصعد عليه للأعلى", "أشياء", 1, None),
    ("بطارية", ["بطاريه"], "🔋", "home", "تشغل الأجهزة وتشحن", "تقنية", 1, "أخضر"),
    ("شاحن", ["شاحن جوال"], "🔌", "home", "يوصل جوالك بالكهرباء", "تقنية", 1, "أبيض"),
    ("طابعة", ["طابعه"], "🖨️", "home big", "تطبع الورق بالمكتب", "تقنية", 2, "أبيض"),
    ("ميناء", ["مرسى"], "⚓", "place big nature vehicle", "ترسو فيه السفن", "أماكن", 2, "أزرق"),
    ("متحف", [], "🏛️", "place big home", "آثار وتاريخ معروض للزوار", "أماكن", 2, None),
    ("سينما", [], "🎬", "place big home", "شاشة كبيرة وفشار", "أماكن", 1, "أسود"),
    ("مخبز", ["فرن خبز"], "🥖", "place home", "يبيع الخبز الطازج كل صباح", "أماكن", 2, None),
    ("صيدلية", ["صيدليه"], "💊", "place home", "تشتري منها الدواء", "أماكن", 2, "أخضر"),
    ("فندق", [], "🏨", "place big home", "تنام فيه بالسفر", "أماكن", 1, None),
    ("شاطئ", ["شاطي", "ساحل"], "🏖️", "place nature big", "رمل وبحر ومظلات", "أماكن", 1, "أزرق"),
    ("ممرض", ["ممرضة"], "🩺", "person home", "يساعد الطبيب ويعتني بالمرضى", "مهن", 2, "أبيض"),
    ("سباك", [], "🔧", "person home", "يصلح المواسير والتسريبات", "مهن", 2, None),
    ("مصور", ["مصور فوتوغرافي"], "📸", "person", "يلتقط الصور بالكاميرا", "مهن", 2, None),
    ("خباز", [], "👨‍🍳", "person home", "يخبز الخبز من الفجر", "مهن", 2, "أبيض"),
    ("حلاق", [], "💈", "person home", "يقص الشعر ويرتب اللحية", "مهن", 1, None),
    ("رائد فضاء", ["رائد الفضاء"], "👨‍🚀", "person vehicle", "يسافر بصاروخ خارج الأرض", "مهن", 2, "أبيض"),
    ("برق", [], "⚡", "nature big", "وميض بالسماء مع المطر", "طبيعة", 2, "أصفر"),
    ("واحة", ["واحه"], "🌴", "nature place big", "ماء ونخل وسط الصحراء", "طبيعة", 3, "أخضر"),
    ("صدفة", ["صدفه"], "🐚", "nature home", "تلقاها على رمل البحر", "طبيعة", 2, "وردي"),
    ("مرجان", ["شعاب مرجانية"], "🪸", "nature big", "ملون تحت البحر وبيت للأسماك", "طبيعة", 3, "وردي"),
]

# ألوان غالبة لعناصر قديمة معروفة اللون، عشان الحكم ما يخمن
_COLORS = {
    "قطة": None, "أسد": "ذهبي", "نمر": "برتقالي", "بقرة": "أبيض", "جمل": "بني",
    "تفاح": "أحمر", "موز": "أصفر", "عنب": "بنفسجي", "بطيخ": "أخضر", "فراولة": "أحمر",
    "ليمون": "أصفر", "طماطم": "أحمر", "جزر": "برتقالي", "قهوة": "بني", "شاي": "بني",
    "حليب": "أبيض", "شجرة": "أخضر", "وردة": "أحمر", "شمس": "أصفر", "قمر": "أبيض",
    "نخلة": "أخضر", "عباية": "أسود", "تمر": "بني", "فيمتو": "بنفسجي", "الكعبة": "أسود",
    "سبونج بوب": "أصفر", "بيكاتشو": "أصفر", "شريك": "أخضر", "دراجة": None,
}
_CATS = [("person", "شخصيات"), ("place", "معالم وأماكن"), ("vehicle", "نقل"),
         ("edible", "أكل ومشروبات"), ("alive", "حيوانات"), ("nature", "طبيعة")]
_KNOWN_ATTRS = {"alive", "edible", "home", "big", "nature", "vehicle", "person", "place"}


def _key(text):
    t = unicodedata.normalize("NFKC", (text or "").strip().lower())
    for a, b in [("إ", "ا"), ("أ", "ا"), ("آ", "ا"), ("ة", "ه"), ("ى", "ي"), ("ؤ", "و"), ("ئ", "ي")]:
        t = t.replace(a, b)
    t = re.sub(r"^(ال|و)", "", t)
    return re.sub(r"\s+", " ", t).strip()


def _image_url(file, emoji):
    if file.startswith("emoji:"):
        # تمثيل آمن بأسلوبنا للشخصيات المحمية: بطاقة إيموجي كبيرة
        import urllib.parse as _up
        svg = ("<svg xmlns='http://www.w3.org/2000/svg' width='800' height='600'>"
               "<rect width='800' height='600' fill='#FFC800'/>"
               f"<text x='400' y='360' font-size='240' text-anchor='middle'>{emoji}</text></svg>")
        return "data:image/svg+xml;charset=utf-8," + _up.quote(svg)
    if file.startswith("http"):
        return file
    import urllib.parse as _up
    return IMG.format(_up.quote(file))


def _build_bank():
    """فحص وعزل قبل اللعب: مكرر أو ناقص أو صفة مجهولة ما يدخل البنك أبدًا."""
    bank, quarantine, seen = [], [], set()
    rows = [(n, a, e, f, at, h, None, None, _COLORS.get(n)) for n, a, e, f, at, h in (_RAW + _RAW2 + _RAW3)]
    rows += [(n, a, e, "emoji:" + e, at, h, c, d, col) for n, a, e, at, h, c, d, col in (_RAW4 + _RAW5)]
    for name, aliases, emoji, file, attrs, hint, cat, diff, color in rows:
        attr_set = set((attrs or "").split())
        reason = None
        if not (name and emoji and hint and file):
            reason = "بيانات ناقصة"
        elif not attr_set or not attr_set <= _KNOWN_ATTRS:
            reason = "صفات ناقصة أو مجهولة"
        elif _key(name) in seen:
            reason = "اسم مكرر"
        if reason:
            quarantine.append({"name": name, "reason": reason})
            continue
        seen.add(_key(name))
        bank.append({
            "id": len(bank), "name": name, "aliases": list(aliases or []), "emoji": emoji,
            "image": _image_url(file, emoji), "attrs": attr_set, "hint": hint,
            "cat": cat or next((label for k, label in _CATS if k in attr_set), "أشياء"),
            "diff": diff or (1 if aliases else 2), "color": color,
        })
    return bank, quarantine


BANK, BANK_QUARANTINE = _build_bank()

QUICK_QUESTIONS = [
    {"key": "alive", "text": "هل اللي بصورتي حي؟"},
    {"key": "edible", "text": "هل يؤكل أو يُشرب؟"},
    {"key": "home", "text": "هل يوجد في البيت؟"},
    {"key": "big", "text": "هل هو كبير الحجم؟"},
    {"key": "nature", "text": "هل هو من الطبيعة؟"},
    {"key": "vehicle", "text": "هل هو وسيلة نقل؟"},
    {"key": "person", "text": "هل هو شخص أو شخصية مشهورة؟"},
    {"key": "place", "text": "هل هو مكان أو معلم معروف؟"},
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
    if any(len(n) >= 2 and (n in g or g in n) for n in names):
        return True
    # تقارب إملائي/صوتي: خطأ حرف لحرف أو حرفين للكلمات الطويلة، وتقارب نطق
    gp = _phonetic(guess)
    for n in names:
        cap = 1 if len(n) < 7 else 2
        if len(n) >= 4 and _edit_dist(g, n, cap) <= cap:
            return True
        np_ = _phonetic(n)
        if len(np_) >= 4 and _edit_dist(gp, np_, cap) <= cap:
            return True
    return False


# ---------- الحكم الذكي: فهم أسئلة حرة عربي/عامي + تخمين قريب ----------
_ATTR_WORDS = {
    "alive": ["حي", "يتحرك", "يتنفس", "يمشي", "يطير", "يسبح", "روح", "حيوان", "طير", "طائر", "انسان", "إنسان", "بشر"],
    "edible": ["يؤكل", "ينوكل", "تنوكل", "يناكل", "تتاكل", "ياكل", "تاكل", "أكل", "اكل", "طعام", "يشرب", "تشرب", "ينشرب", "تنشرب", "مشروب", "فاكهة", "فاكهه", "خضار", "حلا", "وجبة", "وجبه", "أكلة", "اكله"],
    "home": ["بيت", "منزل", "داخل", "غرفة", "غرفه", "مطبخ", "مجلس", "يلبس", "تلبس", "لبس", "أثاث", "اثاث"],
    "big": ["كبير", "كبيره", "ضخم", "عملاق", "طويل", "واسع", "ثقيل"],
    "nature": ["طبيعة", "طبيعه", "برا", "خارج", "بر", "صحراء", "بحر", "سماء", "شجرة", "شجره", "نبات"],
    "vehicle": ["وسيلة نقل", "وسيله نقل", "سيارة", "سياره", "مركبة", "مركبه", "يمشي على", "يطير ب", "ركوب", "تنقل", "عجلات", "كفرات"],
    "person": ["شخص", "شخصية", "شخصيه", "مشهور", "ممثل", "لاعب", "مغني", "انسان", "إنسان", "بشر", "رجل", "امرأة", "امراه"],
    "place": ["مكان", "معلم", "مدينة", "مدينه", "برج", "مبنى", "مبني", "دولة", "دوله", "موقع"],
}
_SMALL_WORDS = ["صغير", "صغيره", "خفيف", "قصير"]
_NEG_WORDS = ["مو", "ما هو", "ماهو", "ليس", "غير", "مش", "لا يوجد", "مب"]
_YES_WORDS = {"اي", "إي", "ايه", "نعم", "صح", "ايوا", "ايوه", "yes", "✅"}
_NO_WORDS = {"لا", "لأ", "كلا", "no", "❌"}

def parse_free_question(text: str):
    """يربط سؤالًا حرًا بصفة قابلة للفحص. يرجع (key, negated) أو None."""
    t = _norm(re.sub(r"[؟?!.،,]", " ", text or ""))
    if not t:
        return None
    for color in ("أحمر", "احمر", "أزرق", "ازرق", "أخضر", "اخضر", "أصفر", "اصفر",
                  "أسود", "اسود", "أبيض", "ابيض", "وردي", "بنفسجي", "برتقالي",
                  "بني", "رمادي", "ذهبي"):
        if _norm(color) in t.split() or f"لونه {_norm(color)}" in t or f"لونها {_norm(color)}" in t:
            canon = {"احمر": "أحمر", "ازرق": "أزرق", "اخضر": "أخضر", "اصفر": "أصفر",
                     "اسود": "أسود", "ابيض": "أبيض"}.get(color, color)
            negated = any(_norm(n) in t for n in _NEG_WORDS)
            return (f"color:{canon}", negated)
    # صغير = عكس كبير (الكلمات تُطبّع مثل النص: يؤكل ← يوكل)
    if any(_norm(w) in t for w in _SMALL_WORDS):
        return ("big", True)
    best, best_len = None, 0
    for key, words in _ATTR_WORDS.items():
        for w in words:
            nw = _norm(w)
            if nw and nw in t and len(nw) > best_len:
                best, best_len = key, len(nw)
    if not best:
        return None
    negated = any(_norm(n) in t for n in _NEG_WORDS)
    return (best, negated)

def _phonetic(s: str) -> str:
    s = _norm(s)
    for a, b in [("ص", "س"), ("ض", "د"), ("ط", "ت"), ("ذ", "ز"), ("ث", "س"),
                 ("ق", "ك"), ("غ", "ك"), ("ح", "ه"), ("ع", "ا")]:
        s = s.replace(a, b)
    s = re.sub(r"\bال", "", s)
    return re.sub(r"(.)\1+", r"\1", s).strip()

def _edit_dist(a: str, b: str, cap: int = 2) -> int:
    if abs(len(a) - len(b)) > cap:
        return cap + 1
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
        if min(prev) > cap:
            return cap + 1
    return prev[-1]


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


def _truth(item, key, negated=False):
    """True/False، أو None إذا الحكم ما يعرف (لون غير مسجل) فلا يجاوب غلط."""
    if key.startswith("color:"):
        if not item.get("color"):
            return None
        val = item["color"] == key.split(":", 1)[1]
    else:
        val = key in item["attrs"]
    return (not val) if negated else val


_RECENT = {}


def _pick_for(name, used_ids):
    """يختار صورة ما تكررت على اللاعب مؤخرًا قدر الإمكان."""
    recent = _RECENT.setdefault(name, [])
    pool = [it for it in BANK if it["id"] not in used_ids and it["id"] not in recent]
    if not pool:
        pool = [it for it in BANK if it["id"] not in used_ids] or BANK
    pick = random.choice(pool)
    recent.append(pick["id"])
    del recent[:-30]
    return pick


def _new_room(host: str, vs_bot: bool):
    code = "".join(random.choices("ABCDEFGHJKMNPQRSTUVWXYZ23456789", k=5))
    while code in ROOMS:
        code = "".join(random.choices("ABCDEFGHJKMNPQRSTUVWXYZ23456789", k=5))
    first = _pick_for(host, set())
    picks = [first, _pick_for(BOT if vs_bot else host + "#2", {first["id"]})]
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
        "my_hints": ([f"تصنيف صورتك: {room['pictures'][name]['cat']}",
                      f"أول حرف: «{room['pictures'][name]['name'][0]}» وعدد حروفها {len(room['pictures'][name]['name'].replace(' ', ''))}",
                      room["pictures"][name]["hint"]] if (is_player and room["hint_shown"] and name in room["pictures"]) else []),
        "explanation": ({p: room["pictures"][p]["hint"] for p in players if p in room["pictures"]} if reveal else None),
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
    """البوت يضيّق المرشحين من إجابات الخصم، يختار السؤال الأكثر تفريقًا،
    ويخمّن بثقة محسوبة من عدد المرشحين المتبقين وكلمات التلميح."""
    if room["finished"] or not room["vs_bot"] or room["turn"] != BOT or room["pending"]:
        return
    cands = _bot_candidates(room)
    if not cands:
        room["turn"] = _other(room, BOT)
        return
    # ترتيب بالتلميح إذا ظهر: تشابه كلمات تلميح البوت مع تلميحات المرشحين
    if room["hint_shown"]:
        hint_words = set(_norm(room["pictures"][BOT]["hint"]).split())
        cands = sorted(cands, key=lambda it: -len(hint_words & set(_norm(it["hint"]).split())))
    confidence = round(100 / len(cands))
    late = room["questions_done"] >= 12
    if len(cands) <= 1 or (len(cands) <= 3 and late) or (room["hint_shown"] and len(cands) <= 2):
        pick = cands[0] if room["hint_shown"] else random.choice(cands)
        _msg(room, "guess", BOT, f"أخمن بثقة {confidence}% إن صورتي: {pick['name']}")
        if guess_matches(pick["name"], room["pictures"][BOT]):
            _finish(room, BOT)
        else:
            _msg(room, "referee", "الحكم ⚖️", f"لا يا {BOT}، مو {pick['name']}. كمّلوا.")
            room["bot_known"][f"not_{pick['id']}"] = True
            room["turn"] = _other(room, BOT)
        return
    remaining = [q for q in QUICK_QUESTIONS if q["key"] not in room["bot_asked"]]
    if not remaining:
        # خلصت الأسئلة المفرّقة: خمّن الأقرب بثقته المحسوبة
        pick = cands[0]
        _msg(room, "guess", BOT, f"أخمن بثقة {confidence}% إن صورتي: {pick['name']}")
        if guess_matches(pick["name"], room["pictures"][BOT]):
            _finish(room, BOT)
        else:
            _msg(room, "referee", "الحكم ⚖️", f"لا يا {BOT}، مو {pick['name']}. كمّلوا.")
            room["bot_known"][f"not_{pick['id']}"] = True
            room["turn"] = _other(room, BOT)
        return
    # السؤال الأكثر تفريقًا: يقسم المرشحين أقرب ما يكون للنصف
    def split_score(q):
        yes = sum(1 for it in cands if q["key"] in it["attrs"])
        return abs(len(cands) - 2 * yes)
    q = min(remaining, key=split_score)
    room["bot_asked"].append(q["key"])
    room["pending"] = {"asker": BOT, "target": _other(room, BOT), "key": q["key"], "text": q["text"]}
    _msg(room, "question", BOT, q["text"])


@router.get("/picture/bank-info")
@router.get("/api/picture/bank-info")
async def bank_info():
    """معلومات بنك الصور: العدد وتوزيع الصفات، لعرضها بالواجهة."""
    from collections import Counter
    traits = Counter()
    for item in BANK:
        traits.update(item["attrs"])
    from collections import Counter as _C
    return {"data": {"total": len(BANK), "traits": dict(traits),
                      "categories": dict(_C(it["cat"] for it in BANK)),
                      "difficulties": dict(_C(str(it["diff"]) for it in BANK)),
                      "with_color": sum(1 for it in BANK if it.get("color")),
                      "quarantined": len(BANK_QUARANTINE),
                      "quick_questions": [q["text"] for q in QUICK_QUESTIONS]}}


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
        room["pictures"][name] = _pick_for(name, used)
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
    pending = room["pending"]
    # جواب نعم/لا بالشات على سؤال منتظر: الحكم يفحص الصدق
    if pending and pending["target"] == name and _norm(text) in (_YES_WORDS | _NO_WORDS):
        said_yes = _norm(text) in _YES_WORDS
        truth = _truth(room["pictures"][name], pending["key"], pending.get("negated", False))
        if truth is None:
            truth = said_yes  # لون غير مسجل: لا نتهم اللاعب بالكذب
        _msg(room, "answer", name, "إي ✅" if said_yes else "لا ❌")
        if said_yes != truth:
            _msg(room, "referee", "الحكم ⚖️",
                 f"⚠️ يا {name}، راجع إجابتك: جوابك ما يطابق الصورة اللي عند خصمك. "
                 "الصح بينحسب، ولا نكشف الصورة.")
        if pending["asker"] == BOT and not pending["key"].startswith("color:"):
            room["bot_known"][pending["key"]] = (pending["key"] in room["pictures"][name]["attrs"])
        room["pending"] = None
        room["questions_done"] += 1
        room["turn"] = name
        _maybe_hint_or_finish(room)
        return {"success": True, "data": state_for(room, name)}
    # سؤال حر بدورك: الحكم يربطه بصفة ويحوّله لسؤال رسمي
    if (name in room["players"] and len(room["players"]) == 2 and not pending
            and not room["finished"] and room["turn"] == name
            and ("؟" in text or "?" in text or text.startswith(("هل", "وش", "ايش", "إيش")))):
        parsed = parse_free_question(text)
        if parsed:
            key, negated = parsed
            target = _other(room, name)
            _msg(room, "question", name, text)
            if target == BOT:
                truth = _truth(room["pictures"][BOT], key, negated)
                if truth is None:
                    _msg(room, "referee", "الحكم ⚖️",
                         "لونها مو مسجل عندي فما أجاوب غلط 🤔 اسأل عن صفة ثانية، ودورك ما راح.")
                    return {"success": True, "data": state_for(room, name)}
                _msg(room, "answer", BOT, "إي ✅" if truth else "لا ❌")
                room["questions_done"] += 1
                room["turn"] = BOT
                _maybe_hint_or_finish(room)
                _bot_turn(room)
            else:
                room["pending"] = {"asker": name, "target": target, "key": key,
                                   "text": text, "negated": negated}
            return {"success": True, "data": state_for(room, name)}
        _msg(room, "chat", name, text[:300])
        _msg(room, "referee", "الحكم ⚖️",
             "ما قدرت أربط سؤالك بصفة أفحصها 🤔 جرّب: هل هو حي؟ يؤكل؟ في البيت؟ "
             "كبير؟ من الطبيعة؟ وسيلة نقل؟ شخص مشهور؟ مكان معروف؟ أو لونه؟ أو استخدم الأسئلة السريعة.")
        return {"success": True, "data": state_for(room, name)}
    _msg(room, "chat", name, text[:300])
    return {"success": True, "data": state_for(room, name)}
