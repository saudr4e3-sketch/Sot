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
// بديل أفاتار الأحرف عند فشل صورة اللاعب الحقيقية
const avatarFallback = (name: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || '?')}&background=0B2A5B&color=FFF8E8&size=512&bold=true&format=png`;
const imgFallback = (name: string) => (e: any) => {
  const el = e.currentTarget as HTMLImageElement;
  if (!el.src.includes('ui-avatars.com')) el.src = avatarFallback(name);
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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
  const opponentLabel = vsBot ? 'البوت 🤖' : opponent;
  const [myClub, setMyClub] = useState<any>(null);
  const [showEmojis, setShowEmojis] = useState(false);
  const [emojiPop, setEmojiPop] = useState<any>(null);
  const emojiTsRef = useRef(0);
  useEffect(() => {
    setMyClub(accountClub());  // الضيف بلا نادٍ موروث، والنادي اختياري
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
    if (v >= 0 && v < versionRef.current) return stateRef.current;  // رد قديم لا يرجّع الشاشة
    if (v >= 0) versionRef.current = v;
    setState(s);
    return s;
  }, []);
  const fetchState = useCallback(async (sid: string) => {
    const r = await fetch(`${API_BASE}/session/${encodeURIComponent(sid)}/state`, { cache: 'no-store' });
    if (!r.ok) throw new Error('state');
    const j = await r.json();
    return applyState(j?.data || j);
  }, [applyState]);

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
    //    وإذا كانت الجلسة القديمة منتهية نبدأ واحدة جديدة بدل التعليق عليها.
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
      const replies = ['😂', '😭', '🔥', '😎'];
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
  const oppBudget = Number(state?.players?.[opponent]?.budget ?? startBudget);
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
  const bid = (inc: number) => { if (canBid) act('bid', { player_id: me, amount: price + inc }, `⏳ جاري تنفيذ مزايدتك ${money(price + inc)}…`); };
  const doWithdraw = () => act('skip', { player_id: me }, '⏳ جاري الانسحاب…');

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
  const simEvents: any[] = match ? (Array.isArray(match.events) && match.events.length ? [...match.events].sort((a, b) => a.minute - b.minute) : buildEvents(match, me, opponent)) : [];
  const commentaryDone = !!match && simPhase === 'done';
  // آخر دقيقة: 90 عادي، 120 أشواط إضافية، وبعدها البلنتيات
  const maxMinute = match ? Math.max(90, ...simEvents.map((e: any) => e.minute || 0)) : 90;
  // تشغيل ساعة المباراة: ~22 ثانية لعب + استراحة قصيرة
  useEffect(() => {
    if (!match || simPaused || simPhase !== 'live') return;
    const perMinute = ((match?.duration_seconds || 55) * 1000) / maxMinute;  // مدة حسب عدد الأحداث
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
      <div className="fixed bottom-5 left-5 z-50 flex flex-col items-center gap-2">
        {showEmojis && (
          <div className="flex gap-2 rounded-full bg-white p-2 shadow-2xl border-[3px] border-[#06122E]" style={{ animation: 'emojiPop .3s ease both' }}>
            {['😂', '😭', '🔥', '😎'].map((e) => (
              <button key={e} onClick={() => sendEmoji(e)} className="text-4xl hover:scale-125 active:scale-95 transition" aria-label={`إرسال ${e}`}>{e}</button>
            ))}
          </div>
        )}
        <button onClick={() => setShowEmojis((v) => !v)} aria-label="إرسال إيموجي للخصم"
          className="w-16 h-16 rounded-full bg-[#FFC800] border-[3px] border-[#06122E] shadow-[0_6px_0_#06122E] text-3xl active:translate-y-1">
          😂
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
        <div className="text-6xl animate-bounce">⏳</div>
        <p className="text-2xl font-black">ننتظر دخول {opponentLabel}…</p>
        <p className="font-bold text-[#DBEAFE]">الدعوة وصلته، والمزاد والمؤقت ما يبدون إلا إذا دخل. كود الغرفة: {sessionId}</p>
        <button onClick={() => { try { navigator.clipboard.writeText(window.location.href) } catch { /* */ } }}
          className="px-8 py-3 rounded-full font-black text-[#0B1E4B]" style={{ background: '#FFC800' }}>📋 انسخ رابط الدعوة</button>
      </main>
    );
  }
  if (phase === 'waking') {
    return (
      <main dir="rtl" className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center" style={{ background: '#0B1E4B', color: '#FFFFFF', backgroundImage: 'linear-gradient(45deg, rgba(255,255,255,0.05) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.05) 75%)', backgroundSize: '44px 44px' }}>
        <div className="text-6xl animate-bounce">⚽</div>
        <p className="text-xl font-black">{wakeMsg}</p>
        <p className="text-sm font-bold text-[#DBEAFE]">لا تسكّر الصفحة، المزاد بيبدأ لحاله</p>
      </main>
    );
  }
  if (phase === 'error') {
    return (
      <main dir="rtl" className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center" style={{ background: '#0B1E4B', color: '#FFFFFF', backgroundImage: 'linear-gradient(45deg, rgba(255,255,255,0.05) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.05) 75%)', backgroundSize: '44px 44px' }}>
        <p className="text-xl font-black">ما قدرنا نوصل للخادم 😅</p>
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
    const shield = (label: string, mine: boolean) => (
      <div className="flex flex-col items-center gap-1 w-24">
        <div className="w-14 h-16 flex items-center justify-center text-2xl font-black text-white shadow-lg"
          style={{ background: mine ? 'linear-gradient(180deg,#F7C65C,#D99A2B)' : 'linear-gradient(180deg,#3B82F6,#1D4ED8)',
                   clipPath: 'polygon(50% 0,100% 12%,100% 55%,50% 100%,0 55%,0 12%)', color: mine ? '#2B1A0E' : '#fff' }}>
          {mine && myClub?.logo
            ? <img src={myClub.logo} alt={myClub.name} className="w-11 h-11 object-contain" onError={imgFallback(myClub.name)} />
            : mine ? '⭐' : '🛡️'}
        </div>
        <span className="font-black text-sm text-center leading-tight">{label}</span>
      </div>
    );
    const eventCard = (e: any, i: number) => {
      const mine = e.team === me || !e.team;
      const icon = e.type === 'goal' ? '⚽' : e.type === 'chance' ? '❌' : e.type === 'yellow' ? '🟨'
        : e.type === 'save' ? '🧤' : e.type === 'sub' ? '🔁' : e.type === 'var' ? '📺' : e.type === 'woodwork' ? '🥅' : e.type === 'corner' ? '🚩' : e.type === 'foul' ? '🛑' : e.type === 'offside' ? '🚩'
        : e.type === 'penalty' ? (e.scored ? '🎯' : '🚫') : e.type === 'extra_time' ? '⏱️'
        : e.type === 'penalties_start' ? '🎯' : '•';
      const title = e.type === 'goal' ? `هدف! ${e.player}`
        : e.type === 'chance' ? `فرصة ضائعة: ${e.player}`
        : e.type === 'yellow' ? `بطاقة صفراء: ${e.player}`
        : e.type === 'save' ? `تصدٍّ رائع: ${e.player}`
        : e.type === 'sub' ? `تبديل: يدخل ${e.player_in || ''}`
        : e.type === 'var' ? 'VAR: مراجعة الهدف… مؤكد!'
        : e.type === 'woodwork' ? `القائم يحرم ${e.player}!`
        : e.type === 'corner' ? `ركنية خطيرة: ${e.player}`
        : e.type === 'foul' ? `خطأ تكتيكي: ${e.player}`
        : e.type === 'offside' ? `تسلل: ${e.player}`
        : e.type === 'penalty' ? `بلنتي: ${e.player} ${e.scored ? 'سجّلها ✅' : 'ضيّعها ❌'}`
        : e.type === 'extra_time' ? 'تعادل! أشواط إضافية ⏱️'
        : e.type === 'penalties_start' ? 'لسه تعادل! ضربات الترجيح 🎯'
        : `${e.player || ''}`;
      const sub = e.type === 'goal'
        ? `${e.assist ? `صناعة: ${e.assist} · ` : ''}النتيجة ${e.score ? `${e.score[me]}-${e.score[oppId]}` : ''}`
        : e.type === 'sub' ? `يخرج: ${e.player}`
        : e.type === 'penalty' ? `البلنتيات ${e.pens ? `${e.pens[me]}-${e.pens[oppId]}` : ''}`
        : !e.team ? 'الحسم قرب!'
        : mine ? 'لفريقك' : `لـ${opponentLabel}`;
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
              style={{ background: e.type === 'goal' ? '#0E6B57' : '#1E3A5F' }}>{e.type === 'penalty' || e.type === 'penalties_start' ? '🎯' : `${e.minute}'`}</span>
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
        {emojiWidget}
        <style>{`@keyframes simSlide{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}
        @keyframes simPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}`}</style>
        <div className="max-w-3xl mx-auto px-4 pt-5 space-y-4">
          <h1 className="text-center text-3xl font-black drop-shadow">🏟️ مباراة المحاكاة النهائية</h1>

          {/* الشريط العلوي: فريقك يسار، خصمك يمين، النتيجة تتحدث مباشرة */}
          <div dir="ltr" className="rounded-3xl bg-[#0B2A5B]/90 border border-white/20 shadow-2xl px-4 py-4">
            <div className="flex items-center justify-between gap-2">
              {shield(me, true)}
              <div className="text-center">
                <div className="text-6xl font-black tracking-wider" style={{ animation: 'simPulse .5s ease' }} key={`${liveMy}-${liveOpp}`}>
                  {match ? `${liveMy} - ${liveOpp}` : '? - ?'}
                </div>
                <div className="mt-1 inline-block rounded-full bg-red-600 px-4 py-1 font-black text-sm shadow">
                  {simPhase === 'done' ? '🏁 انتهت المباراة' : simPhase === 'halftime' ? '⏸️ استراحة الشوطين'
                    : simMinute >= 120 && match?.penalties ? '🎯 ضربات الترجيح' : simMinute > 90 ? `⏱️ أشواط إضافية ${simMinute}'` : `⏱️ الدقيقة ${simMinute}'`}
                </div>
                {simMinute >= 120 && (() => { const pens = [...shownEvents].reverse().find((e: any) => e.type === 'penalty')?.pens;
                  return pens ? <div className="mt-1 font-black text-yellow-300">البلنتيات {pens[me]} - {pens[oppId]}</div> : null; })()}
              </div>
              {shield(opponentLabel, false)}
            </div>
            {match && commentaryDone && (
              <p className="mt-3 text-center text-xl font-black">
                {winner === me ? '🏆 فزت! مبروك يا بطل' : winner === 'تعادل' ? '🤝 تعادل' : 'خسرت هذه المرة، العب من جديد'}
                {match?.penalties ? ` بضربات الترجيح ${match.penalties[me]}-${match.penalties[oppId]}` : match?.extra_time ? ' بعد الأشواط الإضافية' : ''}
              </p>
            )}
          </div>

          {match && ((match?.squads?.[me] || state?.players?.[me]?.squad || []).length === 0) && (
            <p className="rounded-2xl bg-[#FFC800] text-[#0B1E4B] border-[3px] border-[#06122E] px-4 py-3 text-center font-black shadow" role="alert">
              ⚠️ تنبيه: فريقك فارغ! ما خطفت أي لاعب في المزاد، فالمحاكاة انلعبت بدون تشكيلة. العب مباراة جديدة وزايد على اللاعبين.
            </p>
          )}
          {match && ((match?.squads?.[oppId] || state?.players?.[oppId]?.squad || []).length === 0) && (
            <p className="rounded-2xl bg-white text-[#0B1E4B] border-[3px] border-[#06122E] px-4 py-3 text-center font-black shadow" role="alert">
              ⚠️ تنبيه: فريق {opponentLabel} فارغ، فالمحاكاة انلعبت بدون تشكيلة له.
            </p>
          )}

          {/* أزرار التحكم بالسرعة */}
          {match && !commentaryDone && (
            <div className="flex justify-center gap-2">
              <button onClick={() => setSimPaused((v) => !v)}
                className="px-5 py-2.5 rounded-full font-black bg-white text-[#0B2A5B] shadow-lg active:translate-y-0.5">
                {simPaused ? '▶️ أكمل' : '⏸️ إيقاف مؤقت'}
              </button>
              <button onClick={() => setSimSpeed((v) => (v === 1 ? 4 : 1))}
                className="px-5 py-2.5 rounded-full font-black shadow-lg active:translate-y-0.5"
                style={{ background: simSpeed === 4 ? '#F7C65C' : '#fff', color: '#2B1A0E' }}>
                ⏩ {simSpeed === 4 ? '4x يعمل' : 'تسريع 4x'}
              </button>
              <button onClick={skipSim}
                className="px-5 py-2.5 rounded-full font-black bg-white/20 border border-white/40 shadow-lg active:translate-y-0.5">
                ⏭️ تخطي للنهاية
              </button>
            </div>
          )}

          {/* استوديو استراحة الشوطين */}
          {simPhase === 'halftime' && (
            <div className="rounded-3xl shadow-2xl p-5 text-center border border-white/25"
              style={{ background: 'linear-gradient(135deg,#12275A,#3B1D6E)', animation: 'simSlide .5s ease both' }}>
              <p className="text-4xl">🎙️📺</p>
              <h2 className="text-2xl font-black mt-1">استوديو الاستراحة</h2>
              <p className="font-bold opacity-90 mt-2">
                نهاية الشوط الأول: {me} {halfMy} - {halfOpp} {opponentLabel}.
                {halfMy > halfOpp ? ' فريقك متقدم، حافظ على التركيز في الشوط الثاني!'
                  : halfMy < halfOpp ? ' الخصم متقدم، الشوط الثاني فرصة العودة!'
                  : ' تعادل حتى الآن، الشوط الثاني يحسمها!'}
              </p>
              <button onClick={() => { setSimPhase('live'); playWhistle(false); }}
                className="mt-4 px-8 py-3 rounded-full font-black text-lg shadow-lg active:translate-y-0.5"
                style={{ background: 'linear-gradient(180deg,#F7C65C,#D99A2B)', color: '#2B1A0E' }}>
                ▶️ ابدأ الشوط الثاني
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
                {simMinute}'
              </span>
            </div>
            {!match && <p className="relative text-center font-black py-6">جاري لعب المباراة…</p>}
            {match && shownEvents.length === 0 && simPhase !== 'done' && (
              <p className="relative text-center font-black py-6 drop-shadow">⚽ المباراة جارية… أول حدث قادم</p>
            )}
            <div className="relative">{shownEvents.map(eventCard)}</div>
            {commentaryDone && (
              <p className="relative text-center font-black text-lg mt-3 drop-shadow">
                🏁 صافرة النهاية: {me} {match?.[me] ?? liveMy} - {match?.[oppId] ?? liveOpp} {opponentLabel}
                {match?.penalties ? ` · البلنتيات ${match.penalties[me]}-${match.penalties[oppId]}` : ''}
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
                      <p className="text-center text-white font-black">{pid === me ? me : opponentLabel}</p>
                      {(match?.squads?.[pid] || state?.players?.[pid]?.squad || []).map((c: any, i: number) => (
                        <div key={i} className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2 shadow text-[#0B1E4B]">
                          <img key={`${c.id || ''}-${c.name}`} src={c.image || avatarFallback(c.name)} alt={c.name} className="w-11 h-11 rounded-full object-cover object-top border-2 border-[#D99A2B]" onError={imgFallback(c.name)} />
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
                  <h2 className="font-black text-lg text-center">📊 إحصاءات المباراة {match.man_of_match ? `· ⭐ نجم المباراة: ${match.man_of_match}` : ''}</h2>
                  {[['الاستحواذ ٪','possession'],['التسديدات','shots'],['على المرمى','on_target'],['الأهداف المتوقعة xG','xg'],['الركنيات','corners'],['الأخطاء','fouls'],['بطاقات صفراء','yellows'],['تصديات الحارس','saves']].map(([label,key]: any) => (
                    <div key={key} className="grid grid-cols-3 text-center font-black text-sm"><span>{match.stats[me]?.[key]}</span><span className="text-[#475569]">{label}</span><span>{match.stats[oppId]?.[key]}</span></div>
                  ))}
                </section>
              )}
              {Array.isArray(match?.explanation) && (
                <section className="rounded-3xl bg-[#FFF8E8] text-[#0B1E4B] p-5 shadow border-[3px] border-[#06122E] space-y-2">
                  <h2 className="font-black text-lg">🧮 ليش صارت النتيجة كذا؟</h2>
                  {match.explanation.map((line: string, i: number) => <p key={i} className="font-bold text-sm">{line}</p>)}
                </section>
              )}
              <details className="rounded-3xl bg-white text-[#0B1E4B] p-5 shadow border-[3px] border-[#06122E]">
                <summary className="font-black text-lg cursor-pointer">🎙️ التعليق النصي الكامل</summary>
                <div className="mt-2 space-y-1.5">
                  {commentary.map((line, i) => <p key={i} className="font-bold text-sm">• {line.replace(/Bot_AI/g, 'البوت')}</p>)}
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
            <p className="text-[11px] font-black text-[#334155]">فلوسك 💰</p>
            <p className="text-2xl font-black" style={{ color: '#0E6B57' }}>{money(myBudget)}</p>
          </div>
          <div className="rounded-2xl bg-white p-3 shadow text-[#0B1E4B] border-[3px] border-[#06122E]">
            <p className="text-[11px] font-black text-[#334155]">الجولة</p>
            <p className="text-2xl font-black">{round} / {totalRounds}</p>
          </div>
          <div className="rounded-2xl bg-white p-3 shadow text-[#0B1E4B] border-[3px] border-[#06122E]">
            <p className="text-[11px] font-black text-[#334155]">الوقت</p>
            <p className="text-2xl font-black" style={{ color: !timerPaused && seconds <= 5 ? '#C63B2A' : '#2B1A0E' }}>{timerPaused ? '⏸️' : `${seconds}ث`}</p>
          </div>
        </div>

        <div className={`rounded-full py-2.5 text-center font-black text-white shadow ${iAmHighest ? '' : ''}`}
          style={{ background: iAmHighest ? '#047857' : highestBidder ? '#B91C1C' : '#FFC800', color: iAmHighest || highestBidder ? '#FFFFFF' : '#0B1E4B' }}>
          {botThinking ? (vsBot ? '🤖 البوت يفكر… مؤقتك واقف وما ينقص' : '⏳ جاري التنفيذ… المؤقت واقف')
            : iAmHighest ? '✅ أنت الأعلى الآن، انتظر الخصم'
            : highestBidder ? `⚠️ ${opponentLabel} أعلى منك، زايد أو انسحب`
            : myTurn ? '👉 دورك: زايد على اللاعب أو انسحب' : `⏳ دور ${opponentLabel} يزايد أو ينسحب`}
        </div>

        {/* بطاقة اللاعب */}
        <div className="relative rounded-[28px] p-1.5 shadow-2xl" style={{ background: 'linear-gradient(160deg,#F7C65C,#D99A2B)' }}>
          <div className="rounded-[24px] bg-[#FFF8E8] text-[#2B1A0E] p-6 flex flex-col items-center gap-3 text-center">
            {card?.image
              ? <img key={`${card.id || ''}-${card.name || ''}`} src={card.image} alt={card?.name || ''} className="w-44 h-44 rounded-[28px] object-cover object-top border-4 shadow-xl" style={{ borderColor: '#D99A2B' }}
                  onError={imgFallback(card?.name || '')} />
              : <div className="w-36 h-36 rounded-full flex items-center justify-center text-5xl bg-[#F2E3BE]">⚽</div>}
            <h1 className="text-3xl font-black leading-tight">{card?.name || 'ننتظر اللاعب الجاي…'}</h1>
            <p className="font-black" style={{ color: '#065F46' }}>
              {POS_AR[card?.position] || card?.position || ''}{card?.club ? ` · ${card.club}` : ''}
            </p>
            {card?.category && <span className="rounded-full px-4 py-1 font-black bg-[#0B2A5B] text-white">{card.category} · القوة مخفية</span>}
            <div className="rounded-full px-6 py-2 font-black text-xl text-white shadow" style={{ background: '#2B1A0E' }}>
              السعر وصل: {money(price)}{card?.base_price ? ` · الأساس ${money(card.base_price)}` : ''}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-3 shadow text-sm text-[#0B1E4B] border-[3px] border-[#06122E] space-y-1">
          <p className="font-black">💰 ميزانيتك {money(myBudget)} · صرفت {money(startBudget - myBudget)} · احتياط الجولات الباقية {money(reserve)} ({remainingRounds}×{reservePerRound}M) · أقصى عرض آمن {money(Math.max(0, maxSafeBid))}</p>
          <p className="font-bold">خصمك {opponentLabel}: ميزانيته {money(oppBudget)} · صرف {money(startBudget - oppBudget)}</p>
          {canBid && price + 1 > maxSafeBid && <p className="font-black text-red-700">⚠️ وصلت حد الاحتياط: أي مزايدة زيادة ممنوعة، انسحب وبيجيك بديل أضعف من نفس المركز برسوم.</p>}
          {canBid && price + 1 <= maxSafeBid && price + 10 > maxSafeBid && <p className="font-black text-amber-700">⚠️ انتبه: +10M تتجاوز احتياطك، الأزرار المتجاوزة مقفلة.</p>}
        </div>

        {/* أزرار بسيطة */}
        <div className="grid grid-cols-3 gap-2">
          {[1, 5, 10].map((inc, idx) => (
            <button key={inc} onClick={() => bid(inc)} disabled={!canBid || price + inc > maxSafeBid}
              className="py-4 rounded-full font-black text-xl shadow-lg active:translate-y-1 disabled:opacity-40 border-[3px] border-[#06122E]"
              style={{ background: ['#22C55E', '#FFC800', '#FF4D8D'][idx], color: idx === 1 ? '#0B1E4B' : '#fff', boxShadow: '0 6px 0 #06122E', transform: `rotate(${idx === 1 ? 0 : idx === 0 ? -1 : 1}deg)` }}>
              {busy ? '⏳' : `+${inc}M`}
            </button>
          ))}
        </div>
        <button onClick={doWithdraw} disabled={!canBid}
          className="w-full py-4 rounded-2xl font-black text-lg bg-white shadow active:translate-y-0.5 disabled:opacity-40"
          style={{ color: '#BE185D', border: '3px solid #06122E', boxShadow: '0 5px 0 #06122E' }}>
          {busy ? '⏳ جاري التنفيذ…' : 'انسحب 🙅 (بديل أضعف من نفس المركز + رسوم)'}
        </button>
        {busy && (
          <p className="text-center font-black rounded-2xl bg-[#FFC800] text-[#0B1E4B] border-[3px] border-[#06122E] py-2.5 px-3 shadow" role="status">
            {busyLabel || '⏳ جاري التنفيذ…'}
          </p>
        )}
        {error && <p className="text-center font-bold rounded-2xl bg-red-100 text-red-700 py-2.5 px-3">{error}</p>}

        {state?.last_result && (
          <div className="rounded-2xl py-3 px-4 text-center font-black text-white shadow" style={{ background: '#0E6B57' }}>
            🏆 الجولة {state.last_result.round}: فاز {state.last_result.winner === me ? 'أنت' : opponentLabel} بـ{state.last_result.card_name} مقابل {money(state.last_result.price)}
            {state.last_result.replacement && (
              <span className="block mt-1 text-sm">🎲 والبديل الأضعف لـ{state.last_result.replacement.player === me ? 'ك' : opponentLabel}: {state.last_result.replacement.card_name} ({POS_AR[state.last_result.replacement.position] || state.last_result.replacement.position}){state.last_result.replacement.category ? ` · فئة ${state.last_result.replacement.category}` : ''} مقابل رسوم {money(state.last_result.replacement.cost)}</span>
            )}
          </div>
        )}
        {Array.isArray(state?.bid_log) && state.bid_log.length > 0 && (
          <div className="rounded-2xl bg-white p-3 shadow text-sm text-[#0B1E4B] border-[3px] border-[#06122E]">
            <p className="font-black mb-1.5">📜 سجل المزايدات الكامل ({state.bid_log.length})</p>
            <div className="max-h-48 overflow-y-auto space-y-1">
            {[...state.bid_log].reverse().map((e: any, i: number) => (
              <p key={i} className="font-bold">
                جولة {e.round}: {e.player === me ? 'أنت' : opponentLabel}
                {e.action === 'bid' ? ` زايد ${money(e.amount)} على ${e.card_name || ''}`
                  : e.action === 'won' ? ` فاز بـ${e.card_name || ''} مقابل ${money(e.amount)}`
                  : e.action === 'replacement' ? ` جاه بديل أضعف: ${e.card_name || ''} برسوم ${money(e.amount)} 🎲`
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
            <p className="font-black mb-1.5">تشكيلتك ({mySquad.length})</p>
            {mySquad.length ? mySquad.map((c: any, i: number) => (
              <p key={i} className="font-bold truncate">• {c.name}{c.replacement ? ' 🎲' : ''} <span className="text-[#475569] font-bold">({POS_AR[c.position] || c.position})</span></p>
            )) : <p className="text-[#475569] font-bold">لسه ما خطفت أحد</p>}
          </div>
          <div className="rounded-2xl bg-white p-3 shadow text-[#0B1E4B] border-[3px] border-[#06122E]">
            <p className="font-black mb-1.5">{opponentLabel} ({oppSquad.length})</p>
            {oppSquad.length ? oppSquad.map((c: any, i: number) => (
              <p key={i} className="font-bold truncate">• {c.name}{c.replacement ? ' 🎲' : ''} <span className="text-[#475569] font-bold">({POS_AR[c.position] || c.position})</span></p>
            )) : <p className="text-[#475569] font-bold">لسه ما خطف أحد</p>}
          </div>
        </div>
        <p className="text-center text-xs font-bold text-[#DBEAFE] flex items-center justify-center gap-2">
          {myClub?.logo && <img src={myClub.logo} alt={myClub.name} className="w-6 h-6 object-contain inline" onError={imgFallback(myClub.name)} />}
          {me}{myClub?.name ? ` (${myClub.name})` : ''} ضد {opponentLabel} · كود الغرفة: {sessionId}
        </p>
      </div>
    </main>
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
  scorers(p1, Number(match?.[p1]) || 0).forEach((n) => lines.push(`⚽ هدف لفريقك! سجّله ${n}`));
  scorers(p2, Number(match?.[p2]) || 0).forEach((n) => lines.push(`⚽ هدف للخصم، سجّله ${n}`));
  lines.push(`انتهت المباراة: ${p1} ${match?.[p1] ?? 0} - ${match?.[p2] ?? 0} ${oppLabel}`);
  return lines;
}


export default function GamePage() {
  return (<Suspense fallback={null}><GamePageInner /></Suspense>);
}
