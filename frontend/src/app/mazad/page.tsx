'use client'

import GameArt from '@/components/GameArt'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import SocialPresence from '@/components/SocialPresence'
import { useRouter } from 'next/navigation'
import { currentIdentity, accountFriends, ensureGuestName } from '@/lib/identity'

// بدء «مزاد المحنكين» داخل اللعبة: الاسم من الحساب، واللعب مع شخص بدعوة من الأصدقاء.

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '')
const btn = 'px-5 py-3 rounded-full font-black border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 disabled:opacity-40 cursor-pointer'
const card = 'rounded-3xl border-[3px] border-[#06122E] shadow-[0_6px_0_#06122E] p-4'

export default function MazadStart() {
  const router = useRouter()
  const [me, setMe] = useState('')
  const [friends, setFriends] = useState<string[]>([])
  const [difficulty, setDifficulty] = useState('normal')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [isGuest, setIsGuest] = useState(true)

  useEffect(() => {
    try {
      const id = currentIdentity()
      const name = id.name || ensureGuestName()
      setMe(name); setIsGuest(id.isGuest)
      // الضيف النظيف لا يرى أصدقاء حساب سابق
      setFriends(id.isGuest ? [] : accountFriends().filter((x) => x !== name))
      const friend = new URLSearchParams(window.location.search).get('friend')
      if (friend) setMsg(`اختر ${friend} من أصدقائك تحت وادعه للمزاد ⚔️`)
    } catch { /* */ }
  }, [])

  const inviteFriend = async (friend: string) => {
    if (!me.trim() || busy) return
    setBusy(true); setMsg(`⏳ نرسل الدعوة إلى ${friend}…`)
    const link = `${window.location.origin}/game/${encodeURIComponent(me.trim())}/${encodeURIComponent(friend)}`
    try {
      const token = localStorage.getItem('mzad-token') || ''
      const r = token
        ? await fetch(`${API_BASE}/friends/invite-room`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: me.trim(), token, friend, game: 'مزاد المحنكين', url: `/game/${encodeURIComponent(me.trim())}/${encodeURIComponent(friend)}` }),
          })
        : await fetch(`${API_BASE}/chat`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sender: me.trim(), recipient: friend, text: `⚔️ أدعوك لمباراة مزاد المحنكين! ادخل من هنا: ${link}` }),
          })
      if (!r.ok) throw new Error('invite')
      setMsg(`✅ تم إرسال الدعوة إلى ${friend}، نجهّز غرفتك وننتظره يدخل`)
    } catch {
      setMsg(`⚠️ ما تأكد وصول الدعوة إلى ${friend}، نجهّز الغرفة وانسخ رابطها له`)
    }
    setTimeout(() => router.push(`/game/${encodeURIComponent(me.trim())}/${encodeURIComponent(friend)}`), 700)
  }

  return (
    <main className="min-h-screen bg-dark-bg text-white px-4 py-6">
      <SocialPresence game="مزاد المحنكين" />
      <div className="max-w-3xl mx-auto space-y-4">
        <header className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl sm:text-4xl font-black"><span className="inline-flex items-center gap-3"><GameArt kind="mazad" size={54} />مزاد المحنكين</span></h1>
            <p className="text-sm text-white/80 font-bold">زايد على النجوم، القوة مخفية، والمحاكاة تحسمها. مستويات اللاعبين متفاوتة حسب مستواهم الحقيقي: النجم يفرق كثير عن العادي، فادّخر فلوسك للنجوم 🎯</p>
          </div>
          <Link href="/" className={`${btn} bg-white text-[#0B1E4B] shrink-0`}>🏠 الرئيسية</Link>
        </header>

        {!me.trim() ? (
          <section className={`${card} bg-[#12275A] text-center space-y-3`}>
            <p className="font-black text-lg">نجهّز اسمك كضيف…</p>
          </section>
        ) : (
          <>
            <section className={`${card} bg-[#12275A] space-y-3`}>
              <p className="font-black text-lg">أهلًا {me} 👋 {isGuest ? 'أنت ضيف: العب ضد البوت فورًا، والأصدقاء والنقاط المحفوظة للحساب بس.' : 'ادعُ صديقًا من قائمتك للمزاد:'}</p>
              {msg && <p className="rounded-2xl bg-[#FFC800] text-[#0B1E4B] font-black px-4 py-2">{msg}</p>}
              {!isGuest && friends.length === 0 && (
                <p className="font-bold text-white/85">ما عندك أصدقاء مضافين بعد، أضفهم من خانة الأصدقاء في الرئيسية 👥 أو العب ضد البوت تحت.</p>
              )}
              <div className="space-y-2">
                {friends.map((f) => (
                  <div key={f} className="flex items-center gap-2 rounded-2xl bg-white border-[3px] border-[#06122E] px-3 py-2">
                    <span className="flex-1 font-black text-[#0B1E4B] truncate">{f}</span>
                    <button type="button" disabled={busy} onClick={() => inviteFriend(f)} className={`${btn} bg-[#22C55E] text-white !py-2`}>📩 ادعه للمزاد</button>
                  </div>
                ))}
              </div>
            </section>

            <section className={`${card} bg-[#12275A] space-y-3`}>
              <p className="font-black text-lg">أو واجه البوت 🤖</p>
              <label className="block font-black">قوة البوت</label>
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="w-full text-[#0B1E4B] font-black">
                <option value="easy">على قدك 😌 يخطئ ويترك النجوم أحيانًا</option>
                <option value="normal">محنك 🧠 يوازن ميزانيته ومراكزه</option>
                <option value="hard">وحش المزاد 🔥 يخطط للنجوم ولا يبالغ</option>
              </select>
              <button type="button" onClick={() => router.push(`/game/${encodeURIComponent(me.trim())}/Goat_Bot?difficulty=${difficulty}`)}
                className={`${btn} bg-[#FFC800] text-[#0B1E4B] text-lg w-full`}>🤖 العب ضد البوت وورّيه شطارتك</button>
              <p className="text-sm font-bold text-white/85">📋 ١١ لاعبًا بتشكيلة 4-3-3 + مدرب آخر جولة (١٢ جولة) وميزانيتك 160M. القوة مخفية وتشوف فئة البطاقة بس (⭐/🔥/✅/🟡/⚪). لازم تترك احتياط 5M لكل جولة باقية. الخاسر يجيه بديل أضعف بوضوح من نفس المركز ويدفع رسمه، فالخسارة مو أفضل من الفوز. المحاكاة أطول حسب أحداثها (فرص وتصديات وتبديلات وإحصاءات): قوة الفريق 45٪ + المدرب 25٪ + الحظ 30٪، والتعادل أشواط إضافية وبلنتيات 🎯</p>
            </section>
          </>
        )}
      </div>
    </main>
  )
}
