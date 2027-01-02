'use client'

import GameArt from '@/components/GameArt'
import GameIcon from '@/components/GameIcon'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import SocialPresence from '@/components/SocialPresence'
import { awardSessionOnce } from '@/lib/feedback'

// لعبة رقم 3 «تخمين الصور»: لغز تركيبي صوتي، جماعي أحمر/أزرق على شاشة واحدة وفردي.
// بنك ألغاز أصلي: صور واقعية من Wikimedia Commons فقط، بترخيص موثق لكل صورة. لا إيموجي ولا رسم ولا بنترست/سوشال بلا ترخيص.

type PhotoPart = { img: string; label: string; license: string; source: string }
type Puzzle = { parts: (string | PhotoPart)[]; answer: string; aliases?: string[]; cat: string; hint2: string }
const ph = (file: string, label: string, license: string): PhotoPart => ({
 img: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=600`,
 label, license, source: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`,
})

const PUZZLES: Puzzle[] = [
 { parts: [ph('Fishing rod & reel, Mahamaya Lake (01).jpg','سنارة','CC BY-SA 4.0'), ph('Yo-yo.jpg','يويو','CC BY-SA 2.0')], answer: 'سيناريو', aliases: ['سناريو'], cat: 'صور واقعية', hint2: 'سنا من سنارة + ريو من يويو' },
 { parts: [ph('Sea.jpg','بحر','CC BY-SA 3.0'), 'ين'], answer: 'البحرين', aliases: ['بحرين'], cat: 'صور واقعية', hint2: 'بحر + ين' },
 { parts: [ph('Book.jpg','كتاب','Public domain'), 'ة'], answer: 'كتابة', aliases: ['كتابه'], cat: 'صور واقعية', hint2: 'كتاب + تاء مربوطة' },
 { parts: [ph('Door.jpg','باب','CC BY-SA 3.0'), 'ا'], answer: 'بابا', cat: 'صور واقعية', hint2: 'باب + ألف' },
 { parts: [ph('Key picture.jpg','مفتاح','CC BY-SA 3.0'), ph('Door.jpg','باب','CC BY-SA 3.0')], answer: 'مفتاح الباب', aliases: ['مفتاح باب'], cat: 'صور واقعية', hint2: 'مفتاح + باب' },
 { parts: [ph('DriedDates.JPG','تمر','Public domain'), 'ة'], answer: 'تمرة', aliases: ['تمره'], cat: 'صور واقعية', hint2: 'تمر + تاء مربوطة' },
 { parts: [ph('Bananas.jpg','موز','CC BY-SA 2.5'), 'ة'], answer: 'موزة', aliases: ['موزه'], cat: 'صور واقعية', hint2: 'موز + تاء مربوطة' },
 { parts: [ph('Red_Apple.jpg','تفاح','CC BY 2.0'), 'ة'], answer: 'تفاحة', aliases: ['تفاحه'], cat: 'صور واقعية', hint2: 'تفاح + تاء مربوطة' },
 { parts: [ph('Moon.jpg','قمر','Public domain'), 'ية'], answer: 'قمرية', aliases: ['قمريه'], cat: 'صور واقعية', hint2: 'قمر + ية' },
 { parts: [ph('Lion (Panthera leo) male 6y.jpg','أسد','CC BY-SA 4.0'), ph('Mountain.jpg','جبل','Public domain')], answer: 'أسد الجبل', aliases: ['أسد'], cat: 'صور واقعية', hint2: 'أسد + جبل' },
 { parts: [ph('Human eye close up, anterior view.jpg','عين','CC BY-SA 4.0'), ph('Grapes.jpg','عنب','GFDL 1.2')], answer: 'عين وعنب', aliases: ['عنب'], cat: 'صور واقعية', hint2: 'عين + عنب' },
 { parts: [ph('Fire.jpg','نار','Public domain'), ph('Umbrella.jpg','مظلة','Public domain')], answer: 'نار ومظلة', cat: 'صور واقعية', hint2: 'نار + مظلة' },
 { parts: [ph('Coffee cup and saucer.jpg','قهوة','CC BY-SA 4.0'), ph('DriedDates.JPG','تمر','Public domain')], answer: 'قهوة وتمر', aliases: ['ضيافة سعودية', 'ضيافة'], cat: 'سعودي', hint2: 'أول ما يقدم للضيف' },
 { parts: [ph('Camel.jpg','جمل','CC BY 2.0'), ph('Desert.jpg','صحراء','CC BY-SA 3.0')], answer: 'جمل الصحراء', aliases: ['سفينة الصحراء', 'بعير'], cat: 'سعودي', hint2: 'يمشي بالرمل ويتحمل العطش' },
 { parts: [ph('Kabsa.jpg','كبسة','Public domain'), ph('Samosa_4.jpg','سمبوسة','CC BY-SA 4.0')], answer: 'سفرة سعودية', aliases: ['سفرة'], cat: 'أكل', hint2: 'كبسة وسمبوسة على سفرة وحدة' },
 { parts: [ph('Red_Apple.jpg','تفاح','CC BY 2.0'), ph('Bananas.jpg','موز','CC BY-SA 2.5')], answer: 'فواكه', aliases: ['فاكهة'], cat: 'أكل', hint2: 'تفاح وموز' },
 { parts: [ph('Watermelon.jpg','بطيخ','Public domain'), ph('Red_Apple.jpg','تفاح','CC BY 2.0')], answer: 'سلطة فواكه', aliases: ['فواكه'], cat: 'أكل', hint2: 'بطيخ وتفاح' },
 { parts: [ph('Bread.jpg','خبز','CC BY-SA 3.0'), ph('Milk_glass.jpg','حليب','CC BY-SA 3.0')], answer: 'فطور', aliases: ['فطور صحي'], cat: 'أكل', hint2: 'خبز وحليب' },
 { parts: [ph('Pizza-3007395.jpg','بيتزا','CC0'), ph('Hamburger_(black_bg).jpg','برجر','Public domain')], answer: 'وجبة سريعة', aliases: ['أكل سريع'], cat: 'أكل', hint2: 'بيتزا وبرجر' },
 { parts: [ph('Cup of black tea.JPG','شاي','CC BY-SA 4.0'), ph('DriedDates.JPG','تمر','Public domain')], answer: 'ضيافة شاي', aliases: ['شاي وتمر'], cat: 'سعودي', hint2: 'شاي وتمر' },
 { parts: [ph('Oxford, bicycle city - geograph.org.uk - 8084187.jpg','دراجة','CC BY-SA 2.0'), ph('Golden Gate Bridge as seen from Marshall’s Beach, March 2018.jpg','جسر','CC BY-SA 4.0')], answer: 'عبور الجسر', aliases: ['دراجة وجسر'], cat: 'نقل', hint2: 'دراجة تعبر جسرًا' },
 { parts: [ph('Train.jpg','قطار','Public domain'), ph('Golden Gate Bridge as seen from Marshall’s Beach, March 2018.jpg','جسر','CC BY-SA 4.0')], answer: 'رحلة قطار', aliases: ['قطار'], cat: 'نقل', hint2: 'قطار وجسر' },
 { parts: [ph('Boat.jpg','قارب','CC BY-SA 3.0'), ph('Sea.jpg','بحر','CC BY-SA 3.0')], answer: 'رحلة بحرية', aliases: ['قارب'], cat: 'نقل', hint2: 'قارب في البحر' },
 { parts: [ph('House.jpg','بيت','CC BY 3.0'), ph('Lively palm tree at sunset.jpg','نخلة','Public domain')], answer: 'بيت ونخلة', aliases: ['بيت'], cat: 'بيت', hint2: 'بيت بجانب نخلة' },
 { parts: [ph('Cebu Wooden chair.jpg','كرسي','CC BY-SA 4.0'), ph('Lamp.jpg','مصباح','CC BY-SA 3.0')], answer: 'ركن قراءة', aliases: ['ركن'], cat: 'بيت', hint2: 'كرسي ومصباح' },
 { parts: [ph('Book.jpg','كتاب','Public domain'), ph('Pencil.jpg','قلم','CC BY 2.0')], answer: 'كتابة وقلم', aliases: ['كتاب وقلم'], cat: 'مدرسة', hint2: 'كتاب وقلم' },
 { parts: [ph('Key picture.jpg','مفتاح','CC BY-SA 3.0'), ph('House.jpg','بيت','CC BY 3.0')], answer: 'مفتاح البيت', aliases: ['مفتاح'], cat: 'بيت', hint2: 'مفتاح وبيت' },
 { parts: [ph('Sunglasses.jpg','نظارة','CC BY 2.5'), ph('Hat.jpg','قبعة','CC BY-SA 3.0')], answer: 'لبس صيفي', aliases: ['صيف'], cat: 'لبس', hint2: 'نظارة وقبعة' },
 { parts: [ph('Adidas soccer ball on a grass pitch (Unsplash).jpg','كرة','CC0'), ph('A pair of kids sneakers.jpg','حذاء','CC0')], answer: 'حذاء رياضي', aliases: ['حذاء كورة', 'جزمة رياضية'], cat: 'رياضة', hint2: 'كرة وحذاء' },
 { parts: [ph('Flower.jpg','وردة','CC BY 2.0'), ph('Lively palm tree at sunset.jpg','نخلة','Public domain')], answer: 'حديقة', aliases: ['حديقه'], cat: 'طبيعة', hint2: 'وردة ونخلة' },
 { parts: [ph('Sun.jpg','شمس','CC BY 3.0'), ph('Sea.jpg','بحر','CC BY-SA 3.0')], answer: 'غروب البحر', aliases: ['غروب'], cat: 'طبيعة', hint2: 'شمس وبحر' },
 { parts: [ph('Mountain.jpg','جبل','Public domain'), ph('Moon.jpg','قمر','Public domain')], answer: 'ليلة جبلية', aliases: ['جبل وقمر'], cat: 'طبيعة', hint2: 'جبل وقمر' },
 { parts: [ph('Mosque.jpg','مسجد','CC BY 3.0'), ph('Lively palm tree at sunset.jpg','نخلة','Public domain')], answer: 'مسجد ونخلة', aliases: ['مسجد'], cat: 'سعودي', hint2: 'مسجد ونخلة' },
 { parts: [ph('Dishdasha.jpg','ثوب','CC BY 2.0'), ph('Masbaha.jpg','سبحة','Public domain')], answer: 'زي تراثي', aliases: ['تراث'], cat: 'سعودي', hint2: 'ثوب وسبحة' },
 { parts: [ph('Peregrine Falcon (male) cropped.jpg','صقر','CC BY-SA 4.0'), ph('Mountain.jpg','جبل','Public domain')], answer: 'صقر الجبل', aliases: ['صقر'], cat: 'طبيعة', hint2: 'صقر وجبل' },
 { parts: [ph('Cat03.jpg','قطة','GFDL 1.2'), ph('Milk_glass.jpg','حليب','CC BY-SA 3.0')], answer: 'قطة وحليب', aliases: ['قطة', 'بس'], cat: 'حيوان', hint2: 'قطة وحليب' },
 { parts: [ph('Umbrella.jpg','مظلة','Public domain'), ph('Sea.jpg','بحر','CC BY-SA 3.0')], answer: 'شاطئ', aliases: ['شاطي', 'ساحل'], cat: 'طبيعة', hint2: 'مظلة وبحر' },
 { parts: [ph('00 Walden Acoustic Guitar D310e 01.jpg','قيثارة','CC BY-SA 4.0'), ph('Moon.jpg','قمر','Public domain')], answer: 'ليلة موسيقية', aliases: ['موسيقى'], cat: 'فن', hint2: 'قيثارة وقمر' },
 { parts: [ph('Simple modern style battery driven wall clock.jpg','ساعة','CC BY-SA 4.0'), ph('Open Palm of the Left Hand, Fingers.jpg','يد','CC BY-SA 4.0')], answer: 'ساعة يد', aliases: ['ساعة اليد'], cat: 'لبس', hint2: 'ساعة + يد' },
 { parts: [ph('Adidas soccer ball on a grass pitch (Unsplash).jpg','كرة','CC0'), ph('Foot.jpg','قدم','CC BY 3.0')], answer: 'كرة قدم', aliases: ['كرة القدم', 'فوتبول'], cat: 'رياضة', hint2: 'كرة + قدم' },
 { parts: [ph('Sunglasses.jpg','نظارة','CC BY 2.5'), ph('Sun.jpg','شمس','CC BY 3.0')], answer: 'نظارة شمسية', aliases: ['نظارة شمس'], cat: 'لبس', hint2: 'نظارة + شمس' },
 { parts: [ph('Coffee cup and saucer.jpg','قهوة','CC BY-SA 4.0'), ph('Milk_glass.jpg','حليب','CC BY-SA 3.0')], answer: 'لاتيه', aliases: ['قهوة بالحليب'], cat: 'مشروب', hint2: 'قهوة + حليب' },
 { parts: [ph('Bread.jpg','خبز','CC BY-SA 3.0'), 'ة'], answer: 'خبزة', aliases: ['خبزه'], cat: 'أكل', hint2: 'خبز + تاء مربوطة' },
 { parts: [ph('Sun.jpg','شمس','CC BY 3.0'), 'ية'], answer: 'شمسية', aliases: ['شمسيه'], cat: 'أغراض', hint2: 'شمس + ية' },
 { parts: [ph('Cat03.jpg','قطة','GFDL 1.2'), 'ة'], answer: 'قطة', aliases: ['قطه'], cat: 'حيوان', hint2: 'قطة + تاء مربوطة' },
 { parts: [ph('House.jpg','بيت','CC BY 3.0'), 'ي'], answer: 'بيتي', aliases: ['بيتنا'], cat: 'بيت', hint2: 'بيت + ياء' },
 { parts: [ph('Book.jpg','كتاب','Public domain'), 'ي'], answer: 'كتابي', aliases: ['كتابنا'], cat: 'مدرسة', hint2: 'كتاب + ياء' },
 { parts: [ph('Sun.jpg','شمس','CC BY 3.0'), ph('Moon.jpg','قمر','Public domain')], answer: 'ليل ونهار', aliases: ['نهار وليل'], cat: 'طبيعة', hint2: 'شمس + قمر' },
 { parts: [ph('Lively palm tree at sunset.jpg','نخلة','Public domain'), ph('DriedDates.JPG','تمر','Public domain')], answer: 'تمر النخلة', aliases: ['تمر'], cat: 'سعودي', hint2: 'نخلة + تمر' },
 { parts: [ph('Lamp.jpg','مصباح','CC BY-SA 3.0'), ph('Book.jpg','كتاب','Public domain')], answer: 'نور القراءة', aliases: ['قراءة'], cat: 'بيت', hint2: 'مصباح + كتاب' },
 { parts: [ph('Red_Apple.jpg','تفاح','CC BY 2.0'), ph('Grapes.jpg','عنب','GFDL 1.2')], answer: 'فواكه الصيف', aliases: ['فواكه'], cat: 'أكل', hint2: 'تفاح + عنب' },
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
const SYNONYMS: Record<string, string> = {
 'شاهي': 'شاي', 'كوفي': 'قهوة', 'جوال': 'هاتف', 'تلفون': 'هاتف', 'سيكل': 'دراجة',
 'حبحب': 'بطيخ', 'جح': 'بطيخ', 'بس': 'قطة', 'بسه': 'قطة', 'بعير': 'جمل',
 'شنطة': 'حقيبة', 'جزمة': 'حذاء', 'كورة': 'كرة', 'فوتبول': 'كرة قدم',
}
function isCorrect(guess: string, p: Puzzle) {
 const g = norm(guess).split(' ').map((w) => SYNONYMS[w] || w).join(' ')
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
 `الأجزاء: ${puzzle.parts.map((x: any) => typeof x === 'string' ? `«${x}»` : x.label).join(' + ')}`,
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
 if (!guess.trim()) { setMsg('اكتب الإجابة أول '); return }
 if (isCorrect(guess, puzzle)) {
 if (who === 'red') setRed(red + value)
 else if (who === 'blue') setBlue(blue + value)
 else setSolo(solo + value)
 setSolved({ who: who === 'red' ? 'الأحمر ' : who === 'blue' ? 'الأزرق ' : 'أنت ', pts: value })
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
 const why = near ? ' قرّبت! جوابك حول الكلمة، عدّل حرف أو جرّب مرادف. '
 : `بعيد شوي، الجواب من فئة «${puzzle.cat}». `
 setMsg(why + (deducted === 2
 ? ' نقصت نقطتين، جرّب مرة ثانية'
 : deducted === 1
 ? ' نقصت نقطة وحدة، جرّب مرة ثانية'
 : ' ما نقص شي لأن نقاطك صفر، جرّب مرة ثانية'))
 }
 }
 const awardReveal = (who: 'red' | 'blue' | 'none') => {
 if (who === 'red') setRed(red + value)
 else if (who === 'blue') setBlue(blue + value)
 setSolved({ who: who === 'red' ? 'الأحمر ' : who === 'blue' ? 'الأزرق ' : 'لا أحد', pts: who === 'none' ? 0 : value })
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
 <Link href="/" className={`${btn} bg-white text-[#0B1E4B] shrink-0`}> الرئيسية</Link>
 </header>

 {!mode && (
 <section className={`${card} bg-[#12275A] space-y-3 text-center`}>
 <p className="font-black text-lg">اختر طريقة اللعب </p>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <button type="button" onClick={() => start('group')} className={`${btn} bg-[#FF4D8D] text-white text-lg`}> جماعي</button>
 <button type="button" onClick={() => start('solo')} className={`${btn} bg-[#22C55E] text-white text-lg`}> فردي</button>
 </div>
 <div className="flex flex-wrap justify-center gap-2">
 <button type="button" onClick={() => start('solo', true)} className={`${btn} bg-[#FFC800] text-[#0B1E4B]`}> تحدي اليوم</button>
 <button type="button" onClick={() => setTimerOn(!timerOn)} className={`${btn} ${timerOn ? 'bg-[#FF4D8D] text-white' : 'bg-white text-[#0B1E4B]'}`}>⏱ مؤقت 60 ثانية: {timerOn ? 'شغال' : 'مطفي'}</button>
 </div>
 <div className="flex flex-wrap justify-center gap-2">
 {cats.map((c) => (
 <button key={c} type="button" onClick={() => setCat(c)}
 className={`${btn} !px-3 !py-1.5 text-sm ${cat === c ? 'bg-[#FFC800] text-[#0B1E4B]' : 'bg-white/15 text-white'}`}>{c}</button>
 ))}
 </div>
 <p className="text-sm font-bold text-white/85 leading-relaxed">
 10 جولات من بنك {PUZZLES.length} لغزًا، الصح 10 نقاط، كل تلميح ينقص قيمة الجولة نقطتين، والغلط ينقص نقطتين من مجموعك.
 اللي يعرف أول يجاوب، والحكم متسامح إملائيًا {best > 0 && <>· أفضل نتيجة عندك: {best}</>}
 </p>
 </section>
 )}

 {mode && !finished && puzzle && (
 <>
 <section className="relative grid grid-cols-2 text-center font-black rounded-3xl border-[3px] border-[#06122E] overflow-hidden shadow-[0_6px_0_#06122E]">
 <div className="p-4 bg-[#FF4D8D] text-white text-xl">{mode === 'group' ? ` الأحمر: ${red}` : ` نقاطك: ${solo}`}</div>
 <div className="p-4 bg-[#38BDF8] text-[#0B1E4B] text-xl">{mode === 'group' ? ` الأزرق: ${blue}` : ` تلميحات: ${3 - hints}`}</div>
 <span className="absolute top-1/2 right-1/2 translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFC800] text-[#0B1E4B] border-[3px] border-[#06122E] px-4 py-1.5 shadow-[0_4px_0_#06122E]">
 جولة {round + 1}/10 · {value}{hints ? ` (كانت 10 ← ${value})` : ''}{timerOn ? ` · ⏱ ${seconds}` : ''}{daily ? ' · اليوم' : ''}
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
 <p className="font-black mt-4 text-[#475569]">اقرأ من اليمين لليسار ادمج الأصوات</p>
 {puzzle.parts.some((x) => typeof x !== 'string') && (
 <p className="text-[11px] font-bold mt-2 opacity-70"> صور حقيقية: {puzzle.parts.filter((x): x is PhotoPart => typeof x !== 'string').map((c, i) => (
 <span key={i}>{i ? ' · ' : ''}<a href={c.source} target="_blank" rel="noreferrer" className="underline">مصدر الصورة</a> (Wikimedia Commons، {c.license})</span>
 ))}</p>
 )}
 </section>

 {solved ? (
 <section className={`${card} bg-[#22C55E] text-center space-y-2 lg:col-span-2`}>
 <p className="text-4xl"></p>
 <p className="font-black text-2xl">الجواب: {puzzle.answer}</p>
 <p className="font-black">{solved.who} {solved.pts > 0 ? `أخذ +${solved.pts} نقطة` : 'ما أخذ نقاط هالجولة'}</p>
 <button type="button" onClick={next} className={`${btn} bg-white text-[#0B1E4B] text-lg`}>{round >= 9 ? ' النتيجة النهائية' : 'الجولة اللي بعدها '}</button>
 </section>
 ) : revealed ? (
 <section className={`${card} bg-[#FFF8E8] text-[#0B1E4B] text-center space-y-3 lg:col-span-2`}>
 <p className="font-black text-2xl">الجواب: {puzzle.answer}</p>
 {mode === 'group' ? (
 <>
 <p className="font-black">مين جاوب أول؟</p>
 <div className="flex flex-wrap justify-center gap-2">
 <button type="button" onClick={() => awardReveal('red')} className={`${btn} bg-[#FF4D8D] text-white`}> الأحمر</button>
 <button type="button" onClick={() => awardReveal('blue')} className={`${btn} bg-[#38BDF8] text-[#0B1E4B]`}> الأزرق</button>
 <button type="button" onClick={() => awardReveal('none')} className={`${btn} bg-white text-[#0B1E4B]`}>لا أحد</button>
 </div>
 </>
 ) : (
 <button type="button" onClick={() => awardReveal('none')} className={`${btn} bg-[#FFC800] text-[#0B1E4B]`}>الجولة اللي بعدها </button>
 )}
 </section>
 ) : (
 <section className={`${card} bg-[#12275A] space-y-3 lg:col-span-2`}>
 {hintTexts.slice(0, hints).map((h, i) => (
 <p key={i} className="rounded-2xl bg-[#FFC800] text-[#0B1E4B] font-black px-4 py-2"> {h}</p>
 ))}
 <input enterKeyHint="send" autoComplete="off" type="text" value={guess} maxLength={60} placeholder="وش الكلمة؟ اكتب إجابتك…"
 onChange={(e) => setGuess(e.target.value)}
 onKeyDown={(e) => { if (e.key === 'Enter' && mode === 'solo') submit('solo') }}
 className="w-full text-[#0B1E4B] text-lg font-black text-center" />
 {mode === 'group' ? (
 <div className="grid grid-cols-2 gap-3">
 <button type="button" onClick={() => submit('red')} className={`${btn} bg-[#FF4D8D] text-white text-lg ${guess.trim() ? '' : 'opacity-50 saturate-50'}`}> الأحمر جاوب</button>
 <button type="button" onClick={() => submit('blue')} className={`${btn} bg-[#38BDF8] text-[#0B1E4B] text-lg ${guess.trim() ? '' : 'opacity-50 saturate-50'}`}> الأزرق جاوب</button>
 </div>
 ) : null}
 {mode === 'group' && (
 <div className="grid grid-cols-2 gap-3">
 <button type="button" disabled={trapUsed.red || blue <= 0 || red <= 0}
 onClick={() => { setTrapUsed({ ...trapUsed, red: true }); setBlue(Math.max(0, blue - 2)); setMsg(' الأحمر نصب فخًا! نقص الأزرق نقطتين') }}
 className={`${btn} bg-[#7C3AED] text-white`}> فخ الأحمر</button>
 <button type="button" disabled={trapUsed.blue || red <= 0 || blue <= 0}
 onClick={() => { setTrapUsed({ ...trapUsed, blue: true }); setRed(Math.max(0, red - 2)); setMsg(' الأزرق نصب فخًا! نقص الأحمر نقطتين') }}
 className={`${btn} bg-[#7C3AED] text-white`}> فخ الأزرق</button>
 </div>
 )}
 {mode !== 'group' && (
 <button type="button" onClick={() => submit('solo')} className={`${btn} bg-[#22C55E] text-white text-lg w-full`}> جاوب</button>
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
 setMsg(' مساعدة أخيرة: اختر من أربع، ونقصت قيمة الجولة نقطتين')
 }} className={`${btn} bg-[#7C3AED] text-white !py-2`}> اختر من أربع</button>
 <button type="button" disabled={hints >= 3} onClick={() => setHints(hints + 1)} className={`${btn} bg-[#FFC800] text-[#0B1E4B] !py-2`}>
 تلميح ({3 - hints} باقي · {value} ← {Math.max(value - 2, 4)})
 </button>
 {confirmReveal ? (
 <button type="button" onClick={() => { setRevealed(true); setConfirmReveal(false) }} className={`${btn} bg-[#FF4D8D] text-white !py-2`}>متأكد؟ اكشف الجواب </button>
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
 <p className="text-6xl"></p>
 {mode === 'group' ? (
 <>
 <p className="font-black text-3xl">{red === blue ? 'تعادل! ' : red > blue ? 'الفائز الأحمر ' : 'الفائز الأزرق '}</p>
 <p className="font-black text-xl"> {red} — {blue} </p>
 </>
 ) : (
 <p className="font-black text-3xl">نتيجتك: {solo} نقطة </p>
 )}
 <div className="flex flex-wrap justify-center gap-2">
 <button type="button" onClick={() => start(mode)} className={`${btn} bg-[#22C55E] text-white text-lg`}> العب من جديد</button>
 <button type="button" onClick={() => setMode(null)} className={`${btn} bg-white text-[#0B1E4B] text-lg`}>غيّر الطريقة</button>
 </div>
 </section>
 )}
 </div>
 </main>
 )
}
