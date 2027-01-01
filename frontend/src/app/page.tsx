'use client'

import { useRouter } from 'next/navigation'
import { useState, useEffect, useRef } from 'react'
import SocialPresence from '@/components/SocialPresence'
import GameArt from '@/components/GameArt'
import FriendChat from '@/components/FriendChat'
import { accountName, savedGuestName, ensureGuestName, clearAccountLocal } from '@/lib/identity'
import {
  ChevronDown,
  TrendingUp,
  LogOut,
  Shield,
} from 'lucide-react'


function getInitials(id: string): string {
  if (!id.trim()) return '?'
  const parts = id.trim().split(/[\s_-]+/).filter(Boolean)
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return (parts[0][0] + parts[1][0]).toUpperCase()
}


// أقوى 30 فريقًا جماهيريًا وإرثًا: اختر شعار فريقك أفاتارًا لك
const CLUBS = [
  { name: 'الهلال', logo: 'https://r2.thesportsdb.com/images/media/team/badge/w0b80d1661656916.png' },
  { name: 'النصر', logo: 'https://r2.thesportsdb.com/images/media/team/badge/84yvqi1748524565.png' },
  { name: 'برشلونة', logo: 'https://r2.thesportsdb.com/images/media/team/badge/wq9sir1639406443.png' },
  { name: 'ريال مدريد', logo: 'https://r2.thesportsdb.com/images/media/team/badge/vwvwrw1473502969.png' },
  { name: 'مانشستر سيتي', logo: 'https://r2.thesportsdb.com/images/media/team/badge/vwpvry1467462651.png' },
  { name: 'ليفربول', logo: 'https://r2.thesportsdb.com/images/media/team/badge/kfaher1737969724.png' },
  { name: 'أرسنال', logo: 'https://r2.thesportsdb.com/images/media/team/badge/uyhbfe1612467038.png' },
  { name: 'مانشستر يونايتد', logo: 'https://r2.thesportsdb.com/images/media/team/badge/xzqdr11517660252.png' },
  { name: 'تشيلسي', logo: 'https://r2.thesportsdb.com/images/media/team/badge/pbf4ul1782638263.png' },
  { name: 'بايرن ميونخ', logo: 'https://r2.thesportsdb.com/images/media/team/badge/01ogkh1716960412.png' },
  { name: 'باريس سان جيرمان', logo: 'https://thumb.wikimedia.org/wikipedia/en/thumb/a/a7/Paris_Saint-Germain_F.C..svg/250px-Paris_Saint-Germain_F.C..svg.png' },
  { name: 'إنتر ميلان', logo: 'https://r2.thesportsdb.com/images/media/team/badge/ryhu6d1617113103.png' },
  { name: 'ميلان', logo: 'https://r2.thesportsdb.com/images/media/team/badge/wvspur1448806617.png' },
  { name: 'يوفنتوس', logo: 'https://r2.thesportsdb.com/images/media/team/badge/uxf0gr1742983727.png' },
  { name: 'أتلتيكو مدريد', logo: 'https://r2.thesportsdb.com/images/media/team/badge/0ulh3q1719984315.png' },
  { name: 'دورتموند', logo: 'https://r2.thesportsdb.com/images/media/team/badge/tqo8ge1716960353.png' },
  { name: 'توتنهام', logo: 'https://r2.thesportsdb.com/images/media/team/badge/dfyfhl1604094109.png' },
  { name: 'نيوكاسل', logo: 'https://r2.thesportsdb.com/images/media/team/badge/kwaz8w1793219401.png' },
  { name: 'الاتحاد', logo: 'https://r2.thesportsdb.com/images/media/team/badge/e5q6lh1745436268.png' },
  { name: 'الأهلي السعودي', logo: 'https://r2.thesportsdb.com/images/media/team/badge/1bbtgb1755192301.png' },
  { name: 'الأهلي المصري', logo: 'https://r2.thesportsdb.com/images/media/team/badge/x8753q1751421890.png' },
  { name: 'الزمالك', logo: 'https://r2.thesportsdb.com/images/media/team/badge/tgekj81580930027.png' },
  { name: 'بوكا جونيورز', logo: 'https://r2.thesportsdb.com/images/media/team/badge/bm7krb1775741582.png' },
  { name: 'ريفر بليت', logo: 'https://r2.thesportsdb.com/images/media/team/badge/03dmi31645539717.png' },
  { name: 'فلامنغو', logo: 'https://r2.thesportsdb.com/images/media/team/badge/syptwx1473538074.png' },
  { name: 'أياكس', logo: 'https://r2.thesportsdb.com/images/media/team/badge/zg9tii1755495289.png' },
  { name: 'بنفيكا', logo: 'https://r2.thesportsdb.com/images/media/team/badge/s5kxf01794325225.png' },
  { name: 'بورتو', logo: 'https://r2.thesportsdb.com/images/media/team/badge/xu47rb1628855600.png' },
  { name: 'سلتيك', logo: 'https://r2.thesportsdb.com/images/media/team/badge/3uv1641758780002.png' },
  { name: 'غلطة سراي', logo: 'https://r2.thesportsdb.com/images/media/team/badge/io7jk21767941298.png' },
]


const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '')

export default function Home() {
  const router = useRouter()
  const [player1Id, setPlayer1Id] = useState('')
  const [player2Id, setPlayer2Id] = useState('')
  const [error, setError] = useState('')
  const [showProfile, setShowProfile] = useState(false)
  const [botDifficulty, setBotDifficulty] = useState('normal')
  const [club, setClub] = useState<any>(null)
  const [loggedIn, setLoggedIn] = useState(false)
  const [showClubs, setShowClubs] = useState(false)
  const [password, setPassword] = useState('')
  const [authToken, setAuthToken] = useState('')
  const [friends, setFriends] = useState<string[]>([])
  const [friendInput, setFriendInput] = useState('')
  const [online, setOnline] = useState<Record<string, boolean>>({})
  const [chatFriend, setChatFriend] = useState('')
  const [chatFriendView, setChatFriendView] = useState<any>(null)
  const [inviteMsg, setInviteMsg] = useState('')
  const [showFriends, setShowFriends] = useState(false)
  const [profile, setProfile] = useState<any>(null)
  const [displayName, setDisplayName] = useState('')
  const [picker, setPicker] = useState<{ players: string; mood: string }>({ players: '', mood: '' })
  const [leaderboard, setLeaderboard] = useState<any[]>([])
  const [sessionCode, setSessionCode] = useState('')
  const [intent, setIntent] = useState('')
  const [guestName, setGuestName] = useState('')
  const [social, setSocial] = useState<any>(null)
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [searching, setSearching] = useState(false)

  const profileRef = useRef<HTMLDivElement>(null)
  const friendsRef = useRef<HTMLDivElement>(null)


  // حفظ اسم اللاعب: يرجع تلقائيًا عند بدء مباراة جديدة
  useEffect(() => {
    try {
      // ضيف نظيف: بلا توكن حساب لا تظهر أصدقاء/نادي/اسم جلسة سابقة
      const acct = accountName()
      setGuestName(savedGuestName())
      if (acct) setPlayer1Id(acct)
      const savedOpp = localStorage.getItem('mazad-opponent-name')
      if (acct && savedOpp) setPlayer2Id(savedOpp)
      if (acct) {
        const savedClub = localStorage.getItem('mzad-club')
        if (savedClub) setClub(JSON.parse(savedClub))
        setLoggedIn(true)
        const sf = localStorage.getItem('mzad-friends')
        if (sf) setFriends(JSON.parse(sf))
      }
      const savedFriends = acct ? localStorage.getItem('mzad-friends') : null
      // كاش الأصدقاء: القائمة تظهر فورًا من الجوال والجديد يلحق بالبث
      const cachedUser = acct
      if (cachedUser) {
        const cachedSocial = localStorage.getItem(`sot-social:${String(cachedUser).toLowerCase()}`)
        if (cachedSocial) setSocial(JSON.parse(cachedSocial))
        else if (savedFriends) {
          const names = JSON.parse(savedFriends)
          if (Array.isArray(names) && names.length) setSocial({ friends: names.map((n: string) => ({ username: n, display_name: n, online: false })), incoming_requests: [], outgoing_requests: [], blocked: [], notifications: [], unread: 0, chat_unread: 0 })
        }
      }
      const savedToken = localStorage.getItem('mzad-token')
      if (savedToken) setAuthToken(savedToken)
      const savedUser = localStorage.getItem('mzad-user')
      if (savedUser && savedToken) {
        const uname = JSON.parse(savedUser)?.name
        if (uname) {
          fetch(`${API_BASE}/auth/session`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: uname, token: savedToken }) })
            .then((r) => r.json()).then((j) => {
              const d = j?.data
              if (!d) {
                clearAccountLocal()
                setLoggedIn(false); setFriends([]); setClub(null); setSocial(null); setProfile(null)
                setError(j?.error?.message || 'انتهت جلستك، سجّل دخولك من جديد بنفس الاسم وكلمة المرور')
                return
              }
              setLoggedIn(true); setPlayer1Id(d.username); setProfile(d); setDisplayName(d.display_name || d.username)
              if (d.club) { setClub(d.club); try { localStorage.setItem('mzad-club', JSON.stringify(d.club)) } catch { /* */ } }
              if (Array.isArray(d.friends)) { setFriends(d.friends); try { localStorage.setItem('mzad-friends', JSON.stringify(d.friends)) } catch { /* */ } }
              try { localStorage.setItem('mazad-player-name', d.username) } catch { /* */ }
            }).catch(() => { /* الخادم يصحى، البيانات المحلية تكفي مؤقتًا */ })
        }
      }
      const savedSession = localStorage.getItem('hanka-session')
      if (savedSession) setSessionCode(savedSession)
      fetch(`${API_BASE}/leaderboard`).then((r) => r.json()).then((j) => setLeaderboard(j?.data || [])).catch(() => {})
      const params = new URLSearchParams(window.location.search)
      const invite = params.get('add') || params.get('friend')
      const chatParam = params.get('chat')
      if (chatParam) { try { localStorage.setItem('hanka-pending-chat', chatParam) } catch { /* */ } }
      if (invite) {
        setFriendInput(invite)
        try { localStorage.setItem('hanka-pending-add', invite) } catch { /* */ }
        setInviteMsg(`وصلتك دعوة إضافة من ${invite} 👋 سجّل دخولك وينرسل طلب الصداقة على طول`)
      }
    } catch { /* التخزين اختياري */ }
  }, [])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setShowProfile(false)
      }
      if (friendsRef.current && !friendsRef.current.contains(event.target as Node)) {
        setShowFriends(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleStartGame = () => {
    if (!player1Id.trim()) {
      setError('اكتب اسمك أول يا بطل')
      return
    }
    if (!player2Id.trim()) {
      setError('اكتب اسم خصمك عشان نتحداه')
      return
    }
    if (player1Id.trim() === player2Id.trim()) {
      setError('ما يصير تلعب ضد نفسك، غيّر اسم الخصم')
      return
    }
    setError('')
    try {
      localStorage.setItem('mazad-player-name', player1Id.trim())
      localStorage.setItem('mazad-opponent-name', player2Id.trim())
    } catch { /* */ }
    router.push(`/game/${encodeURIComponent(player1Id.trim())}/${encodeURIComponent(player2Id.trim())}`)
  }

  const handlePlayVsGoat = () => {
    if (!player1Id.trim()) {
      setError('اكتب اسمك أول، بعدين واجه البوت')
      return
    }
    setError('')
    try { localStorage.setItem('mazad-player-name', player1Id.trim()) } catch { /* */ }
    router.push(`/game/${encodeURIComponent(player1Id.trim())}/Goat_Bot?difficulty=${botDifficulty}`)
  }

  const syncProfile = async (clubVal: any, friendsVal: string[], tokenVal = authToken, nameVal = player1Id) => {
    if (!tokenVal || !nameVal.trim()) return
    try {
      await fetch(`${API_BASE}/auth/profile`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: nameVal.trim(), token: tokenVal, club: clubVal, friends: friendsVal }),
      })
    } catch { /* */ }
  }
  const pickClub = (c: any) => {
    setClub(c)
    try { localStorage.setItem('mzad-club', JSON.stringify(c)) } catch { /* */ }
    syncProfile(c, friends)
  }
  const saveDisplayName = async () => {
    if (!authToken || displayName.trim().length < 2) return
    try {
      const r = await fetch(`${API_BASE}/auth/profile`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: player1Id.trim(), token: authToken, display_name: displayName.trim() }),
      })
      const j = await r.json().catch(() => null)
      if (j?.data) { setProfile(j.data); setInviteMsg('انحفظ اسم العرض ✅') }
    } catch { /* */ }
  }
  const authCall = async (mode: 'login' | 'register') => {
    if (!player1Id.trim()) { setError('اكتب اسم المستخدم أول'); return }
    if (password.length < 4) { setError('كلمة المرور 4 أحرف على الأقل'); return }
    setError('')
    try {
      const r = await fetch(`${API_BASE}/auth/${mode}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: player1Id.trim(), password, club, friends }),
      })
      const j = await r.json().catch(() => null)
      if (!r.ok) throw new Error(j?.error?.message || j?.detail || 'فشل تسجيل الدخول: تأكد من الاسم وكلمة المرور')
      const d = j.data
      setAuthToken(d.token); setLoggedIn(true); setPassword(''); setProfile(d); setDisplayName(d.display_name || d.username)
      if (d.club) setClub(d.club)
      if (Array.isArray(d.friends)) setFriends(d.friends)
      try {
        localStorage.setItem('mzad-user', JSON.stringify({ name: d.username, club: d.club }))
        localStorage.setItem('mzad-token', d.token)
        localStorage.setItem('mazad-player-name', d.username)
        if (d.club) localStorage.setItem('mzad-club', JSON.stringify(d.club))
        localStorage.setItem('mzad-friends', JSON.stringify(d.friends || []))
      } catch { /* */ }
      setInviteMsg(mode === 'register' ? 'تم إنشاء حسابك ✅ بياناتك تنحفظ وترجع لك من أي جهاز' : 'أهلًا بعودتك 👋 رجعت بياناتك وشعارك وأصدقاؤك')
    } catch (e: any) { setError(e?.message || 'فشل تسجيل الدخول') }
  }
  const handleLogin = () => authCall('login')
  const handleRegister = () => authCall('register')
  const handleLogout = () => {
    clearAccountLocal()
    setLoggedIn(false); setAuthToken(''); setProfile(null); setSocial(null)
    setFriends([]); setClub(null); setGuestName(savedGuestName())
  }
  // الأصدقاء: ID وبحث وطلبات وإشعارات وحظر وخصوصية ودعوة غرفة بضغطة
  const socialCall = async (path: string, body: any = {}) => {
    const r = await fetch(`${API_BASE}${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: player1Id.trim(), token: authToken, ...body }),
    })
    const j = await r.json().catch(() => null)
    if (!r.ok) throw new Error(j?.error?.message || j?.detail || 'تعذر تنفيذ الطلب')
    return j.data
  }
  const applySocial = (d: any) => {
    if (!d) return
    setSocial(d)
    try { localStorage.setItem(`sot-social:${player1Id.trim().toLowerCase()}`, JSON.stringify(d)) } catch { /* */ }
    if (d.player_id) setProfile((prev: any) => ({ ...(prev || {}), ...d }))
    const names = (d.friends || []).map((f: any) => f.username)
    if (names.length || d.friends) {
      setFriends(names)
      try { localStorage.setItem('mzad-friends', JSON.stringify(names)) } catch { /* */ }
    }
    const on: Record<string, boolean> = {}
    ;(d.friends || []).forEach((f: any) => { on[f.username] = !!f.online })
    setOnline(on)
  }
  const socialBusy = useRef(false)
  const loadSocial = async () => {
    if (!authToken || !player1Id.trim() || socialBusy.current) return
    socialBusy.current = true
    try { applySocial(await socialCall('/friends/state')) } catch { /* الخادم يصحى */ }
    socialBusy.current = false
  }
  useEffect(() => {
    if (!loggedIn || !authToken || !player1Id.trim()) return
    // بث لحظي بدل فحص كل ٥ ثوانٍ: أول حالة فورًا ثم عند أي إشعار/رسالة
    const ctrl = new AbortController()
    let alive = true
    const stream = async () => {
      const r = await fetch(`${API_BASE}/friends/stream`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
        body: JSON.stringify({ username: player1Id.trim(), token: authToken }),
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
          if (line) { try { applySocial(JSON.parse(line.slice(6))) } catch { /* */ } }
        }
      }
      throw new Error('stream-ended')
    }
    ;(async () => { while (alive) { try { await stream() } catch { if (!alive) break; loadSocial(); await new Promise((r) => setTimeout(r, 2000)) } } })()
    const t = setInterval(loadSocial, 30000)
    const onVis = () => { if (!document.hidden) loadSocial() }
    document.addEventListener('visibilitychange', onVis)
    return () => { alive = false; ctrl.abort(); clearInterval(t); document.removeEventListener('visibilitychange', onVis) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedIn, authToken, player1Id])
  // رابط/QR الإضافة: بعد الدخول ينرسل الطلب مباشرة
  useEffect(() => {
    if (!loggedIn || !authToken || !player1Id.trim()) return
    let pending = ''
    try { pending = localStorage.getItem('hanka-pending-add') || '' } catch { /* */ }
    if (!pending) return
    try { localStorage.removeItem('hanka-pending-add') } catch { /* */ }
    socialCall('/friends/request', { target: pending })
      .then((d) => { applySocial(d); setInviteMsg('انرسل طلب الصداقة من رابط الدعوة ✅ يوصله إشعار الحين') })
      .catch((e: any) => setInviteMsg(e?.message || 'تعذر إرسال طلب الصداقة'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedIn, authToken, player1Id])
  useEffect(() => {
    if (!loggedIn || !authToken || !social?.friends?.length) return
    let pending = ''
    try { pending = localStorage.getItem('hanka-pending-chat') || '' } catch { /* */ }
    if (!pending) return
    const f = social.friends.find((x: any) => x.username === pending)
    if (f) {
      try { localStorage.removeItem('hanka-pending-chat') } catch { /* */ }
      openChat(f)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedIn, authToken, social])
  const searchFriends = async () => {
    const q = friendInput.trim()
    if (q.length < 2) { setInviteMsg('اكتب اسم اللاعب أو رقم ID حقه، مثل SOT-123456'); return }
    setSearching(true)
    try {
      const d = await socialCall('/friends/search', { query: q })
      setSearchResults(d || [])
      if (!d?.length) setInviteMsg(`ما لقينا لاعب يطابق «${q}» — تأكد من الاسم أو رقم ID`)
    } catch (e: any) { setInviteMsg(e?.message || 'تعذر البحث') }
    setSearching(false)
  }
  const requestFriend = async (target: string) => {
    try {
      const d = await socialCall('/friends/request', { target })
      applySocial(d); setSearchResults([])
      setInviteMsg(d?.status === 'accepted' ? 'صارت صداقة 👥' : 'انرسل طلب الصداقة ✅ يوصله إشعار داخل اللعبة')
    } catch (e: any) { setInviteMsg(e?.message || 'تعذر إرسال الطلب') }
  }
  const respondFriend = async (requestId: string, accept: boolean) => {
    try {
      applySocial(await socialCall('/friends/respond', { request_id: requestId, accept }))
      setInviteMsg(accept ? 'قبلت الطلب، صار صديقك 👥' : 'رفضت الطلب')
    } catch (e: any) { setInviteMsg(e?.message || 'تعذر الرد على الطلب') }
  }
  const removeFriend = async (name: string) => {
    try {
      applySocial(await socialCall('/friends/remove', { target: name }))
      setInviteMsg(`ألغيت صداقة ${name}`)
    } catch (e: any) { setInviteMsg(e?.message || 'تعذر إلغاء الصداقة') }
    if (chatFriend === name) setChatFriend('')
  }
  const blockFriend = async (name: string) => {
    try {
      applySocial(await socialCall('/friends/block', { target: name }))
      setInviteMsg(`حظرت ${name} 🚫 ما يقدر يضيفك أو يدعوك`)
    } catch (e: any) { setInviteMsg(e?.message || 'تعذر الحظر') }
    if (chatFriend === name) setChatFriend('')
  }
  const unblockFriend = async (name: string) => {
    try {
      applySocial(await socialCall('/friends/unblock', { target: name }))
      setInviteMsg(`فكيت حظر ${name}`)
    } catch (e: any) { setInviteMsg(e?.message || 'تعذر فك الحظر') }
  }
  const savePrivacy = async (who: string, show: boolean) => {
    try {
      applySocial(await socialCall('/friends/privacy', { who_can_add: who, show_presence: show }))
      setInviteMsg('انحفظت خصوصيتك 🔒')
    } catch (e: any) { setInviteMsg(e?.message || 'تعذر حفظ الخصوصية') }
  }
  const inviteToRoom = async (name: string) => {
    const url = sessionCode ? `/?session=${encodeURIComponent(sessionCode)}`
      : `/game/${encodeURIComponent(player1Id.trim())}/${encodeURIComponent(name)}`
    try {
      await socialCall('/friends/invite-room', {
        friend: name, game: sessionCode ? 'غرفة الجلسة' : 'مزاد المحنكين',
        room_code: sessionCode || '', url,
      })
      setInviteMsg(`وصلت دعوة الغرفة لـ ${name} 🎮 يضغط الإشعار ويدخل على طول`)
      setShowFriends(false)
      router.push(url)
    } catch (e: any) { setInviteMsg(e?.message || 'تعذر إرسال دعوة الغرفة') }
  }
  const myPlayerId = social?.player_id || profile?.player_id || ''
  const inviteLink = () => `${window.location.origin}/?add=${encodeURIComponent(myPlayerId || player1Id.trim())}`
  const copyText = async (text: string, msg: string) => {
    try { await navigator.clipboard.writeText(text); setInviteMsg(msg) }
    catch { setInviteMsg(text) }
  }
  const copyInvite = async () => {
    if (!player1Id.trim()) { setError('سجّل دخولك أول عشان ترسل دعوة'); return }
    copyText(inviteLink(), 'اننسخ رابط إضافتك 📩 اللي يفتحه يرسل لك طلب صداقة')
  }
  const statusLabel = (f: any) => f?.status === 'in_game'
    ? `داخل ${f.game || 'لعبة'} 🎮`
    : f?.online ? 'متصل 🟢'
    : f?.last_seen ? `آخر ظهور ${new Date(f.last_seen * 1000).toLocaleString('ar-SA', { dateStyle: 'short', timeStyle: 'short' })}`
    : 'غير متصل ⚪'
  useEffect(() => {
    if (!loggedIn || !player1Id.trim()) return
    const beat = () => fetch(`${API_BASE}/presence`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: player1Id.trim(), token: authToken, status: 'online' }),
    }).catch(() => null)
    beat()
    const t = setInterval(beat, 20000)
    return () => clearInterval(t)
  }, [loggedIn, player1Id])
  const openChat = (f: any) => { setChatFriend(f.username); setChatFriendView(f); setShowFriends(false) }
  const closeChat = () => { setChatFriend(''); setChatFriendView(null); loadSocial() }

  const handleResetProfile = () => {
    try {
      localStorage.removeItem('mazad-opponent-name')
      clearAccountLocal()
    } catch { /* */ }
    setPlayer1Id('')
    setPlayer2Id('')
    setClub(null); setFriends([]); setSocial(null); setProfile(null); setGuestName(savedGuestName())
    setLoggedIn(false)
    setError('')
    setShowProfile(false)
  }

  // أول شاشة: الألعاب والضيف قبل الحساب، والحساب لحفظ النقاط والأصدقاء
  if (!loggedIn) {
    const guest = () => ensureGuestName(guestName)  // نفس الاسم المحفوظ في كل الألعاب
    const demo = (path: string) => { guest(); router.push(path) }
    const games = [
      { e: 'mazad', t: 'مزاد المحنكين', d: 'زايد على النجوم والمحاكاة تحسم', path: '/mazad', c: 'bg-[#FFC800]' },
      { e: 'picture', t: 'تحدي الصور', d: 'شوف صورة خصمك وخمّن صورتك', path: '/picture', c: 'bg-[#38BDF8]' },
      { e: 'takhmeen', t: 'تخمين الصور', d: 'ادمج الأصوات وطلّع الكلمة', path: '/takhmeen', c: 'bg-[#22C55E]' },
      { e: 'fannia', t: 'حصة الفنية', d: 'ارسم وخمّن بالتناوب', path: '/fannia', c: 'bg-[#FF4D8D]' },
      { e: 'imposter', t: 'مين المحتال؟', d: 'الكل يعرف الكلمة إلا واحد', path: '/imposter', c: 'bg-[#7C3AED] text-white' },
      { e: 'basta', t: 'بسطة: حروف مع سعود وشنكرة وفيود', d: 'ألعاب الجمعات والرمضان بثلاثتها', path: '/basta', c: 'bg-[#0E7C7B] text-white' },
      { e: 'tahneeka', t: 'تحنيكة', d: 'فريقان وأكبر 6 إجابات ونقاط معكوسة', path: '/tahneeka', c: 'bg-[#C05621] text-white' },
      { e: 'baloot', t: 'بلوت', d: 'صن وحكم ومشاريع ودبل نحو 152', path: '/baloot', c: 'bg-[#2A1230] text-white' },
    ]
    return (
      <main className="min-h-screen text-white p-4" dir="rtl" style={{ background: 'linear-gradient(45deg, rgba(56,189,248,.14) 25%, transparent 25%, transparent 75%, rgba(56,189,248,.14) 75%), linear-gradient(-45deg, rgba(56,189,248,.14) 25%, transparent 25%, transparent 75%, rgba(56,189,248,.14) 75%), #0B2A6B', backgroundSize: '44px 44px' }}>
        <div className="max-w-5xl mx-auto space-y-5 py-6">
          <div className="text-center space-y-2">
            <div className="flex justify-center"><GameArt kind="hanka" size={88} /></div>
            <h1 className="text-5xl font-black">جلسة حنكة</h1>
            <p className="font-bold text-white/85">العب الحين كضيف ضد البوت، بدون حساب ولا كلمة مرور. الحساب بس لحفظ نقاطك وأصدقائك وصدارتك.</p>
          </div>
          <div className="max-w-md mx-auto flex gap-2">
            <input type="text" placeholder="اسمك كضيف (اختياري) 👤" value={guestName} maxLength={30}
              onChange={(e) => setGuestName(e.target.value)} className="flex-1 min-w-0 text-lg font-black text-center" />
            <button type="button" onClick={() => demo('/mazad')}
              className="px-5 py-3.5 rounded-full font-black text-lg bg-[#FF6B35] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">العب كضيف الآن 🚀</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {games.map((g, gi) => (
              <div key={g.path} className={`${gi % 2 ? 'rotate-1' : '-rotate-1'} hover:rotate-0 transition-transform rounded-3xl border-[3px] border-[#06122E] shadow-[0_6px_0_#06122E] p-5 text-[#0B1E4B] ${g.c}`}>
                <GameArt kind={g.e} size={76} />
                <h2 className="text-3xl font-black mt-2">{g.t}</h2>
                <p className="font-bold mt-1">{g.d}</p>
                <button type="button" onClick={() => demo(g.path)}
                  className="mt-4 px-5 py-3 rounded-full font-black bg-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">🤖 ديمو ضد البوت</button>
              </div>
            ))}
          </div>
          <div className="w-full max-w-md mx-auto rounded-3xl border-[3px] border-[#06122E] bg-[#FFF8E8] text-[#0B1E4B] shadow-[0_8px_0_#06122E] p-6 space-y-4">
            <h2 className="text-2xl font-black text-center">عندك حساب؟ سجّل دخولك</h2>
            {error && <p className="font-black bg-[#FF4D8D] text-white rounded-2xl px-4 py-2 border-[3px] border-[#06122E]">{error}</p>}
            {inviteMsg && <p className="font-black bg-[#22C55E] text-white rounded-2xl px-4 py-2 border-[3px] border-[#06122E]">{inviteMsg}</p>}
            <input type="text" placeholder="اسم المستخدم 👤" value={player1Id} autoComplete="username" maxLength={50}
              onChange={(e) => setPlayer1Id(e.target.value)} className="w-full text-lg font-black text-center" />
            <input type="password" placeholder="كلمة المرور 🔑" value={password} autoComplete="current-password" maxLength={64}
              onChange={(e) => setPassword(e.target.value)} className="w-full text-lg font-black text-center"
              onKeyDown={(e) => { if (e.key === 'Enter') handleLogin() }} />
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={handleLogin}
                className="px-5 py-3.5 rounded-full font-black text-lg bg-[#22C55E] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">دخول ✅</button>
              <button type="button" onClick={handleRegister}
                className="px-5 py-3.5 rounded-full font-black text-lg bg-white text-[#0B1E4B] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">حساب جديد</button>
            </div>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen" style={{ background: 'linear-gradient(45deg, rgba(56,189,248,.12) 25%, transparent 25%, transparent 75%, rgba(56,189,248,.12) 75%), linear-gradient(-45deg, rgba(56,189,248,.12) 25%, transparent 25%, transparent 75%, rgba(56,189,248,.12) 75%), #0B2A6B', backgroundSize: '44px 44px' }}>
      <SocialPresence game="الرئيسية" />
      {/* Header */}
      <header className="bg-dark-bg-alt border-b border-dark-card sticky top-0 z-50 backdrop-blur supports-[backdrop-filter]:bg-dark-bg-alt/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <GameArt kind="hanka" size={46} />
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-text-primary tracking-tight">
                  جلسة حنكة
                </h1>
                <p className="text-xs sm:text-sm text-text-secondary">أربع ألعاب، حساب واحد، وجلستك مع خوياك</p>
              </div>
            </div>

            <nav className="hidden md:flex items-center gap-2 font-black">
              <a href="#games" className="px-3 py-2 rounded-full bg-white/10 hover:bg-white/20">🎮 الألعاب</a>
              <a href="#daily" className="px-3 py-2 rounded-full bg-white/10 hover:bg-white/20">📅 تحدي اليوم</a>
              <a href="#leaderboard" className="px-3 py-2 rounded-full bg-white/10 hover:bg-white/20">🏆 الصدارة</a>
              <a href="#session" className="px-3 py-2 rounded-full border-[3px] border-[#FFC800] text-[#FFC800]">🔑 ادخل بكود</a>
            </nav>
            <div className="flex items-center gap-4">

              {/* الأصدقاء: فوق يسار بجانب الشعار، سهم يفتح البحث والمضافين */}
              <div className="relative" ref={friendsRef}>
                <button
                  type="button"
                  onClick={() => { setShowFriends((v) => !v); loadSocial() }}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-full font-black bg-[#FF4D8D] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 cursor-pointer"
                >
                  👥 الأصدقاء
                  {((social?.unread || 0) + (social?.chat_unread || 0) + (social?.incoming_requests?.length || 0)) > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#FFC800] text-[#0B1E4B] border-2 border-[#06122E] text-xs">
                      {(social?.unread || 0) + (social?.chat_unread || 0) + (social?.incoming_requests?.length || 0)}
                    </span>
                  )}
                  <ChevronDown size={16} className={`transition-transform ${showFriends ? 'rotate-180' : ''}`} />
                </button>

                {showFriends && (
                  <div className="fixed inset-x-3 top-24 w-auto max-h-[calc(100dvh-7rem)] sm:absolute sm:inset-x-auto sm:left-0 sm:top-full sm:mt-3 sm:w-96 sm:max-w-[94vw] sm:max-h-[85vh] overflow-y-auto bg-dark-bg-alt border-[3px] border-[#06122E] rounded-3xl shadow-2xl shadow-black/40 overflow-x-hidden z-50 p-3 space-y-3">
                    {/* رقمي ورابط إضافتي */}
                    <div className="rounded-2xl bg-[#FFC800] border-[3px] border-[#06122E] p-3 text-[#0B1E4B] space-y-2">
                      <p className="font-black">🆔 رقمك: <span dir="ltr">{myPlayerId || 'يطلع بعد تسجيل دخولك'}</span></p>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => copyText(myPlayerId, 'اننسخ رقم ID حقك 🆔')}
                          className="flex-1 px-3 py-2 rounded-full font-black bg-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">انسخ ID</button>
                        <button type="button" onClick={copyInvite}
                          className="flex-1 px-3 py-2 rounded-full font-black bg-[#FF4D8D] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">📩 رابط إضافتي</button>
                      </div>
                      {myPlayerId && (
                        <div className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img alt="QR إضافتي" loading="lazy" decoding="async" className="w-24 h-24 rounded-2xl border-[3px] border-[#06122E] bg-white p-1"
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(inviteLink())}`} />
                          <p className="text-xs font-black">خويك يمسح الباركود ويرسل لك طلب صداقة على طول 📷</p>
                        </div>
                      )}
                    </div>

                    {/* البحث بالاسم أو ID */}
                    <div className="flex gap-2">
                      <input type="text" placeholder="🔍 ابحث بالاسم أو ID مثل SOT-123456" value={friendInput} maxLength={50}
                        onChange={(e) => setFriendInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') searchFriends() }} className="flex-1 min-w-0" />
                      <button type="button" disabled={searching} onClick={searchFriends}
                        className="px-3 py-2 rounded-full font-black bg-[#22C55E] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 disabled:opacity-50">{searching ? '…' : 'ابحث'}</button>
                    </div>
                    {inviteMsg && <p className="text-xs font-black text-green-600">{inviteMsg}</p>}
                    {searchResults.map((r: any) => (
                      <div key={r.username} className="flex items-center gap-2 rounded-2xl px-3 py-2 border-[3px] border-[#06122E] bg-white text-[#0B1E4B]">
                        <span className={`w-3 h-3 rounded-full flex-shrink-0 ${r.online ? 'bg-green-500' : 'bg-gray-300'}`} />
                        <span className="flex-1 min-w-0">
                          <span className="block font-black truncate">{r.display_name}</span>
                          <span className="block text-[11px] font-bold text-[#475569]" dir="ltr">{r.player_id} · @{r.username}</span>
                        </span>
                        {r.relation === 'friend' && <span className="text-xs font-black">صديقك 👥</span>}
                        {r.relation === 'pending_out' && <span className="text-xs font-black">طلبك واصله ⏳</span>}
                        {r.relation === 'blocked' && <span className="text-xs font-black">محظور 🚫</span>}
                        {(r.relation === 'none' || r.relation === 'pending_in') && (
                          <button type="button" onClick={() => requestFriend(r.player_id || r.username)}
                            className="px-3 py-1.5 rounded-full font-black bg-[#22C55E] text-white border-2 border-[#06122E] active:scale-95 flex-shrink-0">➕ أضف</button>
                        )}
                      </div>
                    ))}

                    {/* طلبات واردة */}
                    {(social?.incoming_requests || []).length > 0 && (
                      <div className="space-y-1.5">
                        <p className="font-black text-sm">📥 طلبات صداقة واردة</p>
                        {social.incoming_requests.map((r: any) => (
                          <div key={r.id} className="rounded-2xl px-3 py-2 border-[3px] border-[#06122E] bg-[#FFF8E8] text-[#0B1E4B] space-y-2">
                            <p className="font-black">{r.from_name} <span className="text-[11px] text-[#475569]" dir="ltr">{r.from_id}</span></p>
                            <div className="flex gap-2">
                              <button type="button" onClick={() => respondFriend(r.id, true)}
                                className="flex-1 px-3 py-1.5 rounded-full font-black bg-[#22C55E] text-white border-2 border-[#06122E] active:scale-95">✅ قبول</button>
                              <button type="button" onClick={() => respondFriend(r.id, false)}
                                className="flex-1 px-3 py-1.5 rounded-full font-black bg-white border-2 border-[#06122E] active:scale-95">رفض</button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {(social?.outgoing_requests || []).length > 0 && (
                      <p className="text-xs font-black text-text-secondary">
                        ⏳ طلباتك المرسلة: {social.outgoing_requests.map((r: any) => r.to_name).join('، ')}
                      </p>
                    )}

                    {/* إشعارات */}
                    {(social?.notifications || []).length > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <p className="font-black text-sm">🔔 إشعاراتك {social.unread ? `(${social.unread} جديد)` : ''}</p>
                          {social.unread > 0 && (
                            <button type="button" onClick={async () => { try { applySocial(await socialCall('/notifications/read')) } catch { /* */ } }}
                              className="text-xs font-black underline">علّم الكل مقروء</button>
                          )}
                        </div>
                        {social.notifications.slice(0, 6).map((n: any) => (
                          <button key={n.id} type="button"
                            onClick={async () => {
                              try { applySocial(await socialCall('/notifications/read', { ids: [n.id] })) } catch { /* */ }
                              if (n.type === 'chat' && n.data?.from) {
                                const f = (social?.friends || []).find((x: any) => x.username === n.data.from)
                                if (f) openChat(f)
                              } else if (n.action_url && n.action_url !== '/') { setShowFriends(false); router.push(n.action_url) }
                            }}
                            className={`w-full text-right rounded-2xl px-3 py-2 border-[3px] border-[#06122E] ${n.read ? 'bg-white text-[#0B1E4B]' : 'bg-[#FFC800] text-[#0B1E4B]'}`}>
                            <span className="block font-black text-sm">{n.title}</span>
                            <span className="block text-xs font-bold">{n.text}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* الأصدقاء وحالتهم */}
                    <div className="space-y-1.5">
                      <p className="font-black text-sm">👥 أصدقاؤك ({(social?.friends || []).length})</p>
                      {(social?.friends || []).length === 0 && (
                        <p className="text-xs text-text-secondary font-bold py-1">ما عندك أصدقاء بعد، ابحث برقم ID حق خويك أو ارسل له رابط إضافتك</p>
                      )}
                      {(social?.friends || []).map((f: any) => (
                        <div key={f.username} className={`rounded-2xl px-3 py-2 border-[3px] border-[#06122E] space-y-2 ${chatFriend === f.username ? 'bg-[#FFC800]' : 'bg-white'}`}>
                          <button type="button" onClick={() => openChat(f)}
                            className="flex items-center gap-2 w-full text-right cursor-pointer">
                            <span className={`w-3 h-3 rounded-full flex-shrink-0 ${f.online ? 'bg-green-500' : 'bg-gray-300'}`} />
                            <span className="flex-1 min-w-0">
                              <span className="block font-black text-[#0B1E4B] truncate">{f.display_name}</span>
                              <span className="block text-[11px] font-bold text-[#475569]"><span dir="ltr">{f.player_id || ''}</span> · {statusLabel(f)}</span>
                              {f.last_message && <span className="block text-[11px] font-bold text-[#64748B] truncate">{f.last_message.from === player1Id.trim() ? 'أنت: ' : ''}{f.last_message.text}</span>}
                            </span>
                            <span className="relative text-xl" aria-label="افتح الدردشة">💬{f.unread_chat > 0 && <span className="absolute -top-2 -left-2 min-w-5 h-5 px-1 rounded-full bg-[#25D366] text-white text-[11px] font-black flex items-center justify-center border border-white">{f.unread_chat}</span>}</span>
                          </button>
                          <div className="flex flex-wrap gap-1.5">
                            <button type="button" onClick={() => inviteToRoom(f.username)}
                              className="px-2.5 py-1 rounded-full text-xs font-black bg-[#22C55E] text-white border-2 border-[#06122E] active:scale-95">🎮 ادعه لغرفة</button>
                            <button type="button" onClick={() => { setShowFriends(false); router.push(`/mazad?friend=${encodeURIComponent(f.username)}`) }}
                              className="px-2.5 py-1 rounded-full text-xs font-black bg-white border-2 border-[#06122E] active:scale-95">⚔️ تحدي</button>
                            <button type="button" onClick={() => removeFriend(f.username)}
                              className="px-2.5 py-1 rounded-full text-xs font-black bg-white text-[#BE185D] border-2 border-[#06122E] active:scale-95">إلغاء صداقة</button>
                            <button type="button" onClick={() => blockFriend(f.username)}
                              className="px-2.5 py-1 rounded-full text-xs font-black bg-[#111827] text-white border-2 border-[#06122E] active:scale-95">🚫 حظر</button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* محظورون وخصوصية */}
                    {(social?.blocked || []).length > 0 && (
                      <div className="space-y-1.5">
                        <p className="font-black text-sm">🚫 محظورون</p>
                        {social.blocked.map((b: any) => (
                          <div key={b.username} className="flex items-center gap-2 rounded-2xl px-3 py-2 border-[3px] border-[#06122E] bg-white text-[#0B1E4B]">
                            <span className="flex-1 font-black truncate">{b.display_name}</span>
                            <button type="button" onClick={() => unblockFriend(b.username)}
                              className="px-2.5 py-1 rounded-full text-xs font-black bg-white border-2 border-[#06122E] active:scale-95">فك الحظر</button>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="rounded-2xl bg-white border-[3px] border-[#06122E] p-3 text-[#0B1E4B] space-y-2">
                      <p className="font-black text-sm">🔒 خصوصيتك</p>
                      <label className="block text-xs font-black">من يقدر يرسل لك طلب صداقة؟
                        <select value={social?.privacy?.who_can_add || 'everyone'}
                          onChange={(e) => savePrivacy(e.target.value, social?.privacy?.show_presence !== false)}
                          className="mt-1 w-full rounded-full border-[3px] border-[#06122E] px-3 py-2 font-black bg-white">
                          <option value="everyone">الكل</option>
                          <option value="friends_of_friends">أصدقاء الأصدقاء بس</option>
                          <option value="nobody">لا أحد</option>
                        </select>
                      </label>
                      <label className="flex items-center gap-2 text-xs font-black cursor-pointer">
                        <input type="checkbox" checked={social?.privacy?.show_presence !== false}
                          onChange={(e) => savePrivacy(social?.privacy?.who_can_add || 'everyone', e.target.checked)} />
                        أظهر حالتي وآخر ظهور لأصدقائي
                      </label>
                    </div>

                  </div>
                )}

              </div>

              {/* Profile Avatar */}
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setShowProfile((prev) => !prev)}
                  className="flex items-center gap-2 group cursor-pointer"
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border-2 transition-all ${
                      player1Id.trim()
                        ? 'bg-gradient-to-br from-accent-terracotta to-[#7a3b2e] text-white border-accent-terracotta shadow-lg shadow-accent-terracotta/30'
                        : 'bg-dark-card text-text-secondary border-dark-card group-hover:border-accent-terracotta/50'
                    }`}
                  >
                    {club?.logo
                      ? <img src={club.logo} alt={club.name} className="w-9 h-9 object-contain rounded-full bg-white p-0.5"
                          onError={(e: any) => { e.currentTarget.style.display = 'none' }} />
                      : getInitials(player1Id)}
                  </div>
                  <ChevronDown
                    size={16}
                    className={`text-text-secondary transition-transform hidden sm:block ${showProfile ? 'rotate-180' : ''}`}
                  />
                </button>

                {showProfile && (
                  <div className="absolute left-0 sm:right-0 sm:left-auto mt-3 w-[92vw] max-w-md max-h-[85vh] overflow-y-auto bg-dark-bg-alt border-[3px] border-[#06122E] rounded-3xl shadow-2xl shadow-black/40 z-50">
                    <div className="bg-gradient-to-br from-accent-terracotta/20 to-transparent p-5 border-b border-dark-card">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-full flex items-center justify-center font-bold text-lg bg-gradient-to-br from-accent-terracotta to-[#7a3b2e] text-white border-2 border-accent-terracotta shadow-lg shadow-accent-terracotta/30 overflow-hidden">
                          {club?.logo
                            ? <img src={club.logo} alt={club.name} className="w-12 h-12 object-contain rounded-full bg-white p-0.5"
                                onError={(e: any) => { e.currentTarget.style.display = 'none' }} />
                            : getInitials(player1Id)}
                        </div>
                        <div>
                          <p className="font-bold text-text-primary leading-tight">
                            {player1Id.trim() || 'ضيف'}
                          </p>
                          <button type="button" onClick={() => myPlayerId && copyText(myPlayerId, 'اننسخ رقم ID حقك 🆔')}
                            className="text-xs text-accent-terracotta font-mono font-semibold" dir="ltr">
                            {myPlayerId ? `${myPlayerId} 📋` : 'رقم ID يطلع بعد الدخول'}
                          </button>
                        </div>
                      </div>
                    </div>
                    <div className="p-4 space-y-3">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-text-secondary flex items-center gap-2">
                          <Shield size={14} /> الحالة
                        </span>
                        <span className="text-green-500 font-semibold">
                          {player1Id.trim() ? 'جاهز للمزاد' : 'غير مسجل'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-text-secondary flex items-center gap-2">
                          <TrendingUp size={14} /> نقاطك
                        </span>
                        <span className="text-text-primary font-semibold">
                          {profile?.stats ? Object.values(profile.stats).reduce((a: number, st: any) => a + (st?.points || 0), 0) + ' نقطة' : '—'}
                        </span>
                      </div>
                      {/* الشعار والاسم والإحصاءات من البروفايل فقط */}
                      <div className="space-y-3 pt-1">
                        <p className="text-xs text-text-secondary font-bold">{club ? `فريقك: ${club.name} (اختياري)` : 'النادي اختياري تمامًا: اختر شعارًا أو العب بدون نادٍ'}</p>
                        <button type="button" onClick={() => setShowClubs((v) => !v)}
                          className="w-full py-2.5 rounded-full font-black bg-[#FFC800] text-[#0B1E4B] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">
                          {showClubs ? 'سكّر الشعارات' : '🛡️ اختر شعار فريقك'}
                        </button>
                        {showClubs && (<>
                          <button type="button" onClick={() => { setClub(null); try { localStorage.removeItem('mzad-club') } catch { /* */ } syncProfile(null, friends) }}
                            className="w-full py-2 rounded-full font-black bg-white text-[#0B1E4B] border-[3px] border-[#06122E]">بدون نادٍ 🚫🛡️</button>
                          <div className="grid grid-cols-5 gap-2 max-h-64 overflow-y-auto p-1">
                            {CLUBS.map((c) => (
                              <button key={c.name} type="button" title={c.name} onClick={() => pickClub(c)}
                                className={`rounded-2xl p-1.5 bg-white border-[3px] active:scale-95 transition ${club?.name === c.name ? 'border-[#FFC800] ring-4 ring-[#FFC800]/50' : 'border-[#06122E]'}`}>
                                <img src={c.logo} alt={c.name} loading="lazy" className="w-full h-11 object-contain"
                                  onError={(e: any) => { e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(c.name)}&background=0B2A5B&color=FFF8E8&bold=true` }} />
                                <span className="block text-[9px] font-black text-[#0B1E4B] leading-tight truncate">{c.name}</span>
                              </button>
                            ))}
                          </div>
                        </>)}
                        {profile && (
                          <>
                            <div className="flex gap-2">
                              <input type="text" value={displayName} maxLength={50} placeholder="اسم العرض"
                                onChange={(e) => setDisplayName(e.target.value)} className="flex-1 min-w-0" />
                              <button type="button" onClick={saveDisplayName}
                                className="px-4 py-2 rounded-full font-black bg-[#22C55E] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">احفظ الاسم</button>
                            </div>
                            <p className="text-xs text-text-secondary font-bold">
                              اسم المستخدم @{profile.username} ثابت للدخول
                              {profile.created_at ? <> · انضممت {new Date(profile.created_at * 1000).toLocaleDateString('ar-SA')}</> : null}
                              {profile.last_login ? <> · آخر دخول {new Date(profile.last_login * 1000).toLocaleDateString('ar-SA')}</> : null}
                              <> · أصدقاؤك {friends.length}</>
                            </p>
                            <div className="grid grid-cols-2 gap-2 text-center">
                              {([['mazad', '🔨 مزاد المحنكين'], ['picture', '🖼️ تحدي الصور'], ['takhmeen', '🧩 تخمين الصور'], ['fannia', '🎨 حصة الفنية']] as const).map(([g, label]) => {
                                const st = profile.stats?.[g] || { played: 0, wins: 0, points: 0 }
                                return (
                                  <div key={g} className="rounded-2xl bg-white border-[3px] border-[#06122E] p-2 text-[#0B1E4B]">
                                    <p className="font-black text-sm">{label}</p>
                                    <p className="text-xs font-bold">لعب {st.played} · فوز {st.wins} · نقاط {st.points}</p>
                                  </div>
                                )
                              })}
                            </div>
                          </>
                        )}
                        {inviteMsg && <p className="text-xs font-black text-green-600">{inviteMsg}</p>}
                        <button type="button" onClick={() => { handleLogout(); setShowProfile(false) }}
                          className="w-full py-2.5 rounded-full font-black bg-white text-[#BE185D] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">خروج</button>
                      </div>
                      <button
                        type="button"
                        onClick={handleResetProfile}
                        className="w-full mt-2 flex items-center justify-center gap-2 text-sm text-status-error border border-status-error/30 hover:bg-status-error/10 rounded-lg py-2 transition-colors cursor-pointer"
                      >
                        <LogOut size={14} /> امسح بياناتي
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* الواجهة الرئيسية: لعبتان بنفس الحساب والأصدقاء، ظاهرة دائمًا */}
      {(
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-center mb-5">
            <div className="space-y-3">
              <h2 className="text-3xl sm:text-5xl font-black leading-tight">جلستك تبدأ من هنا،<br />اختر لعبتك يا {player1Id || 'بطل'} ☕</h2>
              <p className="font-bold text-white/85">أربع ألعاب بحساب واحد وأصدقاء واحدين: زايد، اسأل، خمّن، وارسم.</p>
              <div className="flex flex-wrap gap-2">
                <a href="#session" className="px-6 py-3.5 min-h-[44px] rounded-full font-black text-lg bg-[#FF6B35] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">☕ ابدأ جلسة</a>
                <a href="#session" className="px-6 py-3.5 min-h-[44px] rounded-full font-black text-lg bg-white text-[#0B1E4B] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">🔑 عندي كود</a>
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="وش نيتك اليوم">
                {[['group', '👥 جمعة كبيرة'], ['duo', '🤝 أنا وصديق'], ['solo', '🧑 لحالي']].map(([v, l]) => (
                  <button key={v} type="button" onClick={() => setIntent(intent === v ? '' : v)}
                    className={`px-4 py-2 min-h-[44px] rounded-full font-black border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] ${intent === v ? 'bg-[#FFC800] text-[#0B1E4B]' : 'bg-white/15 text-white'}`}>{l}</button>
                ))}
              </div>
              {intent && <p className="font-black text-[#FFC800]">{intent === 'group' ? 'نبرز لك تخمين الصور وحصة الفنية للجمعة 👇' : intent === 'duo' ? 'نبرز لك المزاد وتحدي الصور وحصة الفنية 👇' : 'نبرز لك تخمين الصور الفردي وتحدي اليوم 👇'}</p>}
            </div>
            <div className="relative h-52 sm:h-64 motion-safe:animate-pulse" aria-hidden="true">
              {[['mazad', '#FFC800', '-rotate-6', 'right-0'], ['picture', '#FF4D8D', 'rotate-3', 'right-1/4'], ['takhmeen', '#22C55E', '-rotate-3', 'left-1/4'], ['fannia', '#7C3AED', 'rotate-6', 'left-0']].map(([icon, bg, rot, pos], i) => (
                <div key={i} className={`absolute top-${i % 2 ? '8' : '2'} ${pos} ${rot} w-28 h-40 sm:w-36 sm:h-52 rounded-3xl border-[3px] border-[#06122E] shadow-[0_8px_0_#06122E] flex items-center justify-center text-5xl sm:text-6xl`}
                  style={{ background: `repeating-linear-gradient(45deg, ${bg}, ${bg} 14px, rgba(255,255,255,.18) 14px, rgba(255,255,255,.18) 28px)` }}><GameArt kind={icon} size={96} /></div>
              ))}
            </div>
          </div>
          <h2 id="games" className="text-2xl sm:text-3xl font-black mb-4">🎮 ألعاب الجلسة</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className={`-rotate-1 rounded-3xl border-[3px] border-[#06122E] bg-[#FFC800] text-[#0B1E4B] shadow-[0_6px_0_#06122E] p-5 ${intent === 'duo' ? 'ring-8 ring-white/70 scale-[1.02]' : ''}`}>
              <div className="mb-2"><GameArt kind="mazad" size={68} /></div>
              <h3 className="text-2xl font-black">مزاد المحنكين</h3>
              <p className="font-bold mt-1">زايد على النجوم، القوة مخفية، والمحاكاة تحسمها.</p>
              <p className="text-xs font-black opacity-80 mt-1">لاعبان · ضد خويك أو البوت · ٩ جولات</p>
              <a href="/mazad" className="inline-block mt-3 px-5 py-3 min-h-[44px] rounded-full font-black bg-[#22C55E] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">العب المزاد</a>
            </div>
            <div className={`rotate-1 rounded-3xl border-[3px] border-[#06122E] bg-[#FF4D8D] text-white shadow-[0_6px_0_#06122E] p-5 ${intent === 'duo' ? 'ring-8 ring-white/70 scale-[1.02]' : ''}`}>
              <div className="mb-2"><GameArt kind="picture" size={68} /></div>
              <h3 className="text-2xl font-black">تحدي الصور</h3>
              <p className="font-bold mt-1">شوف صورة خصمك واسأله لين تخمن صورتك، والحكم يراقب الكذب.</p>
              <p className="text-xs font-black opacity-80 mt-1">لاعبان · أسئلة وتخمين · حكم يراقب الصدق</p>
              <button type="button" onClick={() => router.push('/picture')}
                className="mt-3 px-5 py-3 min-h-[44px] rounded-full font-black bg-white text-[#0B1E4B] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 cursor-pointer">العب تحدي الصور</button>
            </div>
            <div className={`-rotate-1 rounded-3xl border-[3px] border-[#06122E] bg-[#22C55E] text-white shadow-[0_6px_0_#06122E] p-5 ${intent !== '' ? 'ring-8 ring-white/70 scale-[1.02]' : ''}`}>
              <div className="mb-2"><GameArt kind="takhmeen" size={68} /></div>
              <h3 className="text-2xl font-black">تخمين الصور</h3>
              <p className="font-bold mt-1">عناصر بينها +، ادمج أصواتها تطلع الكلمة. جماعي وفردي.</p>
              <p className="text-xs font-black opacity-80 mt-1">فردي أو فريقين · تلميحات تنقص النقاط</p>
              <button type="button" onClick={() => router.push('/takhmeen')}
                className="mt-3 px-5 py-3 min-h-[44px] rounded-full font-black bg-white text-[#0B1E4B] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 cursor-pointer">العب تخمين الصور</button>
            </div>
            <div className={`rotate-1 rounded-3xl border-[3px] border-[#06122E] bg-[#7C3AED] text-white shadow-[0_6px_0_#06122E] p-5 ${intent === 'group' || intent === 'duo' ? 'ring-8 ring-white/70 scale-[1.02]' : ''}`}>
              <div className="mb-2"><GameArt kind="fannia" size={68} /></div>
              <h3 className="text-2xl font-black">حصة الفنية</h3>
              <p className="font-bold mt-1">اختر كلمة من أربع وارسمها، وخويك يكتب التقريبي.</p>
              <p className="text-xs font-black opacity-80 mt-1">لاعبان · رسم مباشر · ٦ جولات</p>
              <button type="button" onClick={() => router.push('/fannia')}
                className="mt-3 px-5 py-3 min-h-[44px] rounded-full font-black bg-white text-[#0B1E4B] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 cursor-pointer">العب حصة الفنية</button>
            </div>
            <div className={`-rotate-1 rounded-3xl border-[3px] border-[#06122E] bg-[#111827] text-white shadow-[0_6px_0_#06122E] p-5 ${intent === 'group' ? 'ring-8 ring-white/70 scale-[1.02]' : ''}`}>
              <div className="mb-2"><GameArt kind="imposter" size={68} /></div>
              <h3 className="text-2xl font-black">مين المحتال؟</h3>
              <p className="font-bold mt-1">الكل يعرف الكلمة السرية إلا محتال توصله كلمة قريبة. لمّحوا وصوّتوا واكشفوه!</p>
              <p className="text-xs font-black opacity-80 mt-1">٣-٨ لاعبين · شاشة وحدة أو أونلاين أو بوتات · جولة انتقام</p>
              <button type="button" onClick={() => router.push('/imposter')}
                className="mt-3 px-5 py-3 min-h-[44px] rounded-full font-black bg-[#FFC800] text-[#0B1E4B] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 cursor-pointer">العب مين المحتال؟</button>
            </div>
            <div className={`rotate-1 rounded-3xl border-[3px] border-[#06122E] bg-[#FFF6E9] text-[#17233B] shadow-[0_6px_0_#06122E] p-5 ${intent === 'group' ? 'ring-8 ring-white/70 scale-[1.02]' : ''}`}>
              <div className="mb-2"><GameArt kind="basta" size={68} /></div>
              <h3 className="text-2xl font-black">بسطة</h3>
              <p className="font-bold mt-1">حروف مع سعود وشنكرة وفيود: ألعاب الجمعات ورمضان، شاشة عرض وجوالات وبوتات.</p>
              <p className="text-xs font-black opacity-80 mt-1">٣ ألعاب · ضيف أو شلة أو جهاز واحد · كود وباركود</p>
              <button type="button" onClick={() => router.push('/basta')}
                className="mt-3 px-5 py-3 min-h-[44px] rounded-full font-black bg-[#0E7C7B] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 cursor-pointer">افتح بسطة</button>
            </div>
            <div className={`-rotate-1 rounded-3xl border-[3px] border-[#06122E] bg-[#FFF1D6] text-[#17233B] shadow-[0_6px_0_#06122E] p-5 ${intent === 'group' ? 'ring-8 ring-white/70 scale-[1.02]' : ''}`}>
              <div className="mb-2"><GameArt kind="tahneeka" size={68} /></div>
              <h3 className="text-2xl font-black">تحنيكة</h3>
              <p className="font-bold mt-1">فريقان يختاران ٥ فئات، أكبر ٦ إجابات، ونقاط معكوسة ١٠٠–٦٠٠.</p>
              <p className="text-xs font-black opacity-80 mt-1">فريقان · ٥ جولات · إجابة مميزة مضاعفة</p>
              <button type="button" onClick={() => router.push('/tahneeka')}
                className="mt-3 px-5 py-3 min-h-[44px] rounded-full font-black bg-[#C05621] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 cursor-pointer">العب تحنيكة</button>
            </div>
            <div className={`rotate-1 rounded-3xl border-[3px] border-[#06122E] bg-[#2A1230] text-white shadow-[0_6px_0_#06122E] p-5 ${intent === 'group' ? 'ring-8 ring-white/70 scale-[1.02]' : ''}`}>
              <div className="mb-2"><GameArt kind="baloot" size={68} /></div>
              <h3 className="text-2xl font-black">بلوت</h3>
              <p className="font-bold mt-1">صن وحكم وأشكل، مشاريع ودبل وسوا وقيد، نحو ١٥٢.</p>
              <p className="text-xs font-black opacity-80 mt-1">٤ لاعبين شركاء · بوتات أو أصدقاء · جولة سريعة</p>
              <button type="button" onClick={() => router.push('/baloot')}
                className="mt-3 px-5 py-3 min-h-[44px] rounded-full font-black bg-[#FFC93C] text-[#17233B] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 cursor-pointer">العب بلوت</button>
            </div>
          </div>

          {/* وش نلعب؟ + غرفة جلسة موحدة + يومي وصدارة */}
          <div className="mt-5 grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-3xl border-[3px] border-[#06122E] bg-white text-[#0B1E4B] shadow-[0_6px_0_#06122E] p-4 space-y-2">
              <p className="font-black text-lg">🤔 وش نلعب؟</p>
              <div className="flex flex-wrap gap-2">
                {[['solo', 'لحالي'], ['duo', 'أنا وخويي'], ['group', 'شلة']].map(([v, l]) => (
                  <button key={v} type="button" onClick={() => setPicker({ ...picker, players: v })}
                    className={`px-3 py-1.5 rounded-full font-black border-[3px] border-[#06122E] ${picker.players === v ? 'bg-[#FFC800]' : 'bg-white'}`}>{l}</button>
                ))}
                {[['fast', 'سريع'], ['think', 'تفكير'], ['fun', 'ضحك']].map(([v, l]) => (
                  <button key={v} type="button" onClick={() => setPicker({ ...picker, mood: v })}
                    className={`px-3 py-1.5 rounded-full font-black border-[3px] border-[#06122E] ${picker.mood === v ? 'bg-[#22C55E] text-white' : 'bg-white'}`}>{l}</button>
                ))}
              </div>
              {picker.players && picker.mood && (() => {
                const rec = picker.players === 'solo' ? ['تخمين الصور', '/takhmeen']
                  : picker.mood === 'fun' ? ['حصة الفنية', '/fannia']
                  : picker.mood === 'think' ? ['تحدي الصور', '/picture'] : ['مزاد المحنكين', '/mazad']
                const all: [string, string][] = [['مزاد المحنكين', '/mazad'], ['تحدي الصور', '/picture'], ['تخمين الصور', '/takhmeen'], ['حصة الفنية', '/fannia'], ['مين المحتال؟', '/imposter'], ['بسطة', '/basta'], ['تحنيكة', '/tahneeka'], ['بلوت', '/baloot']]
                const recs = [rec as [string, string], ...all.filter((a) => a[1] !== rec[1])].slice(0, 3)
                return <div className="flex flex-wrap gap-2">{recs.map(([l, href], i) => (
                  <button key={href} type="button" onClick={() => router.push(href)}
                    className={`px-4 py-2 rounded-full font-black border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] ${i === 0 ? 'bg-[#FF4D8D] text-white' : 'bg-white'}`}>{i === 0 ? 'نرشح لك: ' : ''}{l} ▶️</button>
                ))}</div>
              })()}
              <button type="button" onClick={() => router.push(['/mazad', '/picture', '/takhmeen', '/fannia', '/imposter', '/basta', '/tahneeka', '/baloot'][Math.floor(Math.random() * 8)])}
                className="px-4 py-2 rounded-full font-black bg-[#7C3AED] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E]">🎲 عشوائي، فاجئني</button>
              <p className="text-xs font-bold">حسابك يحفظ نقاطك وأصدقاءك وبروفايلك.</p>
            </div>
            <div id="session" className="rounded-3xl border-[3px] border-[#06122E] bg-[#FFC800] text-[#0B1E4B] shadow-[0_6px_0_#06122E] p-4 space-y-2">
              <p className="font-black text-lg">☕ غرفة جلستنا</p>
              {sessionCode
                ? <><p className="font-black">كود جلستك: {sessionCode} — تنقّل بين الألعاب بنفس الاسم والأصدقاء</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img alt="QR الجلسة" className="w-28 h-28 rounded-2xl border-[3px] border-[#06122E] bg-white p-1"
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(typeof window !== 'undefined' ? window.location.origin + '/?session=' + sessionCode : sessionCode)}`} />
                    <div className="flex flex-wrap gap-2">
                      {[['المزاد', '/mazad'], ['تحدي الصور', '/picture'], ['تخمين الصور', '/takhmeen'], ['حصة الفنية', '/fannia'], ['المحتال', '/imposter'], ['بسطة', '/basta'], ['تحنيكة', '/tahneeka'], ['بلوت', '/baloot']].map(([l, href]) => (
                        <button key={href} type="button" onClick={() => router.push(href)}
                          className="px-3 py-1.5 rounded-full font-black bg-white border-[3px] border-[#06122E]">{l}</button>
                      ))}
                    </div></>
                : <button type="button" onClick={() => {
                    const c = Math.random().toString(36).slice(2, 7).toUpperCase()
                    setSessionCode(c); try { localStorage.setItem('hanka-session', c) } catch { /* */ }
                  }} className="px-4 py-2 rounded-full font-black bg-[#22C55E] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E]">ابدأ جلسة وخذ كودها</button>}
              <button id="daily" type="button" onClick={() => router.push('/takhmeen')}
                className="px-4 py-2 rounded-full font-black bg-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E]">📅 تحدي اليوم في تخمين الصور</button>
            </div>
            <div id="leaderboard" className="rounded-3xl border-[3px] border-[#06122E] bg-white text-[#0B1E4B] shadow-[0_6px_0_#06122E] p-4 space-y-1.5">
              <p className="font-black text-lg">🏆 صدارة جلسة حنكة</p>
              {leaderboard.length === 0 && <p className="font-bold text-sm">العب وسجّل نقاطك بحسابك وتطلع هنا.</p>}
              {leaderboard.slice(0, 5).map((r: any, i: number) => (
                <p key={i} className="font-black text-sm">{['🥇', '🥈', '🥉', '4️⃣', '5️⃣'][i]} {r.name} — {r.points} نقطة · فوز {r.wins}</p>
              ))}
            </div>
          </div>
        </section>
      )}


      {/* Footer with Developer Signature */}
      <footer className="bg-dark-bg border-t border-dark-card py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-center text-center sm:text-left gap-2">
            <p className="text-text-secondary text-sm">
              © 2026 جلسة حنكة. كل الحقوق محفوظة.
            </p>
            <p className="text-text-secondary text-sm">
              Developer: <span className="text-accent-terracotta font-semibold">Saud Yahya Al-Faifi</span> |{' '}
              <span className="text-accent-terracotta font-semibold">0535103986</span>
            </p>
          </div>
        </div>
      </footer>
      {chatFriend && chatFriendView && (
        <FriendChat me={player1Id.trim()} token={authToken} friend={chatFriendView}
          onClose={closeChat}
          onBlock={(name) => blockFriend(name)}
          onInvite={(name) => { closeChat(); inviteToRoom(name) }}
          onChallenge={(name) => { closeChat(); router.push(`/mazad?friend=${encodeURIComponent(name)}`) }}
          onPrivacy={() => { closeChat(); setShowFriends(true) }} />
      )}
    </main>
  )
}
