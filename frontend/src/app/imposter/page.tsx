'use client'
import { currentIdentity, accountFriends } from '@/lib/identity'

import GameArt from '@/components/GameArt'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import SocialPresence from '@/components/SocialPresence'
import FriendInviteButtons from '@/components/FriendInviteButtons'
import { awardSessionOnce } from '@/lib/feedback'

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://sot-4.onrender.com').replace(/\/+$/, '')
const btn = 'px-5 py-3 rounded-full font-black border-[3px] border-[#06122E] shadow-[0_4px_0_#06122E] active:translate-y-0.5 disabled:opacity-40 cursor-pointer'
const card = 'rounded-3xl border-[3px] border-[#06122E] shadow-[0_6px_0_#06122E] p-4'

export default function Imposter() {
  const [discuss,setDiscuss]=useState(0)
  const [name, setName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [state, setState] = useState<any>(null)
  const [error, setError] = useState('')
  const [clue, setClue] = useState('')
  const [guess, setGuess] = useState('')
  const [showSecret, setShowSecret] = useState(false)
  // شاشة وحدة
  const [local, setLocal] = useState<any>(null)
  const [localNames, setLocalNames] = useState('لاعب ١، لاعب ٢، لاعب ٣، لاعب ٤')
  const me = name.trim()
  useEffect(()=>{ if(state?.phase==='result'&&state?.code) awardSessionOnce('imposter:'+state.code+':'+(state.round||''),10) },[state?.phase,state?.code,state?.round])

  useEffect(() => {
    try {
      const saved = currentIdentity().name
      if (saved) setName(saved)
      const c = new URLSearchParams(window.location.search).get('code')
      if (c) setJoinCode(c.toUpperCase())
    } catch { /* */ }
  }, [])

  useEffect(() => {
    if (!state?.code || !me) return
    const t = setInterval(() => {
      fetch(`${API_BASE}/imposter/${state.code}?name=${encodeURIComponent(me)}`)
        .then((r) => r.json()).then((j) => { if (j?.data) setState(j.data) }).catch(() => {})
    }, 2500)
    return () => clearInterval(t)
  }, [state?.code, me])

  const call = async (path: string, body: any) => {
    setError('')
    try {
      const r = await fetch(`${API_BASE}${path}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      })
      const j = await r.json().catch(() => null)
      if (!r.ok) throw new Error(j?.detail || j?.error?.message || 'صار خطأ، جرّب مرة ثانية')
      setState(j.data); setShowSecret(false)
      return j.data
    } catch (e: any) { setError(e?.message || 'الخادم يصحى، جرّب بعد شوي'); return null }
  }
  const needName = () => { if (!me) { setError('اكتب اسمك أول يا بطل'); return true } return false }

  const startLocal = async () => {
    const names = localNames.split(/[،,]/).map((x) => x.trim()).filter(Boolean)
    if (names.length < 3) { setError('شاشة وحدة تحتاج ٣ لاعبين على الأقل'); return }
    setError('')
    try {
      const r = await fetch(`${API_BASE}/imposter/local-setup`)
      const j = await r.json()
      const d = j.data
      setLocal({
        names, imposter: Math.floor(Math.random() * names.length),
        word: d.word, alts: d.alts || [], near: d.near, cat: d.cat,
        step: 'reveal', idx: 0, shown: false, clues: {}, votes: {}, result: '', scores: {},
      })
      setState(null)
    } catch { setError('الخادم يصحى، جرّب بعد شوي') }
  }
  const localNext = () => {
    if (!local) return
    if (local.step === 'reveal') {
      if (local.idx + 1 < local.names.length) setLocal({ ...local, idx: local.idx + 1, shown: false })
      else setLocal({ ...local, step: 'clue', idx: 0, shown: false })
    } else if (local.step === 'clue') {
      if (local.idx + 1 < local.names.length) setLocal({ ...local, idx: local.idx + 1 })
      else setLocal({ ...local, step: 'vote', idx: 0 })
    }
  }
  const localVote = (target: string) => {
    const votes = { ...local.votes, [local.names[local.idx]]: target }
    if (local.idx + 1 < local.names.length) { setLocal({ ...local, votes, idx: local.idx + 1 }); return }
    const counts: Record<string, number> = {}
    Object.values(votes).forEach((v: any) => { counts[v] = (counts[v] || 0) + 1 })
    const top = Math.max(...Object.values(counts))
    const accused = Object.keys(counts).filter((k) => counts[k] === top)
    const imp = local.names[local.imposter]
    if (accused.length === 1 && accused[0] === imp) setLocal({ ...local, votes, step: 'guess' })
    else setLocal({ ...local, votes, step: 'result', result: `المحتال ${imp} ما انكشف وكسب! الكلمة كانت «${local.word}» 🕵️` })
  }
  const norm = (s: string) => s.trim().replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  const localGuess = () => {
    const ok = [local.word, ...local.alts].some((w: string) => norm(w) === norm(guess))
    setLocal({ ...local, step: 'result', result: ok
      ? `انكشف المحتال ${local.names[local.imposter]} بس خمّن «${local.word}» وسرق الفوز 🕵️💨`
      : `انكشف المحتال ${local.names[local.imposter]} وخمّن غلط! الكلمة «${local.word}» 🎉` })
    setGuess('')
  }

  return (
    <main className="min-h-screen bg-dark-bg text-white px-4 py-6" dir="rtl">
      <SocialPresence game="مين المحتال؟" />
      <div className="max-w-3xl mx-auto space-y-4">
        <header className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl sm:text-4xl font-black"><span className="inline-flex items-center gap-3"><GameArt kind="imposter" size={54} />مين المحتال؟</span></h1>
            <p className="text-sm text-white/80 font-bold">الكل يعرف الكلمة إلا واحد، توصله كلمة قريبة. لمّحوا، صوّتوا، واكشفوه!</p>
          </div>
          <Link href="/" className={`${btn} bg-white text-[#0B1E4B] shrink-0`}>🏠 الرئيسية</Link>
        </header>
        <section className={`${card} bg-[#24104d] text-center space-y-2`}><p className="font-black">🗣️ مؤقت نقاش وكشف: {discuss>0?`${discuss} ثانية`:'جاهز'}</p><div className="flex justify-center gap-2"><button type="button" className={`${btn} bg-[#ffc93c] text-[#160f2e]`} onClick={()=>{setDiscuss(60);const t=setInterval(()=>setDiscuss(v=>{if(v<=1){clearInterval(t);return 0}return v-1}),1000)}}>ابدأ نقاش ٦٠ ثانية</button><button type="button" className={`${btn} bg-white text-[#160f2e]`} onClick={()=>setDiscuss(0)}>إيقاف</button></div><p className="text-sm font-bold text-white/80">الأدوار سرية، التلميحات علنية، والتصويت سري ثم الكشف.</p></section>
        {error && <p className="rounded-2xl bg-[#FF4D8D] border-[3px] border-[#06122E] px-4 py-2 font-black text-center">{error}</p>}

        {!state && !local && (
          <>
            <section className={`${card} bg-[#12275A] space-y-3 text-center`}>
              <p className="font-black text-lg">أونلاين أو ضد البوتات 🎮</p>
              <input type="text" placeholder="اسمك 👤" value={name} maxLength={30}
                onChange={(e) => setName(e.target.value)} className="w-full text-lg font-black text-center" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button type="button" onClick={() => !needName() && call('/imposter/create', { name: me, with_bots: true })}
                  className={`${btn} bg-[#22C55E] text-white text-lg`}>🤖 العب ضد البوتات الحين</button>
                <button type="button" onClick={() => !needName() && call('/imposter/create', { name: me, with_bots: false })}
                  className={`${btn} bg-[#FFC800] text-[#0B1E4B] text-lg`}>👥 أنشئ غرفة لخوياك</button>
              </div>
              <div className="flex gap-2">
                <input type="text" placeholder="كود الغرفة (٥ رموز)" value={joinCode} maxLength={5}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())} className="flex-1 min-w-0 text-lg font-black text-center" />
                <button type="button" onClick={() => !needName() && call('/imposter/join', { code: joinCode, name: me })}
                  className={`${btn} bg-[#38BDF8] text-[#0B1E4B]`}>ادخل</button>
              </div>
            </section>
            <section className={`${card} bg-[#FFF8E8] text-[#0B1E4B] space-y-3 text-center`}>
              <p className="font-black text-lg">شاشة وحدة: مرّروا الجوال بينكم</p><p className="font-bold text-sm">العدد: ٣ إلى ٨ لاعبين، والافتراضي ضد البوتات ٤ (أنت + ٣ بوتات)</p>
              <input type="text" value={localNames} maxLength={120}
                onChange={(e) => setLocalNames(e.target.value)} className="w-full text-lg font-black text-center" />
              <button type="button" onClick={startLocal} className={`${btn} bg-[#FF4D8D] text-white text-lg w-full`}>ابدأ شاشة وحدة</button>
            </section>
          </>
        )}

        {local && (
          <section className={`${card} bg-[#12275A] space-y-4 text-center`}>
            {local.step === 'reveal' && (<>
              <p className="font-black text-xl">مرّر الجوال لـ {local.names[local.idx]} 📱</p>
              {!local.shown
                ? <button type="button" onClick={() => setLocal({ ...local, shown: true })} className={`${btn} bg-[#FFC800] text-[#0B1E4B] text-lg`}>👁️ شوف كلمتك بسرية</button>
                : (<>
                  {local.idx === local.imposter
                    ? <p className="font-black text-2xl">🕵️ أنت المحتال! كلمتك القريبة: «{local.near}»<br /><span className="text-base">التصنيف: {local.cat} — مثّل إنك تعرف الكلمة الأصلية</span></p>
                    : <p className="font-black text-2xl">الكلمة السرية: «{local.word}»<br /><span className="text-base">التصنيف: {local.cat}</span></p>}
                  <button type="button" onClick={localNext} className={`${btn} bg-[#22C55E] text-white`}>تمام، خبّها ومرّر ➡️</button>
                </>)}
            </>)}
            {local.step === 'clue' && (<>
              <p className="font-black text-xl">تلميح {local.names[local.idx]} ✍️ (تلميح واحد، لا تقول الكلمة)</p>
              <div className="flex gap-2">
                <input data-game-kb="text" readOnly inputMode="none" type="text" value={clue} maxLength={80} onChange={(e) => setClue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && clue.trim()) { setLocal({ ...local, clues: { ...local.clues, [local.names[local.idx]]: clue.trim() } }); setClue(''); setTimeout(localNext, 0) } }}
                  className="flex-1 min-w-0 text-lg font-black text-center" placeholder="تلميحك حول الكلمة" />
                <button type="button" onClick={() => { if (clue.trim()) { setLocal({ ...local, clues: { ...local.clues, [local.names[local.idx]]: clue.trim() } }); setClue(''); setTimeout(localNext, 0) } }}
                  className={`${btn} bg-[#22C55E] text-white`}>ثبّت</button>
              </div>
              {Object.entries(local.clues).map(([n, c]: any) => <p key={n} className="font-bold">{n}: {c}</p>)}
            </>)}
            {local.step === 'vote' && (<>
              <p className="font-black text-xl">تصويت سري: {local.names[local.idx]}، مين المحتال؟ 🗳️</p>
              {Object.entries(local.clues).map(([n, c]: any) => <p key={n} className="font-bold">{n}: {c}</p>)}
              <div className="flex flex-wrap justify-center gap-2">
                {local.names.filter((n: string) => n !== local.names[local.idx]).map((n: string) => (
                  <button key={n} type="button" onClick={() => localVote(n)} className={`${btn} bg-[#FF4D8D] text-white`}>{n}</button>
                ))}
              </div>
            </>)}
            {local.step === 'guess' && (<>
              <p className="font-black text-xl">انكشفت يا {local.names[local.imposter]}! خمّن الكلمة الأصلية واسرق الفوز 🕵️</p>
              <div className="flex gap-2">
                <input data-game-kb="word" readOnly inputMode="none" type="text" value={guess} maxLength={80} onChange={(e) => setGuess(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && guess.trim()) localGuess() }}
                  className="flex-1 min-w-0 text-lg font-black text-center" placeholder="الكلمة الأصلية؟" />
                <button type="button" onClick={localGuess} className={`${btn} bg-[#FFC800] text-[#0B1E4B]`}>خمّن</button>
              </div>
            </>)}
            {local.step === 'result' && (<>
              <p className="font-black text-2xl">{local.result}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={startLocal} className={`${btn} bg-[#22C55E] text-white`}>🔥 جولة انتقام</button>
                <button type="button" onClick={() => setLocal(null)} className={`${btn} bg-white text-[#0B1E4B]`}>غيّر الطريقة</button>
              </div>
            </>)}
          </section>
        )}

        {state && (
          <section className={`${card} bg-[#12275A] space-y-4 text-center`}>
            <p className="font-black">غرفة {state.code} · جولة {state.round} · {state.players.join('، ')}</p>
            <FriendInviteButtons game="مين المحتال؟" url={`/imposter?code=${state.code}`} roomCode={state.code} />
            <p className="font-bold text-white/85">{Object.entries(state.scores).map(([n, s]: any) => `${n}: ${s}`).join(' · ')}</p>
            {state.waiting && (<>
              <p className="font-black text-xl">شارك الكود {state.code} مع خوياك، تحتاجون ٣ على الأقل 👥</p>
              {state.host === me && (
                <button type="button" onClick={() => call(`/imposter/${state.code}/start`, { name: me })}
                  className={`${btn} bg-[#22C55E] text-white text-lg`}>▶️ ابدأ الجولة</button>
              )}
            </>)}
            {!state.waiting && state.phase !== 'result' && (
              <div className="rounded-2xl bg-[#FFF8E8] text-[#0B1E4B] border-[3px] border-[#06122E] p-4">
                {!showSecret
                  ? <button type="button" onClick={() => setShowSecret(true)} className={`${btn} bg-[#FFC800] text-[#0B1E4B]`}>👁️ شوف كلمتك بسرية</button>
                  : state.my_role === 'imposter'
                    ? <p className="font-black text-2xl">🕵️ أنت المحتال! كلمتك القريبة: «{state.my_word}»<br /><span className="text-base">التصنيف: {state.cat}</span></p>
                    : <p className="font-black text-2xl">الكلمة السرية: «{state.my_word}»<br /><span className="text-base">التصنيف: {state.cat}</span></p>}
                {showSecret && <button type="button" onClick={() => setShowSecret(false)} className={`${btn} bg-white text-[#0B1E4B] mt-2`}>خبّها</button>}
              </div>
            )}
            {state.phase === 'clue' && (<>
              <p className="font-black text-xl">كل لاعب تلميح واحد ✍️ لمّحوا: {state.clued.join('، ') || 'لا أحد بعد'}</p>
              {Object.entries(state.clues).map(([n, c]: any) => <p key={n} className="font-bold">{n}: {c}</p>)}
              {!state.clued.includes(me) && (
                <div className="flex gap-2">
                  <input data-game-kb="text" readOnly inputMode="none" type="text" value={clue} maxLength={80} onChange={(e) => setClue(e.target.value)}
                    onKeyDown={async (e) => { if (e.key === 'Enter' && clue.trim() && await call(`/imposter/${state.code}/clue`, { name: me, text: clue })) setClue('') }}
                    className="flex-1 min-w-0 text-lg font-black text-center" placeholder="تلميحك حول الكلمة" />
                  <button type="button" onClick={async () => { if (await call(`/imposter/${state.code}/clue`, { name: me, text: clue })) setClue('') }}
                    className={`${btn} bg-[#22C55E] text-white`}>ثبّت تلميحي</button>
                </div>
              )}
            </>)}
            {state.phase === 'vote' && (<>
              <p className="font-black text-xl">تصويت سري 🗳️ صوّتوا: {state.voted.join('، ') || 'لا أحد بعد'}</p>
              {Object.entries(state.clues).map(([n, c]: any) => <p key={n} className="font-bold">{n}: {c}</p>)}
              {!state.voted.includes(me) && (
                <div className="flex flex-wrap justify-center gap-2">
                  {state.players.filter((n: string) => n !== me).map((n: string) => (
                    <button key={n} type="button" onClick={() => call(`/imposter/${state.code}/vote`, { name: me, text: n })}
                      className={`${btn} bg-[#FF4D8D] text-white`}>{n}</button>
                  ))}
                </div>
              )}
            </>)}
            {state.phase === 'imposter_guess' && (<>
              <p className="font-black text-xl">انكشف المحتال {state.imposter}! يخمّن الكلمة ويسرق الفوز 🕵️</p>
              {state.my_role === 'imposter' && (
                <div className="flex gap-2">
                  <input data-game-kb="word" readOnly inputMode="none" type="text" value={guess} maxLength={80} onChange={(e) => setGuess(e.target.value)}
                    onKeyDown={async (e) => { if (e.key === 'Enter' && guess.trim() && await call(`/imposter/${state.code}/guess`, { name: me, text: guess })) setGuess('') }}
                    className="flex-1 min-w-0 text-lg font-black text-center" placeholder="الكلمة الأصلية؟" />
                  <button type="button" onClick={async () => { if (await call(`/imposter/${state.code}/guess`, { name: me, text: guess })) setGuess('') }}
                    className={`${btn} bg-[#FFC800] text-[#0B1E4B]`}>خمّن واسرق</button>
                </div>
              )}
            </>)}
            {state.phase === 'result' && (<>
              <p className="font-black text-2xl">{state.result_text}</p>
              <p className="font-bold">المحتال كان {state.imposter} · الكلمة «{state.secret_word}»</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => call(`/imposter/${state.code}/revenge`, { name: me })}
                  className={`${btn} bg-[#FF4D8D] text-white text-lg`}>🔥 جولة انتقام</button>
                <button type="button" onClick={() => setState(null)} className={`${btn} bg-white text-[#0B1E4B]`}>اطلع</button>
              </div>
            </>)}
          </section>
        )}
      </div>
    </main>
  )
}
