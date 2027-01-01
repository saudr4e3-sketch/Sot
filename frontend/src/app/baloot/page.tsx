'use client'
import { ensureGuestName, currentIdentity } from '@/lib/identity'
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

// ورق تقليدي كامل مرسوم أصلًا: نقاط بمواضعها الصحيحة ووجوه J/Q/K بإطار، كما ورق البلوت الحقيقي
const PIP_POS: any = {
  '7': [[32,26],[68,26],[50,44],[32,62],[68,62],[32,98],[68,98]],
  '8': [[32,26],[68,26],[50,44],[32,62],[68,62],[50,80],[32,98],[68,98]],
  '9': [[32,24],[68,24],[32,48],[68,48],[50,70],[32,92],[68,92],[32,116],[68,116]],
  '10': [[32,22],[68,22],[50,38],[32,54],[68,54],[32,86],[68,86],[50,102],[32,118],[68,118]],
}

// أشكال الأنواع مرسومة مسارات أصلية، لا تعتمد خط الجهاز
function SuitShape({ suit, x, y, s = 1, fill, flip }: any) {
  const paths: any = {
    '♥': 'M0 9 C-7 3 -11 -1 -11 -5.5 A5.5 5.5 0 0 1 0 -8 A5.5 5.5 0 0 1 11 -5.5 C11 -1 7 3 0 9Z',
    '♦': 'M0 -11 L7.5 0 L0 11 L-7.5 0Z',
    '♠': 'M0 -11 C6 -4 11 0 11 4.5 A5.5 5.5 0 0 1 1.8 7.5 L3.4 11 L-3.4 11 L-1.8 7.5 A5.5 5.5 0 0 1 -11 4.5 C-11 0 -6 -4 0 -11Z',
    '♣': 'M0 -11 A5.2 5.2 0 1 1 -0.01 -11 M-6.5 -1 A5.2 5.2 0 1 1 -6.51 -1 M6.5 -1 A5.2 5.2 0 1 1 6.49 -1 M-1.8 3 L1.8 3 L3.4 11 L-3.4 11Z',
  }
  if (suit === '♣') return (
    <g fill={fill} transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${flip ? -s : s})`}>
      <circle cx="0" cy="-5.5" r="5.2" /><circle cx="-6" cy="1.5" r="5.2" /><circle cx="6" cy="1.5" r="5.2" />
      <path d="M-1.8 3 L1.8 3 L3.4 11 L-3.4 11Z" />
    </g>
  )
  return <path d={paths[suit]} fill={fill} transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${flip ? -s : s})`} />
}

function FaceFigure({ rank, suit, ink }: any) {
  const pal: any = {
    K: { robe: '#1D4ED8', robe2: '#B91C1C', trim: '#F5C542', hat: '#F5C542' },
    Q: { robe: '#BE185D', robe2: '#0F766E', trim: '#FDE68A', hat: '#F5C542' },
    J: { robe: '#15803D', robe2: '#1E40AF', trim: '#FDE68A', hat: '#B91C1C' },
  }
  const c = pal[rank]
  const half = (
    <g>
      <path d="M28 70 L34 52 Q50 44 66 52 L72 70 Z" fill={c.robe} stroke="#17233B" strokeWidth="1.6" />
      <path d="M50 48 L72 70 L58 70 L42 52 Z" fill={c.robe2} opacity="0.92" />
      <path d="M34 52 L50 70 L66 52" fill="none" stroke={c.trim} strokeWidth="2.4" />
      <circle cx="38" cy="63" r="2" fill={c.trim} /><circle cx="62" cy="63" r="2" fill={c.trim} />
      <circle cx="50" cy="60" r="6.5" fill="#FFFDF6" stroke="#17233B" strokeWidth="1.4" />
      <SuitShape suit={suit} x={50} y={60} s={0.42} fill={ink} />
      {rank === 'Q' && <path d="M39 34 Q36 52 42 54 L44 40 M61 34 Q64 52 58 54 L56 40" fill="#7C2D12" stroke="#17233B" strokeWidth="1.2" />}
      <ellipse cx="50" cy="38" rx="10" ry="11" fill="#F2C49B" stroke="#17233B" strokeWidth="1.5" />
      <circle cx="46" cy="37" r="1.3" fill="#17233B" /><circle cx="54" cy="37" r="1.3" fill="#17233B" />
      <path d="M50 38 L49 42 L51 42" fill="none" stroke="#17233B" strokeWidth="1.1" />
      {rank === 'K' && <path d="M41 43 Q50 58 59 43 Q57 52 50 53 Q43 52 41 43Z" fill="#E5E7EB" stroke="#17233B" strokeWidth="1.2" />}
      {rank === 'J' && <path d="M44 45 Q50 42 56 45 Q50 48 44 45Z" fill="#17233B" />}
      {rank === 'Q' && <path d="M46 45 Q50 47.5 54 45" fill="none" stroke="#BE185D" strokeWidth="1.8" strokeLinecap="round" />}
      {rank === 'K' && <g><polygon points="39,30 41,18 46,26 50,15 54,26 59,18 61,30" fill={c.hat} stroke="#17233B" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="41" cy="17" r="2" fill={c.hat} stroke="#17233B" /><circle cx="50" cy="14" r="2.2" fill={c.hat} stroke="#17233B" /><circle cx="59" cy="17" r="2" fill={c.hat} stroke="#17233B" />
        <rect x="39" y="29" width="22" height="4" fill="#B45309" stroke="#17233B" /></g>}
      {rank === 'Q' && <g><polygon points="40,30 44,20 50,27 56,20 60,30" fill={c.hat} stroke="#17233B" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="50" cy="24" r="2.4" fill="#BE185D" stroke="#17233B" /><rect x="40" y="29" width="20" height="3.6" fill="#B45309" stroke="#17233B" /></g>}
      {rank === 'J' && <g><path d="M39 31 Q42 17 54 19 Q63 21 61 31Z" fill={c.hat} stroke="#17233B" strokeWidth="1.5" />
        <path d="M58 20 Q68 12 66 24 Q62 26 58 23Z" fill="#F5C542" stroke="#17233B" strokeWidth="1.2" />
        <rect x="38" y="30" width="24" height="4" rx="2" fill="#17233B" /></g>}
    </g>
  )
  return (
    <g>
      <rect x="23" y="13" width="54" height="114" fill="#FEF3C7" stroke="#17233B" strokeWidth="1.8" />
      <rect x="26" y="16" width="48" height="108" fill="none" stroke={c.trim} strokeWidth="1.6" />
      <path d="M23 13 L77 70 L23 70Z" fill={c.robe} opacity="0.16" />
      <path d="M77 127 L23 70 L77 70Z" fill={c.robe2} opacity="0.16" />
      {half}
      <g transform="rotate(180 50 70)">{half}</g>
      <line x1="23" y1="70" x2="77" y2="70" stroke="#17233B" strokeWidth="1.2" />
    </g>
  )
}
function PlayingCard({ c, onClick, legal, dim, small, mini, hand, proj, win, deal }: any) {
  const ink = red(c.suit) ? '#C81E3A' : '#17233B'
  const isFace = ['J', 'Q', 'K'].includes(c.rank)
  const corner = (
    <g fill={ink} fontFamily="Georgia,'Times New Roman',serif" fontWeight="900">
      <text x="10" y="17" textAnchor="middle" fontSize={c.rank === '10' ? 14 : 17}>{c.rank}</text>
      <SuitShape suit={c.suit} x={10} y={26} s={0.55} fill={ink} />
    </g>
  )
  return (
    <button type="button" onClick={onClick} disabled={!onClick} aria-label={`${c.rank} ${SUIT_AR[c.suit] || c.suit}`}
      style={deal ? { animation: `baloot-deal .45s ${deal * 70}ms both` } : undefined}
      className={`relative shrink-0 overflow-hidden rounded-[9px] border-2 bg-[#FFFDF6] transition-all duration-200
        shadow-[0_6px_14px_rgba(0,0,0,.45),inset_0_0_0_1px_rgba(23,35,59,.25)]
        ${mini ? 'w-9 h-[52px] rounded-[6px]' : hand ? 'w-[92px] h-[128px]' : small ? 'w-14 h-20' : 'w-[74px] h-[104px]'}
        ${win ? 'border-[#FFC93C] ring-4 ring-[#FFC93C]/80 -translate-y-3 scale-105' : legal ? 'border-[#22C55E] ring-2 ring-[#22C55E]/70 hover:-translate-y-3 cursor-pointer' : proj ? 'border-[#FFC93C] ring-2 ring-[#FFC93C]/70' : 'border-[#94A3B8]'}
        ${dim ? 'opacity-55 saturate-50' : ''}`}>
      <svg viewBox="0 0 100 140" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={`card-${c.suit}-${c.rank}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFFFFF" /><stop offset="0.6" stopColor="#FFF9E8" /><stop offset="1" stopColor="#F1E6CB" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="100" height="140" fill={`url(#card-${c.suit}-${c.rank})`} />
        <rect x="2.5" y="2.5" width="95" height="135" rx="7" fill="none" stroke="rgba(23,35,59,.28)" />
        {isFace ? <FaceFigure rank={c.rank} suit={c.suit} ink={ink} />
          : c.rank === 'A' ? <SuitShape suit={c.suit} x={50} y={70} s={2.6} fill={ink} />
          : (PIP_POS[c.rank] || []).map(([x, y]: any, i: number) => (
            <SuitShape key={i} suit={c.suit} x={x} y={y} s={0.95} fill={ink} flip={y > 70} />
          ))}
        {corner}
        <g transform="rotate(180 50 70)">{corner}</g>
      </svg>
    </button>
  )
}
const THEMES: any = {
  مجلس: { bg: TABLE_BG, back: '#8B1E3F', accent: '#FFC93C' },
  زمرد: { bg: { backgroundColor: '#064E3B', backgroundImage: 'radial-gradient(circle at 50% 35%,rgba(110,231,183,.35),transparent 55%),repeating-linear-gradient(45deg,rgba(255,255,255,.04) 0 2px,transparent 2px 24px),linear-gradient(160deg,#047857,#064E3B 60%,#022C22)' }, back: '#065F46', accent: '#6EE7B7' },
  ليلي: { bg: { backgroundColor: '#172554', backgroundImage: 'radial-gradient(circle at 50% 30%,rgba(147,197,253,.35),transparent 55%),repeating-radial-gradient(circle at 50% 50%,rgba(255,255,255,.05) 0 2px,transparent 2px 28px),linear-gradient(160deg,#1E3A8A,#172554 60%,#020617)' }, back: '#1D4ED8', accent: '#93C5FD' },
  سدو: { bg: { backgroundColor: '#7F1D1D', backgroundImage: 'repeating-linear-gradient(90deg,rgba(255,201,60,.14) 0 6px,transparent 6px 22px),repeating-linear-gradient(0deg,rgba(0,0,0,.18) 0 4px,transparent 4px 20px),linear-gradient(160deg,#991B1B,#7F1D1D 60%,#450A0A)' }, back: '#991B1B', accent: '#FFC93C' },
  فيروز: { bg: { backgroundColor: '#0F766E', backgroundImage: 'radial-gradient(circle at 50% 32%,rgba(153,246,228,.4),transparent 55%),repeating-radial-gradient(circle at 50% 50%,rgba(255,255,255,.06) 0 2px,transparent 2px 26px),linear-gradient(160deg,#14B8A6,#0F766E 60%,#042F2E)' }, back: '#0D9488', accent: '#99F6E4' },
  وردي: { bg: { backgroundColor: '#831843', backgroundImage: 'radial-gradient(ellipse 44px 17px at 22% 26%,rgba(249,168,212,.28) 0 55%,transparent 56%),radial-gradient(ellipse 40px 15px at 76% 70%,rgba(249,168,212,.22) 0 55%,transparent 56%),linear-gradient(160deg,#9D174D,#831843 60%,#500724)' }, back: '#BE185D', accent: '#F9A8D4' },
  رملي: { bg: { backgroundColor: '#92400E', backgroundImage: 'radial-gradient(circle at 50% 30%,rgba(253,230,138,.42),transparent 55%),repeating-linear-gradient(45deg,rgba(255,255,255,.05) 0 2px,transparent 2px 24px),linear-gradient(160deg,#B45309,#92400E 60%,#451A03)' }, back: '#92400E', accent: '#FDE68A' },
  ذهبي: { bg: { backgroundColor: '#451A03', backgroundImage: 'radial-gradient(circle at 50% 32%,rgba(252,211,77,.4),transparent 55%),repeating-linear-gradient(-45deg,rgba(255,255,255,.05) 0 2px,transparent 2px 22px),linear-gradient(160deg,#92400E,#451A03 62%,#1C0A00)' }, back: '#B45309', accent: '#FCD34D' },
}
function EmoteFace({ e }: any) {
  const face = (mouth: string, eyes: string, extra: any = null) => (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="17" fill="#FFC93C" stroke="#17233B" strokeWidth="2.4" />
      {eyes === 'happy' && <path d="M10 17 Q13 13 16 17 M24 17 Q27 13 30 17" fill="none" stroke="#17233B" strokeWidth="2.4" strokeLinecap="round" />}
      {eyes === 'cool' && <g><rect x="7" y="13" width="11" height="7" rx="3" fill="#17233B" /><rect x="22" y="13" width="11" height="7" rx="3" fill="#17233B" /><path d="M18 15 H22" stroke="#17233B" strokeWidth="2.4" /></g>}
      {eyes === 'cry' && <g><circle cx="13" cy="16" r="2" fill="#17233B" /><circle cx="27" cy="16" r="2" fill="#17233B" /><path d="M11 20 Q9 26 12 28 Q15 26 13 20 M29 20 Q27 26 30 28 Q33 26 31 20" fill="#38BDF8" /></g>}
      {eyes === 'dot' && <g><circle cx="13" cy="16" r="2" fill="#17233B" /><circle cx="27" cy="16" r="2" fill="#17233B" /></g>}
      <path d={mouth} fill="none" stroke="#17233B" strokeWidth="2.6" strokeLinecap="round" />
      {extra}
    </svg>
  )
  if (e === '😎') return face('M14 27 Q20 31 26 27', 'cool')
  if (e === '😂') return face('M12 24 Q20 34 28 24', 'happy')
  if (e === '😭') return face('M15 29 Q20 25 25 29', 'cry')
  if (e === '🔥') return <svg width="40" height="40" viewBox="0 0 40 40"><path d="M20 3 Q27 13 30 20 A10 11 0 1 1 10 20 Q13 13 16 9 Q17 14 20 16 Q19 9 20 3Z" fill="#F97316" stroke="#9A3412" strokeWidth="2.2" /><path d="M20 17 Q24 22 23 27 A4.5 5 0 1 1 15 26 Q16 21 20 17Z" fill="#FFC93C" /></svg>
  if (e === '🏆') return <svg width="40" height="40" viewBox="0 0 40 40"><path d="M11 6 H29 V15 A9 9 0 0 1 11 15Z" fill="#FFC93C" stroke="#92400E" strokeWidth="2.2" /><path d="M11 9 H5 A6 6 0 0 0 12 17 M29 9 H35 A6 6 0 0 1 28 17" fill="none" stroke="#92400E" strokeWidth="2.4" /><path d="M20 24 V30 M13 34 H27 M16 30 H24 L25 34 H15Z" fill="#B45309" stroke="#92400E" strokeWidth="1.8" /></svg>
  if (e === '🎁') return <svg width="40" height="40" viewBox="0 0 40 40"><rect x="7" y="15" width="26" height="20" rx="2" fill="#BE185D" stroke="#17233B" strokeWidth="2.2" /><rect x="5" y="9" width="30" height="8" rx="2" fill="#F472B6" stroke="#17233B" strokeWidth="2.2" /><path d="M20 9 V35" stroke="#FFC93C" strokeWidth="4" /><path d="M20 9 Q12 2 10 6 Q9 10 20 9 Q31 10 30 6 Q28 2 20 9Z" fill="#FFC93C" stroke="#92400E" strokeWidth="1.8" /></svg>
  if (e === '🌹') return <svg width="40" height="40" viewBox="0 0 40 40"><path d="M20 22 V36" stroke="#15803D" strokeWidth="3" /><path d="M20 30 Q12 28 11 22 Q18 22 20 27 Q22 22 29 22 Q28 28 20 30Z" fill="#22C55E" /><circle cx="20" cy="13" r="8" fill="#E11D48" stroke="#881337" strokeWidth="2" /><path d="M15 13 A5 5 0 1 1 25 13 A3 3 0 1 0 17 13" fill="none" stroke="#881337" strokeWidth="1.8" /></svg>
  if (e === '☕') return <svg width="40" height="40" viewBox="0 0 40 40"><path d="M8 14 H28 L26 32 H11Z" fill="#FFF7E0" stroke="#17233B" strokeWidth="2.2" /><path d="M28 17 Q36 18 33 24 Q31 28 27 27" fill="none" stroke="#17233B" strokeWidth="2.4" /><path d="M15 10 Q13 6 15 3 M22 10 Q20 6 22 3" fill="none" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" /></svg>
  if (e === '👏') return <svg width="40" height="40" viewBox="0 0 40 40"><path d="M14 34 L11 18 Q10 11 14 11 L17 20 L19 8 Q23 7 23 13 L23 20 L27 10 Q31 11 29 18 L25 34Z" fill="#F2C49B" stroke="#17233B" strokeWidth="2"/><path d="M6 14 L3 10 M34 14 L37 10 M20 5 V1" stroke="#FFC93C" strokeWidth="2.6" strokeLinecap="round"/></svg>
  if (e === '❤️') return <svg width="40" height="40" viewBox="0 0 40 40"><path d="M20 34 C8 25 5 18 5 13 A8 8 0 0 1 20 9 A8 8 0 0 1 35 13 C35 18 32 25 20 34Z" fill="#E11D48" stroke="#881337" strokeWidth="2.2"/><ellipse cx="14" cy="13" rx="3.4" ry="2.2" fill="#FDA4AF" transform="rotate(-24 14 13)"/></svg>
  if (e === '⭐') return <svg width="40" height="40" viewBox="0 0 40 40"><polygon points="20,3 24.5,14.5 37,15.5 27.5,23.5 30.5,36 20,29 9.5,36 12.5,23.5 3,15.5 15.5,14.5" fill="#FFC93C" stroke="#92400E" strokeWidth="2.2" strokeLinejoin="round"/><circle cx="16" cy="19" r="1.6" fill="#17233B"/><circle cx="24" cy="19" r="1.6" fill="#17233B"/><path d="M16 24 Q20 27 24 24" fill="none" stroke="#17233B" strokeWidth="2" strokeLinecap="round"/></svg>
  if (e === '👀') return <svg width="40" height="40" viewBox="0 0 40 40"><ellipse cx="13" cy="20" rx="8" ry="10" fill="#fff" stroke="#17233B" strokeWidth="2.2"/><ellipse cx="28" cy="20" rx="8" ry="10" fill="#fff" stroke="#17233B" strokeWidth="2.2"/><circle cx="16" cy="22" r="3.4" fill="#17233B"/><circle cx="31" cy="22" r="3.4" fill="#17233B"/></svg>
  if (e === '🤔') return face('M15 29 Q20 27 25 29', 'dot', <path d="M9 12 Q13 9 17 12 M23 10 Q27 8 31 11" fill="none" stroke="#17233B" strokeWidth="2.4" strokeLinecap="round"/>)
  if (e === '😤') return face('M14 29 Q20 26 26 29', 'dot', <path d="M8 11 L16 15 M32 11 L24 15" stroke="#17233B" strokeWidth="2.6" strokeLinecap="round"/>)
  if (e === '🥳') return face('M12 24 Q20 34 28 24', 'happy', <g><polygon points="20,1 25,12 15,12" fill="#7C3AED" stroke="#17233B" strokeWidth="1.6"/><circle cx="20" cy="2" r="2.4" fill="#FFC93C"/></g>)
  if (e === '👑') return <svg width="40" height="40" viewBox="0 0 40 40"><polygon points="5,30 7,13 15,21 20,8 25,21 33,13 35,30" fill="#FFC93C" stroke="#92400E" strokeWidth="2.2" strokeLinejoin="round"/><rect x="5" y="30" width="30" height="5" rx="2" fill="#F59E0B" stroke="#92400E" strokeWidth="1.8"/><circle cx="20" cy="24" r="3" fill="#E11D48"/><circle cx="11" cy="26" r="2" fill="#38BDF8"/><circle cx="29" cy="26" r="2" fill="#22C55E"/></svg>
  if (e === '💎') return <svg width="40" height="40" viewBox="0 0 40 40"><polygon points="12,7 28,7 36,16 20,36 4,16" fill="#67E8F9" stroke="#155E75" strokeWidth="2.2" strokeLinejoin="round"/><path d="M4 16 H36 M12 7 L16 16 L20 36 M28 7 L24 16 L20 36 M16 16 H24" fill="none" stroke="#155E75" strokeWidth="1.6"/></svg>
  if (e === '🌙') return <svg width="40" height="40" viewBox="0 0 40 40"><path d="M27 4 A15 15 0 1 0 36 27 A12 12 0 0 1 27 4Z" fill="#FDE68A" stroke="#92400E" strokeWidth="2.2"/><polygon points="31,6 32.4,10 36.5,10.2 33.2,12.6 34.3,16.5 31,14.2 27.7,16.5 28.8,12.6 25.5,10.2 29.6,10" fill="#FFC93C" stroke="#92400E"/></svg>
  if (e === '🍵') return <svg width="40" height="40" viewBox="0 0 40 40"><path d="M7 16 H30 Q29 30 19 30 Q8 30 7 16Z" fill="#0F766E" stroke="#17233B" strokeWidth="2.2"/><path d="M30 19 Q37 20 34 25 Q32 28 29 27" fill="none" stroke="#17233B" strokeWidth="2.4"/><ellipse cx="18.5" cy="16" rx="11.5" ry="2.6" fill="#FDE68A"/><path d="M14 11 Q12 7 14 4 M22 11 Q20 7 22 4" fill="none" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round"/></svg>
  return face('M14 26 Q20 31 26 26', 'dot')
}
function CardBack({ small, color = '#8B1E3F' }: any) {
  return <span className={`relative inline-block overflow-hidden rounded-[5px] border border-white/80 shadow ${small ? 'w-3.5 h-5' : 'w-8 h-11'}`}
    style={{ background: `repeating-linear-gradient(45deg,${color} 0 4px,rgba(0,0,0,.28) 4px 8px),${color}`, boxShadow: 'inset 0 0 0 2px rgba(255,255,255,.4),0 2px 5px rgba(0,0,0,.4)' }}>
    <span className="absolute inset-[3px] rounded-[3px] border border-white/50 flex items-center justify-center text-[8px] text-white">◆</span>
  </span>
}

// أيقونات مرسومة أصلية بدل إيموجي النظام
function Icon({ n, size = 22 }: any) {
  const c: any = { stroke: 'currentColor', strokeWidth: 2.1, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' }
  const paths: any = {
    home: <path d="M4 11 L12 4 L20 11 V20 H14 V14 H10 V20 H4Z" {...c} />,
    bell: <g {...c}><path d="M6 16 V10 A6 6 0 0 1 18 10 V16 L20 19 H4Z" /><path d="M10 21 A2 2 0 0 0 14 21" /></g>,
    info: <g {...c}><circle cx="12" cy="12" r="9" /><path d="M12 11 V16" /><circle cx="12" cy="8" r="1" fill="currentColor" /></g>,
    gear: <g {...c}><circle cx="12" cy="12" r="3.2" /><path d="M12 3 V6 M12 18 V21 M3 12 H6 M18 12 H21 M5.6 5.6 L7.7 7.7 M16.3 16.3 L18.4 18.4 M18.4 5.6 L16.3 7.7 M7.7 16.3 L5.6 18.4" /></g>,
    pause: <g fill="currentColor"><rect x="7" y="5" width="3.6" height="14" rx="1.4" /><rect x="13.4" y="5" width="3.6" height="14" rx="1.4" /></g>,
    play: <path d="M8 5 L19 12 L8 19Z" fill="currentColor" />,
    exit: <g {...c}><path d="M14 4 H6 V20 H14" /><path d="M10 12 H20 M16 8 L20 12 L16 16" /></g>,
    users: <g {...c}><circle cx="9" cy="9" r="3.4" /><path d="M3 20 Q3 14.5 9 14.5 Q15 14.5 15 20" /><path d="M16 6.5 A3.4 3.4 0 0 1 16 13 M18.5 14.8 Q21 15.8 21 20" /></g>,
    chat: <g {...c}><path d="M4 5 H20 V16 H10 L4 20Z" /><circle cx="8.5" cy="10.5" r="1" fill="currentColor" /><circle cx="12" cy="10.5" r="1" fill="currentColor" /><circle cx="15.5" cy="10.5" r="1" fill="currentColor" /></g>,
    menu: <g {...c}><path d="M5 7 H19 M5 12 H19 M5 17 H19" /></g>,
    trophy: <g {...c}><path d="M7 4 H17 V9 A5 5 0 0 1 7 9Z" /><path d="M7 6 H4 A3.5 3.5 0 0 0 7.5 11 M17 6 H20 A3.5 3.5 0 0 1 16.5 11 M12 14 V18 M8 20 H16 M10 18 H14 L15 20 H9Z" /></g>,
    star: <polygon points="12,3 14.7,9.3 21.5,9.8 16.3,14 18,20.5 12,16.8 6,20.5 7.7,14 2.5,9.8 9.3,9.3" fill="currentColor" />,
    bulb: <g {...c}><path d="M9 18 H15 M10 21 H14" /><path d="M12 3 A6 6 0 0 1 15.5 13.5 Q14 15 14 18 H10 Q10 15 8.5 13.5 A6 6 0 0 1 12 3Z" /></g>,
    eye: <g {...c}><path d="M2.5 12 Q6 5.5 12 5.5 Q18 5.5 21.5 12 Q18 18.5 12 18.5 Q6 18.5 2.5 12Z" /><circle cx="12" cy="12" r="3" /></g>,
    grad: <g {...c}><path d="M2.5 9.5 L12 5 L21.5 9.5 L12 14Z" /><path d="M6.5 11.5 V16 Q12 19.5 17.5 16 V11.5 M21.5 9.5 V15" /></g>,
    shield: <g {...c}><path d="M12 3 L19 5.5 V11 Q19 17.5 12 21 Q5 17.5 5 11 V5.5Z" /><path d="M9 11.5 L11.2 13.7 L15.2 9.7" /></g>,
    crown: <g {...c}><path d="M4 18 L5.5 8 L10 12.5 L12 6 L14 12.5 L18.5 8 L20 18Z" /><path d="M4 20.5 H20" /></g>,
    user: <g {...c}><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20.5 Q5 14.5 12 14.5 Q19 14.5 19.5 20.5" /></g>,
    plus: <path d="M12 5 V19 M5 12 H19" {...c} />,
    swords: <g {...c}><path d="M5 4 L15 14 M19 4 L9 14 M5 4 H8.5 M5 4 V7.5 M19 4 H15.5 M19 4 V7.5 M14 15 L18.5 19.5 M10 15 L5.5 19.5" /></g>,
    moon: <path d="M19 14.5 A8 8 0 1 1 9.5 5 A6.5 6.5 0 0 0 19 14.5Z" fill="currentColor" />,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="inline-block shrink-0">{paths[n] || paths.star}</svg>
}
// أفاتار مرسوم أصلي يتنوع بالاسم: بشرة وغطاء وإطار
function Avatar({ name = '؟', size = 56, ring }: any) {
  let h = 0; for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const skins = ['#F2C49B', '#E0AC7E', '#C68642', '#8D5524', '#FFDBAC']
  const frames = ['#FFC93C', '#38BDF8', '#22C55E', '#F472B6', '#A78BFA', '#FB923C']
  const robes = ['#0F766E', '#1D4ED8', '#7C2D12', '#581C87', '#831843', '#14532D']
  const skin = skins[h % skins.length], frame = ring || frames[h % frames.length], robe = robes[(h >> 3) % robes.length]
  const style = h % 4
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="rounded-full shrink-0"
      style={{ boxShadow: `0 0 0 3px ${frame},0 6px 14px rgba(0,0,0,.45)` }}>
      <defs><radialGradient id={`av-${h % 997}`} cx="50%" cy="32%"><stop offset="0" stopColor="#FFF7E0" /><stop offset="1" stopColor="#F5D9A8" /></radialGradient></defs>
      <circle cx="32" cy="32" r="32" fill={`url(#av-${h % 997})`} />
      <path d="M12 64 Q16 46 32 46 Q48 46 52 64Z" fill={robe} />
      <path d="M27 47 L32 56 L37 47 L34 45 H30Z" fill="#FFFDF6" />
      <ellipse cx="32" cy="31" rx="11" ry="12.5" fill={skin} />
      <circle cx="27.5" cy="31" r="1.5" fill="#17233B" /><circle cx="36.5" cy="31" r="1.5" fill="#17233B" />
      <path d="M27 38.5 Q32 42 37 38.5" fill="none" stroke="#17233B" strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="23.5" cy="36" r="2.4" fill="#F59E0B" opacity=".45" /><circle cx="40.5" cy="36" r="2.4" fill="#F59E0B" opacity=".45" />
      {style === 0 && <g><path d="M19 27 Q19 13 32 12 Q45 13 45 27 L47 40 L41 40 L41 26 Q32 20 23 26 L23 40 L17 40Z" fill="#FFFDF6" stroke="#CBD5E1" />
        <ellipse cx="32" cy="16" rx="11" ry="3.4" fill="none" stroke="#17233B" strokeWidth="2.6" /></g>}
      {style === 1 && <g><path d="M20 25 Q21 13 32 13 Q43 13 44 25 L38 22 Q32 19 26 22Z" fill="#17233B" />
        <path d="M24 42 Q32 50 40 42 Q38 49 32 49.5 Q26 49 24 42Z" fill="#17233B" opacity=".85" /></g>}
      {style === 2 && <g><path d="M19 28 Q18 12 32 11 Q46 12 45 28 L42 24 Q32 17 22 24Z" fill="#7C2D12" />
        <path d="M20 26 Q17 40 21 46 L25 44 Q22 34 23 26 M44 26 Q47 40 43 46 L39 44 Q42 34 41 26" fill="#7C2D12" /></g>}
      {style === 3 && <g><path d="M20 24 A12 12 0 0 1 44 24Z" fill="#F5C542" stroke="#92400E" strokeWidth="1.6" />
        <path d="M24 18 H40 M27 14.5 H37" stroke="#92400E" strokeWidth="1.4" /></g>}
    </svg>
  )
}
function Confetti() {
  const pieces = Array.from({ length: 42 }, (_, i) => i)
  const colors = ['#FFC93C', '#22C55E', '#38BDF8', '#F472B6', '#A78BFA', '#FFF7E0']
  return <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
    {pieces.map(i => <span key={i} className="baloot-confetti absolute top-[-14px] rounded-[2px]"
      style={{ left: `${(i * 37) % 100}%`, width: 7 + (i % 3) * 3, height: 10 + (i % 4) * 3,
        background: colors[i % colors.length], animationDelay: `${(i % 14) * 90}ms`,
        animationDuration: `${1700 + (i % 7) * 220}ms` }} />)}
  </div>
}
function HeroScene() {
  return (
    <svg viewBox="0 0 360 150" className="w-full max-w-[330px] mx-auto shrink-0" aria-hidden="true">
      <defs>
        <radialGradient id="hero-glow" cx="50%" cy="42%"><stop offset="0" stopColor="#FFC93C" stopOpacity=".5" /><stop offset="1" stopColor="#FFC93C" stopOpacity="0" /></radialGradient>
        <linearGradient id="hero-table" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8E3A52" /><stop offset="1" stopColor="#4A1428" /></linearGradient>
      </defs>
      <circle cx="180" cy="72" r="86" fill="url(#hero-glow)" />
      {[[52,26],[308,26],[84,112],[276,112],[180,14]].map(([x,y],i) =>
        <polygon key={i} points={`${x},${y-7} ${x+2.4},${y-2.4} ${x+7},${y-2} ${x+3.4},${y+1.4} ${x+4.6},${y+6.6} ${x},${y+3.4} ${x-4.6},${y+6.6} ${x-3.4},${y+1.4} ${x-7},${y-2} ${x-2.4},${y-2.4}`} fill="#FFC93C" opacity=".85" />)}
      <ellipse cx="180" cy="112" rx="138" ry="34" fill="#2A0E1A" />
      <ellipse cx="180" cy="104" rx="138" ry="34" fill="url(#hero-table)" stroke="#A67C52" strokeWidth="6" />
      <ellipse cx="180" cy="104" rx="104" ry="23" fill="none" stroke="#FFC93C" strokeOpacity=".4" strokeWidth="2" strokeDasharray="5 6" />
      {[-34,-17,0,17,34].map((r,i) => (
        <g key={i} transform={`translate(180 96) rotate(${r}) translate(0 -34)`}>
          <rect x="-19" y="-30" width="38" height="54" rx="5" fill="#FFFDF6" stroke="#94A3B8" strokeWidth="1.6" />
          <text x="0" y="8" textAnchor="middle" fontSize="24" fontWeight="900" fill={i % 2 ? '#C81E3A' : '#17233B'}>{['A','K','Q','J','10'][i]}</text>
          <text x="0" y="22" textAnchor="middle" fontSize="15" fill={i % 2 ? '#C81E3A' : '#17233B'}>{['♠','♥','♦','♣','♠'][i]}</text>
        </g>
      ))}
      <g transform="translate(66 84)"><circle r="17" fill="#F2C49B" stroke="#FFC93C" strokeWidth="3" /><path d="M-13 -6 Q0 -22 13 -6 L10 -11 Q0 -16 -10 -11Z" fill="#FFFDF6" /></g>
      <g transform="translate(294 84)"><circle r="17" fill="#C68642" stroke="#38BDF8" strokeWidth="3" /><path d="M-13 -7 Q0 -20 13 -7 L9 -12 Q0 -16 -9 -12Z" fill="#17233B" /></g>
      <g transform="translate(180 128)"><rect x="-34" y="-11" width="68" height="22" rx="11" fill="#FFC93C" stroke="#17233B" strokeWidth="2" />
        <text y="4.5" textAnchor="middle" fontSize="12.5" fontWeight="900" fill="#17233B">نحو ١٥٢</text></g>
    </svg>
  )
}

function PanelShell({ title, onClose, children, light }: any) {
  return (
    <div className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-2"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose() }} role="dialog" aria-modal="true" aria-label={title}>
      <div className={`baloot-drawer w-full max-w-xl max-h-[84dvh] overflow-y-auto rounded-[28px] p-4 shadow-2xl border ${light ? 'bg-white text-[#17233B] border-black/20' : 'bg-[#1F2A44] text-white border-white/50'}`}>
        <div className="flex items-center justify-between gap-3 mb-2">
          <p className="font-black text-lg">{title}</p>
          <button onClick={onClose} aria-label="إغلاق" className={`w-10 h-10 shrink-0 rounded-full font-black text-xl cursor-pointer ${light ? 'bg-[#17233B] text-white' : 'bg-white text-[#17233B]'}`}>×</button>
        </div>
        {children}
      </div>
    </div>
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
  const [chatScope, setChatScope] = useState('table')
  const [commentary, setCommentary] = useState(true)
  const [music, setMusic] = useState(false)
  const [hintOn, setHintOn] = useState(false)
  const [friendProfile, setFriendProfile] = useState<any>(null)
  const [hint, setHint] = useState('')
  const [gifts, setGifts] = useState(0)
  const [stats, setStats] = useState<any>({ played: 0, won: 0, projects: 0, streak: 0, rating: 1000, daily: '' })
  const [level, setLevel] = useState('normal')
  const [speed, setSpeed] = useState('normal')
  const [sound, setSound] = useState(true)
  const [vibrate, setVibrate] = useState(true)
  const [confirmCard, setConfirmCard] = useState(false) // نقرة قانونية تلعب فورًا افتراضيًا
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
  const [busy, setBusy] = useState('')
  const [pending, setPending] = useState(false)
  const [myRank, setMyRank] = useState(0)
  const lockRef = useRef(false)
  const voiceQueueRef = useRef<string[]>([])
  const audioRef = useRef<any>(null)
  const seenRef = useRef<any>({ bid: 0, chat: 0, plays: 0, result: '' })
  const [onboard, setOnboard] = useState(0)
  const [homeTab, setHomeTab] = useState('play')
  const [nextIn, setNextIn] = useState(0)
  const [connected, setConnected] = useState(true)
  const [lastSync, setLastSync] = useState(0)
  const [social, setSocial] = useState<any>(null)
  const [friendQuery, setFriendQuery] = useState('')
  const [friendResults, setFriendResults] = useState<any[]>([])
  const [savedRoom, setSavedRoom] = useState('')
  const panelPausedRef = useRef(false)
  const ref = useRef<any>(null); ref.current = st
  const me = name.trim()
  const myTeamOf = (s: any) => (s?.my_seat ?? 0) % 2

  useEffect(() => { const t = setTimeout(() => setSplash(false), 1400); return () => clearTimeout(t) }, [])
  useEffect(() => {
    try {
      const saved = currentIdentity().name
      if (saved) setName(saved)
      const q = new URLSearchParams(window.location.search)
      if (q.get('code')) setJoinCode((q.get('code') || '').toUpperCase())
      const s = localStorage.getItem('baloot-stats'); if (s) setStats(JSON.parse(s))
      const prefs = localStorage.getItem('baloot-prefs')
      if (prefs) { const pr = JSON.parse(prefs); setTheme(pr.theme || 'مجلس'); setSound(pr.sound !== false); setVibrate(pr.vibrate !== false); setConfirmCard(pr.v >= 2 ? !!pr.confirmCard : false);
        if (pr.level) setLevel(pr.level); if (pr.speed) setSpeed(pr.speed); if (pr.target) setTarget(pr.target);
        setIsPublic(!!pr.isPublic); if (pr.tableName) setTableName(pr.tableName); setCommentary(pr.commentary !== false); setMusic(!!pr.music); setHintOn(pr.v >= 5 ? !!pr.hintOn : false) }
      fetch(`${API}/baloot/lobby/tables`).then(r => r.json()).then(j => { if (j?.data) setLobby(j.data) }).catch(() => {})
      if (saved) fetch(`${API}/baloot/profile/${encodeURIComponent(saved)}`).then(r => r.json()).then(j => { if (j?.data?.profile) setServerProfile(j.data.profile) }).catch(() => {})
      setGifts(Number(localStorage.getItem('baloot-gifts') || 0))
      const room = localStorage.getItem('baloot-room')
      if (room) setSavedRoom(room) // زر استئناف اختياري فقط: الضيف يبدأ نظيفًا ولا يدخل صكة سابقة تلقائيًا
    } catch { /* */ }
  }, [])

  useEffect(() => {
    if (!st?.code) return
    let alive = true
    const sync = async () => {
      const s = ref.current; if (!s?.code || !alive) return
      try {
        const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 6000)
        const r = await fetch(`${API}/baloot/${s.code}/state?name=${encodeURIComponent(me)}`, { signal: ctrl.signal, cache: 'no-store' })
        clearTimeout(timer)
        const j = await r.json().catch(() => null)
        if (!r.ok || !j?.data) throw new Error('sync')
        if (alive) { setSt(j.data); setConnected(true); setLastSync(Date.now()) }
      } catch { if (alive) setConnected(false) }
    }
    sync()
    const t = setInterval(sync, 250)
    const wake = () => { if (document.visibilityState === 'visible') sync() }
    window.addEventListener('online', wake); window.addEventListener('focus', wake)
    document.addEventListener('visibilitychange', wake)
    return () => { alive = false; clearInterval(t); window.removeEventListener('online', wake); window.removeEventListener('focus', wake); document.removeEventListener('visibilitychange', wake) }
  }, [st?.code, me])

  useEffect(() => { try { localStorage.setItem('baloot-prefs', JSON.stringify({ v: 5, theme, sound, vibrate, confirmCard, level, speed, target, isPublic, tableName, commentary, music, hintOn })) } catch { /* */ } }, [theme, sound, vibrate, confirmCard, level, speed, target, isPublic, tableName, commentary, music, hintOn])
  const counted = useRef('')
  useEffect(() => {
    if (st?.phase === 'finished' && st?.code && !['tutorial', 'single'].includes(st.mode) && counted.current !== st.code + st.round_no) {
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

  const toastTimer = useRef<any>(null)
  const showToast = (m: string) => {
    setToast(m); setErr('')
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 3400)
  }
  const audio = () => {
    try {
      if (!audioRef.current) {
        const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext
        if (!Ctx) return null
        audioRef.current = new Ctx()
      }
      if (audioRef.current.state === 'suspended') audioRef.current.resume()
      return audioRef.current
    } catch { return null }
  }
  const tone = (freq: number, dur = 0.09, type: string = 'sine', gain = 0.05, delay = 0) => {
    const ctx = audio(); if (!ctx || !sound) return
    try {
      const o = ctx.createOscillator(); const gn = ctx.createGain(); const at = ctx.currentTime + delay
      o.type = type; o.frequency.setValueAtTime(freq, at)
      gn.gain.setValueAtTime(gain, at); gn.gain.exponentialRampToValueAtTime(0.0001, at + dur)
      o.connect(gn); gn.connect(ctx.destination); o.start(at); o.stop(at + dur + 0.02)
    } catch { /* */ }
  }
  const swish = () => { // صوت ورقة: ضجيج قصير مرشح
    const ctx = audio(); if (!ctx || !sound) return
    try {
      const len = ctx.sampleRate * 0.12; const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
      const src = ctx.createBufferSource(); src.buffer = buf
      const flt = ctx.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = 1800
      const gn = ctx.createGain(); gn.gain.value = 0.16
      src.connect(flt); flt.connect(gn); gn.connect(ctx.destination); src.start()
    } catch { /* */ }
  }
  const feedback = (kind: string = 'tap') => {
    try { if (vibrate) navigator.vibrate?.(kind === 'error' ? [40, 30, 40] : 22) } catch { /* */ }
    if (kind === 'card') swish()
    else if (kind === 'bid') { tone(520, 0.07, 'triangle', 0.06); tone(780, 0.08, 'triangle', 0.05, 0.06) }
    else if (kind === 'turn') tone(880, 0.12, 'sine', 0.045)
    else if (kind === 'collect') { swish(); tone(392, 0.1, 'triangle', 0.05, 0.08) }
    else if (kind === 'win') [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'triangle', 0.06, i * 0.11))
    else if (kind === 'lose') [392, 330, 262].forEach((f, i) => tone(f, 0.18, 'triangle', 0.05, i * 0.13))
    else if (kind === 'project') { tone(659, 0.12, 'triangle', 0.06); tone(880, 0.14, 'triangle', 0.06, 0.09); tone(1174, 0.18, 'triangle', 0.05, 0.18) }
    else if (kind === 'double') { tone(220, 0.16, 'sawtooth', 0.04); tone(220, 0.16, 'sawtooth', 0.04, 0.18); tone(330, 0.22, 'sawtooth', 0.04, 0.36) }
    else if (kind === 'gift') { tone(1046, 0.1, 'sine', 0.05); tone(1318, 0.14, 'sine', 0.05, 0.09) }
    else if (kind === 'deal') { swish(); setTimeout(swish, 130); setTimeout(swish, 260) }
    else if (kind === 'error') tone(160, 0.16, 'square', 0.035)
    else tone(660, 0.06, 'sine', 0.035)
  }
  const voice = (text: string) => {
    if (!sound || !commentary || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    try {
      const synth = window.speechSynthesis
      if (synth.speaking || synth.pending) {
        if (voiceQueueRef.current.length < 2 && !voiceQueueRef.current.includes(text)) voiceQueueRef.current.push(text)
        return
      }
      const speak = (t: string) => {
        const u = new SpeechSynthesisUtterance(t); u.lang = 'ar-SA'; u.rate = 1.05; u.pitch = 0.95
        const ar = synth.getVoices().find(v => v.lang?.toLowerCase().startsWith('ar'))
        if (ar) u.voice = ar
        u.onend = () => { const next = voiceQueueRef.current.shift(); if (next) speak(next) }
        synth.speak(u)
      }
      speak(text)
    } catch { /* */ }
  }
  const bidPhrase = (seatName: string, text: string) => {
    if (text === 'بس') return `${seatName} قال بس`
    if (text === 'صن') return `${seatName} اشترى صن`
    if (text === 'أشكل') return `${seatName} أشكل لخويه`
    if (text.startsWith('حكم ثاني')) return `${seatName} اشترى ${text}`
    if (text === 'حكم') return `${seatName} اشترى حكم`
    if (text.includes('دبل')) return `${seatName} قال ${text}، ارتفعت الجولة`
    if (text === 'ثري') return `${seatName} رد بالثري`
    if (text.includes('فور')) return `${seatName} قال ${text}`
    if (text === 'قهوة') return `${seatName} قال قهوة، الكل أو لا شيء`
    if (text === 'ولا') return 'ولا، توزيعة جديدة'
    return `${seatName} قال ${text}`
  }
  useEffect(() => {
    if (!music || !sound) return
    const notes = [196, 220, 262, 294, 262, 220]
    let i = 0; const t = setInterval(() => tone(notes[i++ % notes.length], 0.42, 'triangle', 0.018), 620)
    return () => clearInterval(t)
  }, [music, sound]) // eslint-disable-line
  const playCard = (c: any) => {
    const id = c.suit + c.rank
    if (confirmCard && selected !== id) { setSelected(id); feedback('tap'); return }
    setSelected(''); feedback('card')
    call(`/baloot/${st.code}/play`, { name: me, suit: c.suit, rank: c.rank })
  }
  const call = async (path: string, body: any, label = '') => {
    if (lockRef.current) return null // نقرة واحدة تكفي: لا إرسال مكرر يولّد شريط أخطاء
    lockRef.current = true; setPending(true)
    if (label) setBusy(label)
    setErr('')
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const ctrl = new AbortController()
        const timer = setTimeout(() => ctrl.abort(), 15000)
        const r = await fetch(`${API}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body), signal: ctrl.signal })
        clearTimeout(timer)
        const j = await r.json().catch(() => null)
        if (!r.ok) { feedback('error'); if (path === '/baloot/join' && r.status === 404) { setSavedRoom(''); try { localStorage.removeItem('baloot-room') } catch { /* */ } } showToast(j?.detail || 'صار خطأ، جرّب مرة ثانية'); setBusy(''); lockRef.current = false; setPending(false); return null }
        if (j?.data) { setSt(j.data); setConnected(true); setLastSync(Date.now()); try { localStorage.setItem('baloot-room', j.data.code); setSavedRoom(j.data.code) } catch { /* */ } }
        setBusy(''); lockRef.current = false; setPending(false)
        return j?.data
      } catch {
        if (attempt === 0) { showToast('الخادم يصحى… نعيد المحاولة'); continue }
        feedback('error'); showToast('ما وصلنا للخادم، تأكد من النت واضغط مرة ثانية'); setBusy(''); lockRef.current = false; setPending(false); return null
      }
    }
    setBusy(''); lockRef.current = false; setPending(false); return null
  }

  const refreshProfile = (n = me) => {
    if (!n) return
    fetch(`${API}/baloot/profile/${encodeURIComponent(n)}`).then(r => r.json())
      .then(j => {
        if (j?.data?.profile) setServerProfile(j.data.profile)
        const lb = j?.data?.leaderboard || []
        setMyRank(lb.findIndex((r: any) => r.name === n) + 1)
        if (lb.length) setLobby((prev: any) => ({ ...prev, leaderboard: lb }))
      }).catch(() => {})
  }
  const socialCall = async (path: string, body: any = {}) => {
    let token = ''; let username = ''
    try { token = localStorage.getItem('mzad-token') || ''; username = JSON.parse(localStorage.getItem('mzad-user') || '{}')?.name || '' } catch { /* */ }
    if (!token || !username) throw new Error('سجّل دخولك من الرئيسية عشان تشوف أصدقاءك')
    const r = await fetch(`${API}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, token, ...body }) })
    const j = await r.json().catch(() => null)
    if (!r.ok) throw new Error(j?.detail || j?.error?.message || 'تعذر تنفيذ طلب الأصدقاء')
    return j?.data
  }
  const loadSocial = async () => {
    try { setSocial(await socialCall('/friends/state')) } catch (e: any) { setSocial({ error: e?.message || 'تعذر تحميل الأصدقاء', friends: [] }) }
  }
  const create = (mode: string) => {
    const n = ensureGuestName(me)
    setName(n)
    feedback('bid')
    call('/baloot/create', { name: n, mode, level, speed, public: isPublic || mode === 'tournament', table_name: tableName, target,
      token: `${n}-${mode}-${Date.now()}` }, 'نجهّز طاولتك…')
  }

  useEffect(() => {
    const gg = st?.g; if (!gg) return
    if (seenRef.current.code !== st.code) seenRef.current = { code: st.code, bid: 0, chat: 0, plays: 0, result: '', gifts: 0, announced: 0, turn: '', round: st.round_no }
    const seen = seenRef.current
    if (seen.round !== st.round_no) { seen.bid = 0; seen.plays = 0; seen.announced = 0; seen.turn = ''; seen.round = st.round_no }
    const bids = gg.bid_events?.length || 0
    if (bids > seen.bid) {
      const ev = gg.bid_events[bids - 1] || {}
      feedback(/دبل|ثري|فور|قهوة/.test(ev.text || '') ? 'double' : 'bid')
      if (ev.seat !== st.my_seat) voice(bidPhrase(st.seats[ev.seat] || 'لاعب', ev.text || ''))
    }
    seen.bid = bids
    const chats = st.chat?.length || 0
    if (chats > seen.chat && seen.chat > 0) feedback(st.gifts?.length > (seen.gifts || 0) ? 'gift' : 'tap')
    seen.gifts = st.gifts?.length || 0
    const announced = gg.project_announcements || []
    if (announced.length > (seen.announced || 0)) {
      const a = announced[announced.length - 1]
      feedback('project'); voice(`${a.name} أعلن ${(a.types || []).join(' و')}`)
    }
    seen.announced = announced.length
    seen.chat = chats
    const plays = (gg.tricks?.length || 0) * 4 + (gg.trick?.length || 0)
    if (plays > seen.plays && seen.plays > 0) feedback(plays % 4 === 0 ? 'collect' : 'card')
    seen.plays = plays
    const res = gg.result ? `${st.code}-${st.round_no}` : ''
    if (res && res !== seen.result) {
      seen.result = res
      feedback(gg.result.points[myTeamOf(st)] >= gg.result.points[1 - myTeamOf(st)] ? 'win' : 'lose')
      voice(gg.result.sawa_by !== null && gg.result.sawa_by !== undefined
        ? `${st.seats[gg.result.sawa_by]} قال سوا وأخذ باقي الأكلات`
        : `انتهت الجولة، ${gg.result.why}`)
    }
    const turnKey = `${gg.phase}-${gg.turn}-${plays}-${bids}`
    if (gg.turn === st.my_seat && ['bid1', 'bid2', 'double', 'play'].includes(gg.phase) && seen.turn !== turnKey) {
      seen.turn = turnKey; feedback('turn')
      voice(gg.phase === 'play' ? 'دورك، العب ورقتك' : gg.phase === 'double' ? 'قرار الدبل عندك' : 'قرار الشراء عندك')
    }
  }, [st]) // eslint-disable-line
  useEffect(() => {
    if (st?.phase !== 'playing' || st?.g?.phase !== 'round_end' || panel) { setNextIn(0); return }
    setNextIn(12)
    const t = setInterval(() => setNextIn(v => {
      if (v <= 1) { clearInterval(t); const cur = ref.current; if (cur?.code) call(`/baloot/${cur.code}/next`, { name: me }); return 0 }
      return v - 1
    }), 1000)
    return () => clearInterval(t)
  }, [st?.phase, st?.g?.phase, st?.round_no, panel]) // eslint-disable-line
  const PANEL_PARENT: any = { settings: 'menu', info: 'menu', notif: 'menu', leave: 'menu', profile: 'menu' }
  const closePanel = () => setPanel(PANEL_PARENT[panel] || '')
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (panel) setPanel(({ settings: 'menu', info: 'menu', notif: 'menu', leave: 'menu', profile: 'menu' } as any)[panel] || '')
      else if (!st && homeTab !== 'play') setHomeTab('play')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panel, st, homeTab])
  useEffect(() => {
    // لوحات القائمة/الإعدادات/القيد توقف المؤقت، والدردشة والأصدقاء لا تجمّد الطاولة
    const pausingPanel = ['menu', 'settings', 'info', 'notif', 'leave', 'qaid'].includes(panel)
    if (!st?.code || st.phase !== 'playing') { if (st?.phase === 'finished') panelPausedRef.current = false; return }
    if (pausingPanel && !panelPausedRef.current) {
      panelPausedRef.current = true
      fetch(`${API}/baloot/${st.code}/pause`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: me, paused: true, reason: `panel:${me}` }) })
        .then(r => r.json()).then(j => j?.data && setSt(j.data)).catch(() => {})
    } else if (!pausingPanel && panelPausedRef.current) {
      panelPausedRef.current = false
      fetch(`${API}/baloot/${st.code}/pause`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: me, paused: false, reason: `panel:${me}` }) })
        .then(r => r.json()).then(j => j?.data && setSt(j.data)).catch(() => {})
    }
  }, [panel, st?.code, st?.phase, me])
  useEffect(() => { if (panel === 'friends') loadSocial() }, [panel]) // eslint-disable-line
  const hintKey = st?.code ? `${st.code}-${st.round_no}-${st.g?.phase}-${st.g?.turn}-${st.g?.trick?.map((x: any) => x.seat + x.card.suit + x.card.rank).join(',')}-${st.g?.tricks?.length}-${st.g?.my_hand?.map((c: any) => c.suit + c.rank).join(',')}-${st.g?.bid_actions?.join(',')}-${st.g?.mult}-${st.g?.double_stage}-${st.g?.buyer}-${st.g?.trump}-${st.g?.declared?.length}-${st.scores?.join('-')}` : ''
  useEffect(() => {
    setSelected('')
    setHint('')
    if (!hintOn || !st?.code || st.phase !== 'playing') return
    let alive = true
    fetch(`${API}/baloot/${st.code}/hint?name=${encodeURIComponent(me)}`).then(r => r.json())
      .then(j => { if (alive && j?.data?.hint) setHint(j.data.hint) }).catch(() => {})
    return () => { alive = false }
  }, [hintKey, hintOn]) // eslint-disable-line
  useEffect(() => { if (panel === 'profile' || homeTab === 'profile') refreshProfile() }, [panel, homeTab, st?.phase]) // eslint-disable-line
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
    const pct = Math.max(0, Math.min(100, ((g?.seconds_left ?? g?.turn_sec ?? 25) / (g?.turn_sec || 25)) * 100))
    return (
      <div className="flex flex-col items-center gap-0.5 min-w-[64px] max-w-[82px] relative z-10 shrink-0">
        {bubble && <div className="baloot-pop bg-white text-[#17233B] text-sm font-black rounded-2xl px-3 py-1 shadow-lg max-w-[118px] text-center break-words leading-snug">{bubble}</div>}
        <div className="relative w-14 h-14">
          {isTurn && <div className="baloot-ring absolute -inset-1 rounded-full" style={{ background: `conic-gradient(#FFC93C ${pct}%, rgba(255,255,255,.15) ${pct}%)` }} />}
          <div className="absolute inset-[3px] rounded-full overflow-hidden">
            <Avatar name={st?.seats?.[seat] || 'مقعد'} size={50} ring={isTurn ? '#FFC93C' : undefined} />
          </div>
          {isTurn && <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-[#FFC93C] text-[#17233B] text-[11px] font-black rounded-full px-1.5">{g.seconds_left}ث</span>}
        </div>
        <div className="bg-black/80 text-white text-[11px] leading-tight font-black rounded-2xl px-2 py-1 max-w-[104px] text-center break-words">
          <span className={`inline-block w-2 h-2 rounded-full ml-1 ${st?.bots?.[seat] || (st?.presence?.[st?.seats?.[seat]] && Date.now() / 1000 - st.presence[st.seats[seat]] < 8) ? 'bg-[#22C55E]' : 'bg-[#9CA3AF]'}`} />
          {st?.seats?.[seat] || 'مقعد فارغ'}{seat === st?.dealer ? ' · الموزع' : ''}{g?.buyer === seat ? ' · مشتري' : ''}{st?.ready?.[seat] ? ' · جاهز✓' : ''}
          {g?.baloot_seats?.includes(seat) ? ' · بلوت' : ''}
        </div>
        {!!g?.project_announcements?.filter((a: any) => a.seat === seat).length && !g?.projects?.[seat]?.length && (
          <div className="baloot-pop bg-[#7C3AED] text-white text-[11px] font-black rounded-full px-2 py-1 shadow-lg">{g.project_announcements.filter((a: any) => a.seat === seat).flatMap((a: any) => a.types).join(' · ')}</div>
        )}
        {!!g?.projects?.[seat]?.length && (
          <div className="flex flex-col items-center gap-0.5 bg-[#FFC93C] text-[#17233B] rounded-2xl px-1.5 py-1 shadow-lg max-w-[92px] overflow-hidden">
            <span className="text-[11px] font-black leading-none">{g.projects[seat].map((x: any) => x.name).join(' · ')}</span>
            <span className="text-[10px] font-bold">أُعلن نوعه فقط</span>
          </div>
        )}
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
    if (!p) return <div className="w-[74px] h-[104px]" />
    const win = !g?.trick?.length && g?.last_trick?.winner === seat
    const relSeat = (seat - mySeat + 4) % 4
    const tilt = relSeat * 4 - 6
    const from = ['translateY(46px)', 'translateX(46px)', 'translateY(-46px)', 'translateX(-46px)'][relSeat]
    return <div key={p.card.suit + p.card.rank} className="baloot-play-in"
      style={{ ['--from' as any]: from, transform: `rotate(${tilt}deg)` }}>
      <PlayingCard c={p.card} win={win} /></div>
  }

  if (splash && !st) return (
    <main dir="rtl" className="min-h-screen bg-[#140B18] text-white flex flex-col items-center justify-center gap-4 p-6 text-center"
      style={{ fontFamily: "'Baloo Bhaijaan 2','IBM Plex Sans Arabic','Cairo',system-ui,sans-serif", backgroundImage: 'radial-gradient(circle at 50% 32%,rgba(255,201,60,.28),transparent 52%),linear-gradient(165deg,#2A1230,#140B18 65%)' }}>
      <GameArt kind="baloot" size={118} />
      <h1 className="text-6xl font-black">بلوت</h1>
      <p className="font-black text-[#FFC93C]">جلسة حنكة · مجلسك جاهز</p>
      <div className="w-44 h-2 rounded-full bg-white/15 overflow-hidden"><div className="h-full w-2/3 bg-[#FFC93C] rounded-full animate-pulse" /></div>
      <button onClick={() => setSplash(false)} className="px-10 py-3.5 rounded-full bg-[#FFC93C] text-[#17233B] text-xl font-black border-4 border-white shadow-[0_6px_0_#000] cursor-pointer">ادخل الآن</button>
    </main>
  )
  if (!st) return (
    <main dir="rtl" style={{ fontFamily: "'Baloo Bhaijaan 2','IBM Plex Sans Arabic','Cairo',system-ui,sans-serif", backgroundImage: 'radial-gradient(circle at 50% -6%,rgba(255,201,60,.22),transparent 46%),radial-gradient(circle at 88% 30%,rgba(124,58,237,.20),transparent 42%),linear-gradient(170deg,#232F4A,#141B2C 70%)' }} className="fixed inset-0 overflow-y-auto bg-[#1B2436] text-white px-4 pt-2 pb-24">
      <div className="max-w-md mx-auto min-h-full flex flex-col justify-center gap-2.5 text-center">
        <HeroScene />
        <h1 className="text-4xl font-black -mt-2">بلوت</h1>
        <p className="font-bold text-white text-sm -mt-1">صن وحكم ومشاريع ودبل، صكة نحو ١٥٢ أو جولة تعليمية واحدة، كضيف فورًا أو مع أصدقائك</p>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="اسمك (اختياري)"
          className="w-full text-center text-lg font-black rounded-full py-3 text-[#17233B]" maxLength={30} />
        <button onClick={() => {
          setName(''); setSavedRoom(''); setServerProfile(null); setMyRank(0)
          setStats({ played: 0, won: 0, projects: 0, streak: 0, rating: 1000, daily: '' })
          try { localStorage.removeItem('hanka-guest'); localStorage.removeItem('baloot-room'); localStorage.removeItem('baloot-stats') } catch { /* */ }
          showToast('بدأت كضيف نظيف، بلا صكة سابقة')
        }} className="text-sm font-black underline text-white cursor-pointer">ابدأ كضيف نظيف بلا صكة سابقة</button>
        <div className="flex gap-2 font-black">
          {[['easy', 'سهل · يغلط كثير'], ['normal', 'عادي · متوازن'], ['hard', 'محنك · يحسب ويدبّل']].map(([v, l]) => (
            <button key={v} onClick={() => setLevel(v)} className={`flex-1 py-2 rounded-full border-2 cursor-pointer ${level === v ? 'bg-[#FFC93C] text-[#17233B] border-black' : 'bg-white/20 text-white border-white/40'}`}>{l}</button>
          ))}
        </div>
        <div className="flex gap-2 font-black">
          {[['slow', 'هادئة · دور ٣٠ث'], ['normal', 'عادية · دور ٢٠ث'], ['fast', 'سريعة · دور ١٢ث']].map(([v, l]) => (
            <button key={v} onClick={() => setSpeed(v)} className={`flex-1 py-2 rounded-full border-2 cursor-pointer ${speed === v ? 'bg-[#38BDF8] text-[#17233B] border-black' : 'bg-white/20 text-white border-white/40'}`}>{l}</button>
          ))}
        </div>
        <button disabled={!!busy} onClick={() => create('normal')}
          className="w-full py-4 leading-none rounded-[32px] bg-gradient-to-b from-[#4ADE80] to-[#16A34A] text-white text-3xl font-black border-4 border-black shadow-[0_8px_0_#000] cursor-pointer disabled:opacity-60 active:translate-y-1">
          {busy || <span className="inline-flex items-center gap-2"><Icon n="play" size={30} /> العب الآن</span>}</button>
        <div className="grid grid-cols-2 gap-2.5">
          <button disabled={pending} onClick={() => create('bots')} className="py-3.5 rounded-3xl bg-[#22C55E] text-white text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer disabled:opacity-60">لعبة ودية<br /><span className="text-sm font-bold">مع خويّك البوت، بلا تصنيف</span></button>
          <button disabled={pending} onClick={() => create('normal')} className="py-3.5 rounded-3xl bg-[#0EA5E9] text-white text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer disabled:opacity-60">لعبة عادية مصنّفة<br /><span className="text-sm font-bold">صكة كاملة نحو {String(target).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)])} ضد بوتات</span></button>
          <button disabled={pending} onClick={() => create('single')} className="py-3.5 rounded-3xl bg-[#FFC93C] text-[#17233B] text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer disabled:opacity-60">جولة واحدة<br /><span className="text-sm font-bold">جولة فقط، بلا صكة وبلا تصنيف</span></button>
          <button disabled={pending} onClick={() => create('room')} className="py-3.5 rounded-3xl bg-white text-[#17233B] text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer disabled:opacity-60">أنشئ<br /><span className="text-sm font-bold">طاولة أصدقاء برمز واختيار خويّك</span></button>
          <button onClick={() => create('daily')} className="py-3.5 rounded-3xl bg-[#7C3AED] text-white text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer col-span-2">تحدي اليوم · الهدف صكة نحو ٧٦<br /><span className="text-sm font-bold">نفس التوزيعة للكل اليوم، أكملها لتأخذ شارة اليوم{stats.daily === new Date().toISOString().slice(0, 10) ? ' · خلصته اليوم ✓' : ''}</span></button>
        </div>
        {homeTab === 'lobby' && (
          <PanelShell title="اللوبي والطاولات العامة" onClose={() => setHomeTab('play')}>
        {/* هدف وطاولة عامة ومسابقة */}
        <div className="flex gap-2 font-black">
          {[76, 152, 228].map(t => (
            <button key={t} onClick={() => setTarget(t)} className={`flex-1 py-2 rounded-full border-2 cursor-pointer ${target === t ? 'bg-white text-[#17233B] border-black' : 'bg-white/20 text-white border-white/40'}`}>نحو {t}</button>
          ))}
          <button onClick={() => setIsPublic(!isPublic)} className={`flex-1 py-2 rounded-full border-2 cursor-pointer ${isPublic ? 'bg-[#22C55E] border-black' : 'bg-white/20 text-white border-white/40'}`}>{isPublic ? 'طاولة عامة ✓' : 'طاولة خاصة'}</button>
        </div>
        <input value={tableName} onChange={e => setTableName(e.target.value)} placeholder="اسم الطاولة (اختياري)"
          className="w-full text-center font-black rounded-full py-2.5 text-[#17233B]" maxLength={40} />
        <button onClick={() => create('tournament')} className="w-full py-4 rounded-3xl bg-gradient-to-l from-[#B45309] to-[#FFC93C] text-[#17233B] text-lg font-black border-[3px] border-black shadow-[0_5px_0_#000] cursor-pointer">مسابقة رمزية · نحو ٢٢٨<br /><span className="text-sm font-bold">طاولة عامة وتصنيف وشارات، بلا رسوم ولا متجر</span></button>
        <div className="bg-white/10 rounded-3xl p-4 text-right space-y-2">
          <div className="flex justify-between items-center"><p className="font-black text-lg">لوبي الطاولات العامة</p>
            <button className="text-sm font-black underline cursor-pointer" onClick={() => fetch(`${API}/baloot/lobby/tables`).then(r => r.json()).then(j => j?.data && setLobby(j.data)).catch(() => {})}>تحديث</button></div>
          {(lobby.tables || []).length ? lobby.tables.map((t: any) => (
            <div key={t.code} className="flex items-center gap-2 bg-black/30 rounded-2xl p-2.5">
              <div className="flex-1 min-w-0"><p className="font-black truncate">{t.table_name}</p>
                <p className="text-xs font-bold text-white">{t.phase === 'lobby' ? 'بانتظار لاعبين' : 'جارية، تقدر تشاهد'} · {{tutorial:'جولة تعليمية',single:'جولة واحدة',daily:'تحدي اليوم',tournament:'مسابقة',bots:'ودية',room:'أصدقاء',normal:'عادية مصنّفة'}[t.mode as string] || 'بلوت'}{t.target ? ` نحو ${t.target}` : ''} · {{easy:'سهل',normal:'عادي',hard:'محنك'}[t.level as string] || ''} · {{slow:'هادئة',normal:'عادية',fast:'سريعة'}[t.speed as string] || ''} · {t.seats.filter(Boolean).length}/٤ · مشاهدون {t.spectators}</p></div>
              <button className="px-4 py-2 rounded-full bg-[#22C55E] font-black cursor-pointer" onClick={() => { const n = ensureGuestName(me); setName(n); call('/baloot/join', { code: t.code, name: n }) }}>{t.phase === 'lobby' ? 'اجلس' : 'شاهد'}</button>
            </div>
          )) : <p className="font-bold text-white">لا طاولات عامة الآن، أنشئ أول طاولة وفعّل «طاولة عامة».</p>}
          {!!(lobby.leaderboard || []).length && <>
            <p className="font-black pt-1">تصنيف المحنكين</p>
            {lobby.leaderboard.slice(0, 5).map((r: any, i: number) => (
              <p key={r.name} className={`font-bold text-sm rounded-xl px-2 py-1 ${r.name === me ? 'bg-[#FFC93C] text-[#17233B]' : ''}`}>{i + 1}. {r.name}{r.name === me ? ' (أنت)' : ''} · مستوى {r.level} · تصنيف {r.rating} · فاز {r.won}/{r.played}</p>
            ))}
          </>}
          <p className="font-bold text-sm text-white">مهام اليوم وهدفها في بروفايلك: أكمل تحدي اليوم نحو ٧٦، أعلن مشروعًا، واهدِ خويك هدية رمزية.</p>
          <div className="flex gap-2">{Object.keys(THEMES).map(t => (
            <button key={t} onClick={() => setTheme(t)} className={`flex-1 py-2 rounded-full font-black border-2 cursor-pointer ${theme === t ? 'bg-white text-[#17233B] border-black' : 'bg-white/20 text-white border-white/40'}`}>{t}</button>
          ))}</div>
        </div>
          </PanelShell>
        )}
        {homeTab === 'learn' && (
          <PanelShell title="تعلّم البلوت" onClose={() => setHomeTab('play')}>
        <button onClick={() => setTutorial(!tutorial)} className="w-full py-3 rounded-full bg-white/20 text-white font-black cursor-pointer">تعليم تفاعلي سريع</button>
        {onboard > 0 && (
          <div className="bg-[#2A1230] border-2 border-[#FFC93C]/50 rounded-3xl p-4 space-y-3 font-bold">
            <p className="font-black text-lg">{['١ · اختر نمطك', '٢ · اشترِ بذكاء', '٣ · العب مع خويك'][onboard - 1]}</p>
            <p>{['ودية للتجربة، عادية لصكة كاملة، أو طاولة عامة من اللوبي.', 'صن بلا حكم، حكم بنوع المكشوفة، وأعلن مشاريعك قبل أول ورقة.', 'نقرة واحدة على الورقة القانونية تلعبها فورًا، والقيد يوثق كل جولة.'][onboard - 1]}</p>
            <button className="w-full py-3 rounded-full bg-[#FFC93C] text-[#17233B] font-black cursor-pointer"
              onClick={() => setOnboard(onboard >= 3 ? 0 : onboard + 1)}>{onboard >= 3 ? 'فهمت، يلا نلعب' : 'التالي'}</button>
          </div>
        )}
        <button onClick={() => setOnboard(1)} className="w-full py-2.5 rounded-full bg-white/20 text-white font-black cursor-pointer">جولة تعريفية من ٣ خطوات</button>
        {tutorial && (
          <div className="bg-white/10 rounded-3xl p-4 text-right font-bold space-y-2">
            <p>١) الشراء: ٥ ورقات ومكشوفة. صن بلا حكم، حكم بنوع المكشوفة، أشكل لخويك، بس تمرير.</p>
            <p>٢) بعد الشراء خصمك قد يدبّل، وأنت ترد ثري ثم فور ثم قهوة.</p>
            <p>٣) العب من نفس النوع، وإذا ما عندك دق بالحكم. الخضراء قانونية.</p>
            <p>٤) أعلن مشاريعك قبل أول ورقة بزر الإعلان، وتُكشف بعد أول أكلة. البلوت شايب وبنت الحكم.</p>
            <p>٥) الجولة التعليمية جولة واحدة بلا صكة وبلا إحصاء، وقيد يعرض النشرة، وسوا إذا باقي الأكلات مضمونة لك. الصكة الكاملة نحو ١٥٢.</p>
            <button onClick={() => create('tutorial')} className="w-full py-3 rounded-full bg-[#22C55E] font-black cursor-pointer">جرّب جولة تعليمية الآن · بلا إحصاء</button>
          </div>
        )}
          </PanelShell>
        )}
        {savedRoom && <div className="flex gap-2">
          <button onClick={() => { const n = me || localStorage.getItem('hanka-guest') || ''; if (n) { setName(n); call(`/baloot/join`, { code: savedRoom, name: n }, 'نرجعك لطاولتك…') } else showToast('اكتب اسمك أول عشان نرجعك') }}
            className="flex-1 py-3 rounded-full bg-[#FFC93C] text-[#17233B] font-black border-[3px] border-black cursor-pointer">استئناف طاولتك المحفوظة · {savedRoom}</button>
          <button onClick={() => { setSavedRoom(''); try { localStorage.removeItem('baloot-room') } catch { /* */ } }}
            className="px-4 py-3 rounded-full bg-white/20 text-white font-black cursor-pointer">تجاهلها</button>
        </div>}
        <div className="flex gap-2">
          <input value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="رمز الطاولة"
            className="flex-1 min-w-0 text-center text-lg font-black rounded-full py-3 text-[#17233B]" maxLength={8} />
          <button disabled={!!busy || !joinCode.trim()} onClick={() => { if (joinCode.trim().length !== 5) { showToast('رمز الطاولة ٥ خانات، تأكد منه'); return } const n = ensureGuestName(me); setName(n); feedback('bid'); call('/baloot/join', { code: joinCode, name: n }, 'ندخّلك الطاولة…') }}
            className="px-6 rounded-full bg-[#38BDF8] text-[#17233B] font-black border-[3px] border-black cursor-pointer disabled:opacity-50">{busy ? '…' : 'ادخل'}</button>
        </div>
        {toast && <p className="bg-[#C81E3A] rounded-2xl py-2 font-black">{toast}</p>}
        {homeTab === 'profile' && (
          <PanelShell title="بروفايلي ومهامي وشاراتي" onClose={() => setHomeTab('play')}>
        <div className="bg-white/10 rounded-3xl p-4 text-right font-bold text-sm space-y-1">
          <p>{myRank ? `ترتيبك في المتصدرين ${myRank} · ` : ''}مستواك {serverProfile?.level || playerLevel} · تصنيفك {serverProfile?.rating ?? stats.rating ?? 1000} · سلسلة فوز {serverProfile?.streak ?? stats.streak ?? 0} · لعبت {serverProfile?.played ?? stats.played} · فزت {serverProfile?.won ?? stats.won} · مشاريع {serverProfile?.projects ?? stats.projects} · كبوت {serverProfile?.kaboot || 0} · سوا {serverProfile?.sawa || 0} · هدايا وصلتك {serverProfile?.gifts_received ?? serverProfile?.gifts ?? 0} · أهديت {serverProfile?.gifts_sent || 0}</p>
          <p>{(serverProfile?.badges?.length ? serverProfile.badges : badges).length ? 'شاراتك: ' + (serverProfile?.badges?.length ? serverProfile.badges : badges).join(' · ') : 'العب أول صكة وخذ أول شارة'}</p>
          {!!serverProfile?.missions?.length && <div className="space-y-1 pt-1">
            <p className="font-black">مهام اليوم الحقيقية</p>
            {serverProfile.missions.map((m: any) => <p key={m.id} className="bg-black/25 rounded-xl px-3 py-1.5">{m.done ? '✓' : '○'} {m.name} <span className="text-[#FFC93C]">· {m.reward}</span></p>)}
          </div>}
        </div>
          </PanelShell>
        )}
        <Link href="/" className="inline-block font-black underline text-sm">رجوع للجلسة</Link>
      </div>
      <nav className="fixed inset-x-2 bottom-2 z-50 max-w-md mx-auto grid grid-cols-4 gap-1 bg-[#141B2C]/95 backdrop-blur border border-white/15 rounded-[26px] p-1.5 shadow-2xl" aria-label="تنقل بلوت">
        {[['play', 'play', 'العب'], ['lobby', 'users', 'اللوبي'], ['learn', 'grad', 'تعلّم'], ['profile', 'user', 'بروفايلي']].map(([t, ic, l]: any) => (
          <button key={t} onClick={() => { setHomeTab(homeTab === t && t !== 'play' ? 'play' : t); feedback('tap') }}
            className={`py-2.5 rounded-[20px] font-black flex flex-col items-center gap-0.5 cursor-pointer ${homeTab === t ? 'bg-[#FFC93C] text-[#17233B]' : 'text-white'}`}>
            <Icon n={ic} size={21} /><span className="text-xs">{l}</span>
          </button>
        ))}
      </nav>
    </main>
  )

  const inviteUrl = typeof window !== 'undefined' ? `${window.location.origin}/baloot?code=${st.code}` : st.code
  const projCount = (n: string) => (g?.my_projects || []).filter((p: any) => p.name === n).length
  const kindLabel = !g ? '' : (g.phase === 'bid1' || g.phase === 'bid2') ? 'الشراء' :
    g.sun ? 'صن' : g.trump ? `حكم ${SUIT_AR[g.trump]} ${g.trump}` : ''
  return (
    <main dir="rtl" style={{ fontFamily: "'Baloo Bhaijaan 2','IBM Plex Sans Arabic','Cairo',system-ui,sans-serif", backgroundImage: 'radial-gradient(circle at 50% -4%,rgba(255,201,60,.18),transparent 44%),linear-gradient(170deg,#232F4A,#121826 72%)' }} className="fixed inset-0 overflow-hidden bg-[#1B2436] text-white px-2 pt-2 pb-2">
      <style>{`
          @keyframes baloot-deal{from{opacity:0;transform:translateY(30px) rotate(-5deg) scale(.82)}to{opacity:1;transform:none}}
          @keyframes baloot-play{from{opacity:0;transform:var(--from) scale(.8)}to{opacity:1;transform:none}}
          .baloot-play-in{animation:baloot-play .32s cubic-bezier(.2,1.4,.4,1) both}
          @keyframes baloot-pop{0%{opacity:0;transform:scale(.6) translateY(8px)}60%{transform:scale(1.08)}100%{opacity:1;transform:none}}
          .baloot-pop{animation:baloot-pop .28s ease-out both}
          @keyframes baloot-drawer{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
          .baloot-drawer{animation:baloot-drawer .3s ease-out both}
          @keyframes baloot-ring{0%,100%{filter:brightness(1)}50%{filter:brightness(1.35)}}
          .baloot-ring{animation:baloot-ring 1.1s ease-in-out infinite}
          @keyframes baloot-confetti{0%{transform:translateY(0) rotate(0);opacity:1}100%{transform:translateY(340px) rotate(560deg);opacity:0}}
          .baloot-confetti{animation:baloot-confetti 2.2s ease-in both}
          @media (prefers-reduced-motion: reduce){.baloot-confetti,.baloot-ring,.baloot-play-in,.baloot-pop{animation:none!important}}
        `}</style>
      <div className="w-full max-w-xl mx-auto h-full flex flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="text-center">
            <div className="text-2xl font-black">بلوت</div>
            <button onClick={() => { navigator.clipboard?.writeText(st.code); showToast('نُسخ رمز الطاولة') }} className="text-xs font-bold text-white cursor-pointer underline">رمز {st.code} · {{tutorial:'جولة تعليمية',single:'جولة واحدة',daily:'تحدي اليوم نحو ٧٦',tournament:'مسابقة نحو ٢٢٨',bots:'ودية',room:'طاولة أصدقاء',normal:'عادية'}[st.mode as string] || 'بلوت'}{st.target ? ` · نحو ${st.target}` : ''}</button>
            <div className={`text-[11px] font-black ${connected ? 'text-[#4ADE80]' : 'text-[#FB7185]'}`}>{connected ? '● متصل' : '● انقطع الاتصال، نحاول نرجع…'}</div>
          </div>
          <div className="flex gap-1.5">
            <button onClick={() => setPanel(panel === 'friends' ? '' : 'friends')} className="w-11 h-11 rounded-full bg-white/15 cursor-pointer flex items-center justify-center" aria-label="الأصدقاء"><Icon n="users" /></button>
            <button onClick={() => setPanel(panel === 'chat' ? '' : 'chat')} className="w-11 h-11 rounded-full bg-white/15 cursor-pointer flex items-center justify-center" aria-label="رسائل"><Icon n="chat" /></button>
            <button onClick={() => setPanel(panel === 'menu' ? '' : 'menu')} className="w-11 h-11 rounded-full bg-white/15 cursor-pointer flex items-center justify-center" aria-label="قائمة"><Icon n="menu" /></button>
          </div>
        </div>

        {st.paused && <div className="bg-[#FFC93C] text-[#17233B] rounded-2xl py-2 px-3 font-black text-center flex items-center justify-between gap-2">
          <span>اللعبة موقوفة مؤقتًا{panel ? ' عشان اللوحة مفتوحة' : ''}</span>
          {!panel && <button className="bg-[#17233B] text-white rounded-full px-4 py-1.5 cursor-pointer" onClick={() => call(`/baloot/${st.code}/pause`, { name: me, paused: false, reason: `manual:${me}` })}>أكمل</button>}
        </div>}
        {hintOn && hint && <div className="bg-[#065F5B] border border-[#5EEAD4]/60 rounded-2xl py-2 px-3 font-black text-xs leading-snug shrink-0 flex items-start gap-2"><span className="flex-1">تلميح خاص لك: {hint}</span><button onClick={() => { setHintOn(false); setHint('') }} className="shrink-0 bg-white text-[#17233B] rounded-full px-2.5 py-0.5 cursor-pointer">إخفاء</button></div>}


        {panel === 'menu' && (
          <PanelShell title="قائمة اللعبة" onClose={closePanel}><div className="space-y-1 font-black">
            <Link href="/" className="flex items-center gap-2 py-2"><Icon n="home" /> الرئيسية</Link>
            <button className="block w-full text-right py-2 cursor-pointer" onClick={() => setPanel('notif')}><span className="inline-flex items-center gap-2"><Icon n="bell" /> الإشعارات</span></button>
            <button className="block w-full text-right py-2 cursor-pointer" onClick={() => setPanel('info')}><span className="inline-flex items-center gap-2"><Icon n="info" /> معلومات اللعبة</span></button>
            <button className="block w-full text-right py-2 cursor-pointer" onClick={() => setPanel('settings')}><span className="inline-flex items-center gap-2"><Icon n="gear" /> إعدادات اللعبة</span></button>
            <button className="block w-full text-right py-2 cursor-pointer" onClick={async () => { await call(`/baloot/${st.code}/pause`, { name: me, paused: !(st.pause_reasons || []).includes(`manual:${me}`), reason: `manual:${me}` }); setPanel('') }}><span className="inline-flex items-center gap-2"><Icon n={(st.pause_reasons || []).includes(`manual:${me}`) ? 'play' : 'pause'} /> {(st.pause_reasons || []).includes(`manual:${me}`) ? 'أكمل اللعبة' : 'أوقف اللعبة'}</span></button>
            <button className="block w-full text-right py-2 text-red-200 cursor-pointer" onClick={() => setPanel('leave')}><span className="inline-flex items-center gap-2"><Icon n="exit" /> غادر</span></button>
          </div></PanelShell>
        )}
        {panel === 'leave' && (
          <PanelShell title="مغادرة الطاولة" onClose={closePanel}><div className="text-center space-y-3">
            <p className="font-black text-lg">تغادر الطاولة؟ بيكمل بوت مكانك حتى ما تعلق اللعبة على الشلة، وتقدر تبدأ من جديد من الرئيسية.</p>
            <div className="flex gap-2">
              <button onClick={async () => { await call(`/baloot/${st.code}/leave`, { name: me }); setSt(null); setPanel(''); setSavedRoom(''); try { localStorage.removeItem('baloot-room') } catch { /* */ } }}
                className="flex-1 py-3 rounded-full bg-[#C81E3A] text-white font-black cursor-pointer">نعم، غادر</button>
              <button onClick={() => setPanel('')} className="flex-1 py-3 rounded-full bg-white text-[#17233B] font-black cursor-pointer">أبقى</button>
            </div>
          </div></PanelShell>
        )}
        {panel === 'notif' && (
          <PanelShell title="الإشعارات" onClose={closePanel}><div className="space-y-1.5 font-bold">
            {!!social?.notifications?.length && social.notifications.slice(0, 8).map((n: any) => <p key={n.id}>• {n.title} — {n.body}</p>)}
            {(g?.bid_log || []).slice(-6).map((l: string, i: number) => <p key={i}>• {l}</p>)}
            {(st.chat || []).slice(-4).map((c: any, i: number) => <p key={'c' + i}>{c.name}: {c.text}</p>)}
            {!g?.bid_log?.length && !st.chat?.length && !social?.notifications?.length && <p>لا إشعارات بعد</p>}
          </div></PanelShell>
        )}
        {panel === 'info' && (
          <PanelShell title="معلومات اللعبة" onClose={closePanel}><div className="space-y-1.5 font-bold">
            <p>٤ لاعبين شركاء، ٣٢ ورقة. شراء مرحلتين: بس/صن/حكم/أشكل ثم حكم ثاني، وبعده دبل/ثري/فور/قهوة.</p>
            <p>المشاريع سرا وخمسين ومية وأربعمية وبلوت، وتُكشف بعد أول أكلة. الحساب ١٦ حكم و٢٦ صن نحو ١٥٢.</p>
            <p>قيد يعرض نشرة الصكة، وسوا ينهي الجولة إذا باقي الأكلات لك مضمونة.</p>
            <p>الأشكل للموزع أو اللي على يساره في اللفة الأولى: أنت المشتري صن وخويك ياخذ المكشوفة. مشاريع غيرك ما تظهر إلا نوعها إذا أعلنها، ولا تُكشف ورقاتها. إلزام الزيادة على الحكم مطبق: اتبع الحكم وكبّر إن قدرت، وخصمك الماسك يلزمك الدق والتكبير إن أمكن.</p>
            <p className="text-[#FFC93C]">بلوت جلسة حنكة · رسوم وكود وتعليق أصلية بهوية المجلس.</p>
          </div></PanelShell>
        )}
        {panel === 'settings' && (
          <PanelShell title="إعدادات اللعبة" onClose={closePanel}><div className="space-y-2 font-black">
            <button className="block w-full text-right py-2 text-white cursor-pointer" onClick={async () => {
              const r = await fetch(`${API}/baloot/${st.code}/hint?name=${encodeURIComponent(me)}`).then(x => x.json()).catch(() => null)
              setHintOn(true); setHint(r?.data?.hint || ''); setPanel('')
            }}><span className="inline-flex items-center gap-2"><Icon n="bulb" /> تلميح خاص يشرح لي</span></button>
            <button className="block w-full text-right py-2 text-white cursor-pointer" onClick={() => setPanel('profile')}><span className="inline-flex items-center gap-2"><Icon n="user" /> بروفايلي ومستواي وشاراتي</span></button>
            {[['الصوت', sound, setSound], ['التعليق العربي', commentary, setCommentary], ['موسيقى المجلس', music, setMusic], ['تلميح خاص متجدد (اختياري)', hintOn, setHintOn], ['الاهتزاز', vibrate, setVibrate], ['تأكيد الورقة بضغطتين', confirmCard, setConfirmCard]].map(([l, v, fn]: any) => (
              <button key={l} onClick={() => fn(!v)} className="flex w-full justify-between py-2.5 px-3 rounded-2xl bg-white/15 border border-white/25 text-white cursor-pointer">
                <span>{l}</span><span className={`rounded-full px-3 py-0.5 ${v ? 'bg-[#22C55E] text-white' : 'bg-white text-[#17233B]'}`}>{v ? 'مفعّل' : 'موقف'}</span>
              </button>
            ))}
            <div className="grid grid-cols-4 gap-2">{Object.keys(THEMES).map(t => (
              <button key={t} onClick={() => setTheme(t)} className={`py-2 rounded-full border-2 text-sm cursor-pointer ${theme === t ? 'bg-[#FFC93C] text-[#17233B] border-black' : 'bg-white/20 text-white border-white/40'}`}>طاولة {t}</button>
            ))}</div>
            <p className="font-bold text-white">مهلة الدور {g?.turn_sec || 20} ثانية وسرعة البوت {{ slow: 'هادئة', normal: 'عادية', fast: 'سريعة جدًا' }[st.speed as string] || 'عادية'}، وعند الغياب يكمل البوت بهدوء. التلميح خاص بشاشتك ومقفول حتى تفعّله. مستوى البوت {{ easy: 'سهل', normal: 'عادي', hard: 'محنك' }[st.level as string] || 'عادي'} وسرعته {{ slow: 'هادئة', normal: 'عادية', fast: 'سريعة' }[st.speed as string] || 'عادية'}. إعداداتك محفوظة على جوالك.</p>
          </div></PanelShell>
        )}
        {panel === 'profile' && (
          <PanelShell title="بروفايلي" onClose={closePanel}><div className="text-center space-y-2">
            <div className="flex justify-center"><Avatar name={me} size={86} /></div>
            <div className="text-3xl font-black">{me}</div>
            <div className="font-black text-[#FFC93C]">المستوى {serverProfile?.level || playerLevel}</div>
            <div className="grid grid-cols-3 gap-2">
              {[['التصنيف', serverProfile?.rating ?? stats.rating ?? 1000], ['سلسلة فوز', serverProfile?.streak ?? stats.streak ?? 0], ['لعبت', serverProfile?.played ?? stats.played],
                ['فزت', serverProfile?.won ?? stats.won], ['مشاريع', serverProfile?.projects ?? stats.projects], ['هدايا وصلتك', serverProfile?.gifts_received ?? serverProfile?.gifts ?? 0]].map(([l, v]: any) => (
                <div key={l} className="bg-black/35 rounded-2xl py-2.5 border border-white/15">
                  <div className="text-xl font-black text-[#FFC93C]">{v}</div>
                  <div className="text-[11px] font-black text-white">{l}</div>
                </div>
              ))}
            </div>
            {!!(serverProfile?.missions || st.missions)?.length && <div className="text-right space-y-1">
              <p className="font-black">مهام اليوم</p>
              {(serverProfile?.missions || st.missions).map((m: any) => <p key={m.id} className="font-bold text-sm bg-black/25 rounded-xl px-3 py-1.5">{m.done ? '✓ ' : '○ '}{m.name} <span className="text-[#FFC93C]">· {m.reward}</span></p>)}
            </div>}
            {!!st.history?.length && <p className="font-bold text-sm">سجل الصكة: {st.history.map((h: any) => `${h.scores[myTeam]}-${h.scores[1 - myTeam]}`).join(' ← ')}</p>}
            <div className="flex flex-wrap justify-center gap-1.5">{(serverProfile?.badges?.length ? serverProfile.badges : badges).length ? (serverProfile?.badges?.length ? serverProfile.badges : badges).map((b: string) => <span key={b} className="inline-flex items-center gap-1 bg-[#FFC93C] text-[#17233B] rounded-full px-2.5 py-1 text-xs font-black"><Icon n="star" size={15} />{b}</span>) : <span className="font-bold text-white">لا شارات بعد</span>}</div>
            <p className="font-black">هدايا وصلتك {serverProfile?.gifts_received ?? serverProfile?.gifts ?? 0} · أهديت {serverProfile?.gifts_sent || 0} — اختر هدية لخويّك:</p>
            <div className="flex justify-center gap-2">
              {['🎁', '🌹', '☕', '🏆', '👑', '💎'].map(e => (
                <button key={e} onClick={async () => {
                  feedback('gift')
                  await call(`/baloot/${st.code}/chat`, { name: me, text: e, to_seat: (mySeat + 2) % 4 })
                  refreshProfile(); setPanel('')
                }} className="bg-white/10 rounded-2xl px-2 py-1.5 cursor-pointer" aria-label="أرسل هدية لخويك"><EmoteFace e={e} /></button>
              ))}
            </div>
          </div></PanelShell>
        )}
        {(panel === 'friends' || panel === 'share') && (
          <PanelShell title={`الأصدقاء والدعوة — طاولة ${st.code}`} onClose={closePanel}><div className="space-y-2">
            {st.seats.map((s: any, i: number) => (
              <div key={i} className="flex items-center justify-between bg-white/5 rounded-2xl px-3 py-2 font-black">
                <button className="flex items-center gap-2 min-w-0 text-right cursor-pointer underline" onClick={() => {
                  if (!s) return
                  if (st.bots[i]) { setFriendProfile({ username: s, display_name: s, bot_style: st.bot_styles?.[s] || 'بوت مجلس حنكة', badges: [] }); return }
                  fetch(`${API}/baloot/profile/${encodeURIComponent(s)}`).then(r => r.json()).then(j => setFriendProfile({ username: s, display_name: s, ...(j?.data?.profile || {}) })).catch(() => setFriendProfile({ username: s, display_name: s }))
                }}><Avatar name={s || 'مقعد'} size={34} /><span className="truncate">{s || 'مقعد فارغ'}{i === mySeat ? ' (أنت)' : i === (mySeat + 2) % 4 ? ' (خويّك)' : st.bots[i] ? ' (بوت)' : ''}</span></button>
                <button onClick={() => { setChatScope(i === (mySeat + 2) % 4 ? 'partner' : 'table'); setPanel('chat') }} className="shrink-0 text-sm bg-white/20 text-white rounded-full px-3 py-1 cursor-pointer">{i === (mySeat + 2) % 4 ? 'دردشة خاصة' : 'دردشة'}</button>
              </div>
            ))}
            <div className="bg-black/25 rounded-2xl p-3 space-y-2">
              <p className="font-black">أصدقاؤك في جلسة حنكة</p>
              {social?.error && <p className="font-bold text-[#FDE68A]">{social.error} — تقدر تدعو بالرابط أو واتساب تحت.</p>}
              {(social?.friends || []).map((f: any) => (
                <div key={f.username} className="flex items-center justify-between gap-2 bg-white/5 rounded-2xl px-3 py-2 font-black">
                  <button className="min-w-0 truncate text-right cursor-pointer underline" onClick={() => fetch(`${API}/baloot/profile/${encodeURIComponent(f.display_name || f.username)}`).then(r => r.json()).then(j => setFriendProfile({ ...f, ...(j?.data?.profile || {}) })).catch(() => setFriendProfile(f))}><span className={`inline-block w-2.5 h-2.5 rounded-full ml-1 ${f.online ? 'bg-[#22C55E]' : 'bg-[#9CA3AF]'}`} />
                    {f.display_name || f.username} <span className="text-xs text-white">{f.online ? (f.status === 'in_game' ? 'يلعب الآن' : 'متصل الآن') : 'غير متصل'}{f.player_id ? ` · ${f.player_id}` : ''}</span></button>
                  <button className="shrink-0 px-3 py-1.5 rounded-full bg-[#22C55E] text-sm cursor-pointer" onClick={async () => {
                    try { await socialCall('/friends/invite-room', { friend: f.username, game: 'بلوت', room_code: st.code, url: `/baloot?code=${st.code}` }); showToast(`وصلت دعوة الطاولة إلى ${f.display_name || f.username}`) }
                    catch (e: any) { showToast(e?.message || 'تعذرت الدعوة') }
                  }}>ادعُ للطاولة</button>
                </div>
              ))}
              {!!social && !social.error && !(social.friends || []).length && <p className="font-bold">لا أصدقاء بعد، ابحث بالاسم أو رقم اللاعب.</p>}
              <div className="flex gap-2">
                <input value={friendQuery} onChange={e => setFriendQuery(e.target.value)} placeholder="ابحث باسم صديق أو رقمه"
                  className="flex-1 min-w-0 rounded-full px-4 py-2.5 text-[#17233B] font-bold" />
                <button className="px-5 rounded-full bg-[#38BDF8] text-[#17233B] font-black cursor-pointer" onClick={async () => {
                  try { setFriendResults(await socialCall('/friends/search', { query: friendQuery }) || []) }
                  catch (e: any) { showToast(e?.message || 'تعذر البحث') }
                }}>بحث</button>
              </div>
              {friendResults.map((f: any) => (
                <div key={f.username} className="flex items-center justify-between gap-2 bg-white/5 rounded-2xl px-3 py-2 font-black">
                  <span className="min-w-0 truncate"><span className={`inline-block w-2.5 h-2.5 rounded-full ml-1 ${f.online ? 'bg-[#22C55E]' : 'bg-[#9CA3AF]'}`} />
                    {f.display_name || f.username} <span className="text-xs text-white">{f.online ? 'متصل' : 'غير متصل'} · {f.player_id || ''}</span></span>
                  {f.relation === 'friend'
                    ? <button className="shrink-0 px-3 py-1.5 rounded-full bg-[#22C55E] text-sm cursor-pointer" onClick={async () => { try { await socialCall('/friends/invite-room', { friend: f.username, game: 'بلوت', room_code: st.code, url: `/baloot?code=${st.code}` }); showToast('وصلته الدعوة') } catch (e: any) { showToast(e?.message || 'تعذرت الدعوة') } }}>ادعُ</button>
                    : <button className="shrink-0 px-3 py-1.5 rounded-full bg-[#FFC93C] text-[#17233B] text-sm cursor-pointer" onClick={async () => { try { const d = await socialCall('/friends/request', { target: f.username }); setSocial((prev: any) => ({ ...(prev || {}), ...d })); showToast('انرسل طلب الصداقة') } catch (e: any) { showToast(e?.message || 'تعذر الطلب') } }}>أضف صديقًا</button>}
                </div>
              ))}
            </div>
            {friendProfile && <div className="bg-[#FFC93C] text-[#17233B] rounded-3xl p-3 font-black text-center">
              <div className="flex justify-center"><Avatar name={friendProfile.display_name || friendProfile.username} size={58} /></div>
              <p>{friendProfile.display_name || friendProfile.username} · مستوى {friendProfile.level || 1} · تصنيف {friendProfile.rating || 1000}</p>
              {friendProfile.bot_style
                ? <p className="text-sm">أسلوبه: {friendProfile.bot_style}</p>
                : <p className="text-sm">لعب {friendProfile.played || 0} · فاز {friendProfile.won || 0} · جولات فاز بها {friendProfile.round_wins || 0} · مشاريع {friendProfile.projects || 0} · كبوت {friendProfile.kaboot || 0} · سوا {friendProfile.sawa || 0} · سلسلة {friendProfile.streak || 0} · هدايا وصلته {friendProfile.gifts_received ?? friendProfile.gifts ?? 0}</p>}
              <p className="text-sm">{(friendProfile.badges || []).join(' · ') || 'لا شارات بعد'}</p>
            </div>}
            <div className="flex gap-2">
              <button onClick={() => { navigator.clipboard?.writeText(inviteUrl); showToast('نُسخ رابط الدعوة') }}
                className="flex-1 py-3 rounded-full bg-[#38BDF8] text-[#17233B] font-black cursor-pointer">مشاركة الرابط</button>
              <a href={`https://wa.me/?text=${encodeURIComponent('تعال نلعب بلوت في جلسة حنكة: ' + inviteUrl)}`} target="_blank" rel="noreferrer"
                className="flex-1 py-3 rounded-full bg-[#22C55E] text-white font-black text-center">دعوة واتساب</a>
            </div>
          </div></PanelShell>
        )}
        {panel === 'chat' && (
          <PanelShell title={chatScope === 'partner' ? 'دردشة خاصة مع خويّك' : 'رسائل الطاولة وإيموتس'} onClose={closePanel}><div className="space-y-2">
            {!!st.chat?.length && <div className="max-h-28 overflow-y-auto space-y-1 bg-black/30 rounded-2xl p-2">
              {st.chat.filter((c: any) => (c.scope || 'table') === chatScope).slice(-8).map((c: any, i: number) => <p key={i} className="font-bold text-sm"><b>{c.name}{c.scope === 'partner' ? ' · خاصة' : ''}:</b> {c.text}</p>)}
            </div>}
            <div className="flex rounded-full bg-black/40 p-1 font-black">
              <button onClick={() => setChatScope('table')} className={`flex-1 py-2 rounded-full cursor-pointer ${chatScope === 'table' ? 'bg-[#22C55E] text-white' : 'text-white'}`}>كل الطاولة</button>
              <button onClick={() => setChatScope('partner')} className={`flex-1 py-2 rounded-full cursor-pointer ${chatScope === 'partner' ? 'bg-[#FFC93C] text-[#17233B]' : 'text-white'}`}>خويّي خاصة</button>
            </div>
            <div className="flex gap-2">
              <input value={chatText} onChange={e => setChatText(e.target.value)} maxLength={80} placeholder={chatScope === 'partner' ? 'رسالة خاصة لخويّك' : 'اكتب رسالة للطاولة'}
                className="flex-1 min-w-0 rounded-full px-4 py-2.5 text-[#17233B] font-bold" />
              <button className="px-5 rounded-full bg-[#22C55E] font-black cursor-pointer" onClick={() => { if (chatText.trim()) { call(`/baloot/${st.code}/chat`, { name: me, text: chatText.trim(), scope: chatScope }); setChatText('') } }}>أرسل</button>
            </div>
            <div className="flex items-center gap-2 font-black text-sm"><span>هدية إلى:</span>
              {st.seats.map((n: any, i: number) => n && i !== mySeat && (
                <button key={i} onClick={() => setGiftSeat(i)} className={`px-3 py-1.5 rounded-full cursor-pointer ${giftSeat === i ? 'bg-[#FFC93C] text-[#17233B]' : 'bg-white/20 text-white'}`}>{n}</button>
              ))}
            </div>
            <div className="flex rounded-full bg-black/40 p-1 font-black">
              <button onClick={() => setChatTab('quick')} className={`flex-1 py-2 rounded-full cursor-pointer ${chatTab === 'quick' ? 'bg-[#7C3AED] text-white' : 'text-white'}`}>الرسائل الفورية</button>
              <button onClick={() => setChatTab('emotes')} className={`flex-1 py-2 rounded-full cursor-pointer ${chatTab === 'emotes' ? 'bg-[#7C3AED] text-white' : 'text-white'}`}>إيموتس</button>
            </div>
            {chatTab === 'quick' ? (
              <div className="grid grid-cols-3 gap-2">
                {(st.quick || []).map((q: string) => (
                  <button key={q} onClick={() => { call(`/baloot/${st.code}/chat`, { name: me, text: q, scope: chatScope }); setPanel('') }}
                    className="bg-white text-[#17233B] rounded-xl py-2.5 font-black text-sm cursor-pointer">{q}</button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap justify-center gap-2">
                {(st.emotes || []).map((e: string) => (
                  <button key={e} onClick={() => { call(`/baloot/${st.code}/chat`, { name: me, text: e, to_seat: giftSeat }); setPanel('') }}
                    className="bg-white/10 rounded-2xl w-16 h-16 cursor-pointer flex items-center justify-center" aria-label="إيموت"><EmoteFace e={e} /></button>
                ))}
              </div>
            )}
          </div></PanelShell>
        )}

        {st.phase === 'lobby' && (
          <div className="border-4 border-[#8B6F47] rounded-[28px] p-4 space-y-3 text-center" style={THEMES[theme]?.bg || TABLE_BG}>
            <p className="font-black text-lg">الرجاء اختيار شركائك — اضغط مقعدًا للتبديل معه</p>
            <div className="grid grid-cols-3 grid-rows-3 gap-2 place-items-stretch max-w-sm mx-auto w-full">
              {[null, rel(2), null, rel(1), 'table', rel(3), null, rel(0), null].map((i: any, idx: number) =>
                i === null ? <span key={idx} /> : i === 'table' ? (
                  <div key={idx} className="rounded-full bg-black/45 border-2 border-dashed border-[#FFC93C]/60 flex flex-col items-center justify-center py-3 font-black text-sm">
                    <span>طاولة {st.code}</span><span className="text-[#FFC93C]">{st.target ? `نحو ${st.target}` : 'جولة واحدة'}</span>
                  </div>
                ) : (
                  <button key={idx} onClick={() => call(`/baloot/${st.code}/seat`, { name: me, seat: i })}
                    className={`rounded-2xl py-2.5 px-1 font-black border-[3px] cursor-pointer flex flex-col items-center gap-1 ${i % 2 === myTeam ? 'bg-[#0E7C7B] border-[#FFC93C]' : 'bg-[#26314A] border-white/25'}`}>
                    <Avatar name={st.seats[i] || 'مقعد'} size={40} />
                    <span className="text-xs leading-tight">{st.seats[i] || 'مقعد فارغ'}{i === mySeat ? ' (أنت)' : i === (mySeat + 2) % 4 ? ' (خويّك)' : ''}</span>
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
              <button disabled={!!busy} onClick={() => { feedback('bid'); call(`/baloot/${st.code}/start`, { name: me }, 'نوزّع الورق…') }}
                className="w-full py-4 rounded-full bg-[#FFC93C] text-[#17233B] text-xl font-black border-[3px] border-black cursor-pointer disabled:opacity-60">{busy || '▶ بدء اللعبة'}</button>
            </>}
            {st.host !== me && <p className="font-bold">بانتظار المضيف يبدأ…</p>}
          </div>
        )}

        {st.phase !== 'lobby' && g && (
          <>
            <div className="flex-1 min-h-[285px] border-[7px] border-[#7C4A21] rounded-[52px] px-1 py-2 relative overflow-hidden flex flex-col justify-between shadow-[inset_0_0_90px_rgba(0,0,0,.55),inset_0_0_0_3px_rgba(255,201,60,.45),inset_0_0_0_9px_rgba(124,74,33,.55),0_18px_40px_rgba(0,0,0,.5)]" style={THEMES[theme]?.bg || TABLE_BG}>
              <div className="absolute top-3 left-3 z-20 flex flex-col items-start gap-1" dir="rtl">
                <div className="bg-[#14532D] border-2 border-[#4ADE80] rounded-full px-3 py-1 text-center shadow-lg">
                  <span className="text-[11px] font-black text-white">لنا </span><span className="font-black text-white">{st.scores[myTeam]}</span>
                </div>
                <div className="bg-[#881337] border-2 border-[#FB7185] rounded-full px-3 py-1 text-center shadow-lg">
                  <span className="text-[11px] font-black text-white">لهم </span><span className="font-black text-white">{st.scores[1 - myTeam]}</span>
                </div>
                <div className="bg-black/70 border border-white/25 rounded-full px-2 py-1 text-[11px] font-black">{st.target ? `نحو ${st.target}` : 'جولة واحدة'}</div>
              </div>
              <div className="absolute inset-3 rounded-[44px] border-2 border-dashed border-[#FFC93C]/25 pointer-events-none" />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none" aria-hidden="true">
                <svg width="190" height="190" viewBox="0 0 100 100" className="opacity-[.13]">
                  <circle cx="50" cy="50" r="46" fill="none" stroke="#FFC93C" strokeWidth="1.6" />
                  <circle cx="50" cy="50" r="36" fill="none" stroke="#FFF7E0" strokeWidth="1" strokeDasharray="3 4" />
                  {Array.from({length:12},(_,i)=>(<polygon key={i} transform={`rotate(${i*30} 50 50)`} points="50,7 53.5,16 50,13 46.5,16" fill="#FFC93C" />))}
                  <text x="50" y="55" textAnchor="middle" fontSize="13" fontWeight="900" fill="#FFF7E0">حنكة</text>
                </svg>
              </div>
              <div className="relative flex justify-center">{seatBox(rel(2))}</div>
              <div className="relative flex items-center justify-between w-full px-2">
                {seatBox(rel(1))}
                <div className="flex flex-col items-center gap-1">
                  {g.upcard
                    ? <div className="flex flex-col items-center"><PlayingCard c={g.upcard} small />
                        <span className="text-[11px] font-black bg-black/50 rounded-full px-2 mt-1">المكشوفة</span></div>
                    : g.phase === 'double' ? <div className="bg-black/70 border-2 border-[#FFC93C] rounded-3xl px-4 py-3 text-center font-black">
                        <div className="text-[#FFC93C] text-lg">{g.sun ? 'صن' : `حكم ${SUIT_AR[g.trump]} ${g.trump}`}</div>
                        <div className="text-xs">المشتري {st.seats[g.buyer]} · ×{g.mult}{g.closed ? ' مقفول' : ''}</div>
                      </div>
                    : <div className="grid grid-cols-3 grid-rows-3 place-items-center w-[204px] h-[204px] scale-[.62] min-[400px]:scale-[.74] origin-center -my-8 min-[400px]:-my-3">
                        <span />{trickCard(rel(2))}<span />
                        {trickCard(rel(1))}<span className="w-9 h-9 rounded-full border-2 border-dashed border-[#FFC93C]/50 flex items-center justify-center text-[#FFC93C]/80 font-black text-sm">{(g.tricks?.length || 0) + 1}</span>{trickCard(rel(3))}
                        <span />{trickCard(rel(0))}<span />
                      </div>}
                </div>
                {seatBox(rel(3))}
              </div>
              <div className="relative flex justify-center">{seatBox(rel(0))}</div>
            </div>
              <div className="shrink-0 w-full bg-black/80 border border-white/30 rounded-full px-3 py-1 text-center text-xs font-black leading-snug">
                {g.phase === 'bid1' ? `شراء اللفة الأولى · القرار عند ${st.seats[g.turn]}`
                  : g.phase === 'bid2' ? `شراء اللفة الثانية · القرار عند ${st.seats[g.turn]}`
                  : g.phase === 'double' ? `الدبل ×${g.mult} · ${['الخصم يقرر الدبل', 'المشتري يرد بثري أو يقبل', 'المدبّل يرد بفور أو يقبل', 'المشتري يقرر القهوة أو يقبل'][g.double_stage || 0]} · القرار عند ${st.seats[g.turn]}`
                  : g.phase === 'round_end' ? 'انتهت الجولة، راجع القيد أو كمّل'
                  : g.turn === mySeat ? 'دورك: الورقة الخضراء قانونية، نقرة واحدة تلعبها' : `دور ${st.seats[g.turn]}…`}
                {!g.trick?.length && g.last_trick && g.phase === 'play' ? ` · آخر أكلة فاز بها ${st.seats[g.last_trick.winner]} (${g.last_trick.points} أبناط)` : ''}
              </div>

            {!!g.bid_actions?.length && (
              <div className="baloot-drawer shrink-0 w-full bg-[#FFF7E0] text-[#17233B] rounded-[28px] p-2 space-y-1.5 border-4 border-black shadow-[0_8px_24px_rgba(0,0,0,.45)]">
                <p className="text-center font-black text-base">
                  {g.phase === 'bid1' ? 'اللفة الأولى: تشتري على المكشوفة؟'
                    : g.phase === 'bid2' ? 'اللفة الثانية: حكم ثاني بنوع غير المكشوفة، أو صن'
                    : 'الدبل: ترفع قيمة الجولة؟'}
                </p>
                <p className="text-center font-bold text-sm">
                  {g.phase === 'double'
                    ? `المشتري ${st.seats[g.buyer]} · ${g.sun ? 'صن' : 'حكم ' + SUIT_AR[g.trump]} · المضاعف الحالي ×${g.mult}${g.closed ? ' مقفول' : ''} · ${['الخصم يقرر الدبل', 'المشتري يرد بثري أو يقبل الدبل', 'المدبّل يرد بفور أو يقبل الثري', 'المشتري يقرر القهوة أو يقبل الفور'][g.double_stage || 0]}`
                    : `القرار عندك · المكشوفة ${g.upcard?.rank} ${SUIT_AR[g.upcard?.suit] || ''} ${g.upcard?.suit || ''} · يدك ٥ ورقات، وبعد الشراء تكمل ٨`}
                </p>
                <div className="flex gap-2">
                  {[...g.bid_actions].sort((x: string, y: string) => (x === 'بس' ? -1 : y === 'بس' ? 1 : 0)).map((a: string) => (
                    <button key={a} disabled={!!busy || pending} onClick={() => { if (a !== 'حكم ثاني') { feedback('bid'); call(`/baloot/${st.code}/bid`, { name: me, action: a }) } }}
                      className={`flex-1 py-2 rounded-3xl font-black border-[3px] border-black shadow-[0_4px_0_#000] cursor-pointer disabled:opacity-60 active:translate-y-0.5
                        ${a === 'بس' ? 'bg-[#4B5563] text-white' : a.includes('دبل') || a === 'قهوة' ? 'bg-gradient-to-b from-[#F43F5E] to-[#BE123C] text-white ring-4 ring-[#FFC93C]' : 'bg-gradient-to-b from-[#FFE082] to-[#F5A623] text-[#17233B]'}`}>
                      <span className="block text-xl">{a}</span>
                      <span className="block text-[11px] font-bold opacity-90">{({
                        'بس': 'مرّر الدور', 'حكم': `حكم ${SUIT_AR[g.upcard?.suit] || ''} وأخذ المكشوفة`,
                        'صن': 'بلا حكم، الإكة أقوى', 'أشكل': 'أنت المشتري صن والمكشوفة لخويّك',
                        'حكم ثاني': 'اختر نوعه تحت', 'دبل': '×٢ على المشتري',
                        'دبل مقفول': '×٢ والحكم مقفول', 'ثري': 'رد ×٣', 'فور': '×٤',
                        'فور مقفول': '×٤ مقفول', 'قهوة': 'الكل أو لا شيء',
                      } as any)[a] || ''}</span>
                    </button>
                  ))}
                  {g.phase === 'double' && !g.bid_actions.some((a: string) => a.includes('دبل') || ['ثري', 'فور', 'فور مقفول', 'قهوة'].includes(a)) && (
                    <button disabled className="flex-1 py-3 rounded-3xl font-black border-[3px] border-black bg-[#D1D5DB] text-[#17233B] cursor-not-allowed">
                      <span className="block text-xl">دبل</span>
                      <span className="block text-[11px] font-bold">مو متاح بالصن الحين</span>
                    </button>
                  )}
                </div>
                {g.bid_actions.includes('حكم ثاني') && (
                  <div className="flex gap-2 items-center">
                    <span className="font-black">نوع الحكم الثاني:</span>
                    {['♠', '♥', '♦', '♣'].filter(s => s !== g.upcard?.suit).map(s => (
                      <button key={s} onClick={() => { if (!pending) { feedback('bid'); call(`/baloot/${st.code}/bid`, { name: me, action: 'حكم ثاني', suit: s }) } }}
                        className={`flex-1 py-2.5 rounded-full bg-white font-black text-xl border-[3px] border-black cursor-pointer ${red(s) ? 'text-[#C81E3A]' : 'text-[#17233B]'}`}>{s} {SUIT_AR[s]}</button>
                    ))}
                  </div>
                )}
                {!!g.bid_log?.length && <p className="text-center text-sm font-bold">{g.bid_log.slice(-4).join(' ← ')}</p>}
              </div>
            )}
            {/* عدّادات المشاريع */}
            {!g.bid_actions?.length && <div className="flex gap-2">
              {[['سرا', projCount('سرا')], ['50', projCount('خمسين')], ['100', projCount('مية')],
                ['400', projCount('أربعمية')], ['بلوت', g.my_baloot ? 1 : 0]].map(([n, c]: any) => (
                <div key={n} className={`flex-1 text-center rounded-full py-1.5 font-black text-sm border-2 ${c ? 'bg-[#FFC93C] text-[#17233B] border-black' : 'bg-white/10 text-white border-white/15'}`}>
                  {n} · {c}
                </div>
              ))}
            </div>}

            <div className="flex justify-center items-end w-full min-h-[112px] pt-2 pb-1 px-3 shrink-0 overflow-visible" dir="ltr">
              {(g.my_hand || []).map((c: any, i: number) => {
                const legal = (g.legal || []).includes(c.suit + c.rank)
                const inProj = (g.my_projects || []).some((p: any) => (p.cards || []).some((pc: any) => pc.suit === c.suit && pc.rank === c.rank))
                const n = g.my_hand.length
                const rot = n > 1 ? (i - (n - 1) / 2) * (n <= 5 ? 1.6 : 2.4) : 0
                const lift = Math.abs(i - (n - 1) / 2) * 1.4
                return <div key={c.suit + c.rank} style={{ transform: `rotate(${rot}deg) translateY(${lift}px)`, marginLeft: i ? `clamp(-66px, calc((min(100vw,576px) - 24px - ${n * 92}px) / ${Math.max(n - 1, 1)}), -28px)` : 0, zIndex: selected === c.suit + c.rank ? 30 : i }}>
                  <PlayingCard c={c} hand legal={legal} proj={inProj}
                    win={selected === c.suit + c.rank}
                    dim={g.phase === 'play' && g.turn === mySeat && !legal}
                    onClick={legal && !pending ? () => playCard(c) : undefined} deal={i + 1} /></div>
              })}
            </div>
            {!!(g.my_projects || []).length && g.phase !== 'round_end' && (
              <p className="text-center text-sm font-black text-[#FFC93C]">مشاريعك مبرزة بالذهبي: {(g.my_projects || []).map((p: any) => p.name).join(' · ')}{g.my_baloot ? ' · بلوت' : ''} — {(g.declared || []).includes(mySeat) ? 'أعلنتها، ويظهر نوعها فقط' : 'أعلنها قبل أول ورقة'}</p>
            )}

            {g.can_declare && <button disabled={pending} onClick={() => { feedback('project'); call(`/baloot/${st.code}/declare`, { name: me }) }}
              className="w-full py-3.5 rounded-full bg-[#7C3AED] font-black text-lg border-[3px] border-black cursor-pointer">أعلن مشاريعي قبل أول ورقة</button>}
            {g.can_kawesh && <button onClick={() => call(`/baloot/${st.code}/kawesh`, { name: me })}
              className="w-full py-3 rounded-full bg-white text-[#17233B] font-black border-[3px] border-black cursor-pointer">كوش: يدي سبعات وثمانيات وتسعات، توزيعة جديدة</button>}

            {/* الشريط السفلي: رسائل يمين، نوع اللعبة وسط، قيد/سوا يسار */}
            <div className="flex items-center gap-2 bg-black/50 rounded-3xl p-2">
              <button onClick={() => setPanel(panel === 'chat' ? '' : 'chat')} aria-label="رسائل وإيموتس"
                className="w-12 h-12 rounded-full bg-[#7C3AED] border-2 border-black flex items-center justify-center cursor-pointer">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M4 5h16v11H9l-5 4z" fill="#fff" stroke="#17233B" strokeWidth="1.6"/><circle cx="8.5" cy="10.5" r="1.4" fill="#7C3AED"/><circle cx="12" cy="10.5" r="1.4" fill="#7C3AED"/><circle cx="15.5" cy="10.5" r="1.4" fill="#7C3AED"/></svg>
              </button>
              <button onClick={() => setPanel(panel === 'profile' ? '' : 'profile')} className="flex flex-col items-center cursor-pointer">
                <Avatar name={me} size={44} ring="#FFC93C" />
                <span className="text-[11px] leading-tight font-black max-w-[118px] text-center truncate bg-black/70 text-white rounded-full px-2 py-0.5">{me}</span>
              </button>
              <div className="flex-1 bg-black/60 rounded-full px-3 py-2.5 text-center min-w-0">
                <span className="text-xs font-bold text-white">نوع اللعبة </span>
                <span className="font-black text-[#FFC93C]">{kindLabel}{g.mult > 1 ? ` · دبل ×${g.mult}${g.closed ? ' مقفول' : ''}` : ''}{g.qahwa ? ' · قهوة' : ''}</span>
              </div>
              {!!g.tricks?.length && <button onClick={() => setPanel(panel === 'qaid' ? '' : 'qaid')}
                className="px-5 py-3 rounded-full bg-gradient-to-b from-[#FFE082] to-[#F5A623] text-[#17233B] font-black text-lg border-[3px] border-black cursor-pointer">قيد</button>}
              {(g.can_sawa || (g.phase === 'play' && g.turn === mySeat && !g.trick?.length)) && <button onClick={() => {
                  if (g.can_sawa) { feedback('win'); call(`/baloot/${st.code}/sawa`, { name: me }) }
                  else { feedback('error'); showToast(g.sawa_reason || 'لا تستطيع القيام بالسوا الآن!') }
                }}
                className={`px-5 py-3 rounded-full font-black text-lg border-[3px] border-black cursor-pointer ${g.can_sawa ? 'bg-[#22C55E] text-white baloot-ring' : 'bg-[#4B5563] text-white'}`}>سوا</button>}
            </div>
            {panel === 'qaid' && (
              <PanelShell title="القيد: اعترض على أكلة ونراجعها لك" onClose={closePanel} light><div className="space-y-3">
                <p className="font-bold text-sm">نوع القيد: قاطع{st.target ? ` نحو ${st.target}` : ' لجولة واحدة'}. اختر أكلة مكتملة، ونتحقق من اتباع النوع والفائز والأبناط ونعطيك حكمًا مفسّرًا.</p>
                {!!g.tricks?.length ? (
                  <div className="space-y-2">
                    {g.tricks.map((tr: any, i: number) => (
                      <div key={i} className="flex items-center gap-2 bg-[#FFF7E0] rounded-2xl p-2" dir="ltr">
                        <span className="font-black text-sm" dir="rtl">أكلة {i + 1}</span>
                        <span className="flex -space-x-2">{tr.plays.map((p: any) => (
                          <PlayingCard key={p.seat} c={p.card} mini win={tr.winner === p.seat} />
                        ))}</span>
                        <span className="flex-1 text-xs font-black" dir="rtl">{st.seats[tr.winner]} · {tr.points} أبناط</span>
                        <button onClick={() => { feedback('bid'); call(`/baloot/${st.code}/qaid`, { name: me, trick_index: i }) }}
                          className="px-3 py-2 rounded-full bg-[#C81E3A] text-white font-black text-sm border-2 border-black cursor-pointer" dir="rtl">اعترض</button>
                      </div>
                    ))}
                  </div>
                ) : <p className="font-bold">ما اكتملت أكلة بعد، القيد يفتح بعد أول أكلة.</p>}
                {(g.qaid_log || []).slice(-3).map((q: any, i: number) => (
                  <p key={i} className={`font-black text-sm rounded-2xl p-2.5 ${q.upheld ? 'bg-[#FEE2E2]' : 'bg-[#DCFCE7]'}`}>
                    {q.name} اعترض على أكلة {q.trick}: {q.verdict}</p>
                ))}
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
              </div></PanelShell>
            )}

            {!!st.gifts?.length && Date.now() / 1000 - st.gifts[st.gifts.length - 1].at < 8 && <p className="text-center font-black text-[#FFC93C]">{st.gifts.slice(-1).map((x: any) => `${x.gift} هدية من ${x.name} إلى ${st.seats[x.to_seat]}`)}</p>}
            {g.result && (g.phase === 'round_end' || st.phase === 'finished') && (
              <div className="baloot-drawer fixed inset-x-3 top-1/2 -translate-y-1/2 z-50 max-w-xl mx-auto max-h-[82dvh] overflow-y-auto bg-white text-[#17233B] rounded-[32px] p-4 text-center space-y-2 shadow-2xl border-4 border-black">
                {st.phase === 'finished' && st.winner === myTeam && <Confetti />}
                {st.phase === 'finished' && <div className="flex justify-center text-[#B45309]"><Icon n="trophy" size={38} /></div>}
                <p className="text-2xl font-black">{st.phase === 'finished'
                  ? (st.mode === 'tutorial' ? 'خلصت الجولة التعليمية' : st.mode === 'single' ? (st.winner === myTeam ? 'فزتم بالجولة!' : 'خسرتم الجولة') : st.winner === myTeam ? 'فزتم بالصكة!' : 'خسرتم الصكة، الثأر قريب')
                  : 'انتهت الجولة'}</p>
                <p className="font-black text-base leading-snug">{g.result.why.includes('كبوت') ? '' : ''}{g.result.why}</p>
                <p className="font-bold">المشتري {st.seats[g.result.buyer]} · {g.result.sun ? 'صن' : 'حكم ' + SUIT_AR[g.result.trump]}{g.result.mult > 1 ? ` · دبل ×${g.result.mult}` : ''} · أكلات {g.tricks_won[myTeam]}-{g.tricks_won[1 - myTeam]}</p>
                <table className="w-full font-black text-center text-sm">
                  <thead><tr><th className="text-right">البند</th><th>نحن</th><th>لهم</th></tr></thead>
                  <tbody>
                    <tr className="border-t"><td className="text-right">الأبناط</td><td>{g.result.abnat[myTeam]}</td><td>{g.result.abnat[1 - myTeam]}</td></tr>
                    <tr className="border-t"><td className="text-right">المشاريع</td><td>{g.result.proj[myTeam]}</td><td>{g.result.proj[1 - myTeam]}</td></tr>
                    <tr className="border-t"><td className="text-right">البلوت</td><td>{g.result.baloot[myTeam]}</td><td>{g.result.baloot[1 - myTeam]}</td></tr>
                    <tr className="border-t text-lg"><td className="text-right">نقاط الجولة</td><td>{g.result.points[myTeam]}</td><td>{g.result.points[1 - myTeam]}</td></tr>
                    <tr className="border-t bg-[#FFF7E0]"><td className="text-right">{st.target ? `المجموع نحو ${st.target}` : 'مجموع الجولة'}</td><td>{st.scores[myTeam]}</td><td>{st.scores[1 - myTeam]}</td></tr>
                  </tbody>
                </table>
                {st.phase !== 'finished'
                  ? <div className="space-y-2">
                      <button disabled={pending} onClick={() => call(`/baloot/${st.code}/next`, { name: me })}
                        className="w-full py-3.5 rounded-full bg-[#22C55E] text-white font-black text-lg cursor-pointer disabled:opacity-60">الجولة التالية{nextIn ? ` (${nextIn})` : ''}</button>
                      <button onClick={() => setPanel('qaid')} className="w-full py-2.5 rounded-full bg-white border-2 border-black font-black cursor-pointer">راجع القيد قبل الجولة التالية</button>
                    </div>
                  : <div className="space-y-2">
                      <button onClick={() => call(`/baloot/${st.code}/rematch`, { name: me })}
                        className="w-full py-3.5 rounded-full bg-[#22C55E] text-white font-black text-lg cursor-pointer">{st.mode === 'tutorial' ? 'جولة تعليمية ثانية' : st.mode === 'single' ? 'جولة ثانية مع نفس الشلة' : 'إعادة الصكة مع نفس الشلة'} ({(st.rematch || []).length} موافق)</button>
                      <button onClick={() => { setPanel(''); create('normal') }}
                        className="w-full py-3.5 rounded-full bg-[#FFC93C] font-black text-lg cursor-pointer">{st.mode === 'tutorial' || st.mode === 'single' ? 'ابدأ صكة كاملة' : 'صكة جديدة الآن'}</button>
                      <div className="flex gap-2">
                        <button onClick={() => setPanel('qaid')} className="flex-1 py-3 rounded-full bg-white border-2 border-black font-black cursor-pointer">راجع القيد</button>
                        <button onClick={() => { setSt(null); setPanel(''); setSavedRoom(''); try { localStorage.removeItem('baloot-room') } catch { /* */ } }}
                          className="flex-1 py-3 rounded-full bg-[#17233B] text-white font-black cursor-pointer">الرئيسية</button>
                      </div>
                    </div>}
              </div>
            )}
          </>
        )}
      </div>
      {toast && (
        <div className="pointer-events-none fixed inset-x-4 bottom-24 z-50 bg-[#26314A]/95 border border-white/20 rounded-3xl py-5 px-4 text-center font-black text-lg shadow-2xl">
          {toast}
        </div>
      )}
    </main>
  )
}
