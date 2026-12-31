'use client'

import GameArt from '@/components/GameArt'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import SocialPresence from '@/components/SocialPresence'
import { awardSessionOnce } from '@/lib/feedback'

// لعبة رقم 3 «تخمين الصور»: لغز تركيبي صوتي، جماعي أحمر/أزرق على شاشة واحدة وفردي.
// بنك ألغاز أصلي: إيموجي + صور واقعية من Wikimedia Commons بترخيص موثق لكل صورة. لا بنترست/سوشال بلا ترخيص.

type PhotoPart = { img: string; label: string; license: string; source: string }
type Puzzle = { parts: (string | PhotoPart)[]; answer: string; aliases?: string[]; cat: string; hint2: string }
const ph = (file: string, label: string, license: string): PhotoPart => ({
  img: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=600`,
  label, license, source: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`,
})

const PUZZLES: Puzzle[] = [
  { parts: ['🌻', '☀️'], answer: 'دوار الشمس', cat: 'نبات', hint2: 'زهرة صفراء كبيرة تتبع النور' },
  { parts: ['🐴', '🌊'], answer: 'حصان البحر', cat: 'حيوان بحري', hint2: 'صغير ويسبح واقفًا' },
  { parts: ['⭐', '🌊'], answer: 'نجم البحر', cat: 'حيوان بحري', hint2: 'له خمسة أذرع غالبًا' },
  { parts: ['⚽', '🦶'], answer: 'كرة قدم', aliases: ['كرة القدم', 'فوتبول'], cat: 'رياضة', hint2: 'اللعبة الأشهر عندنا' },
  { parts: ['🟠', '🧺'], answer: 'كرة سلة', aliases: ['كرة السلة'], cat: 'رياضة', hint2: 'تُرمى في حلقة عالية' },
  { parts: ['🍯', '🐝'], answer: 'عسل النحل', aliases: ['عسل'], cat: 'أكل', hint2: 'حلو وذهبي ويُجمع من الخلية' },
  { parts: ['🚢', '🏜️'], answer: 'سفينة الصحراء', aliases: ['جمل', 'الجمل'], cat: 'حيوان', hint2: 'يتحمل العطش ويمشي في الرمل' },
  { parts: ['👑', '🌳'], answer: 'ملك الغابة', aliases: ['أسد', 'الأسد'], cat: 'حيوان', hint2: 'له لبدة وزئيره يخوّف' },
  { parts: ['🍞', '🔥'], answer: 'خبز محمص', aliases: ['توست'], cat: 'أكل', hint2: 'يُقدَّم مع الفطور ومقرمش' },
  { parts: ['☕', '🥛'], answer: 'قهوة بالحليب', aliases: ['لاتيه'], cat: 'مشروب', hint2: 'مشروب صباحي خفيف اللون' },
  { parts: ['🍵', '🟢'], answer: 'شاي أخضر', cat: 'مشروب', hint2: 'يُشرب بدون سكر غالبًا عند أهل الصحة' },
  { parts: ['🥚', '🐔'], answer: 'بيض الدجاج', aliases: ['بيض'], cat: 'أكل', hint2: 'يُقلى أو يُسلق للفطور' },
  { parts: ['🧶', '🐑'], answer: 'صوف الخروف', aliases: ['صوف'], cat: 'ملابس', hint2: 'يُصنع منه الشتوي الدافئ' },
  { parts: ['🐟', '🔥'], answer: 'سمك مشوي', cat: 'أكل بحري', hint2: 'يُقدَّم مع الليمون والأرز' },
  { parts: ['🍗', '🔥'], answer: 'دجاج مشوي', aliases: ['دجاج شواية'], cat: 'أكل', hint2: 'على الفحم ألذ' },
  { parts: ['🔑', '🏠'], answer: 'مفتاح البيت', cat: 'أغراض', hint2: 'بدونه تقف عند الباب' },
  { parts: ['🔑', '🚗'], answer: 'مفتاح السيارة', aliases: ['ريموت السيارة'], cat: 'أغراض', hint2: 'يفتح ويشغّل' },
  { parts: ['🎒', '🏫'], answer: 'حقيبة مدرسة', aliases: ['شنطة مدرسة', 'حقيبة المدرسة'], cat: 'مدرسة', hint2: 'على ظهر الطالب كل صباح' },
  { parts: ['🖊️', '💧'], answer: 'قلم حبر', cat: 'مدرسة', hint2: 'يكتب بالأزرق غالبًا' },
  { parts: ['👓', '☀️'], answer: 'نظارة شمسية', aliases: ['نظارة شمس'], cat: 'لبس', hint2: 'تحمي عينك من الوهج' },
  { parts: ['⌚', '✋'], answer: 'ساعة يد', cat: 'لبس', hint2: 'تلبسها في معصمك' },
  { parts: ['📷', '📱'], answer: 'كاميرا جوال', aliases: ['كاميرا الجوال'], cat: 'تقنية', hint2: 'تصوّر بها كل يوم' },
  { parts: ['🎧', '👂'], answer: 'سماعات أذن', aliases: ['سماعة'], cat: 'تقنية', hint2: 'تسمع بها بدون إزعاج' },
  { parts: ['👟', '🏅'], answer: 'حذاء رياضي', aliases: ['جزمة رياضية'], cat: 'لبس', hint2: 'للجري والتمرين' },
  { parts: ['🍦', '🍫'], answer: 'آيسكريم شوكولاتة', aliases: ['ايسكريم شوكولاته', 'آيس كريم شوكولاتة', 'ايس كريم شوكولاته', 'آيس كريم', 'ايس كريم', 'ايسكريم', 'بوظة شوكولاتة'], cat: 'حلا', hint2: 'بارد وبني وحلو' },
  { parts: ['🎂', '🎉'], answer: 'كيكة عيد ميلاد', aliases: ['كيكة ميلاد'], cat: 'حلا', hint2: 'عليها شموع وتُقطع بالاحتفال' },
  { parts: ['☂️', '🌧️'], answer: 'مظلة مطر', aliases: ['مظلة'], cat: 'أغراض', hint2: 'تحميك إذا نزل المطر' },
  { parts: ['🧍', '❄️'], answer: 'رجل ثلج', aliases: ['رجل الثلج'], cat: 'شتاء', hint2: 'يُبنى في الثلج وأنفه جزرة' },
  { parts: ['🚗', '🔥'], answer: 'سيارة إطفاء', aliases: ['مطافي', 'سيارة المطافي'], cat: 'مركبة', hint2: 'حمراء وتأتي مع الصافرة' },
  { parts: ['🚗', '➕'], answer: 'سيارة إسعاف', aliases: ['إسعاف'], cat: 'مركبة', hint2: 'تنقل المصابين للمستشفى' },
  { parts: ['🎫', '✈️'], answer: 'تذكرة طيران', aliases: ['تذكرة طيارة'], cat: 'سفر', hint2: 'بدونها ما تركب الطيارة' },
  { parts: ['🏮', '🌙'], answer: 'فانوس رمضان', aliases: ['فانوس'], cat: 'رمضان', hint2: 'يضيء ليالي الشهر الفضيل' },
  { parts: ['☕', '🐪'], answer: 'قهوة عربية', aliases: ['قهوة سعودية', 'دلة قهوة'], cat: 'ضيافة', hint2: 'تُقدَّم بالدلة مع التمر' },
  { parts: ['🌴', '🍬'], answer: 'تمر النخلة', aliases: ['تمر', 'رطب'], cat: 'أكل سعودي', hint2: 'حلو ويُقدَّم مع القهوة' },
  { parts: ['🐄', '🥛'], answer: 'حليب البقر', aliases: ['حليب'], cat: 'مشروب', hint2: 'أبيض ويُشرب مع الفطور' },
  { parts: ['🍎', '🟢'], answer: 'تفاح أخضر', cat: 'فاكهة', hint2: 'حامض شوي ومقرمش' },
  { parts: ['☕', '🌴', '🍬'], answer: 'قهوة وتمر', aliases: ['قهوه وتمر', 'ضيافة سعودية'], cat: 'ضيافة', hint2: 'أول ما يُقدَّم للضيف عندنا' },
  { parts: ['🐪', '🏜️', '☀️'], answer: 'جمل الصحراء', aliases: ['بعير', 'سفينة الصحراء'], cat: 'حيوان', hint2: 'يمشي بالرمل تحت الشمس' },
  { parts: ['⚽', '🏟️', '🏆'], answer: 'كأس العالم', aliases: ['كاس العالم', 'مونديال'], cat: 'رياضة', hint2: 'أكبر بطولة كورة بالدنيا' },
  { parts: ['🌙', '🕌', '🏮'], answer: 'ليالي رمضان', aliases: ['رمضان'], cat: 'رمضان', hint2: 'سهر وعبادة وفوانيس' },
  { parts: ['🦁', '👑'], answer: 'ملك الأسود', aliases: ['الأسد الملك'], cat: 'حيوان', hint2: 'فيلم رسوم مشهور بالسافانا' },
  { parts: ['🐝', '🏠'], answer: 'بيت النحل', aliases: ['خلية', 'خلية النحل'], cat: 'حيوان', hint2: 'فيه العسل والشمع' },
  { parts: ['🍟', '🥔'], answer: 'بطاطس مقلية', aliases: ['بطاطس مقلي', 'فرايز'], cat: 'أكل', hint2: 'ذهبية ومقرمشة مع البرجر' },
  { parts: ['🍔', '🍟'], answer: 'وجبة البرجر', aliases: ['برجر وبطاطس'], cat: 'أكل', hint2: 'وجبة سريعة كاملة' },
  { parts: ['☕', '🍫'], answer: 'قهوة بالشوكولاتة', aliases: ['موكا'], cat: 'مشروب', hint2: 'مشروب كافيه حلو' },
  { parts: ['🧃', '🍊'], answer: 'عصير برتقال', aliases: ['عصير'], cat: 'مشروب', hint2: 'فيتامين سي بالفطور' },
  { parts: ['🚑', '🏥'], answer: 'طوارئ المستشفى', aliases: ['طوارئ'], cat: 'صحة', hint2: 'قسم الحالات العاجلة' },
  { parts: ['💊', '🤒'], answer: 'دواء الحرارة', aliases: ['خافض حرارة', 'مسكن'], cat: 'صحة', hint2: 'يؤخذ إذا ارتفعت الحرارة' },
  { parts: ['🏫', '🚌'], answer: 'باص المدرسة', aliases: ['حافلة مدرسة', 'باص مدرسة'], cat: 'مدرسة', hint2: 'يوصّل الطلاب الصباح' },
  { parts: ['📚', '🎒'], answer: 'كتب المدرسة', aliases: ['كتب'], cat: 'مدرسة', hint2: 'ثقيلة بالشنطة' },
  { parts: ['⚽', '👟'], answer: 'حذاء كورة', aliases: ['جزمة كورة', 'حذاء كرة قدم'], cat: 'رياضة', hint2: 'فيه مسامير للملعب' },
  { parts: ['🏊', '🥽'], answer: 'نظارة سباحة', aliases: ['نظارة مسبح'], cat: 'رياضة', hint2: 'تحمي عينك من الكلور' },
  { parts: ['🌧️', '⛈️'], answer: 'مطر ورعد', aliases: ['عاصفة مطرية'], cat: 'طقس', hint2: 'جو شتوي صاخب' },
  { parts: ['☀️', '🏖️'], answer: 'شاطئ مشمس', aliases: ['بحر وشمس'], cat: 'طقس', hint2: 'يوم سباحة وتشميس' },
  { parts: ['🐪', '🌴'], answer: 'جمل ونخلة', aliases: ['واحة'], cat: 'سعودي', hint2: 'مشهد من قلب الصحراء' },
  { parts: ['🕌', '🌙'], answer: 'مسجد رمضان', aliases: ['تراويح'], cat: 'رمضان', hint2: 'صلاة الليل بالشهر الفضيل' },
  { parts: ['🍚', '🍗'], answer: 'رز ودجاج', aliases: ['كبسة دجاج', 'كبسة'], cat: 'أكل سعودي', hint2: 'أشهر غداء عندنا' },
  { parts: ['🥩', '🔥'], answer: 'لحم مشوي', aliases: ['مشاوي', 'شواء'], cat: 'أكل', hint2: 'على الفحم مع الخبز' },
  { parts: ['🚗', '⛽'], answer: 'محطة بنزين', aliases: ['محطة', 'بنزين'], cat: 'سفر', hint2: 'توقف تعبّي قبل الطريق' },
  { parts: ['✈️', '🧳'], answer: 'سفر بالطائرة', aliases: ['سفر', 'رحلة طيران'], cat: 'سفر', hint2: 'شنطة وبوابة إقلاع' },
  { parts: ['🌙', '⭐'], answer: 'ليلة مقمرة', aliases: ['قمر ونجوم'], cat: 'طبيعة', hint2: 'سماء صافية بالليل' },
  { parts: ['🐫', '🌵'], answer: 'هجن السباق', aliases: ['سباق هجن', 'هجن'], cat: 'سعودي', hint2: 'رياضة تراثية سريعة بالصحراء' },
  { parts: ['☕', '🌴'], answer: 'ضيافة عربية', aliases: ['قهوة وتمر'], cat: 'ضيافة', hint2: 'أول ما يقدم للضيف' },
  { parts: ['🍚', '🥩'], answer: 'رز ولحم', aliases: ['كبسة لحم', 'مندي لحم'], cat: 'أكل سعودي', hint2: 'غداء الجمعة عند كثير' },
  { parts: ['⚽', '🏆'], answer: 'بطولة كورة', aliases: ['دوري', 'كأس'], cat: 'رياضة', hint2: 'فرق تتنافس على لقب' },
  { parts: ['🏃', '🏅'], answer: 'سباق جري', aliases: ['ماراثون'], cat: 'رياضة', hint2: 'الأسرع يوصل أول' },
  { parts: ['📱', '🔋'], answer: 'شحن الجوال', aliases: ['شاحن'], cat: 'تقنية', hint2: 'إذا فضت البطارية' },
  { parts: ['💻', '🖱️'], answer: 'كمبيوتر مكتبي', aliases: ['حاسب'], cat: 'تقنية', hint2: 'شاشة وفأرة على المكتب' },
  { parts: ['🎮', '📺'], answer: 'لعبة فيديو', aliases: ['قيمنق', 'بلايستيشن'], cat: 'تقنية', hint2: 'يد تحكم وشاشة' },
  { parts: ['🏫', '📚'], answer: 'مكتبة المدرسة', aliases: ['مكتبة'], cat: 'مدرسة', hint2: 'كتب وهدوء بين الحصص' },
  { parts: ['✏️', '📓'], answer: 'واجب مدرسي', aliases: ['واجب'], cat: 'مدرسة', hint2: 'تحله قبل بكرة' },
  { parts: ['🩺', '💊'], answer: 'وصفة طبية', aliases: ['روشتة'], cat: 'صحة', hint2: 'يكتبها الطبيب للصيدلية' },
  { parts: ['🦷', '🪥'], answer: 'تنظيف الأسنان', aliases: ['فرشاة أسنان'], cat: 'صحة', hint2: 'مرتين باليوم' },
  { parts: ['🚗', '🛣️'], answer: 'رحلة برية', aliases: ['سفر بالسيارة', 'كشتة'], cat: 'سفر', hint2: 'طريق طويل وأغانٍ' },
  { parts: ['⛺', '🔥'], answer: 'كشتة بر', aliases: ['تخييم', 'مخيم'], cat: 'سعودي', hint2: 'خيمة ونار وشاي' },
  { parts: ['🌧️', '☂️'], answer: 'يوم ممطر', aliases: ['مطر'], cat: 'طقس', hint2: 'خذ مظلتك معك' },
  { parts: ['☀️', '🕶️'], answer: 'يوم مشمس', aliases: ['شمس'], cat: 'طقس', hint2: 'نظارة ووهج' },
  { parts: ['🐝', '🍯'], answer: 'عسل طبيعي', aliases: ['عسل'], cat: 'أكل', hint2: 'من الخلية مباشرة' },
  { parts: ['🍓', '🥛'], answer: 'عصير فراولة', aliases: ['سموذي فراولة'], cat: 'مشروب', hint2: 'وردي وبارد' },
  { parts: ['🍋', '🧊'], answer: 'ليموناضة', aliases: ['عصير ليمون'], cat: 'مشروب', hint2: 'حامض ومنعش بالصيف' },
  { parts: ['👑', '💎'], answer: 'تاج الملك', aliases: ['تاج'], cat: 'أغراض', hint2: 'يلبسه صاحب العرش' },
  { parts: ['🔦', '🌑'], answer: 'كشاف الليل', aliases: ['كشاف', 'مصباح يدوي'], cat: 'أغراض', hint2: 'ينور لك بالظلام' },
  { parts: ['🎣', '🐟'], answer: 'صيد السمك', aliases: ['صيد'], cat: 'طبيعة', hint2: 'صنارة وانتظار على الشاطئ' },
  { parts: ['🏖️', '🏊'], answer: 'سباحة البحر', aliases: ['سباحة'], cat: 'طبيعة', hint2: 'موج وملح وشمس' },  { parts: ['🌙', '⭐'], answer: 'هلال ونجمة', cat: 'سماء', hint2: 'يظهران معًا بالليل' },
  { parts: ['☀️', '🌻'], answer: 'شمس الصباح', aliases: ['صباح مشمس'], cat: 'طبيعة', hint2: 'بداية يوم مشرق' },
  { parts: ['🐪', '🏜️'], answer: 'بعير الرمال', aliases: ['جمل الصحراء'], cat: 'حيوان', hint2: 'يمشي على الرمل بلا تعب' },
  { parts: ['🦅', '🏔️'], answer: 'نسر الجبل', cat: 'حيوان', hint2: 'يحلق فوق القمم' },
  { parts: ['🐠', '🪸'], answer: 'سمكة المرجان', cat: 'حيوان بحري', hint2: 'ملونة بين الشعاب' },
  { parts: ['🍉', '🧊'], answer: 'بطيخ بارد', aliases: ['حبحب بارد'], cat: 'أكل', hint2: 'أحمر ومنعش بالصيف' },
  { parts: ['🌴', '🥥'], answer: 'نخلة التمر', aliases: ['نخلة'], cat: 'نبات', hint2: 'رمز الواحة والتمر' },
  { parts: ['🚀', '🌕'], answer: 'رحلة القمر', aliases: ['سفر القمر'], cat: 'فضاء', hint2: 'صاروخ وجهته فوق' },
  { parts: ['🎸', '🔥'], answer: 'عزف ناري', aliases: ['روك'], cat: 'موسيقى', hint2: 'قيثارة وحماس' },
  { parts: ['📚', '☕'], answer: 'قراءة وقهوة', aliases: ['كتاب وقهوة'], cat: 'هوايات', hint2: 'جلسة هادية بالمقهى' },
  { parts: ['⚽', '🏆'], answer: 'كأس البطولة', aliases: ['كأس العالم'], cat: 'رياضة', hint2: 'يرفعه البطل آخر المباراة' },
  { parts: ['🏎️', '🏁'], answer: 'سباق سيارات', aliases: ['فورمولا'], cat: 'رياضة', hint2: 'سرعة وعلم نهاية' },
  { parts: ['🍕', '🧀'], answer: 'بيتزا بالجبن', aliases: ['بيتزا جبن'], cat: 'أكل', hint2: 'إيطالية وجبنها يذوب' },
  { parts: ['🧁', '🎂'], answer: 'حلا عيد ميلاد', aliases: ['كيكة عيد ميلاد'], cat: 'أكل', hint2: 'شموع واحتفال' },
  { parts: ['🌧️', '☂️'], answer: 'مطر ومظلة', aliases: ['يوم ممطر'], cat: 'طقس', hint2: 'تحميك من البلل' },
  { parts: ['❄️', '⛄'], answer: 'رجل الثلج', cat: 'طقس', hint2: 'يبنيه الأطفال بالشتاء' },
  { parts: ['🔑', '🗝️'], answer: 'مفتاح ذهبي', cat: 'أغراض', hint2: 'يفتح باب الكنز' },
  { parts: ['💡', '🧠'], answer: 'فكرة ذكية', aliases: ['لمبة الفكرة'], cat: 'أفكار', hint2: 'تلمع فجأة براسك' },
  { parts: ['❤️', '🏠'], answer: 'بيت الحب', aliases: ['بيت دافئ'], cat: 'مشاعر', hint2: 'دفء وأهل' },
  { parts: ['🦁', '👑'], answer: 'أسد ملك', aliases: ['ملك الأسود'], cat: 'حيوان', hint2: 'تاج على لبدة' },
  { parts: ['🐝', '🌸'], answer: 'نحلة الورد', aliases: ['نحلة ووردة'], cat: 'طبيعة', hint2: 'تجمع الرحيق من الزهر' },
  { parts: ['🚢', '⚓'], answer: 'سفينة الميناء', aliases: ['مرسى السفينة'], cat: 'نقل', hint2: 'ترسو عند الرصيف' },
  { parts: ['✈️', '☁️'], answer: 'طائرة السحاب', aliases: ['رحلة جوية'], cat: 'نقل', hint2: 'تطير فوق الغيوم' },
  { parts: ['🎨', '🖌️'], answer: 'حصة رسم', aliases: ['رسم وتلوين'], cat: 'فن', hint2: 'ألوان وفرشاة ولوحة' },
  { parts: ['🌙', '🥁'], answer: 'مسحراتي رمضان', aliases: ['مسحراتي'], cat: 'رمضان', hint2: 'يصحيك للسحور قبل الفجر' },
  { parts: ['🌅', '🍽️'], answer: 'مائدة الإفطار', aliases: ['سفرة إفطار', 'إفطار رمضان'], cat: 'رمضان', hint2: 'عند أذان المغرب تجتمع العائلة' },
  { parts: ['💥', '🌙'], answer: 'مدفع الإفطار', aliases: ['مدفع رمضان'], cat: 'رمضان', hint2: 'صوته يعني افطروا' },
  { parts: ['🥟', '🍯'], answer: 'قطايف بالعسل', aliases: ['قطايف'], cat: 'رمضان', hint2: 'حلا الشهر المحشي' },
  { parts: ['🇸🇦', '🎆'], answer: 'احتفال اليوم الوطني', aliases: ['اليوم الوطني'], cat: 'يوم وطني', hint2: 'أخضر وألعاب نارية بالسماء' },
  { parts: ['⚔️', '🥁'], answer: 'عرضة سعودية', aliases: ['العرضة'], cat: 'يوم وطني', hint2: 'سيوف وطبول وشعر' },
  { parts: ['🌴', '⚔️'], answer: 'سيفان ونخلة', aliases: ['شعار السعودية'], cat: 'يوم وطني', hint2: 'شعار المملكة' },
  { parts: ['✈️', '🇸🇦'], answer: 'استعراض جوي', aliases: ['طائرات استعراضية'], cat: 'يوم وطني', hint2: 'يرسم العلم بالسماء' },
  { parts: ['🥅', '⚽'], answer: 'ركلات الترجيح', aliases: ['ضربات جزاء', 'ركلات جزاء'], cat: 'كأس عالم', hint2: 'تحسم التعادل بالأعصاب' },
  { parts: ['🟥', '🟨'], answer: 'بطاقات الحكم', aliases: ['بطاقة حمراء وصفراء'], cat: 'كأس عالم', hint2: 'وحدة تحذير ووحدة طرد' },
  { parts: ['📣', '🏟️'], answer: 'جمهور المنتخب', aliases: ['مشجعين المنتخب', 'مشجع منتخب'], cat: 'كأس عالم', hint2: 'هتاف يهز المدرجات' },
  { parts: ['🏆', '🌍'], answer: 'بطل العالم', aliases: ['بطل كأس العالم'], cat: 'كأس عالم', hint2: 'يرفع الكأس آخر ليلة' },
  { parts: ['⛺', '🔥'], answer: 'كشتة برية', aliases: ['كشتة'], cat: 'كشتة', hint2: 'خيمة وشبة نار وسوالف' },
  { parts: ['☕', '🔥'], answer: 'قهوة على النار', aliases: ['دلة على النار'], cat: 'كشتة', hint2: 'أطيب قهوة بالبر' },
  { parts: ['🧺', '🏺'], answer: 'سوق شعبي', aliases: ['سوق تراثي'], cat: 'مدينة', hint2: 'دكاكين وبضائع قديمة' },
  { parts: ['🚉', '🧳'], answer: 'محطة قطار', aliases: ['محطة سفر'], cat: 'مدينة', hint2: 'حقائب وانتظار على الرصيف' },
  { parts: ['🎈', '☁️'], answer: 'منطاد هوائي', aliases: ['منطاد'], cat: 'مغامرة', hint2: 'سلة تطير ببطء فوق السحاب' },
  { parts: ['🤿', '🐠'], answer: 'غوص مع الأسماك', aliases: ['غوص'], cat: 'مغامرة', hint2: 'تحت البحر عالم ملون' },
  { parts: ['☕', '🛋️'], answer: 'مجلس وسوالف', cat: 'جلسة', hint2: 'قهوة وضيوف وضحك' },
  { parts: ['⛺', '🔥'], answer: 'كشتة وشبة نار', cat: 'كشتة', hint2: 'بر وشتاء وسوالف' },
  { parts: ['🌙', '🍽️'], answer: 'سفرة رمضان', cat: 'رمضان', hint2: 'سمبوسة وشوربة عند المغرب' },
  { parts: ['💵', '🎉'], answer: 'عيدية العيد', cat: 'عيد', hint2: 'فرحة الأطفال صباح العيد' },
  { parts: ['⏰', '💼'], answer: 'دوام الصباح', cat: 'يومي', hint2: 'منبه وقهوة وزحمة' },
  { parts: ['🚗', '🏙️'], answer: 'زحمة الرياض', cat: 'مدينة', hint2: 'طريق الملك فهد وقت الذروة' },
  { parts: ['🌊', '🏖️'], answer: 'بحر جدة', cat: 'مدينة', hint2: 'كورنيش ونافورة' },
  { parts: ['⛰️', '🌫️'], answer: 'جبال أبها', cat: 'طبيعة', hint2: 'ضباب وخضرة في الصيف' },
  { parts: ['🌴', '💧'], answer: 'نخيل الأحساء', cat: 'طبيعة', hint2: 'واحة وينابيع' },
  { parts: ['🏜️', '🐪'], answer: 'رمال الربع الخالي', cat: 'طبيعة', hint2: 'أكبر صحراء رملية' },
  { parts: ['💍', '🧺'], answer: 'سوق الذهب', cat: 'مدينة', hint2: 'لمعة في الدكاكين' },
  { parts: ['🌙', '🤲'], answer: 'ليلة القدر', cat: 'رمضان', hint2: 'خير من ألف شهر' },
  { parts: ['🕌', '🌙'], answer: 'صلاة التراويح', cat: 'رمضان', hint2: 'قيام بعد العشاء' },
  { parts: ['🍳', '👨‍👩‍👧'], answer: 'فطور العائلة', cat: 'جلسة', hint2: 'جمعة صباح حول السفرة' },
  { parts: ['🫖', '🪵'], answer: 'شاي على الحطب', cat: 'كشتة', hint2: 'رغوة وطعم دخان خفيف' },
  { parts: ['🃏', '👥'], answer: 'بلوت الشلة', cat: 'جلسة', hint2: 'صن وحكم وسوالف' },
  { parts: ['⚽', '🔥'], answer: 'مباراة الديربي', cat: 'رياضة', hint2: 'قطبا مدينة واحدة' },
  { parts: ['🥅', '🎉'], answer: 'هدف الفوز', cat: 'رياضة', hint2: 'فرحة في آخر دقيقة' },
  { parts: ['🌧️', '❄️'], answer: 'مطر الشتاء', cat: 'طقس', hint2: 'دعاء وخروج للبر' },
  { parts: ['🥶', '🧣'], answer: 'برد الشمال', cat: 'طقس', hint2: 'شبة نار وفرشة' },
  { parts: ['☀️', '🥵'], answer: 'حر الصيف', cat: 'طقس', hint2: 'مكيف وليموناضة' },
  { parts: ['🌅', '🌊'], answer: 'غروب البحر', cat: 'طبيعة', hint2: 'شمس تذوب في الماء' },
  { parts: ['🚙', '🏜️'], answer: 'طلعة البر', cat: 'كشتة', hint2: 'دفع رباعي ورمل' },
  { parts: ['🍚', '👨‍👩‍👧‍👦'], answer: 'عزيمة الجمعة', cat: 'جلسة', hint2: 'كبسة ولمّة أهل' },
  { parts: ['☕', '🤝'], answer: 'ضيافة المجلس', cat: 'جلسة', hint2: 'دلة وفنجان وتمر' },
  { parts: ['🎁', '🌙'], answer: 'هدية العيد', cat: 'عيد', hint2: 'مفاجأة بعد المعايدة' },
  { parts: ['🛣️', '🧳'], answer: 'رحلة الطريق', cat: 'سفر', hint2: 'محطات وقهوة وسوالف' },
  { parts: ['😴', '☀️'], answer: 'نومة العصر', cat: 'يومي', hint2: 'قيلولة بعد الغداء' },
  { parts: ['☕', '🌅'], answer: 'قهوة الصباح', cat: 'يومي', hint2: 'أول رشفة تصحصح' },
  { parts: ['🌙', '👥'], answer: 'سهرة الخميس', cat: 'جلسة', hint2: 'بداية الويكند مع الشلة' },
  // صور واقعية ومعادلات صوتية: ادمج صوت الصورة الأولى مع الثانية أو الحرف
  { parts: [ph('Fishing_rod.jpg','سنارة','CC BY-SA 4.0'), ph('Yo-yo.jpg','يويو','CC BY-SA 2.0')], answer: 'سيناريو', aliases: ['سناريو'], cat: 'صور واقعية', hint2: 'سنا من سنارة + ريو من يويو، نص الفيلم المكتوب' },
  { parts: [ph('Sea.jpg','بحر','CC BY-SA 3.0'), 'ين'], answer: 'البحرين', aliases: ['بحرين'], cat: 'صور واقعية', hint2: 'بحر + ين، دولة خليجية' },
  { parts: [ph('Book.jpg','كتاب','Public domain'), 'ة'], answer: 'كتابة', cat: 'صور واقعية', hint2: 'كتاب + تاء مربوطة' },
  { parts: [ph('Door.jpg','باب','CC BY-SA 3.0'), 'ا'], answer: 'بابا', cat: 'صور واقعية', hint2: 'باب + ألف، أول كلمة يقولها الطفل' },
  { parts: [ph('Key.jpg','مفتاح','Public domain'), ph('Door.jpg','باب','CC BY-SA 3.0')], answer: 'مفتاح الباب', cat: 'صور واقعية', hint2: 'مفتاح + باب' },
  { parts: [ph('Dates_fruit.jpg','تمر','CC BY-SA 4.0'), 'ة'], answer: 'تمرة', cat: 'صور واقعية', hint2: 'تمر + تاء مربوطة، حبة وحدة' },
  { parts: [ph('Bananas.jpg','موز','CC BY-SA 2.5'), 'ة'], answer: 'موزة', cat: 'صور واقعية', hint2: 'موز + تاء مربوطة، حبة وحدة' },
  { parts: [ph('Red_Apple.jpg','تفاح','CC BY 2.0'), 'ة'], answer: 'تفاحة', cat: 'صور واقعية', hint2: 'تفاح + تاء مربوطة، حبة وحدة' },
  { parts: [ph('Moon.jpg','قمر','Public domain'), 'ية'], answer: 'قمرية', cat: 'صور واقعية', hint2: 'قمر + ية، نافذة مزخرفة' },
  { parts: [ph('Lion.jpg','أسد','Public domain'), ph('Mountain.jpg','جبل','Public domain')], answer: 'أسد الجبل', cat: 'صور واقعية', hint2: 'أسد + جبل' },
  { parts: [ph('Eye.jpg','عين','Public domain'), ph('Grapes.jpg','عنب','GFDL 1.2')], answer: 'عين وعنب', cat: 'صور واقعية', hint2: 'عين + عنب' },
  { parts: [ph('Fire.jpg','نار','Public domain'), ph('Umbrella.jpg','مظلة','Public domain')], answer: 'نار ومظلة', cat: 'صور واقعية', hint2: 'نار + مظلة' },
]

const btn = 'px-5 py-3 rounded-full font-black border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 disabled:opacity-40 cursor-pointer'
const card = 'rounded-3xl border-[3px] border-[#06122E] shadow-[0_6px_0_#06122E] p-4'

function norm(s: string) {
  return s.trim().toLowerCase()
    .replace(/[ً-ٰٟ]/g, '').replace(/ـ/g, '')
    .replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[؟?!.،,]/g, ' ')
    .split(/\s+/).filter(Boolean)
    .map((w) => (w.length > 3 && w.startsWith('ال') ? w.slice(2) : w))
    .join(' ')
}
function edit1(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0, j = 0, edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++ }
    else { edits++; if (edits > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++ } }
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}
function isCorrect(guess: string, p: Puzzle) {
  const g = norm(guess)
  if (!g) return false
  const gFlat = g.replace(/\s/g, '')
  return [p.answer, ...(p.aliases || [])].some((a) => {
    const t = norm(a)
    const tFlat = t.replace(/\s/g, '')
    return g === t || gFlat === tFlat || (t.length >= 4 && edit1(g, t)) || (tFlat.length >= 4 && edit1(gFlat, tFlat))
  })
}
function shuffled<T>(arr: T[]) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] }
  return a
}

export default function Takhmeen() {
  const [mode, setMode] = useState<'group' | 'solo' | null>(null)
  const [order, setOrder] = useState<Puzzle[]>([])
  const [round, setRound] = useState(0) // 0..9
  const [red, setRed] = useState(0)
  const [blue, setBlue] = useState(0)
  const [solo, setSolo] = useState(0)
  const [hints, setHints] = useState(0)
  const [guess, setGuess] = useState('')
  const [msg, setMsg] = useState('')
  const [solved, setSolved] = useState<null | { who: string; pts: number }>(null)
  const [revealed, setRevealed] = useState(false)
  const [confirmReveal, setConfirmReveal] = useState(false)
  const [finished, setFinished] = useState(false)
  const [cat, setCat] = useState('الكل')
  const [daily, setDaily] = useState(false)
  const [timerOn, setTimerOn] = useState(false)
  const [seconds, setSeconds] = useState(60)
  const [best, setBest] = useState(0)
  const [choices, setChoices] = useState<string[]>([])
  const [trapUsed, setTrapUsed] = useState<{ red: boolean; blue: boolean }>({ red: false, blue: false })
  const cats = useMemo(() => ['الكل', ...Array.from(new Set(PUZZLES.map((p) => p.cat)))], [])
  useEffect(() => { try { setBest(Number(localStorage.getItem('takhmeen-best') || 0)) } catch { /* */ } }, [])
  useEffect(() => {
    if (!timerOn || !mode || finished || solved || revealed) return
    setSeconds(60)
    const t = setInterval(() => setSeconds((v) => {
      if (v <= 1) { clearInterval(t); setRevealed(true); setMsg('⏰ خلص الوقت! انكشف الجواب'); return 0 }
      return v - 1
    }), 1000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerOn, mode, round, finished])

  const puzzle = order[round]
  const value = Math.max(10 - hints * 2, 4)
  const hintTexts = useMemo(() => puzzle ? [
    `لغز من ${puzzle.parts.length} أجزاء، اقرأه من اليمين لليسار وادمج الأصوات`,
    puzzle.hint2,
    `فئة الجواب: ${puzzle.cat}، ويبدأ بحرف «${puzzle.answer[0]}»`,
  ] : [], [puzzle])

  const start = (m: 'group' | 'solo', isDaily = false) => {
    const pool = cat === 'الكل' ? PUZZLES : PUZZLES.filter((p) => p.cat === cat)
    let picked: Puzzle[]
    if (isDaily) {
      // تحدي يومي: نفس الألغاز لكل من يلعب اليوم (بذرة من التاريخ)
      const seedStr = new Date().toISOString().slice(0, 10)
      let seed = 0; for (const ch of seedStr) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0
      const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296 }
      const a = [...PUZZLES]
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[a[i], a[j]] = [a[j], a[i]] }
      picked = a.slice(0, 10)
    } else {
      // منع التكرار: ألغاز ما لعبتها مؤخرًا أولًا، وبدون تكرار داخل الجلسة
      let seen: string[] = []
      try { seen = JSON.parse(localStorage.getItem('takhmeen-seen') || '[]') } catch { /* */ }
      const fresh = shuffled(pool.filter((x) => !seen.includes(x.answer)))
      const rest = shuffled(pool.filter((x) => seen.includes(x.answer)))
      picked = [...fresh, ...rest].slice(0, 10)
      if (picked.length < 10) {
        const extra = shuffled(PUZZLES.filter((x) => !picked.includes(x)))
        picked = [...picked, ...extra].slice(0, 10)
      }
      try {
        const nextSeen = [...seen, ...picked.map((x) => x.answer)].slice(-40)
        localStorage.setItem('takhmeen-seen', JSON.stringify(nextSeen))
      } catch { /* */ }
    }
    setDaily(isDaily)
    setMode(m); setOrder(picked); setRound(0)
    setRed(0); setBlue(0); setSolo(0); setHints(0); setGuess(''); setMsg('')
    setSolved(null); setRevealed(false); setConfirmReveal(false); setFinished(false); setChoices([])
  }
  const next = () => {
    if (round >= 9) {
      setFinished(true)
      const total = mode === 'solo' ? solo : Math.max(red, blue)
      awardSessionOnce('takhmeen:'+Date.now()+':'+total, Math.max(1,total))
      try {
        const prev = Number(localStorage.getItem('takhmeen-best') || 0)
        if (total > prev) { localStorage.setItem('takhmeen-best', String(total)); setBest(total) }
      } catch { /* */ }
      try {
        const user = JSON.parse(localStorage.getItem('mzad-user') || 'null')
        const token = localStorage.getItem('mzad-token')
        if (user?.name && token) {
          fetch(`${(process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '')}/auth/stats`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: user.name, token, game: 'takhmeen', won: mode === 'solo' ? solo > 0 : red !== blue, points: total }),
          }).catch(() => {})
        }
      } catch { /* */ }
      return
    }
    setRound(round + 1); setChoices([]); setHints(0); setGuess(''); setMsg(''); setSolved(null); setRevealed(false); setConfirmReveal(false)
  }
  const submit = (who: 'red' | 'blue' | 'solo') => {
    if (!puzzle || solved || revealed) return
    if (!guess.trim()) { setMsg('اكتب الإجابة أول ✍️'); return }
    if (isCorrect(guess, puzzle)) {
      if (who === 'red') setRed(red + value)
      else if (who === 'blue') setBlue(blue + value)
      else setSolo(solo + value)
      setSolved({ who: who === 'red' ? 'الأحمر 🔴' : who === 'blue' ? 'الأزرق 🔵' : 'أنت 🏆', pts: value })
      setMsg('')
    } else {
      const before = who === 'red' ? red : who === 'blue' ? blue : solo
      const deducted = Math.min(2, before)
      if (who === 'red') setRed(red - deducted)
      else if (who === 'blue') setBlue(blue - deducted)
      else setSolo(solo - deducted)
      setGuess('')
      const g = norm(guess); const t = norm(puzzle.answer)
      const near = g.slice(0, 2) === t.slice(0, 2) || t.includes(g) || g.includes(t)
        || (puzzle.aliases || []).some((a) => norm(a).slice(0, 2) === g.slice(0, 2))
      const why = near ? '🔥 قرّبت! جوابك حول الكلمة، عدّل حرف أو جرّب مرادف. '
        : `بعيد شوي، الجواب من فئة «${puzzle.cat}». `
      setMsg(why + (deducted === 2
        ? '❌ نقصت نقطتين، جرّب مرة ثانية'
        : deducted === 1
          ? '❌ نقصت نقطة وحدة، جرّب مرة ثانية'
          : '❌ ما نقص شي لأن نقاطك صفر، جرّب مرة ثانية'))
    }
  }
  const awardReveal = (who: 'red' | 'blue' | 'none') => {
    if (who === 'red') setRed(red + value)
    else if (who === 'blue') setBlue(blue + value)
    setSolved({ who: who === 'red' ? 'الأحمر 🔴' : who === 'blue' ? 'الأزرق 🔵' : 'لا أحد', pts: who === 'none' ? 0 : value })
    setRevealed(false)
  }

  return (
    <main className="min-h-screen text-white px-4 py-6" style={{ background: 'radial-gradient(circle at 15% 10%, rgba(255,255,255,.09) 2px, transparent 3px) 0 0/30px 30px, #232A5E' }}>
      <SocialPresence game="تخمين الصور" />
      <div className="max-w-6xl mx-auto space-y-4">
        <header className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl sm:text-4xl font-black"><span className="inline-flex items-center gap-3"><GameArt kind="takhmeen" size={54} />تخمين الصور</span></h1>
            <p className="text-sm text-white/80 font-bold">عناصر بينها +، اقرأها من اليمين وادمج الأصوات تطلع الكلمة!</p>
          </div>
          <Link href="/" className={`${btn} bg-white text-[#0B1E4B] shrink-0`}>🏠 الرئيسية</Link>
        </header>

        {!mode && (
          <section className={`${card} bg-[#12275A] space-y-3 text-center`}>
            <p className="font-black text-lg">اختر طريقة اللعب 🎮</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button type="button" onClick={() => start('group')} className={`${btn} bg-[#FF4D8D] text-white text-lg`}>👥 جماعي: أحمر ضد أزرق</button>
              <button type="button" onClick={() => start('solo')} className={`${btn} bg-[#22C55E] text-white text-lg`}>🧑 فردي: مراحل لحالك</button>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => start('solo', true)} className={`${btn} bg-[#FFC800] text-[#0B1E4B]`}>📅 تحدي اليوم (نفس ألغاز الكل اليوم)</button>
              <button type="button" onClick={() => setTimerOn(!timerOn)} className={`${btn} ${timerOn ? 'bg-[#FF4D8D] text-white' : 'bg-white text-[#0B1E4B]'}`}>⏱️ مؤقت 60 ثانية: {timerOn ? 'شغال' : 'مطفي'}</button>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {cats.map((c) => (
                <button key={c} type="button" onClick={() => setCat(c)}
                  className={`${btn} !px-3 !py-1.5 text-sm ${cat === c ? 'bg-[#FFC800] text-[#0B1E4B]' : 'bg-white/15 text-white'}`}>{c}</button>
              ))}
            </div>
            <p className="text-sm font-bold text-white/85 leading-relaxed">
              📋 10 جولات من بنك {PUZZLES.length} لغزًا، الصح 10 نقاط، كل تلميح ينقص قيمة الجولة نقطتين، والغلط ينقص نقطتين من مجموعك.
              اللي يعرف أول يجاوب، والحكم متسامح إملائيًا ⚖️ {best > 0 && <>· 🏅 أفضل نتيجة عندك: {best}</>}
            </p>
          </section>
        )}

        {mode && !finished && puzzle && (
          <>
            <section className="relative grid grid-cols-2 text-center font-black rounded-3xl border-[3px] border-[#06122E] overflow-hidden shadow-[0_6px_0_#06122E]">
              <div className="p-4 bg-[#FF4D8D] text-white text-xl">{mode === 'group' ? `🔴 الأحمر: ${red}` : `🏆 نقاطك: ${solo}`}</div>
              <div className="p-4 bg-[#38BDF8] text-[#0B1E4B] text-xl">{mode === 'group' ? `🔵 الأزرق: ${blue}` : `💡 تلميحات: ${3 - hints}`}</div>
              <span className="absolute top-1/2 right-1/2 translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFC800] text-[#0B1E4B] border-[3px] border-[#06122E] px-4 py-1.5 shadow-[0_4px_0_#06122E]">
                جولة {round + 1}/10 · {value}{hints ? ` (كانت 10 ← ${value})` : ''}{timerOn ? ` · ⏱️ ${seconds}` : ''}{daily ? ' · 📅 اليوم' : ''}
              </span>
            </section>

            {msg && <p className="w-full rounded-2xl bg-[#FF4D8D] border-[3px] border-[#06122E] px-4 py-2 font-black text-center">{msg}</p>}

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
            <section className={`${card} bg-[#FFF8E8] text-[#0B1E4B] text-center py-14 lg:col-span-3 min-h-[340px] flex flex-col justify-center`}>
              <div dir="rtl" className="flex items-center justify-center gap-3 sm:gap-5 flex-wrap">
                {puzzle.parts.map((p, i) => (
                  <span key={i} className="flex items-center gap-3 sm:gap-5">
                    {i > 0 && <span className="text-4xl sm:text-5xl font-black">+</span>}
                    {typeof p === 'string'
                      ? <span className="text-7xl sm:text-8xl leading-none">{p}</span>
                      : <span className="rounded-3xl border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] overflow-hidden bg-white">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.img} alt="صورة من معادلة اللغز" loading="lazy" decoding="async" className="w-32 h-32 sm:w-44 sm:h-44 object-cover" />
                        </span>}
                  </span>
                ))}
              </div>
              <p className="font-black mt-4 text-[#475569]">اقرأ من اليمين لليسار 👉 ادمج الأصوات</p>
              {puzzle.parts.some((x) => typeof x !== 'string') && (
                <p className="text-[11px] font-bold mt-2 opacity-70">📷 صور حقيقية: {puzzle.parts.filter((x): x is PhotoPart => typeof x !== 'string').map((c, i) => (
                  <span key={i}>{i ? ' · ' : ''}<a href={c.source} target="_blank" rel="noreferrer" className="underline">مصدر الصورة</a> (Wikimedia Commons، {c.license})</span>
                ))}</p>
              )}
            </section>

            {solved ? (
              <section className={`${card} bg-[#22C55E] text-center space-y-2 lg:col-span-2`}>
                <p className="text-4xl">🎉</p>
                <p className="font-black text-2xl">الجواب: {puzzle.answer}</p>
                <p className="font-black">{solved.who} {solved.pts > 0 ? `أخذ +${solved.pts} نقطة` : 'ما أخذ نقاط هالجولة'}</p>
                <button type="button" onClick={next} className={`${btn} bg-white text-[#0B1E4B] text-lg`}>{round >= 9 ? '🏁 النتيجة النهائية' : 'الجولة اللي بعدها ⏭️'}</button>
              </section>
            ) : revealed ? (
              <section className={`${card} bg-[#FFF8E8] text-[#0B1E4B] text-center space-y-3 lg:col-span-2`}>
                <p className="font-black text-2xl">الجواب: {puzzle.answer}</p>
                {mode === 'group' ? (
                  <>
                    <p className="font-black">مين جاوب أول؟</p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button type="button" onClick={() => awardReveal('red')} className={`${btn} bg-[#FF4D8D] text-white`}>🔴 الأحمر</button>
                      <button type="button" onClick={() => awardReveal('blue')} className={`${btn} bg-[#38BDF8] text-[#0B1E4B]`}>🔵 الأزرق</button>
                      <button type="button" onClick={() => awardReveal('none')} className={`${btn} bg-white text-[#0B1E4B]`}>لا أحد</button>
                    </div>
                  </>
                ) : (
                  <button type="button" onClick={() => awardReveal('none')} className={`${btn} bg-[#FFC800] text-[#0B1E4B]`}>الجولة اللي بعدها ⏭️</button>
                )}
              </section>
            ) : (
              <section className={`${card} bg-[#12275A] space-y-3 lg:col-span-2`}>
                {hintTexts.slice(0, hints).map((h, i) => (
                  <p key={i} className="rounded-2xl bg-[#FFC800] text-[#0B1E4B] font-black px-4 py-2">💡 {h}</p>
                ))}
                <input data-game-kb="word" readOnly inputMode="none" type="text" value={guess} maxLength={60} placeholder="وش الكلمة؟ اكتب إجابتك…"
                  onChange={(e) => setGuess(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && mode === 'solo') submit('solo') }}
                  className="w-full text-[#0B1E4B] text-lg font-black text-center" />
                {mode === 'group' ? (
                  <div className="grid grid-cols-2 gap-3">
                    <button type="button" onClick={() => submit('red')} className={`${btn} bg-[#FF4D8D] text-white text-lg ${guess.trim() ? '' : 'opacity-50 saturate-50'}`}>🔴 الأحمر جاوب</button>
                    <button type="button" onClick={() => submit('blue')} className={`${btn} bg-[#38BDF8] text-[#0B1E4B] text-lg ${guess.trim() ? '' : 'opacity-50 saturate-50'}`}>🔵 الأزرق جاوب</button>
                  </div>
                ) : null}
                {mode === 'group' && (
                  <div className="grid grid-cols-2 gap-3">
                    <button type="button" disabled={trapUsed.red || blue <= 0 || red <= 0}
                      onClick={() => { setTrapUsed({ ...trapUsed, red: true }); setBlue(Math.max(0, blue - 2)); setMsg('🪤 الأحمر نصب فخًا! نقص الأزرق نقطتين') }}
                      className={`${btn} bg-[#7C3AED] text-white`}>🪤 فخ الأحمر (بعد صواب)</button>
                    <button type="button" disabled={trapUsed.blue || red <= 0 || blue <= 0}
                      onClick={() => { setTrapUsed({ ...trapUsed, blue: true }); setRed(Math.max(0, red - 2)); setMsg('🪤 الأزرق نصب فخًا! نقص الأحمر نقطتين') }}
                      className={`${btn} bg-[#7C3AED] text-white`}>🪤 فخ الأزرق (بعد صواب)</button>
                  </div>
                )}
                {mode !== 'group' && (
                  <button type="button" onClick={() => submit('solo')} className={`${btn} bg-[#22C55E] text-white text-lg w-full`}>✅ جاوب</button>
                )}
                {choices.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {choices.map((c) => (
                      <button key={c} type="button" onClick={() => setGuess(c)} className={`${btn} bg-white text-[#0B1E4B] !py-2`}>{c}</button>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-2 justify-center">
                  <button type="button" disabled={choices.length > 0} onClick={() => {
                    const others = shuffled(PUZZLES.filter((x) => x.answer !== puzzle.answer)).slice(0, 3).map((x) => x.answer)
                    setChoices(shuffled([puzzle.answer, ...others])); setHints(Math.min(3, hints + 1))
                    setMsg('🎯 مساعدة أخيرة: اختر من أربع، ونقصت قيمة الجولة نقطتين')
                  }} className={`${btn} bg-[#7C3AED] text-white !py-2`}>🎯 اختر من أربع (مساعدة أخيرة)</button>
                  <button type="button" disabled={hints >= 3} onClick={() => setHints(hints + 1)} className={`${btn} bg-[#FFC800] text-[#0B1E4B] !py-2`}>
                    💡 تلميح ({3 - hints} باقي · {value} ← {Math.max(value - 2, 4)})
                  </button>
                  {confirmReveal ? (
                    <button type="button" onClick={() => { setRevealed(true); setConfirmReveal(false) }} className={`${btn} bg-[#FF4D8D] text-white !py-2`}>متأكد؟ اكشف الجواب 👀</button>
                  ) : (
                    <button type="button" onClick={() => setConfirmReveal(true)} className={`${btn} bg-white text-[#0B1E4B] !py-2`}>إظهار الجواب</button>
                  )}
                </div>
              </section>
            )}
            </div>
          </>
        )}

        {mode && finished && (
          <section className={`${card} bg-[#FFF8E8] text-[#0B1E4B] text-center space-y-3 py-8`}>
            <p className="text-6xl">🏆</p>
            {mode === 'group' ? (
              <>
                <p className="font-black text-3xl">{red === blue ? 'تعادل! 🤝' : red > blue ? 'الفائز الأحمر 🔴' : 'الفائز الأزرق 🔵'}</p>
                <p className="font-black text-xl">🔴 {red} — {blue} 🔵</p>
              </>
            ) : (
              <p className="font-black text-3xl">نتيجتك: {solo} نقطة 🏆</p>
            )}
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => start(mode)} className={`${btn} bg-[#22C55E] text-white text-lg`}>🔁 العب من جديد</button>
              <button type="button" onClick={() => setMode(null)} className={`${btn} bg-white text-[#0B1E4B] text-lg`}>غيّر الطريقة</button>
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
