import * as chrono from 'chrono-node'

export type SecurityAnswerType = 'date' | 'text'

export function normalizeDateAnswer(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 40) return null
  const s = input
    .trim()
    .replace(/\s*,\s*/g, ', ')
    .replace(/(\d)\s*([\/.-])\s*(?=\d)/g, '$1$2')
    .replace(/\s+/g, ' ')
  if (!/\b\d{4}\b/.test(s)) return null // must contain an explicit 4-digit year
  if (/\b(today|tomorrow|yesterday|now|ago|last|next|this)\b/i.test(s)) return null
  const r = chrono.en.GB.parse(s, new Date('2000-01-01')) // en.GB = day-first
  if (r.length !== 1) return null
  const c = r[0].start
  if (!c.isCertain('day') || !c.isCertain('month') || !c.isCertain('year')) return null
  const y = c.get('year')!, m = c.get('month')!, d = c.get('day')!
  const chk = new Date(Date.UTC(y, m - 1, d))
  if (chk.getUTCFullYear() !== y || chk.getUTCMonth() !== m - 1 || chk.getUTCDate() !== d) return null
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export function normalizeTextAnswer(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 200) return null
  const normalized = input.trim().toLowerCase().replace(/\s+/g, ' ')
  return normalized.length > 0 ? normalized : null
}

export function normalizeSecurityAnswer(input: unknown, type: SecurityAnswerType): string | null {
  if (type === 'date') {
    return normalizeDateAnswer(input)
  }
  return normalizeTextAnswer(input)
}
