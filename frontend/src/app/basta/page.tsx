'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '')
const INK = '#17233B'
const btn = 'px-5 py-3 min-h-[48px] rounded-full font-black border-2 shadow-[0_4px_0_#17233B] active:translate-y-0.5 disabled:opacity-40 cursor-pointer transition-transform'
const card = 'rounded-[18px] border-2 shadow-[0_4px_0_#17233B] p-4'

const GAMES: any = {
  huroof: { t: 'حروف بسطة', e: '🔤', d: 'لوح سداسي وجرس، وصّل حافتيك قبل خصمك', c: '#0E7C7B' },
  shankara: { t: 'شنكرة بسطة', e: '🎭', d: 'اكتب جواباً غلطاً مقنعاً وشنكر الشلة', c: '#FF6B4A' },
  feud: { t: 'فيود بسطة', e: '🏆', d: 'أشهب الإجابات، ثلاث غلطات وسرقة البنك', c: '#6C5CE7' },
}

export default function Basta() {
  const [game, setGame] = useState('huroof')
  const [name, setName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [team, setTeam] = useState(0)
  const [state, setState] = useState<any>(null)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [view, setView] = useState('player')
  const [now, setNow] = useState(Date.now() / 1000)
  const [size, setSize] = useState(5)
  const me = name.trim()
  const stateRef = useRef<any>(null)
  stateRef.current = state

  useEffect(() => {
    try {
      const user = localStorage.getItem('mzad-user')
      const saved = user ? (JSON.parse(user)?.name || '') : (localStorage.getItem('hanka-guest') || '')
      if (saved) setName(saved)
      const q = new URLSearchParams(window.location.search)
      if (q.get('code')) setJoinCode((q.get('code') || '').toUpperCase())
      if (q.get('game') && GAMES[q.get('game') || '']) setGame(q.get('game') || 'huroof')
      if (q.get('view')) setView(q.get('view') || 'player')
      const savedRoom = localStorage.getItem('basta-room')
      if (savedRoom && saved) {
        const { code } = JSON.parse(savedRoom)
        fetch(`${API_BASE}/basta/${code}?name=${encodeURIComponent(saved)}&view=player`)
          .then((r) => r.json()).then((j) => { if (j?.data) setState(j.data) }).catch(() => {})
      }
    } catch { /* */ }
  }, [])

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() / 1000), 500)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (!state?.code) return
    const t = setInterval(() => {
      const s = stateRef.current
      if (!s?.code) return
      fetch(`${API_BASE}/basta/${s.code}?name=${encodeURIComponent(me)}&view=${view}`)
        .then((r) => r.json()).then((j) => { if (j?.data) setState(j.data) }).catch(() => {})
    }, 1500)
    return () => clearInterval(t)
  }, [state?.code, me, view])

  const call = async (path: string, body: any) => {
    setError('')
    try {
      const r = await fetch(`${API_BASE}${path}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      })
      const j = await r.json().catch(() => null)
      if (!r.ok) throw new Error(j?.detail || 'صار خطأ، جرّب مرة ثانية')
      setState(j.data)
      try { localStorage.setItem('basta-room', JSON.stringify({ code: j.data.code })) } catch { /* */ }
      return j.data
    } catch (e: any) { setError(e?.message || 'الخادم يصحى، جرّب بعد شوي'); return null }
  }
  const act = (action: string, payload: any = {}) =>
    state?.code && call(`/basta/${state.code}/action`, { name: me || state.host, action, payload })
  const create = (mode: string) => {
    const n = me || `ضيف-${Math.floor(1000 + Math.random() * 9000)}`
    if (!me) setName(n)
    setView(mode === 'device' ? 'host' : 'player')
    call('/basta/create', { game, name: n, mode, settings: { size } })
  }
  const join = () => {
    if (!me) { setError('اكتب اسمك أول'); return }
    call('/basta/join', { code: joinCode.trim().toUpperCase(), name: me, team })
  }
  const g = state?.g
  const deadline = g?.deadline ? Math.max(0, Math.ceil(g.deadline - now)) : null
  const myTeam = state?.players?.find((p: any) => p.name === me)?.team ?? 0
  const joinUrl = state?.code && typeof window !== 'undefined'
    ? `${window.location.origin}/basta?game=${state.game}&code=${state.code}` : ''

  return (
    <main className="min-h-screen px-4 py-6" dir="rtl"
      style={{ background: '#FFF6E9', color: INK, fontFamily: "'Segoe UI', Tahoma, Arial, sans-serif" }}>
      <div className="max-w-5xl mx-auto space-y-4">
        <header className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-4xl sm:text-5xl font-black tracking-tight">🧺 بسطة</h1>
            <p className="font-bold opacity-80">حروف وشنكرة وفيود — جمعة وحدة، شاشة وحدة، وضحك كثير</p>
          </div>
          <Link href="/" className={`${btn} bg-white`} style={{ borderColor: INK }}>🏠 جلسة حنكة</Link>
        </header>
        {error && <p className="rounded-2xl bg-[#FF6B4A] text-white border-2 px-4 py-2 font-black text-center" style={{ borderColor: INK }}>{error}</p>}

        {!state && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {Object.entries(GAMES).map(([key, v]: any) => (
                <button key={key} type="button" onClick={() => setGame(key)}
                  className={`${card} text-right cursor-pointer transition-transform hover:-translate-y-1 ${game === key ? 'ring-4 ring-[#F2B705]' : ''}`}
                  style={{ background: v.c, borderColor: INK, color: '#fff' }}>
                  <p className="text-5xl">{v.e}</p>
                  <h2 className="text-3xl font-black mt-2">{v.t}</h2>
                  <p className="font-bold mt-1">{v.d}</p>
                </button>
              ))}
            </div>
            <section className={`${card} bg-white space-y-3`} style={{ borderColor: INK }}>
              <input type="text" placeholder="اسمك 👤" value={name} maxLength={30}
                onChange={(e) => setName(e.target.value)}
                className="w-full text-lg font-black text-center rounded-full border-2 px-4 py-3" style={{ borderColor: INK }} />
              {game === 'huroof' && (
                <div className="flex items-center justify-center gap-2 font-black">
                  <span>حجم اللوح:</span>
                  {[4, 5, 6].map((s) => (
                    <button key={s} type="button" onClick={() => setSize(s)}
                      className={`px-4 py-2 rounded-full border-2 ${size === s ? 'bg-[#F2B705]' : 'bg-white'}`}
                      style={{ borderColor: INK }}>{s}×{s}</button>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button type="button" onClick={() => create('bots')} className={`${btn} text-white`}
                  style={{ background: GAMES[game].c, borderColor: INK }}>🤖 العب ضد البوت</button>
                <button type="button" onClick={() => create('online')} className={`${btn} bg-[#F2B705]`}
                  style={{ borderColor: INK }}>👥 غرفة مع الشلة</button>
                <button type="button" onClick={() => create('device')} className={`${btn} bg-white`}
                  style={{ borderColor: INK }}>📺 جهاز واحد</button>
              </div>
              <div className="flex flex-wrap gap-2 items-center justify-center pt-2 border-t-2 border-dashed" style={{ borderColor: INK }}>
                <input type="text" placeholder="كود الغرفة" value={joinCode} maxLength={5}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="w-36 text-lg font-black text-center rounded-full border-2 px-4 py-3 tracking-[0.3em]" style={{ borderColor: INK }} />
                <select value={team} onChange={(e) => setTeam(Number(e.target.value))}
                  className="rounded-full border-2 px-3 py-3 font-black bg-white" style={{ borderColor: INK }}>
                  <option value={0}>فريق ١ 🟢</option>
                  <option value={1}>فريق ٢ 🟠</option>
                </select>
                <button type="button" onClick={join} className={`${btn} bg-[#0E7C7B] text-white`} style={{ borderColor: INK }}>ادخل بكود 🔑</button>
              </div>
              <p className="text-center text-sm font-bold opacity-70">
                ضيف بدون حساب، أو باسم حسابك في جلسة حنكة. البنوك أصلية ومفحوصة من المكرر والناقص.
              </p>
            </section>
          </>
        )}

        {state && (
          <>
            <section className={`${card} bg-white flex flex-wrap items-center gap-3 justify-between`} style={{ borderColor: INK }}>
              <div className="font-black text-lg">
                {GAMES[state.game].e} {GAMES[state.game].t}
                {state.code && !state.broadcast && <span className="mr-3 tracking-[0.25em] bg-[#FFF6E9] border-2 rounded-full px-3 py-1" style={{ borderColor: INK }}>{state.code}</span>}
                {deadline !== null && state.phase === 'playing' &&
                  <span className={`mr-2 rounded-full px-3 py-1 border-2 ${deadline <= 5 ? 'bg-[#FF6B4A] text-white' : 'bg-[#F2B705]'}`} style={{ borderColor: INK }}>⏱ {deadline}</span>}
              </div>
              <div className="flex flex-wrap gap-2">
                {(['player', 'display', 'host'] as const).map((v) => (
                  <button key={v} type="button" onClick={() => setView(v)}
                    className={`px-3 py-2 rounded-full font-black border-2 ${view === v ? 'bg-[#17233B] text-white' : 'bg-white'}`}
                    style={{ borderColor: INK }}>
                    {v === 'player' ? '📱 لاعب' : v === 'display' ? '📺 عرض' : '🎤 مقدّم'}
                  </button>
                ))}
                <button type="button" onClick={() => { setState(null); try { localStorage.removeItem('basta-room') } catch { /* */ } }}
                  className="px-3 py-2 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>خروج</button>
              </div>
            </section>

            {state.phase === 'lobby' && (
              <section className={`${card} bg-white text-center space-y-3`} style={{ borderColor: INK }}>
                <h2 className="text-3xl font-black">غرفة الانتظار 🧺</h2>
                <p className="font-bold">شارك الكود أو الباركود، وكل واحد يدخل من جواله بدون حساب</p>
                {joinUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt="باركود غرفة بسطة" className="w-40 h-40 mx-auto rounded-2xl border-2 bg-white p-1" style={{ borderColor: INK }}
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(joinUrl)}`} />
                )}
                <div className="flex flex-wrap justify-center gap-2">
                  {state.players.map((p: any) => (
                    <span key={p.name} className={`px-3 py-1.5 rounded-full font-black border-2 ${p.team ? 'bg-[#FF6B4A] text-white' : 'bg-[#0E7C7B] text-white'}`}
                      style={{ borderColor: INK }}>{p.name}{p.name === state.host ? ' 👑' : ''}</span>
                  ))}
                </div>
                {state.is_host
                  ? <button type="button" onClick={() => act('start')} className={`${btn} bg-[#F2B705]`} style={{ borderColor: INK }}>ابدأ اللعب ▶️</button>
                  : <p className="font-black">ننتظر المضيف يبدأ…</p>}
              </section>
            )}

            {state.game === 'huroof' && g && state.phase !== 'lobby' && (
              <section className="space-y-3">
                <div className="grid grid-cols-2 gap-3 text-center">
                  {[0, 1].map((t) => (
                    <div key={t} className={`${card} ${g.turn === t && state.phase === 'playing' ? 'ring-4 ring-[#F2B705]' : ''}`}
                      style={{ background: t ? '#FF6B4A' : '#0E7C7B', borderColor: INK, color: '#fff' }}>
                      <p className="text-2xl font-black">{t ? '🟠 فريق ٢' : '🟢 فريق ١'} — فوز {g.wins?.[t] ?? g.wins?.[String(t)] ?? 0}</p>
                      <p className="text-sm font-bold">{t ? 'وصّل اليمين باليسار' : 'وصّل الأعلى بالأسفل'}</p>
                    </div>
                  ))}
                </div>
                {g.last && <p className="text-center font-black text-lg">{g.last}</p>}
                <div className="mx-auto" style={{ maxWidth: 520 }}>
                  {Array.from({ length: g.size }).map((_, r) => (
                    <div key={r} className="flex justify-center" style={{ marginTop: r ? -14 : 0, marginRight: r % 2 ? 34 : 0 }}>
                      {Array.from({ length: g.size }).map((__, c) => {
                        const i = r * g.size + c
                        const owner = g.owners[i]
                        return (
                          <button key={i} type="button" disabled={owner !== null || g.phase !== 'pick'}
                            onClick={() => act('pick', { cell: i, team: state.mode === 'device' ? g.turn : myTeam })}
                            className="font-black text-2xl sm:text-3xl transition-transform hover:scale-105 disabled:cursor-default"
                            style={{
                              width: 68, height: 76, margin: '0 1px',
                              clipPath: 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)',
                              background: owner === 0 ? '#0E7C7B' : owner === 1 ? '#FF6B4A' : g.cell === i ? '#F2B705' : '#fff',
                              color: owner === null ? INK : '#fff',
                            }}>{g.letters[i]}</button>
                        )
                      })}
                    </div>
                  ))}
                </div>
                {g.phase === 'answer' && g.question && (
                  <div className={`${card} bg-white text-center space-y-3`} style={{ borderColor: INK }}>
                    <p className="font-black opacity-70">{g.question.cat} · صعوبة {g.question.diff} · دور فريق {g.answering + 1} 🔔</p>
                    <p className="text-2xl sm:text-3xl font-black">{g.question.question}</p>
                    <p className="font-bold">💡 {g.question.hints?.[0]}</p>
                    {view === 'host' && g.question.answer && <p className="font-black bg-[#FFF6E9] rounded-full py-1">الجواب عندك يا مقدّم: {g.question.answer}</p>}
                    <div className="flex gap-2 max-w-md mx-auto">
                      <input type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="جوابك يبدأ بحرف الخلية"
                        onKeyDown={(e) => { if (e.key === 'Enter') { act('answer', { text, team: state.mode === 'device' ? g.answering : myTeam }); setText('') } }}
                        className="flex-1 min-w-0 rounded-full border-2 px-4 py-3 font-black text-center" style={{ borderColor: INK }} />
                      <button type="button" onClick={() => { act('answer', { text, team: state.mode === 'device' ? g.answering : myTeam }); setText('') }}
                        className={`${btn} bg-[#0E7C7B] text-white`} style={{ borderColor: INK }}>جاوب</button>
                    </div>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button type="button" onClick={() => act('swap')} className="px-3 py-2 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>🔄 بدّل السؤال</button>
                      {view === 'host' && <>
                        <button type="button" onClick={() => act('judge', { correct: true })} className="px-3 py-2 rounded-full font-black border-2 bg-[#0E7C7B] text-white" style={{ borderColor: INK }}>✅ صح</button>
                        <button type="button" onClick={() => act('judge', { correct: false })} className="px-3 py-2 rounded-full font-black border-2 bg-[#FF6B4A] text-white" style={{ borderColor: INK }}>❌ غلط</button>
                      </>}
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={() => act('power', { kind: 'shuffle', team: state.mode === 'device' ? g.turn : myTeam })}
                    className="px-3 py-2 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>🌀 خربطة الحروف (مرة)</button>
                  <button type="button" onClick={() => {
                    const cell = g.owners.findIndex((o: any) => o === 1 - (state.mode === 'device' ? g.turn : myTeam))
                    if (cell >= 0) act('power', { kind: 'erase', team: state.mode === 'device' ? g.turn : myTeam, cell })
                  }} className="px-3 py-2 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>🧹 مسح خلية خصم (مرة)</button>
                </div>
              </section>
            )}

            {state.game === 'shankara' && g && state.phase !== 'lobby' && (
              <section className="space-y-3">
                <div className="flex flex-wrap justify-center gap-2">
                  {state.players.map((p: any) => (
                    <span key={p.name} className="px-3 py-1.5 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>
                      {p.name}: {state.scores[p.name] ?? 0}
                      {g.phase === 'write' ? (g.written.includes(p.name) ? ' ✍️' : ' …') : ''}
                      {g.phase === 'vote' ? (g.voted.includes(p.name) ? ' 🗳️' : ' …') : ''}
                    </span>
                  ))}
                </div>
                <div className={`${card} bg-white text-center space-y-3`} style={{ borderColor: INK }}>
                  <p className="font-black opacity-70">الجولة {g.round} · {g.cat}</p>
                  <p className="text-2xl sm:text-3xl font-black">{g.question}</p>
                  {g.phase === 'write' && (
                    g.my_fake
                      ? <p className="font-black">أرسلت: «{g.my_fake}» — ننتظر الباقين 🎭</p>
                      : <div className="flex gap-2 max-w-md mx-auto">
                          <input type="text" value={text} maxLength={60} onChange={(e) => setText(e.target.value)}
                            placeholder="جواب غلط مقنع يشنكرهم"
                            onKeyDown={(e) => { if (e.key === 'Enter') { act('write', { text }); setText('') } }}
                            className="flex-1 min-w-0 rounded-full border-2 px-4 py-3 font-black text-center" style={{ borderColor: INK }} />
                          <button type="button" onClick={() => { act('write', { text }); setText('') }}
                            className={`${btn} bg-[#FF6B4A] text-white`} style={{ borderColor: INK }}>شنكرهم</button>
                        </div>
                  )}
                  {(g.phase === 'vote' || g.phase === 'reveal') && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-right">
                      {g.options.map((o: any, i: number) => (
                        <button key={i} type="button" disabled={g.phase !== 'vote' || o.mine || g.my_vote !== null && g.my_vote !== undefined}
                          onClick={() => act('vote', { index: i })}
                          className={`${card} font-black text-lg text-right ${g.phase === 'reveal' && o.correct ? 'bg-[#0E7C7B] text-white' : 'bg-[#FFF6E9]'} ${g.my_vote === i ? 'ring-4 ring-[#F2B705]' : ''}`}
                          style={{ borderColor: INK }}>
                          {['أ', 'ب', 'ج', 'د', 'هـ', 'و'][i]}. {o.text}
                          {g.phase === 'reveal' && (
                            <span className="block text-sm mt-1">
                              {o.correct ? '✅ الجواب الصحيح' : `كتبه: ${o.author || 'البوت'}`}
                              {o.voters?.length ? ` · صوّت له: ${o.voters.join('، ')}` : ''}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                  {g.phase === 'reveal' && (
                    <>
                      <p className="font-bold">{g.explain}</p>
                      {g.wrote_correct?.length > 0 && <p className="font-black">كتب الجواب الصحيح نفسه: {g.wrote_correct.join('، ')} (+1)</p>}
                      <button type="button" onClick={() => act('next')} className={`${btn} bg-[#F2B705]`} style={{ borderColor: INK }}>الجولة الجاية ▶️</button>
                    </>
                  )}
                </div>
              </section>
            )}

            {state.game === 'feud' && g && state.phase !== 'lobby' && (
              <section className="space-y-3">
                <div className="grid grid-cols-3 gap-3 text-center items-stretch">
                  {[0, 1].map((t) => (
                    <div key={t} className={`${card} ${g.control === t ? 'ring-4 ring-[#F2B705]' : ''}`}
                      style={{ background: t ? '#FF6B4A' : '#0E7C7B', borderColor: INK, color: '#fff', order: t ? 3 : 1 }}>
                      <p className="text-xl font-black">{t ? '🟠 فريق ٢' : '🟢 فريق ١'}</p>
                      <p className="text-3xl font-black">{state.team_scores[t]}</p>
                      {g.control === t && <p className="font-black">{'❌'.repeat(g.strikes)}</p>}
                    </div>
                  ))}
                  <div className={`${card} bg-[#6C5CE7] text-white`} style={{ borderColor: INK, order: 2 }}>
                    <p className="font-black">بنك الجولة {state.round}{g.double ? ' ×2' : ''}</p>
                    <p className="text-4xl font-black text-[#F2B705]">{g.bank}</p>
                  </div>
                </div>
                <div className={`${card} text-center space-y-3`} style={{ background: '#17233B', borderColor: INK, color: '#fff' }}>
                  <p className="text-2xl sm:text-3xl font-black">{g.question}</p>
                  {g.last && <p className="font-black text-[#F2B705]">{g.last}</p>}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-right">
                    {g.answers.map((a: any, i: number) => (
                      <div key={i} className="rounded-2xl border-2 px-4 py-3 font-black flex justify-between gap-2"
                        style={{ borderColor: '#F2B705', background: a.revealed ? '#FFF6E9' : '#24365E', color: a.revealed ? INK : '#fff' }}>
                        <span>{i + 1}. {a.revealed || view === 'host' ? a.text : '؟؟؟'}</span>
                        <span className="text-[#F2B705]">{a.points}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs font-bold opacity-70">{g.source_note}</p>
                </div>
                {g.phase === 'choose' ? (
                  <div className="flex justify-center gap-3">
                    <button type="button" onClick={() => act('choose', { play: true })} className={`${btn} bg-[#0E7C7B] text-white`} style={{ borderColor: INK }}>نلعب 🎯</button>
                    <button type="button" onClick={() => act('choose', { play: false })} className={`${btn} bg-white`} style={{ borderColor: INK }}>نمرّرها لهم 👋</button>
                  </div>
                ) : g.phase === 'round_end' ? (
                  <div className="text-center">
                    <button type="button" onClick={() => act('next')} className={`${btn} bg-[#F2B705]`} style={{ borderColor: INK }}>الجولة الجاية ▶️</button>
                  </div>
                ) : state.phase === 'playing' && (
                  <div className="flex gap-2 max-w-lg mx-auto">
                    <input type="text" value={text} onChange={(e) => setText(e.target.value)}
                      placeholder={g.phase === 'faceoff' ? 'جواب المواجهة 🔔' : g.phase === 'steal' ? 'جواب السرقة 🥷' : 'تخمين فريقك'}
                      onKeyDown={(e) => { if (e.key === 'Enter') { act('buzz_guess', { text, team: state.mode === 'device' ? (g.phase === 'steal' ? 1 - g.control : g.control ?? 0) : myTeam }); setText('') } }}
                      className="flex-1 min-w-0 rounded-full border-2 px-4 py-3 font-black text-center bg-white" style={{ borderColor: INK }} />
                    <button type="button" onClick={() => { act('buzz_guess', { text, team: state.mode === 'device' ? (g.phase === 'steal' ? 1 - g.control : g.control ?? 0) : myTeam }); setText('') }}
                      className={`${btn} bg-[#6C5CE7] text-white`} style={{ borderColor: INK }}>خمّن</button>
                  </div>
                )}
                {view === 'host' && state.phase === 'playing' && g.phase !== 'round_end' && (
                  <div className="flex flex-wrap justify-center gap-2">
                    <span className="font-black">حكم المقدّم:</span>
                    {g.answers.map((a: any, i: number) => !a.revealed && (
                      <button key={i} type="button" onClick={() => act('judge', { index: i, team: g.control ?? 0 })}
                        className="px-3 py-2 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>اكشف {i + 1}</button>
                    ))}
                    <button type="button" onClick={() => act('judge', { strike: true, team: g.control ?? 0 })}
                      className="px-3 py-2 rounded-full font-black border-2 bg-[#FF6B4A] text-white" style={{ borderColor: INK }}>❌ غلطة</button>
                  </div>
                )}
              </section>
            )}

            {state.phase === 'result' && (
              <section className={`${card} bg-[#F2B705] text-center space-y-3`} style={{ borderColor: INK }}>
                <p className="text-3xl font-black">{state.result}</p>
                <button type="button" onClick={() => act('rematch')} className={`${btn} bg-white`} style={{ borderColor: INK }}>🔁 جولة انتقام</button>
              </section>
            )}

            <section className="flex flex-wrap justify-center gap-2">
              {joinUrl && state.code && (
                <button type="button" onClick={() => { navigator.clipboard?.writeText(joinUrl).catch(() => {}) }}
                  className="px-3 py-2 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>🔗 انسخ رابط الدعوة</button>
              )}
              <button type="button" onClick={() => act('undo')} className="px-3 py-2 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>↩️ تراجع</button>
              <button type="button" onClick={() => act('broadcast', { on: !state.broadcast })}
                className="px-3 py-2 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>
                {state.broadcast ? '👁️ إظهار الكود' : '🙈 وضع البث: إخفاء الكود'}
              </button>
              {joinUrl && state.code && !state.broadcast && (
                // eslint-disable-next-line @next/next/no-img-element
                <img alt="باركود بسطة" className="w-20 h-20 rounded-2xl border-2 bg-white p-1" style={{ borderColor: INK }}
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(joinUrl)}`} />
              )}
            </section>
            <p className="text-center text-sm font-bold opacity-70">
              بنوك بسطة الحالية: حروف {state.bank_counts?.huroof} سؤال · شنكرة {state.bank_counts?.shankara} · فيود {state.bank_counts?.feud} لوحة
            </p>
          </>
        )}
      </div>
    </main>
  )
}
