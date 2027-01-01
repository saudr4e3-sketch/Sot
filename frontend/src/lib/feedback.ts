export function feedback(kind: 'buzz'|'correct'|'wrong'|'win'|'click'|'pick'|'count'|'path') {
  try {
    const muted = localStorage.getItem('hanka-muted') === '1'
    const vib = localStorage.getItem('hanka-vibrate') !== '0'
    if (vib && navigator.vibrate) navigator.vibrate(kind === 'win' ? [80,40,120] : kind === 'buzz' ? 90 : 35)
    if (muted) return
    const Ctx = window.AudioContext || (window as any).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const notes: Record<string, number[]> = { buzz:[880,880], correct:[659,784,988], wrong:[220,174], win:[523,659,784,1047], click:[520], pick:[740,988], count:[1047], path:[523,659,784,1047,1319] }
    notes[kind].forEach((f,i)=>{
      const o=ctx.createOscillator(), g=ctx.createGain()
      o.type=kind==='buzz'?'square':'sine'; o.frequency.value=f
      g.gain.setValueAtTime(.12,ctx.currentTime+i*.11)
      g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+i*.11+.16)
      o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime+i*.11); o.stop(ctx.currentTime+i*.11+.18)
    })
  } catch {}
}
// نقاط الضيف للجلسة الحالية فقط (sessionStorage): لا يرى نقاط جلسة سابقة.
// نقاط الحساب محفوظة باسمه حتى لا تختلط بحساب آخر على نفس الجهاز.
function pointsStore(): { store: Storage; pointsKey: string; awardedKey: string } {
  try {
    const acct = localStorage.getItem('mzad-token')
      ? (JSON.parse(localStorage.getItem('mzad-user') || 'null')?.name || '') : ''
    if (acct) return { store: localStorage, pointsKey: `hanka-session-points:${acct}`, awardedKey: `hanka-awarded:${acct}` }
  } catch {}
  return { store: sessionStorage, pointsKey: 'hanka-session-points:guest', awardedKey: 'hanka-awarded:guest' }
}
export function sessionPoints(): number {
  try { const { store, pointsKey } = pointsStore(); return Number(store.getItem(pointsKey) || 0) } catch { return 0 }
}
export function addSessionPoints(n:number){
  try{const {store,pointsKey}=pointsStore();const v=Number(store.getItem(pointsKey)||0)+n;store.setItem(pointsKey,String(v));window.dispatchEvent(new Event('hanka-points'))}catch{}
}
export function awardSessionOnce(key: string, n: number) {
  try {
    const { store, awardedKey } = pointsStore()
    const seen = JSON.parse(store.getItem(awardedKey) || '[]') as string[]
    if (seen.includes(key)) return false
    store.setItem(awardedKey, JSON.stringify([...seen.slice(-199), key]))
    addSessionPoints(n); return true
  } catch { return false }
}
