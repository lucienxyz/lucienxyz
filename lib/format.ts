export const money = (n: number | null | undefined, opts: { cents?: boolean } = {}) =>
  n === null || n === undefined ? 'Unknown'
    : n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: opts.cents || n % 1 ? 2 : 0, maximumFractionDigits: opts.cents || n % 1 ? 2 : 0 }).replace('-', '\u2212')

/** Date-only strings are calendar dates, so format them without shifting time zones. */
export function shortDate(d: string | null | undefined, year = true): string {
  if (!d) return 'Unknown'
  return new Date(d.length === 10 ? `${d}T00:00:00Z` : d).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC',
  })
}
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date())
export const daysUntil = (d: string, from = today()) => Math.round((Date.parse(d) - Date.parse(from)) / 86_400_000)
export const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10)
export function addMonths(d: string, n: number) {
  const [y, m, day] = d.split('-').map(Number)
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, m - 1 + n, Math.min(day, last))).toISOString().slice(0, 10)
}
export const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90).replace(/-+$/, '')

export const BONUS_UNITS: Record<string, string> = { points: 'points', miles: 'miles', stock: 'in stock', crypto: 'in crypto', match: 'match', statement_credit: 'statement credit', cash: '' }
/** A figure below 2% is a boost added to an ordinary rate, so it carries a plus sign. */
export function bonusText(o: { bonus_amount: number | null; bonus_type: string; bonus_is_up_to: boolean; promo_apy?: number | null }): string {
  if (o.bonus_type === 'apy') return o.promo_apy == null ? 'Promotional rate' : `${o.bonus_is_up_to ? 'Up to ' : ''}${o.promo_apy < 2 ? '+' : ''}${o.promo_apy.toFixed(2)}% APY`
  if (o.bonus_amount === null) return o.bonus_type === 'match' ? 'Match' : 'Varies'
  const n = ['points', 'miles'].includes(o.bonus_type) ? o.bonus_amount.toLocaleString('en-US') : money(o.bonus_amount)
  return `${o.bonus_is_up_to ? 'Up to ' : ''}${n}${BONUS_UNITS[o.bonus_type] ? ` ${BONUS_UNITS[o.bonus_type]}` : ''}`
}
