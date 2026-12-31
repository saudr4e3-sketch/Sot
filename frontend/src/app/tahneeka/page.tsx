'use client'

import GameArt from '@/components/GameArt'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import SocialPresence from '@/components/SocialPresence'
import { awardSessionOnce } from '@/lib/feedback'

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '')
const INK = '#17233B'
const btn = 'px-5 py-3 rounded-full font-black border-[3px] shadow-[0_4px_0_#17233B] active:translate-y-0.5 disabled:opacity-40 cursor-pointer'
const card = 'rounded-[22px] border-[3px] shadow-[0_6px_0_#17233B] p-4'
const ICONS = ['🦅', '🐪', '🌴', '⚔️', '⭐', '🔥', '🦁', '🐎']

export default function Tahneeka() {
  const [difficulty,setDifficulty]=useState('متوسط')
  const [streak,setStreak]=useState(()=>{try{return Number(localStorage.getItem('tahneeka-streak')||0)}catch{return 0}})
  const [name, setName] = useState('')
  const [teamName, setTeamName] = useState('فريق الصقور')
  const [icon, setIcon] = useState('🦅')
  const [color, setColor] = useState('#0E7C7B')
  const [joinCode, setJoinCode] = useState('')
  const [joinTeam, setJoinTeam] = useState(1)
  const [state, setState] = useState<any>(null)
  const [cats, setCats] = useState<string[]>([])
  const [guess, setGuess] = useState('')
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const stateRef = useRef<any>(null)
  stateRef.current = state
  const me = name.trim()
  const myTeam = state?.players?.find((p: any) => p.name === me)?.team ?? 0
  const isHost = state?.host === me

  useEffect(() => {
    try {
      const user = localStorage.getItem('mzad-user')
      const saved = user ? (JSON.parse(user)?.name || '') : (localStorage.getItem('hanka-guest') || '')
      if (saved) setName(saved)
      const q = new URLSearchParams(window.location.search)
      if (q.get('code')) setJoinCode((q.get('code') || '').toUpperCase())
    } catch { /* */ }
  }, [])

  useEffect(() => {
    if (!state?.code) return
    const t = setInterval(() => {
      const s = stateRef.current
      if (!s?.code) return
      fetch(`${API_BASE}/tahneeka/${s.code}/state?name=${encodeURIComponent(me)}`)
        .then((r) => r.json()).then((j) => { if (j?.data) setState(j.data) }).catch(() => {})
    }, 1500)
    return () => clearInterval(t)
  }, [state?.code, me])

  const call = async (path: string, body: any) => {
    setError('')
    try {
      const r = await fetch(`${API_BASE}${path}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      })
      const j = await r.json().catch(() => null)
      if (!r.ok) throw new Error(j?.detail || j?.error?.message || 'صار خطأ، جرّب مرة ثانية')
      setState(j.data)
      return j.data
    } catch (e: any) { setError(e?.message || 'الخادم يصحى، جرّب بعد شوي'); return null }
  }

  const create = (vsBot = false) => {
    const n = me || `ضيف-${Math.floor(1000 + Math.random() * 9000)}`
    if (!me) setName(n)
    call('/tahneeka/create', { name: n, team_name: teamName, icon, color, vs_bot: vsBot })
  }
  const toggleCat = (c: string) =>
    setCats(cats.includes(c) ? cats.filter((x) => x !== c) : cats.length < 5 ? [...cats, c] : cats)
  useEffect(()=>{ if(state?.phase==='finished'&&state?.code) awardSessionOnce('tahneeka:'+state.code, Math.max(1,Math.min(50,Math.round((state.scores?.[myTeam]||0)/100)||1))) },[state?.phase,state?.code])
  const g = state?.g
  const myTurn = g && g.turn === myTeam && state.phase === 'playing'

  return (
    <main className="min-h-screen px-4 py-6" dir="rtl"
      style={{ background: 'radial-gradient(circle at 15% 10%, rgba(23,35,59,.07) 2px, transparent 3px) 0 0/30px 30px, #FFF6E9', color: INK }}>
      <SocialPresence game="تحنيكة" />
      <div className="max-w-5xl mx-auto space-y-4">
        <header className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-4xl sm:text-5xl font-black"><span className="inline-flex items-center gap-3"><GameArt kind="tahneeka" size={54} />تحنيكة</span></h1>
            <p className="font-bold opacity-80">فريقان، أكبر 6 إجابات، نقاط معكوسة 100–600، وإجابة مميزة مضاعفة ⭐</p>
          </div>
          <Link href="/" className={`${btn} bg-white`} style={{ borderColor: INK }}>🏠 جلسة حنكة</Link>
        </header>
        <section className={`${card} bg-white flex flex-wrap items-center justify-center gap-2`} style={{borderColor:INK}}><span className="font-black">الصعوبة:</span>{['سهل','متوسط','صعب'].map(d=><button key={d} type="button" onClick={()=>setDifficulty(d)} className={`px-4 py-2 rounded-full border-[3px] font-black ${difficulty===d?'bg-[#24104d] text-white':'bg-white'}`} style={{borderColor:INK}}>{d}</button>)}<span className="font-black">🔥 سلسلة يومية: {streak}</span><button type="button" className="px-4 py-2 rounded-full border-[3px] bg-[#ffc93c] font-black" style={{borderColor:INK}} onClick={async()=>{try{const r=await fetch(`${API_BASE}/tahneeka/daily`);const j=await r.json();setMsg(j?.data?`تحدي اليوم: ${j.data.question||j.data.cat||'جاهز'} — خمّن أكبر الإجابات`:'تحدي اليوم ما جهز بعد')}catch{setError('تعذر جلب تحدي اليوم، جرّب ثانية')}}}>تحدي اليوم</button></section>
        {error && <p className="rounded-2xl bg-[#C05621] text-white border-[3px] px-4 py-2 font-black text-center" style={{ borderColor: INK }}>{error}</p>}
        {msg && <p className="rounded-2xl bg-[#F2B705] border-[3px] px-4 py-2 font-black text-center" style={{ borderColor: INK }}>{msg}</p>}

        {!state && (
          <section className={`${card} bg-white space-y-4`} style={{ borderColor: INK }}>
            <input type="text" placeholder="اسمك 👤" value={name} maxLength={30}
              onChange={(e) => setName(e.target.value)}
              className="w-full text-lg font-black text-center rounded-full border-[3px] px-4 py-3" style={{ borderColor: INK }} />
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2 items-center">
              <input type="text" value={teamName} maxLength={24} placeholder="اسم فريقك"
                onChange={(e) => setTeamName(e.target.value)}
                className="rounded-full border-[3px] px-4 py-3 font-black text-center text-white"
                style={{ borderColor: INK, background: color }} />
              <div className="flex gap-1 justify-center">
                {ICONS.map((i) => (
                  <button key={i} type="button" onClick={() => setIcon(i)}
                    className={`w-11 h-11 rounded-full border-[3px] text-xl ${icon === i ? 'bg-[#F2B705]' : 'bg-white'}`}
                    style={{ borderColor: INK }}>{i}</button>
                ))}
              </div>
              <input type="color" value={color} aria-label="لون الفريق" onChange={(e) => setColor(e.target.value)}
                className="w-14 h-14 rounded-full border-[3px] cursor-pointer mx-auto" style={{ borderColor: INK }} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button type="button" onClick={() => create(true)} className={`${btn} bg-[#22C55E] text-white text-lg`} style={{ borderColor: INK }}>العب ضد البوت</button>
              <button type="button" onClick={() => create(false)} className={`${btn} bg-[#C05621] text-white text-lg`} style={{ borderColor: INK }}>أنشئ غرفة تحنيكة</button>
            </div>
            <div className="flex flex-wrap gap-2 items-center justify-center pt-2 border-t-[3px] border-dashed" style={{ borderColor: INK }}>
              <input type="text" placeholder="كود الغرفة (٥ رموز)" value={joinCode} maxLength={5}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                className="w-36 text-lg font-black text-center rounded-full border-[3px] px-4 py-3 tracking-[0.3em]" style={{ borderColor: INK }} />
              <select value={joinTeam} onChange={(e) => setJoinTeam(Number(e.target.value))}
                className="rounded-full border-[3px] px-3 py-3 font-black bg-white" style={{ borderColor: INK }}>
                <option value={0}>فريق ١</option>
                <option value={1}>فريق ٢</option>
              </select>
              <button type="button" onClick={() => me ? call('/tahneeka/join', { code: joinCode.trim().toUpperCase(), name: me, team: joinTeam }) : setError('اكتب اسمك أول')}
                className={`${btn} bg-[#0E7C7B] text-white`} style={{ borderColor: INK }}>ادخل بكود 🔑</button>
            </div>
            <p className="text-center text-sm font-bold opacity-75">
              5 فئات تختارونها، 5 جولات، دور 30 ثانية، مساعدتا تلميح وإجابتين مرة لكل فريق.
            </p>
          </section>
        )}

        {state && (
          <>
            <section className="grid grid-cols-2 gap-3">
              {state.teams.map((t: any, i: number) => (
                <div key={i} className={`${card} text-center text-white ${g?.turn === i && state.phase === 'playing' ? 'ring-4 ring-[#F2B705]' : ''}`}
                  style={{ borderColor: INK, background: t.color }}>
                  <p className="text-4xl">{t.icon}</p>
                  <p className="font-black text-xl">{t.name}</p>
                  <p className="text-4xl font-black">{state.scores[i]}</p>
                  <p className="text-sm font-bold">
                    {state.players.filter((p: any) => p.team === i).map((p: any) => p.name).join('، ') || 'بانتظار لاعبين'}
                  </p>
                  <p className="text-xs font-black mt-1">
                    💡 {state.lifelines[i].hint ? 'تلميح متاح' : 'تلميح مستخدم'} · ✌️ {state.lifelines[i].double ? 'إجابتين متاحة' : 'إجابتين مستخدمة'}
                  </p>
                </div>
              ))}
            </section>

            {state.phase === 'lobby' && (
              <section className={`${card} bg-white space-y-4 text-center`} style={{ borderColor: INK }}>
                <h2 className="text-3xl font-black">غرفة الانتظار ⭐ كود <span className="tracking-[0.25em]">{state.code}</span></h2>
                {typeof window !== 'undefined' && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt="باركود غرفة تحنيكة" className="w-36 h-36 mx-auto rounded-2xl border-[3px] bg-white p-1" style={{ borderColor: INK }}
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${window.location.origin}/tahneeka?code=${state.code}`)}`} />
                )}
                <button type="button" className={`${btn} bg-[#F2B705] !py-2`} style={{ borderColor: INK }}
                  onClick={() => { const l = `${window.location.origin}/tahneeka?code=${state.code}`; navigator.clipboard?.writeText(l).catch(() => {}); setMsg('اننسخ رابط الغرفة 📩') }}>
                  📋 نسخ رابط الدعوة
                </button>
                <div className="space-y-2">
                  <p className="font-black">عدّل فريقك (اسم وأيقونة ولون):</p>
                  <div className="flex flex-wrap justify-center gap-2 items-center">
                    <input type="text" value={teamName} maxLength={24} onChange={(e) => setTeamName(e.target.value)}
                      className="rounded-full border-[3px] px-4 py-2 font-black text-center" style={{ borderColor: INK }} />
                    {ICONS.map((i) => (
                      <button key={i} type="button" onClick={() => setIcon(i)}
                        className={`w-10 h-10 rounded-full border-[3px] ${icon === i ? 'bg-[#F2B705]' : 'bg-white'}`} style={{ borderColor: INK }}>{i}</button>
                    ))}
                    <input type="color" value={color} aria-label="لون الفريق" onChange={(e) => setColor(e.target.value)}
                      className="w-12 h-12 rounded-full border-[3px] cursor-pointer" style={{ borderColor: INK }} />
                    <button type="button" className={`${btn} bg-[#0E7C7B] text-white !py-2`} style={{ borderColor: INK }}
                      onClick={() => call(`/tahneeka/${state.code}/team`, { name: me, team: myTeam, team_name: teamName, icon, color })}>
                      حفظ فريقي
                    </button>
                  </div>
                </div>
                {isHost ? (
                  <div className="space-y-3">
                    <p className="font-black text-lg">اختر 5 فئات ({cats.length}/5):</p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {state.all_categories.map((c: string) => (
                        <button key={c} type="button" onClick={() => toggleCat(c)}
                          className={`px-4 py-2 rounded-full font-black border-[3px] ${cats.includes(c) ? 'bg-[#17233B] text-white' : 'bg-[#FFF6E9]'}`}
                          style={{ borderColor: INK }}>{cats.includes(c) ? `${cats.indexOf(c) + 1}. ` : ''}{c}</button>
                      ))}
                    </div>
                    <button type="button" disabled={cats.length !== 5}
                      onClick={() => call(`/tahneeka/${state.code}/start`, { name: me, categories: cats })}
                      className={`${btn} bg-[#C05621] text-white text-lg`} style={{ borderColor: INK }}>▶️ ابدأ 5 جولات</button>
                  </div>
                ) : <p className="font-black">ننتظر المضيف يختار الفئات ويبدأ…</p>}
              </section>
            )}

            {g && state.phase !== 'lobby' && state.phase !== 'finished' && (
              <section className={`${card} bg-[#17233B] text-white space-y-4`} style={{ borderColor: INK }}>
                <div className="flex flex-wrap justify-between gap-2 font-black">
                  <span className="rounded-full bg-[#F2B705] text-[#17233B] px-3 py-1 border-[3px]" style={{ borderColor: INK }}>
                    الجولة {state.round}/5 · {g.cat}
                  </span>
                  <span>⏱️ دور {g.seconds_left} ث · الجولة باقي {Math.floor(g.round_seconds_left / 60)}:{String(g.round_seconds_left % 60).padStart(2, '0')}</span>
                  <span>دور {state.teams[g.turn].icon} {state.teams[g.turn].name}</span>
                </div>
                <h2 className="text-3xl sm:text-4xl font-black text-center leading-relaxed">{g.question}</h2>
                <p className="text-center font-bold text-white/85">أكبر 6 إجابات · الأشهر 100 والأندر 600 · وحدة مميزة ⭐ مضاعفة مخفية</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {g.answers.map((a: any, i: number) => (
                    <div key={i} className={`rounded-2xl border-[3px] px-4 py-3 flex items-center justify-between font-black text-lg ${a.revealed || state.phase === 'reveal' ? 'bg-[#FFF6E9] text-[#17233B]' : 'bg-white/10'}`}
                      style={{ borderColor: INK }}>
                      <span>{i + 1}. {a.text || '؟؟؟'}{a.featured ? ' ⭐' : ''}</span>
                      <span className="rounded-full bg-[#F2B705] text-[#17233B] px-3 py-0.5 border-2" style={{ borderColor: INK }}>
                        {a.points}{a.featured ? '×2' : ''}
                      </span>
                    </div>
                  ))}
                </div>
                {g.last && <p className="rounded-2xl bg-[#C05621] font-black px-4 py-2 text-center border-[3px]" style={{ borderColor: INK }}>{g.last}</p>}
                <div className="flex flex-wrap justify-center gap-2 font-black">
                  <span className="rounded-full bg-white text-[#17233B] px-3 py-1">نقاط الجولة: {state.teams[0].name} {g.round_scores[0]} · {state.teams[1].name} {g.round_scores[1]}</span>
                  {state.history.length > 0 && (
                    <span className="rounded-full bg-white/20 px-3 py-1">
                      السابقة: {state.history[state.history.length - 1].cat} {state.history[state.history.length - 1].scores.join(' - ')}
                    </span>
                  )}
                  {state.round < 5 && <span className="rounded-full bg-white/20 px-3 py-1">التالية: {state.categories[state.round]}</span>}
                </div>
                {state.phase === 'playing' && (
                  myTurn ? (
                    <div className="space-y-3">
                      <div className="flex gap-2 max-w-lg mx-auto">
                        <input data-game-kb="text" readOnly inputMode="none" type="text" value={guess} maxLength={80} placeholder="اكتب إجابتك…"
                          onChange={(e) => setGuess(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter' && guess.trim()) { call(`/tahneeka/${state.code}/guess`, { name: me, text: guess.trim() }); setGuess('') } }}
                          className="flex-1 min-w-0 rounded-full border-[3px] px-4 py-3 font-black text-center text-[#17233B]" style={{ borderColor: INK }} />
                        <button type="button" disabled={!guess.trim()}
                          onClick={() => { call(`/tahneeka/${state.code}/guess`, { name: me, text: guess.trim() }); setGuess('') }}
                          className={`${btn} bg-[#22C55E] text-white`} style={{ borderColor: INK }}>قلها!</button>
                      </div>
                      <div className="flex flex-wrap justify-center gap-2">
                        <button type="button" disabled={!state.lifelines[myTeam].hint}
                          onClick={() => call(`/tahneeka/${state.code}/lifeline`, { name: me, text: 'hint' })}
                          className={`${btn} bg-[#F2B705] text-[#17233B] !py-2`} style={{ borderColor: INK }}>💡 تلميح (مرة)</button>
                        <button type="button" disabled={!state.lifelines[myTeam].double}
                          onClick={() => call(`/tahneeka/${state.code}/lifeline`, { name: me, text: 'double' })}
                          className={`${btn} bg-white text-[#17233B] !py-2`} style={{ borderColor: INK }}>✌️ إجابتين (مرة)</button>
                      </div>
                    </div>
                  ) : <p className="font-black text-center text-xl">⏳ دور {state.teams[g.turn].name}… جهّز إجابتك</p>
                )}
                {state.phase === 'reveal' && (
                  <div className="text-center space-y-3">
                    <p className="font-black text-2xl">انكشفت كل الإجابات ⭐</p>
                    {isHost
                      ? <button type="button" onClick={() => call(`/tahneeka/${state.code}/next`, { name: me })}
                          className={`${btn} bg-[#F2B705] text-[#17233B] text-lg`} style={{ borderColor: INK }}>
                          {state.round >= 5 ? '🏆 النتيجة النهائية' : 'الجولة التالية ▶️'}
                        </button>
                      : <p className="font-bold">ننتظر المضيف ينقل للجولة التالية…</p>}
                  </div>
                )}
              </section>
            )}

            {state.phase === 'finished' && (
              <section className={`${card} bg-white text-center space-y-3`} style={{ borderColor: INK }}>
                <p className="text-6xl">🏆</p>
                <h2 className="text-4xl font-black">{state.winner ? `فاز ${state.winner}!` : 'تعادل الفريقان!'}</h2>
                <p className="font-black text-xl">{state.teams[0].name} {state.scores[0]} · {state.teams[1].name} {state.scores[1]}</p>
                <div className="space-y-1 font-bold">
                  {state.history.map((h: any) => (
                    <p key={h.round}>الجولة {h.round} ({h.cat}): {h.scores.join(' - ')}</p>
                  ))}
                </div>
                <button type="button" onClick={() => setState(null)} className={`${btn} bg-[#C05621] text-white`} style={{ borderColor: INK }}>غرفة جديدة</button>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  )
}
