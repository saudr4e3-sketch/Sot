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
export function addSessionPoints(n:number){
  try{const v=Number(localStorage.getItem('hanka-session-points')||0)+n;localStorage.setItem('hanka-session-points',String(v));window.dispatchEvent(new Event('hanka-points'))}catch{}
}
export function awardSessionOnce(key: string, n: number) {
  try {
    const seen = JSON.parse(localStorage.getItem('hanka-awarded') || '[]') as string[]
    if (seen.includes(key)) return false
    localStorage.setItem('hanka-awarded', JSON.stringify([...seen.slice(-199), key]))
    addSessionPoints(n); return true
  } catch { return false }
}
