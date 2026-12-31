'use client'
import { useEffect, useRef, useState } from 'react'

export type KeyboardMode = 'letter' | 'word' | 'text' | 'number'
const ROWS = [
  ['ض','ص','ث','ق','ف','غ','ع','ه','خ','ح','ج','د'],
  ['ش','س','ي','ب','ل','ا','ت','ن','م','ك','ط'],
  ['ئ','ء','ؤ','ر','لا','ى','ة','و','ز','ظ','ذ'],
]
const VARIANTS: Record<string, string[]> = {
  'ا': ['أ','إ','آ','ا'], 'ه': ['ة','ه'], 'ي': ['ى','ي'], 'و': ['ؤ','و'], 'ء': ['ئ','ء'],
}
const NUMBERS = [['١','٢','٣'],['٤','٥','٦'],['٧','٨','٩'],['٠','٫','-']]
const MODES: [KeyboardMode, string][] = [['letter','حرف'],['word','كلمة'],['text','نص'],['number','رقم']]

// مكوّن كيبورد واحد لكل الألعاب: حرف/كلمة/نص/رقم، عربي 12/11/10، هدف لمس ≥40px،
// ضغطة مطولة للمتغيرات، حذف يمين وإرسال يسار، مسافة للنص فقط، حالات مفاتيح بلون وأيقونة،
// تنقل ريموت D-pad بالأسهم، ومنع إرسال مكرر.
export default function ArabicKeyboard({ value, onChange, onSubmit, initialMode = 'text' }: {
  value: string; onChange: (v: string) => void; onSubmit?: () => void; initialMode?: KeyboardMode
}) {
  const [mode, setMode] = useState<KeyboardMode>(initialMode)
  const [variants, setVariants] = useState<string[] | null>(null)
  const [used, setUsed] = useState<Set<string>>(new Set())
  const [lastSent, setLastSent] = useState('')
  const [count, setCount] = useState(0)
  const timer = useRef<any>(null)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => { setUsed(new Set(value.replace(/\s/g, '').split(''))) }, [value])

  const press = (ch: string) => {
    if (mode === 'letter') { onChange(ch); return }
    if (mode === 'word' && ch === ' ') return
    onChange((value + ch).slice(0, 300))
  }
  const send = () => {
    const v = value.trim()
    if (!v || v === lastSent) return // فلترة تكرار الإرسال
    setLastSent(v); setCount((c) => c + 1); onSubmit?.()
  }
  const keyCls = (ch: string) => `min-h-[44px] min-w-[40px] flex-1 rounded-xl border-2 border-[#17233B] font-black text-lg shadow-[0_3px_0_#17233B] active:translate-y-0.5 focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#FFC93C] ${used.has(ch) ? 'bg-[#2EC4B6] text-[#17233B]' : 'bg-white text-[#17233B]'}`
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) return
    const keys = Array.from(root.current?.querySelectorAll<HTMLButtonElement>('button[data-kb]') || [])
    const i = keys.indexOf(document.activeElement as HTMLButtonElement)
    if (i < 0) return
    e.preventDefault()
    const cols = mode === 'number' ? 3 : 12
    const next = e.key === 'ArrowLeft' ? i + 1 : e.key === 'ArrowRight' ? i - 1 : e.key === 'ArrowDown' ? i + cols : i - cols
    keys[Math.max(0, Math.min(keys.length - 1, next))]?.focus()
  }
  const longProps = (ch: string) => ({
    onPointerDown: () => { if (VARIANTS[ch]) timer.current = setTimeout(() => setVariants(VARIANTS[ch]), 450) },
    onPointerUp: () => clearTimeout(timer.current),
    onPointerLeave: () => clearTimeout(timer.current),
  })

  return (
    <div ref={root} dir="rtl" onKeyDown={onKeyDown} role="group" aria-label="كيبورد إجابات عربي داخل اللعبة"
      className="rounded-3xl border-[3px] border-[#17233B] bg-[#24104D] p-2 space-y-1.5 shadow-[0_6px_0_#17233B]">
      <div className="flex gap-1.5" role="tablist" aria-label="نمط الكيبورد">
        {MODES.map(([m, label]) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
            className={`flex-1 min-h-[40px] rounded-full border-2 border-[#17233B] font-black ${mode === m ? 'bg-[#FFC93C] text-[#17233B]' : 'bg-white text-[#17233B]'}`}>{label}</button>
        ))}
        {count > 0 && <span className="self-center text-[#FFC93C] font-black text-sm px-1" aria-label={`أرسلت ${count}`}>×{count}</span>}
      </div>
      {variants && (
        <div className="flex gap-1.5" aria-label="متغيرات الحرف">
          {variants.map((ch) => <button key={ch} type="button" data-kb className={keyCls(ch)} onMouseDown={(e) => e.preventDefault()} onClick={() => { press(ch); setVariants(null) }}>{ch}</button>)}
          <button type="button" className={keyCls('')} onClick={() => setVariants(null)}>إغلاق</button>
        </div>
      )}
      {(mode === 'number' ? NUMBERS : ROWS).map((row, i) => (
        <div key={i} className="flex gap-1.5">
          {row.map((ch) => (
            <button key={ch} type="button" data-kb aria-label={used.has(ch) ? `${ch} مستخدم` : ch} className={keyCls(ch)}
              {...longProps(ch)} onMouseDown={(e) => e.preventDefault()} onClick={() => press(ch)}>
              {ch}{used.has(ch) ? <span aria-hidden="true" className="text-xs align-top">✓</span> : null}
            </button>
          ))}
        </div>
      ))}
      <div className="flex gap-1.5" dir="rtl">
        <button type="button" data-kb className="min-h-[44px] flex-1 rounded-xl border-2 border-[#17233B] bg-[#FF6B4A] text-white font-black shadow-[0_3px_0_#17233B]"
          aria-label="حذف آخر حرف" onMouseDown={(e) => e.preventDefault()} onClick={() => onChange(value.slice(0, -1))}>حذف</button>
        {mode === 'text' && (
          <button type="button" data-kb className="min-h-[44px] flex-[3] rounded-xl border-2 border-[#17233B] bg-white text-[#17233B] font-black shadow-[0_3px_0_#17233B]"
            aria-label="مسافة" onMouseDown={(e) => e.preventDefault()} onClick={() => press(' ')}>مسافة</button>
        )}
        <button type="button" data-kb className="min-h-[44px] flex-1 rounded-xl border-2 border-[#17233B] bg-[#16A34A] text-white font-black shadow-[0_3px_0_#17233B]"
          aria-label="إرسال الإجابة" onMouseDown={(e) => e.preventDefault()} onClick={send}>إرسل</button>
      </div>
    </div>
  )
}
