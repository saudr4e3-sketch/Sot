'use client'

import { useRouter } from 'next/navigation'
import { useState, useEffect, useRef } from 'react'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import {
  Trophy,
  Users,
  Zap,
  Gamepad2,
  ChevronDown,
  Sparkles,
  Crown,
  Dices,
  TrendingUp,
  LogOut,
  Star,
  Shield,
  Swords,
  Flame,
} from 'lucide-react'

interface LeaderboardEntry {
  rank: number
  name: string
  tag: string
  wins: number
  losses: number
  rating: number
  streak: number
  favoriteFormation: string
}

interface RuleCard {
  emoji: string
  title: string
  description: string
  icon: React.ReactNode
}

function generatePlayerTag(id: string): string {
  if (!id.trim()) return ''
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  }
  const tag = (hash % 90000) + 10000
  return `#${tag}`
}

function getInitials(id: string): string {
  if (!id.trim()) return '?'
  const parts = id.trim().split(/[\s_-]+/).filter(Boolean)
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

const LEADERBOARD_DATA: LeaderboardEntry[] = [
  { rank: 1, name: 'Al_Ghaith', tag: '#40217', wins: 312, losses: 58, rating: 2984, streak: 14, favoriteFormation: '4-3-3' },
  { rank: 2, name: 'Nasser_King', tag: '#77812', wins: 298, losses: 71, rating: 2911, streak: 6, favoriteFormation: '4-2-3-1' },
  { rank: 3, name: 'BidMaster_SA', tag: '#19934', wins: 275, losses: 64, rating: 2879, streak: 9, favoriteFormation: '3-5-2' },
  { rank: 4, name: 'FalconTactics', tag: '#58261', wins: 260, losses: 80, rating: 2802, streak: 3, favoriteFormation: '4-4-2' },
  { rank: 5, name: 'Riyadh_Manager', tag: '#63390', wins: 244, losses: 77, rating: 2755, streak: 5, favoriteFormation: '4-3-3' },
  { rank: 6, name: 'GoldenBoot_7', tag: '#12045', wins: 231, losses: 90, rating: 2688, streak: -2, favoriteFormation: '4-2-3-1' },
  { rank: 7, name: 'Sultan_Auctions', tag: '#88102', wins: 219, losses: 85, rating: 2643, streak: 4, favoriteFormation: '3-4-3' },
  { rank: 8, name: 'DesertHawk', tag: '#30456', wins: 205, losses: 93, rating: 2590, streak: -1, favoriteFormation: '5-3-2' },
  { rank: 9, name: 'MidfieldGeneral', tag: '#91723', wins: 198, losses: 101, rating: 2544, streak: 2, favoriteFormation: '4-3-3' },
  { rank: 10, name: 'Zaeem_FC', tag: '#25587', wins: 187, losses: 96, rating: 2501, streak: 7, favoriteFormation: '4-4-2' },
]

const RULES: RuleCard[] = [
  {
    emoji: '🏆',
    title: 'زايد واخطفهم',
    description: '٩ جولات بترتيب المراكز: حارس، مدافعين، وسط، مهاجمين، ومدرب واحد آخر جولة. ميزانيتك 150M، والخاسر يجيه بديل من نفس المركز بالحظ 🎲',
    icon: <Trophy size={28} className="text-accent-terracotta" />,
  },
  {
    emoji: '🎲',
    title: 'القوة مخفية 🙈',
    description: 'تشوف الاسم والصورة بس، وقوة اللاعب ما تنكشف إلا بصافرة نهاية المحاكاة. تعرف الكورة؟ ذي لعبتك.',
    icon: <Dices size={28} className="text-accent-terracotta" />,
  },
  {
    emoji: '⚽',
    title: 'المحاكاة تحسمها',
    description: 'بعد المزاد تنلعب مباراة كاملة ٤٥ ثانية بخط زمني وتعليق، والتعادل يروح لأشواط إضافية ثم بلنتيات 🎯',
    icon: <Swords size={28} className="text-accent-terracotta" />,
  },
  {
    emoji: '👑',
    title: 'مين المحنك؟',
    description: 'اللي يوازن بين السعر والقوة ويخطف المدرب الصح، هو اللي يضحك آخر المباراة.',
    icon: <Crown size={28} className="text-accent-terracotta" />,
  },
]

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

const LIVE_STATS = [
  { label: 'مزادات مكتملة', value: 184392, icon: <Trophy size={18} className="text-accent-terracotta" /> },
  { label: 'مدير مسجل', value: 52810, icon: <Users size={18} className="text-accent-terracotta" /> },
  { label: 'بطاقة أسطورية سُحبت', value: 27456, icon: <Star size={18} className="text-accent-terracotta" /> },
  { label: 'مباراة الآن', value: 341, icon: <Flame size={18} className="text-accent-terracotta" /> },
]

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://osm-fut-backend.onrender.com').replace(/\/+$/, '')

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
  const [chatMsgs, setChatMsgs] = useState<any[]>([])
  const [chatText, setChatText] = useState('')
  const [inviteMsg, setInviteMsg] = useState('')
  const [showFriends, setShowFriends] = useState(false)
  const [profile, setProfile] = useState<any>(null)
  const [displayName, setDisplayName] = useState('')
  const [picker, setPicker] = useState<{ players: string; mood: string }>({ players: '', mood: '' })
  const [leaderboard, setLeaderboard] = useState<any[]>([])
  const [sessionCode, setSessionCode] = useState('')

  const profileRef = useRef<HTMLDivElement>(null)
  const friendsRef = useRef<HTMLDivElement>(null)

  const player1Tag = generatePlayerTag(player1Id)
  const player2Tag = generatePlayerTag(player2Id)

  // حفظ اسم اللاعب: يرجع تلقائيًا عند بدء مباراة جديدة
  useEffect(() => {
    try {
      const saved = localStorage.getItem('mazad-player-name')
      if (saved) setPlayer1Id(saved)
      const savedOpp = localStorage.getItem('mazad-opponent-name')
      if (savedOpp) setPlayer2Id(savedOpp)
      const savedClub = localStorage.getItem('mzad-club')
      if (savedClub) setClub(JSON.parse(savedClub))
      if (localStorage.getItem('mzad-user')) setLoggedIn(true)
      const savedFriends = localStorage.getItem('mzad-friends')
      if (savedFriends) setFriends(JSON.parse(savedFriends))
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
              if (!d) return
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
      const invite = new URLSearchParams(window.location.search).get('friend')
      if (invite) {
        setFriendInput(invite)
        setInviteMsg(`وصلتك دعوة صداقة من ${invite} 👋 سجّل دخولك وأضفه من قائمة الأصدقاء`)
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
      if (!r.ok) throw new Error(j?.detail || 'فشل تسجيل الدخول')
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
    try { localStorage.removeItem('mzad-user'); localStorage.removeItem('mzad-token') } catch { /* */ }
    setLoggedIn(false); setAuthToken(''); setProfile(null)
  }
  // الأصدقاء: إضافة، دعوة، حضور، محادثة
  const addFriend = () => {
    const name = friendInput.trim()
    if (!name || name === player1Id.trim() || friends.includes(name)) return
    const next = [...friends, name]
    setFriends(next); setFriendInput('')
    try { localStorage.setItem('mzad-friends', JSON.stringify(next)) } catch { /* */ }
    syncProfile(club, next)
  }
  const removeFriend = (name: string) => {
    const next = friends.filter((x) => x !== name)
    setFriends(next)
    try { localStorage.setItem('mzad-friends', JSON.stringify(next)) } catch { /* */ }
    syncProfile(club, next)
    if (chatFriend === name) setChatFriend('')
  }
  const inviteLink = () => `${window.location.origin}/?friend=${encodeURIComponent(player1Id.trim())}`
  const copyInvite = async () => {
    if (!player1Id.trim()) { setError('سجّل دخولك أول عشان ترسل دعوة'); return }
    try { await navigator.clipboard.writeText(inviteLink()); setInviteMsg('اننسخ رابط دعوتك 📩 ارسله لخويك') }
    catch { setInviteMsg(`رابط دعوتك: ${inviteLink()}`) }
  }
  useEffect(() => {
    if (!loggedIn || !player1Id.trim()) return
    const beat = () => fetch(`${API_BASE}/presence`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: player1Id.trim() }),
    }).catch(() => null)
    beat()
    const t = setInterval(beat, 20000)
    return () => clearInterval(t)
  }, [loggedIn, player1Id])
  useEffect(() => {
    if (!friends.length) return
    const check = async () => {
      try {
        const r = await fetch(`${API_BASE}/presence?names=${encodeURIComponent(friends.join(','))}`)
        const j = await r.json(); setOnline(j?.data || {})
      } catch { /* */ }
    }
    check()
    const t = setInterval(check, 15000)
    return () => clearInterval(t)
  }, [friends])
  useEffect(() => {
    if (!chatFriend || !player1Id.trim()) return
    const load = async () => {
      try {
        const r = await fetch(`${API_BASE}/chat?me=${encodeURIComponent(player1Id.trim())}&friend=${encodeURIComponent(chatFriend)}`)
        const j = await r.json(); setChatMsgs(j?.data || [])
      } catch { /* */ }
    }
    load()
    const t = setInterval(load, 4000)
    return () => clearInterval(t)
  }, [chatFriend, player1Id])
  const sendChat = async () => {
    const text = chatText.trim()
    if (!text || !chatFriend) return
    setChatText('')
    try {
      await fetch(`${API_BASE}/chat`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sender: player1Id.trim(), recipient: chatFriend, text }),
      })
      const r = await fetch(`${API_BASE}/chat?me=${encodeURIComponent(player1Id.trim())}&friend=${encodeURIComponent(chatFriend)}`)
      const j = await r.json(); setChatMsgs(j?.data || [])
    } catch { /* */ }
  }

  const handleResetProfile = () => {
    try {
      localStorage.removeItem('mazad-player-name')
      localStorage.removeItem('mazad-opponent-name')
      localStorage.removeItem('mzad-user')
      localStorage.removeItem('mzad-club')
    } catch { /* */ }
    setPlayer1Id('')
    setPlayer2Id('')
    setClub(null)
    setLoggedIn(false)
    setError('')
    setShowProfile(false)
  }

  // خانة تسجيل الدخول أول ما يدخل الرابط، وبعد الدخول تظهر واجهة الألعاب
  if (!loggedIn) {
    return (
      <main className="min-h-screen bg-[#0B1E4B] text-white flex items-center justify-center p-4" dir="rtl">
        <div className="w-full max-w-md rounded-3xl border-[3px] border-[#06122E] bg-[#FFF8E8] text-[#0B1E4B] shadow-[0_8px_0_#06122E] p-6 space-y-4 -rotate-1">
          <div className="text-center space-y-1">
            <p className="text-6xl">☕</p>
            <h1 className="text-4xl font-black">جلسة حنكة</h1>
            <p className="font-bold text-[#475569]">سجّل دخولك وتظهر لك الألعاب والبروفايل والأصدقاء</p>
          </div>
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
          <p className="text-center text-xs font-bold text-[#475569]">حساب واحد ثابت لكل الألعاب: مزاد المحنكين · تحدي الصور · تخمين الصور · حصة الفنية</p>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-dark-bg">
      {/* Header */}
      <header className="bg-dark-bg-alt border-b border-dark-card sticky top-0 z-50 backdrop-blur supports-[backdrop-filter]:bg-dark-bg-alt/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="text-4xl animate-bounce">⚽</div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-text-primary tracking-tight">
                  جلسة حنكة ☕
                </h1>
                <p className="text-xs sm:text-sm text-text-secondary">مزاد لاعبين ومحاكاة مباراة… مين المحنك؟</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-text-secondary bg-dark-card px-3 py-1.5 rounded-full border border-dark-card">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-terracotta opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-accent-terracotta"></span>
                </span>
                v1.2.0 · Live
              </div>

              {/* الأصدقاء: فوق يسار بجانب الشعار، سهم يفتح البحث والمضافين */}
              <div className="relative" ref={friendsRef}>
                <button
                  type="button"
                  onClick={() => setShowFriends((v) => !v)}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-full font-black bg-[#FF4D8D] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 cursor-pointer"
                >
                  👥 الأصدقاء
                  <ChevronDown size={16} className={`transition-transform ${showFriends ? 'rotate-180' : ''}`} />
                </button>

                {showFriends && (
                  <div className="absolute left-0 mt-3 w-80 max-w-[92vw] bg-dark-bg-alt border-[3px] border-[#06122E] rounded-3xl shadow-2xl shadow-black/40 overflow-hidden z-50 p-3 space-y-2">
                    {/* البحث وبجانبه الدعوة */}
                    <div className="flex gap-2">
                      <input type="text" placeholder="🔍 ابحث أو اكتب اسم صديقك" value={friendInput} maxLength={50}
                        onChange={(e) => setFriendInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') addFriend() }} className="flex-1 min-w-0" />
                      <button type="button" onClick={addFriend} className="px-3 py-2 rounded-full font-black bg-[#22C55E] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">أضف</button>
                      <button type="button" onClick={copyInvite} className="px-3 py-2 rounded-full font-black bg-[#FF4D8D] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">📩 دعوة</button>
                    </div>
                    {inviteMsg && <p className="text-xs font-black text-green-600">{inviteMsg}</p>}

                    {/* المضافون تحت البحث: اضغط اللاعب تظهر المحادثة */}
                    <div className="space-y-1.5 max-h-64 overflow-y-auto">
                      {friends.length === 0 && <p className="text-xs text-text-secondary font-bold py-1">ما عندك أصدقاء بعد، ابحث عن خويك وأضفه أو ارسل له الدعوة</p>}
                      {friends
                        .filter((name) => !friendInput.trim() || name.includes(friendInput.trim()))
                        .map((name) => (
                        <div key={name} className={`flex items-center gap-2 rounded-2xl px-3 py-2 border-[3px] border-[#06122E] ${chatFriend === name ? 'bg-[#FFC800]' : 'bg-white'}`}>
                          <button type="button" onClick={() => setChatFriend(chatFriend === name ? '' : name)}
                            className="flex items-center gap-2 flex-1 min-w-0 text-right cursor-pointer">
                            <span className={`w-3 h-3 rounded-full flex-shrink-0 ${online[name] ? 'bg-green-500' : 'bg-gray-300'}`} />
                            <span className="flex-1 font-black text-[#0B1E4B] truncate">{name}</span>
                            <span className="text-[11px] font-black text-[#475569] flex-shrink-0">{online[name] ? 'أونلاين 🟢' : 'أوفلاين ⚪'}</span>
                          </button>
                          <button type="button" title={`تحدَّ ${name}`}
                            onClick={() => { setShowFriends(false); router.push(`/mazad?friend=${encodeURIComponent(name)}`) }}
                            className="px-2.5 py-1 rounded-full font-black bg-[#22C55E] text-white border-2 border-[#06122E] active:scale-95 flex-shrink-0">⚔️</button>
                          <button type="button" onClick={() => removeFriend(name)} className="font-black text-[#BE185D] px-0.5 flex-shrink-0" aria-label={`حذف ${name}`}>✕</button>
                        </div>
                      ))}
                      {friends.length > 0 && friendInput.trim() &&
                        !friends.some((name) => name.includes(friendInput.trim())) && (
                        <p className="text-xs text-text-secondary font-bold py-1">ما لقينا «{friendInput.trim()}» عند المضافين، اضغط أضف لإضافته</p>
                      )}
                    </div>

                    {/* المحادثة تظهر عند الضغط على اللاعب */}
                    {chatFriend && (
                      <div className="rounded-2xl bg-white border-[3px] border-[#06122E] p-3 space-y-2">
                        <p className="font-black text-[#0B1E4B]">💬 محادثتك مع {chatFriend}</p>
                        <div className="max-h-48 overflow-y-auto space-y-1.5">
                          {chatMsgs.length === 0 && <p className="text-xs font-bold text-[#475569]">ابدأ المحادثة، قول هلا 👋</p>}
                          {chatMsgs.map((m: any, i: number) => (
                            <p key={i} className={`font-bold text-sm rounded-2xl px-3 py-1.5 w-fit max-w-[85%] ${m.from === player1Id.trim() ? 'bg-[#22C55E] text-white mr-auto' : 'bg-[#E2E8F0] text-[#0B1E4B]'}`}>
                              {m.text}
                            </p>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <input type="text" placeholder="اكتب رسالتك…" value={chatText} maxLength={300}
                            onChange={(e) => setChatText(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') sendChat() }} className="flex-1 min-w-0" />
                          <button type="button" onClick={sendChat} className="px-4 py-2 rounded-full font-black bg-[#FFC800] text-[#0B1E4B] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">ارسال</button>
                        </div>
                      </div>
                    )}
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
                  <div className="absolute right-0 mt-3 w-72 bg-dark-bg-alt border border-dark-card rounded-2xl shadow-2xl shadow-black/40 overflow-hidden z-50">
                    <div className="bg-gradient-to-br from-accent-terracotta/20 to-transparent p-5 border-b border-dark-card">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-full flex items-center justify-center font-bold text-lg bg-gradient-to-br from-accent-terracotta to-[#7a3b2e] text-white border-2 border-accent-terracotta shadow-lg shadow-accent-terracotta/30">
                          {getInitials(player1Id)}
                        </div>
                        <div>
                          <p className="font-bold text-text-primary leading-tight">
                            {player1Id.trim() || 'ضيف'}
                          </p>
                          <p className="text-xs text-accent-terracotta font-mono font-semibold">
                            {player1Tag || 'اكتب اسمك ويطلع لك رقمك'}
                          </p>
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
                          <TrendingUp size={14} /> التصنيف
                        </span>
                        <span className="text-text-primary font-semibold">
                          {player1Id.trim() ? '1000 (مبدئي)' : '—'}
                        </span>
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
          <h2 className="text-2xl sm:text-3xl font-black mb-4">☕ جلسة حنكة — اختر لعبتك يا {player1Id || 'بطل'}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="-rotate-1 rounded-3xl border-[3px] border-[#06122E] bg-[#FFC800] text-[#0B1E4B] shadow-[0_6px_0_#06122E] p-5">
              <p className="text-4xl mb-2">🔨⚽</p>
              <h3 className="text-2xl font-black">مزاد المحنكين</h3>
              <p className="font-bold mt-1">زايد على النجوم، القوة مخفية، والمحاكاة تحسمها.</p>
              <a href="/mazad" className="inline-block mt-3 px-5 py-2.5 rounded-full font-black bg-[#22C55E] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">العب المزاد</a>
            </div>
            <div className="rotate-1 rounded-3xl border-[3px] border-[#06122E] bg-[#FF4D8D] text-white shadow-[0_6px_0_#06122E] p-5">
              <p className="text-4xl mb-2">🖼️❓</p>
              <h3 className="text-2xl font-black">تحدي الصور</h3>
              <p className="font-bold mt-1">شوف صورة خصمك واسأله لين تخمن صورتك، والحكم يراقب الكذب.</p>
              <button type="button" onClick={() => router.push('/picture')}
                className="mt-3 px-5 py-2.5 rounded-full font-black bg-white text-[#0B1E4B] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 cursor-pointer">العب تحدي الصور</button>
            </div>
            <div className="-rotate-1 rounded-3xl border-[3px] border-[#06122E] bg-[#22C55E] text-white shadow-[0_6px_0_#06122E] p-5">
              <p className="text-4xl mb-2">🧩➕</p>
              <h3 className="text-2xl font-black">تخمين الصور</h3>
              <p className="font-bold mt-1">عناصر بينها +، ادمج أصواتها تطلع الكلمة. جماعي وفردي.</p>
              <button type="button" onClick={() => router.push('/takhmeen')}
                className="mt-3 px-5 py-2.5 rounded-full font-black bg-white text-[#0B1E4B] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 cursor-pointer">العب تخمين الصور</button>
            </div>
            <div className="rotate-1 rounded-3xl border-[3px] border-[#06122E] bg-[#7C3AED] text-white shadow-[0_6px_0_#06122E] p-5">
              <p className="text-4xl mb-2">🎨🖌️</p>
              <h3 className="text-2xl font-black">حصة الفنية</h3>
              <p className="font-bold mt-1">اختر كلمة من أربع وارسمها، وخويك يكتب التقريبي.</p>
              <button type="button" onClick={() => router.push('/fannia')}
                className="mt-3 px-5 py-2.5 rounded-full font-black bg-white text-[#0B1E4B] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 cursor-pointer">العب حصة الفنية</button>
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
                const all: [string, string][] = [['مزاد المحنكين', '/mazad'], ['تحدي الصور', '/picture'], ['تخمين الصور', '/takhmeen'], ['حصة الفنية', '/fannia']]
                const recs = [rec as [string, string], ...all.filter((a) => a[1] !== rec[1])].slice(0, 3)
                return <div className="flex flex-wrap gap-2">{recs.map(([l, href], i) => (
                  <button key={href} type="button" onClick={() => router.push(href)}
                    className={`px-4 py-2 rounded-full font-black border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] ${i === 0 ? 'bg-[#FF4D8D] text-white' : 'bg-white'}`}>{i === 0 ? 'نرشح لك: ' : ''}{l} ▶️</button>
                ))}</div>
              })()}
              <button type="button" onClick={() => router.push(['/mazad', '/picture', '/takhmeen', '/fannia'][Math.floor(Math.random() * 4)])}
                className="px-4 py-2 rounded-full font-black bg-[#7C3AED] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E]">🎲 عشوائي، فاجئني</button>
              <p className="text-xs font-bold">حسابك يحفظ نقاطك وأصدقاءك وبروفايلك.</p>
            </div>
            <div className="rounded-3xl border-[3px] border-[#06122E] bg-[#FFC800] text-[#0B1E4B] shadow-[0_6px_0_#06122E] p-4 space-y-2">
              <p className="font-black text-lg">☕ غرفة جلستنا</p>
              {sessionCode
                ? <><p className="font-black">كود جلستك: {sessionCode} — تنقّل بين الألعاب بنفس الاسم والأصدقاء</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img alt="QR الجلسة" className="w-28 h-28 rounded-2xl border-[3px] border-[#06122E] bg-white p-1"
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(typeof window !== 'undefined' ? window.location.origin + '/?session=' + sessionCode : sessionCode)}`} />
                    <div className="flex flex-wrap gap-2">
                      {[['المزاد', '/mazad'], ['تحدي الصور', '/picture'], ['تخمين الصور', '/takhmeen'], ['حصة الفنية', '/fannia']].map(([l, href]) => (
                        <button key={href} type="button" onClick={() => router.push(href)}
                          className="px-3 py-1.5 rounded-full font-black bg-white border-[3px] border-[#06122E]">{l}</button>
                      ))}
                    </div></>
                : <button type="button" onClick={() => {
                    const c = Math.random().toString(36).slice(2, 7).toUpperCase()
                    setSessionCode(c); try { localStorage.setItem('hanka-session', c) } catch { /* */ }
                  }} className="px-4 py-2 rounded-full font-black bg-[#22C55E] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E]">ابدأ جلسة وخذ كودها</button>}
              <button type="button" onClick={() => router.push('/takhmeen')}
                className="px-4 py-2 rounded-full font-black bg-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E]">📅 تحدي اليوم في تخمين الصور</button>
            </div>
            <div className="rounded-3xl border-[3px] border-[#06122E] bg-white text-[#0B1E4B] shadow-[0_6px_0_#06122E] p-4 space-y-1.5">
              <p className="font-black text-lg">🏆 صدارة جلسة حنكة</p>
              {leaderboard.length === 0 && <p className="font-bold text-sm">العب وسجّل نقاطك بحسابك وتطلع هنا.</p>}
              {leaderboard.slice(0, 5).map((r: any, i: number) => (
                <p key={i} className="font-black text-sm">{['🥇', '🥈', '🥉', '4️⃣', '5️⃣'][i]} {r.name} — {r.points} نقطة · فوز {r.wins}</p>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Hero Section */}
      <section id="mazad-start" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          {/* Left - Game Info */}
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 bg-accent-terracotta/10 border border-accent-terracotta/30 text-accent-terracotta text-xs font-semibold px-3 py-1.5 rounded-full">
              <Sparkles size={14} />
              يلا يا محنك، المزاد ناطرك 🔥
            </div>

            <div>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4 text-text-primary leading-tight">
                زايد، اخطف النجوم، <span className="text-accent-terracotta">وخلّ المحاكاة تحسمها!</span>
              </h2>
              <p className="text-text-secondary text-base sm:text-lg leading-relaxed">
                لعبة مزاد 1 ضد 1: كل جولة يطلع لاعب، تزايد عليه بميزانيتك، والقوة مخفية عنك وعن خصمك. وبعد ما تخلص التشكيلتين، تنلعب مباراة محاكاة كاملة وتنكشف كل شي!
              </p>
            </div>

            {/* بطاقات مائلة ملونة بروح اللعبة */}
            <div className="flex flex-wrap gap-3 py-1">
              <span className="inline-block -rotate-3 rounded-2xl border-[3px] border-[#06122E] bg-[#FFC800] text-[#0B1E4B] font-black px-4 py-2 shadow-[0_5px_0_#06122E]">🔨 زايد بذكاء</span>
              <span className="inline-block rotate-2 rounded-2xl border-[3px] border-[#06122E] bg-[#FF4D8D] text-white font-black px-4 py-2 shadow-[0_5px_0_#06122E]">🙈 القوة مخفية</span>
              <span className="inline-block -rotate-2 rounded-2xl border-[3px] border-[#06122E] bg-[#22C55E] text-white font-black px-4 py-2 shadow-[0_5px_0_#06122E]">⚽ المحاكاة تحسمها</span>
            </div>

            {/* Features */}
            <div className="space-y-3">
              <div className="flex gap-3 items-start">
                <Zap className="text-accent-terracotta mt-1 flex-shrink-0" size={20} />
                <div>
                  <h3 className="font-semibold text-text-primary">مزاد سريع وحماسي</h3>
                  <p className="text-sm text-text-secondary">أزرار +1 و+5 و+10 وانسحاب، وخلاص. ما فيه تعقيد</p>
                </div>
              </div>
              <div className="flex gap-3 items-start">
                <Users className="text-accent-terracotta mt-1 flex-shrink-0" size={20} />
                <div>
                  <h3 className="font-semibold text-text-primary">ضد خويك أو البوت</h3>
                  <p className="text-sm text-text-secondary">تحدَّ صديقك بنفس الغرفة، أو جرّب حظك ضد بوت يفكر ويحسبها</p>
                </div>
              </div>
              <div className="flex gap-3 items-start">
                <Trophy className="text-accent-terracotta mt-1 flex-shrink-0" size={20} />
                <div>
                  <h3 className="font-semibold text-text-primary">المدرب يفرق</h3>
                  <p className="text-sm text-text-secondary">لا تنسَ المدرب، جولته وحدة آخر المزاد وتكتيكه يفرق بالمباراة</p>
                </div>
              </div>
            </div>

            {/* Live Stats Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {LIVE_STATS.map((stat) => (
                <div
                  key={stat.label}
                  className="bg-dark-bg-alt border border-dark-card rounded-xl p-3 text-center hover:border-accent-terracotta/40 transition-colors"
                >
                  <div className="flex justify-center mb-1">{stat.icon}</div>
                  <p className="font-bold text-text-primary text-sm sm:text-base">
                    {stat.value.toLocaleString('en-US')}
                  </p>
                  <p className="text-[10px] sm:text-xs text-text-secondary">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right - Game Start Card */}
          <Card className="p-6 sm:p-8 border border-dark-card relative overflow-hidden">
            <div className="absolute -top-16 -right-16 w-40 h-40 bg-accent-terracotta/10 rounded-full blur-3xl pointer-events-none"></div>

            <div className="flex items-center gap-2 mb-6 relative">
              <Gamepad2 className="text-accent-terracotta" size={24} />
              <h3 className="text-2xl font-bold text-text-primary">حسابك في جلسة حنكة ☕</h3>
            </div>

            <div className="space-y-4 relative">
              {error && (
                <div className="p-3 rounded-btn bg-status-error/10 border border-status-error">
                  <p className="text-sm text-status-error">{error}</p>
                </div>
              )}

              {/* تسجيل دخول بسيط + شعار فريقك أفاتار */}
              <div className="rounded-2xl bg-dark-bg-alt border border-dark-card p-4 space-y-3">
                <div className="flex items-center gap-3">
                  {club?.logo
                    ? <img src={club.logo} alt={club.name} className="w-14 h-14 object-contain rounded-2xl bg-white p-1"
                        onError={(e: any) => { e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(club.name)}&background=0B2A5B&color=FFF8E8&bold=true` }} />
                    : <div className="w-14 h-14 rounded-2xl bg-dark-card flex items-center justify-center text-2xl">🛡️</div>}
                  <div className="flex-1">
                    <p className="font-black">{loggedIn ? `أهلًا ${player1Id || 'يا بطل'} 👋` : 'سجّل دخولك ببساطة'}</p>
                    <p className="text-xs text-text-secondary">{club ? `فريقك: ${club.name}` : 'اختر شعار فريقك أفاتارًا لك'} · حسابك ثابت وبياناتك ترجع لك من أي جهاز</p>
                  </div>
                </div>
                {!loggedIn && (
                  <input type="text" placeholder="اسم المستخدم 👤" value={player1Id} autoComplete="username"
                    onChange={(e) => setPlayer1Id(e.target.value)} className="w-full" maxLength={50} />
                )}
                {!loggedIn && (
                  <input type="password" placeholder="كلمة المرور 🔑" value={password} autoComplete="current-password"
                    onChange={(e) => setPassword(e.target.value)} className="w-full" maxLength={64} />
                )}
                {inviteMsg && <p className="text-xs font-black text-green-600">{inviteMsg}</p>}
                <div className="flex gap-2">
                  <button type="button" onClick={() => setShowClubs((v) => !v)}
                    className="flex-1 py-2.5 rounded-full font-black bg-[#FFC800] text-[#0B1E4B] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">
                    {showClubs ? 'سكّر الشعارات' : '🛡️ اختر شعار فريقك'}
                  </button>
                  {loggedIn
                    ? <button type="button" onClick={handleLogout} className="px-5 py-2.5 rounded-full font-black bg-white text-[#BE185D] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">خروج</button>
                    : <>
                        <button type="button" onClick={handleLogin} className="px-5 py-2.5 rounded-full font-black bg-[#22C55E] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">دخول ✅</button>
                        <button type="button" onClick={handleRegister} className="px-5 py-2.5 rounded-full font-black bg-white text-[#0B1E4B] border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">حساب جديد</button>
                      </>}
                </div>
                {showClubs && (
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
                )}
              </div>

              {loggedIn && profile && (
                <div className="rounded-2xl bg-dark-bg-alt border border-dark-card p-4 space-y-3">
                  <p className="font-black text-lg">👤 بروفايلك يا {profile.display_name || player1Id}</p>
                  <div className="flex gap-2">
                    <input type="text" value={displayName} maxLength={50} placeholder="اسم العرض"
                      onChange={(e) => setDisplayName(e.target.value)} className="flex-1 min-w-0" />
                    <button type="button" onClick={saveDisplayName}
                      className="px-4 py-2 rounded-full font-black bg-[#22C55E] text-white border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5">احفظ الاسم</button>
                  </div>
                  <p className="text-xs text-text-secondary font-bold">
                    اسم المستخدم @{profile.username} ثابت للدخول · الشعار من زر «اختر شعار فريقك» فوق
                    {profile.created_at ? <> · انضممت {new Date(profile.created_at * 1000).toLocaleDateString('ar-SA')}</> : null}
                    {profile.last_login ? <> · آخر دخول {new Date(profile.last_login * 1000).toLocaleDateString('ar-SA')}</> : null}
                    <> · أصدقاؤك {friends.length}</>
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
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
                  <p className="text-[11px] text-text-secondary font-bold">بياناتك تنحفظ بحسابك وترجع من أي جهاز، والحفظ حاليًا على تخزين الخادم المؤقت لين يرتبط التخزين الدائم.</p>
                </div>
              )}

              <p className="font-black text-center">بدء اللعب داخل كل لعبة فوق ☕ اختر لعبتك وادعُ خويك من أصدقائك</p>
            </div>
          </Card>
        </div>
      </section>

      {/* Game Rules Section */}
      <section className="bg-dark-bg-alt border-y border-dark-card py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl sm:text-3xl font-bold mb-8 text-text-primary">وش السالفة؟ كذا تلعبها 👇</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {RULES.map((rule) => (
              <Card
                key={rule.title}
                className="p-6 hover:border-accent-terracotta/40 hover:-translate-y-1 transition-all duration-200"
              >
                <div className="text-4xl mb-3">{rule.emoji}</div>
                <h3 className="font-bold text-text-primary mb-2">{rule.title}</h3>
                <p className="text-sm text-text-secondary leading-relaxed">{rule.description}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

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
    </main>
  )
}
