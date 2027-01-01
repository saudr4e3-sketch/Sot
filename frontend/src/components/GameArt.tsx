'use client'
// شعارات أصلية مرسومة بالكود لكل لعبة — صور عامة بأسلوبنا، بلا إيموجي كيبورد
// روح مشابهة لألعاب الجمعات الاحترافية (بطاقة/أيقونة تطبيق)، ليست قريبة من أي شعار بعينه.
const INK = '#17233B'

function Tile({ bg, label, size, children }: { bg: string; label: string; size: number; children: React.ReactNode }) {
  return (
    <svg style={{ width: size, height: size, flexShrink: 0 }} viewBox="0 0 100 100" role="img" aria-label={label}>
      <rect x="3" y="6" width="94" height="90" rx="24" fill={bg} stroke={INK} strokeWidth="5" />
      <path d="M10 30 Q50 12 90 30 L90 18 Q90 10 82 10 L18 10 Q10 10 10 18Z" fill="#FFFFFF" opacity="0.16" />
      {children}
    </svg>
  )
}

export default function GameArt({ kind, size = 56 }: { kind: string; size?: number }) {
  if (kind === 'hanka') return (
    <Tile bg="#0B2A6B" label="شعار جلسة حنكة" size={size}>
      <path d="M38 30 Q34 22 40 16 M54 30 Q50 22 56 16" fill="none" stroke="#7DD3FC" strokeWidth="4" strokeLinecap="round" />
      <path d="M46 34 L54 34 L58 44 Q70 52 68 66 Q66 80 50 80 Q34 80 32 66 Q30 52 42 44Z" fill="#FFC93C" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M42 48 L24 40 Q20 52 32 60" fill="none" stroke="#FFC93C" strokeWidth="7" strokeLinecap="round" />
      <path d="M58 50 Q74 46 72 60 Q70 70 62 68" fill="none" stroke="#FFC93C" strokeWidth="6" strokeLinecap="round" />
      <circle cx="50" cy="30" r="5" fill="#FF6B4A" stroke={INK} strokeWidth="3" />
      <path d="M40 62 Q50 68 60 62" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="50" cy="86" rx="24" ry="4" fill="#06122E" opacity="0.45" />
    </Tile>)
  if (kind === 'mazad') return (
    <Tile bg="#FFC800" label="شعار مزاد المحنكين" size={size}>
      <circle cx="70" cy="68" r="19" fill="#FFFFFF" stroke={INK} strokeWidth="4" />
      <polygon points="70,57 79,64 75,75 65,75 61,64" fill={INK} />
      <path d="M70 57 V48 M79 64 L87 61 M75 75 L80 82 M65 75 L60 82 M61 64 L53 61" stroke={INK} strokeWidth="3" />
      <g transform="rotate(-32 38 42)">
        <rect x="14" y="30" width="42" height="17" rx="7" fill="#8B4A2B" stroke={INK} strokeWidth="4" />
        <rect x="24" y="30" width="7" height="17" fill="#FFC93C" /><rect x="40" y="30" width="7" height="17" fill="#FFC93C" />
        <rect x="31" y="45" width="9" height="30" rx="4" fill="#5B3220" stroke={INK} strokeWidth="4" />
      </g>
      <rect x="12" y="80" width="42" height="9" rx="4" fill={INK} />
      <circle cx="20" cy="22" r="8" fill="#FFE066" stroke={INK} strokeWidth="3" />
      <text x="20" y="27" textAnchor="middle" fontSize="11" fontWeight="900" fill={INK}>M</text>
    </Tile>)
  if (kind === 'picture') return (
    <Tile bg="#38BDF8" label="شعار تحدي الصور" size={size}>
      <rect x="13" y="18" width="62" height="58" rx="8" fill="#FFF8E8" stroke={INK} strokeWidth="5" />
      <circle cx="30" cy="34" r="7" fill="#FFC93C" stroke={INK} strokeWidth="3" />
      <path d="M17 72 L36 48 L48 62 L57 52 L71 72Z" fill="#22C55E" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <circle cx="72" cy="70" r="17" fill="#FF4D8D" stroke={INK} strokeWidth="4" />
      <text x="72" y="79" textAnchor="middle" fontSize="24" fontWeight="900" fill="#FFFFFF">؟</text>
    </Tile>)
  if (kind === 'takhmeen') return (
    <Tile bg="#22C55E" label="شعار تخمين الصور" size={size}>
      <rect x="11" y="28" width="34" height="40" rx="10" fill="#FFF8E8" stroke={INK} strokeWidth="4" />
      <circle cx="28" cy="43" r="8" fill="#FFC93C" stroke={INK} strokeWidth="3" />
      <path d="M16 62 Q22 56 28 62 Q34 68 40 62" fill="none" stroke="#0284C7" strokeWidth="4" strokeLinecap="round" />
      <rect x="55" y="28" width="34" height="40" rx="10" fill="#FFF8E8" stroke={INK} strokeWidth="4" />
      <path d="M62 60 Q66 42 74 42 Q82 42 84 60Z" fill="#FF6B4A" stroke={INK} strokeWidth="3" />
      <circle cx="72" cy="50" r="3" fill="#FFFFFF" />
      <circle cx="50" cy="48" r="11" fill={INK} />
      <path d="M50 42 V54 M44 48 H56" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
      <path d="M24 82 H76" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeDasharray="2 9" />
    </Tile>)
  if (kind === 'fannia') return (
    <Tile bg="#FF4D8D" label="شعار حصة الفنية" size={size}>
      <path d="M50 16 Q82 18 84 48 Q85 72 64 72 Q56 72 57 63 Q58 55 48 56 Q28 58 24 42 Q20 20 50 16Z" fill="#FFF3D6" stroke={INK} strokeWidth="4" />
      <circle cx="38" cy="34" r="7" fill="#EF4444" stroke={INK} strokeWidth="3" />
      <circle cx="58" cy="30" r="7" fill="#38BDF8" stroke={INK} strokeWidth="3" />
      <circle cx="70" cy="48" r="7" fill="#22C55E" stroke={INK} strokeWidth="3" />
      <circle cx="42" cy="50" r="6" fill="#FFC93C" stroke={INK} strokeWidth="3" />
      <g transform="rotate(38 70 72)">
        <rect x="65" y="44" width="9" height="34" rx="4" fill="#8B4A2B" stroke={INK} strokeWidth="3" />
        <path d="M63 78 H76 L70 92Z" fill="#24104D" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <rect x="63" y="72" width="13" height="8" fill="#E5E7EB" stroke={INK} strokeWidth="3" />
      </g>
    </Tile>)
  if (kind === 'imposter') return (
    <Tile bg="#24104D" label="شعار مين المحتال" size={size}>
      <path d="M24 38 Q26 16 50 16 Q74 16 76 38Z" fill="#111827" stroke="#FFC93C" strokeWidth="4" />
      <rect x="16" y="36" width="68" height="9" rx="4" fill="#111827" stroke="#FFC93C" strokeWidth="4" />
      <path d="M28 56 Q50 46 72 56 Q70 80 50 86 Q30 80 28 56Z" fill="#FFF8E8" stroke={INK} strokeWidth="4" />
      <path d="M30 58 H46 L43 68 H33Z M54 58 H70 L67 68 H57Z" fill={INK} />
      <path d="M46 60 H54" stroke={INK} strokeWidth="4" />
      <path d="M40 78 Q50 73 60 78" fill="none" stroke="#FF4D8D" strokeWidth="4" strokeLinecap="round" />
      <circle cx="79" cy="24" r="11" fill="#FFC93C" stroke={INK} strokeWidth="3" />
      <text x="79" y="30" textAnchor="middle" fontSize="15" fontWeight="900" fill={INK}>؟</text>
    </Tile>)
  if (kind === 'basta') return (
    <Tile bg="#0E7C7B" label="شعار بسطة" size={size}>
      <polygon points="50,10 68,20 68,40 50,50 32,40 32,20" fill="#FFC93C" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <text x="50" y="40" textAnchor="middle" fontSize="24" fontWeight="900" fill="#24104D">ح</text>
      <circle cx="22" cy="34" r="11" fill="#FF6B4A" stroke={INK} strokeWidth="3" />
      <circle cx="18" cy="32" r="2.5" fill="#FFFFFF" /><circle cx="26" cy="32" r="2.5" fill="#FFFFFF" />
      <path d="M17 39 Q22 43 27 39" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      <path d="M78 24 L84 34 L78 44 L72 34Z" fill="#FFE066" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M18 52 H82 L74 86 H26Z" fill="#E8B36A" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M22 64 H78 M26 76 H74 M36 52 L40 86 M50 52 V86 M64 52 L60 86" stroke="#9A6A2F" strokeWidth="4" />
      <rect x="14" y="47" width="72" height="9" rx="4" fill="#C98A3D" stroke={INK} strokeWidth="3" />
    </Tile>)
  if (kind === 'tahneeka') return (
    <Tile bg="#FFF1D6" label="شعار تحنيكة" size={size}>
      <path d="M18 84 V30 M34 84 V42 M50 84 V54 M66 84 V66 M82 84 V74" stroke="#0E7C7B" strokeWidth="9" strokeLinecap="round" opacity="0.35" />
      <polygon points="50,8 59,30 82,31 64,46 70,69 50,56 30,69 36,46 18,31 41,30" fill="#FFC93C" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <text x="50" y="50" textAnchor="middle" fontSize="26" fontWeight="900" fill="#9A3412">6</text>
      <rect x="24" y="76" width="52" height="11" rx="5" fill="#C05621" stroke={INK} strokeWidth="3" />
      <circle cx="33" cy="81.5" r="2.5" fill="#FFFFFF" /><circle cx="43" cy="81.5" r="2.5" fill="#FFFFFF" />
      <circle cx="53" cy="81.5" r="2.5" fill="#FFFFFF" /><circle cx="63" cy="81.5" r="2.5" fill="#FFFFFF" />
    </Tile>)
  if (kind === 'baloot') return (
    <Tile bg="#2A1230" label="شعار بلوت" size={size}>
      <g transform="rotate(-14 36 52)"><rect x="20" y="28" width="32" height="46" rx="6" fill="#FFFDF6" stroke={INK} strokeWidth="4" />
      <text x="36" y="60" textAnchor="middle" fontSize="26" fontWeight="900" fill="#C81E3A">♥</text></g>
      <g transform="rotate(14 64 52)"><rect x="48" y="28" width="32" height="46" rx="6" fill="#FFFDF6" stroke={INK} strokeWidth="4" />
      <text x="64" y="52" textAnchor="middle" fontSize="18" fontWeight="900" fill={INK}>A</text>
      <text x="64" y="70" textAnchor="middle" fontSize="20" fontWeight="900" fill={INK}>♠</text></g>
      <circle cx="50" cy="22" r="10" fill="#FFC93C" stroke={INK} strokeWidth="3" />
      <text x="50" y="27" textAnchor="middle" fontSize="11" fontWeight="900" fill={INK}>152</text>
    </Tile>)
  if (kind === 'huroof') return (
    <Tile bg="#24104D" label="شعار حروف مع سعود" size={size}>
      <polygon points="30,18 44,26 44,42 30,50 16,42 16,26" fill="#22C55E" stroke={INK} strokeWidth="3" />
      <polygon points="58,18 72,26 72,42 58,50 44,42 44,26" fill="#FFFFFF" stroke={INK} strokeWidth="3" />
      <polygon points="44,44 58,52 58,68 44,76 30,68 30,52" fill="#FFC93C" stroke={INK} strokeWidth="3" />
      <polygon points="72,44 86,52 86,68 72,76 58,68 58,52" fill="#F97316" stroke={INK} strokeWidth="3" />
      <text x="58" y="42" textAnchor="middle" fontSize="19" fontWeight="900" fill="#24104D">ح</text>
      <text x="44" y="68" textAnchor="middle" fontSize="17" fontWeight="900" fill="#24104D">ر</text>
      <circle cx="78" cy="24" r="10" fill="#EF4444" stroke={INK} strokeWidth="3" />
      <path d="M73 24 H83" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
    </Tile>)
  if (kind === 'shankara') return (
    <Tile bg="#7C2D12" label="شعار شنكرة" size={size}>
      <path d="M14 30 Q50 10 86 30 Q82 74 50 90 Q18 74 14 30Z" fill="#FF6B4A" stroke={INK} strokeWidth="4" />
      <path d="M14 30 Q50 44 86 30 Q84 48 76 62 Q50 50 24 62 Q16 48 14 30Z" fill="#24104D" opacity="0.22" />
      <circle cx="35" cy="44" r="7" fill="#FFFFFF" /><circle cx="65" cy="44" r="7" fill="#FFFFFF" />
      <circle cx="37" cy="45" r="3" fill={INK} /><circle cx="63" cy="45" r="3" fill={INK} />
      <path d="M32 68 Q50 82 68 68" fill="none" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
      <path d="M22 24 Q28 14 38 18 M78 24 Q72 14 62 18" fill="none" stroke="#FFC93C" strokeWidth="5" strokeLinecap="round" />
    </Tile>)
  if (kind === 'feud') return (
    <Tile bg="#4C1D95" label="شعار فيود" size={size}>
      <rect x="14" y="16" width="72" height="52" rx="10" fill="#FFF8E8" stroke={INK} strokeWidth="4" />
      <rect x="21" y="24" width="40" height="9" rx="4" fill="#FFC93C" />
      <rect x="21" y="38" width="32" height="9" rx="4" fill="#38BDF8" />
      <rect x="21" y="52" width="24" height="9" rx="4" fill="#FF6B4A" />
      <text x="74" y="33" textAnchor="middle" fontSize="12" fontWeight="900" fill={INK}>40</text>
      <text x="74" y="47" textAnchor="middle" fontSize="12" fontWeight="900" fill={INK}>30</text>
      <path d="M28 82 L38 72 L48 82 L58 72 L68 82" fill="none" stroke="#FFC93C" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M76 58 L82 70 M82 58 L76 70" stroke="#EF4444" strokeWidth="5" strokeLinecap="round" />
    </Tile>)
  if (kind === 'games') return (
    <Tile bg="#0B2A6B" label="ألعاب الجلسة" size={size}>
      <rect x="9" y="31" width="82" height="42" rx="21" fill="#2EC4B6" stroke={INK} strokeWidth="4" />
      <path d="M30 43 V61 M21 52 H39" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" />
      <circle cx="65" cy="46" r="6" fill="#FFC93C" stroke={INK} strokeWidth="2" />
      <circle cx="79" cy="58" r="6" fill="#FF6B4A" stroke={INK} strokeWidth="2" />
      <circle cx="50" cy="24" r="7" fill="#FFC93C" stroke={INK} strokeWidth="3" />
    </Tile>)
  if (kind === 'trophy') return (
    <Tile bg="#FFC93C" label="لوحة شرف الجلسة" size={size}>
      <circle cx="50" cy="40" r="27" fill="#FFE066" stroke={INK} strokeWidth="4" />
      <polygon points="50,22 56,35 70,36 59,45 63,59 50,51 37,59 41,45 30,36 44,35" fill="#F97316" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M38 62 L30 90 L50 80 L70 90 L62 62" fill="#6C5CE7" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
    </Tile>)
  return (
    <Tile bg="#2EC4B6" label="لعبة" size={size}>
      <polygon points="50,16 80,33 80,67 50,84 20,67 20,33" fill="#FFFFFF" stroke={INK} strokeWidth="4" />
      <circle cx="50" cy="50" r="14" fill="#FFC93C" stroke={INK} strokeWidth="3" />
    </Tile>)
}
