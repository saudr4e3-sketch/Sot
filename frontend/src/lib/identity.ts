// هوية واحدة عبر كل الألعاب: حساب (توكن) أو ضيف ثابت محفوظ.
// الضيف النظيف لا يرث أصدقاء/نادي/نقاط جلسة حساب سابق على نفس الجهاز.
export type Identity = { name: string; isGuest: boolean }

export function accountName(): string {
  try {
    if (!localStorage.getItem('mzad-token')) return ''
    return JSON.parse(localStorage.getItem('mzad-user') || 'null')?.name || ''
  } catch { return '' }
}

export function savedGuestName(): string {
  try { return (localStorage.getItem('hanka-guest') || '').trim() } catch { return '' }
}

// ينشئ اسم ضيف مرة واحدة فقط، ثم يعيده نفسه في كل لعبة وزيارة.
export function ensureGuestName(preferred?: string): string {
  const acct = accountName()
  if (acct) return acct  // اسم الحساب لا يلوّث هوية الضيف المحفوظة
  const wanted = (preferred || '').trim().slice(0, 30)
  const existing = savedGuestName()
  const name = wanted || existing || `ضيف-${Math.floor(1000 + Math.random() * 9000)}`
  try {
    localStorage.setItem('hanka-guest', name)
    localStorage.setItem('mazad-player-name', name)
  } catch { /* */ }
  return name
}

export function currentIdentity(): Identity {
  const acct = accountName()
  if (acct) return { name: acct, isGuest: false }
  return { name: savedGuestName(), isGuest: true }
}

// أصدقاء الحساب فقط؛ بلا توكن ترجع فارغة مهما كان الكاش القديم.
export function accountFriends(): string[] {
  if (!accountName()) return []
  try {
    const f = JSON.parse(localStorage.getItem('mzad-friends') || '[]')
    return Array.isArray(f) ? [...new Set(f.filter(Boolean))] : []
  } catch { return [] }
}

// نادي الحساب فقط، واختياري دائمًا (لا فرض نادٍ على أحد).
export function accountClub(): any {
  if (!accountName()) return null
  try { return JSON.parse(localStorage.getItem('mzad-club') || 'null') } catch { return null }
}

// عند الخروج: امسح آثار الحساب من الجهاز وابقِ اسم الضيف وحده.
export function clearAccountLocal() {
  try {
    ;['mzad-user', 'mzad-token', 'mzad-friends', 'mzad-club', 'hanka-pending-add', 'hanka-pending-chat']
      .forEach((k) => localStorage.removeItem(k))
    Object.keys(localStorage)
      .filter((k) => k.startsWith('sot-social:') || k.startsWith('sot-chat:'))
      .forEach((k) => localStorage.removeItem(k))
  } catch { /* */ }
}
