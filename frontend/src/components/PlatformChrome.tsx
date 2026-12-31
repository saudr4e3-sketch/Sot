'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import GameArt from '@/components/GameArt'
import ArabicKeyboard, { type KeyboardMode } from '@/components/ArabicKeyboard'


export default function PlatformChrome() {
  const [open, setOpen] = useState(false)
  const [kb, setKb] = useState(false)
  const [muted, setMuted] = useState(false)
  const [vib, setVib] = useState(true)
  const [contrast, setContrast] = useState(false)
  const [reduced, setReduced] = useState(false)
  const [points, setPoints] = useState(0)
  const [url, setUrl] = useState('')
  const [copied, setCopied] = useState('')
  const [qrLoaded, setQrLoaded] = useState(false)
  const [kbValue, setKbValue] = useState('')
  const [kbMode, setKbMode] = useState<KeyboardMode>('text')
  const [isDisplay, setIsDisplay] = useState(false)
  const target = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setMuted(localStorage.getItem('hanka-muted') === '1')
    setVib(localStorage.getItem('hanka-vibrate') !== '0')
    setContrast(localStorage.getItem('hanka-contrast') === '1')
    setReduced(localStorage.getItem('hanka-reduced') === '1')
    setUrl(location.href); setIsDisplay(new URLSearchParams(location.search).get('view') === 'display')
    const read = () => setPoints(Number(localStorage.getItem('hanka-session-points') || 0))
    read(); addEventListener('hanka-points', read)
    // كيبورد اللعبة فقط لحقول الإجابة: readonly + inputmode=none يقفل كيبورد الجهاز،
    // والضغط على الحقل يفتح كيبورد اللعبة تلقائياً. الاسم/الكود/الدخول/دردشة الأصدقاء طبيعية.
    const lock = (el: HTMLInputElement) => { el.readOnly = true; el.setAttribute('inputmode', 'none'); el.setAttribute('autocomplete', 'off') }
    const scan = () => document.querySelectorAll<HTMLInputElement>('input[data-game-kb]').forEach(lock)
    scan()
    const observer = new MutationObserver(scan)
    observer.observe(document.body, { childList: true, subtree: true })
    const openFor = (el: HTMLInputElement) => {
      lock(el)
      const active = document.activeElement as HTMLElement | null
      if (active && active !== el && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) active.blur()
      target.current = el; setKbValue(el.value)
      setKbMode((el.dataset.gameKb as KeyboardMode) || 'text'); setKb(true); setCopied('')
    }
    const focus = (e: Event) => {
      const el = e.target as HTMLInputElement
      if (el && el.tagName === 'INPUT' && el.dataset.gameKb) openFor(el)
    }
    document.addEventListener('focusin', focus)
    document.addEventListener('pointerdown', focus, true)
    const buzzOpen = () => setKb(true)
    addEventListener('hanka-buzzer-open', buzzOpen)
    return () => { removeEventListener('hanka-points', read); document.removeEventListener('focusin', focus); document.removeEventListener('pointerdown', focus, true); observer.disconnect(); removeEventListener('hanka-buzzer-open', buzzOpen) }
  }, [])
  useEffect(() => { // مزامنة: إذا اللعبة مسحت الحقل بعد الإرسال ينمسح الكيبورد معها
    if (!kb) return
    const t = setInterval(() => { const el = target.current; if (el && document.contains(el)) setKbValue((v) => v === el.value ? v : el.value) }, 400)
    return () => clearInterval(t)
  }, [kb])
  useEffect(() => { document.documentElement.classList.toggle('hanka-contrast', contrast); localStorage.setItem('hanka-contrast', contrast ? '1' : '0') }, [contrast])
  useEffect(() => { document.documentElement.classList.toggle('hanka-reduced', reduced); localStorage.setItem('hanka-reduced', reduced ? '1' : '0') }, [reduced])

  const setValue = (next: string) => {
    setKbValue(next)
    const el = target.current
    if (!el || !document.contains(el)) { setCopied('اضغط حقل الإجابة أول، ثم اكتب من كيبورد اللعبة'); return }
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
    setter?.call(el, next.slice(0, el.maxLength > 0 ? el.maxLength : 300))
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const enter = () => {
    const el = target.current
    if (!el) return
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    setTimeout(() => { if (document.contains(el)) setKbValue(el.value) }, 350)
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied('اننسخ الرابط، الصقه عند خوياك') }
    catch { setCopied('ما قدرنا ننسخ، انسخ الرابط من شريط المتصفح') }
  }

  const games = [['مزاد المحنكين','/mazad'],['حروف مع سعود','/basta?game=huroof'],['شنكرة','/basta?game=shankara'],['فيود','/basta?game=feud'],['تحدي الصور','/picture'],['تخمين الصور','/takhmeen'],['حصة الفنية','/fannia'],['مين المحتال؟','/imposter'],['تحنيكة','/tahneeka']]
  return <>
    {!isDisplay && <div className="fixed bottom-2 left-2 z-[90] flex gap-2 max-w-[calc(100vw-1rem)]" dir="rtl" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <button aria-label="قائمة الألعاب والإعدادات" onClick={() => setOpen(!open)} className="min-h-[48px] rounded-full border-[3px] border-[#160f2e] bg-[#ffc93c] text-[#160f2e] px-3 font-black shadow-[0_4px_0_#160f2e] flex items-center gap-1">
        <GameArt kind="games" size={30} /> الألعاب · {points} نقطة
      </button>
      <button aria-label="كيبورد إجابات اللعبة" aria-expanded={kb} onClick={() => setKb(!kb)} className="min-h-[48px] rounded-full border-[3px] border-[#160f2e] bg-[#2ec4b6] text-[#160f2e] px-3 font-black shadow-[0_4px_0_#160f2e]">كيبورد</button>
    </div>}
    {kb && !isDisplay && <div className="fixed bottom-[64px] left-2 right-2 sm:left-auto sm:w-[560px] z-[90] max-h-[52vh] overflow-auto" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <p className="text-center font-black text-sm bg-[#FFC93C] text-[#17233B] rounded-full border-2 border-[#17233B] px-3 py-1 mb-1">كيبورد اللعبة فقط — كيبورد الجهاز مقفل بحقول الإجابة</p>
      <ArabicKeyboard key={kbMode} value={kbValue} onChange={setValue} onSubmit={enter} initialMode={kbMode} />
      {copied && <p className="text-center font-black text-sm bg-white text-[#17233B] rounded-full px-3 py-1 mt-1">{copied}</p>}
    </div>}
    {isDisplay && <div className="fixed bottom-2 right-2 z-[90] rounded-full border-[3px] border-[#160f2e] bg-[#24104D] text-white px-4 py-2 font-black" role="status">شاشة عرض: اللاعب يكتب من جواله</div>}
    {open && <div className="fixed inset-0 z-[91] bg-black/60 grid place-items-center p-4" dir="rtl" onClick={() => setOpen(false)}>
      <section onClick={(e) => e.stopPropagation()} className="w-full max-w-2xl max-h-[90vh] overflow-auto rounded-[28px] border-[3px] border-[#160f2e] bg-[#fff8e8] p-5 shadow-[0_8px_0_#160f2e] text-[#160f2e]">
        <div className="flex justify-between items-center"><h2 className="text-3xl font-black flex items-center gap-2"><GameArt kind="games" size={44} /> جلسة حنكة</h2><button aria-label="إغلاق القائمة" className="text-2xl font-black" onClick={() => setOpen(false)}>✕</button></div>
        <p className="font-bold mt-1">شرح ٣٠ ثانية: اختر لعبة، ادخل كضيف أو بحسابك، شارك كود الغرفة أو QR على التلفاز، والعب من جوالك. نقاط الجلسة تتجمع من كل لعبة تخلصها أو تكسب جولتها وتظهر هنا، وإعادة الاتصال ترجعك لغرفتك.</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-4">{games.map(([t, h]) => <Link key={h} href={h} onClick={() => setOpen(false)} className="rounded-2xl border-[3px] border-[#160f2e] bg-white text-[#160f2e] p-3 text-center font-black shadow-[0_4px_0_#160f2e]">{t}</Link>)}</div>
        <details className="mt-4 rounded-2xl border-[3px] border-[#160f2e] bg-white p-3"><summary className="font-black cursor-pointer">خريطة 1/1: كل لعبة وشبيهتها</summary><ul className="mt-2 space-y-1 font-bold text-sm"><li>حروف مع سعود ↔ حروف مع عزيز وخمن حروف وأرقام: خلية وجرس وتوصيل حافتين</li><li>مزاد المحنكين ↔ ألعاب المزاد وكلك: مزايدة ومحاكاة</li><li>تحدي الصور ↔ تحدي الصور مع أبو عمر: فك صورة وتخمين</li><li>تخمين الصور ↔ خمن: ريبوس أصوات</li><li>شنكرة ↔ ألعاب الخداع: جواب غلط مقنع وتصويت</li><li>فيود ↔ فيود العائلة: أشهر إجابات وسرقة بنك</li><li>حصة الفنية ↔ ارسم وخمّن</li><li>مين المحتال؟ ↔ مين المحتال: تلميح وتصويت</li><li>تحنيكة ↔ قلها: أكبر 6 ونقاط معكوسة</li></ul><p className="text-xs font-bold mt-2">روح مشابهة بكودنا وأصولنا وبياناتنا الأصلية.</p></details>
        <div className="grid sm:grid-cols-[160px_1fr] gap-4 mt-5 items-center">
          <div className="qr-frame w-40 h-40 rounded-2xl border-[3px] border-[#160f2e] grid place-items-center overflow-hidden">
            {url && <img alt="QR فتح اللعبة على التلفاز أو الجوال" onLoad={() => setQrLoaded(true)} className={`w-full h-full bg-white p-1 ${qrLoaded ? '' : 'opacity-0'}`} src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}`} />}
            {!qrLoaded && <span className="absolute font-black text-sm">يجهز QR…</span>}
          </div>
          <div className="space-y-2 font-black">
            <p className="flex items-center gap-2"><GameArt kind="trophy" size={36} /> لوحة شرف الجلسة: {points} نقطة</p>
            <label className="flex gap-2"><input type="checkbox" checked={muted} onChange={(e) => { setMuted(e.target.checked); localStorage.setItem('hanka-muted', e.target.checked ? '1' : '0') }} /> كتم الصوت</label>
            <label className="flex gap-2"><input type="checkbox" checked={vib} onChange={(e) => { setVib(e.target.checked); localStorage.setItem('hanka-vibrate', e.target.checked ? '1' : '0') }} /> الاهتزاز</label>
            <label className="flex gap-2"><input type="checkbox" checked={contrast} onChange={(e) => setContrast(e.target.checked)} /> تباين عالٍ</label>
            <label className="flex gap-2"><input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} /> تقليل الحركة</label>
            <button className="rounded-full border-[3px] border-[#160f2e] bg-[#2ec4b6] text-[#160f2e] px-4 py-2" onClick={copy}>نسخ رابط التلفاز/الدعوة</button>
            {copied && <p role="status" className="text-[#0E7C7B]">{copied}</p>}
          </div>
        </div>
      </section></div>}
  </>
}
