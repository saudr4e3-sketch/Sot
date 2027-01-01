'use client'
import { currentIdentity, accountFriends, ensureGuestName } from '@/lib/identity'

import GameArt from '@/components/GameArt'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import SocialPresence from '@/components/SocialPresence'
import { awardSessionOnce } from '@/lib/feedback'
import PictureDecode from '@/components/PictureDecode'

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '')

const btn = 'px-5 py-3 rounded-full font-black border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 disabled:opacity-40'
const card = 'rounded-3xl border-[3px] border-[#06122E] shadow-[0_6px_0_#06122E] p-4'

function PictureCard({ pic, title, hidden, className = '' }: { pic: any; title: string; hidden?: boolean; className?: string }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className={`${card} bg-[#FFF8E8] text-[#0B1E4B] text-center ${className}`}>
      <p className="font-black mb-2">{title}</p>
      {hidden || !pic ? (
        <div className="h-64 sm:h-80 flex flex-col items-center justify-center rounded-2xl bg-[#0B1E4B] text-white border-[3px] border-[#06122E]">
          <span className="text-6xl">❓</span>
          <span className="font-black mt-2">صورتك مخفية عنك 🙈</span>
        </div>
      ) : failed ? (
        <div className="h-64 sm:h-80 flex flex-col items-center justify-center rounded-2xl bg-[#FFC800] border-[3px] border-[#06122E]">
          <span className="text-7xl">{pic.emoji}</span>
          <span className="font-black mt-2 text-xl">{pic.name}</span>
        </div>
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pic.image} alt="صورة اللعبة" loading="lazy" decoding="async" onError={() => setFailed(true)}
            className="h-64 sm:h-80 w-full object-cover rounded-2xl border-[3px] border-[#06122E]" />
          <p className="font-black text-xl mt-2">{pic.emoji} {pic.name}</p>
        </>
      )}
    </div>
  )
}

export default function PictureChallenge() {
  const [reveal,setReveal]=useState(0)
  const [name, setName] = useState('')
  const [friends, setFriends] = useState<string[]>([])
  const [joinCode, setJoinCode] = useState('')
  const [state, setState] = useState<any>(null)
  const [error, setError] = useState('')
  const [offline, setOffline] = useState(false)
  const [chatText, setChatText] = useState('')
  const [guessText, setGuessText] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [micMsg, setMicMsg] = useState('')
  const [bankInfo, setBankInfo] = useState<any>(null)
  const [mode, setMode] = useState<'hidden' | 'decode'>('hidden')
  const reportedRef = useRef('')
  const chatRef = useRef<HTMLDivElement>(null)
  const code = state?.code
  useEffect(() => { try { if (code) localStorage.setItem('picture-room', code) } catch { /* */ } }, [code])

  useEffect(() => {
    try {
      const saved = currentIdentity().name
      if (saved) setName(saved)
      setFriends(accountFriends())
      fetch(`${API_BASE}/picture/bank-info`).then((r) => r.json()).then((j) => setBankInfo(j?.data)).catch(() => {})
      const q = new URLSearchParams(window.location.search)
      const c = q.get('code')
      if (c) setJoinCode(c.toUpperCase())
      if (q.get('decode') || q.get('display')) setMode('decode')

      const savedRoom = localStorage.getItem('picture-room')
      if (savedRoom && saved && !c) {
        fetch(`${API_BASE}/picture/${savedRoom}/state?name=${encodeURIComponent(saved)}`)
          .then((r) => r.json().then((j) => { if (r.ok && j?.data && !j.data.finished) setState(j.data); else localStorage.removeItem('picture-room') }))
          .catch(() => { /* الخادم يصحى، الكود محفوظ للمحاولة الجاية */ })
      }
    } catch { /* */ }
  }, [])

  const call = async (path: string, body?: any) => {
    setBusy(true); setError('')
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 15000)
      const r = await fetch(`${API_BASE}${path}`, body ? {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal,
      } : { signal: ctrl.signal }).finally(() => clearTimeout(timer))
      const j = await r.json().catch(() => null)
      if (!r.ok) throw new Error(j?.detail || j?.error?.message || 'صار خطأ، جرّب مرة ثانية')
      if (j?.data) setState(j.data)
      return j?.data
    } catch (e: any) {
      setError(e?.name === 'AbortError' ? 'الاتصال بطيء، ما علقت اللعبة: جرّب مرة ثانية' : e?.message === 'Failed to fetch' ? 'تعذر الاتصال بالخادم، جرّب مرة ثانية' : (e?.message || 'صار خطأ'))
      return null
    } finally { setBusy(false) }
  }

  // تحديث دوري لحالة الغرفة
  useEffect(() => {
    if (!code) return
    const t = setInterval(async () => {
      try {
        const r = await fetch(`${API_BASE}/picture/${code}/state?name=${encodeURIComponent(name.trim())}`)
        const j = await r.json().catch(() => null)
        if (r.ok && j?.data) { setState(j.data); setOffline(false) }
        else if (r.status >= 500) setOffline(true)
      } catch { setOffline(true) /* نحتفظ بآخر حالة ونعيد المحاولة تلقائيًا */ }
    }, 2000)
    return () => clearInterval(t)
  }, [code, name])

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight })
  }, [state?.messages?.length])

  useEffect(() => {
    if (!state?.finished || !state?.code || reportedRef.current === state.code) return
    reportedRef.current = state.code
    awardSessionOnce('picture:' + state.code, Math.max(1, Math.min(50, state.winner === name.trim() ? 10 : 0 || 1)))
    try {
      const token = localStorage.getItem('mzad-token')
      if (name.trim() && token && state.players?.includes(name.trim())) {
        fetch(`${API_BASE}/auth/stats`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: name.trim(), token, game: 'picture', won: state.winner === name.trim(), points: state.winner === name.trim() ? 10 : 0 }),
        }).catch(() => {})
      }
    } catch { /* */ }
  }, [state?.finished, state?.code, name])

  const needName = () => {
    if (!name.trim()) { setError('سجّل دخولك من الرئيسية أول، واسم حسابك بيُستخدم هنا تلقائيًا 👋'); return true }
    ensureGuestName(name.trim())
    return false
  }
  const create = (vsBot: boolean) => { if (!needName()) call('/picture/create', { name: name.trim(), vs_bot: vsBot }) }
  const inviteFriend = async (friend: string) => {
    if (needName()) return
    const data = await call('/picture/create', { name: name.trim(), vs_bot: false })
    if (!data?.code) return
    const link = `${window.location.origin}/picture?code=${data.code}`
    try {
      const token = localStorage.getItem('mzad-token') || ''
      if (token) {
        await fetch(`${API_BASE}/friends/invite-room`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: name.trim(), token, friend, game: 'تحدي الصور', room_code: data.code, url: `/picture?code=${data.code}` }) })
      } else {
        await fetch(`${API_BASE}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sender: name.trim(), recipient: friend, text: `🖼️ أدعوك للعبة تحدي الصور! ادخل من هنا: ${link}` }) })
      }
      setMicMsg(`انرسلت دعوة تحدي الصور إلى ${friend} 📩`)
    } catch { setMicMsg(`رابط الدعوة: ${link}`) }
  }
  const join = (spectator: boolean) => {
    if (needName()) return
    if (joinCode.trim().length !== 5) { setError('كود الغرفة ٥ رموز، تأكد منه وجرّب ثانية'); return }
    call('/picture/join', { code: joinCode.trim().toUpperCase(), name: name.trim(), spectator })
  }
  const copyLink = async (spectator: boolean) => {
    const link = `${window.location.origin}/picture?code=${code}${spectator ? '&spectate=1' : ''}`
    try { await navigator.clipboard.writeText(link); setMicMsg(spectator ? 'اننسخ رابط المشاهدة 👀 ارسله للمتفرجين' : 'اننسخ رابط الدعوة 📩 ارسله لخصمك') }
    catch { setMicMsg(link) }
  }

  // مايك اختياري: كلامك يصير نص بالشات، والكتابة دائمًا متاحة
  const startMic = (target: 'chat' | 'guess') => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) { setMicMsg('متصفحك ما يدعم المايك هنا، اكتب بالشات ✍️'); return }
    const rec = new SR()
    rec.lang = 'ar-SA'; rec.interimResults = false
    rec.onstart = () => setListening(true)
    rec.onend = () => setListening(false)
    rec.onerror = () => { setListening(false); setMicMsg('ما سمعتك زين، قرّب المايك وجرّب مرة ثانية 🎤') }
    rec.onresult = (e: any) => {
      const text = e.results?.[0]?.[0]?.transcript || ''
      if (target === 'chat') setChatText(text); else setGuessText(text)
    }
    rec.start()
  }

  const isPlayer = state?.players?.includes(name.trim())
  const myTurn = isPlayer && state?.turn === name.trim() && !state?.pending && !state?.finished && !state?.waiting
  const mustAnswer = state?.pending?.target === name.trim()

  return (
    <main className="min-h-screen text-white px-4 py-6" style={{ background: 'radial-gradient(circle at 15% 10%, rgba(255,255,255,.09) 2px, transparent 3px) 0 0/30px 30px, #232A5E' }}>
      <SocialPresence game="تحدي الصور" />
      <div className="max-w-6xl mx-auto space-y-4">
        <header className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl sm:text-4xl font-black"><span className="inline-flex items-center gap-3"><GameArt kind="picture" size={54} />تحدي الصور</span></h1>
            <p className="text-sm text-white/80 font-bold">شوف صورة خصمك، واسأله لين تخمن صورتك أنت!</p>
          </div>
          <Link href="/" className={`${btn} bg-white text-[#0B1E4B] shrink-0`}>🏠 الرئيسية</Link>
        </header>

        <section className={`${card} bg-[#24104d] text-center space-y-2`}><p className="font-black">👁️ كشف تدريجي وتخمين متزامن: كل كشف يقلل نقاط الجولة</p><div className="flex justify-center gap-2 flex-wrap">{[0,1,2,3].map(i=><button key={i} type="button" onClick={()=>{setReveal(i); if(state?.code) call(`/picture/${state.code}/reveal`,{name:name.trim(),level:i})}} className={`${btn} ${reveal===i?'bg-[#ffc93c] text-[#160f2e]':'bg-white text-[#160f2e]'}`}>{i===0?'مخفي':`كشف ${i}`}</button>)}</div><div className="mx-auto max-w-sm rounded-3xl bg-white text-[#160f2e] p-4 font-black" style={{filter:`blur(${Math.max(0,12-reveal*4)}px)`}}>{state?.my_picture_image ? <img alt="صورتك مكشوفة تدريجيًا" src={state.my_picture_image} className="mx-auto max-h-48 rounded-2xl" /> : state?.my_picture_emoji ? <span className="text-7xl">{state.my_picture_emoji}</span> : 'صورتك مخفية — اضغط كشف لتوضيحها'}{state?.reveal_points!=null?` · نقاط الكشف الآن ${state.reveal_points}`:''}</div></section>
        {offline && state && <p className="rounded-2xl bg-[#FFC800] text-[#0B1E4B] border-[3px] border-[#06122E] px-4 py-2 font-black">انقطع الاتصال لحظة… مكانك ونقاطك محفوظة، ونعيد المحاولة تلقائيًا 🔄</p>}
        {busy && <p role="status" className="rounded-2xl bg-[#FFC800] text-[#0B1E4B] border-[3px] border-[#06122E] px-4 py-2 font-black text-center">جاري الاتصال وتجهيز الغرفة…</p>}
        {error && <p className="rounded-2xl bg-[#FF4D8D] border-[3px] border-[#06122E] px-4 py-2 font-black">{error}</p>}
        {micMsg && <p className="rounded-2xl bg-[#22C55E] border-[3px] border-[#06122E] px-4 py-2 font-black">{micMsg}</p>}

        {!state && (
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setMode('hidden')} className={`${btn} ${mode === 'hidden' ? 'bg-[#FF4D8D] text-white' : 'bg-white text-[#0B1E4B]'} text-lg`}>🙈 الصورة المخفية</button>
            <button type="button" onClick={() => setMode('decode')} className={`${btn} ${mode === 'decode' ? 'bg-[#0E7C7B] text-white' : 'bg-white text-[#0B1E4B]'} text-lg`}>🧩 فك الصورة</button>
          </div>
        )}
        {!state && mode === 'decode' && <PictureDecode name={name} />}
        {!state && mode === 'hidden' && (
          <section className={`${card} bg-[#12275A] space-y-3`}>
            {name.trim()
              ? <p className="font-black text-lg">أهلًا {name} 👋 ادعُ صديقًا من قائمتك أو العب ضد البوت:</p>
              : <p className="font-black text-lg">سجّل دخولك من <Link href="/" className="underline">الرئيسية</Link> أول، واسم حسابك بيُستخدم هنا تلقائيًا 👋</p>}
            {friends.length > 0 && (
              <div className="space-y-2">
                {friends.map((f) => (
                  <div key={f} className="flex items-center gap-2 rounded-2xl bg-white border-[3px] border-[#06122E] px-3 py-2">
                    <span className="flex-1 font-black text-[#0B1E4B] truncate">{f}</span>
                    <button type="button" disabled={busy} onClick={() => inviteFriend(f)} className={`${btn} bg-[#22C55E] text-white !py-2`}>📩 ادعه لتحدي الصور</button>
                  </div>
                ))}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button type="button" disabled={busy} onClick={() => create(true)} className={`${btn} bg-[#22C55E] text-white text-lg`}>
                🤖 العب ضد البوت الحين
              </button>
              <button type="button" disabled={busy} onClick={() => create(false)} className={`${btn} bg-[#FFC800] text-[#0B1E4B] text-lg`}>
                ⚔️ أنشئ غرفة وادعُ خويك
              </button>
            </div>
            <div className="flex gap-2 pt-1">
              <input type="text" value={joinCode} maxLength={5} placeholder="كود الغرفة (٥ رموز)"
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())} className="flex-1 min-w-0 text-[#0B1E4B] font-black text-center tracking-widest" />
              <button type="button" disabled={busy} onClick={() => join(false)} className={`${btn} bg-[#FF4D8D] text-white`}>ادخل لاعب</button>
              <button type="button" disabled={busy} onClick={() => join(true)} className={`${btn} bg-white text-[#0B1E4B]`}>👀 مشاهد</button>
            </div>
            <div className="rounded-2xl bg-[#0B1E4B] p-3 text-sm font-bold leading-relaxed">
              📋 كل لاعب تجيه صورة عشوائية ما يشوفها، ويشوف صورة خصمه. تتناوبون أسئلة،
              واللي يخمن صورته أول يفوز، والقريب يكفي مثل مصباح/كشاف. 10 جولات،
              بعدها تلميح و5 جولات زيادة. الحكم يراقب الإجابات وينبّه من يكذب ⚖️
              {bankInfo?.total ? <> بنك الصور فيه <b>{bankInfo.total} صورة</b> سعودية وخليجية ومشاهير وشخصيات ومهن وأكلات ومعالم.</> : null}
            </div>
          </section>
        )}

        {state && (
          <>
            <section className="relative grid grid-cols-2 text-center font-black rounded-3xl border-[3px] border-[#06122E] overflow-hidden shadow-[0_6px_0_#06122E]">
              <div className="p-3 bg-[#FF4D8D] text-white truncate">{state.players[0] || 'أنت'}</div>
              <div className="p-3 bg-[#38BDF8] text-[#0B1E4B] truncate">{state.players[1] || 'خصمك'}</div>
              <span className="absolute top-1/2 right-1/2 translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFC800] text-[#0B1E4B] border-[3px] border-[#06122E] px-4 py-1 shadow-[0_4px_0_#06122E]">🖼️ {Math.min(state.questions_done + 1, state.questions_total)}/{state.questions_total}</span>
            </section>
            <section className={`${card} bg-[#12275A]`}>
              <div className="flex flex-wrap items-center gap-2 justify-between">
                <p className="font-black text-lg">
                  {state.players.join(' ⚔️ ')}{state.waiting ? ' … ننتظر خصمك يدخل بالكود' : ''}
                </p>
                <span className="rounded-full bg-[#FFC800] text-[#0B1E4B] font-black px-3 py-1 border-[3px] border-[#06122E]">
                  جولة الأسئلة {Math.min(state.questions_done + 1, state.questions_total)}/{state.questions_total}
                </span>
              </div>
              <p className="font-bold text-white/85 mt-1">
                كود الغرفة: <span className="font-black text-[#FFC800] tracking-widest">{state.code}</span>
                {state.spectators?.length ? ` · 👀 المشاهدون: ${state.spectators.join('، ')}` : ''}
              </p>
              <div className="flex flex-wrap gap-2 mt-3">
                <button type="button" onClick={() => copyLink(false)} className={`${btn} bg-[#FF4D8D] text-white !py-2`}>📩 دعوة لاعب</button>
                <button type="button" onClick={() => copyLink(true)} className={`${btn} bg-white text-[#0B1E4B] !py-2`}>👀 دعوة مشاهدة</button>
                <button type="button" onClick={() => setState(null)} className={`${btn} bg-[#0B1E4B] text-white !py-2`}>غرفة جديدة</button>
              </div>
              {!state.finished && !state.waiting && (
                <p className="font-black mt-3 text-[#FFC800]">
                  {mustAnswer ? '❓ خصمك سألك، جاوب بصدق والحكم يراقب ⚖️'
                    : state.pending ? `⏳ ننتظر جواب ${state.pending.target}`
                    : myTurn ? '🎯 دورك: اسأل سؤالًا سريعًا أو خمّن صورتك'
                    : isPlayer ? `⏳ دور ${state.turn}` : '👀 أنت تتفرج، تشوف الصورتين والشات'}
                </p>
              )}
              {!state.finished && (state.my_hints?.length ? state.my_hints : state.my_hint ? [state.my_hint] : []).map((h: string, i: number) => (
                <p key={i} className="rounded-2xl bg-[#FFC800] text-[#0B1E4B] font-black px-4 py-2 mt-3">💡 تلميح {i + 1}: {h}</p>
              ))}
              {state.finished && (
                <p className="rounded-2xl bg-[#22C55E] font-black px-4 py-3 mt-3 text-lg text-center">
                  {state.winner ? `🏆 فاز ${state.winner}!` : '🤝 تعادل! ولا أحد خمن صورته'}
                </p>
              )}
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
              {state.reveal ? (
                state.players.map((p: string) => (
                  <PictureCard key={p} pic={state.reveal[p]} title={`صورة ${p}`} />
                ))
              ) : state.spectator_view ? (
                state.players.map((p: string) => (
                  <PictureCard key={p} pic={state.spectator_view[p]} title={`صورة ${p} (ما يشوفها)`} />
                ))
              ) : (
                <>
                  <PictureCard className="lg:col-span-3" pic={state.opponent_picture} title={state.opponent ? `صورة ${state.opponent} — جاوب عنها بصدق` : 'صورة خصمك'} />
                  <PictureCard className="lg:col-span-2" pic={null} hidden title="صورتك أنت" />
                </>
              )}
            </section>

            {mustAnswer && (
              <section className={`${card} bg-[#FFC800] text-[#0B1E4B] text-center space-y-3`}>
                <p className="font-black text-lg">{state.pending.text}</p>
                <div className="flex gap-3 justify-center">
                  <button type="button" disabled={busy} onClick={() => call(`/picture/${code}/answer`, { name: name.trim(), answer: true })}
                    className={`${btn} bg-[#22C55E] text-white text-lg px-8`}>إي ✅</button>
                  <button type="button" disabled={busy} onClick={() => call(`/picture/${code}/answer`, { name: name.trim(), answer: false })}
                    className={`${btn} bg-[#FF4D8D] text-white text-lg px-8`}>لا ❌</button>
                </div>
              </section>
            )}

            {myTurn && (
              <section className={`${card} bg-[#12275A] space-y-3`}>
                <p className="font-black">❓ اسأل خصمك عن صورتك:</p>
                <div className="flex flex-wrap gap-2">
                  {state.quick_questions.map((q: any) => (
                    <button key={q.key} type="button" disabled={busy}
                      onClick={() => call(`/picture/${code}/ask`, { name: name.trim(), key: q.key })}
                      className={`${btn} bg-white text-[#0B1E4B] !py-2`}>{q.text}</button>
                  ))}
                </div>
                <p className="font-black pt-1">🎯 أو خمّن صورتك الحين (القريب يكفي):</p>
                <div className="flex gap-2">
                  <input data-game-kb="word" readOnly inputMode="none" type="text" value={guessText} maxLength={80} placeholder="مثال: مصباح"
                    onChange={(e) => setGuessText(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && guessText.trim()) { call(`/picture/${code}/guess`, { name: name.trim(), text: guessText.trim() }); setGuessText('') } }}
                    className="flex-1 min-w-0 text-[#0B1E4B] font-black" />
                  <button type="button" onClick={() => startMic('guess')} className={`${btn} bg-[#FF4D8D] text-white`} aria-label="مايك التخمين">
                    {listening ? '🔴' : '🎤'}
                  </button>
                  <button type="button" disabled={busy || !guessText.trim()}
                    onClick={() => { call(`/picture/${code}/guess`, { name: name.trim(), text: guessText.trim() }); setGuessText('') }}
                    className={`${btn} bg-[#22C55E] text-white`}>خمّن!</button>
                </div>
              </section>
            )}

            <section className={`${card} bg-[#12275A] space-y-3`}>
              <p className="font-black">💬 الشات والحكم</p>
              <div ref={chatRef} className="max-h-72 overflow-y-auto space-y-1.5">
                {state.messages.map((m: any, i: number) => (
                  <p key={i} className={`font-bold rounded-2xl px-3 py-1.5 w-fit max-w-[92%] ${
                    m.kind === 'referee' ? 'bg-[#FFC800] text-[#0B1E4B]'
                    : m.from === name.trim() ? 'bg-[#22C55E] text-white mr-auto'
                    : 'bg-white text-[#0B1E4B]'}`}>
                    <span className="font-black">{m.from}: </span>{m.text}
                  </p>
                ))}
              </div>
              <div className="flex gap-2">
                <input data-game-kb="text" readOnly inputMode="none" type="text" value={chatText} maxLength={300} placeholder="اكتب سؤالك أو كلامك…"
                  onChange={(e) => setChatText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && chatText.trim()) { call(`/picture/${code}/chat`, { name: name.trim(), text: chatText.trim() }); setChatText('') } }}
                  className="flex-1 min-w-0 text-[#0B1E4B]" />
                <button type="button" onClick={() => startMic('chat')} className={`${btn} bg-[#FF4D8D] text-white`} aria-label="مايك الشات">
                  {listening ? '🔴' : '🎤'}
                </button>
                <button type="button" disabled={busy || !chatText.trim()}
                  onClick={() => { call(`/picture/${code}/chat`, { name: name.trim(), text: chatText.trim() }); setChatText('') }}
                  className={`${btn} bg-[#FFC800] text-[#0B1E4B]`}>ارسال</button>
              </div>
              <p className="text-xs font-bold text-white/70">🎤 المايك اختياري ويحوّل كلامك لنص إذا متصفحك يدعمه، والكتابة دائمًا شغالة.</p>
            </section>
          </>
        )}
      </div>
    </main>
  )
}
