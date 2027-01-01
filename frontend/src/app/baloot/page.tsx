'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import GameArt from '@/components/GameArt'

const API = (process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '')
const SUIT_AR: any = { '♠': 'سبيت', '♥': 'هاص', '♦': 'ديمن', '♣': 'شيريا' }
const red = (s: string) => s === '♥' || s === '♦'
// نقشة أصلية: وردي/عنابي بورق شجر مرسوم بالتدرجات، روح مشابهة لا نسخ
const TABLE_BG = {
  backgroundColor: '#7A2E43',
  backgroundImage: [
    'radial-gradient(ellipse 46px 18px at 18% 24%, rgba(255,205,215,.20) 0 55%, transparent 56%)',
    'radial-gradient(ellipse 40px 15px at 78% 66%, rgba(255,205,215,.16) 0 55%, transparent 56%)',
    'radial-gradient(ellipse 34px 13px at 62% 18%, rgba(255,180,195,.14) 0 55%, transparent 56%)',
    'radial-gradient(ellipse 38px 14px at 30% 82%, rgba(255,180,195,.15) 0 55%, transparent 56%)',
    'repeating-linear-gradient(45deg, rgba(255,255,255,.035) 0 2px, transparent 2px 26px)',
    'linear-gradient(160deg,#8E3A52,#6E2438 55%,#5C1D30)',
  ].join(','),
}

const PIPS: any = { '7': [0,1,2,3,4,5,6], '8': [0,1,2,3,4,5,6,7], '9': [0,1,2,3,4,5,6,7,8], '10': [0,1,2,3,4,5,6,7,8,9], A: [4] }
function PlayingCard({ c, onClick, legal, dim, small, win, deal }: any) {
  const isFace = ['J', 'Q', 'K'].includes(c.rank)
  const faceBg = c.rank === 'K' ? 'linear-gradient(160deg,#F5C542,#B45309)' : c.rank === 'Q' ? 'linear-gradient(160deg,#F9A8D4,#9D174D)' : 'linear-gradient(160deg,#93C5FD,#1E40AF)'
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      style={deal ? { animation: `baloot-deal .45s ${deal * 70}ms both` } : undefined}
      className={`relative shrink-0 rounded-[11px] border-[3px] font-black transition-all duration-200
        shadow-[0_6px_14px_rgba(0,0,0,.45),inset_0_0_0_2px_#fff,inset_0_-14px_18px_rgba(0,0,0,.08)]
        ${small ? 'w-14 h-20' : 'w-[74px] h-[104px]'}
        ${win ? 'border-[#FFC93C] ring-4 ring-[#FFC93C]/80 -translate-y-2 scale-105' : legal ? 'border-[#22C55E] ring-2 ring-[#22C55E]/70 hover:-translate-y-3 cursor-pointer' : 'border-[#17233B]'}
        ${dim ? 'opacity-40 saturate-50' : ''} ${red(c.suit) ? 'text-[#C81E3A]' : 'text-[#17233B]'}`}
      >
      <span className="absolute inset-0 rounded-[8px]" style={{ background: 'linear-gradient(165deg,#FFFFFF,#FFF7E0 60%,#F3E9CF)' }} />
      <span className={`absolute top-0.5 right-1.5 flex flex-col items-center leading-none ${small ? 'text-sm' : 'text-lg'}`}>
        <span>{c.rank}</span><span className={small ? 'text-xs' : 'text-sm'}>{c.suit}</span>
      </span>
      {isFace ? (
        <span className="absolute inset-x-2.5 top-4 bottom-4 rounded-lg border-2 border-black/30 flex flex-col items-center justify-center text-white shadow-inner" style={{ background: faceBg }}>
          <span className={small ? 'text-2xl' : 'text-4xl'}>{c.rank === 'K' ? '♛' : c.rank === 'Q' ? '♕' : '♞'}</span>
          <span className={small ? 'text-sm' : 'text-xl'}>{c.suit}</span><span className="text-[9px] font-black tracking-widest">{c.rank === 'K' ? 'شايب' : c.rank === 'Q' ? 'بنت' : 'ولد'}</span>
        </span>
      ) : (
        <span className="absolute inset-x-3 top-4 bottom-3 grid grid-cols-3 grid-rows-4 place-items-center">
          {Array.from({ length: 12 }).map((_, i) => (
            <span key={i} className={`${small ? 'text-[13px]' : 'text-lg'} leading-none ${(PIPS[c.rank] || []).includes(i % 10) && i < 10 ? '' : 'invisible'} ${c.rank === 'A' ? 'text-4xl row-span-4 col-span-3' : ''}`}>
              {c.rank === 'A' && i > 0 ? '' : c.suit}
            </span>
          ))}
        </span>
      )}
      <span className="absolute bottom-0.5 left-1.5 text-xs rotate-180 leading-none">{c.rank}{c.suit}</span>
    </button>
  )
}
const THEMES: any = {
  مجلس: { bg: TABLE_BG, back: '#8B1E3F', accent: '#FFC93C' },
  زمرد: { bg: { backgroundColor: '#064E3B', backgroundImage: 'radial-gradient(circle at 50% 35%,rgba(110,231,183,.35),transparent 55%),repeating-linear-gradient(45deg,rgba(255,255,255,.04) 0 2px,transparent 2px 24px),linear-gradient(160deg,#047857,#064E3B 60%,#022C22)' }, back: '#065F46', accent: '#6EE7B7' },
  ليلي: { bg: { backgroundColor: '#172554', backgroundImage: 'radial-gradient(circle at 50% 30%,rgba(147,197,253,.35),transparent 55%),repeating-radial-gradient(circle at 50% 50%,rgba(255,255,255,.05) 0 2px,transparent 2px 28px),linear-gradient(160deg,#1E3A8A,#172554 60%,#020617)' }, back: '#1D4ED8', accent: '#93C5FD' },
  ذهبي: { bg: { backgroundColor: '#451A03', backgroundImage: 'radial-gradient(circle at 50% 32%,rgba(252,211,77,.4),transparent 55%),repeating-linear-gradient(-45deg,rgba(255,255,255,.05) 0 2px,transparent 2px 22px),linear-gradient(160deg,#92400E,#451A03 62%,#1C0A00)' }, back: '#B45309', accent: '#FCD34D' },
}
function CardBack({ small, color = '#8B1E3F' }: any) {
  return <span className={`relative inline-block overflow-hidden rounded-[5px] border border-white/80 shadow ${small ? 'w-3.5 h-5' : 'w-8 h-11'}`}
    style={{ background: `repeating-linear-gradient(45deg,${color} 0 4px,rgba(0,0,0,.28) 4px 8px),${color}`, boxShadow: 'inset 0 0 0 2px rgba(255,255,255,.4),0 2px 5px rgba(0,0,0,.4)' }}>
    <span className="absolute inset-[3px] rounded-[3px] border border-white/50 flex items-center justify-center text-[8px] text-white/90">◆</span>
  </span>
}

export default function Baloot() {
  const [name, setName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [st, setSt] = useState<any>(null)
  const [err, setErr] = useState('')
  const [toast, setToast] = useState('')
  const [panel, setPanel] = useState('') // qaid|chat|menu|profile|share|friends|notif|info|settings|leave
  const [chatTab, setChatTab] = useState('quick')
  const [hint, setHint] = useState('')
  const [gifts, setGifts] = useState(0)
  const [stats, setStats] = useState<any>({ played: 0, won: 0, projects: 0, streak: 0, rating: 1000, daily: '' })
  const [level, setLevel] = useState('normal')
  const [speed, setSpeed] = useState('normal')
  const [sound, setSound] = useState(true)
  const [vibrate, setVibrate] = useState(true)
  const [confirmCard, setConfirmCard] = useState(true)
  const [selected, setSelected] = useState('')
  const [tutorial, setTutorial] = useState(false)
  const [lobby, setLobby] = useState<any>({ tables: [], leaderboard: [] })
  const [theme, setTheme] = useState('مجلس')
  const [target, setTarget] = useState(152)
  const [isPublic, setIsPublic] = useState(false)
  const [tableName, setTableName] = useState('')
  const [chatText, setChatText] = useState('')
  const [giftSeat, setGiftSeat] = useState(2)
  const [serverProfile, setServerProfile] = useState<any>(null)
  const [splash, setSplash] = useState(true)
  const [onboard, setOnboard] = useState(0)
  const ref = useRef<any>(null); ref.current = st
  const me = name.trim()

  useEffect(() => { const t = setTimeout(() => setSplash(false), 1400); return () => clearTimeout(t) }, [])
  useEffect(() => {
    try {
      const user = localStorage.getItem('mzad-user')
      const saved = user ? (JSON.parse(user)?.name || '') : (localStorage.getItem('hanka-guest') || '')
      if (saved) setName(saved)
      const q = new URLSearchParams(window.location.search)
      if (q.get('code')) setJoinCode((q.get('code') || '').toUpperCase())
      const s = localStorage.getItem('baloot-stats'); if (s) setStats(JSON.parse(s))
      const prefs = localStorage.getItem('baloot-prefs')
      if (prefs) { const pr = JSON.parse(prefs); setTheme(pr.theme || 'مجلس'); setSound(pr.sound !== false); setVibrate(pr.vibrate !== false); setConfirmCard(!!pr.confirmCard) }
      fetch(`${API}/baloot/lobby/tables`).then(r => r.json()).then(j => { if (j?.data) setLobby(j.data) }).catch(() => {})
      if (saved) fetch(`${API}/baloot/profile/${encodeURIComponent(saved)}`).then(r => r.json()).then(j => { if (j?.data?.profile) setServerProfile(j.data.profile) }).catch(() => {})
      setGifts(Number(localStorage.getItem('baloot-gifts') || 0))
      const room = localStorage.getItem('baloot-room')
      if (room && saved) {
        fetch(`${API}/baloot/${room}/state?name=${encodeURIComponent(saved)}`)
          .then(r => r.json()).then(j => { if (j?.data?.my_seat !== null && j?.data?.my_seat !== undefined) setSt(j.data) }).catch(() => {})
      }
    } catch { /* */ }
  }, [])

  useEffect(() => {
    if (!st?.code) return
    const t = setInterval(() => {
      const s = ref.current; if (!s?.code) return
      fetch(`${API}/baloot/${s.code}/state?name=${encodeURIComponent(me)}`)
        .then(r => r.json()).then(j => { if (j?.data) setSt(j.data) }).catch(() => {})
    }, 1000)
    return () => clearInterval(t)
  }, [st?.code, me])

  useEffect(() => { try { localStorage.setItem('baloot-prefs', JSON.stringify({ theme, sound, vibrate, confirmCard })) } catch { /* */ } }, [theme, sound, vibrate, confirmCard])
  const counted = useRef('')
  useEffect(() => {
    if (st?.phase === 'finished' && st?.code && counted.current !== st.code + st.round_no) {
      counted.current = st.code + st.round_no
      const myTeam = (st.my_seat ?? 0) % 2
      const wonGame = st.winner === myTeam
      const today = new Date().toISOString().slice(0, 10)
      const next = { played: stats.played + 1, won: stats.won + (wonGame ? 1 : 0),
                     projects: stats.projects + (st.stats?.projects || 0),
                     streak: wonGame ? (stats.streak || 0) + 1 : 0,
                     rating: Math.max(100, (stats.rating || 1000) + (wonGame ? 18 : -12)),
                     daily: st.mode === 'daily' ? today : (stats.daily || '') }
      setStats(next)
      try { localStorage.setItem('baloot-stats', JSON.stringify(next)) } catch { /* */ }
    }
  }, [st?.phase]) // eslint-disable-line

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2600) }
  const feedback = (freq = 660) => {
    try { if (vibrate) navigator.vibrate?.(25) } catch { /* */ }
    try {
      if (!sound) return
      const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext
      if (!Ctx) return
      const ctx = new Ctx(); const o = ctx.createOscillator(); const gn = ctx.createGain()
      o.frequency.value = freq; gn.gain.value = 0.05; o.connect(gn); gn.connect(ctx.destination)
      o.start(); o.stop(ctx.currentTime + 0.09)
    } catch { /* */ }
  }
  const playCard = (c: any) => {
    const id = c.suit + c.rank
    if (confirmCard && selected !== id) { setSelected(id); feedback(440); return }
    setSelected(''); feedback(720)
    call(`/baloot/${st.code}/play`, { name: me, suit: c.suit, rank: c.rank })
  }
  const call = async (path: string, body: any) => {
    setErr('')
    try {
      const r = await fetch(`${API}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const j = await r.json()
      if (!r.ok) { showToast(j?.detail || 'صار خطأ، جرّب مرة ثانية'); return null }
      if (j?.data) { setSt(j.data); try { localStorage.setItem('baloot-room', j.data.code) } catch { /* */ } }
      return j?.data
    } catch { showToast('الخادم يصحى، انتظر لحظات وجرّب'); return null }
  }

  const create = (mode: string) => {
    const n = me || `ضيف-${Math.floor(1000 + Math.random() * 9000)}`
    setName(n); try { localStorage.setItem('hanka-guest', n) } catch { /* */ }
    call('/baloot/create', { name: n, mode, level, speed, public: isPublic || mode === 'tournament', table_name: tableName, target })
  }

  const g = st?.g
  const mySeat = st?.my_seat ?? 0
  const myTeam = mySeat % 2
  const rel = (offset: number) => (mySeat + offset) % 4
  const playerLevel = 1 + Math.floor(stats.played / 3)
  const badges = ['أول صكة', 'ثلاث صكك', 'فوز أول', 'خمسة انتصارات', 'صاحب مشاريع']
    .filter((_, i) => [stats.played >= 1, stats.played >= 3, stats.won >= 1, stats.won >= 5, stats.projects >= 5][i])

  const seatBox = (seat: number) => {
    const isTurn = g?.turn === seat && st?.phase === 'playing' && g?.phase !== 'round_end'
    const now = Date.now() / 1000
    const lastBid = [...(g?.bid_events || [])].reverse().find((e: any) => e.seat === seat && now - e.at < 7)
    const lastChat = [...(st?.chat || [])].reverse().find((c: any) => c.seat === seat && now - c.at < 6)
    const bubble = lastChat?.text || lastBid?.text
    const pct = Math.max(0, Math.min(100, ((g?.seconds_left ?? 45) / 45) * 100))
    return (
      <div className="flex flex-col items-center gap-1 min-w-[78px] relative z-10">
        {bubble && <div className="bg-white text-[#17233B] text-sm font-black rounded-full px-3 py-1 shadow-lg whitespace-nowrap">{bubble}</div>}
        <div className="relative w-14 h-14">
          {isTurn && <div className="absolute -inset-1 rounded-full" style={{ background: `conic-gradient(#FFC93C ${pct}%, rgba(255,255,255,.15) ${pct}%)` }} />}
          <div className={`absolute inset-[3px] rounded-full border-[3px] flex items-center justify-center text-xl font-black
            ${isTurn ? 'border-[#FFC93C] bg-[#3B1230] text-white' : 'border-white/40 bg-[#1F2937] text-white'}`}>
            {(st?.seats?.[seat] || '؟').slice(0, 1)}
          </div>
          {isTurn && <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-[#FFC93C] text-[#17233B] text-[11px] font-black rounded-full px-1.5">{g.seconds_left}ث</span>}
        </div>
        <div className="bg-black/65 text-white text-xs font-black rounded-full px-2 py-0.5 max-w-[118px] truncate">
          {st?.seats?.[seat] || 'مقعد فارغ'}{seat === st?.dealer ? ' · الموزع' : ''}{g?.buyer === seat ? ' · مشتري' : ''}{st?.ready?.[seat] ? ' · جاهز✓' : ''}
        </div>
        <div className="flex -space-x-2" dir="ltr">
          {Array.from({ length: Math.min(g?.hand_counts?.[seat] || 0, 8) }).map((_, i) =>
            <CardBack key={i} small color={THEMES[theme]?.back} />)}
        </div>
      </div>
    )
  }

  const trickCard = (seat: number) => {
    const plays = g?.trick?.length ? g.trick : (g?.last_trick?.plays || [])
    const p = plays.find((x: any) => x.seat === seat)
    if (!p) return <div className="w-14 h-20" />
    const win = !g?.trick?.length && g?.last_trick?.winner === seat
    const tilt = ((seat - mySeat + 4) % 4) * 4 - 6
    return <div style={{ transform: `rotate(${tilt}deg)` }}><PlayingCard c={p.card} small win={win} /></div>
  }

  if (splash && !st) return (
    <main dir="rtl" className="min-h-screen bg-[#140B18] text-white flex flex-col items-center justify-center gap-4 p-6 text-center"
      style={{ backgroundImage: 'radial-gradient(circle at 50% 32%,rgba(255,201,60,.28),transparent 52%),linear-gradient(165deg,#2A1230,#140B18 65%)' }}>
      <GameArt kind="baloot" size={118} />
      <h1 className="text-6xl font-black">بلوت</h1>
      <p className="font-black text-[#FFC93C]">جلسة حنكة · مجلسك جاهز</p>
      <div className="w-44 h-2 rounded-full bg-white/15 overflow-hidden"><div className="h-full w-2/3 bg-[#FFC93C] rounded-full animate-pulse" /></div>
      <button onClick={() => setSplash(false)} className="font-black underline cursor-pointer">ادخل الآن</button>
    </main>
  )
  if (!st) return (
    <main dir="rtl" className="min-h-screen bg-[#101828] text-white p-4">
      <div className="max-w-md mx-auto space-y-4 py-6 text-center">
        <div className="flex justify-center"><GameArt kind="baloot" size={92} /></div>
        <h1 className="text-5xl font-black">بلوت</h1>
        <p className="font-bold text-white/80">العب الآن: صن وحكم ومشاريع ودبل نحو ١٥٢، كضيف فورًا أو مع أصدقائك.</p>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="اسمك (اختياري)"
          className="w-full text-center text-lg font-black rounded-full py-3 text-[#17233B]" maxLength={30} />
        <div className="flex gap-2 font-black">
          {[['easy', 'بوت سهل'], ['normal', 'بوت عادي'], ['hard', 'بوت محنك']].map(([v, l]) => (
            <button key={v} onClick={() => setLevel(v)} className={`flex-1 py-2 rounded-full border-2 cursor-pointer ${level === v ? 'bg-[#FFC93C] text-[#17233B] border-black' : 'bg-white/10 border-white/20'}`}>{l}</button>
          ))}
        </div>
        <div className="flex gap-2 font-black">
          {[['slow', 'هادئ'], ['normal', 'سرعة عادية'], ['fast', 'سريع']].map(([v, l]) => (
            <button key={v} onClick={() => setSpeed(v)} className={`flex-1 py-2 rounded-full border-2 cursor-pointer ${speed === v ? 'bg-[#38BDF8] text-[#17233B] border-black' : 'bg-white/10 border-white/20'}`}>{l}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button onClick={() => create('bots')} className="py-5 rounded-3xl bg-[#22C55E] text-white text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer">▶ لعبة ودية<br /><span className="text-sm font-bold">مع خويّك البوت</span></button>
          <button onClick={() => create('normal')} className="py-5 rounded-3xl bg-[#0EA5E9] text-white text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer">لعبة عادية<br /><span className="text-sm font-bold">صكة كاملة ضد بوتات</span></button>
          <button onClick={() => create('single')} className="py-5 rounded-3xl bg-[#FFC93C] text-[#17233B] text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer">① جولة واحدة<br /><span className="text-sm font-bold">سريعة للتجربة</span></button>
          <button onClick={() => create('room')} className="py-5 rounded-3xl bg-white text-[#17233B] text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer">＋ أنشئ<br /><span className="text-sm font-bold">طاولة أصدقاء برمز</span></button>
          <button onClick={() => create('daily')} className="py-5 rounded-3xl bg-[#7C3AED] text-white text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer col-span-2">🌟 تحدي اليوم<br /><span className="text-sm font-bold">نفس التوزيعة للكل اليوم{stats.daily === new Date().toISOString().slice(0, 10) ? ' · خلصته اليوم ✓' : ''}</span></button>
        </div>
        {/* هدف وطاولة عامة ومسابقة */}
        <div className="flex gap-2 font-black">
          {[76, 152, 228].map(t => (
            <button key={t} onClick={() => setTarget(t)} className={`flex-1 py-2 rounded-full border-2 cursor-pointer ${target === t ? 'bg-white text-[#17233B] border-black' : 'bg-white/10 border-white/20'}`}>نحو {t}</button>
          ))}
          <button onClick={() => setIsPublic(!isPublic)} className={`flex-1 py-2 rounded-full border-2 cursor-pointer ${isPublic ? 'bg-[#22C55E] border-black' : 'bg-white/10 border-white/20'}`}>{isPublic ? 'طاولة عامة ✓' : 'طاولة خاصة'}</button>
        </div>
        <input value={tableName} onChange={e => setTableName(e.target.value)} placeholder="اسم الطاولة (اختياري)"
          className="w-full text-center font-black rounded-full py-2.5 text-[#17233B]" maxLength={40} />
        <button onClick={() => create('tournament')} className="w-full py-4 rounded-3xl bg-gradient-to-l from-[#B45309] to-[#FFC93C] text-[#17233B] text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer">🏆 مسابقة رمزية<br /><span className="text-sm font-bold">طاولة عامة وتصنيف وشارات، بلا رسوم ولا متجر</span></button>
        <div className="bg-white/10 rounded-3xl p-4 text-right space-y-2">
          <div className="flex justify-between items-center"><p className="font-black text-lg">لوبي الطاولات العامة</p>
            <button className="text-sm font-black underline cursor-pointer" onClick={() => fetch(`${API}/baloot/lobby/tables`).then(r => r.json()).then(j => j?.data && setLobby(j.data)).catch(() => {})}>تحديث</button></div>
          {(lobby.tables || []).length ? lobby.tables.map((t: any) => (
            <div key={t.code} className="flex items-center gap-2 bg-black/30 rounded-2xl p-2.5">
              <div className="flex-1 min-w-0"><p className="font-black truncate">{t.table_name}</p>
                <p className="text-xs font-bold text-white/70">{t.phase === 'lobby' ? 'بانتظار لاعبين' : 'جارية، تقدر تشاهد'} · نحو {t.target} · {t.seats.filter(Boolean).length}/٤ · مشاهدون {t.spectators}</p></div>
              <button className="px-4 py-2 rounded-full bg-[#22C55E] font-black cursor-pointer" onClick={() => { const n = me || `ضيف-${Math.floor(1000 + Math.random() * 9000)}`; setName(n); call('/baloot/join', { code: t.code, name: n }) }}>{t.phase === 'lobby' ? 'اجلس' : 'شاهد'}</button>
            </div>
          )) : <p className="font-bold text-white/70">لا طاولات عامة الآن، أنشئ أول طاولة وفعّل «طاولة عامة».</p>}
          {!!(lobby.leaderboard || []).length && <>
            <p className="font-black pt-1">🏅 تصنيف المحنكين</p>
            {lobby.leaderboard.slice(0, 5).map((r: any, i: number) => (
              <p key={r.name} className="font-bold text-sm">{i + 1}. {r.name} · مستوى {r.level} · تصنيف {r.rating} · فاز {r.won}/{r.played}</p>
            ))}
          </>}
          <p className="font-bold text-sm text-white/80">مهام اليوم: العب تحدي اليوم، أعلن مشروعًا، واهدِ خويك هدية رمزية.</p>
          <div className="flex gap-2">{Object.keys(THEMES).map(t => (
            <button key={t} onClick={() => setTheme(t)} className={`flex-1 py-2 rounded-full font-black border-2 cursor-pointer ${theme === t ? 'bg-white text-[#17233B] border-black' : 'bg-white/10 border-white/20'}`}>{t}</button>
          ))}</div>
        </div>
        <button onClick={() => setTutorial(!tutorial)} className="w-full py-3 rounded-full bg-white/10 font-black cursor-pointer">🎓 تعليم تفاعلي سريع</button>
        {onboard > 0 && (
          <div className="bg-[#2A1230] border-2 border-[#FFC93C]/50 rounded-3xl p-4 space-y-3 font-bold">
            <p className="font-black text-lg">{['١ · اختر نمطك', '٢ · اشترِ بذكاء', '٣ · العب مع خويك'][onboard - 1]}</p>
            <p>{['ودية للتجربة، عادية لصكة كاملة، أو طاولة عامة من اللوبي.', 'صن بلا حكم، حكم بنوع المكشوفة، وأعلن مشاريعك قبل أول ورقة.', 'اللمسة الأولى ترفع الورقة القانونية والثانية تلعبها، والقيد يوثق كل جولة.'][onboard - 1]}</p>
            <button className="w-full py-3 rounded-full bg-[#FFC93C] text-[#17233B] font-black cursor-pointer"
              onClick={() => setOnboard(onboard >= 3 ? 0 : onboard + 1)}>{onboard >= 3 ? 'فهمت، يلا نلعب' : 'التالي'}</button>
          </div>
        )}
        <button onClick={() => setOnboard(1)} className="w-full py-2.5 rounded-full bg-white/5 font-black cursor-pointer">جولة تعريفية من ٣ خطوات</button>
        {tutorial && (
          <div className="bg-white/10 rounded-3xl p-4 text-right font-bold space-y-2">
            <p>١) الشراء: ٥ ورقات ومكشوفة. صن بلا حكم، حكم بنوع المكشوفة، أشكل لخويك، بس تمرير.</p>
            <p>٢) بعد الشراء خصمك قد يدبّل، وأنت ترد ثري ثم فور ثم قهوة.</p>
            <p>٣) العب من نفس النوع، وإذا ما عندك دق بالحكم. الخضراء قانونية.</p>
            <p>٤) أعلن مشاريعك قبل أول ورقة بزر الإعلان، وتُكشف بعد أول أكلة. البلوت شايب وبنت الحكم.</p>
            <p>٥) الحساب نحو ١٥٢، وقيد يعرض النشرة، وسوا إذا باقي الأكلات مضمونة لك.</p>
            <button onClick={() => create('single')} className="w-full py-3 rounded-full bg-[#22C55E] font-black cursor-pointer">جرّب جولة تعليمية الآن</button>
          </div>
        )}
        <div className="flex gap-2">
          <input value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase())} placeholder="رمز الطاولة"
            className="flex-1 min-w-0 text-center text-lg font-black rounded-full py-3 text-[#17233B]" maxLength={8} />
          <button onClick={() => { const n = me || `ضيف-${Math.floor(1000 + Math.random() * 9000)}`; setName(n); call('/baloot/join', { code: joinCode, name: n }) }}
            className="px-6 rounded-full bg-[#38BDF8] text-[#17233B] font-black border-[3px] border-black cursor-pointer">ادخل</button>
        </div>
        {toast && <p className="bg-[#C81E3A] rounded-2xl py-2 font-black">{toast}</p>}
        <div className="bg-white/10 rounded-3xl p-4 text-right font-bold text-sm space-y-1">
          <p>👤 مستواك {serverProfile?.level || playerLevel} · تصنيفك {serverProfile?.rating || stats.rating || 1000} · سلسلة فوز {serverProfile?.streak ?? stats.streak ?? 0} · لعبت {serverProfile?.played ?? stats.played} · فزت {serverProfile?.won ?? stats.won} · مشاريع {serverProfile?.projects ?? stats.projects} · كبوت {serverProfile?.kaboot || 0} · سوا {serverProfile?.sawa || 0} · هدايا {serverProfile?.gifts || 0}</p>
          <p>{badges.length ? 'شاراتك: ' + badges.join(' · ') : 'العب أول صكة وخذ أول شارة'}</p>
        </div>
        <Link href="/" className="inline-block font-black underline">رجوع للجلسة</Link>
      </div>
    </main>
  )

  const inviteUrl = typeof window !== 'undefined' ? `${window.location.origin}/baloot?code=${st.code}` : st.code
  const projCount = (n: string) => (g?.my_projects || []).filter((p: any) => p.name === n).length
  const kindLabel = !g ? '' : (g.phase === 'bid1' || g.phase === 'bid2') ? 'الشراء' :
    g.sun ? 'صن' : g.trump ? `حكم ${SUIT_AR[g.trump]} ${g.trump}` : ''
  return (
    <main dir="rtl" className="min-h-screen bg-[#101828] text-white p-3 pb-6 relative">
      <style>{`@keyframes baloot-deal{from{opacity:0;transform:translateY(26px) rotate(-4deg) scale(.85)}to{opacity:1;transform:none}}`}</style>
      <div className="max-w-xl mx-auto space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="bg-black/50 rounded-2xl px-3 py-2 flex gap-4 text-center">
            <div><div className="text-xs font-black text-white/70">نحن</div><div className="text-2xl font-black">{st.scores[myTeam]}</div>
              <div className="text-xs font-bold text-white/60">أبناط {g?.abnat?.[myTeam] ?? 0}</div></div>
            <div><div className="text-xs font-black text-white/70">لهم</div><div className="text-2xl font-black">{st.scores[1 - myTeam]}</div>
              <div className="text-xs font-bold text-white/60">أبناط {g?.abnat?.[1 - myTeam] ?? 0}</div></div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-black">بلوت</div>
            <div className="text-xs font-bold text-white/70">رمز {st.code} · نحو {st.target}</div>
          </div>
          <div className="flex gap-1.5">
            <button onClick={() => setPanel(panel === 'friends' ? '' : 'friends')} className="w-11 h-11 rounded-full bg-white/15 text-xl cursor-pointer" aria-label="الأصدقاء">👥</button>
            <button onClick={() => setPanel(panel === 'chat' ? '' : 'chat')} className="w-11 h-11 rounded-full bg-white/15 text-xl cursor-pointer" aria-label="رسائل">💬</button>
            <button onClick={() => setPanel(panel === 'menu' ? '' : 'menu')} className="w-11 h-11 rounded-full bg-white/15 text-xl cursor-pointer" aria-label="قائمة">☰</button>
          </div>
        </div>

        {st.phase !== 'lobby' && <div className="space-y-1" aria-label="تقدم الصكة">
          {[myTeam, 1 - myTeam].map((t, i) => (
            <div key={t} className="flex items-center gap-2 text-xs font-black"><span className="w-8">{i === 0 ? 'نحن' : 'لهم'}</span>
              <div className="flex-1 h-2.5 rounded-full bg-white/15 overflow-hidden"><div className={`h-full rounded-full transition-all duration-700 ${i === 0 ? 'bg-[#22C55E]' : 'bg-[#F43F5E]'}`} style={{ width: `${Math.min(100, (st.scores[t] / st.target) * 100)}%` }} /></div>
              <span>{st.scores[t]}/{st.target}</span></div>
          ))}
          {!!st.spectators?.length && <p className="text-center text-xs font-bold text-white/60">👀 مشاهدون: {st.spectators.join('، ')}</p>}
        </div>}
        {st.paused && <p className="bg-[#FFC93C] text-[#17233B] rounded-2xl py-2 font-black text-center">اللعبة موقوفة مؤقتًا</p>}
        {hint && <p className="bg-[#0E7C7B] rounded-2xl py-2.5 px-3 font-black">💡 {hint}</p>}

        {panel === 'menu' && (
          <div className="bg-[#1F2937] rounded-3xl p-4 space-y-1 font-black">
            <Link href="/" className="block py-2">🏠 الرئيسية</Link>
            <button className="block w-full text-right py-2 cursor-pointer" onClick={() => setPanel('notif')}>🔔 الإشعارات</button>
            <button className="block w-full text-right py-2 cursor-pointer" onClick={() => setPanel('info')}>ℹ️ معلومات اللعبة</button>
            <button className="block w-full text-right py-2 cursor-pointer" onClick={() => setPanel('settings')}>⚙️ إعدادات اللعبة</button>
            <button className="block w-full text-right py-2 cursor-pointer" onClick={() => call(`/baloot/${st.code}/pause`, { name: me })}>{st.paused ? '▶ أكمل اللعبة' : '⏸ أوقف اللعبة'}</button>
            <button className="block w-full text-right py-2 text-red-300 cursor-pointer" onClick={() => setPanel('leave')}>🚪 غادر</button>
          </div>
        )}
        {panel === 'leave' && (
          <div className="bg-[#1F2937] rounded-3xl p-4 text-center space-y-3">
            <p className="font-black text-lg">تغادر الطاولة؟ الصكة محفوظة وتقدر ترجع بنفس الاسم والرمز {st.code}</p>
            <div className="flex gap-2">
              <button onClick={() => { setSt(null); setPanel(''); try { localStorage.removeItem('baloot-room') } catch { /* */ } }}
                className="flex-1 py-3 rounded-full bg-[#C81E3A] font-black cursor-pointer">نعم، غادر</button>
              <button onClick={() => setPanel('')} className="flex-1 py-3 rounded-full bg-white text-[#17233B] font-black cursor-pointer">أبقى</button>
            </div>
          </div>
        )}
        {panel === 'notif' && (
          <div className="bg-[#1F2937] rounded-3xl p-4 space-y-1.5 font-bold">
            <p className="font-black text-lg">الإشعارات</p>
            {(g?.bid_log || []).slice(-6).map((l: string, i: number) => <p key={i}>• {l}</p>)}
            {(st.chat || []).slice(-4).map((c: any, i: number) => <p key={'c' + i}>💬 {c.name}: {c.text}</p>)}
            {!g?.bid_log?.length && !st.chat?.length && <p>لا إشعارات بعد</p>}
          </div>
        )}
        {panel === 'info' && (
          <div className="bg-[#1F2937] rounded-3xl p-4 space-y-1.5 font-bold">
            <p className="font-black text-lg">معلومات اللعبة</p>
            <p>٤ لاعبين شركاء، ٣٢ ورقة. شراء مرحلتين: بس/صن/حكم/أشكل ثم حكم ثاني، وبعده دبل/ثري/فور/قهوة.</p>
            <p>المشاريع سرا وخمسين ومية وأربعمية وبلوت، وتُكشف بعد أول أكلة. الحساب ١٦ حكم و٢٦ صن نحو ١٥٢.</p>
            <p>قيد يعرض نشرة الصكة، وسوا ينهي الجولة إذا باقي الأكلات لك مضمونة.</p>
          </div>
        )}
        {panel === 'settings' && (
          <div className="bg-[#1F2937] rounded-3xl p-4 space-y-2 font-black">
            <p className="text-lg">إعدادات اللعبة</p>
            <button className="block w-full text-right py-2 cursor-pointer" onClick={async () => {
              const r = await fetch(`${API}/baloot/${st.code}/hint?name=${encodeURIComponent(me)}`).then(x => x.json()).catch(() => null)
              setHint(r?.data?.hint || ''); setPanel('')
            }}>💡 تلميح يشرح لي</button>
            <button className="block w-full text-right py-2 cursor-pointer" onClick={() => setPanel('profile')}>👤 بروفايلي ومستواي وشاراتي</button>
            {[['الصوت', sound, setSound], ['الاهتزاز', vibrate, setVibrate], ['تأكيد الورقة بضغطتين', confirmCard, setConfirmCard]].map(([l, v, fn]: any) => (
              <button key={l} onClick={() => fn(!v)} className="flex w-full justify-between py-2 cursor-pointer">
                <span>{l}</span><span className={v ? 'text-[#22C55E]' : 'text-white/50'}>{v ? 'مفعّل' : 'موقف'}</span>
              </button>
            ))}
            <div className="flex gap-2">{Object.keys(THEMES).map(t => (
              <button key={t} onClick={() => setTheme(t)} className={`flex-1 py-2 rounded-full border-2 cursor-pointer ${theme === t ? 'bg-[#FFC93C] text-[#17233B] border-black' : 'bg-white/10 border-white/20'}`}>طاولة {t}</button>
            ))}</div>
            <p className="font-bold text-white/70">مهلة الدور ٤٥ ثانية، وعند الغياب يكمل البوت بهدوء. مستوى البوت {st.level} وسرعته {st.speed}.</p>
          </div>
        )}
        {panel === 'profile' && (
          <div className="bg-[#1F2937] rounded-3xl p-4 text-center space-y-2">
            <div className="text-3xl font-black">{me}</div>
            <div className="font-black text-[#FFC93C]">المستوى {playerLevel}</div>
            <p className="font-bold">تصنيف {stats.rating || 1000} · سلسلة فوز {stats.streak || 0} · لعبت {stats.played} · فزت {stats.won} · مشاريع {stats.projects}</p>
            {!!st.history?.length && <p className="font-bold text-sm">سجل الصكة: {st.history.map((h: any) => `${h.scores[myTeam]}-${h.scores[1 - myTeam]}`).join(' ← ')}</p>}
            <p className="text-2xl">{badges.map(() => '⭐').join(' ') || 'لا شارات بعد'}</p>
            <p className="font-bold text-sm">{badges.join(' · ')}</p>
            <p className="font-black">الهدايا الرمزية: {gifts} 🎁</p>
            <div className="flex justify-center gap-2">
              {['🎁', '🌹', '☕', '🏆'].map(e => (
                <button key={e} onClick={() => {
                  call(`/baloot/${st.code}/chat`, { name: me, text: e })
                  const n = gifts + 1; setGifts(n); try { localStorage.setItem('baloot-gifts', String(n)) } catch { /* */ }
                  setPanel('')
                }} className="text-3xl bg-white/10 rounded-2xl px-3 py-2 cursor-pointer" aria-label="أرسل هدية">{e}</button>
              ))}
            </div>
          </div>
        )}
        {(panel === 'friends' || panel === 'share') && (
          <div className="bg-[#1F2937] rounded-3xl p-4 space-y-2">
            <p className="font-black text-lg text-center">الأصدقاء والدردشة — طاولة {st.code}</p>
            {st.seats.map((s: any, i: number) => (
              <div key={i} className="flex items-center justify-between bg-white/5 rounded-2xl px-3 py-2 font-black">
                <span>{s || 'مقعد فارغ'}{i === mySeat ? ' (أنت)' : i === (mySeat + 2) % 4 ? ' (خويّك)' : ''}</span>
                <button onClick={() => setPanel('chat')} className="text-sm bg-white/15 rounded-full px-3 py-1 cursor-pointer">دردشة</button>
              </div>
            ))}
            <div className="flex gap-2">
              <button onClick={() => { navigator.clipboard?.writeText(inviteUrl); showToast('نُسخ رابط الدعوة') }}
                className="flex-1 py-3 rounded-full bg-[#38BDF8] text-[#17233B] font-black cursor-pointer">مشاركة الرابط</button>
              <a href={`https://wa.me/?text=${encodeURIComponent('تعال نلعب بلوت في جلسة حنكة: ' + inviteUrl)}`} target="_blank" rel="noreferrer"
                className="flex-1 py-3 rounded-full bg-[#22C55E] text-white font-black text-center">دعوة واتساب</a>
            </div>
          </div>
        )}
        {panel === 'chat' && (
          <div className="bg-[#1F2937] rounded-3xl p-3 space-y-2">
            {!!st.chat?.length && <div className="max-h-28 overflow-y-auto space-y-1 bg-black/30 rounded-2xl p-2">
              {st.chat.slice(-8).map((c: any, i: number) => <p key={i} className="font-bold text-sm"><b>{c.name}:</b> {c.text}</p>)}
            </div>}
            <div className="flex gap-2">
              <input value={chatText} onChange={e => setChatText(e.target.value)} maxLength={80} placeholder="اكتب رسالة للطاولة"
                className="flex-1 min-w-0 rounded-full px-4 py-2.5 text-[#17233B] font-bold" />
              <button className="px-5 rounded-full bg-[#22C55E] font-black cursor-pointer" onClick={() => { if (chatText.trim()) { call(`/baloot/${st.code}/chat`, { name: me, text: chatText.trim() }); setChatText('') } }}>أرسل</button>
            </div>
            <div className="flex items-center gap-2 font-black text-sm"><span>هدية إلى:</span>
              {st.seats.map((n: any, i: number) => n && i !== mySeat && (
                <button key={i} onClick={() => setGiftSeat(i)} className={`px-3 py-1.5 rounded-full cursor-pointer ${giftSeat === i ? 'bg-[#FFC93C] text-[#17233B]' : 'bg-white/10'}`}>{n}</button>
              ))}
            </div>
            <div className="flex rounded-full bg-black/40 p-1 font-black">
              <button onClick={() => setChatTab('quick')} className={`flex-1 py-2 rounded-full cursor-pointer ${chatTab === 'quick' ? 'bg-[#7C3AED] text-white' : 'text-white/70'}`}>الرسائل الفورية</button>
              <button onClick={() => setChatTab('emotes')} className={`flex-1 py-2 rounded-full cursor-pointer ${chatTab === 'emotes' ? 'bg-[#7C3AED] text-white' : 'text-white/70'}`}>إيموتس</button>
            </div>
            {chatTab === 'quick' ? (
              <div className="grid grid-cols-3 gap-2">
                {(st.quick || []).map((q: string) => (
                  <button key={q} onClick={() => { call(`/baloot/${st.code}/chat`, { name: me, text: q }); setPanel('') }}
                    className="bg-white text-[#17233B] rounded-xl py-2.5 font-black text-sm cursor-pointer">{q}</button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap justify-center gap-2">
                {(st.emotes || []).map((e: string) => (
                  <button key={e} onClick={() => { call(`/baloot/${st.code}/chat`, { name: me, text: e, to_seat: giftSeat }); setPanel('') }}
                    className="text-3xl bg-white/10 rounded-2xl w-16 h-16 cursor-pointer">{e}</button>
                ))}
              </div>
            )}
          </div>
        )}

        {st.phase === 'lobby' && (
          <div className="border-4 border-[#8B6F47] rounded-[28px] p-4 space-y-3 text-center" style={THEMES[theme]?.bg || TABLE_BG}>
            <p className="font-black text-lg">الرجاء اختيار شركائك — اضغط مقعدًا للتبديل معه</p>
            <div className="grid grid-cols-2 gap-2">
              {st.seats.map((s: any, i: number) => (
                <button key={i} onClick={() => call(`/baloot/${st.code}/seat`, { name: me, seat: i })}
                  className={`rounded-2xl py-3 font-black border-[3px] cursor-pointer ${i % 2 === myTeam ? 'bg-[#0E7C7B] border-white/50' : 'bg-[#1F2937] border-white/20'}`}>
                  {s || 'مقعد فارغ'}{i === mySeat ? ' (أنت)' : i === (mySeat + 2) % 4 ? ' (خويّك)' : ''}
                </button>
              ))}
            </div>
            <button onClick={() => call(`/baloot/${st.code}/ready`, { name: me })}
              className="w-full py-3 rounded-full bg-[#22C55E] font-black cursor-pointer">{st.ready?.[mySeat] ? 'جاهز ✓ اضغط للإلغاء' : 'أنا جاهز'}</button>
            {st.host === me && st.seats.map((n: any, i: number) => n && n !== me && !st.bots[i] && (
              <button key={i} onClick={() => call(`/baloot/${st.code}/kick`, { name: me, seat: i })}
                className="text-sm font-black text-red-200 underline cursor-pointer">إبعاد {n} من المقعد</button>
            ))}
            {st.host === me && <>
              <button onClick={() => call(`/baloot/${st.code}/fill`, { name: me })}
                className="w-full py-3 rounded-full bg-white text-[#17233B] font-black cursor-pointer">عبّ المقاعد الفارغة ببوتات</button>
              <button onClick={() => call(`/baloot/${st.code}/start`, { name: me })}
                className="w-full py-4 rounded-full bg-[#FFC93C] text-[#17233B] text-xl font-black border-[3px] border-black cursor-pointer">▶ بدء اللعبة</button>
            </>}
            {st.host !== me && <p className="font-bold">بانتظار المضيف يبدأ…</p>}
          </div>
        )}

        {st.phase !== 'lobby' && g && (
          <>
            <div className="border-4 border-[#A67C52] rounded-[30px] px-2 py-3 relative overflow-hidden shadow-[inset_0_0_60px_rgba(0,0,0,.55),0_18px_40px_rgba(0,0,0,.5)]" style={THEMES[theme]?.bg || TABLE_BG}>
              <div className="absolute inset-0 flex items-center justify-center opacity-10 text-8xl font-black select-none">◆</div>
              <div className="relative flex justify-center">{seatBox(rel(2))}</div>
              <div className="relative flex items-center justify-between">
                {seatBox(rel(1))}
                <div className="flex flex-col items-center gap-1">
                  {g.upcard
                    ? <div className="flex flex-col items-center"><PlayingCard c={g.upcard} small />
                        <span className="text-[11px] font-black bg-black/50 rounded-full px-2 mt-1">المكشوفة</span></div>
                    : <>
                        {trickCard(rel(2))}
                        <div className="flex gap-2">{trickCard(rel(1))}{trickCard(rel(3))}</div>
                        {trickCard(rel(0))}
                      </>}
                </div>
                {seatBox(rel(3))}
              </div>
              <div className="relative flex justify-center">{seatBox(rel(0))}</div>
              {!!Object.keys(g.projects || {}).length && (
                <p className="relative text-center text-sm font-black text-[#FFC93C] mt-1">
                  المشاريع: {Object.entries(g.projects).flatMap(([s, v]: any) => v.map((p: any) => `${st.seats[+s]} ${p.name}`)).join(' · ')}
                </p>
              )}
            </div>

            {/* عدّادات المشاريع */}
            <div className="flex gap-2">
              {[['سرا', projCount('سرا')], ['50', projCount('خمسين')], ['100', projCount('مية')],
                ['400', projCount('أربعمية')], ['بلوت', g.my_baloot ? 1 : 0]].map(([n, c]: any) => (
                <div key={n} className={`flex-1 text-center rounded-full py-1.5 font-black text-sm border-2 ${c ? 'bg-[#FFC93C] text-[#17233B] border-black' : 'bg-white/10 text-white/60 border-white/15'}`}>
                  {n} · {c}
                </div>
              ))}
            </div>

            <div className="flex justify-center -space-x-3 overflow-x-auto py-1" dir="ltr">
              {(g.my_hand || []).map((c: any) => {
                const legal = (g.legal || []).includes(c.suit + c.rank)
                return <PlayingCard key={c.suit + c.rank} c={c} legal={legal} win={selected === c.suit + c.rank || (g.trump && c.suit === g.trump && !legal)}
                  dim={g.phase === 'play' && g.turn === mySeat && !legal}
                  onClick={legal ? () => playCard(c) : undefined} deal={g.my_hand.indexOf(c) + 1} />
              })}
            </div>

            {g.can_declare && <button onClick={() => call(`/baloot/${st.code}/declare`, { name: me })}
              className="w-full py-3.5 rounded-full bg-[#7C3AED] font-black text-lg border-[3px] border-black cursor-pointer">أعلن مشاريعي قبل أول ورقة</button>}
            {g.can_kawesh && <button onClick={() => call(`/baloot/${st.code}/kawesh`, { name: me })}
              className="w-full py-3 rounded-full bg-white text-[#17233B] font-black border-[3px] border-black cursor-pointer">كوش: يدي سبعات وثمانيات وتسعات، توزيعة جديدة</button>}
            {!!g.bid_actions?.length && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  {g.bid_actions.map((a: string) => (
                    <button key={a} onClick={() => { if (a !== 'حكم ثاني') call(`/baloot/${st.code}/bid`, { name: me, action: a }) }}
                      className={`flex-1 py-3.5 rounded-full font-black text-lg border-[3px] border-black shadow-[0_4px_0_#000] cursor-pointer
                        ${a === 'بس' ? 'bg-[#4B5563] text-white' : 'bg-gradient-to-b from-[#FFE082] to-[#F5A623] text-[#17233B]'}`}>{a}</button>
                  ))}
                </div>
                {g.bid_actions.includes('حكم ثاني') && (
                  <div className="flex gap-2 items-center">
                    <span className="font-black">نوع الحكم الثاني:</span>
                    {['♠', '♥', '♦', '♣'].filter(s => s !== g.upcard?.suit).map(s => (
                      <button key={s} onClick={() => call(`/baloot/${st.code}/bid`, { name: me, action: 'حكم ثاني', suit: s })}
                        className={`flex-1 py-2.5 rounded-full bg-white font-black text-xl border-[3px] border-black cursor-pointer ${red(s) ? 'text-[#C81E3A]' : 'text-[#17233B]'}`}>{s} {SUIT_AR[s]}</button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {g.phase === 'play' && g.turn !== mySeat && <p className="text-center font-black text-white/70">دور {st.seats[g.turn]}…</p>}
            {g.phase === 'play' && g.turn === mySeat && <p className="text-center font-black text-[#22C55E]">دورك: الورقة الخضراء قانونية</p>}

            {/* الشريط السفلي: بروفايل، نوع اللعبة، قيد/سوا */}
            <div className="flex items-center gap-2 bg-black/40 rounded-3xl p-2">
              <button onClick={() => setPanel(panel === 'profile' ? '' : 'profile')} className="flex flex-col items-center cursor-pointer">
                <span className="w-11 h-11 rounded-full bg-[#3B1230] border-2 border-[#FFC93C] flex items-center justify-center font-black">{me.slice(0, 1) || '؟'}</span>
                <span className="text-[11px] font-black max-w-[64px] truncate">{me}</span>
              </button>
              <button onClick={() => setPanel(panel === 'chat' ? '' : 'chat')} className="text-2xl cursor-pointer" aria-label="رسائل">💬</button>
              <div className="flex-1 bg-black/60 rounded-full px-3 py-2.5 text-center">
                <span className="text-xs font-bold text-white/60">نوع اللعبة </span>
                <span className="font-black text-[#FFC93C]">{kindLabel}{g.mult > 1 ? ` · دبل ×${g.mult}${g.closed ? ' مقفول' : ''}` : ''}{g.qahwa ? ' · قهوة' : ''}</span>
              </div>
              <button onClick={() => {
                  if (g.phase === 'bid1' || g.phase === 'bid2' || g.phase === 'double') showToast('لا يمكنك التقييد الآن!')
                  else setPanel(panel === 'qaid' ? '' : 'qaid')
                }}
                className="px-6 py-3 rounded-full bg-gradient-to-b from-[#FFE082] to-[#F5A623] text-[#17233B] font-black text-lg border-[3px] border-black cursor-pointer">قيد</button>
              <button onClick={() => call(`/baloot/${st.code}/sawa`, { name: me })}
                className={`px-6 py-3 rounded-full font-black text-lg border-[3px] border-black cursor-pointer ${g.can_sawa ? 'bg-[#22C55E] text-white' : 'bg-[#4B5563] text-white/70'}`}>سوا</button>
            </div>
            {panel === 'qaid' && (
              <div className="bg-white text-[#17233B] rounded-3xl p-4 space-y-2">
                <p className="font-black text-lg">القيد — نوع القيد: قاطع نحو {st.target}</p>
                <table className="w-full font-black text-center">
                  <thead><tr><th>الجولة</th><th>النوع</th><th>نحن</th><th>لهم</th><th>المجموع</th></tr></thead>
                  <tbody>
                    {(st.history || []).map((h: any) => (
                      <tr key={h.round} className="border-t"><td>{h.round}</td><td>{h.kind}</td>
                        <td>{h.points[myTeam]}</td><td>{h.points[1 - myTeam]}</td>
                        <td>{h.scores[myTeam]} - {h.scores[1 - myTeam]}</td></tr>
                    ))}
                  </tbody>
                </table>
                {g.deck_hash && <p className="font-bold text-xs break-all">عدالة الخلط: بصمة التوزيعة قبل اللعب {g.deck_hash.slice(0, 16)}…{g.deck_proof ? ` وكُشفت البذرة بعد الجولة للتحقق (${String(g.deck_proof.seed).slice(0, 12)}…)` : ' وتُكشف البذرة بعد انتهاء الجولة'}</p>}
                {!!g.tricks?.length && <p className="font-bold text-sm">نشرة الأكلات: {g.tricks.map((t: any, i: number) =>
                  `${i + 1}: ${st.seats[t.winner]} (${t.points})`).join(' · ')}</p>}
              </div>
            )}

            {!!st.gifts?.length && <p className="text-center font-black text-[#FFC93C]">{st.gifts.slice(-1).map((x: any) => `${x.gift} هدية من ${x.name} إلى ${st.seats[x.to_seat]}`)}</p>}
            {g.result && (g.phase === 'round_end' || st.phase === 'finished') && (
              <div className="bg-white text-[#17233B] rounded-3xl p-4 text-center space-y-2">
                <p className="text-2xl font-black">{st.phase === 'finished'
                  ? (st.winner === myTeam ? '🏆 فزتم بالصكة!' : 'خسرتم الصكة، الثأر قريب')
                  : 'انتهت الجولة'}</p>
                <p className="font-black text-lg">{g.result.why.includes('كبوت') ? '🎉 ' : ''}{g.result.why}</p>
                <p className="font-bold">أبناط نحن {g.result.abnat[myTeam]} · لهم {g.result.abnat[1 - myTeam]}
                  {' '}· مشاريع {g.result.proj[myTeam]}-{g.result.proj[1 - myTeam]}
                  {' '}· بلوت {g.result.baloot[myTeam]}-{g.result.baloot[1 - myTeam]}</p>
                <p className="text-xl font-black">نقاط الجولة: نحن {g.result.points[myTeam]} · لهم {g.result.points[1 - myTeam]}</p>
                <p className="font-black">المجموع نحو {st.target}: {st.scores[myTeam]} - {st.scores[1 - myTeam]}</p>
                {st.phase !== 'finished'
                  ? <button onClick={() => call(`/baloot/${st.code}/next`, { name: me })}
                      className="w-full py-3.5 rounded-full bg-[#22C55E] text-white font-black text-lg cursor-pointer">الجولة التالية</button>
                  : <div className="space-y-2">
                      <button onClick={() => call(`/baloot/${st.code}/rematch`, { name: me })}
                        className="w-full py-3.5 rounded-full bg-[#22C55E] text-white font-black text-lg cursor-pointer">إعادة الصكة مع نفس الشلة ({(st.rematch || []).length} موافق)</button>
                      <button onClick={() => { setSt(null); try { localStorage.removeItem('baloot-room') } catch { /* */ } }}
                        className="w-full py-3.5 rounded-full bg-[#FFC93C] font-black text-lg cursor-pointer">صكة جديدة</button>
                    </div>}
              </div>
            )}
          </>
        )}
      </div>
      {toast && (
        <div className="fixed inset-x-4 top-1/3 z-50 bg-[#1F2937]/95 border border-white/20 rounded-3xl py-5 px-4 text-center font-black text-lg shadow-2xl">
          {toast}
        </div>
      )}
    </main>
  )
}
