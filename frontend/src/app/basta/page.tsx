'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import SocialPresence from '@/components/SocialPresence'
import FriendInviteButtons from '@/components/FriendInviteButtons'
import { feedback, awardSessionOnce } from '@/lib/feedback'
import GameArt from '@/components/GameArt'

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '')
const INK = '#17233B'
const btn = 'px-5 py-3 min-h-[48px] rounded-full font-black border-2 shadow-[0_4px_0_#17233B] active:translate-y-0.5 disabled:opacity-70 cursor-pointer transition-transform'
const card = 'rounded-[18px] border-2 shadow-[0_4px_0_#17233B] p-4 text-[#17233B]'

const GAMES: any = {
  huroof: { t: 'حروف مع سعود', e: 'huroof', d: 'لوح سداسي وجرس، وصّل حافتيك قبل خصمك', c: '#0E7C7B' },
  shankara: { t: 'شنكرة بسطة', e: 'shankara', d: 'اكتب جواباً غلطاً مقنعاً وشنكر الشلة', c: '#FF6B4A' },
  feud: { t: 'فيود بسطة', e: 'feud', d: 'أشهب الإجابات، ثلاث غلطات وسرقة البنك', c: '#6C5CE7' },
}


// سؤال يُكتب حرفًا حرفًا مع إيقاف وتخطي، بروح شريط سؤال حروف
function Typewriter({ text }: { text: string }) {
  const [n, setN] = useState(0)
  const [paused, setPaused] = useState(false)
  useEffect(() => { setN(0); setPaused(false) }, [text])
  useEffect(() => {
    if (paused || n >= text.length) return
    const t = setInterval(() => setN((v) => Math.min(text.length, v + 1)), 24)
    return () => clearInterval(t)
  }, [paused, n, text])
  return (
    <span className="inline-flex items-center gap-2 flex-wrap justify-center">
      <span dir="rtl">{text.slice(0, n)}{n < text.length ? '▌' : ''}</span>
      {n < text.length && (
        <>
          <button type="button" onClick={() => setPaused(!paused)} className="text-sm px-3 py-1 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>{paused ? '▶️ كمّل' : '⏸️ إيقاف'}</button>
          <button type="button" onClick={() => setN(text.length)} className="text-sm px-3 py-1 rounded-full font-black border-2 bg-[#F2B705]" style={{ borderColor: INK }}>⏭️ تخطي</button>
        </>
      )}
    </span>
  )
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
  const [teamNames, setTeamNames] = useState(['فريق ١', 'فريق ٢'])
  const [teamColors, setTeamColors] = useState(['#16A34A', '#F97316'])
  const [moreQuestions, setMoreQuestions] = useState(false)
  const [mobileBuzzer, setMobileBuzzer] = useState(true)
  const [buzzerOnly, setBuzzerOnly] = useState(false)
  const [shareMsg, setShareMsg] = useState('')
  const [jokers, setJokers] = useState(0)
  const [classic, setClassic] = useState(true)
  const [huroofCats, setHuroofCats] = useState<string[]>([])
  const [numbersMode, setNumbersMode] = useState(false)
  const [stealTimer, setStealTimer] = useState(true)
  const [savedMsg, setSavedMsg] = useState('')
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
      if (q.get('buzzer')) {
        setBuzzerOnly(true)
        fetch(`${API_BASE}/basta/buzzer/${q.get('buzzer')}`).then((r) => r.json())
          .then((j) => { if (j?.data?.code) setJoinCode(j.data.code) }).catch(() => {})
      }
      const savedRoom = localStorage.getItem('basta-room')
      const wantGame = q.get('game')
      if (savedRoom && saved && !q.get('code')) {
        const { code } = JSON.parse(savedRoom)
        fetch(`${API_BASE}/basta/${code}?name=${encodeURIComponent(saved)}&view=player`)
          .then((r) => r.json()).then((j) => { if (j?.data && (!wantGame || j.data.game === wantGame)) setState(j.data); else if (j?.data) localStorage.removeItem('basta-room') }).catch(() => {})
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
      if (!r.ok) throw new Error(j?.detail || j?.error?.message || 'صار خطأ، جرّب مرة ثانية')
      setState(j.data)
      try { localStorage.setItem('basta-room', JSON.stringify({ code: j.data.code })) } catch { /* */ }
      return j.data
    } catch (e: any) { setError(e?.message || 'الخادم يصحى، جرّب بعد شوي'); return null }
  }
  const act = (action: string, payload: any = {}) =>
    state?.code ? call(`/basta/${state.code}/action`, { name: me || state.host, action, payload }) : Promise.resolve(null)
  const create = (mode: string) => {
    const n = me || `ضيف-${Math.floor(1000 + Math.random() * 9000)}`
    if (!me) setName(n)
    setView(mode === 'device' ? 'host' : 'player')
    call('/basta/create', { game, name: n, mode, settings: { size, team_names: teamNames, team_colors: teamColors, more_questions: moreQuestions, mobile_buzzer: mobileBuzzer, jokers: classic ? 0 : jokers, categories: huroofCats, classic, numbers_mode: !classic && numbersMode, steal_timer: stealTimer } })
  }
  const join = () => {
    if (!me) { setError('اكتب اسمك أول'); return }
    call('/basta/join', { code: joinCode.trim().toUpperCase(), name: me, team })
  }
  const g = state?.g
  const prevBuzz = useRef('')
  const myTeamRef = useRef(0); myTeamRef.current = state?.players?.find((p: any) => p.name === me)?.team ?? 0
  const prevLast = useRef('')
  const prevCell=useRef<any>(null); useEffect(()=>{ if(g?.cell!=null&&g.cell!==prevCell.current) feedback('pick'); prevCell.current=g?.cell },[g?.cell])
  const prevCount=useRef(99); useEffect(()=>{ const d=g?.deadline?Math.ceil(g.deadline-now):99; if(d<=5&&d>0&&d!==prevCount.current) feedback('count'); prevCount.current=d },[g?.deadline,now])
  const prevPath=useRef(0); useEffect(()=>{ const n=(g?.winning_path||[]).length; if(n&&n!==prevPath.current) feedback('path'); prevPath.current=n },[g?.winning_path])
  useEffect(()=>{ const b=g?.buzz?.name||''; if(b&&b!==prevBuzz.current){ feedback('buzz'); if(g?.buzz?.team===myTeamRef.current){ window.dispatchEvent(new Event('hanka-buzzer-open')); setTimeout(()=>document.querySelector<HTMLInputElement>('input[placeholder^="جواب فريق"]')?.focus(),150) } } prevBuzz.current=b },[g?.buzz?.name])
  useEffect(()=>{ const l=g?.last||state?.result||''; if(l&&l!==prevLast.current){ if(/صح|كسب|فاز/.test(l)){feedback(state?.phase==='result'?'win':'correct');awardSessionOnce(`basta:${state?.code}:${l}:${JSON.stringify(state?.scores||g?.scores||'')}`,10)} else if(/غلط|ما حد/.test(l)) feedback('wrong') } prevLast.current=l },[g?.last,state?.result,state?.phase])
  const deadline = g?.deadline ? Math.max(0, Math.ceil(g.deadline - now)) : null
  const myTeam = state?.players?.find((p: any) => p.name === me)?.team ?? 0
  const joinUrl = state?.code && typeof window !== 'undefined'
    ? `${window.location.origin}/basta?game=${state.game}&code=${state.code}` : ''

  return (
    <main className="aziz-stage aziz-hexbg min-h-screen px-4 py-6 text-white" dir="rtl"
       style={{ fontFamily: "'Baloo Bhaijaan 2','Cairo',Tahoma,sans-serif" }}>
      <SocialPresence game="بسطة" />
      <div className="max-w-5xl mx-auto space-y-4">
        <header className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-4xl sm:text-5xl font-black tracking-tight"><span className="inline-flex items-center gap-3"><GameArt kind="basta" size={60} />بسطة</span></h1>
            <p className="font-bold opacity-90">حروف مع سعود وشنكرة وفيود — جمعة وحدة، شاشة وحدة، وضحك كثير</p>
          </div>
          <Link href="/" className={`${btn} bg-white`} style={{ borderColor: INK }}>🏠 جلسة حنكة</Link>
        </header>
        {savedMsg && <p className="rounded-2xl bg-[#FFC93C] text-[#17233B] border-2 px-4 py-2 font-black text-center" style={{borderColor:INK}}>{savedMsg} <button type="button" className="underline" onClick={()=>setSavedMsg('')}>تمام</button></p>}
        {error && <p className="rounded-2xl bg-[#FF6B4A] text-white border-2 px-4 py-2 font-black text-center" style={{ borderColor: INK }}>{error}</p>}

        {!state && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {Object.entries(GAMES).map(([key, v]: any) => (
                <button key={key} type="button" onClick={() => setGame(key)}
                  className={`${card} text-right cursor-pointer transition-transform hover:-translate-y-1 ${game === key ? 'ring-4 ring-[#F2B705]' : ''}`}
                  style={{ background: v.c, borderColor: INK, color: '#fff' }}>
                  <GameArt kind={v.e} size={64} />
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
                <div className="space-y-3 rounded-2xl bg-white text-[#17233B] border-[3px] p-3" style={{ borderColor: INK }}>
                  <p className="font-black text-center text-[#17233B]">⚙️ إعداد حروف: وضع كلاسيكي نقي افتراضيًا ٥×٥ و٢٥ حرفًا بلا تكرار وبلا جوكر</p>
                  <div className="flex justify-center gap-2 flex-wrap">
                    <button type="button" onClick={()=>{setClassic(true);setSize(5);setJokers(0)}} className={`px-4 py-2 rounded-full border-2 font-black ${classic?'bg-[#24104d] text-white':'bg-white'}`} style={{borderColor:INK}}>كلاسيكي نقي</button>
                    <button type="button" onClick={()=>setClassic(false)} className={`px-4 py-2 rounded-full border-2 font-black ${!classic?'bg-[#24104d] text-white':'bg-white'}`} style={{borderColor:INK}}>مخصص وجوكر اختياري</button>
                  </div>
                  <div className="rounded-3xl bg-[#24104d] text-white p-3 text-center" aria-label="معاينة الاسم واللون والحجم">
                    <p className="font-black">معاينة: {teamNames[0]} ضد {teamNames[1]} · {size}×{size}</p>
                    <div className="flex justify-center gap-1 mt-2">{Array.from({length:size}).map((_,i)=><span key={i} className="inline-block w-8 h-9" style={{clipPath:'polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)',background:i%2?teamColors[1]:teamColors[0]}}/>)}</div>
                  </div>
                  <div className="flex items-center justify-center gap-2 font-black flex-wrap">
                    <span>حجم اللوح:</span>
                    {[4, 5, 6].map((s) => (
                      <button key={s} type="button" onClick={() => setSize(s)}
                        className={`px-4 py-2 rounded-full border-2 ${size === s ? 'bg-[#F2B705]' : 'bg-white'}`}
                        style={{ borderColor: INK }}>{s}×{s}</button>
                    ))}
                    <label className="flex items-center gap-1"><input type="checkbox" checked={moreQuestions} onChange={(e) => setMoreQuestions(e.target.checked)} /> أسئلة أكثر (كل الحروف)</label>
                    <label className="flex items-center gap-1"><input type="checkbox" checked={stealTimer} onChange={(e) => setStealTimer(e.target.checked)} /> ⏱️ عدّاد خصم ١٠ ثواني بعد الجرس</label>
                    <label className="flex items-center gap-1"><input type="checkbox" disabled={classic} checked={!classic && numbersMode} onChange={(e) => setNumbersMode(e.target.checked)} /> 🔢 وضع أرقام وظيفي (يختفي بالكلاسيكي)</label>
                    <label className="flex items-center gap-1"><input type="checkbox" checked={mobileBuzzer} onChange={(e) => setMobileBuzzer(e.target.checked)} /> 🔔 جرس جوال</label>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">{[['#22c55e','#f97316'],['#14b8a6','#f97316'],['#fb7185','#eab308'],['#ec4899','#3b82f6']].map((pair,i)=><button key={i} type="button" onClick={()=>setTeamColors(pair)} className="rounded-full border-2 px-3 py-1 font-black text-white" style={{borderColor:INK,background:`linear-gradient(90deg,${pair[0]} 50%,${pair[1]} 50%)`}}>ألوان {i+1}</button>)}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[0, 1].map((t) => (
                      <div key={t} className="flex items-center gap-2">
                        <input type="color" value={teamColors[t]} aria-label={`لون فريق ${t + 1}`}
                          onChange={(e) => setTeamColors(teamColors.map((c, i) => i === t ? e.target.value : c))}
                          className="w-12 h-12 rounded-full border-2 cursor-pointer" style={{ borderColor: INK }} />
                        <input type="text" value={teamNames[t]} maxLength={24} placeholder={`اسم فريق ${t + 1}`}
                          onChange={(e) => setTeamNames(teamNames.map((n, i) => i === t ? e.target.value : n))}
                          className="flex-1 min-w-0 rounded-full border-2 px-4 py-3 font-black text-center text-white"
                          style={{ borderColor: INK, background: teamColors[t] }} />
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-center gap-2 font-black flex-wrap">
                    <span>خلايا جوكر ★:</span>
                    {[0, 1, 2, 3].map((j) => (
                      <button key={j} type="button" onClick={() => setJokers(j)}
                        className={`px-3 py-1.5 rounded-full border-2 ${jokers === j ? 'bg-[#F2B705]' : 'bg-white'}`} style={{ borderColor: INK }}>{j}</button>
                    ))}
                  </div>
                  <div className="space-y-1">
                    <p className="font-black text-center">اختيار فئات الأسئلة (اتركها فاضية للكل):</p>
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {['جغرافيا', 'طبيعة', 'طعام', 'علوم', 'مهن', 'رياضة', 'تراث سعودي', 'رمضان', 'تاريخ', 'تقنية'].map((c) => (
                        <button key={c} type="button"
                          onClick={() => setHuroofCats(huroofCats.includes(c) ? huroofCats.filter((x) => x !== c) : [...huroofCats, c])}
                          className={`px-3 py-1.5 rounded-full border-2 font-black text-sm ${huroofCats.includes(c) ? 'bg-[#17233B] text-white' : 'bg-white'}`}
                          style={{ borderColor: INK }}>{c}</button>
                      ))}
                    </div>
                  </div>
                  <p className="text-sm font-bold text-center text-slate-700">فردي ضد البوت، أو جماعي بغرفة وجرس جوال لكل لاعب، أو جهاز واحد بلوحة تحكم المقدّم.</p>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button type="button" onClick={() => create('bots')} className={`${btn} text-white`}
                  style={{ background: GAMES[game].c, borderColor: INK }}>🤖 فردي ضد البوت</button>
                <button type="button" onClick={() => create('online')} className={`${btn} bg-[#F2B705]`}
                  style={{ borderColor: INK }}>👥 جماعي مع الشلة</button>
                <button type="button" onClick={() => create('device')} className={`${btn} bg-white`}
                  style={{ borderColor: INK }}>🎤 لوحة تحكم جهاز واحد</button>
              </div>
              <div className="flex flex-wrap gap-2 items-center justify-center pt-2 border-t-2 border-dashed" style={{ borderColor: INK }}>
                <input type="text" placeholder="كود الغرفة (٥ رموز)" value={joinCode} maxLength={5}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="w-36 text-lg font-black text-center rounded-full border-2 px-4 py-3 tracking-[0.3em]" style={{ borderColor: INK }} />
                <select value={team} onChange={(e) => setTeam(Number(e.target.value))}
                  className="rounded-full border-2 px-3 py-3 font-black bg-white" style={{ borderColor: INK }}>
                  <option value={0}>فريق ١ 🟢</option>
                  <option value={1}>فريق ٢ 🟠</option>
                </select>
                <button type="button" onClick={join} className={`${btn} bg-[#16A34A] text-white`} style={{ borderColor: INK }}>ادخل بكود 🔑</button>
                <button type="button" onClick={() => { try{const r=JSON.parse(localStorage.getItem('basta-room')||'{}'); if(r.code){setJoinCode(r.code); fetch(`${API_BASE}/basta/${r.code}?name=${encodeURIComponent(name||r.name||'')}&view=player`).then(x=>x.json()).then(j=>{if(j?.data)setState(j.data);else setError('ما لقينا جولة محفوظة')}).catch(()=>setError('ما لقينا جولة محفوظة'))} else setError('ما فيه جولة محفوظة')}catch{setError('ما فيه جولة محفوظة')} }} className={`${btn} bg-[#FFC93C] text-[#17233B]`} style={{ borderColor: INK }}>▶️ استئناف المحفوظة</button>
              </div>
              <p className="text-center text-sm font-bold text-slate-700">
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
              {view !== 'display' && <div className="flex flex-wrap gap-2">
                {(['player', 'display', 'host'] as const).map((v) => (
                  <button key={v} type="button" onClick={() => setView(v)}
                    className={`px-3 py-2 rounded-full font-black border-2 ${view === v ? 'bg-[#17233B] text-white' : 'bg-white'}`}
                    style={{ borderColor: INK }}>
                    {v === 'player' ? '📱 لاعب' : v === 'display' ? '📺 عرض' : '🎤 مقدّم'}
                  </button>
                ))}
                {state.game==='huroof' && <>
                  <button type="button" onClick={() => { try{localStorage.setItem('basta-room',JSON.stringify({code:state.code,name:me}));setSavedMsg('انحفظت الجولة، تقدر تستأنفها من نفس الجهاز 💾')}catch{/* */} }} className="px-3 py-2 rounded-full font-black border-2 bg-[#FFC93C] text-[#17233B]" style={{ borderColor: INK }}>💾 حفظ</button>
                  <button type="button" onClick={() => act('rematch')} className="px-3 py-2 rounded-full font-black border-2 bg-white text-[#17233B]" style={{ borderColor: INK }}>🔁 إعادة</button>
                </>}
                <button type="button" onClick={() => { setState(null); try { localStorage.removeItem('basta-room') } catch { /* */ } }}
                  className="px-3 py-2 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>خروج</button>
              </div>}
              {view === 'display' && (
                <button type="button" onClick={() => setView('player')}
                  className="px-3 py-2 rounded-full font-black border-2 bg-white opacity-40 hover:opacity-100" style={{ borderColor: INK }}>📱</button>
              )}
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
                {state.buzzer_code && (
                  <div className="rounded-2xl bg-[#FFF6E9] border-2 p-3 space-y-2" style={{ borderColor: INK }}>
                    <p className="font-black">🔔 جرس الجوال: كود <span className="tracking-[0.3em] text-xl">{state.buzzer_code}</span></p>
                    {typeof window !== 'undefined' && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img alt="باركود جرس الجوال" className="w-32 h-32 mx-auto rounded-2xl border-2 bg-white p-1" style={{ borderColor: INK }}
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${window.location.origin}/basta?game=huroof&buzzer=${state.buzzer_code}`)}`} />
                    )}
                    <div className="flex flex-wrap justify-center gap-2">
                      <button type="button" className={`${btn} bg-white !py-2`} style={{ borderColor: INK }}
                        onClick={() => { const l = `${window.location.origin}/basta?game=${state.game}&code=${state.code}`; navigator.clipboard?.writeText(l).catch(() => {}); setShareMsg('اننسخ رابط الغرفة 📩') }}>📋 نسخ الرابط</button>
                      <button type="button" className={`${btn} bg-[#F2B705] !py-2`} style={{ borderColor: INK }}
                        onClick={() => { const l = `${window.location.origin}/basta?game=huroof&buzzer=${state.buzzer_code}`; if (navigator.share) navigator.share({ title: 'جرس حروف مع سعود', url: l }).catch(() => {}); else { navigator.clipboard?.writeText(l).catch(() => {}); setShareMsg('اننسخ رابط الجرس 🔔') } }}>📤 مشاركة الجرس</button>
                    </div>
                    {shareMsg && <p className="font-black">{shareMsg}</p>}
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      {(state.teams || []).map((t: any, i: number) => (
                        <div key={i} className="rounded-2xl border-2 p-2 text-white font-black" style={{ borderColor: INK, background: t.color }}>
                          {t.name}: {t.players.join('، ') || '—'}<span className="block text-xs">حاضر: {t.online.join('، ') || 'لا أحد بعد'}</span>
                        </div>
                      ))}
                    </div>
                  </div>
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

            {buzzerOnly && state.game === 'huroof' && g && (
              <section className={`${card} bg-white text-center space-y-3`} style={{ borderColor: INK }}>
                <p className="font-black text-2xl">🔔 جرسك يا {me}</p>
                <p className="font-bold">{g.buzz ? `انقفل الجرس على ${g.buzz.name}` : g.phase === 'answer' ? 'السؤال شغال… اضغط أول!' : 'ننتظر سؤالًا جديدًا'}</p>
                <button type="button" disabled={!!g.buzz || g.phase !== 'answer'} onClick={() => act('buzz', { team: myTeam })}
                  className={`w-64 h-64 rounded-full font-black text-4xl text-white border-[4px] shadow-[0_8px_0_#17233B] active:translate-y-1 disabled:opacity-50 ${g.buzz?'hanka-flash':''}`}
                  style={{ borderColor: INK, background: state.teams?.[myTeam]?.color || '#FF6B4A' }}>🔔</button>
              </section>
            )}
            {state.game === 'huroof' && g && state.phase !== 'lobby' && (
              <section className={`aziz-stage aziz-hexbg relative space-y-3 rounded-[24px] border-[3px] p-3 sm:p-5 shadow-[0_6px_0_#17233B] ${view==='display'?'min-h-[92vh]':''} ${/غلط/.test(g.last||'')?'aziz-shake':''}`}
                style={{ borderColor: INK }}>
                {(g.winning_path||[]).length>0 && Array.from({length:24}).map((_,i)=><span key={i} className="aziz-hex aziz-confetti" style={{right:`${(i*41)%96}%`,background:['#16A34A','#F97316','#FFC93C','#fff'][i%4],animationDelay:`${(i%8)*0.18}s`}}/>)}
                <div className="relative flex items-center justify-center gap-3">
                  <span className="aziz-hex grid place-items-center w-14 h-16 bg-[#16A34A] text-white font-black">{state.teams?.[0]?.name||'فريق ١'}<br/>{g.owners.filter((o:any)=>o===0).length}</span>
                  <h2 className="text-center text-3xl sm:text-4xl font-black text-[#FFF6E9]">حروف مع سعود</h2>
                  <span className="aziz-hex grid place-items-center w-14 h-16 bg-[#F97316] text-white font-black">{state.teams?.[1]?.name||'فريق ٢'}<br/>{g.owners.filter((o:any)=>o===1).length}</span>
                  {view==='display' && joinUrl && <img alt="QR صغير للانضمام" className="absolute left-0 top-0 w-16 h-16 rounded-xl border-2 bg-white p-0.5" style={{borderColor:INK}} src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(joinUrl)}`}/>}
                  {view==='display' && <span className="aziz-hex absolute right-0 top-0 grid place-items-center w-16 h-[72px] bg-[#FFC93C] text-[#24104D] font-black text-sm">المقدّم<br/>{state.host}</span>}
                </div>
                <div className={`relative grid grid-cols-1 gap-4 items-start ${view==='display'?'lg:grid-cols-[28fr_72fr]':'lg:grid-cols-[42fr_58fr]'}`}>
                  {/* بطاقة السؤال الكحلية يميناً، واللوح يبقى ظاهراً يساراً */}
                  <div className="order-2 lg:order-1 rounded-[22px] border-[3px] p-5 text-center space-y-4 shadow-[0_6px_0_#17233B] min-h-[420px] flex flex-col justify-center"
                    style={{ background: '#17233B', borderColor: INK }}>
                    {(g.phase === 'answer' || g.phase === 'reveal') && g.question ? (
                      <>
                        <div className="mx-auto w-28 h-32 grid place-items-center"
                          style={{ clipPath: 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)', background: '#F2B705' }}>
                          <span className="text-6xl font-black" style={{ color: INK }}>{g.letters[g.cell]}</span>
                        </div>
                        <p className="font-black text-[#F2B705]"><span className="inline-block rounded-full bg-[#FFC93C] text-[#24104D] px-3 py-1 border-2" style={{borderColor:INK}}>🏷️ {g.question.cat}</span> تغطية الحرف×الفئة: {g.question.coverage ?? '—'} سؤال من {g.question.letter_total ?? '—'} للحرف · صعوبة {g.question.diff} · دور فريق {g.answering + 1}</p>
                        <div className="flex items-center gap-3 rounded-full bg-[#34146E] border-[3px] border-[#FFC93C] px-4 py-3 text-right">
                          <span className="aziz-hex grid place-items-center w-16 h-[72px] shrink-0 bg-[#FFC93C] text-4xl font-black text-[#24104D]">{g.letters[g.cell]}</span>
                          <p className={`font-black leading-relaxed text-[#FFF6E9] ${view==='display'?'text-[40px]':'text-2xl sm:text-3xl'}`}><Typewriter text={g.question.question} /></p>
                        </div>
                        {g.hint_level > 0 && <p className="font-bold text-white/85">💡 {g.question.hints?.[Math.min(g.hint_level - 1, (g.question.hints?.length || 1) - 1)]}</p>}
                        {g.last && <p className="rounded-2xl bg-[#FF6B4A] text-white font-black px-4 py-2 border-[3px]" style={{ borderColor: INK }}>{g.last}</p>}
                        {g.phase === 'reveal' ? (
                          <>
                            <p className="rounded-2xl bg-[#22C55E] text-white font-black text-3xl px-4 py-3 border-[3px]" style={{ borderColor: INK }}>
                              {view==='display' ? 'انكشف الجواب عند المقدّم 👀' : `الجواب: ${g.question.answer}`}
                            </p>
                            {(view === 'host' || state.mode === 'device') && (
                              <div className="flex flex-wrap justify-center gap-2">
                                <button type="button" onClick={() => act('grant', { team: 0 })} className={`${btn} text-white`} style={{ background: state.teams?.[0]?.color||'#0E7C7B', borderColor: INK }}>امنحها لـ{state.teams?.[0]?.name||'فريق ١'}</button>
                                <button type="button" onClick={() => act('grant', { team: 1 })} className={`${btn} text-white`} style={{ background: state.teams?.[1]?.color||'#FF6B4A', borderColor: INK }}>امنحها لـ{state.teams?.[1]?.name||'فريق ٢'}</button>
                                <button type="button" onClick={() => act('grant', { team: null })} className={`${btn} bg-white`} style={{ borderColor: INK }}>تخطي ⏭️</button>
                              </div>
                            )}
                          </>
                        ) : (
                          <>
                            <button type="button" disabled={!!g.buzz}
                              onClick={() => act('buzz', { team: state.mode === 'device' ? g.answering : myTeam })}
                              className="aziz-buzzer w-full max-w-md mx-auto block py-7 font-black text-2xl text-white border-[3px] disabled:opacity-60"
                              style={{ background: g.buzz ? '#6B7280' : (state.mode === 'device' ? g.answering : myTeam) ? '#FF6B4A' : '#0E7C7B', borderColor: INK }}>
                              {g.buzz ? `🔔 ${g.buzz.name} أولًا · فريق ${g.buzz.team + 1} · ${(g.buzz.elapsed_ms/1000).toFixed(2)} ث` : '🔔 اضغط الجرس أول!'}
                            </button>
                            {view === 'host' && g.question.answer && <p className="font-black bg-white rounded-full py-1">الجواب عندك يا مقدّم: {g.question.answer}</p>}
                            {view !== 'display' && <div className="flex gap-2 max-w-md mx-auto w-full">
                              <input data-game-kb="text" readOnly inputMode="none" type="text" value={text} onChange={(e) => setText(e.target.value)}
                                placeholder={`جواب فريق ${g.answering + 1} يبدأ بحرف ${g.letters[g.cell]}`}
                                onKeyDown={(e) => { if (e.key === 'Enter') { Promise.resolve(act('answer', { text, team: state.mode === 'device' ? g.answering : myTeam })).then((r:any)=>{ if(r) setText('') }) } }}
                                className="flex-1 min-w-0 rounded-full border-2 px-4 py-3 font-black text-center" style={{ borderColor: INK }} />
                              <button type="button" onClick={() => { Promise.resolve(act('answer', { text, team: state.mode === 'device' ? g.answering : myTeam })).then((r:any)=>{ if(r) setText('') }) }}
                                className={`${btn} bg-[#0E7C7B] text-white`} style={{ borderColor: INK }}>جاوب</button>
                            </div>}
                            {(view === 'host' || state.mode === 'device') && (
                              <button type="button" onClick={() => act('reveal')}
                                className="w-full max-w-md mx-auto block py-4 rounded-full font-black text-xl border-[3px] shadow-[0_5px_0_#000] active:translate-y-1"
                                style={{ background: '#F2B705', borderColor: INK, color: INK }}>👀 اكشف الجواب</button>
                            )}
                            <div className="flex flex-wrap justify-center gap-2">
                              <button type="button" onClick={() => act('hint')} className="px-3 py-2 rounded-full font-black border-2 bg-[#F2B705]" style={{ borderColor: INK }}>💡 تلميح</button>
                              <button type="button" onClick={() => act('skip')} className="px-3 py-2 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>⏭️ تخطي</button>
                              <button type="button" onClick={() => act('swap')} className="px-3 py-2 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>🔄 بدّل السؤال</button>
                              {(view === 'host' || state.mode === 'device') && (
                                <button type="button" onClick={() => act('switch_turn')} className="px-3 py-2 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>🔁 بدّل الدور</button>
                              )}
                              {(view === 'host' || state.mode === 'device') && <>
                                <button type="button" onClick={() => act('judge', { correct: true })} className="px-3 py-2 rounded-full font-black border-2 bg-[#0E7C7B] text-white" style={{ borderColor: INK }}>✅ صح</button>
                                <button type="button" onClick={() => act('judge', { correct: false })} className="px-3 py-2 rounded-full font-black border-2 bg-[#FF6B4A] text-white" style={{ borderColor: INK }}>❌ غلط</button>
                                <button type="button" onClick={() => act('judge', { accept_synonym: true, text })} className="px-3 py-2 rounded-full font-black border-2 bg-[#F2B705]" style={{ borderColor: INK }}>🤝 اقبل كمرادف</button>
                              </>}
                            </div>
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        <p className="text-7xl">🔤</p>
                        <p className="text-3xl font-black text-[#FFF6E9]">دور فريق {g.turn + 1} يختار خلية</p>
                        <p className="font-bold text-white/85">اختر حرفاً من اللوح، والسؤال يظهر هنا واللوح يبقى قدامك. وصّل حافتيك قبل خصمك!</p>
                        {g.last && <p className="rounded-2xl bg-[#FF6B4A] text-white font-black px-4 py-2 border-[3px]" style={{ borderColor: INK }}>{g.last}</p>}
                      </>
                    )}
                  </div>

                  {/* اللوح أعلى يساراً، إطار أخضر أعلى/أسفل وبرتقالي يمين/يسار */}
                  <div className={`order-1 lg:order-2 space-y-3 ${view==='display'?'min-h-[65vh] grid content-center':''}`}>
                    <div className="relative px-4 py-3 overflow-x-auto">
                      <div className="flex justify-stretch gap-0 mb-0 px-6" aria-hidden="true">
                        {Array.from({ length: g.size }).map((_, i) => (
                          <span key={i} className="inline-block w-8 h-9" style={{ clipPath: 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)', background: state.teams?.[0]?.color||'#16A34A' }} />
                        ))}
                      </div>
                      <div className="absolute top-7 bottom-7 right-0 flex flex-col justify-stretch gap-0" aria-hidden="true">
                        {Array.from({ length: g.size }).map((_, i) => (
                          <span key={i} className="aziz-hex inline-block w-7 flex-1" style={{ background: state.teams?.[1]?.color||'#F97316' }} />
                        ))}
                      </div>
                      <div className="absolute top-7 bottom-7 left-0 flex flex-col justify-stretch gap-0" aria-hidden="true">
                        {Array.from({ length: g.size }).map((_, i) => (
                          <span key={i} className="aziz-hex inline-block w-7 flex-1" style={{ background: state.teams?.[1]?.color||'#F97316' }} />
                        ))}
                      </div>
                      <div>
                        {Array.from({ length: g.size }).map((_, r) => (
                          <div key={r} className="flex justify-center" style={{ marginTop: r ? '-3.5%' : 0, marginRight: r % 2 ? '7%' : 0, paddingLeft: r % 2 ? '7%' : 0 }}>
                            {Array.from({ length: g.size }).map((__, c) => {
                              const i = r * g.size + c
                              const owner = g.owners[i]
                              return (
                                <span key={i} className="inline-grid place-items-center flex-1 max-w-[72px] aspect-[62/70]" style={{
                                  margin: '0 1px', background: '#34146E',
                                  clipPath: 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)',
                                }}>
                                  <button type="button" disabled={owner !== null || g.phase !== 'pick'}
                                    onClick={() => act('pick', { cell: i, team: state.mode === 'device' ? g.turn : myTeam })}
                                    className={`font-black text-2xl transition-transform hover:scale-105 disabled:cursor-default ${g.cell === i ? 'aziz-pick' : ''} ${owner!==null?'aziz-flip':''} ${(g.winning_path||[]).includes(i)?'aziz-win':''}`}
                                    style={{
                                      width: g.cell===i&&owner===null?'82%':'88%', height: g.cell===i&&owner===null?'84%':'90%', filter:'none', boxShadow: g.cell===i&&owner===null?'0 0 0 6px #34146E,0 10px 18px rgba(0,0,0,.45)':'none', animationDelay: `${Math.max(0,(g.winning_path||[]).indexOf(i))*0.22}s`,
                                      clipPath: 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)',
                                      background: owner === 0 ? (state.teams?.[0]?.color||'#16A34A') : owner === 1 ? (state.teams?.[1]?.color||'#F97316') : g.cell === i ? '#FFC93C' : (g.jokers || []).includes(i) ? '#FFC93C' : '#FFFFFF',
                                      color: owner === null ? '#34146E' : '#fff',
                                    }}>
                                      {(g.numbers||[]).length>0 ? <><span className="block text-2xl leading-none">{g.numbers[i]}</span><span className="block text-sm leading-none">{g.letters[i]}</span></> : ((g.jokers || []).includes(i) && owner === null ? '★' : g.letters[i])}
                                    </button>
                                </span>
                              )
                            })}
                          </div>
                        ))}
                      </div>
                      <div className="flex justify-stretch gap-0 mt-0 px-6" aria-hidden="true">
                        {Array.from({ length: g.size }).map((_, i) => (
                          <span key={i} className="aziz-half-bottom inline-block flex-1 h-7" style={{ background: state.teams?.[0]?.color||'#16A34A' }} />
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-center gap-4">
                      {[0, 1].map((t) => (
                        <div key={t} className={`w-28 h-32 grid place-items-center text-center text-white ${g.turn === t && state.phase === 'playing' ? 'drop-shadow-[0_0_10px_#F2B705]' : ''}`}
                          style={{ clipPath: 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)', background: state.teams?.[t]?.color || (t ? '#FF6B4A' : '#0E7C7B') }}>
                          <div>
                            <p className="text-4xl font-black leading-none">{g.owners.filter((o: any) => o === t).length}</p>
                            <p className="font-black text-sm mt-1">{state.teams?.[t]?.name || (t ? '🟠 فريق ٢' : '🟢 فريق ١')}</p>
                            <p className="text-xs font-bold">فوز {g.wins?.[t] ?? g.wins?.[String(t)] ?? 0}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="text-center space-y-1">
                      <span className="inline-block rounded-full bg-[#F2B705] font-black px-4 py-1.5 border-[3px]" style={{ borderColor: INK, color: INK }}>
                        خلايا محسومة {g.progress?.decided ?? g.owners.filter((o: any) => o !== null).length}/{g.owners.length} · {g.progress?.percent ?? 0}%
                      </span>
                      <div className="h-3 rounded-full border-2 bg-white overflow-hidden max-w-xs mx-auto" style={{ borderColor: INK }}>
                        <div className="h-full bg-[#0E7C7B]" style={{ width: `${g.progress?.percent ?? 0}%` }} />
                      </div>
                      <p className="text-sm font-black text-[#FFF6E9]">🔔 حالة الجرس: {g.buzz ? `مقفل على ${g.buzz.name}` : 'مفتوح'}</p>
                    </div>
                  </div>
                </div>
                {view!=='display' && <div className="relative grid grid-cols-[1fr_auto_1fr] gap-2 items-end">
                  {[0,1].map(t=><div key={t} className="aziz-hex min-h-[104px] grid place-items-center text-center text-white px-6 py-4" style={{background:state.teams?.[t]?.color||(t?'#F97316':'#16A34A')}}>
                    <div><p className="font-black">{state.teams?.[t]?.name||(t?'فريق ٢':'فريق ١')}</p>
                    <div className="flex justify-center gap-1 my-1"><span className="aziz-cup"/><span className="aziz-cup"/><span className="aziz-cup"/></div>
                    <p className="text-sm font-black">{g.owners.filter((o:any)=>o===t).length} خلية · {t?'يمين ↔ يسار':'أعلى ↕ أسفل'}</p></div></div>)}
                  <div className="aziz-hex grid place-items-center w-24 h-28 bg-[#FFC93C] text-[#24104D] text-center font-black leading-tight">جلسة<br/>حنكة</div>
                </div>}
                {view!=='display' && <div className="flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={() => act('power', { kind: 'shuffle', team: state.mode === 'device' ? g.turn : myTeam })}
                    className="px-3 py-2 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>🌀 خربطة الحروف (مرة)</button>
                  <button type="button" onClick={() => {
                    const cell = g.owners.findIndex((o: any) => o === 1 - (state.mode === 'device' ? g.turn : myTeam))
                    if (cell >= 0) act('power', { kind: 'erase', team: state.mode === 'device' ? g.turn : myTeam, cell })
                  }} className="px-3 py-2 rounded-full font-black border-2 bg-white" style={{ borderColor: INK }}>🧹 مسح خلية خصم (مرة)</button>
                </div>}
              </section>
            )}

            {state.game === 'shankara' && g && state.phase !== 'lobby' && (
              <section className="space-y-3">
                {state.buzzer_code && (
                  <div className="rounded-2xl bg-[#FFF6E9] border-2 p-3 space-y-2" style={{ borderColor: INK }}>
                    <p className="font-black">🔔 جرس الجوال: كود <span className="tracking-[0.3em] text-xl">{state.buzzer_code}</span></p>
                    {typeof window !== 'undefined' && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img alt="باركود جرس الجوال" className="w-32 h-32 mx-auto rounded-2xl border-2 bg-white p-1" style={{ borderColor: INK }}
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${window.location.origin}/basta?game=huroof&buzzer=${state.buzzer_code}`)}`} />
                    )}
                    <div className="flex flex-wrap justify-center gap-2">
                      <button type="button" className={`${btn} bg-white !py-2`} style={{ borderColor: INK }}
                        onClick={() => { const l = `${window.location.origin}/basta?game=${state.game}&code=${state.code}`; navigator.clipboard?.writeText(l).catch(() => {}); setShareMsg('اننسخ رابط الغرفة 📩') }}>📋 نسخ الرابط</button>
                      <button type="button" className={`${btn} bg-[#F2B705] !py-2`} style={{ borderColor: INK }}
                        onClick={() => { const l = `${window.location.origin}/basta?game=huroof&buzzer=${state.buzzer_code}`; if (navigator.share) navigator.share({ title: 'جرس حروف مع سعود', url: l }).catch(() => {}); else { navigator.clipboard?.writeText(l).catch(() => {}); setShareMsg('اننسخ رابط الجرس 🔔') } }}>📤 مشاركة الجرس</button>
                    </div>
                    {shareMsg && <p className="font-black">{shareMsg}</p>}
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      {(state.teams || []).map((t: any, i: number) => (
                        <div key={i} className="rounded-2xl border-2 p-2 text-white font-black" style={{ borderColor: INK, background: t.color }}>
                          {t.name}: {t.players.join('، ') || '—'}<span className="block text-xs">حاضر: {t.online.join('، ') || 'لا أحد بعد'}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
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
                          <input data-game-kb="text" readOnly inputMode="none" type="text" value={text} maxLength={60} onChange={(e) => setText(e.target.value)}
                            placeholder="جواب غلط مقنع يشنكرهم"
                            onKeyDown={(e) => { if (e.key === 'Enter') { Promise.resolve(act('write', { text })).then((r:any)=>{ if(r) setText('') }) } }}
                            className="flex-1 min-w-0 rounded-full border-2 px-4 py-3 font-black text-center" style={{ borderColor: INK }} />
                          <button type="button" onClick={() => { Promise.resolve(act('write', { text })).then((r:any)=>{ if(r) setText('') }) }}
                            className={`${btn} bg-[#FF6B4A] text-white`} style={{ borderColor: INK }}>شنكرهم</button>
                        </div>
                  )}
                  {(g.phase === 'vote' || g.phase === 'reveal') && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-right hanka-staged">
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
                      <p className="text-xl font-black">{state.teams?.[t]?.name || (t ? 'فريق ٢' : 'فريق ١')}</p>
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
                    <input data-game-kb="text" readOnly inputMode="none" type="text" value={text} onChange={(e) => setText(e.target.value)}
                      placeholder={g.phase === 'faceoff' ? 'جواب المواجهة 🔔' : g.phase === 'steal' ? 'جواب السرقة 🥷' : 'تخمين فريقك'}
                      onKeyDown={(e) => { if (e.key === 'Enter') { Promise.resolve(act('buzz_guess', { text, team: state.mode === 'device' ? (g.phase === 'steal' ? 1 - g.control : g.control ?? 0) : myTeam })).then((r:any)=>{ if(r) setText('') }) } }}
                      className="flex-1 min-w-0 rounded-full border-2 px-4 py-3 font-black text-center bg-white" style={{ borderColor: INK }} />
                    <button type="button" onClick={() => { Promise.resolve(act('buzz_guess', { text, team: state.mode === 'device' ? (g.phase === 'steal' ? 1 - g.control : g.control ?? 0) : myTeam })).then((r:any)=>{ if(r) setText('') }) }}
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
                {state.game==='huroof' && g?.summary && <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-right">
                  {g.summary.map((x:any,t:number)=><div key={t} className="rounded-2xl bg-white border-[3px] p-3 font-black" style={{borderColor:INK}}>
                    <p>{state.teams?.[t]?.name||`فريق ${t+1}`}</p>
                    <p>⚡ أسرع جرس: {x.fastest_ms!=null?`${(x.fastest_ms/1000).toFixed(2)} ث`:'ما ضغط'} · ضغطات {x.buzz||0}</p>
                    <p>🎯 الدقة: {x.accuracy}% · صح {x.correct||0} · غلط {x.wrong||0}</p>
                  </div>)}
                </div>}
                <button type="button" onClick={() => act('rematch')} className={`${btn} bg-white`} style={{ borderColor: INK }}>🔁 جولة انتقام</button>
              </section>
            )}

            {state.code && (
              <FriendInviteButtons game={GAMES[state.game]?.t || 'بسطة'}
                url={`/basta?game=${state.game}&code=${state.code}`} roomCode={state.code} />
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
            <p className="text-center text-sm font-bold text-slate-700">
              بنوك بسطة الحالية: حروف مع سعود {state.bank_counts?.huroof} سؤال · شنكرة {state.bank_counts?.shankara} · فيود {state.bank_counts?.feud} لوحة
            </p>
          </>
        )}
      </div>
    </main>
  )
}
