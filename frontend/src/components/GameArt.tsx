'use client'
// رسوم أصلية مرسومة بالكود بدل إيموجي الكيبورد — صور عامة بأسلوبنا
export default function GameArt({ kind, size = 56 }: { kind: string; size?: number }) {
  const s = { width: size, height: size }
  const ink = '#17233B'
  if (kind === 'huroof') return (<svg style={s} viewBox="0 0 100 100" role="img" aria-label="خلية حروف"><polygon points="50,4 90,27 90,73 50,96 10,73 10,27" fill="#FFC93C" stroke={ink} strokeWidth="5"/><text x="50" y="66" textAnchor="middle" fontSize="42" fontWeight="900" fill="#24104D">ح</text></svg>)
  if (kind === 'shankara') return (<svg style={s} viewBox="0 0 100 100" role="img" aria-label="قناع شنكرة"><path d="M12 28 Q50 8 88 28 Q84 72 50 88 Q16 72 12 28Z" fill="#FF6B4A" stroke={ink} strokeWidth="5"/><circle cx="34" cy="42" r="7" fill="#fff"/><circle cx="66" cy="42" r="7" fill="#fff"/><path d="M32 66 Q50 80 68 66" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round"/></svg>)
  if (kind === 'feud') return (<svg style={s} viewBox="0 0 100 100" role="img" aria-label="كأس فيود"><path d="M28 14 H72 V42 Q72 62 50 62 Q28 62 28 42Z" fill="#FFC93C" stroke={ink} strokeWidth="5"/><path d="M28 24 H12 Q14 46 34 48M72 24 H88 Q86 46 66 48" fill="none" stroke={ink} strokeWidth="5"/><rect x="44" y="62" width="12" height="14" fill="#F97316" stroke={ink} strokeWidth="4"/><rect x="30" y="76" width="40" height="10" rx="4" fill="#24104D"/></svg>)
  if (kind === 'games') return (<svg style={s} viewBox="0 0 100 100" role="img" aria-label="ألعاب"><rect x="8" y="30" width="84" height="44" rx="22" fill="#2EC4B6" stroke={ink} strokeWidth="5"/><path d="M30 42 V62M20 52 H40" stroke="#fff" strokeWidth="7" strokeLinecap="round"/><circle cx="66" cy="46" r="6" fill="#FFC93C"/><circle cx="80" cy="58" r="6" fill="#FF6B4A"/></svg>)
  if (kind === 'trophy') return (<svg style={s} viewBox="0 0 100 100" role="img" aria-label="لوحة شرف"><circle cx="50" cy="42" r="30" fill="#FFC93C" stroke={ink} strokeWidth="5"/><path d="M50 24 L56 37 L70 38 L59 47 L63 61 L50 53 L37 61 L41 47 L30 38 L44 37Z" fill="#F97316"/><path d="M38 68 L30 92 L50 82 L70 92 L62 68" fill="#6C5CE7" stroke={ink} strokeWidth="4"/></svg>)
  return (<svg style={s} viewBox="0 0 100 100" role="img" aria-label="لعبة"><polygon points="50,6 88,28 88,72 50,94 12,72 12,28" fill="#2EC4B6" stroke={ink} strokeWidth="5"/><circle cx="50" cy="50" r="16" fill="#fff"/></svg>)
}
