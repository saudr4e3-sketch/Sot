'use client'

import GameArt from '@/components/GameArt'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import SocialPresence from '@/components/SocialPresence'
import { awardSessionOnce } from '@/lib/feedback'

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '')
const btn = 'px-5 py-3 rounded-full font-black border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 disabled:opacity-40'
const card = 'rounded-3xl border-[3px] border-[#06122E] shadow-[0_6px_0_#06122E] p-4'
const MEM_WORDS = ['بيت','قطة','سيارة','شمس','جمل','مدرسة','قهوة','سمكة','نخلة','طائرة','كتاب','مفتاح','وردة','حصان','مسجد','دراجة']
const COLORS = ['#111827', '#EF4444', '#2563EB', '#22C55E', '#FFC800', '#FF4D8D', '#7C3AED', '#92400E']

export default function HessaFannia() {
  const [galleryVote,setGalleryVote]=useState('')
  const [name, setName] = useState('')
  const [friends, setFriends] = useState<string[]>([])
  const [joinCode, setJoinCode] = useState('')
  const [state, setState] = useState<any>(null)
  const [error, setError] = useState('')
  const [offline, setOffline] = useState(false)
  const [guess, setGuess] = useState('')
  const [color, setColor] = useState(COLORS[0])
  const [width, setWidth] = useState(4)
  const [erase, setErase] = useState(false)
  const [inviteMsg, setInviteMsg] = useState('')
  const [mem, setMem] = useState<any>(null)
  const memCanvasRef = useRef<HTMLCanvasElement>(null)
  const memDrawing = useRef(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef(false)
  const pointsRef = useRef<{ x: number; y: number }[]>([])
  const reportedRef = useRef('')
  const code = state?.code
  useEffect(() => { try { if (code) localStorage.setItem('fannia-room', code) } catch { /* */ } }, [code])
  const me = name.trim()
  const isDrawer = state && state.drawer === me

  useEffect(() => {
    try {
      const user = localStorage.getItem('mzad-user')
      const saved = user ? (JSON.parse(user)?.name || '') : (localStorage.getItem('hanka-guest') || '') // حساب أو ضيف مؤقت
      if (saved) setName(saved)
      const f = localStorage.getItem('mzad-friends')
      if (f) setFriends(JSON.parse(f))
      const c = new URLSearchParams(window.location.search).get('code')
      if (c) setJoinCode(c.toUpperCase())

      const savedRoom = localStorage.getItem('fannia-room')
      if (savedRoom && saved && !c) {
        fetch(`${API_BASE}/fannia/${savedRoom}/state?name=${encodeURIComponent(saved)}`)
          .then((r) => r.json().then((j) => { if (r.ok && j?.data && !j.data.finished) setState(j.data); else localStorage.removeItem('fannia-room') }))
          .catch(() => { /* الخادم يصحى، الكود محفوظ للمحاولة الجاية */ })
      }
    } catch { /* */ }
  }, [])

  const call = async (path: string, body?: any) => {
    setError('')
    try {
      const r = await fetch(`${API_BASE}${path}`, body ? {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      } : undefined)
      const j = await r.json().catch(() => null)
      if (!r.ok) throw new Error(j?.detail || j?.error?.message || 'صار خطأ، جرّب مرة ثانية')
      if (j?.data) setState(j.data)
      return j?.data
    } catch (e: any) {
      setError(e?.message === 'Failed to fetch' ? 'الخادم يصحى… انتظر شوي وجرّب مرة ثانية ⏳' : (e?.message || 'صار خطأ'))
      return null
    }
  }

  useEffect(() => {
    if (!code) return
    const t = setInterval(async () => {
      if (drawingRef.current) return
      try {
        const r = await fetch(`${API_BASE}/fannia/${code}/state?name=${encodeURIComponent(me)}`)
        const j = await r.json().catch(() => null)
        if (r.ok && j?.data) { setState(j.data); setOffline(false) }
        else if (r.status >= 500) setOffline(true)
      } catch { setOffline(true) /* نحتفظ بآخر حالة ونعيد المحاولة تلقائيًا */ }
    }, 1200)
    return () => clearInterval(t)
  }, [code, me])

  // رسم الخطوط الواصلة على اللوحة
  useEffect(() => {
    const cv = canvasRef.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, cv.width, cv.height)
    for (const s of state?.strokes || []) {
      ctx.strokeStyle = s.erase ? '#FFFFFF' : s.color
      ctx.lineWidth = (s.width || 4) * (cv.width / 400)
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      ctx.beginPath()
      ;(s.points || []).forEach((p: any, i: number) => {
        const x = (p.x / 100) * cv.width, y = (p.y / 100) * cv.height
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
      })
      ctx.stroke()
    }
  }, [state?.strokes, state?.phase])

  useEffect(() => {
    if (!state?.finished || !state?.code || reportedRef.current === state.code) return
    reportedRef.current = state.code
    awardSessionOnce('fannia:' + state.code, Math.max(1, Math.min(50, state.scores?.[me] || 0 || 1)))
    try {
      const token = localStorage.getItem('mzad-token')
      if (me && token && state.players?.includes(me)) {
        fetch(`${API_BASE}/auth/stats`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: me, token, game: 'fannia', won: state.winner === me, points: state.scores?.[me] || 0 }),
        }).catch(() => { })
      }
    } catch { /* */ }
  }, [state?.finished, state?.code, me])

  const needName = () => {
    if (!me) { setError('سجّل دخولك من الرئيسية أول، واسم حسابك بيُستخدم هنا تلقائيًا 👋'); return true }
    return false
  }
  const create = (vsBot: boolean) => { if (!needName()) call('/fannia/create', { name: me, vs_bot: vsBot }) }
  const join = () => { if (!needName() && joinCode.trim()) call('/fannia/join', { code: joinCode.trim().toUpperCase(), name: me }) }
  const inviteFriend = async (friend: string) => {
    if (!code) return
    const link = `${window.location.origin}/fannia?code=${code}`
    try {
      const token = localStorage.getItem('mzad-token') || ''
      if (token) {
        await fetch(`${API_BASE}/friends/invite-room`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: me, token, friend, game: 'حصة الفنية', room_code: code, url: `/fannia?code=${code}` }),
        })
      } else {
        await fetch(`${API_BASE}/chat`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sender: me, recipient: friend, text: `🎨 تعال حصة الفنية! ادخل غرفتي: ${link} (الكود ${code})` }),
        })
      }
      setInviteMsg(`وصلت دعوة حصة الفنية لـ ${friend} 📩`)
    } catch { setInviteMsg(`رابط الغرفة: ${link}`) }
  }

  const pos = (e: any) => {
    const rect = canvasRef.current!.getBoundingClientRect()
    const t = e.touches?.[0] || e
    return { x: ((t.clientX - rect.left) / rect.width) * 100, y: ((t.clientY - rect.top) / rect.height) * 100 }
  }
  const startDraw = (e: any) => {
    if (!isDrawer || state?.phase !== 'draw') return
    e.preventDefault()
    drawingRef.current = true
    pointsRef.current = [pos(e)]
  }
  const moveDraw = (e: any) => {
    if (!drawingRef.current) return
    e.preventDefault()
    pointsRef.current.push(pos(e))
    // معاينة محلية فورية
    const cv = canvasRef.current, ctx = cv?.getContext('2d')
    if (cv && ctx) {
      const pts = pointsRef.current
      const a = pts[pts.length - 2], b = pts[pts.length - 1]
      if (a && b) {
        ctx.strokeStyle = erase ? '#FFFFFF' : color
        ctx.lineWidth = width * (cv.width / 400); ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo((a.x / 100) * cv.width, (a.y / 100) * cv.height)
        ctx.lineTo((b.x / 100) * cv.width, (b.y / 100) * cv.height); ctx.stroke()
      }
    }
  }
  const endDraw = async () => {
    if (!drawingRef.current) return
    drawingRef.current = false
    const pts = pointsRef.current
    pointsRef.current = []
    if (pts.length && code) await call(`/fannia/${code}/stroke`, { name: me, points: pts, color, width, erase })
  }

  const startMem = () => {
    const words = [...MEM_WORDS].sort(() => Math.random() - 0.5).slice(0, 8)
    setMem({ words, idx: 0, shots: [] as string[], phase: 'draw', secs: 12, answers: {} as Record<number, string>, score: null as number | null })
  }
  useEffect(() => {
    if (!mem || mem.phase !== 'draw') return
    const cv = memCanvasRef.current, ctx = cv?.getContext('2d')
    if (cv && ctx) { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, cv.width, cv.height) }
    setMem((m: any) => m ? { ...m, secs: 12 } : m)
    const t = setInterval(() => setMem((m: any) => {
      if (!m || m.phase !== 'draw') return m
      if (m.secs <= 1) {
        const shot = memCanvasRef.current?.toDataURL() || ''
        const shots = [...m.shots, shot]
        return m.idx >= 7 ? { ...m, shots, phase: 'guess', order: [...Array(8).keys()].sort(() => Math.random() - 0.5) }
          : { ...m, shots, idx: m.idx + 1, secs: 12 }
      }
      return { ...m, secs: m.secs - 1 }
    }), 1000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mem?.idx, mem?.phase])
  const memDraw = (e: any) => {
    const cv = memCanvasRef.current, ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const rect = cv.getBoundingClientRect(); const t = e.touches?.[0] || e
    const x = ((t.clientX - rect.left) / rect.width) * cv.width, y = ((t.clientY - rect.top) / rect.height) * cv.height
    if (e.type.includes('down') || e.type === 'touchstart') { memDrawing.current = true; ctx.beginPath(); ctx.moveTo(x, y) }
    else if (memDrawing.current) { ctx.strokeStyle = '#111827'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineTo(x, y); ctx.stroke() }
    if (e.type.includes('up') || e.type === 'touchend') memDrawing.current = false
  }
  const normMem = (x: string) => x.trim().replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')

  return (
    <main className="min-h-screen bg-[#0B1E4B] text-white p-4" dir="rtl">
      <SocialPresence game="حصة الفنية" />
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-black"><span className="inline-flex items-center gap-3"><GameArt kind="fannia" size={54} />حصة الفنية</span></h1>
          <Link href="/" className={`${btn} bg-white text-[#0B1E4B] !px-4 !py-2`}>☕ جلسة حنكة</Link>
        </div>
        <p className="font-bold text-white/85">٦ جولات بالتناوب: الرسام تجيه أربع كلمات يختار وحدة ويرسمها، وإذا ما عجبته يبدّلها بأربع بديلة جديدة كليًا فرصة أخيرة. خويك يكتب التقريبي ويكفي، وحرف ينكشف مجانًا كل ٣٠ ثانية.</p>
        {offline && state && <p className="rounded-2xl bg-[#FFC800] text-[#0B1E4B] border-[3px] border-[#06122E] px-4 py-2 font-black">انقطع الاتصال لحظة… مكانك ونقاطك محفوظة، ونعيد المحاولة تلقائيًا 🔄</p>}
        {error && <p className="font-black bg-[#FF4D8D] rounded-2xl px-4 py-2 border-[3px] border-[#06122E]">{error}</p>}
        {inviteMsg && <p className="font-black bg-[#22C55E] rounded-2xl px-4 py-2 border-[3px] border-[#06122E]">{inviteMsg}</p>}

        {!state && (
          <div className={`${card} bg-[#FFF8E8] text-[#0B1E4B] space-y-3`}>
            <p className="font-black text-lg">{me ? `أهلًا ${me} 👋 اسم حسابك يكفي` : 'سجّل دخولك من الرئيسية أول'}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => create(true)} className={`${btn} bg-[#22C55E] text-white`}>🤖 العب ضد البوت</button>
              <button type="button" onClick={() => create(false)} className={`${btn} bg-[#FFC800] text-[#0B1E4B]`}>👥 غرفة مع خويي</button>
              <button type="button" onClick={startMem} className={`${btn} bg-[#7C3AED] text-white`}>🧠 ارسم وتذكّر (فردي)</button>
            </div>
            <div className="flex gap-2">
              <input value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="كود الغرفة (٥ رموز)" maxLength={5} className="flex-1 min-w-0" />
              <button type="button" onClick={join} className={`${btn} bg-[#FF4D8D] text-white`}>ادخل</button>
            </div>
          </div>
        )}

        <section className={`${card} bg-[#24104d] text-center space-y-2`}><p className="font-black text-white">معرض الرسوم وتصويت الجمهور</p>{state?.gallery?.length ? state.gallery.map((e:any)=>(<div key={e.round} className="bg-white text-[#160f2e] rounded-2xl p-3"><p className="font-black">جولة {e.round}: {e.word} · رسم {e.drawer}</p><div className="flex justify-center gap-2 flex-wrap mt-2">{(state.gallery_categories||['أوضح رسمة','أضحك رسمة','أجمل رسمة']).map((v:string)=><button key={v} type="button" onClick={()=>{setGalleryVote(v); if(state?.code&&me) call(`/fannia/${state.code}/gallery-vote`,{name:me,round:e.round,category:v})}} className={`${btn} ${state.my_gallery_votes?.[v]===e.round?'bg-[#ffc93c] text-[#160f2e]':'bg-white text-[#160f2e]'}`}>{v} ({e.votes?.[v]||0})</button>)}</div></div>)) : <p className="font-bold text-white/85">المعرض يمتلئ بعد أول جولة رسم، وبعدها صوّت لأوضح وأضحك وأجمل رسمة.</p>}{galleryVote&&<p className="font-black text-white">صوتك: {galleryVote}</p>}</section>
        {mem && !state && (
          <div className={`${card} bg-[#FFF8E8] text-[#0B1E4B] space-y-3`}>
            {mem.phase === 'draw' ? (<>
              <p className="font-black text-lg">🧠 ارسم: {mem.words[mem.idx]} · {mem.idx + 1}/8 · ⏱️ {mem.secs}</p>
              <canvas ref={memCanvasRef} width={800} height={500} className="w-full rounded-2xl border-[3px] border-[#06122E] bg-white touch-none"
                onMouseDown={memDraw} onMouseMove={memDraw} onMouseUp={memDraw} onTouchStart={memDraw} onTouchMove={memDraw} onTouchEnd={memDraw} />
              <p className="font-bold text-sm">١٢ ثانية لكل كلمة، وبعدها تنخلط رسومك وتسميها من ذاكرتك.</p>
            </>) : (<>
              <p className="font-black text-lg">🧠 وش رسمت؟ سمِّ كل رسمة</p>
              <div className="grid grid-cols-2 gap-3">
                {(mem.order || []).map((wi: number) => (
                  <div key={wi} className="space-y-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={mem.shots[wi]} alt="رسمة" className="w-full rounded-2xl border-[3px] border-[#06122E] bg-white" />
                    <input data-game-kb="word" readOnly inputMode="none" value={mem.answers[wi] || ''} placeholder="وش هذي؟" maxLength={40}
                      onChange={(e) => setMem({ ...mem, answers: { ...mem.answers, [wi]: e.target.value } })} className="w-full" />
                    {mem.score != null && <p className="font-black text-sm">{normMem(mem.answers[wi] || '') === normMem(mem.words[wi]) ? '✅ صح' : `❌ كانت: ${mem.words[wi]}`}</p>}
                  </div>
                ))}
              </div>
              {mem.score == null
                ? <button type="button" className={`${btn} bg-[#22C55E] text-white`} onClick={() => setMem({ ...mem, score: mem.words.filter((w: string, i: number) => normMem(mem.answers[i] || '') === normMem(w)).length })}>اكشف نتيجتي</button>
                : <p className="font-black text-xl">نتيجتك: {mem.score}/8 🏆 <button type="button" className={`${btn} bg-[#7C3AED] text-white !py-2`} onClick={startMem}>العب من جديد</button></p>}
            </>)}
            <button type="button" onClick={() => setMem(null)} className={`${btn} bg-white text-[#0B1E4B] !py-2`}>رجوع</button>
          </div>
        )}

        {state && (
          <>
            <div className="grid grid-cols-3 gap-2 text-center font-black">
              <div className={`${card} !p-3 bg-[#FFC800] text-[#0B1E4B]`}>جولة {state.round}/{state.rounds_total}</div>
              <div className={`${card} !p-3 bg-white text-[#0B1E4B]`}>🎨 الرسام: {state.drawer}</div>
              <div className={`${card} !p-3 bg-[#22C55E] text-white`}>{state.seconds_left != null ? `⏱️ ${state.seconds_left}` : `كود ${state.code}`}</div>
            </div>
            <div className="flex flex-wrap gap-2 font-black">
              {Object.entries(state.scores || {}).map(([p, s]: any) => (
                <span key={p} className="rounded-full bg-white text-[#0B1E4B] border-[3px] border-[#06122E] px-4 py-1.5">{p}: {s}</span>
              ))}
              <span className="rounded-full bg-[#FF4D8D] border-[3px] border-[#06122E] px-4 py-1.5">كود الغرفة {state.code}</span>
            </div>

            {state.waiting && (
              <div className={`${card} bg-[#FFF8E8] text-[#0B1E4B] space-y-2`}>
                <p className="font-black">ننتظر خويك… ارسل له دعوة من أصدقائك أو الكود {state.code}</p>
                <div className="flex flex-wrap gap-2">
                  {friends.map((f) => (
                    <button key={f} type="button" onClick={() => inviteFriend(f)} className={`${btn} bg-[#22C55E] text-white !py-2`}>📩 ادعُ {f}</button>
                  ))}
                  {friends.length === 0 && <p className="font-bold text-sm">ما عندك أصدقاء مضافين بعد، شارك الكود {state.code} مع خويك.</p>}
                </div>
              </div>
            )}

            {state.phase === 'choose' && isDrawer && (
              <div className={`${card} bg-[#FFF8E8] text-[#0B1E4B] space-y-3`}>
                <p className="font-black text-lg">اختر كلمة ترسمها 🎨{state.constraint ? ` · قيد الجولة: ${state.constraint}` : ''}</p>
                <div className="grid grid-cols-2 gap-2">
                  {(state.options || []).map((o: any) => (
                    <button key={o.id} type="button" onClick={() => call(`/fannia/${code}/choose`, { name: me, word_id: o.id })}
                      className={`${btn} bg-white text-[#0B1E4B]`}>{o.word}<span className="block text-xs">{o.cat} · صعوبة {o.diff}</span></button>
                  ))}
                </div>
                <button type="button" disabled={state.swap_used} onClick={() => call(`/fannia/${code}/swap`, { name: me })}
                  className={`${btn} bg-[#FF4D8D] text-white w-full`}>
                  {state.swap_used ? 'استخدمت فرصتك الأخيرة، اختر وارسم' : '🔀 ما عجبتني، عطني أربع بديلة'}
                </button>
              </div>
            )}
            {state.phase === 'choose' && !isDrawer && (
              <p className={`${card} bg-white text-[#0B1E4B] font-black text-center`}>⏳ {state.drawer} يختار كلمته…</p>
            )}

            {state.phase === 'draw' && (
              <div className={`${card} bg-[#FFF8E8] text-[#0B1E4B] space-y-3`}>
                <p className="font-black">
                  {isDrawer ? `ارسم: ${state.my_word} 🎨${state.constraint ? ` · القيد: ${state.constraint}` : ''}` : `خمّن الرسمة! التصنيف: ${state.hint?.cat} · الحروف: ${state.hint?.letters} · ${state.hint?.revealed || ''}`}
                </p>
                {!isDrawer && state.hint && (
                  <p className="text-sm font-bold text-[#475569]">
                    الحروف المكشوفة: {state.hint.free_revealed || 0} مجانًا (حرف كل ٣٠ ثانية{state.hint.next_free_in != null ? `، الجاي بعد ${state.hint.next_free_in} ثانية` : ''})
                    {state.hint.paid_revealed ? ` + ${state.hint.paid_revealed} اشتريتها` : ''}
                  </p>
                )}
                {state.feedback && <p className="font-black rounded-2xl bg-[#FFC800] border-[3px] border-[#06122E] px-4 py-2">{state.feedback}</p>}
                <canvas ref={canvasRef} width={800} height={600}
                  className="w-full rounded-2xl border-[3px] border-[#06122E] bg-white touch-none"
                  onMouseDown={startDraw} onMouseMove={moveDraw} onMouseUp={endDraw} onMouseLeave={endDraw}
                  onTouchStart={startDraw} onTouchMove={moveDraw} onTouchEnd={endDraw} />
                {isDrawer && (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      {COLORS.map((c) => (
                        <button key={c} type="button" aria-label={c} onClick={() => { setColor(c); setErase(false) }}
                          className={`w-9 h-9 rounded-full border-[3px] ${color === c && !erase ? 'border-[#FFC800] ring-4 ring-[#FFC800]/50' : 'border-[#06122E]'}`}
                          style={{ background: c }} />
                      ))}
                      <button type="button" onClick={() => setErase((v) => !v)} className={`${btn} !px-3 !py-2 ${erase ? 'bg-[#FFC800] text-[#0B1E4B]' : 'bg-white text-[#0B1E4B]'}`}>🧽 ممحاة</button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black">سماكة الخط</span>
                      {[2, 4, 8, 14].map((w) => (
                        <button key={w} type="button" onClick={() => setWidth(w)}
                          className={`${btn} !px-3 !py-1.5 ${width === w ? 'bg-[#22C55E] text-white' : 'bg-white text-[#0B1E4B]'}`}>{w}</button>
                      ))}
                      <button type="button" onClick={() => call(`/fannia/${code}/undo`, { name: me })} className={`${btn} !px-3 !py-2 bg-white text-[#0B1E4B]`}>↩️ تراجع</button>
                      <button type="button" onClick={() => { if (window.confirm('تمسح الرسم كله؟ ما تقدر ترجعه')) call(`/fannia/${code}/clear`, { name: me }) }} className={`${btn} !px-3 !py-2 bg-[#FF4D8D] text-white`}>🗑️ مسح الكل</button>
                    </div>
                  </>
                )}
                {!isDrawer && (
                  <div className="flex gap-2">
                    <input data-game-kb="text" readOnly inputMode="none" value={guess} onChange={(e) => setGuess(e.target.value)} placeholder="وش رسم؟ اكتب التقريبي…"
                      maxLength={80} className="flex-1 min-w-0"
                      onKeyDown={async (e) => { if (e.key === 'Enter' && guess.trim()) { await call(`/fannia/${code}/guess`, { name: me, text: guess.trim() }); setGuess('') } }} />
                    <button type="button" className={`${btn} bg-[#22C55E] text-white`}
                      onClick={async () => { if (guess.trim()) { await call(`/fannia/${code}/guess`, { name: me, text: guess.trim() }); setGuess('') } }}>خمّن</button>
                    <button type="button" className={`${btn} bg-[#FFC800] text-[#0B1E4B]`}
                      onClick={() => call(`/fannia/${code}/hint`, { name: me })}>💡 حرف بـ15</button>
                  </div>
                )}
              </div>
            )}

            {state.finished && (
              <div className={`${card} bg-[#FFC800] text-[#0B1E4B] text-center space-y-2`}>
                <p className="text-5xl">🏆</p>
                <p className="font-black text-2xl">{state.winner ? `فاز ${state.winner}!` : 'تعادل!'}</p>
                <button type="button" onClick={() => { setState(null); reportedRef.current = '' }} className={`${btn} bg-[#22C55E] text-white`}>العب مرة ثانية</button>
              </div>
            )}

            <div className={`${card} bg-white text-[#0B1E4B] space-y-1.5 max-h-64 overflow-y-auto`}>
              {(state.messages || []).map((m: any, i: number) => (
                <p key={i} className="font-bold text-sm"><span className="font-black">{m.from}:</span> {m.text}</p>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  )
}
