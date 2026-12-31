'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '')

// إشعار فوري داخل أي لعبة عند طلب صداقة أو دعوة غرفة، وحالة «داخل لعبة» للأصدقاء.
export default function SocialPresence({ game }: { game: string }) {
  const router = useRouter()
  const [toast, setToast] = useState<any>(null)
  const seenRef = useRef<Set<string>>(new Set())
  const firstRef = useRef(true)

  useEffect(() => {
    let user = ''
    let token = ''
    try {
      user = JSON.parse(localStorage.getItem('mzad-user') || '{}')?.name || ''
      token = localStorage.getItem('mzad-token') || ''
    } catch { /* ضيف */ }
    if (!user || !token) return
    const beat = () => fetch(`${API_BASE}/presence`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: user, token, status: 'in_game', game }),
    }).catch(() => null)
    const poll = async () => {
      try {
        const r = await fetch(`${API_BASE}/friends/state`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: user, token }),
        })
        const j = await r.json().catch(() => null)
        const notes = j?.data?.notifications || []
        const fresh = notes.filter((n: any) => !n.read && !seenRef.current.has(n.id))
        notes.forEach((n: any) => seenRef.current.add(n.id))
        if (!firstRef.current && fresh.length) {
          setToast(fresh[0])
          try { navigator.vibrate?.(120) } catch { /* */ }
        }
        firstRef.current = false
      } catch { /* الخادم يصحى */ }
    }
    beat()
    // بث الإشعارات لحظيًا بدل فحص كل ٥ ثوانٍ، والفحص احتياطي نادر
    const ctrl = new AbortController()
    let alive = true
    const stream = async () => {
      const r = await fetch(`${API_BASE}/friends/stream`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
        body: JSON.stringify({ username: user, token }),
      })
      if (!r.ok || !r.body) throw new Error('stream')
      const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        let i
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, i); buf = buf.slice(i + 2)
          const line = chunk.split('\n').find((l) => l.startsWith('data: '))
          if (!line) continue
          try {
            const notes = JSON.parse(line.slice(6))?.notifications || []
            const fresh = notes.filter((n: any) => !n.read && !seenRef.current.has(n.id))
            notes.forEach((n: any) => seenRef.current.add(n.id))
            if (!firstRef.current && fresh.length) { setToast(fresh[0]); try { navigator.vibrate?.(120) } catch { /* */ } }
            firstRef.current = false
          } catch { /* */ }
        }
      }
      throw new Error('stream-ended')
    }
    ;(async () => { while (alive) { try { await stream() } catch { if (!alive) break; poll(); await new Promise((r) => setTimeout(r, 2000)) } } })()
    const t1 = setInterval(beat, 20000)
    const t2 = setInterval(poll, 30000)
    return () => { alive = false; ctrl.abort(); clearInterval(t1); clearInterval(t2) }
  }, [game])

  if (!toast) return null
  const open = async () => {
    try {
      const user = JSON.parse(localStorage.getItem('mzad-user') || '{}')?.name || ''
      const token = localStorage.getItem('mzad-token') || ''
      await fetch(`${API_BASE}/notifications/read`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: user, token, ids: [toast.id] }),
      })
    } catch { /* */ }
    const url = toast.action_url || '/'
    setToast(null)
    router.push(url)
  }
  return (
    <div dir="rtl" className="fixed bottom-4 right-4 left-4 sm:left-auto z-[100] max-w-sm rounded-3xl border-[3px] border-[#06122E] bg-[#FFC800] text-[#0B1E4B] shadow-[0_6px_0_#06122E] p-4">
      <p className="font-black">{toast.title}</p>
      <p className="font-bold text-sm mt-1">{toast.text}</p>
      <div className="flex gap-2 mt-3">
        <button type="button" onClick={open}
          className="px-4 py-2 rounded-full font-black bg-[#22C55E] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">
          {toast.type === 'room_invite' ? 'ادخل الغرفة 🎮' : 'افتح 👥'}
        </button>
        <button type="button" onClick={() => setToast(null)}
          className="px-4 py-2 rounded-full font-black bg-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">بعدين</button>
      </div>
    </div>
  )
}
