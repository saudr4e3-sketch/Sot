'use client'

import { useEffect, useState } from 'react'

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '')

// دعوة صديق لغرفة بضغطة: يوصله إشعار داخل اللعبة يضغطه ويدخل، بدون نسخ كود.
export default function FriendInviteButtons({ game, url, roomCode }: {
  game: string; url: string; roomCode?: string
}) {
  const [friends, setFriends] = useState<string[]>([])
  const [msg, setMsg] = useState('')
  useEffect(() => {
    try {
      const f = localStorage.getItem('mzad-friends')
      if (f) setFriends(JSON.parse(f))
    } catch { /* */ }
  }, [])
  const hasAccount = typeof window !== 'undefined' && !!localStorage.getItem('mzad-token')
  if (!friends.length || !hasAccount) return null
  const invite = async (friend: string) => {
    try {
      const user = JSON.parse(localStorage.getItem('mzad-user') || '{}')?.name || ''
      const token = localStorage.getItem('mzad-token') || ''
      if (!user || !token) throw new Error('سجّل دخولك من الرئيسية أول عشان تدعو أصدقاءك')
      const r = await fetch(`${API_BASE}/friends/invite-room`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: user, token, friend, game, room_code: roomCode || '', url }),
      })
      const j = await r.json().catch(() => null)
      if (!r.ok) throw new Error(j?.error?.message || j?.detail || j?.error?.message || 'تعذر إرسال الدعوة')
      setMsg(`وصلت دعوة ${game} لـ ${friend}، يضغط الإشعار ويدخل على طول`)
    } catch (e: any) { setMsg(e?.message || 'تعذر إرسال الدعوة') }
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap justify-center gap-2">
        {friends.map((f) => (
          <button key={f} type="button" onClick={() => invite(f)}
            className="px-4 py-2 min-h-[44px] rounded-full font-black bg-[#22C55E] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">
            ادعُ {f} للغرفة
          </button>
        ))}
      </div>
      {msg && <p className="font-black text-sm text-center">{msg}</p>}
    </div>
  )
}
