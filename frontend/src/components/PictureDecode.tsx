'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { awardSessionOnce } from '@/lib/feedback'

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '')
const btn = 'px-5 py-3 rounded-full font-black border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 disabled:opacity-40'
const card = 'rounded-3xl border-[3px] border-[#06122E] shadow-[0_6px_0_#06122E] p-4'

async function fetchTimeout(path: string, body?: any, ms = 9000) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  try {
    const r = await fetch(`${API_BASE}${path}`, {
      signal: ctrl.signal,
      ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    })
    const j = await r.json().catch(() => null)
    if (!r.ok) throw new Error(j?.detail || j?.error?.message || 'صار خطأ، جرّب مرة ثانية')
    return j?.data
  } finally { clearTimeout(t) }
}

function Equation({ parts, big }: { parts: any[]; big?: boolean }) {
  const credits = parts.filter((p) => p && typeof p === 'object' && p.img)
  return (
    <div>
      <div dir="rtl" className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
        {parts.map((part, i) => {
          if (part && typeof part === 'object' && part.img) {
            return (
              <span key={i} className="rounded-2xl border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] overflow-hidden bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={part.img} alt="صورة من معادلة اللغز" loading="lazy" decoding="async" className={`${big ? 'w-56 h-44' : 'w-36 h-28 sm:w-44 sm:h-32'} object-cover`} />
              </span>
            )
          }
          const op = ['+', '×2', 'داخل', 'قبل', 'بعد'].includes(part)
          const letter = /^[ء-ي]{1,2}$/.test(part)
          return (
            <span key={i} className={`flex items-center justify-center rounded-2xl border-[3px] border-[#06122E] font-black shadow-[0_4px_0_#06122E] ${
              op ? 'bg-[#FFC800] text-[#0B1E4B] px-3 py-2 text-xl'
              : letter ? 'bg-[#38BDF8] text-[#0B1E4B] px-4 py-2 text-3xl'
              : `bg-white ${big ? 'text-7xl sm:text-8xl p-5' : 'text-5xl sm:text-6xl p-3'}`}`}>{part}</span>
          )
        })}
        <span className="text-4xl font-black text-[#0B1E4B]">= ؟</span>
      </div>
      {credits.length > 0 && (
        <p className="text-[11px] font-bold text-center mt-2 opacity-70">
          📷 صور حقيقية: {credits.map((c: any, i: number) => (
            <span key={i}>{i ? ' · ' : ''}<a href={c.source} target="_blank" rel="noreferrer" className="underline">مصدر الصورة</a> ({c.credit}، {c.license})</span>
          ))}
        </p>
      )}
    </div>
  )
}

function Slots({ slots, guess }: { slots: number[]; guess: string }) {
  const letters = guess.replace(/\s/g, '').split('')
  let at = 0
  return (
    <div dir="rtl" className="flex flex-wrap justify-center gap-3">
      {slots.map((len, w) => (
        <span key={w} className="flex gap-1">
          {Array.from({ length: len }).map((_, i) => {
            const ch = letters[at++] || ''
            return <span key={i} className={`w-8 h-10 sm:w-9 sm:h-11 flex items-center justify-center rounded-lg border-[3px] border-[#06122E] font-black text-xl ${ch ? 'bg-[#22C55E] text-white' : 'bg-white text-[#0B1E4B]'}`}>{ch || 'ـ'}</span>
          })}
        </span>
      ))}
    </div>
  )
}

export default function PictureDecode({ name }: { name: string }) {
  const [view, setView] = useState<'solo' | 'group'>('solo')
  const [bank, setBank] = useState<any>(null)
  const [loadErr, setLoadErr] = useState('')
  const [progress, setProgress] = useState<Record<string, number>>({})
  const [puzzle, setPuzzle] = useState<any>(null)
  const [guess, setGuess] = useState('')
  const [hints, setHints] = useState<string[]>([])
  const [msg, setMsg] = useState('')
  const [msgKind, setMsgKind] = useState<'ok' | 'wrong' | 'outage'>('ok')
  const [joinTeam, setJoinTeam] = useState(1)
  const [groupCats, setGroupCats] = useState<string[]>([])
  const [solved, setSolved] = useState<any>(null)
  const [seconds, setSeconds] = useState(30)
  const [room, setRoom] = useState<any>(null)
  const [joinCode, setJoinCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempts, setAttempts] = useState(0)
  const [streak, setStreak] = useState(0)
  const [displayCode, setDisplayCode] = useState('')
  const timerRef = useRef<any>(null)

  const loadBank = useCallback(async () => {
    setLoadErr('')
    try { setBank(await fetchTimeout('/picture/decode/bank')) }
    catch { setLoadErr('ما وصلنا للخادم بمهلة التحميل… مكانك محفوظ، اضغط إعادة المحاولة 🔄') }
  }, [])

  useEffect(() => {
    loadBank()
    try {
      setProgress(JSON.parse(localStorage.getItem('decode-progress') || '{}'))
      const q = new URLSearchParams(window.location.search)
      if (q.get('display')) { setDisplayCode(q.get('display')!.toUpperCase()); setView('group') }
      if (q.get('decode')) { setJoinCode(q.get('decode')!.toUpperCase()); setView('group') }
    } catch { /* */ }
  }, [loadBank])

  useEffect(() => {
    if (!puzzle || solved) return
    setSeconds(30)
    timerRef.current = setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(timerRef.current)
  }, [puzzle, solved])

  const roomCode = room?.code || displayCode
  useEffect(() => {
    if (!roomCode || view !== 'group') return
    const t = setInterval(async () => {
      try { setRoom(await fetchTimeout(`/picture/decode/${roomCode}/state?name=${encodeURIComponent(name.trim())}`, undefined, 6000)) }
      catch { /* نحتفظ بآخر حالة ونعيد */ }
    }, 1500)
    return () => clearInterval(t)
  }, [roomCode, view, name])

  const act = async (fn: () => Promise<any>) => {
    setBusy(true); setMsg('')
    try { return await fn() }
    catch (e: any) { setMsgKind('outage'); setMsg(e?.name === 'AbortError' || e?.message === 'Failed to fetch' ? '⚠️ عطل اتصال: انتهت مهلة التحميل، مكانك محفوظ وجرّب مرة ثانية 🔄' : `⚠️ عطل: ${e?.message || 'صار خطأ'}`); return null }
    finally { setBusy(false) }
  }

  const openPuzzle = (p: any) => { setPuzzle(p); setGuess(''); setHints([]); setSolved(null); setMsg(''); setAttempts(0) }
  const soloHint = () => act(async () => {
    const d = await fetchTimeout('/picture/decode/hint', { puzzle_id: puzzle.id, level: hints.length + 1 })
    if (d) setHints([...hints, d.hint])
  })
  const soloGuess = () => act(async () => {
    const d = await fetchTimeout('/picture/decode/guess', { puzzle_id: puzzle.id, text: guess.trim(), hints_used: hints.length, seconds_left: seconds })
    if (!d) return
    if (d.correct) {
      setSolved(d); setStreak((v) => v + 1)
      const stars = hints.length === 0 ? 3 : hints.length <= 2 ? 2 : 1
      const next = { ...progress, [puzzle.id]: Math.max(progress[puzzle.id] || 0, stars) }
      setProgress(next)
      try { localStorage.setItem('decode-progress', JSON.stringify(next)) } catch { /* */ }
    } else { setAttempts((v) => v + 1); setMsgKind('wrong'); setMsg(d.closeness === 'near' ? '🔥 قرّبت جدًا! بدّل كلمة أو حرف وجرّب ثاني' : '❌ بعيد شوي: اقرأ الصور من اليمين لليسار وادمج الأصوات، أو خذ تلميح 💡') }
  })

  const needName = () => {
    if (name.trim()) return false
    setMsg('سجّل دخولك من الرئيسية أول، واسم حسابك بيُستخدم هنا 👋')
    return true
  }
  const createRoom = () => { if (!needName()) act(async () => setRoom(await fetchTimeout('/picture/decode/create', { name: name.trim(), categories: groupCats, team_names: ['فريق ١', 'فريق ٢'] }))) }
  const joinRoom = () => { if (!needName() && joinCode.trim()) act(async () => setRoom(await fetchTimeout('/picture/decode/join', { code: joinCode.trim().toUpperCase(), name: name.trim(), team: joinTeam }))) }
  const roomCall = (path: string, body: any) => act(async () => {
    const d = await fetchTimeout(path, body)
    if (d) {
      setRoom(d)
      if (d.correct === false) { setMsgKind('wrong'); setMsg('❌ جواب خطأ: خصم 10 نقاط… كمّل المحاولة 🔥') }
      if (d.correct && d.points) { setMsgKind('ok'); setMsg(`✅ صح! +${d.points} نقطة`) }
      setGuess('')
    }
  })

  if (displayCode) {
    return (
      <section className={`${card} bg-[#FFF8E8] text-[#0B1E4B] text-center space-y-5 py-10`}>
        <p className="font-black text-2xl">📺 شاشة الحكم — فك الصورة · غرفة {displayCode}</p>
        {room?.puzzle ? <Equation parts={room.puzzle.parts} big /> : <p className="font-black text-xl">ننتظر بدء الجولة…</p>}
        {room?.answer && <p className="font-black text-4xl text-[#16A34A]">✅ {room.answer}</p>}
        <div className="flex flex-wrap justify-center gap-2">
          {(room?.players || []).map((p: string) => (
            <span key={p} className="rounded-full bg-[#0B1E4B] text-white font-black px-4 py-2 border-[3px] border-[#06122E]">
              {p}: {room.scores?.[p] ?? 0}{room.solved?.includes(p) ? ' ✅' : ''}
            </span>
          ))}
        </div>
        <p className="font-black">الجولة {room?.round || 1}/{room?.rounds_total || 8} · ⏱️ {room?.seconds_left ?? 30}</p>
      </section>
    )
  }

  return (
    <section className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => setView('solo')} className={`${btn} ${view === 'solo' ? 'bg-[#A855F7] text-white' : 'bg-white text-[#0B1E4B]'} text-lg`}>🗺️ فردي: خريطة مراحل</button>
        <button type="button" onClick={() => setView('group')} className={`${btn} ${view === 'group' ? 'bg-[#F97316] text-white' : 'bg-white text-[#0B1E4B]'} text-lg`}>⚔️ جماعي: كل ضد كل</button>
      </div>
      {msg && <p className={`rounded-2xl border-[3px] border-[#06122E] px-4 py-2 font-black ${msgKind === 'outage' ? 'bg-[#FF4D8D] text-white' : msgKind === 'wrong' ? 'bg-[#F97316] text-white' : 'bg-[#FFC800] text-[#0B1E4B]'}`}>{msg}</p>}
      {loadErr && (
        <div className={`${card} bg-[#FF4D8D] text-center space-y-3`}>
          <p className="font-black">{loadErr}</p>
          <button type="button" onClick={loadBank} className={`${btn} bg-white text-[#0B1E4B]`}>🔄 إعادة التحميل</button>
        </div>
      )}
      {!bank && !loadErr && <p className={`${card} bg-[#12275A] font-black text-center`}>نحمّل ألغاز فك الصورة… ⏳</p>}

      {view === 'solo' && bank && !puzzle && (
        <div className="space-y-4">
          <p className="font-black">فك المعادلة البصرية: صورة + حرف أو تكرار أو داخل أو ترتيب. عندك {bank.total} لغزًا أصليًا، والتلميحات متدرجة وتخصم من نقاطك.</p>
          {bank.categories.map((cat: string, ci: number) => {
            const stages = bank.puzzles.filter((p: any) => p.cat === cat)
            const done = stages.filter((p: any) => progress[p.id]).length
            return (
              <div key={cat} className={`${card} ${ci % 2 ? 'bg-[#0E7C7B]' : 'bg-[#7C3AED]'}`}>
                <p className="font-black text-lg mb-3">📍 {cat} · {done}/{stages.length} مرحلة</p>
                <div className="flex flex-wrap gap-2">
                  {stages.map((p: any, i: number) => {
                    const unlocked = i === 0 || !!progress[stages[i - 1].id]
                    return (
                      <button key={p.id} type="button" disabled={!unlocked} onClick={() => openPuzzle(p)}
                        className={`${btn} ${progress[p.id] ? 'bg-[#22C55E] text-white' : unlocked ? 'bg-[#FFC800] text-[#0B1E4B]' : 'bg-white/40 text-white'} !px-4`}>
                        {unlocked ? `${i + 1}${progress[p.id] ? ' ' + '⭐'.repeat(progress[p.id]) : ''}` : '🔒'}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {view === 'solo' && puzzle && (
        <div className={`${card} bg-[#FFF8E8] text-[#0B1E4B] space-y-4`}>
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-[#A855F7] text-white font-black px-3 py-1 border-[3px] border-[#06122E]">{puzzle.cat}</span>
            <span className="font-black">⏱️ {seconds} · 🏆 {Math.max(10, 100 - 15 * hints.length) + Math.min(50, seconds)} نقطة الآن{streak > 1 ? ` · 🔥 سلسلة ${streak}` : ''}{attempts ? ` · محاولات ${attempts}` : ''}</span>
          </div>
          <Equation parts={puzzle.parts} />
          <Slots slots={puzzle.slots} guess={guess} />
          {hints.map((h, i) => <p key={i} className="rounded-2xl bg-[#FFC800] font-black px-4 py-2">💡 تلميح {i + 1}: {h} (−15)</p>)}
          {solved ? (
            <div className="text-center space-y-3">
              <p className="font-black text-3xl text-[#16A34A]">✅ {solved.answer} · +{solved.points} نقطة</p>
              <p className="font-bold">{solved.explain}</p>
              <div className="flex flex-wrap justify-center gap-2">
                {(() => { const list = bank.puzzles.filter((x: any) => x.cat === puzzle.cat); const nxt = list[list.findIndex((x: any) => x.id === puzzle.id) + 1]; return nxt ? <button type="button" onClick={() => openPuzzle(nxt)} className={`${btn} bg-[#F97316] text-white`}>▶️ اللغز التالي</button> : null })()}
                <button type="button" onClick={() => setPuzzle(null)} className={`${btn} bg-[#22C55E] text-white`}>🗺️ رجوع للخريطة</button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex gap-2">
                <input data-game-kb="text" readOnly inputMode="none" type="text" value={guess} maxLength={80} placeholder="اكتب فك المعادلة…"
                  onChange={(e) => setGuess(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && guess.trim()) soloGuess() }}
                  className="flex-1 min-w-0 font-black" />
                <button type="button" disabled={busy || !guess.trim()} onClick={soloGuess} className={`${btn} bg-[#22C55E] text-white`}>فكّها!</button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy || hints.length >= 4} onClick={soloHint} className={`${btn} bg-[#FFC800] text-[#0B1E4B] !py-2`}>
                  💡 تلميح {hints.length + 1}/4: {['الفئة', 'اللغة وعدد الحروف', 'أول حرف', 'نصف الجواب'][hints.length] || 'خلصت'}
                </button>
                <button type="button" onClick={() => setPuzzle(null)} className={`${btn} bg-white text-[#0B1E4B] !py-2`}>🗺️ الخريطة</button>
              </div>
            </>
          )}
        </div>
      )}

      {view === 'group' && !room && (
        <div className={`${card} bg-[#7C2D12] space-y-3`}>
          <p className="font-black text-lg">فريقان وجرس ومقدّم: نفس المعادلة للجميع، اضغط الجرس أولًا ثم جاوب، 30 ثانية ونقاط سرعة. الخطأ −10.</p>
          {bank && (
            <div className="space-y-1">
              <p className="font-black">فئات الغرفة (فاضي = الكل، وفيها صور حقيقية 📷):</p>
              <div className="flex flex-wrap gap-1.5">
                {bank.categories.map((c: string) => (
                  <button key={c} type="button"
                    onClick={() => setGroupCats(groupCats.includes(c) ? groupCats.filter((x) => x !== c) : [...groupCats, c])}
                    className={`px-3 py-1.5 rounded-full border-[3px] border-[#06122E] font-black text-sm ${groupCats.includes(c) ? 'bg-[#FFC800] text-[#0B1E4B]' : 'bg-white text-[#0B1E4B]'}`}>{c}</button>
                ))}
              </div>
            </div>
          )}
          <button type="button" disabled={busy} onClick={createRoom} className={`${btn} bg-[#F97316] text-white text-lg w-full`}>⚔️ أنشئ غرفة فك الصورة</button>
          <div className="flex gap-2">
            <input type="text" value={joinCode} maxLength={5} placeholder="كود الغرفة (٥ رموز)"
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="flex-1 min-w-0 text-[#0B1E4B] font-black text-center tracking-widest" />
            <select value={joinTeam} onChange={(e) => setJoinTeam(Number(e.target.value))}
              className="rounded-full border-[3px] border-[#06122E] px-3 py-3 font-black bg-white text-[#0B1E4B]">
              <option value={0}>فريق ١</option><option value={1}>فريق ٢</option>
            </select>
            <button type="button" disabled={busy || !joinCode.trim()} onClick={joinRoom} className={`${btn} bg-[#FFC800] text-[#0B1E4B]`}>ادخل</button>
          </div>
        </div>
      )}

      {view === 'group' && room && (
        <div className="space-y-4">
          <div className={`${card} bg-[#7C2D12] space-y-3`}>
            <p className="font-black text-lg">غرفة <span className="text-[#FFC800] tracking-widest">{room.code}</span> · الجولة {room.round}/{room.rounds_total} · ⏱️ {room.seconds_left}</p>
            <div className="flex flex-wrap gap-2">
              {(room.team_names || ['فريق ١', 'فريق ٢']).map((t: string, i: number) => (
                <span key={i} className="rounded-full font-black px-4 py-1.5 border-[3px] border-[#06122E] text-white" style={{ background: i ? '#F97316' : '#0E7C7B' }}>
                  {t}: {room.team_scores?.[i] ?? 0} نقطة
                </span>
              ))}
              <span className="rounded-full bg-white text-[#0B1E4B] font-black px-3 py-1.5 border-[3px] border-[#06122E]">
                🔔 {room.buzz ? `الجرس عند ${room.buzz.name}` : 'الجرس مفتوح'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {room.players.map((p: string) => (
                <span key={p} className={`rounded-full font-black px-3 py-1 border-[3px] border-[#06122E] ${room.solved?.includes(p) ? 'bg-[#22C55E] text-white' : 'bg-white text-[#0B1E4B]'}`}>
                  {p}: {room.scores?.[p] ?? 0}{room.solved?.includes(p) ? ' ✅' : ''}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={`${btn} bg-white text-[#0B1E4B] !py-2`}
                onClick={() => { const l = `${window.location.origin}/picture?decode=${room.code}`; navigator.clipboard?.writeText(l).catch(() => {}); setMsg(`رابط الدعوة: ${l}`) }}>📩 دعوة لاعبين</button>
              <button type="button" className={`${btn} bg-[#38BDF8] text-[#0B1E4B] !py-2`}
                onClick={() => { const l = `${window.location.origin}/picture?display=${room.code}`; navigator.clipboard?.writeText(l).catch(() => {}); setMsg(`رابط شاشة الحكم الكبيرة: ${l}`) }}>📺 شاشة الحكم</button>
              {room.phase === 'waiting' && room.host === name.trim() && (
                <button type="button" disabled={busy} onClick={() => roomCall(`/picture/decode/${room.code}/start`, { name: name.trim() })} className={`${btn} bg-[#22C55E] text-white !py-2`}>▶️ ابدأ ({room.players.length} لاعب)</button>
              )}
              {room.phase === 'finished' && room.host === name.trim() && (
                <button type="button" disabled={busy} onClick={() => roomCall(`/picture/decode/${room.code}/start`, { name: name.trim() })} className={`${btn} bg-[#22C55E] text-white !py-2`}>🔁 العب مرة ثانية</button>
              )}
              <button type="button" onClick={() => setRoom(null)} className={`${btn} bg-[#0B1E4B] text-white !py-2`}>غرفة جديدة</button>
            </div>
            {room.phase === 'waiting' && <p className="font-bold">ننتظر اللاعبين يدخلون بالكود، والمضيف يبدأ متى ما جاهزين.</p>}
            {room.phase === 'finished' && <p className="font-black text-2xl text-center">🏆 فاز {room.winner}!</p>}
          </div>

          {room.puzzle && room.phase !== 'finished' && (
            <div className={`${card} bg-[#FFF8E8] text-[#0B1E4B] space-y-4`}>
              <Equation parts={room.puzzle.parts} />
              <Slots slots={room.puzzle.slots} guess={guess} />
              {(room.my_hints || []).map((h: string, i: number) => <p key={i} className="rounded-2xl bg-[#FFC800] font-black px-4 py-2">💡 {h}</p>)}
              {room.phase === 'reveal' ? (
                <p className="font-black text-3xl text-center text-[#16A34A]">✅ {room.answer}<span className="block text-base text-[#0B1E4B]">{room.explain} · الجولة الجاية بعد ثواني…</span></p>
              ) : room.solved?.includes(name.trim()) ? (
                <p className="font-black text-center text-xl">✅ حلّيتها! ننتظر الباقين أو انتهاء الوقت</p>
              ) : (
                <>
                  <div className="flex gap-2">
                    <input data-game-kb="text" readOnly inputMode="none" type="text" value={guess} maxLength={80} placeholder="فك المعادلة بسرعة…"
                      onChange={(e) => setGuess(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && guess.trim()) roomCall(`/picture/decode/${room.code}/guess`, { name: name.trim(), text: guess.trim() }) }}
                      className="flex-1 min-w-0 font-black" />
                    <button type="button" disabled={busy || !guess.trim()}
                      onClick={() => roomCall(`/picture/decode/${room.code}/guess`, { name: name.trim(), text: guess.trim() })}
                      className={`${btn} bg-[#F97316] text-white`}>فكّها!</button>
                  </div>
                  <button type="button" disabled={busy || !!room.buzz}
                    onClick={() => roomCall(`/picture/decode/${room.code}/buzz`, { name: name.trim() })}
                    className={`${btn} bg-[#FF4D8D] text-white !py-2`}>🔔 اضغط الجرس أولًا</button>
                  {room.host === name.trim() && (
                    <button type="button" disabled={busy}
                      onClick={() => roomCall(`/picture/decode/${room.code}/presenter`, { name: name.trim(), text: 'skip' })}
                      className={`${btn} bg-white text-[#0B1E4B] !py-2`}>🎤 المقدّم: تخطي/كشف</button>
                  )}
                  <button type="button" disabled={busy || (room.my_hints?.length || 0) >= 4}
                    onClick={() => roomCall(`/picture/decode/${room.code}/hint`, { name: name.trim() })}
                    className={`${btn} bg-[#FFC800] text-[#0B1E4B] !py-2`}>💡 تلميح متدرج (−15 من نقاط الجولة)</button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
