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

function PlayingCard({ c, onClick, legal, dim, small, win }: any) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      className={`relative shrink-0 rounded-[10px] bg-[#FFFDF6] border-[3px] font-black flex flex-col items-center justify-center transition
        ${small ? 'w-14 h-20 text-lg' : 'w-[72px] h-[102px] text-2xl'}
        ${win ? 'border-[#FFC93C] ring-4 ring-[#FFC93C]/70 -translate-y-2' : legal ? 'border-[#22C55E] ring-2 ring-[#22C55E]/60 hover:-translate-y-2 cursor-pointer' : 'border-[#17233B]'}
        ${dim ? 'opacity-45' : ''} ${red(c.suit) ? 'text-[#C81E3A]' : 'text-[#17233B]'}`}>
      <span className="leading-none">{c.rank}</span>
      <span className={small ? 'text-2xl leading-none' : 'text-4xl leading-none'}>{c.suit}</span>
      <span className="absolute bottom-1 left-1.5 text-xs rotate-180">{c.rank}{c.suit}</span>
    </button>
  )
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
  const [stats, setStats] = useState<any>({ played: 0, won: 0, projects: 0 })
  const ref = useRef<any>(null); ref.current = st
  const me = name.trim()

  useEffect(() => {
    try {
      const user = localStorage.getItem('mzad-user')
      const saved = user ? (JSON.parse(user)?.name || '') : (localStorage.getItem('hanka-guest') || '')
      if (saved) setName(saved)
      const q = new URLSearchParams(window.location.search)
      if (q.get('code')) setJoinCode((q.get('code') || '').toUpperCase())
      const s = localStorage.getItem('baloot-stats'); if (s) setStats(JSON.parse(s))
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

  const counted = useRef('')
  useEffect(() => {
    if (st?.phase === 'finished' && st?.code && counted.current !== st.code + st.round_no) {
      counted.current = st.code + st.round_no
      const myTeam = (st.my_seat ?? 0) % 2
      const next = { played: stats.played + 1, won: stats.won + (st.winner === myTeam ? 1 : 0),
                     projects: stats.projects + (st.stats?.projects || 0) }
      setStats(next)
      try { localStorage.setItem('baloot-stats', JSON.stringify(next)) } catch { /* */ }
    }
  }, [st?.phase]) // eslint-disable-line

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2600) }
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
    call('/baloot/create', { name: n, mode })
  }

  const g = st?.g
  const mySeat = st?.my_seat ?? 0
  const myTeam = mySeat % 2
  const rel = (offset: number) => (mySeat + offset) % 4
  const level = 1 + Math.floor(stats.played / 3)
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
          {st?.seats?.[seat] || 'مقعد فارغ'}{seat === st?.dealer ? ' · الموزع' : ''}{g?.buyer === seat ? ' · مشتري' : ''}
        </div>
        <div className="flex -space-x-2" dir="ltr">
          {Array.from({ length: Math.min(g?.hand_counts?.[seat] || 0, 8) }).map((_, i) =>
            <span key={i} className="w-3.5 h-5 rounded-[3px] bg-[#8B1E3F] border border-white/60 inline-block" />)}
        </div>
      </div>
    )
  }

  const trickCard = (seat: number) => {
    const plays = g?.trick?.length ? g.trick : (g?.last_trick?.plays || [])
    const p = plays.find((x: any) => x.seat === seat)
    if (!p) return <div className="w-14 h-20" />
    const win = !g?.trick?.length && g?.last_trick?.winner === seat
    return <PlayingCard c={p.card} small win={win} />
  }

  if (!st) return (
    <main dir="rtl" className="min-h-screen bg-[#101828] text-white p-4">
      <div className="max-w-md mx-auto space-y-4 py-6 text-center">
        <div className="flex justify-center"><GameArt kind="baloot" size={92} /></div>
        <h1 className="text-5xl font-black">بلوت</h1>
        <p className="font-bold text-white/80">العب الآن: صن وحكم ومشاريع ودبل نحو ١٥٢، كضيف فورًا أو مع أصدقائك.</p>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="اسمك (اختياري)"
          className="w-full text-center text-lg font-black rounded-full py-3 text-[#17233B]" maxLength={30} />
        <div className="grid grid-cols-2 gap-2.5">
          <button onClick={() => create('bots')} className="py-5 rounded-3xl bg-[#22C55E] text-white text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer">▶ لعبة ودية<br /><span className="text-sm font-bold">مع خويّك البوت</span></button>
          <button onClick={() => create('normal')} className="py-5 rounded-3xl bg-[#0EA5E9] text-white text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer">لعبة عادية<br /><span className="text-sm font-bold">صكة كاملة ضد بوتات</span></button>
          <button onClick={() => create('single')} className="py-5 rounded-3xl bg-[#FFC93C] text-[#17233B] text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer">① جولة واحدة<br /><span className="text-sm font-bold">سريعة للتجربة</span></button>
          <button onClick={() => create('room')} className="py-5 rounded-3xl bg-white text-[#17233B] text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer">＋ أنشئ<br /><span className="text-sm font-bold">طاولة أصدقاء برمز</span></button>
        </div>
        <div className="flex gap-2">
          <input value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase())} placeholder="رمز الطاولة"
            className="flex-1 min-w-0 text-center text-lg font-black rounded-full py-3 text-[#17233B]" maxLength={8} />
          <button onClick={() => { const n = me || `ضيف-${Math.floor(1000 + Math.random() * 9000)}`; setName(n); call('/baloot/join', { code: joinCode, name: n }) }}
            className="px-6 rounded-full bg-[#38BDF8] text-[#17233B] font-black border-[3px] border-black cursor-pointer">ادخل</button>
        </div>
        {toast && <p className="bg-[#C81E3A] rounded-2xl py-2 font-black">{toast}</p>}
        <div className="bg-white/10 rounded-3xl p-4 text-right font-bold text-sm space-y-1">
          <p>👤 مستواك {level} · لعبت {stats.played} · فزت {stats.won} · مشاريع {stats.projects} · هدايا {gifts}</p>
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
            <p className="font-bold text-white/70">مهلة الدور ٤٥ ثانية، وعند الغياب يكمل البوت بهدوء.</p>
          </div>
        )}
        {panel === 'profile' && (
          <div className="bg-[#1F2937] rounded-3xl p-4 text-center space-y-2">
            <div className="text-3xl font-black">{me}</div>
            <div className="font-black text-[#FFC93C]">المستوى {level}</div>
            <p className="font-bold">لعبت {stats.played} صكة · فزت {stats.won} · مشاريع {stats.projects}</p>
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
                  <button key={e} onClick={() => { call(`/baloot/${st.code}/chat`, { name: me, text: e }); setPanel('') }}
                    className="text-3xl bg-white/10 rounded-2xl w-16 h-16 cursor-pointer">{e}</button>
                ))}
              </div>
            )}
          </div>
        )}

        {st.phase === 'lobby' && (
          <div className="border-4 border-[#8B6F47] rounded-[28px] p-4 space-y-3 text-center" style={TABLE_BG}>
            <p className="font-black text-lg">الرجاء اختيار شركائك — اضغط مقعدًا للتبديل معه</p>
            <div className="grid grid-cols-2 gap-2">
              {st.seats.map((s: any, i: number) => (
                <button key={i} onClick={() => call(`/baloot/${st.code}/seat`, { name: me, seat: i })}
                  className={`rounded-2xl py-3 font-black border-[3px] cursor-pointer ${i % 2 === myTeam ? 'bg-[#0E7C7B] border-white/50' : 'bg-[#1F2937] border-white/20'}`}>
                  {s || 'مقعد فارغ'}{i === mySeat ? ' (أنت)' : i === (mySeat + 2) % 4 ? ' (خويّك)' : ''}
                </button>
              ))}
            </div>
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
            <div className="border-4 border-[#A67C52] rounded-[30px] px-2 py-3 relative overflow-hidden shadow-[inset_0_0_40px_rgba(0,0,0,.45)]" style={TABLE_BG}>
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
                return <PlayingCard key={c.suit + c.rank} c={c} legal={legal}
                  dim={g.phase === 'play' && g.turn === mySeat && !legal}
                  onClick={legal ? () => call(`/baloot/${st.code}/play`, { name: me, suit: c.suit, rank: c.rank }) : undefined} />
              })}
            </div>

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
                {!!g.tricks?.length && <p className="font-bold text-sm">نشرة الأكلات: {g.tricks.map((t: any, i: number) =>
                  `${i + 1}: ${st.seats[t.winner]} (${t.points})`).join(' · ')}</p>}
              </div>
            )}

            {g.result && (g.phase === 'round_end' || st.phase === 'finished') && (
              <div className="bg-white text-[#17233B] rounded-3xl p-4 text-center space-y-2">
                <p className="text-2xl font-black">{st.phase === 'finished'
                  ? (st.winner === myTeam ? '🏆 فزتم بالصكة!' : 'خسرتم الصكة، الثأر قريب')
                  : 'انتهت الجولة'}</p>
                <p className="font-black">{g.result.why}</p>
                <p className="font-bold">أبناط نحن {g.result.abnat[myTeam]} · لهم {g.result.abnat[1 - myTeam]}
                  {' '}· مشاريع {g.result.proj[myTeam]}-{g.result.proj[1 - myTeam]}
                  {' '}· بلوت {g.result.baloot[myTeam]}-{g.result.baloot[1 - myTeam]}</p>
                <p className="text-xl font-black">نقاط الجولة: نحن {g.result.points[myTeam]} · لهم {g.result.points[1 - myTeam]}</p>
                <p className="font-black">المجموع نحو {st.target}: {st.scores[myTeam]} - {st.scores[1 - myTeam]}</p>
                {st.phase !== 'finished'
                  ? <button onClick={() => call(`/baloot/${st.code}/next`, { name: me })}
                      className="w-full py-3.5 rounded-full bg-[#22C55E] text-white font-black text-lg cursor-pointer">الجولة التالية</button>
                  : <button onClick={() => { setSt(null); try { localStorage.removeItem('baloot-room') } catch { /* */ } }}
                      className="w-full py-3.5 rounded-full bg-[#FFC93C] font-black text-lg cursor-pointer">صكة جديدة</button>}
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
