'use client'
import { useEffect, useRef, useState } from 'react'
import ArabicKeyboard from '@/components/ArabicKeyboard'

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '')

function initials(name: string) {
  return (name || '?').trim().slice(0, 2).toUpperCase()
}
function dayLabel(ts: number) {
  const d = new Date(ts * 1000), today = new Date(), y = new Date(Date.now() - 86400000)
  if (d.toDateString() === today.toDateString()) return 'اليوم'
  if (d.toDateString() === y.toDateString()) return 'أمس'
  return d.toLocaleDateString('ar-SA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}
function timeLabel(ts: number) {
  return new Date(ts * 1000).toLocaleTimeString('ar-SA', { hour: 'numeric', minute: '2-digit' })
}
function lastSeen(f: any) {
  if (!f) return ''
  if (f.status === 'in_game') return `داخل ${f.game || 'لعبة'} الآن`
  if (f.online) return 'متصل الآن'
  if (f.last_seen) return `آخر ظهور ${dayLabel(f.last_seen)} ${timeLabel(f.last_seen)}`
  return 'غير متصل'
}

const cacheKey = (me: string, friend: string) => `sot-chat:${me.toLowerCase()}:${friend.toLowerCase()}`
function readCache(me: string, friend: string) {
  try { return JSON.parse(localStorage.getItem(cacheKey(me, friend)) || 'null') } catch { return null }
}
function writeCache(me: string, friend: string, state: any) {
  try { localStorage.setItem(cacheKey(me, friend), JSON.stringify({ ...state, messages: (state.messages || []).slice(-60) })) } catch {}
}

export default function FriendChat({ me, token, friend, onClose, onBlock, onInvite, onChallenge, onPrivacy }: {
  me: string; token: string; friend: any; onClose: () => void
  onBlock: (name: string) => void; onInvite: (name: string) => void
  onChallenge: (name: string) => void; onPrivacy: () => void
}) {
  const [state, setState] = useState<any>(() => readCache(me, friend.username))
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [menu, setMenu] = useState(false)
  const [showKeyboard, setShowKeyboard] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const typingTimer = useRef<any>(null)
  const typingSent = useRef(0)
  const stateRef = useRef<any>(state)
  stateRef.current = state
  const f = state?.friend || friend
  const msgs: any[] = state?.messages || []

  const call = async (path: string, body: any = {}) => {
    const r = await fetch(`${API_BASE}${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: me, token, friend: friend.username, ...body }),
    })
    const j = await r.json().catch(() => null)
    if (!r.ok) throw new Error(j?.error?.message || j?.detail || 'تعذر فتح المحادثة')
    return j.data
  }
  const applyState = (next: any) => {
    // ادمج الرسائل التفاؤلية المعلّقة حتى يؤكدها الخادم، بلا تكرار
    const pending = (stateRef.current?.messages || []).filter((m: any) => m.pending &&
      !(next.messages || []).some((x: any) => x.client_id && x.client_id === m.client_id))
    const merged = { ...next, messages: [...(next.messages || []), ...pending] }
    setState(merged); writeCache(me, friend.username, merged)
  }
  const load = async () => {
    try { applyState(await call('/friends/chat/state')); setError('') }
    catch (e: any) { if (!stateRef.current) setError(e?.message || 'تعذر فتح المحادثة') }
  }
  const stream = async (signal: AbortSignal) => {
    const r = await fetch(`${API_BASE}/friends/chat/stream`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
      body: JSON.stringify({ username: me, token, friend: friend.username }),
    })
    if (!r.ok || !r.body) throw new Error('stream')
    const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = ''
    for (;;) {
      // مراقب: بث صامت أكثر من 15 ثانية (نبضة كل 10) = انقطع بصمت، أعد الاتصال
      const { done, value } = await Promise.race([
        reader.read(),
        new Promise<any>((_, rej) => setTimeout(() => rej(new Error('stream-stale')), 15000)),
      ])
      if (done) break
      buf += dec.decode(value, { stream: true })
      let i
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2)
        const line = chunk.split('\n').find((l) => l.startsWith('data: '))
        if (line) { try { applyState(JSON.parse(line.slice(6))); setError('') } catch {} }
      }
    }
    throw new Error('stream-ended')
  }
  useEffect(() => {
    // البث يرسل الحالة الأولى فورًا، فلا تحميل مكرر ينافسه
    const ctrl = new AbortController()
    let alive = true
    ;(async () => { while (alive) { try { await stream(ctrl.signal) } catch { if (!alive) break; load(); await new Promise((r) => setTimeout(r, 800)) } } })()
    const t = setInterval(load, 10000)
    // رجوع للصفحة/الاتصال يجلب الجديد فورًا بدل انتظار البث المعلّق
    const wake = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('focus', wake); window.addEventListener('online', wake)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      alive = false; ctrl.abort()
      clearInterval(t); document.removeEventListener('keydown', onKey)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('focus', wake); window.removeEventListener('online', wake)
      document.body.style.overflow = ''
      call('/friends/chat/typing', { typing: false }).catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [friend.username])
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [msgs.length, state?.typing])

  const pingTyping = (v: string) => {
    setText(v)
    const now = Date.now()
    if (v.trim() && now - typingSent.current > 2000) {
      typingSent.current = now
      call('/friends/chat/typing', { typing: true }).catch(() => {})
    }
    clearTimeout(typingTimer.current)
    typingTimer.current = setTimeout(() => { typingSent.current = 0; call('/friends/chat/typing', { typing: false }).catch(() => {}) }, 3500)
  }
  const send = async () => {
    const body = text.trim()
    if (!body) return
    setText(''); inputRef.current?.focus()
    const clientId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    const optimistic = { id: clientId, client_id: clientId, from: me, to: friend.username,
      text: body, ts: Date.now() / 1000, pending: true }
    setState((cur: any) => ({ ...(cur || { friend }), messages: [...(cur?.messages || []), optimistic] }))
    try {
      const data = await call('/friends/chat/send', { text: body, client_id: clientId })
      const saved = data?.message
      if (saved) setState((cur: any) => {
        const msgs = (cur?.messages || []).map((m: any) => m.client_id === clientId ? saved : m)
        const next = { ...cur, messages: msgs }; writeCache(me, friend.username, next); return next
      })
      setError('')
    } catch (e: any) {
      setState((cur: any) => ({ ...cur, messages: (cur?.messages || []).map((m: any) =>
        m.client_id === clientId ? { ...m, pending: false, failed: true } : m) }))
      setError(e?.message || 'ما انرسلت الرسالة، جرّب مرة ثانية')
    }
  }

  let lastDay = ''
  return (
    <div className="fixed inset-0 z-[100] flex items-stretch sm:items-center justify-center bg-black/60" dir="rtl" role="dialog" aria-modal="true" aria-label={`محادثتك مع ${f.display_name || f.username}`}>
      <section className="w-full max-w-2xl h-[100dvh] sm:h-[92dvh] flex flex-col overflow-hidden sm:rounded-[28px] border-[3px] border-[#06122E] bg-[#E7DFD3] shadow-2xl">
        <header className="flex items-center gap-3 bg-[#075E54] text-white px-3 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] shadow-md z-10">
          <button type="button" onClick={onClose} aria-label="رجوع للأصدقاء"
            className="w-11 h-11 shrink-0 rounded-full bg-white/15 font-black text-2xl active:scale-95">›</button>
          <div className="relative shrink-0">
            <div className="w-12 h-12 rounded-full bg-white border-2 border-white/70 overflow-hidden flex items-center justify-center font-black text-[#075E54]">
              {f.club?.logo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={f.club.logo} alt="" className="w-full h-full object-contain p-1" onError={(e: any) => { e.currentTarget.style.display = 'none' }} />
                : initials(f.display_name || f.username)}
            </div>
            <span className={`absolute bottom-0 left-0 w-3.5 h-3.5 rounded-full border-2 border-[#075E54] ${f.online ? 'bg-[#25D366]' : 'bg-gray-300'}`} />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-black text-lg leading-tight truncate">{f.display_name || f.username}</h2>
            <p className="text-xs font-bold text-white/85 truncate">
              {state?.typing ? 'يكتب الآن…' : lastSeen(f)}
              {f.player_id ? <span dir="ltr"> · {f.player_id}</span> : null}
            </p>
          </div>
          <button type="button" onClick={() => onInvite(f.username)} aria-label="ادعه لغرفة"
            className="hidden sm:block px-3 py-2 rounded-full bg-[#25D366] text-[#06351F] font-black text-sm active:scale-95">🎮 ادعه</button>
          <div className="relative">
            <button type="button" onClick={() => setMenu((v) => !v)} aria-label="خيارات المحادثة" aria-expanded={menu}
              className="w-11 h-11 rounded-full bg-white/15 font-black text-2xl active:scale-95">⋮</button>
            {menu && (
              <div className="absolute left-0 top-12 w-56 rounded-2xl bg-white text-[#0B1E4B] border-[3px] border-[#06122E] shadow-xl p-2 space-y-1 z-20">
                <button type="button" className="w-full text-right px-3 py-2.5 rounded-xl font-black hover:bg-[#E7DFD3]" onClick={() => { setMenu(false); onInvite(f.username) }}>🎮 ادعه لغرفة</button>
                <button type="button" className="w-full text-right px-3 py-2.5 rounded-xl font-black hover:bg-[#E7DFD3]" onClick={() => { setMenu(false); onChallenge(f.username) }}>⚔️ تحداه في المزاد</button>
                <button type="button" className="w-full text-right px-3 py-2.5 rounded-xl font-black hover:bg-[#E7DFD3]" onClick={() => { setMenu(false); onPrivacy() }}>🔒 الخصوصية وآخر ظهور</button>
                <button type="button" className="w-full text-right px-3 py-2.5 rounded-xl font-black text-red-700 hover:bg-red-50"
                  onClick={() => { if (window.confirm(`تحظر ${f.display_name || f.username}؟ ما يقدر يراسلك أو يدعوك.`)) { onBlock(f.username); onClose() } }}>🚫 حظر</button>
              </div>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-2"
          style={{ backgroundImage: 'radial-gradient(rgba(7,94,84,.13) 1.2px, transparent 1.2px)', backgroundSize: '22px 22px' }}>
          <p className="mx-auto w-fit max-w-[92%] text-center text-xs font-black text-[#5B4A2F] bg-[#FDF3C6] rounded-xl px-3 py-2 shadow-sm">
            🔒 محادثة خاصة بينك وبين صديقك، وتاريخها محفوظ في حسابك
          </p>
          {!state && !error && <p className="text-center font-black text-[#475569] py-10">نفتح المحادثة…</p>}
          {state && msgs.length === 0 && (
            <div className="text-center py-14 space-y-2">
              <p className="text-5xl">👋</p>
              <p className="font-black text-[#334155]">ابدأ جلستكم، قول هلا</p>
            </div>
          )}
          {msgs.map((m: any) => {
            const day = dayLabel(m.ts)
            const showDay = day !== lastDay
            lastDay = day
            const mine = m.from === me
            return (
              <div key={m.id || `${m.ts}-${m.text}`}>
                {showDay && (
                  <p className="mx-auto w-fit my-3 text-xs font-black text-[#334155] bg-white/90 rounded-full px-3 py-1 shadow-sm">{day}</p>
                )}
                <div className={`flex ${mine ? 'justify-start' : 'justify-end'}`}>
                  <div className={`relative max-w-[82%] sm:max-w-[72%] rounded-2xl px-3.5 py-2 shadow-sm ${mine ? 'bg-[#D9FDD3] rounded-tr-sm' : 'bg-white rounded-tl-sm'}`}>
                    <p className="font-bold text-[#111827] whitespace-pre-wrap break-words leading-relaxed">{m.text}</p>
                    <p className="mt-1 flex items-center justify-end gap-1 text-[11px] font-bold text-[#64748B]" dir="ltr">
                      <span>{timeLabel(m.ts)}</span>
                      {mine && (
                        <span aria-label={m.failed ? 'ما انرسلت' : m.pending ? 'تنرسل' : m.read_at ? 'قُرئت' : 'وصلت'}
                          className={m.failed ? 'text-red-600' : m.read_at ? 'text-[#53BDEB] tracking-[-3px]' : 'tracking-[-3px]'}>
                          {m.failed ? '!' : m.pending ? '◷' : m.read_at ? '✓✓' : '✓'}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            )
          })}
          {state?.typing && (
            <div className="flex justify-end"><p className="bg-white rounded-2xl rounded-tl-sm px-4 py-2.5 font-black text-[#64748B] shadow-sm">يكتب…</p></div>
          )}
          <div ref={bottomRef} />
        </div>

        {error && <p className="mx-3 mb-2 rounded-2xl bg-red-100 border-2 border-red-300 px-3 py-2 font-black text-red-800 text-sm">{error}</p>}
        <footer className="bg-[#F0F0F0] px-2.5 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] border-t border-black/10 space-y-2">
          <div className="flex items-end gap-2">
            <button type="button" onClick={() => setShowKeyboard((v) => !v)} aria-label="كيبورد عربي داخل اللعبة" aria-pressed={showKeyboard}
              className={`w-12 h-12 shrink-0 rounded-full font-black border-2 border-[#06122E] active:scale-95 ${showKeyboard ? 'bg-[#FFC800]' : 'bg-white'}`}>⌨️</button>
            <textarea ref={inputRef} value={text} maxLength={1000} rows={1} placeholder="اكتب رسالة…"
              aria-label="اكتب رسالة"
              onChange={(e) => pingTyping(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
              className="flex-1 min-w-0 max-h-32 resize-none rounded-[26px] border-2 border-[#CBD5E1] bg-white px-4 py-3 font-bold text-[#111827] outline-none focus:border-[#075E54]" />
            <button type="button" onClick={send} disabled={!text.trim()} aria-label="إرسال الرسالة"
              className="w-12 h-12 shrink-0 rounded-full bg-[#075E54] text-white font-black text-xl shadow-md active:scale-95 disabled:opacity-40">
              {'➤'}
            </button>
          </div>
          {showKeyboard && <ArabicKeyboard value={text} onChange={pingTyping} onSubmit={send} initialMode="text" />}
        </footer>
      </section>
    </div>
  )
}
