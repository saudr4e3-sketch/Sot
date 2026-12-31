'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
export default function PlatformChrome(){
 const [open,setOpen]=useState(false);const [muted,setMuted]=useState(false);const [vib,setVib]=useState(true);const [contrast,setContrast]=useState(false);const [reduced,setReduced]=useState(false);const [points,setPoints]=useState(0);const [url,setUrl]=useState('')
 useEffect(()=>{setMuted(localStorage.getItem('hanka-muted')==='1');setVib(localStorage.getItem('hanka-vibrate')!=='0');setContrast(localStorage.getItem('hanka-contrast')==='1');setReduced(localStorage.getItem('hanka-reduced')==='1');setUrl(location.href)
  const read=()=>setPoints(Number(localStorage.getItem('hanka-session-points')||0));read();addEventListener('hanka-points',read);return()=>removeEventListener('hanka-points',read)},[])
 useEffect(()=>{document.documentElement.classList.toggle('hanka-contrast',contrast);localStorage.setItem('hanka-contrast',contrast?'1':'0')},[contrast])
 useEffect(()=>{document.documentElement.classList.toggle('hanka-reduced',reduced);localStorage.setItem('hanka-reduced',reduced?'1':'0')},[reduced])
 const games=[['مزاد المحنكين','/mazad'],['حروف مع سعود','/basta?game=huroof'],['شنكرة','/basta?game=shankara'],['فيود','/basta?game=feud'],['تحدي الصور','/picture'],['تخمين الصور','/takhmeen'],['حصة الفنية','/fannia'],['مين المحتال؟','/imposter'],['تحنيكة','/tahneeka']]
 return <>
  <div className="fixed bottom-3 left-3 z-[90] flex gap-2" dir="rtl">
   <button aria-label="قائمة الألعاب والإعدادات" onClick={()=>setOpen(!open)} className="min-h-[52px] rounded-full border-[3px] border-[#160f2e] bg-[#ffc93c] px-4 font-black shadow-[0_5px_0_#160f2e]">🎮 الألعاب · {points} نقطة جلسة</button>
  </div>
  {open&&<div className="fixed inset-0 z-[91] bg-black/60 grid place-items-center p-4" dir="rtl" onClick={()=>setOpen(false)}>
   <section onClick={e=>e.stopPropagation()} className="w-full max-w-2xl max-h-[90vh] overflow-auto rounded-[28px] border-[3px] border-[#160f2e] bg-[#fff8e8] p-5 shadow-[0_8px_0_#160f2e] text-[#160f2e]">
    <div className="flex justify-between items-center"><h2 className="text-3xl font-black">جلسة حنكة</h2><button className="text-2xl font-black" onClick={()=>setOpen(false)}>✕</button></div>
    <p className="font-bold mt-1">شرح ٣٠ ثانية: اختر لعبة، ادخل كضيف أو بحسابك، شارك كود الغرفة أو QR على التلفاز، والعب من جوالك. نقاط الجلسة ولوحة الشرف تتجمع هنا، وإعادة الاتصال ترجعك لغرفتك.</p>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-4">{games.map(([t,h])=><Link key={h} href={h} onClick={()=>setOpen(false)} className="rounded-2xl border-[3px] border-[#160f2e] bg-white p-3 text-center font-black shadow-[0_4px_0_#160f2e]">{t}</Link>)}</div>
    <details className="mt-4 rounded-2xl border-[3px] border-[#160f2e] bg-white p-3"><summary className="font-black cursor-pointer">🗺️ خريطة 1/1: كل لعبة وشبيهتها</summary><ul className="mt-2 space-y-1 font-bold text-sm"><li>حروف مع سعود ↔ حروف مع عزيز وخمن حروف وأرقام: خلية وجرس وتوصيل حافتين</li><li>مزاد المحنكين ↔ ألعاب المزاد وكلك: مزايدة ومحاكاة</li><li>تحدي الصور ↔ تحدي الصور مع أبو عمر: فك صورة وتخمين</li><li>تخمين الصور ↔ خمن: ريبوس أصوات</li><li>شنكرة ↔ ألعاب الخداع: جواب غلط مقنع وتصويت</li><li>فيود ↔ فيود العائلة: أشهر إجابات وسرقة بنك</li><li>حصة الفنية ↔ ارسم وخمّن</li><li>مين المحتال؟ ↔ مين المحتال: تلميح وتصويت</li><li>تحنيكة ↔ قلها: أكبر 6 ونقاط معكوسة</li></ul><p className="text-xs font-bold mt-2">روح وتصميم قريب بكودنا وأصولنا وبياناتنا الأصلية.</p></details>
    <div className="grid sm:grid-cols-[160px_1fr] gap-4 mt-5 items-center">
     {url&&<img alt="QR فتح اللعبة على التلفاز أو الجوال" className="w-40 h-40 rounded-2xl border-[3px] border-[#160f2e] bg-white p-1" src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}`}/>}
     <div className="space-y-2 font-black">
      <p>🏆 لوحة شرف الجلسة: {points} نقطة</p>
      <label className="flex gap-2"><input type="checkbox" checked={muted} onChange={e=>{setMuted(e.target.checked);localStorage.setItem('hanka-muted',e.target.checked?'1':'0')}}/> كتم الصوت</label>
      <label className="flex gap-2"><input type="checkbox" checked={vib} onChange={e=>{setVib(e.target.checked);localStorage.setItem('hanka-vibrate',e.target.checked?'1':'0')}}/> الاهتزاز</label>
      <label className="flex gap-2"><input type="checkbox" checked={contrast} onChange={e=>setContrast(e.target.checked)}/> تباين عالٍ</label>
      <label className="flex gap-2"><input type="checkbox" checked={reduced} onChange={e=>setReduced(e.target.checked)}/> تقليل الحركة</label>
      <button className="rounded-full border-[3px] border-[#160f2e] bg-[#2ec4b6] px-4 py-2" onClick={()=>navigator.clipboard?.writeText(url)}>نسخ رابط التلفاز/الدعوة</button>
     </div>
    </div>
   </section></div>}
 </>
}
