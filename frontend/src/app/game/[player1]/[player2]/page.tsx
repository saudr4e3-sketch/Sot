'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { awardSessionOnce } from '@/lib/feedback';
import { currentIdentity, accountClub, ensureGuestName } from '@/lib/identity';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '');
const WS_BASE = (process.env.NEXT_PUBLIC_WS_URL || 'https://sot-4.onrender.com')
 .replace(/\/+$/, '')
 .replace(/^https:\/\//, 'wss://')
 .replace(/^http:\/\//, 'ws://');

const POS_AR: Record<string, string> = {
 GK: 'حارس مرمى', DEF: 'مدافع', MID: 'خط وسط', ATT: 'مهاجم', MGR: 'مدرب', COACH: 'مدرب',
};
const money = (v: any) => `${Math.round(Number(v) || 0)}M`;
// رقم معزول الاتجاه: لا ينعكس داخل نص عربي أبدًا
function Num({ children, className }: any) {
 return <span dir="ltr" className={className} style={{ unicodeBidi: 'isolate' }}>{children}</span>;
}
// بديل محترم مرسوم محليًا عند غياب صورة حرة موثقة: قميص وأحرف، بلا خدمة خارجية
const avatarFallback = (name: string) => {
 const initials = String(name || '؟').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('') || '؟';
 const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='512' height='512' viewBox='0 0 512 512'>`
 + `<defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#123B7A'/><stop offset='1' stop-color='#06122E'/></linearGradient></defs>`
 + `<rect width='512' height='512' fill='url(#g)'/><circle cx='256' cy='196' r='118' fill='rgba(255,248,232,.16)'/>`
 + `<path d='M150 430 L196 318 Q256 288 316 318 L362 430 L316 430 L316 356 L196 356 L196 430Z' fill='#FFF8E8'/>`
 + `<path d='M196 318 Q256 288 316 318 L300 356 L212 356Z' fill='#D99A2B'/>`
 + `<circle cx='256' cy='212' r='62' fill='#F2C49B'/><path d='M194 206 Q198 146 256 144 Q314 146 318 206 L300 188 Q256 168 212 188Z' fill='#17233B'/>`
 + `<text x='256' y='472' text-anchor='middle' font-family='sans-serif' font-size='46' font-weight='900' fill='#F7C65C'>${initials}</text></svg>`;
 return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};
const imgFallback = (name: string) => (e: any) => {
 const el = e.currentTarget as HTMLImageElement;
 if (!el.src.startsWith('data:image/svg')) el.src = avatarFallback(name);
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// شاشة المباراة بلا إيموجي: أيقونات SVG مرسومة، ونص التعليق يُنقّى من أي رمز واصل من الخادم
const stripEmoji = (s: any) => String(s ?? '')
 .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
 .replace(/\s{2,}/g, ' ').trim();

function BallIcon({ size = 18 }: { size?: number }) {
 return (
 <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0 drop-shadow">
 <circle cx="12" cy="12" r="10" fill="#fff" stroke="#06122E" strokeWidth="1.6" />
 <polygon points="12,7.4 16.4,10.6 14.7,15.7 9.3,15.7 7.6,10.6" fill="#06122E" />
 <path d="M12 2.2v5.2M21.4 8.6l-5 2M18.6 19.6l-3.9-3.9M5.4 19.6l3.9-3.9M2.6 8.6l5 2" stroke="#06122E" strokeWidth="1.3" fill="none" />
 </svg>
 );
}

function EventIcon({ type, scored }: { type?: string; scored?: boolean }) {
 const common = 'inline-block h-[18px] w-[18px] shrink-0 align-[-3px]';
 if (type === 'goal') return <span className={common}><BallIcon size={18} /></span>;
 if (type === 'save') return (
 <svg viewBox="0 0 24 24" className={common} aria-hidden="true"><path d="M12 2.5 20 5v6c0 5-3.4 8.7-8 10.5C7.4 19.7 4 16 4 11V5Z" fill="#0E6B57" stroke="#06122E" strokeWidth="1.4" /><path d="m8.2 12 2.6 2.6 5-5.4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
 );
 if (type === 'yellow') return <svg viewBox="0 0 24 24" className={common} aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="2" fill="#FFC800" stroke="#06122E" strokeWidth="1.5" /></svg>;
 if (type === 'red') return <svg viewBox="0 0 24 24" className={common} aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="2" fill="#C81E3A" stroke="#06122E" strokeWidth="1.5" /></svg>;
 if (type === 'sub') return <svg viewBox="0 0 24 24" className={common} aria-hidden="true" fill="none" stroke="#0E6B57" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M7 20V6m0 0L3.8 9.2M7 6l3.2 3.2M17 4v14m0 0 3.2-3.2M17 18l-3.2-3.2" /></svg>;
 if (type === 'chance' || (type === 'penalty' && !scored)) return <svg viewBox="0 0 24 24" className={common} aria-hidden="true" fill="none" stroke="#C63B2A" strokeWidth="3" strokeLinecap="round"><path d="m5 5 14 14M19 5 5 19" /></svg>;
 if (type === 'penalty' || type === 'penalties_start') return <svg viewBox="0 0 24 24" className={common} aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="#C63B2A" strokeWidth="2.4" /><circle cx="12" cy="12" r="4.5" fill="none" stroke="#C63B2A" strokeWidth="2.2" /><circle cx="12" cy="12" r="1.6" fill="#C63B2A" /></svg>;
 if (type === 'corner' || type === 'offside') return <svg viewBox="0 0 24 24" className={common} aria-hidden="true"><path d="M6 21V4" stroke="#06122E" strokeWidth="2.2" strokeLinecap="round" /><path d="M6 4h11l-3 4 3 4H6Z" fill="#FFC800" stroke="#06122E" strokeWidth="1.3" strokeLinejoin="round" /></svg>;
 if (type === 'woodwork') return <svg viewBox="0 0 24 24" className={common} aria-hidden="true" fill="none" stroke="#334155" strokeWidth="2.4" strokeLinecap="round"><path d="M4 21V5h16v16M4 10h16M9 5v5m6-5v5" /></svg>;
 if (type === 'var') return <svg viewBox="0 0 24 24" className={common} aria-hidden="true"><rect x="3" y="5" width="18" height="12" rx="2" fill="#0B2A5B" /><path d="M9 21h6" stroke="#06122E" strokeWidth="2.2" strokeLinecap="round" /><text x="12" y="14.5" textAnchor="middle" fontSize="6.5" fontWeight="900" fill="#fff">VAR</text></svg>;
 if (type === 'extra_time') return <svg viewBox="0 0 24 24" className={common} aria-hidden="true"><circle cx="12" cy="13" r="8" fill="#fff" stroke="#06122E" strokeWidth="2" /><path d="M12 8v5l3.5 2M9 2.5h6" fill="none" stroke="#06122E" strokeWidth="2" strokeLinecap="round" /></svg>;
 if (type === 'foul') return <svg viewBox="0 0 24 24" className={common} aria-hidden="true"><path d="M12 3 22 20H2Z" fill="#FFC800" stroke="#06122E" strokeWidth="1.6" strokeLinejoin="round" /><path d="M12 9v5" stroke="#06122E" strokeWidth="2.4" strokeLinecap="round" /><circle cx="12" cy="17" r="1.3" fill="#06122E" /></svg>;
 return <svg viewBox="0 0 24 24" className={common} aria-hidden="true"><circle cx="12" cy="12" r="4" fill="#334155" /></svg>;
}


// شارات أندية المدربين الحقيقية من TheSportsDB (مصدر موثق، تحققنا من مطابقة اسم كل فريق 2027-01-02)،
// وباريس من ويكيميديا. المدرب بلا نادٍ يرجع للدرع الأصلي باسم صاحب التشكيلة.
const CLUB_BADGES: Record<string, string> = {
 'Manchester City': 'https://r2.thesportsdb.com/images/media/team/badge/vwpvry1467462651.png',
 'Brazil': 'https://r2.thesportsdb.com/images/media/team/badge/jl6dip1726167280.png',
 'Arsenal': 'https://r2.thesportsdb.com/images/media/team/badge/uyhbfe1612467038.png',
 'Atletico Madrid': 'https://r2.thesportsdb.com/images/media/team/badge/0ulh3q1719984315.png',
 'Real Madrid': 'https://r2.thesportsdb.com/images/media/team/badge/vwvwrw1473502969.png',
 'Al Hilal': 'https://r2.thesportsdb.com/images/media/team/badge/w0b80d1661656916.png',
 'Germany National Team': 'https://r2.thesportsdb.com/images/media/team/badge/1xysi51726167152.png',
 'Germany': 'https://r2.thesportsdb.com/images/media/team/badge/1xysi51726167152.png',
 'Aston Villa': 'https://r2.thesportsdb.com/images/media/team/badge/uwzw561787679026.png',
 'Benfica': 'https://r2.thesportsdb.com/images/media/team/badge/s5kxf01794325225.png',
 'Napoli': 'https://r2.thesportsdb.com/images/media/team/badge/l8qyxv1742982541.png',
 'England National Team': 'https://r2.thesportsdb.com/images/media/team/badge/vf5ttc1726166739.png',
 'England': 'https://r2.thesportsdb.com/images/media/team/badge/vf5ttc1726166739.png',
 'Fiorentina': 'https://r2.thesportsdb.com/images/media/team/badge/hc8nhu1656098030.png',
 'Newcastle': 'https://r2.thesportsdb.com/images/media/team/badge/kwaz8w1793219401.png',
 'Newcastle United': 'https://r2.thesportsdb.com/images/media/team/badge/kwaz8w1793219401.png',
 'Atalanta': 'https://r2.thesportsdb.com/images/media/team/badge/qix5ku1780561327.png',
 'Manchester United': 'https://r2.thesportsdb.com/images/media/team/badge/xzqdr11517660252.png',
 'Barcelona': 'https://r2.thesportsdb.com/images/media/team/badge/wq9sir1639406443.png',
 'Al Nassr': 'https://r2.thesportsdb.com/images/media/team/badge/84yvqi1748524565.png',
 'Liverpool': 'https://r2.thesportsdb.com/images/media/team/badge/kfaher1737969724.png',
 'Chelsea': 'https://r2.thesportsdb.com/images/media/team/badge/pbf4ul1782638263.png',
 'Bayern Munich': 'https://r2.thesportsdb.com/images/media/team/badge/01ogkh1716960412.png',
 'Marseille': 'https://r2.thesportsdb.com/images/media/team/badge/c6bazh1779212287.png',
 'Crystal Palace': 'https://r2.thesportsdb.com/images/media/team/badge/ia6i3m1656014992.png',
 'West Ham United': 'https://r2.thesportsdb.com/images/media/team/badge/yutyxs1467459956.png',
 'Brighton & Hove Albion': 'https://r2.thesportsdb.com/images/media/team/badge/ywypts1448810904.png',
 'Saudi Arabia': 'https://r2.thesportsdb.com/images/media/team/badge/24xwpq1594125742.png',
 'Al-Ahli': 'https://r2.thesportsdb.com/images/media/team/badge/1bbtgb1755192301.png',
 'Al-Ittihad': 'https://r2.thesportsdb.com/images/media/team/badge/8n1t1j1755192418.png',
 'River Plate': 'https://r2.thesportsdb.com/images/media/team/badge/03dmi31645539717.png',
 'France': 'https://r2.thesportsdb.com/images/media/team/badge/ejx5za1788198941.png',
 'Argentina': 'https://r2.thesportsdb.com/images/media/team/badge/3zplhu1726167477.png',
 'PSG': 'https://thumb.wikimedia.org/wikipedia/en/thumb/a/a7/Paris_Saint-Germain_F.C..svg/250px-Paris_Saint-Germain_F.C..svg.png',
 'Paris Saint-Germain': 'https://thumb.wikimedia.org/wikipedia/en/thumb/a/a7/Paris_Saint-Germain_F.C..svg/250px-Paris_Saint-Germain_F.C..svg.png',
};

// شعار أصلي مرسوم: درع بنقشة ولونين واسم الفريق كاملًا داخل الدرع، بلا أحرف مختصرة
function TeamCrest({ name, mine, celebrate, parity, logo, clubLabel }: { name: string; mine: boolean; celebrate?: boolean; parity?: number; logo?: string; clubLabel?: string }) {
 const [logoOk, setLogoOk] = useState(true);
 const clean = stripEmoji(name) || (mine ? 'فريقي' : 'الخصم');
 const hash = [...clean].reduce((a, ch) => (a * 31 + ch.codePointAt(0)!) >>> 0, 7);
 const palettes: [string, string, string][] = mine
 ? [['#F7C65C', '#0B2A5B', '#2B1A0E'], ['#FFC800', '#0E6B57', '#2B1A0E'], ['#F2A93B', '#7C2D12', '#FFF8E8']]
 : [['#3B82F6', '#FFFFFF', '#0B2A5B'], ['#60A5FA', '#0B2A5B', '#FFFFFF'], ['#38BDF8', '#123B7A', '#FFFFFF']];
 const [main, second, ink] = palettes[hash % palettes.length];
 const pattern = hash % 3;
 const words = clean.split(/[\s-]+/).filter(Boolean);
 const nameLines = words.length > 1 && clean.length > 9
 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')]
 : [clean];
 const nameFont = Math.max(...nameLines.map((l) => l.length)) <= 6 ? 14 : Math.max(...nameLines.map((l) => l.length)) <= 10 ? 11.5 : 9.5;
 const uid = `${mine ? 'm' : 'o'}${hash % 997}`;
 return (
 <div className="flex w-[86px] flex-col items-center gap-1 sm:w-28"
 style={celebrate ? { animation: `${parity ? 'crestGoalB' : 'crestGoalA'} .9s ease both` } : undefined}>
 {logo && logoOk ? (
 <img key={logo} src={logo} alt={`شعار ${clubLabel || clean}`} width={76} height={76} loading="eager" decoding="async"
 className="h-[62px] w-[62px] object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,.5)] sm:h-[76px] sm:w-[76px]"
 onError={() => setLogoOk(false)} />
 ) : (
 <svg viewBox="0 0 80 92" className="h-[62px] w-[54px] drop-shadow-[0_6px_10px_rgba(0,0,0,.45)] sm:h-[76px] sm:w-[66px]" role="img" aria-label={`شعار ${clean}`}>
 <defs>
 <clipPath id={`crest-${uid}`}><path d="M40 3 74 12v34c0 22-14 34-34 43C20 80 6 68 6 46V12Z" /></clipPath>
 <linearGradient id={`crestg-${uid}`} x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stopColor={main} /><stop offset="1" stopColor={second} />
 </linearGradient>
 </defs>
 <path d="M40 3 74 12v34c0 22-14 34-34 43C20 80 6 68 6 46V12Z" fill={`url(#crestg-${uid})`} stroke="#FFFFFF" strokeWidth="3" />
 <g clipPath={`url(#crest-${uid})`} opacity="0.5">
 {pattern === 0 && <path d="M18 0h13v92H18Zm31 0h13v92H49Z" fill="#FFFFFF" opacity="0.35" />}
 {pattern === 1 && <path d="M-10 74 90 6v22L-10 96Z" fill="#FFFFFF" opacity="0.4" />}
 {pattern === 2 && <path d="M0 58 40 34l40 24v16L40 50 0 74Z" fill="#FFFFFF" opacity="0.4" />}
 <path d="M0 0h80v18H0Z" fill="#06122E" opacity="0.35" />
 </g>
 <circle cx="40" cy="27" r="11" fill="#FFFFFF" stroke="#06122E" strokeWidth="1.6" />
 <polygon points="40,21.5 45.2,25.3 43.2,31.4 36.8,31.4 34.8,25.3" fill="#06122E" />
 {nameLines.map((line, i) => (
 <text key={i} x="40" y={nameLines.length > 1 ? 58 + i * 15 : 66} textAnchor="middle" fontSize={nameFont} fontWeight="900" fill={ink} stroke="rgba(255,255,255,.55)" strokeWidth="0.5" {...(line.length > 9 ? { textLength: 62, lengthAdjust: 'spacingAndGlyphs' as const } : {})}>{line}</text>
 ))}
 </svg>
 )}
 <span className="max-w-full break-words text-center text-[13px] font-black leading-tight text-white drop-shadow [display:-webkit-box] [-webkit-line-clamp:2] [-webkit-box-orient:vertical] overflow-hidden sm:text-sm">{clean}</span>
 {logo && logoOk && clubLabel && <span className="max-w-full truncate text-center text-[10px] font-black leading-tight text-[#F7C65C]">{clubLabel}</span>}
 </div>
 );
}

function GamePageInner() {
 const params = useParams();
 const player1 = decodeURIComponent((params?.player1 as string) || 'لاعب1');
 const player2 = decodeURIComponent((params?.player2 as string) || 'Goat_Bot');
 const vsBot = ['Goat_Bot', 'Bot_AI'].includes(player2);
 const searchParams = useSearchParams();
 const botDifficulty = searchParams?.get('difficulty') || 'normal';
 const [me, setMe] = useState(player1);
 const [identityReady, setIdentityReady] = useState(false);
 const [identityMismatch, setIdentityMismatch] = useState('');
 useEffect(() => {
 try {
 const name = currentIdentity().name || ensureGuestName();
 if (name === player1 || name === player2) setMe(name);
 else if (name && !vsBot) setIdentityMismatch(name);
 else if (name) setMe(name);
 } catch { /* */ }
 setIdentityReady(true);
 }, [player1, player2, vsBot]);
 const opponent = vsBot ? 'Bot_AI' : (me === player1 ? player2 : player1);
 const opponentLabel = vsBot ? 'البوت ' : opponent;
 const [myClub, setMyClub] = useState<any>(null);
 const [showEmojis, setShowEmojis] = useState(false);
 const [emojiPop, setEmojiPop] = useState<any>(null);
 const emojiTsRef = useRef(0);
 useEffect(() => {
 setMyClub(accountClub()); // الضيف بلا نادٍ موروث، والنادي اختياري
 }, []);

 const [sessionId, setSessionId] = useState<string | null>(null);
 const [state, setState] = useState<any>(null);
 const [phase, setPhase] = useState<'waking' | 'waiting' | 'playing' | 'error'>('waking');
 const [wakeMsg, setWakeMsg] = useState('نتصل بالخادم ونسترجع مباراتك…');
 const [error, setError] = useState<string | null>(null);
 const [busy, setBusy] = useState(false);
 const [busyLabel, setBusyLabel] = useState('');
 const [seconds, setSeconds] = useState(30);
 const [match, setMatch] = useState<any>(null);
 // ساعة المحاكاة: دقيقة جارية 0..90، سرعة 1x/4x، إيقاف، تخطي، استراحة شوطين
 const [simMinute, setSimMinute] = useState(0);
 const [simSpeed, setSimSpeed] = useState(1);
 const [simPaused, setSimPaused] = useState(false);
 const [simPhase, setSimPhase] = useState<'live' | 'halftime' | 'done'>('live');
 const halftimeDoneRef = useRef(false);
 const whistleRef = useRef<AudioContext | null>(null);
 const playWhistle = useCallback((long = false) => {
 try {
 const Ctx = window.AudioContext || (window as any).webkitAudioContext;
 if (!Ctx) return;
 if (!whistleRef.current) whistleRef.current = new Ctx();
 const ctx = whistleRef.current;
 if (ctx.state === 'suspended') ctx.resume().catch(() => null);
 const t0 = ctx.currentTime;
 const bursts = long ? [0, 0.35, 0.7] : [0];
 bursts.forEach((off) => {
 const osc = ctx.createOscillator();
 const gain = ctx.createGain();
 osc.type = 'square';
 osc.frequency.setValueAtTime(2200, t0 + off);
 osc.frequency.linearRampToValueAtTime(2600, t0 + off + 0.22);
 gain.gain.setValueAtTime(0.0001, t0 + off);
 gain.gain.exponentialRampToValueAtTime(0.06, t0 + off + 0.03);
 gain.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.25);
 osc.connect(gain).connect(ctx.destination);
 osc.start(t0 + off); osc.stop(t0 + off + 0.27);
 });
 } catch { /* الصوت اختياري */ }
 }, []);
 const suffixRef = useRef(Math.random().toString(36).slice(2, 8));
 const startedRef = useRef(false);
 const matchRequestedRef = useRef(false);
 const stateRef = useRef<any>(null);
 stateRef.current = state;

 const versionRef = useRef(-1);
 const applyState = useCallback((s: any) => {
 if (!s || typeof s !== 'object') return s;
 const v = Number(s.version ?? -1);
 if (v >= 0 && v < versionRef.current) return stateRef.current; // رد قديم لا يرجّع الشاشة
 if (v >= 0) versionRef.current = v;
 // البث المشترك بلا ميزانيات (ميزانية الخصم مخفية للإثارة): احتفظ بميزانيتك
 const prevBudget = stateRef.current?.players?.[me]?.budget;
 if (prevBudget !== undefined && s.players?.[me] && s.players[me].budget === undefined) {
 s = { ...s, players: { ...s.players, [me]: { ...s.players[me], budget: prevBudget } } };
 }
 setState(s);
 return s;
 }, [me]);
 const fetchState = useCallback(async (sid: string) => {
 const r = await fetch(`${API_BASE}/session/${encodeURIComponent(sid)}/state?viewer=${encodeURIComponent(me)}`, { cache: 'no-store' });
 if (!r.ok) throw new Error('state');
 const j = await r.json();
 return applyState(j?.data || j);
 }, [applyState, me]);

 const start = useCallback(async () => {
 setPhase('waking');
 setError(null);
 // 1) إيقاظ الباكند (Render المجاني ينام) مع إعادة محاولة
 for (let i = 0; i < 20; i++) {
 try {
 const r = await fetch(`${API_BASE}/health`, { cache: 'no-store' });
 if (r.ok) break;
 } catch { /* نائم */ }
 setWakeMsg(`الاتصال بطيء، نعيد المحاولة ${i + 1} ونحفظ تقدمك`);
 await sleep(3000);
 }
 // 2) إنشاء جلسة: ضد البوت جلسة جديدة دائمًا، أونلاين كود ثابت للخصم
 // وإذا كانت الجلسة القديمة منتهية نبدأ واحدة جديدة بدل التعليق عليها.
 const saveKey = `mzad-session-${[player1, player2].sort().join('-')}-${botDifficulty}`;
 let savedSid = '';
 try { savedSid = localStorage.getItem(saveKey) || ''; } catch { /* */ }
 // كود موحّد بأي ترتيب للرابط، والهوية من حسابك/ضيفك لا من أول اسم بالرابط
 let sid = savedSid || (vsBot ? `${me}-BOT-${suffixRef.current}` : [player1, player2].sort().join('-'));
 for (let attempt = 0; attempt < 3; attempt++) {
 const r = await fetch(`${API_BASE}/session`, {
 method: 'POST',
 headers: { 'Content-Type': 'application/json' },
 body: JSON.stringify({ player_id: me, vs_bot: vsBot, session_id: sid, bot_difficulty: botDifficulty }),
 });
 const j = await r.json().catch(() => null);
 if (!r.ok) throw new Error(j?.detail || 'فشل إنشاء الجلسة');
 sid = j?.session_id || j?.data?.session_id || sid;
 const existing = j?.data;
 if (existing?.status === 'finished') {
 sid = `${[player1, player2].sort().join('-')}-R${Math.floor(Number(existing?.created_at) || 0)}`;
 try { localStorage.setItem(saveKey, sid); } catch { /* */ }
 continue;
 }
 try { localStorage.setItem(saveKey, sid); } catch { /* */ }
 break;
 }
 setSessionId(sid);
 const s = await fetchState(sid);
 const joined = Object.keys(s?.players || {}).filter((p) => p !== 'Bot_AI');
 if (!vsBot && joined.length < 2) { setPhase('waiting'); return; }
 await fetch(`${API_BASE}/session/${encodeURIComponent(sid)}/start`, { method: 'POST' }).catch(() => null);
 await fetchState(sid);
 setPhase('playing');
 }, [player1, player2, vsBot, botDifficulty, fetchState, me]);

 useEffect(() => {
 if (!identityReady || identityMismatch || startedRef.current) return;
 startedRef.current = true;
 start().catch((e) => { setError(e?.message || 'تعذر الاتصال'); setPhase('error'); });
 }, [start, identityReady, identityMismatch]);

 // تحديث دوري + WebSocket: أيهما وصل أولًا يحدّث الشاشة
 useEffect(() => {
 if (!sessionId) return;
 const poll = setInterval(() => { fetchState(sessionId).catch(() => null); }, 1500);
 let ws: WebSocket | null = null;
 try {
 ws = new WebSocket(`${WS_BASE}/api/ws/game/${encodeURIComponent(sessionId)}/${encodeURIComponent(me)}`);
 ws.onmessage = (ev) => {
 try {
 const msg = JSON.parse(ev.data);
 if (msg?.type === 'emoji' && msg.data?.player && msg.data.player !== me) {
 emojiTsRef.current = msg.data.ts || Date.now() / 1000;
 setEmojiPop({ emoji: msg.data.emoji, from: opponentLabel });
 setTimeout(() => setEmojiPop(null), 2600);
 }
 else if (msg?.data && typeof msg.data === 'object' && msg.data.current_card !== undefined) applyState(msg.data);
 else fetchState(sessionId).catch(() => null);
 } catch { /* ignore */ }
 };
 } catch { /* polling يكفي */ }
 return () => { clearInterval(poll); try { ws?.close(); } catch { /* */ } };
 }, [sessionId, me, fetchState]);

 // انتظار الخصم: أول ما يدخل يبدأ المزاد عند الطرفين، والمؤقت ما يمشي قبله
 useEffect(() => {
 if (phase !== 'waiting' || !sessionId) return;
 const joined = Object.keys(state?.players || {}).filter((p) => p !== 'Bot_AI');
 if (joined.length >= 2 || state?.status === 'active') {
 fetch(`${API_BASE}/session/${encodeURIComponent(sessionId)}/start`, { method: 'POST' })
 .then(() => fetchState(sessionId)).then(() => setPhase('playing')).catch(() => null);
 }
 }, [phase, sessionId, state?.players, state?.status, fetchState]);

 useEffect(() => {
 const r = state?.last_emoji;
 if (r && r.player !== me && r.ts > emojiTsRef.current) {
 emojiTsRef.current = r.ts;
 setEmojiPop({ emoji: r.emoji, from: opponentLabel });
 const t = setTimeout(() => setEmojiPop(null), 2600);
 return () => clearTimeout(t);
 }
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [state?.last_emoji?.ts]);

 const sendEmoji = async (emoji: string) => {
 setShowEmojis(false);
 setEmojiPop({ emoji, from: 'أنت' });
 setTimeout(() => setEmojiPop(null), 2600);
 if (sessionId) {
 fetch(`${API_BASE}/session/${encodeURIComponent(sessionId)}/emoji`, {
 method: 'POST', headers: { 'Content-Type': 'application/json' },
 body: JSON.stringify({ player_id: me, emoji }),
 }).catch(() => null);
 }
 // ضد البوت: يرد بإيموجي أحيانًا
 if (vsBot && Math.random() < 0.55) {
 const replies = ['\u{1F525}', '\u{1F60E}', '\u{1F602}', '\u{1F44F}'];
 setTimeout(() => {
 setEmojiPop({ emoji: replies[Math.floor(Math.random() * replies.length)], from: opponentLabel });
 setTimeout(() => setEmojiPop(null), 2600);
 }, 1100 + Math.random() * 900);
 }
 };

 const card = state?.current_card || state?.current_player || null;
 const price = Number(state?.current_bid ?? state?.highest_bid ?? card?.base_price ?? 0);
 const highestBidder = state?.highest_bidder ?? null;
 const startBudget = Number(state?.start_budget ?? 160);
 const myBudget = Number(state?.players?.[me]?.budget ?? startBudget);
 const totalRounds = Number(state?.total_rounds || 12);
 const round = Math.min(Number(state?.current_round || 1), totalRounds);
 const finished = state?.status === 'finished';
 const iAmHighest = highestBidder === me;
 const myTurn = !state?.turn || state.turn === me;
 const botThinking = !!state?.bot_thinking || busy;
 const timerPaused = botThinking || !!state?.timer_paused;
 const remainingRounds = Math.max(0, totalRounds - round);
 const reservePerRound = Number(state?.reserve_per_round || 5);
 const reserve = remainingRounds * reservePerRound;
 const maxSafeBid = myBudget - reserve;
 const canBid = phase === 'playing' && state?.status === 'active' && !!card && !iAmHighest && myTurn && !busy;

 // مؤقّت موحّد: يُحسب من موعد الخادم النهائي، فكل الشاشات ترى نفس الرقم
 const serverOffsetRef = useRef(0);
 useEffect(() => {
 if (state?.server_now) serverOffsetRef.current = state.server_now * 1000 - Date.now();
 }, [state?.server_now]);
 useEffect(() => {
 if (phase !== 'playing' || finished) return;
 const tick = () => {
 const st = stateRef.current;
 if (st?.timer_paused || st?.bot_thinking) { setSeconds(Number(st?.seconds_left ?? st?.timer ?? 30)); return; }
 const deadline = st?.round_deadline;
 if (deadline) setSeconds(Math.max(0, Math.ceil(deadline - (Date.now() + serverOffsetRef.current) / 1000)));
 };
 tick();
 const t = setInterval(tick, 250);
 return () => clearInterval(t);
 }, [phase, finished, state?.round_deadline]);
 const timeoutRoundRef = useRef('');
 useEffect(() => {
 const key = `${round}-${state?.round_deadline || ''}`;
 if (seconds === 0 && state?.status === 'active' && sessionId && state?.round_deadline && !state?.timer_paused && !state?.bot_thinking && !busy && timeoutRoundRef.current !== key) {
 timeoutRoundRef.current = key;
 act('timeout', {}, 'انتهى الوقت، نحسم الجولة…');
 }
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [seconds]);

 const act = async (path: string, body: any, label: string) => {
 if (!sessionId || busy) return;
 // استجابة فورية: حالة معالجة واضحة + تحديث متفائل قبل رد الخادم
 setBusy(true); setBusyLabel(label); setError(null);
 if (path === 'bid') {
 setState((prev: any) => prev ? { ...prev, current_bid: body.amount, highest_bidder: me } : prev);
 }
 try {
 const r = await fetch(`${API_BASE}/session/${encodeURIComponent(sessionId)}/${path}`, {
 method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
 });
 const j = await r.json().catch(() => null);
 if (!r.ok) throw new Error(j?.detail || 'فشلت العملية');
 if (j?.data?.current_card !== undefined) applyState(j.data);
 // لا نعلّق الأزرار على جلب الحالة: نحررها فور الرد ونحدّث بالخلفية
 setBusy(false); setBusyLabel('');
 fetchState(sessionId).catch(() => null);
 } catch (e: any) {
 setError(e?.message || 'فشلت العملية');
 fetchState(sessionId).catch(() => null);
 } finally { setBusy(false); setBusyLabel(''); }
 };
 const bid = (inc: number) => { if (canBid) act('bid', { player_id: me, amount: price + inc }, `جاري تنفيذ مزايدتك ${money(price + inc)}…`); };
 const doWithdraw = () => act('skip', { player_id: me }, 'جاري الانسحاب…');

 // نهاية المزاد: المحاكاة تلقائيًا، القوة تظهر هنا فقط
 useEffect(() => {
 if (!finished || !sessionId || matchRequestedRef.current) return;
 matchRequestedRef.current = true;
 (async () => {
 try {
 const r = await fetch(`${API_BASE}/session/${encodeURIComponent(sessionId)}/match`, { method: 'POST' });
 const j = await r.json().catch(() => null);
 const mr = j?.data?.match_result || j?.match_result || j?.data || null;
 setMatch(mr);
 if (mr) awardSessionOnce('mazad:' + sessionId, mr.winner === me ? 25 : 5);
 } catch { setError('تعذرت المحاكاة، حدّث الصفحة'); }
 })();
 }, [finished, sessionId]);

 const commentary: string[] = match ? (Array.isArray(match.commentary) && match.commentary.length ? match.commentary : buildCommentary(match, me, opponent, opponentLabel)) : [];
 const simEvents: any[] = match ? (Array.isArray(match.events) && match.events.length ? [...match.events].sort((a, b) => {
 const order: Record<string, number> = { goal: 0, var: 1, chance: 2, save: 2, yellow: 2, red: 2, corner: 2, foul: 2, offside: 2, woodwork: 2, sub: 3, extra_time: 4, penalties_start: 5, penalty: 6 };
 return (a.minute - b.minute)
 || (((a.type === 'penalty' || a.type === 'penalties_start') ? (a.seq || 0) : 0) - ((b.type === 'penalty' || b.type === 'penalties_start') ? (b.seq || 0) : 0))
 || ((order[a.type] ?? 5) - (order[b.type] ?? 5));
 }) : buildEvents(match, me, opponent)) : [];
 const commentaryDone = !!match && simPhase === 'done';
 // آخر دقيقة: 90 عادي، 120 أشواط إضافية، وبعدها البلنتيات
 const maxMinute = match ? Math.max(90, ...simEvents.map((e: any) => e.minute || 0)) : 90;
 // تشغيل ساعة المباراة: ~22 ثانية لعب + استراحة قصيرة
 useEffect(() => {
 if (!match || simPaused || simPhase !== 'live') return;
 const perMinute = ((match?.duration_seconds || 55) * 1000) / maxMinute; // مدة حسب عدد الأحداث
 const t = setInterval(() => {
 setSimMinute((m) => {
 const next = m + 1;
 if (next === 45 && !halftimeDoneRef.current) {
 halftimeDoneRef.current = true;
 setSimPhase('halftime');
 playWhistle(false);
 return 45;
 }
 if (next >= maxMinute) {
 setSimPhase('done');
 playWhistle(true);
 return maxMinute;
 }
 return next;
 });
 }, perMinute / simSpeed);
 return () => clearInterval(t);
 }, [match, simPaused, simPhase, simSpeed, playWhistle, maxMinute]);
 // استراحة الشوطين تنتهي تلقائيًا أو بزر
 useEffect(() => {
 if (simPhase !== 'halftime' || simPaused) return;
 const t = setTimeout(() => { setSimPhase('live'); playWhistle(false); }, 3200 / simSpeed);
 return () => clearTimeout(t);
 }, [simPhase, simPaused, simSpeed, playWhistle]);
 const skipSim = () => { halftimeDoneRef.current = true; setSimMinute(maxMinute); setSimPhase('done'); playWhistle(true); };

 const emojiWidget = (
 <>
 {emojiPop && (
 <div className="fixed top-16 inset-x-0 z-50 flex justify-center pointer-events-none">
 <div className="text-center rounded-3xl bg-[#06122E]/85 px-5 py-2 shadow-2xl" style={{ animation: 'emojiPop .45s ease both' }}>
 <div className="text-6xl leading-none drop-shadow-2xl">{emojiPop.emoji}</div>
 <p className="font-black text-white text-base">{emojiPop.from}</p>
 </div>
 <style>{`@keyframes emojiPop{0%{opacity:0;transform:scale(.4) rotate(-10deg)}60%{opacity:1;transform:scale(1.15) rotate(4deg)}100%{opacity:1;transform:scale(1)}}`}</style>
 </div>
 )}
 <div className="fixed bottom-[152px] left-2 z-50 flex flex-col items-center gap-2">
 {showEmojis && (
 <div className="flex gap-2 rounded-full bg-white p-2 shadow-2xl border-[3px] border-[#06122E]" style={{ animation: 'emojiPop .3s ease both' }}>
 {['\u{1F525}', '\u{1F60E}', '\u{1F602}', '\u{1F44F}'].map((e) => (
 <button key={e} onClick={() => sendEmoji(e)} className="text-4xl hover:scale-125 active:scale-95 transition" aria-label={`إرسال ${e}`}>{e}</button>
 ))}
 </div>
 )}
 <button onClick={() => setShowEmojis((v) => !v)} aria-label="إرسال إيموجي للخصم"
 className="w-12 h-12 rounded-full bg-[#FFC800] border-[3px] border-[#06122E] shadow-[0_6px_0_#06122E] active:translate-y-1 flex items-center justify-center" aria-hidden="true">
 <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="#FFF8E8" stroke="#06122E" strokeWidth="2.4" /><circle cx="13" cy="16" r="2.2" fill="#06122E" /><circle cx="27" cy="16" r="2.2" fill="#06122E" /><path d="M12 24 Q20 32 28 24" fill="none" stroke="#06122E" strokeWidth="2.8" strokeLinecap="round" /></svg>
 </button>
 </div>
 </>
 );

 if (identityMismatch) {
 return (
 <main dir="rtl" className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center" style={{ background: '#0B1E4B', color: '#FFFFFF' }}>
 <p className="text-xl font-black">هذا الرابط لمباراة {player1} ضد {player2}</p>
 <p className="font-bold text-[#DBEAFE]">وأنت داخل باسم {identityMismatch}، فما دخلناك بهوية غيرك.</p>
 <a href="/mazad" className="px-8 py-3 rounded-full font-black text-[#0B1E4B]" style={{ background: '#FFC800' }}>روح للمزاد وادعُ صديقك</a>
 </main>
 );
 }
 if (phase === 'waiting') {
 return (
 <main dir="rtl" className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center" style={{ background: '#0B1E4B', color: '#FFFFFF' }}>
 {emojiWidget}
 <div className="animate-bounce"><BallIcon size={64} /></div>
 <p className="text-2xl font-black">ننتظر دخول {opponentLabel}…</p>
 <p className="font-bold text-[#DBEAFE]">الدعوة وصلته، والمزاد والمؤقت ما يبدون إلا إذا دخل. كود الغرفة: <Num>{sessionId}</Num></p>
 <button onClick={() => { try { navigator.clipboard.writeText(window.location.href) } catch { /* */ } }}
 className="px-8 py-3 rounded-full font-black text-[#0B1E4B]" style={{ background: '#FFC800' }}> انسخ رابط الدعوة</button>
 </main>
 );
 }
 if (phase === 'waking') {
 return (
 <main dir="rtl" className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center" style={{ background: '#0B1E4B', color: '#FFFFFF', backgroundImage: 'linear-gradient(45deg, rgba(255,255,255,0.05) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.05) 75%)', backgroundSize: '44px 44px' }}>
 <div className="animate-bounce"><BallIcon size={64} /></div>
 <p className="text-xl font-black">{wakeMsg}</p>
 <p className="text-sm font-bold text-[#DBEAFE]">لا تسكّر الصفحة، المزاد بيبدأ لحاله</p>
 </main>
 );
 }
 if (phase === 'error') {
 return (
 <main dir="rtl" className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center" style={{ background: '#0B1E4B', color: '#FFFFFF', backgroundImage: 'linear-gradient(45deg, rgba(255,255,255,0.05) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.05) 75%)', backgroundSize: '44px 44px' }}>
 <p className="text-xl font-black">ما قدرنا نوصل للخادم </p>
 <p className="text-sm">{error}</p>
 <button onClick={() => { startedRef.current = false; start().catch(() => setPhase('error')); }}
 className="px-8 py-3 rounded-full font-black text-white" style={{ background: '#0E6B57' }}>جرّب مرة ثانية</button>
 </main>
 );
 }

 if (finished) {
 const oppId = opponent;
 const shownEvents = simEvents.filter((e) => e.minute <= simMinute);
 const liveMy = shownEvents.filter((e) => e.type === 'goal' && e.team === me).length;
 const liveOpp = shownEvents.filter((e) => e.type === 'goal' && e.team === oppId).length;
 const halfMy = simEvents.filter((e) => e.type === 'goal' && e.team === me && e.minute <= 45).length;
 const halfOpp = simEvents.filter((e) => e.type === 'goal' && e.team === oppId && e.minute <= 45).length;
 const winner = match?.winner;
 const oppPlain = vsBot ? 'البوت' : opponent;
 // اسم الفريق والشعار باسم صاحب التشكيلة نفسه، لا نادي المدرب الحقيقي
 const myCrestName = me;
 const oppCrestName = oppPlain;
 const coachOf = (pid: string) => (match?.squads?.[pid] || state?.players?.[pid]?.squad || [])
 .find((c: any) => ['MGR', 'COACH'].includes(c?.position));
 const myCoach = coachOf(me);
 const oppCoach = coachOf(oppId);
 // شاشة الملعب: آخر حدث ظهر هو «الحدث الحالي» لدقيقتين، وبعدها ترجع النقاط لتموضعها
 const currentEvent = shownEvents.length ? shownEvents[shownEvents.length - 1] : null;
 const freshEvent = currentEvent && simPhase === 'live' && simMinute - currentEvent.minute <= 2 ? currentEvent : null;
 const pitchCommentary = simPhase === 'halftime' ? 'استراحة الشوطين، الفريقان في غرف الملابس…'
 : freshEvent && Array.isArray(match?.commentary) && match.commentary.length === simEvents.length + 2
 ? stripEmoji(String(match.commentary[shownEvents.length] || '').replace(/Bot_AI/g, 'البوت')).replace(/(\d)-(\d)/g, '$1 - $2')
 : freshEvent ? (freshEvent.type === 'goal' ? `هدف! ${freshEvent.player || ''}`
 : freshEvent.type === 'save' ? `تصدٍّ رائع من ${freshEvent.player || ''}!`
 : freshEvent.type === 'chance' ? `فرصة ضائعة من ${freshEvent.player || ''}`
 : freshEvent.type === 'sub' ? `تبديل: يدخل ${freshEvent.player_in || ''}`
 : `الدقيقة ${freshEvent.minute}': ${freshEvent.player || 'حدث في المباراة'}`)
 : !match ? 'جاري تجهيز الملعب والتشكيلتين…'
 : simMinute === 0 ? 'التشكيلتان على الملعب، صافرة البداية!'
 : `${['المباراة جارية والكرة تتنقل بين الخطوط…', 'صراع في وسط الملعب على الاستحواذ…', 'الفريقان يتبادلان الهجمات…'][simMinute % 3]} الدقيقة ${simMinute}'`;
 const goalFresh = freshEvent?.type === 'goal' ? freshEvent : null;
 // بعد دقيقة التبديل يحل الداخل من الدكة محل الخارج في خانته بالملعب
 const effectiveSquad = (squad: any[], pid: string) => {
 let out = [...squad];
 shownEvents.filter((e: any) => e.type === 'sub' && e.team === pid).forEach((e: any) => {
 out = out.map((c: any) => c?.name === e.player
 ? { ...c, name: e.player_in, position: e.player_in_position || c.position, role: e.player_in_role || c.role, image: e.player_in_image || c.image, ovr: e.player_in_ovr ?? c.ovr }
 : c);
 });
 return out;
 };
 const eventCard = (e: any, i: number) => {
 const mine = e.team === me || !e.team;
 const icon = <EventIcon type={e.type} scored={e.scored} />;
 const title = e.type === 'goal' ? `هدف! ${e.player}`
 : e.type === 'chance' ? `فرصة ضائعة: ${e.player}`
 : e.type === 'yellow' ? `بطاقة صفراء: ${e.player}`
 : e.type === 'red' ? `حمراء! صفراء ثانية: ${e.player}`
 : e.type === 'save' ? `تصدٍّ رائع: ${e.player}`
 : e.type === 'sub' ? `تبديل: يدخل ${e.player_in || ''}`
 : e.type === 'var' ? 'VAR: مراجعة الهدف… مؤكد!'
 : e.type === 'woodwork' ? `القائم يحرم ${e.player}!`
 : e.type === 'corner' ? `ركنية خطيرة: ${e.player}`
 : e.type === 'foul' ? `خطأ تكتيكي: ${e.player}`
 : e.type === 'offside' ? `تسلل: ${e.player}`
 : e.type === 'penalty' ? `بلنتي: ${e.player} ${e.scored ? 'سجّلها' : 'ضيّعها'}`
 : e.type === 'extra_time' ? 'تعادل! أشواط إضافية'
 : e.type === 'penalties_start' ? 'لسه تعادل! ضربات الترجيح'
 : `${e.player || ''}`;
 const sub = e.type === 'goal'
 ? `${e.assist ? `صناعة: ${e.assist} · ` : ''}النتيجة ${e.score ? `${e.score[me]} - ${e.score[oppId]}` : ''}`
 : e.type === 'sub' ? `يخرج: ${e.player}`
 : e.type === 'penalty' ? `البلنتيات ${e.pens ? `${e.pens[me]} - ${e.pens[oppId]}` : ''}`
 : !e.team ? 'الحسم قرب!'
 : mine ? 'لفريقك' : `لـ${oppPlain}`;
 return (
 <div key={i} dir="ltr" className="relative grid grid-cols-[1fr_52px_1fr] items-center my-2"
 style={{ animation: 'simSlide .45s ease both' }}>
 <div className={mine ? 'pr-2' : ''}>
 {mine && (
 <div dir="rtl" className="rounded-2xl bg-white shadow-lg px-3 py-2 border-r-4 text-[#0B1E4B]" style={{ borderColor: '#D99A2B' }}>
 <p className="font-black text-sm">{icon} {title}</p>
 <p className="text-[11px] font-bold text-[#334155]">{sub}</p>
 </div>
 )}
 </div>
 <div className="flex justify-center">
 <span className="z-10 w-10 h-10 rounded-full flex items-center justify-center font-black text-sm text-white shadow-lg border-2 border-white"
 style={{ background: e.type === 'goal' ? '#0E6B57' : e.type === 'red' ? '#C81E3A' : '#1E3A5F' }}>{e.type === 'penalty' || e.type === 'penalties_start' ? <EventIcon type="penalty" scored /> : <Num>{`${e.minute}'`}</Num>}</span>
 </div>
 <div className={!mine ? 'pl-2' : ''}>
 {!mine && (
 <div dir="rtl" className="rounded-2xl bg-white shadow-lg px-3 py-2 border-l-4 text-[#0B1E4B]" style={{ borderColor: '#3B82F6' }}>
 <p className="font-black text-sm">{icon} {title}</p>
 <p className="text-[11px] font-bold text-[#334155]">{sub}</p>
 </div>
 )}
 </div>
 </div>
 );
 };
 return (
 <main dir="rtl" className="min-h-screen pb-10 text-white" style={{ background: 'linear-gradient(180deg,#04102E 0%,#071633 45%,#0B2A5B 72%,#0E4D3A 88%,#0E6B57 100%)' }}>
 <style>{`@keyframes simSlide{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}
 @keyframes simPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}
 @keyframes crestGoalA{0%{transform:scale(1)}35%{transform:scale(1.38) rotate(-4deg)}60%{transform:scale(1.22) rotate(3deg)}100%{transform:scale(1.08)}}
 @keyframes crestGoalB{0%{transform:scale(1)}35%{transform:scale(1.38) rotate(4deg)}60%{transform:scale(1.22) rotate(-3deg)}100%{transform:scale(1.08)}}
 @media (prefers-reduced-motion: reduce){*{animation-duration:.01s!important}}`}</style>
 <div className="max-w-3xl mx-auto px-4 pt-3 space-y-4">

 {/* شريط بث ثابت أثناء المحاكاة: شعارا الفريقين والنتيجة والدقيقة */}
 <div dir="ltr" className="sticky top-2 z-50 rounded-3xl border border-white/25 shadow-2xl"
 style={{ background: 'linear-gradient(100deg,rgba(6,18,46,.96) 0%,rgba(11,42,91,.94) 48%,rgba(6,18,46,.96) 100%)', backdropFilter: 'blur(8px)' }}>
 <div className="h-1.5 rounded-t-3xl" style={{ background: 'linear-gradient(90deg,#F7C65C 0 42%,#FFFFFF 42% 58%,#3B82F6 58% 100%)' }} />
 <div className="flex items-center justify-between gap-1 px-3 py-2.5 sm:px-5">
 <TeamCrest name={myCrestName} mine celebrate={goalFresh?.team === me} parity={(goalFresh?.minute || 0) % 2} logo={CLUB_BADGES[myCoach?.club_en || '']} clubLabel={myCoach?.club} />
 <div className="min-w-[118px] text-center">
 <div className="flex items-center justify-center gap-2 text-[11px] font-black tracking-widest text-white/80">
 <span className={`inline-block h-2 w-2 rounded-full ${simPhase === 'live' ? 'animate-pulse bg-red-500' : 'bg-white/50'}`} />
 {simPhase === 'done' ? 'انتهت' : simPhase === 'halftime' ? 'استراحة' : 'مباشر'}
 </div>
 <div className="text-5xl font-black leading-none tracking-wider sm:text-6xl" style={{ animation: 'simPulse .5s ease' }} key={`${liveMy}-${liveOpp}`}>
 {match ? <Num>{`${liveMy} - ${liveOpp}`}</Num> : '? - ?'}
 </div>
 <div dir="rtl" className="mx-auto mt-1.5 w-fit rounded-full bg-red-600 px-3.5 py-0.5 text-[13px] font-black shadow">
 {simPhase === 'done' ? 'انتهت المباراة' : simPhase === 'halftime' ? "استراحة الشوطين 45'"
 : simMinute >= 120 && match?.penalties ? 'ضربات الترجيح' : simMinute > 90 ? `أشواط إضافية ${simMinute}'` : `الدقيقة ${simMinute}'`}
 </div>
 {simMinute >= 120 && (() => { const pens = [...shownEvents].reverse().find((e: any) => e.type === 'penalty')?.pens;
 return pens ? <div dir="rtl" className="mt-1 text-sm font-black text-yellow-300">البلنتيات <Num>{`${pens[me]} - ${pens[oppId]}`}</Num></div> : null; })()}
 </div>
 <TeamCrest name={oppCrestName} mine={false} celebrate={goalFresh?.team === oppId} parity={(goalFresh?.minute || 0) % 2} logo={CLUB_BADGES[oppCoach?.club_en || '']} clubLabel={oppCoach?.club} />
 </div>
 {match && commentaryDone && (
 <p dir="rtl" className="border-t border-white/15 px-4 py-2 text-center text-lg font-black">
 {winner === me ? 'فزت! مبروك يا بطل' : winner === 'تعادل' ? 'تعادل' : 'خسرت هذه المرة، العب من جديد'}
 {match?.penalties ? <> بضربات الترجيح <Num>{`${match.penalties[me]} - ${match.penalties[oppId]}`}</Num></> : match?.extra_time ? ' بعد الأشواط الإضافية' : ''}
 </p>
 )}
 </div>

 {/* شاشة المباراة: ملعب 11 ضد 11 يتحرك مع الحدث الحالي، والتعليق القصير تحته */}
 {!commentaryDone && (
 <>
 <MatchPitch
 mySquad={effectiveSquad(match?.squads?.[me] || state?.players?.[me]?.squad || [], me)}
 oppSquad={effectiveSquad(match?.squads?.[oppId] || state?.players?.[oppId]?.squad || [], oppId)}
 formation={match?.formation || state?.formation || '4-3-3'}
 event={freshEvent} minute={simMinute} live={simPhase === 'live'}
 me={me} oppId={oppId} myLabel={me} oppLabel={oppPlain}
 />
 <p className="sticky bottom-2 z-40 flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-white/20 bg-[#06122E]/95 px-4 py-2.5 text-center text-sm font-black shadow-2xl" role="status">
 <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true"><rect x="9" y="2.5" width="6" height="11" rx="3" fill="#F7C65C" stroke="#06122E" strokeWidth="1.4" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" /></svg>
 {pitchCommentary}
 </p>
 </>
 )}

 {match && ((match?.squads?.[me] || state?.players?.[me]?.squad || []).length === 0) && (
 <p className="rounded-2xl bg-[#FFC800] text-[#0B1E4B] border-[3px] border-[#06122E] px-4 py-3 text-center font-black shadow" role="alert">
 تنبيه: فريقك فارغ! ما خطفت أي لاعب في المزاد، فالمحاكاة انلعبت بدون تشكيلة. العب مباراة جديدة وزايد على اللاعبين.
 </p>
 )}
 {match && ((match?.squads?.[oppId] || state?.players?.[oppId]?.squad || []).length === 0) && (
 <p className="rounded-2xl bg-white text-[#0B1E4B] border-[3px] border-[#06122E] px-4 py-3 text-center font-black shadow" role="alert">
 تنبيه: فريق {oppPlain} فارغ، فالمحاكاة انلعبت بدون تشكيلة له.
 </p>
 )}

 {/* أزرار التحكم بالسرعة */}
 {match && !commentaryDone && (
 <div className="flex justify-center gap-2">
 <button onClick={() => setSimPaused((v) => !v)}
 className="px-5 py-2.5 rounded-full font-black bg-white text-[#0B2A5B] shadow-lg active:translate-y-0.5">
 {simPaused ? 'استئناف' : 'إيقاف'}
 </button>
 <button onClick={() => setSimSpeed((v) => (v === 1 ? 4 : 1))}
 className="px-5 py-2.5 rounded-full font-black shadow-lg active:translate-y-0.5"
 style={{ background: simSpeed === 4 ? '#F7C65C' : '#fff', color: '#2B1A0E' }}>
 {simSpeed === 4 ? <><Num>4×</Num> · إبطاء</> : <>عادية · تسريع <Num>4×</Num></>}
 </button>
 <button onClick={skipSim}
 className="px-5 py-2.5 rounded-full font-black bg-white/20 border border-white/40 shadow-lg active:translate-y-0.5">
 تخطي
 </button>
 </div>
 )}

 {/* استوديو استراحة الشوطين */}
 {simPhase === 'halftime' && (
 <div className="rounded-3xl shadow-2xl p-5 text-center border border-white/25"
 style={{ background: 'linear-gradient(135deg,#12275A,#3B1D6E)', animation: 'simSlide .5s ease both' }}>
 <h2 className="text-2xl font-black">استوديو الاستراحة</h2>
 <p className="font-bold opacity-90 mt-2">
 نهاية الشوط الأول: {me} {halfMy} - {halfOpp} {oppPlain}.
 {halfMy > halfOpp ? ' فريقك متقدم، حافظ على التركيز في الشوط الثاني!'
 : halfMy < halfOpp ? ' الخصم متقدم، الشوط الثاني فرصة العودة!'
 : ' تعادل حتى الآن، الشوط الثاني يحسمها!'}
 </p>
 <button onClick={() => { setSimPhase('live'); playWhistle(false); }}
 className="mt-4 px-8 py-3 rounded-full font-black text-lg shadow-lg active:translate-y-0.5"
 style={{ background: 'linear-gradient(180deg,#F7C65C,#D99A2B)', color: '#2B1A0E' }}>
 الشوط الثاني
 </button>
 </div>
 )}

 {/* الخط الزمني العمودي على العشب */}
 <div className="relative rounded-3xl shadow-2xl px-3 py-5 overflow-hidden border border-white/20"
 style={{ background: 'linear-gradient(180deg,#071633 0%,#0B2A5B 52%,#0E4D3A 78%,#12805F 100%)' }}>
 {/* عشب أخضر مخطط في أسفل الملعب الليلي الأزرق */}
 <div className="absolute inset-x-0 bottom-0 h-[30%] pointer-events-none"
 style={{ background: 'repeating-linear-gradient(0deg,rgba(18,128,95,0.85) 0 36px,rgba(14,107,87,0.85) 36px 72px)' }} />
 <div className="absolute left-1/2 top-0 bottom-0 w-1 -translate-x-1/2 bg-white/35 rounded" />
 <div className="absolute left-1/2 top-0 w-1 -translate-x-1/2 bg-yellow-300 rounded transition-all duration-300"
 style={{ height: `${Math.min(100, (simMinute / maxMinute) * 100)}%` }} />
 <div className="relative flex justify-center mb-2">
 <span className="z-10 w-14 h-14 rounded-full flex items-center justify-center font-black text-lg bg-[#071633] border-4 border-yellow-300 shadow-xl">
 <Num>{`${simMinute}'`}</Num>
 </span>
 </div>
 {!match && <p className="relative text-center font-black py-6">جاري لعب المباراة…</p>}
 {match && shownEvents.length === 0 && simPhase !== 'done' && (
 <p className="relative text-center font-black py-6 drop-shadow">المباراة جارية… أول حدث قادم</p>
 )}
 <div className="relative">{shownEvents.map(eventCard)}</div>
 {commentaryDone && (
 <p className="relative text-center font-black text-lg mt-3 drop-shadow">
 صافرة النهاية: {me} <Num>{`${match?.[me] ?? liveMy} - ${match?.[oppId] ?? liveOpp}`}</Num> {oppPlain}
 {match?.penalties ? ` · البلنتيات ${match.penalties[me]} - ${match.penalties[oppId]}` : ''}
 </p>
 )}
 </div>

 {/* بعد النهاية: التشكيلتان والقوى والتحليل */}
 {commentaryDone && (
 <>
 <div className="relative rounded-3xl p-4 shadow-xl text-[#0B1E4B] overflow-hidden border border-white/20"
 style={{ background: 'linear-gradient(180deg,#071633 0%,#0B2A5B 58%,#0E4D3A 82%,#12805F 100%)' }}>
 <div className="absolute inset-x-0 bottom-0 h-[26%] pointer-events-none"
 style={{ background: 'repeating-linear-gradient(0deg,rgba(18,128,95,0.8) 0 32px,rgba(14,107,87,0.8) 32px 64px)' }} />
 <div className="relative grid grid-cols-2 gap-3">
 {[me, oppId].map((pid) => (
 <div key={pid} className="space-y-2">
 <p className="text-center text-white font-black">{pid === me ? me : oppPlain}</p>
 {(match?.squads?.[pid] || state?.players?.[pid]?.squad || []).map((c: any, i: number) => (
 <div key={i} className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2 shadow text-[#0B1E4B]">
 <img key={`${c.id || ''}-${c.name}`} src={c.image || avatarFallback(c.name)} alt={c.name} loading="lazy" decoding="async" className="w-11 h-11 shrink-0 rounded-full bg-[#F2E3BE] object-cover object-[50%_18%] border-2 border-[#D99A2B]" onError={imgFallback(c.name)} />
 <div className="flex-1 min-w-0">
 <p className="font-black text-sm truncate">{c.name}</p>
 <p className="text-[11px] font-bold text-[#334155]">{POS_AR[c.position] || c.position}</p>
 </div>
 <span className="font-black rounded-full px-2 py-1 text-sm text-[#2B1A0E]" style={{ background: '#F7C65C' }}>
 {c.ovr ?? c.rating ?? '–'}
 </span>
 </div>
 ))}
 </div>
 ))}
 </div>
 </div>

 {match?.stats && (
 <section className="rounded-3xl bg-white text-[#0B1E4B] p-5 shadow border-[3px] border-[#06122E] space-y-2">
 <h2 className="font-black text-lg text-center">إحصاءات المباراة {match.man_of_match ? `· نجم المباراة: ${match.man_of_match}` : ''}</h2>
 {[['الاستحواذ ٪','possession'],['التسديدات','shots'],['على المرمى','on_target'],['الأهداف المتوقعة xG','xg'],['الركنيات','corners'],['الأخطاء','fouls'],['بطاقات صفراء','yellows'],['بطاقات حمراء','reds'],['تصديات الحارس','saves']].map(([label,key]: any) => (
 <div key={key} className="grid grid-cols-3 text-center font-black text-sm"><Num>{match.stats[me]?.[key] ?? 0}</Num><span className="text-[#475569]">{label}</span><Num>{match.stats[oppId]?.[key] ?? 0}</Num></div>
 ))}
 </section>
 )}
 {Array.isArray(match?.explanation) && (
 <section className="rounded-3xl bg-[#FFF8E8] text-[#0B1E4B] p-5 shadow border-[3px] border-[#06122E] space-y-2">
 <h2 className="font-black text-lg">ليش صارت النتيجة كذا؟</h2>
 {match.explanation.map((line: string, i: number) => <p key={i} className="font-bold text-sm">{stripEmoji(line)}</p>)}
 </section>
 )}
 <details className="rounded-3xl bg-white text-[#0B1E4B] p-5 shadow border-[3px] border-[#06122E]">
 <summary className="font-black text-lg cursor-pointer">التعليق النصي الكامل</summary>
 <div className="mt-2 space-y-1.5">
 {commentary.map((line, i) => <p key={i} className="font-bold text-sm">• {stripEmoji(line.replace(/Bot_AI/g, 'البوت'))}</p>)}
 </div>
 </details>
 </>
 )}

 <a href="/" className="block text-center py-4 rounded-full font-black text-lg shadow-lg active:translate-y-0.5"
 style={{ background: 'linear-gradient(180deg,#F7C65C,#D99A2B)', color: '#2B1A0E' }}>
 العب مباراة جديدة
 </a>
 </div>
 </main>
 );
 }

 const mySquad = state?.players?.[me]?.squad || [];
 const oppSquad = state?.players?.[opponent]?.squad || [];

 return (
 <main dir="rtl" className="min-h-screen p-4 pb-10" style={{ background: '#0B1E4B', color: '#FFFFFF', backgroundImage: 'linear-gradient(45deg, rgba(255,255,255,0.05) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.05) 75%)', backgroundSize: '44px 44px' }}>
 {emojiWidget}
 <div className="max-w-xl mx-auto space-y-4">
 {/* الشريط العلوي: ميزانية، جولة، وقت */}
 <div className="grid grid-cols-3 gap-2 text-center">
 <div className="rounded-2xl bg-white p-3 shadow text-[#0B1E4B] border-[3px] border-[#06122E]">
 <p className="text-[11px] font-black text-[#334155]">فلوسك </p>
 <p className="text-2xl font-black" style={{ color: '#0E6B57' }}><Num>{money(myBudget)}</Num></p>
 </div>
 <div className="rounded-2xl bg-white p-3 shadow text-[#0B1E4B] border-[3px] border-[#06122E]">
 <p className="text-[11px] font-black text-[#334155]">الجولة</p>
 <p className="text-2xl font-black"><Num>{`${round} / ${totalRounds}`}</Num></p>
 </div>
 <div className="rounded-2xl bg-white p-3 shadow text-[#0B1E4B] border-[3px] border-[#06122E]">
 <p className="text-[11px] font-black text-[#334155]">الوقت</p>
 <p className="text-2xl font-black" style={{ color: !timerPaused && seconds <= 5 ? '#C63B2A' : '#2B1A0E' }}>{timerPaused ? 'واقف' : <Num>{`${seconds}ث`}</Num>}</p>
 </div>
 </div>

 <div className={`rounded-full py-2.5 text-center font-black text-white shadow ${iAmHighest ? '' : ''}`}
 style={{ background: iAmHighest ? '#047857' : highestBidder ? '#B91C1C' : '#FFC800', color: iAmHighest || highestBidder ? '#FFFFFF' : '#0B1E4B' }}>
 {botThinking ? (vsBot ? ' البوت يفكر… مؤقتك واقف وما ينقص' : 'جاري التنفيذ… المؤقت واقف')
 : iAmHighest ? ' أنت الأعلى الآن، انتظر الخصم'
 : highestBidder ? ` ${opponentLabel} أعلى منك، زايد أو انسحب`
 : myTurn ? ' دورك: زايد على اللاعب أو انسحب' : `دور ${opponentLabel} يزايد أو ينسحب`}
 </div>

 {/* بطاقة اللاعب */}
 <div className="relative rounded-[28px] p-1.5 shadow-2xl" style={{ background: 'linear-gradient(160deg,#F7C65C,#D99A2B)' }}>
 <div className="rounded-[24px] bg-[#FFF8E8] text-[#2B1A0E] p-6 flex flex-col items-center gap-3 text-center">
 {card?.image
 ? <img key={`${card.id || ''}-${card.name || ''}`} src={card.image} alt={card?.name || ''} width={176} height={176} loading="eager" decoding="async" className="w-44 h-44 rounded-[28px] bg-[#F2E3BE] object-cover object-[50%_16%] border-4 shadow-xl" style={{ borderColor: '#D99A2B' }}
 onError={imgFallback(card?.name || '')} />
 : <img src={avatarFallback(card?.name || '')} alt={card?.name || ''} width={176} height={176} className="w-44 h-44 rounded-[28px] bg-[#F2E3BE] object-cover border-4 shadow-xl" style={{ borderColor: '#D99A2B' }} />}
 <h1 className="text-3xl font-black leading-tight">{card?.name || 'ننتظر اللاعب الجاي…'}</h1>
 <p className="font-black" style={{ color: '#065F46' }}>
 {POS_AR[card?.position] || card?.position || ''}{card?.club ? ` · ${card.club}` : ''}
 </p>
 <div className="w-full overflow-hidden rounded-2xl shadow-lg" style={{ background: 'linear-gradient(135deg,#0B1E4B 0%,#122C66 58%,#0A1838 100%)', border: '1px solid rgba(217,154,43,0.55)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 10px 24px rgba(6,18,46,0.28)' }}>
 <div className="grid grid-cols-2">
 <div className="px-4 py-3.5">
 <p className="text-[11px] font-black tracking-wide" style={{ color: 'rgba(255,255,255,0.62)' }}>السعر الحالي</p>
 <p className="mt-0.5 text-[26px] leading-8 font-black tabular-nums" style={{ color: '#F7C65C' }}><Num>{money(price)}</Num></p>
 </div>
 <div className="px-4 py-3.5" style={{ borderInlineStart: '1px solid rgba(255,255,255,0.14)' }}>
 <p className="text-[11px] font-black tracking-wide" style={{ color: 'rgba(255,255,255,0.62)' }}>سعر الأساس</p>
 <p className="mt-0.5 text-[26px] leading-8 font-black tabular-nums text-white"><Num>{money(card?.base_price ?? price)}</Num></p>
 </div>
 </div>
 </div>
 </div>
 </div>

 <div className="rounded-xl bg-white px-2.5 py-1.5 shadow text-xs text-[#0B1E4B] border-2 border-[#06122E] space-y-0.5">
 <p className="font-black">ميزانيتك {money(myBudget)} · احتياط {money(reserve)} · أقصى عرض آمن {money(Math.max(0, maxSafeBid))}</p>
 {canBid && price + 1 > maxSafeBid && <p className="font-black text-red-700"> وصلت حد الاحتياط: أي مزايدة زيادة ممنوعة، انسحب وبيجيك اللاعب الخفي من نفس المركز حسب نسب الحظ.</p>}
 {canBid && price + 1 <= maxSafeBid && price + 10 > maxSafeBid && <p className="font-black text-amber-700"> انتبه: زر +10M يتجاوز احتياطك فهو مقفل.</p>}
 </div>

 {/* أزرار بسيطة لاصقة أسفل الشاشة، أسماؤها ثابتة في كل الحالات */}
 <div className="sticky bottom-2 z-40 space-y-2.5 rounded-[24px] p-3 backdrop-blur-md" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))', background: 'linear-gradient(180deg,rgba(13,32,74,0.97),rgba(7,19,46,0.97))', border: '1px solid rgba(255,255,255,0.12)', boxShadow: '0 18px 40px rgba(2,8,28,0.55), inset 0 1px 0 rgba(255,255,255,0.10)' }}>
 <div className="grid grid-cols-3 gap-2.5">
 {[1, 5, 10].map((inc, idx) => (
 <button key={inc} onClick={() => bid(inc)} disabled={!canBid || price + inc > maxSafeBid}
 className="h-14 rounded-2xl font-black text-xl tabular-nums tracking-wide transition active:scale-[0.97] disabled:opacity-45 disabled:saturate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F7C65C]"
 style={[
 { background: 'rgba(255,255,255,0.07)', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.22)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12)' },
 { background: 'linear-gradient(180deg,#1B3A7D,#122C66)', color: '#F7C65C', border: '1px solid rgba(247,198,92,0.45)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16), 0 8px 18px rgba(2,8,28,0.35)' },
 { background: 'linear-gradient(180deg,#F7C65C,#D99A2B)', color: '#2B1A0E', border: '1px solid rgba(255,226,160,0.85)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.55), 0 10px 22px rgba(217,154,43,0.35)' },
 ][idx]}>
 <Num>{`+${inc}M`}</Num>
 </button>
 ))}
 </div>
 <button onClick={doWithdraw} disabled={!canBid}
 className="w-full h-12 rounded-2xl font-black text-base tracking-wide transition active:scale-[0.99] disabled:opacity-45 disabled:saturate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
 style={{ background: 'rgba(185,28,28,0.10)', color: '#FCA5A5', border: '1px solid rgba(248,113,113,0.42)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)' }}>
 انسحب
 </button>
 {busy && <p className="text-center text-sm font-black text-[#FFC800]" role="status">{busyLabel || 'جاري التنفيذ…'}</p>}
 </div>
 {error && <p className="text-center font-bold rounded-2xl bg-red-100 text-red-700 py-2.5 px-3">{error}</p>}

 {state?.last_result && (
 <div className="rounded-2xl py-3 px-4 text-center font-black text-white shadow" style={{ background: '#0E6B57' }}>
 الجولة {state.last_result.round}: فاز {state.last_result.winner === me ? 'أنت' : opponentLabel} بـ{state.last_result.card_name} مقابل {money(state.last_result.price)}
 {state.last_result.replacement && (
 <span className="block mt-1 text-sm"> واللاعب الخفي لـ{state.last_result.replacement.player === me ? 'ك' : opponentLabel}: {state.last_result.replacement.card_name} ({POS_AR[state.last_result.replacement.position] || state.last_result.replacement.position}) ({state.last_result.replacement.replacement_tier})</span>
 )}
 </div>
 )}
 {Array.isArray(state?.bid_log) && state.bid_log.length > 0 && (
 <div className="rounded-2xl bg-white p-3 shadow text-sm text-[#0B1E4B] border-[3px] border-[#06122E]">
 <p className="font-black mb-1.5"> سجل المزايدات الكامل ({state.bid_log.length})</p>
 <div className="max-h-48 overflow-y-auto space-y-1">
 {[...state.bid_log].reverse().map((e: any, i: number) => (
 <p key={i} className="font-bold">
 جولة {e.round}: {e.player === me ? 'أنت' : opponentLabel}
 {e.action === 'bid' ? ` زايد ${money(e.amount)} على ${e.card_name || ''}`
 : e.action === 'won' ? ` فاز بـ${e.card_name || ''} مقابل ${money(e.amount)}`
 : e.action === 'replacement' ? ` جاه اللاعب الخفي: ${e.card_name || ''} `
 : e.action === 'timeout' ? ` انتهى وقته على ${e.card_name || ''} ⏰`
 : e.action === 'pass_opening' ? ` مرّر الافتتاح على ${e.card_name || ''}`
 : ` انسحب من ${e.card_name || ''}`}
 </p>
 ))}
 </div>
 </div>
 )}

 {/* تشكيلتك حتى الآن */}
 <div className="grid grid-cols-2 gap-2 text-sm">
 <div className="rounded-2xl bg-white p-3 shadow text-[#0B1E4B] border-[3px] border-[#06122E]">
 <p className="font-black mb-1.5 flex items-center justify-between gap-1">تشكيلتك ({mySquad.length})<span className="rounded-full bg-[#0E6B57] text-white text-[11px] px-2 py-0.5"><Num>{money(myBudget)}</Num></span></p>
 {mySquad.length ? mySquad.map((c: any, i: number) => (
 <p key={i} className="font-bold truncate">• {c.name}{c.replacement ? ' ' : ''} <span className="text-[#475569] font-bold">({POS_AR[c.position] || c.position})</span></p>
 )) : <p className="text-[#475569] font-bold">لسه ما خطفت أحد</p>}
 </div>
 <div className="rounded-2xl bg-white p-3 shadow text-[#0B1E4B] border-[3px] border-[#06122E]">
 <p className="font-black mb-1.5">{opponentLabel} ({oppSquad.length})</p>
 {oppSquad.length ? oppSquad.map((c: any, i: number) => (
 <p key={i} className="font-bold truncate">• {c.name}{c.replacement ? ' ' : ''} <span className="text-[#475569] font-bold">({POS_AR[c.position] || c.position})</span></p>
 )) : <p className="text-[#475569] font-bold">لسه ما خطف أحد</p>}
 </div>
 </div>
 <p className="text-center text-xs font-bold text-[#DBEAFE] flex items-center justify-center gap-2">
 {myClub?.logo && <img src={myClub.logo} alt={myClub.name} className="w-6 h-6 object-contain inline" onError={imgFallback(myClub.name)} />}
 {me}{myClub?.name ? ` (${myClub.name})` : ''} ضد {opponentLabel} · كود الغرفة: <Num>{sessionId}</Num>
 </p>
 </div>
 </main>
 );
}

// اسم مختصر للنقطة: آخر كلمة من الاسم (اللقب غالبًا)
const shortName = (name: string) => {
 const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
 const last = parts[parts.length - 1] || '';
 return last.length > 8 ? `${last.slice(0, 7)}…` : last;
};

// توزيع التشكيلة على خطوط الخطة (حارس + دفاع/وسط/هجوم)، ودائمًا 11 خانة
// حتى لو نقصت التشكيلة: الخانة الفارغة نقطة رمادية باسم المركز.
function pitchSlots(squad: any[], formation: string, mine = true) {
 const counts = String(formation || '4-3-3').split('-').map((n) => parseInt(n, 10)).filter((n) => n > 0);
 const lines = counts.length === 3 && counts.reduce((a, b) => a + b, 0) === 10 ? counts : [4, 3, 3];
 const field = (Array.isArray(squad) ? squad : []).filter((c) => ['GK', 'DEF', 'MID', 'ATT'].includes(c?.position));
 const used = new Set<any>();
 const take = (pos: string, n: number) => {
 const picked = field.filter((c) => c.position === pos && !used.has(c)).slice(0, n);
 picked.forEach((c) => used.add(c));
 return picked;
 };
 // خط الدفاع بمراكزه الدقيقة: فريقي تحت يهاجم فوق (يسار الشاشة ظهيره الأيسر)،
 // والخصم فوق يهاجم تحت فينعكس. الأظهرة على الأطراف والقلوب بالوسط دائمًا.
 const defs = take('DEF', lines[0]);
 const byRole = (r: string) => defs.filter((c) => (c.role || 'CB') === r);
 const defRow: any[] = new Array(lines[0]).fill(null);
 const leftRole = mine ? 'LB' : 'RB';
 const rightRole = mine ? 'RB' : 'LB';
 const put = (list: any[], idxs: number[]) => list.forEach((c) => {
 const i = idxs.find((j) => !defRow[j]);
 if (i !== undefined) defRow[i] = c;
 });
 put(byRole(leftRole), [0, lines[0] - 1]);
 put(byRole(rightRole), [lines[0] - 1, 0]);
 put(byRole('CB'), [1, 2, 0, lines[0] - 1].filter((i) => i < lines[0]));
 defs.forEach((c) => { if (!defRow.includes(c)) put([c], defRow.map((_, i) => i)); });
 const rows: any[][] = [take('GK', 1), defRow, take('MID', lines[1]), take('ATT', lines[2])];
 const spare = field.filter((c) => !used.has(c));
 const posOfRow = ['GK', 'DEF', 'MID', 'ATT'];
 const want = [1, lines[0], lines[1], lines[2]];
 rows.forEach((row, r) => {
 while (row.length < want[r] && spare.length) row.push(spare.shift());
 while (row.length < want[r]) row.push({ name: '', position: posOfRow[r], placeholder: true });
 });
 return rows.flatMap((row, r) => row.map((c, i) => ({
 name: c?.name || '', image: c?.image || '', position: posOfRow[r], placeholder: !c || !!c.placeholder,
 row: r, indexInRow: i, rowCount: row.length,
 })));
}

// ملعب عمودي بسيط: فريقك تحت ويهاجم فوق، الخصم فوق ويهاجم تحت.
// النقاط تنزاح مع الهجمة، وصاحب الحدث (مسجل/حارس/بديل) يتحرك لمكانه والكرة معه.
function MatchPitch({ mySquad, oppSquad, formation, event, minute, live, me, oppId, myLabel, oppLabel }: any) {
 // نبض حركة مستمر: اللاعبون يتموضعون ويتحركون بسلاسة، والكرة تتنقل تمريرًا بين الخطوط
 const [tick, setTick] = useState(0);
 const [selected, setSelected] = useState<any>(null);
 useEffect(() => {
 if (!live) return;
 if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
 const t = setInterval(() => setTick((v) => v + 1), 110);
 return () => clearInterval(t);
 }, [live]);
 const now = tick * 0.11; // ثوانٍ حركية
 const sides = [
 { id: oppId, mine: false, slots: pitchSlots(oppSquad, formation, false), rowY: [7, 19, 32, 44] },
 { id: me, mine: true, slots: pitchSlots(mySquad, formation, true), rowY: [93, 81, 68, 56] },
 ];
 // فريق الهجمة: في التصدي الحدث باسم الحارس، فالمهاجم هو الطرف الثاني
 const attackId = event?.team
 ? (event.type === 'save' ? (event.team === me ? oppId : me) : event.team)
 : null;
 const dir = attackId === me ? -1 : 1; // اتجاه الهجوم على المحور العمودي
 const goalY = attackId === me ? 2 : 98; // مرمى الفريق المدافع
 const actorName = event ? (event.type === 'sub' ? event.player_in : event.player) : null;
 // ميل الملعب مع الكرة: الفريق صاحب الكرة يتقدم والآخر يتراجع قليلًا
 const flow = Math.sin(now * 0.45 + minute * 0.6);

 const placed = sides.flatMap((side, s) => side.slots.map((slot: any, i: number) => {
 const spread = slot.rowCount === 1 ? 0 : slot.rowCount === 2 ? 15 : slot.rowCount === 4 ? 24 : slot.rowCount >= 5 ? 20 : 30;
 let x = 50 + (slot.indexInRow - (slot.rowCount - 1) / 2) * spread;
 let y = side.rowY[slot.row];
 if (live) { // حركة مستمرة ناعمة، لكل لاعب إيقاعه
 x += 1.9 * Math.sin(now * 1.15 + i * 1.7 + s * 2.1) + flow * (slot.row === 0 ? 0.6 : 2.2);
 y += 1.4 * Math.cos(now * 0.95 + i * 2.3 + s) + (side.mine ? -1 : 1) * flow * [0, 0.8, 1.6, 2.4][slot.row];
 }
 if (attackId) { // اندفاع المهاجم نحو المرمى وتراجع المدافع لمرماه
 const surge = side.id === attackId
 ? [2, 3, 6, 9][slot.row]
 : [0, 3, 1.5, 1][slot.row];
 y += dir * surge;
 x += (50 - x) * 0.08; // انكماش خفيف حول الكرة
 }
 const isActor = !!actorName && slot.name === actorName && side.id === event.team;
 const isOut = event?.type === 'sub' && slot.name === event.player && side.id === event.team;
 if (isActor && attackId) {
 const sideX = (event.minute % 2 === 0) ? 42 : 58;
 if (['goal', 'chance', 'woodwork'].includes(event.type)) { x = sideX; y = goalY - dir * 9; }
 else if (event.type === 'save') { x = sideX; y = goalY - dir * 5; }
 else if (event.type === 'corner') { x = event.minute % 2 === 0 ? 5 : 95; y = goalY - dir * 3; }
 else if (event.type === 'penalty') { x = 50; y = goalY - dir * 12; }
 else if (event.type === 'sub') { x = 6; }
 }
 if (isOut) x = 94;
 return {
 ...slot, mine: side.mine, isActor, isOut,
 number: slot.row === 0 ? 1 : slot.row === 1 ? 2 + slot.indexInRow : slot.row === 2 ? 6 + slot.indexInRow : 9 + slot.indexInRow,
 x: Math.max(4, Math.min(96, x)), y: Math.max(3, Math.min(97, y)),
 key: `${side.id}-${slot.row}-${slot.indexInRow}-${slot.name}`,
 };
 }));

 const actor = placed.find((p) => p.isActor);
 // بلا حدث طازج: الكرة تمريرة متحركة بين لاعبين من الفريقين بالتناوب، بتسارع ناعم
 let ball = { x: 50, y: 50 };
 if (event && attackId) {
 const wideX = event.minute % 2 === 0 ? 30 : 70;
 if (event.type === 'goal') ball = { x: 50, y: goalY };
 else if (event.type === 'save') ball = { x: actor?.x ?? 50, y: goalY - dir * 4 };
 else if (event.type === 'chance') ball = { x: wideX, y: goalY - dir * 2 };
 else if (event.type === 'woodwork') ball = { x: 39, y: goalY - dir * 1.5 };
 else if (event.type === 'corner') ball = { x: actor?.x ?? 5, y: goalY - dir * 2 };
 else if (event.type === 'penalty') ball = event.scored ? { x: 50, y: goalY } : { x: wideX, y: goalY - dir * 2 };
 else if (actor) ball = { x: actor.x + 3, y: actor.y - dir * 2 };
 } else if (placed.length) {
 const carriers = placed.filter((p) => !p.placeholder && p.row > 0);
 const pool = carriers.length ? carriers : placed;
 const step = 1.35; // مدة التمريرة
 const idx = Math.floor(now / step);
 const from = pool[(idx * 5 + minute) % pool.length];
 const to = pool[((idx + 1) * 5 + minute) % pool.length];
 const raw = (now % step) / step;
 const ease = raw * raw * (3 - 2 * raw);
 ball = { x: from.x + (to.x - from.x) * ease, y: from.y + (to.y - from.y) * ease };
 }
 const banner = event?.type === 'goal' ? 'هدف!' : event?.type === 'save' ? 'تصدّي!'
 : event?.type === 'penalty' ? (event.scored ? 'سجلها!' : 'ضاعت!') : null;
 const line = 'absolute border-white/70 pointer-events-none';
 const shake = event?.type === 'goal' ? `pitchShake${event.minute % 2 ? 'B' : 'A'} .55s ease` : undefined;

 return (
 <section dir="ltr" aria-label={`ملعب المحاكاة: ${myLabel} ضد ${oppLabel}، الدقيقة ${minute}`}
 className="relative mx-auto aspect-[4/5] w-full overflow-hidden rounded-3xl border-[3px] border-[#06122E] shadow-2xl"
 style={{ background: 'repeating-linear-gradient(0deg,#12805F 0 12.5%,#0E6B57 12.5% 25%)', animation: shake, maxWidth: 'min(520px, calc((100dvh - 330px) * 0.8))', minWidth: 'min(100%, 272px)' }}>
 <style>{`.sim-dot{transition:left .28s linear,top .28s linear}
 .sim-ball{transition:left .45s cubic-bezier(.22,.9,.3,1),top .45s cubic-bezier(.22,.9,.3,1)}
 @keyframes pitchShakeA{0%,100%{transform:translate(0,0)}20%{transform:translate(-5px,2px)}40%{transform:translate(5px,-2px)}60%{transform:translate(-4px,-1px)}80%{transform:translate(3px,1px)}}
 @keyframes pitchShakeB{0%,100%{transform:translate(0,0)}20%{transform:translate(5px,-2px)}40%{transform:translate(-5px,2px)}60%{transform:translate(4px,1px)}80%{transform:translate(-3px,-1px)}}
 @keyframes gkGlow{0%,100%{box-shadow:0 0 0 3px rgba(255,255,255,.9),0 0 14px 5px rgba(247,198,92,.95)}50%{box-shadow:0 0 0 6px rgba(255,255,255,.75),0 0 26px 12px rgba(247,198,92,1)}}
 @media (prefers-reduced-motion: reduce){.sim-dot,.sim-ball{transition:none}}`}</style>
 {/* خطوط الملعب */}
 <div className={`${line} inset-2 rounded-xl border-2`} />
 <div className={`${line} left-2 right-2 top-1/2 border-t-2`} />
 <div className={`${line} left-1/2 top-1/2 aspect-square w-[34%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2`} />
 <div className={`${line} left-1/2 top-2 h-[13%] w-[56%] -translate-x-1/2 border-2 border-t-0`} />
 <div className={`${line} bottom-2 left-1/2 h-[13%] w-[56%] -translate-x-1/2 border-2 border-b-0`} />
 <div className="pointer-events-none absolute left-1/2 top-0 h-[2.2%] w-[22%] -translate-x-1/2 rounded-b bg-white/85" />
 <div className="pointer-events-none absolute bottom-0 left-1/2 h-[2.2%] w-[22%] -translate-x-1/2 rounded-t bg-white/85" />
 <span className="absolute left-3 top-3 z-20 max-w-[42%] truncate rounded-full bg-[#1D4ED8]/90 px-2.5 py-0.5 text-[11px] font-black text-white shadow">{oppLabel}</span>
 <span className="absolute bottom-3 left-3 z-20 max-w-[42%] truncate rounded-full bg-[#D99A2B]/95 px-2.5 py-0.5 text-[11px] font-black text-[#2B1A0E] shadow">{myLabel}</span>
 {banner && (
 <span dir="rtl" className="absolute left-1/2 top-[16%] z-40 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#06122E]/90 px-5 py-1.5 text-xl font-black text-white shadow-2xl"
 style={{ animation: 'simPulse .5s ease' }}>
 {event?.type === 'save' ? <EventIcon type="save" /> : <BallIcon size={20} />}{banner}
 </span>
 )}
 {placed.map((p) => {
 const isSelected = selected?.key === p.key;
 const gkSaving = event?.type === 'save' && p.isActor && p.position === 'GK';
 return (
 <button key={p.key} type="button"
 onClick={() => setSelected(isSelected ? null : p)}
 aria-label={p.placeholder ? POS_AR[p.position] : `${p.name}، ${POS_AR[p.position] || p.position}`}
 className="sim-dot absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
 style={{ left: `${p.x}%`, top: `${p.y}%`, opacity: p.isOut ? 0.45 : 1, zIndex: p.isActor || isSelected ? 30 : 10 }}>
 <span className="relative flex h-[31px] w-[31px] items-center justify-center rounded-full border-2 text-[11px] font-black shadow-lg"
 style={{
 background: p.placeholder ? 'rgba(255,255,255,.35)' : p.mine ? '#F7C65C' : '#3B82F6',
 borderColor: p.isActor || isSelected ? '#FFFFFF' : p.position === 'GK' ? '#F7C65C' : '#06122E',
 transform: p.isActor ? 'scale(1.32)' : isSelected ? 'scale(1.18)' : undefined,
 boxShadow: p.isActor && !gkSaving ? '0 0 0 4px rgba(255,255,255,.55),0 6px 14px rgba(0,0,0,.45)' : undefined,
 animation: gkSaving ? 'gkGlow .7s ease-in-out infinite' : undefined,
 }}>
 {!p.placeholder && (
 <img key={`${p.name}-${p.image || ''}`} src={p.image || avatarFallback(p.name)} alt={p.name} width={31} height={31}
 loading="eager" decoding="async" onError={imgFallback(p.name)}
 className="absolute inset-0 h-full w-full rounded-full bg-[#F2E3BE] object-cover object-[50%_18%]" />
 )}
 {!p.placeholder && (
 <span className="absolute -bottom-1 -right-1 z-10 flex h-[13px] min-w-[13px] items-center justify-center rounded-full border border-white px-0.5 text-[8px] font-black leading-none shadow"
 style={{ background: p.mine ? '#D99A2B' : '#1D4ED8', color: p.mine ? '#2B1A0E' : '#FFFFFF' }}>
 <Num>{p.number}</Num>
 </span>
 )}
 </span>
 <span className="mt-0.5 max-w-[50px] truncate rounded bg-black/45 px-1 text-[8px] font-black leading-tight text-white">
 {p.placeholder ? POS_AR[p.position] : shortName(p.name)}
 </span>
 </button>
 );
 })}
 <span className="sim-ball absolute z-40 drop-shadow-lg" aria-hidden="true"
 style={{ left: `${Math.max(3, Math.min(97, ball.x))}%`, top: `${Math.max(2, Math.min(98, ball.y))}%`, transform: 'translate(-50%,-50%)' }}>
 <BallIcon size={17} />
 </span>
 {selected && (
 <span dir="rtl" className="absolute bottom-3 right-3 z-40 max-w-[58%] truncate rounded-full bg-[#06122E]/92 px-3.5 py-1.5 text-[12px] font-black text-white shadow-2xl">
 {selected.placeholder ? POS_AR[selected.position] : `${selected.name} · ${POS_AR[selected.position] || selected.position}`}
 </span>
 )}
 </section>
 );
}

function buildEvents(match: any, p1: string, p2: string): any[] {
 const events: any[] = [];
 const running: Record<string, number> = { [p1]: 0, [p2]: 0 };
 [p1, p2].forEach((pid) => {
 const squad = (match?.squads?.[pid] || []).filter((c: any) => ['ATT', 'MID'].includes(c.position));
 for (let i = 0; i < (Number(match?.[pid]) || 0); i++) {
 events.push({ minute: 15 + i * 20, type: 'goal', team: pid, player: squad[i % Math.max(1, squad.length)]?.name || pid });
 }
 });
 events.sort((a, b) => a.minute - b.minute);
 events.forEach((e) => { running[e.team] += 1; e.score = { ...running }; });
 return events;
}

function buildCommentary(match: any, p1: string, p2: string, oppLabel: string): string[] {
 const lines: string[] = ['انطلقت مباراة المحاكاة النهائية، والتشكيلتان على الملعب!'];
 const scorers = (pid: string, goals: number) => {
 const squad = (match?.squads?.[pid] || []).filter((c: any) => ['ATT', 'MID'].includes(c.position));
 return Array.from({ length: goals }, (_, i) => squad[i % Math.max(1, squad.length)]?.name).filter(Boolean);
 };
 scorers(p1, Number(match?.[p1]) || 0).forEach((n) => lines.push(`هدف لفريقك! سجّله ${n}`));
 scorers(p2, Number(match?.[p2]) || 0).forEach((n) => lines.push(`هدف للخصم، سجّله ${n}`));
 lines.push(`انتهت المباراة: ${p1} ${match?.[p1] ?? 0} - ${match?.[p2] ?? 0} ${oppLabel}`);
 return lines;
}


export default function GamePage() {
 return (<Suspense fallback={null}><GamePageInner /></Suspense>);
}
