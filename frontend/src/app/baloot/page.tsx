'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import GameArt from '@/components/GameArt'

const API = (process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '')
const SUIT_AR: any = { '♠': 'سبيت', '♥': 'هاص', '♦': 'ديمن', '♣': 'شيريا' }
const red = (s: string) => s === '♥' || s === '♦'

function PlayingCard({ c, onClick, legal, dim, small, win }: any) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      className={`relative shrink-0 rounded-xl bg-[#FFFDF6] border-[3px] font-black flex flex-col items-center justify-center transition
        ${small ? 'w-14 h-20 text-lg' : 'w-[68px] h-[96px] text-2xl'}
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
  const [panel, setPanel] = useState('') // qaid | chat | menu | profile | share
  const [hint, setHint] = useState('')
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
    }, 1100)
    return () => clearInterval(t)
  }, [st?.code, me])

  // إحصائيات محلية عند انتهاء صكة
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

  const call = async (path: string, body: any) => {
    setErr('')
    try {
      const r = await fetch(`${API}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const j = await r.json()
      if (!r.ok) { setErr(j?.detail || 'صار خطأ، جرّب مرة ثانية'); return null }
      if (j?.data) { setSt(j.data); try { localStorage.setItem('baloot-room', j.data.code) } catch { /* */ } }
      return j?.data
    } catch { setErr('الخادم يصحى، انتظر لحظات وجرّب'); return null }
  }

  const create = (mode: string) => {
    const n = me || `ضيف-${Math.floor(1000 + Math.random() * 9000)}`
    setName(n); try { localStorage.setItem('hanka-guest', n) } catch { /* */ }
    call('/baloot/create', { name: n, mode })
  }

  const g = st?.g
  const mySeat = st?.my_seat ?? 0
  const myTeam = mySeat % 2
  // ترتيب المقاعد حولي: أنا تحت، خويي فوق
  const rel = (offset: number) => (mySeat + offset) % 4
  const seatBox = (seat: number) => {
    const isTurn = g?.turn === seat && st?.phase === 'playing'
    const lastChat = [...(st?.chat || [])].reverse().find((c: any) => c.seat === seat)
    return (
      <div className="flex flex-col items-center gap-1 min-w-[76px]">
        {lastChat && Date.now() / 1000 - lastChat.at < 6 &&
          <div className="bg-white text-[#17233B] text-xs font-black rounded-full px-2.5 py-1 shadow">{lastChat.text}</div>}
        <div className={`w-12 h-12 rounded-full border-[3px] flex items-center justify-center text-xl font-black
          ${isTurn ? 'border-[#FFC93C] ring-4 ring-[#FFC93C]/50 bg-[#FFC93C] text-[#17233B]' : 'border-white/40 bg-[#1F2937] text-white'}`}>
          {(st?.seats?.[seat] || '؟').slice(0, 1)}
        </div>
        <div className="bg-black/60 text-white text-xs font-black rounded-full px-2 py-0.5 max-w-[110px] truncate">
          {st?.seats?.[seat] || 'مقعد فارغ'}{seat === st?.dealer ? ' · موزّع' : ''}{g?.buyer === seat ? ' · مشتري' : ''}
        </div>
        <div className="flex -space-x-2" dir="ltr">
          {Array.from({ length: Math.min(g?.hand_counts?.[seat] || 0, 8) }).map((_, i) =>
            <span key={i} className="w-3.5 h-5 rounded-[3px] bg-[#8B1E3F] border border-white/50 inline-block" />)}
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

  const level = 1 + Math.floor(stats.played / 3)
  const badges = ['أول صكة', 'ثلاث صكك', 'فوز أول', 'خمسة انتصارات', 'صاحب مشاريع']
    .filter((_, i) => [stats.played >= 1, stats.played >= 3, stats.won >= 1, stats.won >= 5, stats.projects >= 5][i])

  if (!st) return (
    <main dir="rtl" className="min-h-screen bg-[#101828] text-white p-4">
      <div className="max-w-md mx-auto space-y-4 py-6 text-center">
        <div className="flex justify-center"><GameArt kind="baloot" size={92} /></div>
        <h1 className="text-5xl font-black">بلوت</h1>
        <p className="font-bold text-white/80">صن وحكم ومشاريع ودبل، نحو ١٥٢. العب كضيف فورًا مع خويّك البوت، أو افتح طاولة لأصدقائك.</p>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="اسمك (اختياري)"
          className="w-full text-center text-lg font-black rounded-full py-3 text-[#17233B]" maxLength={30} />
        <button onClick={() => create('bots')} className="w-full py-4 rounded-full bg-[#22C55E] text-white text-xl font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer">▶ لعبة ودية ضد البوتات</button>
        <button onClick={() => create('single')} className="w-full py-3.5 rounded-full bg-[#FFC93C] text-[#17233B] text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer">جولة واحدة سريعة</button>
        <button onClick={() => create('room')} className="w-full py-3.5 rounded-full bg-white text-[#17233B] text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer">＋ أنشئ طاولة أصدقاء</button>
        <div className="flex gap-2">
          <input value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase())} placeholder="رمز الطاولة"
            className="flex-1 min-w-0 text-center text-lg font-black rounded-full py-3 text-[#17233B]" maxLength={8} />
          <button onClick={() => { const n = me || `ضيف-${Math.floor(1000 + Math.random() * 9000)}`; setName(n); call('/baloot/join', { code: joinCode, name: n }) }}
            className="px-6 rounded-full bg-[#38BDF8] text-[#17233B] font-black border-[3px] border-black cursor-pointer">ادخل</button>
        </div>
        {err && <p className="bg-[#C81E3A] rounded-2xl py-2 font-black">{err}</p>}
        <div className="bg-white/10 rounded-3xl p-4 text-right font-bold text-sm space-y-1">
          <p>👤 مستواك {level} · لعبت {stats.played} · فزت {stats.won} · مشاريع {stats.projects}</p>
          <p>{badges.length ? 'شاراتك: ' + badges.join(' · ') : 'العب أول صكة وخذ أول شارة'}</p>
        </div>
        <Link href="/" className="inline-block font-black underline">رجوع للجلسة</Link>
      </div>
    </main>
  )

  const inviteUrl = typeof window !== 'undefined' ? `${window.location.origin}/baloot?code=${st.code}` : st.code
  return (
    <main dir="rtl" className="min-h-screen bg-[#101828] text-white p-3 pb-6">
      <div className="max-w-xl mx-auto space-y-3">
        {/* الشريط العلوي: نحن/لهم والقائمة */}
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
            {g && <div className="text-sm font-black text-[#FFC93C]">
              {g.phase === 'bid1' || g.phase === 'bid2' ? 'الشراء' : g.sun ? 'صن' : g.trump ? `حكم ${SUIT_AR[g.trump]} ${g.trump}` : ''}
              {g.mult > 1 ? ` · دبل ×${g.mult}${g.closed ? ' مقفول' : ''}` : ''}{g.qahwa ? ' · قهوة ☕' : ''}
              {st.phase === 'playing' && g.phase !== 'round_end' ? ` · ${g.seconds_left}ث` : ''}
            </div>}
          </div>
          <div className="flex gap-1.5">
            <button onClick={() => setPanel(panel === 'share' ? '' : 'share')} className="w-11 h-11 rounded-full bg-white/15 text-xl cursor-pointer" aria-label="دعوة">＋</button>
            <button onClick={() => setPanel(panel === 'chat' ? '' : 'chat')} className="w-11 h-11 rounded-full bg-white/15 text-xl cursor-pointer" aria-label="رسائل">💬</button>
            <button onClick={() => setPanel(panel === 'menu' ? '' : 'menu')} className="w-11 h-11 rounded-full bg-white/15 text-xl cursor-pointer" aria-label="قائمة">☰</button>
          </div>
        </div>

        {err && <p className="bg-[#C81E3A] rounded-2xl py-2 px-3 font-black text-center">{err}</p>}
        {st.paused && <p className="bg-[#FFC93C] text-[#17233B] rounded-2xl py-2 font-black text-center">اللعبة موقوفة مؤقتًا</p>}

        {panel === 'menu' && (
          <div className="bg-[#1F2937] rounded-3xl p-4 space-y-2 font-black">
            <button className="block w-full text-right py-2 cursor-pointer" onClick={() => call(`/baloot/${st.code}/pause`, { name: me })}>{st.paused ? '▶ أكمل اللعبة' : '⏸ أوقف اللعبة'}</button>
            <button className="block w-full text-right py-2 cursor-pointer" onClick={() => setPanel('profile')}>👤 بروفايلي ومستواي وشاراتي</button>
            <button className="block w-full text-right py-2 cursor-pointer" onClick={async () => {
              const r = await fetch(`${API}/baloot/${st.code}/hint?name=${encodeURIComponent(me)}`).then(x => x.json()).catch(() => null)
              setHint(r?.data?.hint || ''); setPanel('')
            }}>💡 تلميح يشرح لي</button>
            <Link href="/" className="block py-2">🏠 الرئيسية (الصكة محفوظة، ارجع بنفس الاسم)</Link>
          </div>
        )}
        {panel === 'profile' && (
          <div className="bg-[#1F2937] rounded-3xl p-4 text-center space-y-2">
            <div className="text-3xl font-black">{me}</div>
            <div className="font-black text-[#FFC93C]">المستوى {level}</div>
            <p className="font-bold">لعبت {stats.played} صكة · فزت {stats.won} · مشاريع {stats.projects}</p>
            <p className="text-2xl">{badges.map(() => '⭐').join(' ') || 'لا شارات بعد'}</p>
            <p className="font-bold text-sm">{badges.join(' · ')}</p>
          </div>
        )}
        {panel === 'share' && (
          <div className="bg-[#1F2937] rounded-3xl p-4 space-y-2 text-center">
            <p className="font-black">ادعُ أصدقاءك لطاولة {st.code}</p>
            <div className="flex gap-2">
              <button onClick={() => navigator.clipboard?.writeText(inviteUrl)} className="flex-1 py-3 rounded-full bg-[#38BDF8] text-[#17233B] font-black cursor-pointer">مشاركة الرابط</button>
              <a href={`https://wa.me/?text=${encodeURIComponent('تعال نلعب بلوت في جلسة حنكة: ' + inviteUrl)}`} target="_blank" rel="noreferrer"
                className="flex-1 py-3 rounded-full bg-[#22C55E] text-white font-black">دعوة واتساب</a>
            </div>
          </div>
        )}
        {panel === 'chat' && (
          <div className="bg-[#1F2937] rounded-3xl p-3 space-y-2">
            <div className="grid grid-cols-3 gap-2">
              {(st.quick || []).map((q: string) => (
                <button key={q} onClick={() => { call(`/baloot/${st.code}/chat`, { name: me, text: q }); setPanel('') }}
                  className="bg-white text-[#17233B] rounded-xl py-2.5 font-black text-sm cursor-pointer">{q}</button>
              ))}
            </div>
            <div className="flex justify-center gap-2 text-3xl">
              {(st.emotes || []).map((e: string) => (
                <button key={e} onClick={() => { call(`/baloot/${st.code}/chat`, { name: me, text: e }); setPanel('') }} className="cursor-pointer">{e}</button>
              ))}
            </div>
          </div>
        )}
        {hint && <p className="bg-[#0E7C7B] rounded-2xl py-2.5 px-3 font-black">💡 {hint}</p>}

        {/* اللوبي */}
        {st.phase === 'lobby' && (
          <div className="bg-[#2A1230] border-4 border-[#8B6F47] rounded-[28px] p-4 space-y-3 text-center">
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

        {/* الطاولة */}
        {st.phase !== 'lobby' && g && (
          <>
            <div className="bg-[#2A1230] border-4 border-[#8B6F47] rounded-[28px] px-2 py-3 relative overflow-hidden">
              <div className="absolute inset-0 flex items-center justify-center opacity-15 text-8xl font-black select-none">◆</div>
              <div className="relative flex justify-center">{seatBox(rel(2))}</div>
              <div className="relative flex items-center justify-between">
                {seatBox(rel(1))}
                <div className="flex flex-col items-center gap-1">
                  {trickCard(rel(2))}
                  <div className="flex gap-2">{trickCard(rel(1))}{trickCard(rel(3))}</div>
                  {trickCard(rel(0))}
                </div>
                {seatBox(rel(3))}
              </div>
              <div className="relative flex justify-center">{seatBox(rel(0))}</div>
              {g.upcard && (
                <div className="relative flex flex-col items-center mt-1">
                  <span className="text-xs font-black text-white/70">ورقة المشترى</span>
                  <PlayingCard c={g.upcard} small />
                </div>
              )}
              {!!g.bid_log?.length && <p className="relative text-center text-sm font-bold text-white/80 mt-2">{g.bid_log.slice(-3).join(' · ')}</p>}
              {!!Object.keys(g.projects || {}).length && (
                <p className="relative text-center text-sm font-black text-[#FFC93C] mt-1">
                  المشاريع: {Object.entries(g.projects).flatMap(([s, v]: any) => v.map((p: any) => `${st.seats[+s]} ${p.name}`)).join(' · ')}
                </p>
              )}
            </div>

            {/* يدّي */}
            <div className="flex justify-center -space-x-3 overflow-x-auto py-1" dir="ltr">
              {(g.my_hand || []).map((c: any) => {
                const legal = (g.legal || []).includes(c.suit + c.rank)
                return <PlayingCard key={c.suit + c.rank} c={c} legal={legal}
                  dim={g.phase === 'play' && g.turn === mySeat && !legal}
                  onClick={legal ? () => call(`/baloot/${st.code}/play`, { name: me, suit: c.suit, rank: c.rank }) : undefined} />
              })}
            </div>
            {!!g.my_projects?.length && <p className="text-center font-black text-[#FFC93C]">مشاريعك: {g.my_projects.map((p: any) => p.name).join(' · ')}{g.my_baloot ? ' · بلوت' : ''}</p>}

            {/* الشراء والدبل */}
            {!!g.bid_actions?.length && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  {g.bid_actions.map((a: string) => (
                    <button key={a} onClick={() => {
                      if (a === 'حكم ثاني') return
                      call(`/baloot/${st.code}/bid`, { name: me, action: a })
                    }} className={`flex-1 py-3.5 rounded-full font-black text-lg border-[3px] border-black cursor-pointer
                      ${a === 'بس' ? 'bg-[#4B5563] text-white' : 'bg-[#FFC93C] text-[#17233B]'}`}>{a}</button>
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

            {/* قيد وسوا */}
            <div className="flex gap-2">
              <button onClick={() => setPanel(panel === 'qaid' ? '' : 'qaid')}
                className="flex-1 py-3.5 rounded-full bg-[#FFC93C] text-[#17233B] font-black text-lg border-[3px] border-black cursor-pointer">قيد</button>
              <button onClick={() => call(`/baloot/${st.code}/sawa`, { name: me })}
                className={`flex-1 py-3.5 rounded-full font-black text-lg border-[3px] border-black cursor-pointer ${g.can_sawa ? 'bg-[#22C55E] text-white' : 'bg-[#4B5563] text-white/70'}`}>سوا</button>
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

            {/* نهاية الجولة/الصكة */}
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
    </main>
  )
}
