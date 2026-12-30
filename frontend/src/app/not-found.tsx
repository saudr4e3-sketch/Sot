import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#0B1E4B] text-white flex items-center justify-center p-4" dir="rtl">
      <div className="w-full max-w-md text-center rounded-3xl border-[3px] border-[#06122E] bg-[#FFF8E8] text-[#0B1E4B] shadow-[0_8px_0_#06122E] p-8 space-y-4 -rotate-1">
        <p className="text-7xl">☕</p>
        <h1 className="text-4xl font-black">ضيّعت الجلسة؟</h1>
        <p className="font-bold text-[#475569]">هذي الصفحة مو موجودة عندنا في جلسة حنكة، يمكن الرابط غلط أو اللعبة انتقلت.</p>
        <Link href="/" className="inline-block px-6 py-3.5 rounded-full font-black text-lg bg-[#FF6B35] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">🏠 ارجع للرئيسية والعب</Link>
      </div>
    </main>
  )
}
