// Offer filtering, sorting and scoring. Shared by the website and the notification job,
// so a saved filter matches exactly what the visitor saw. No runtime-specific imports allowed here.

export interface OfferTier { amount: number; requirement: string }

export interface OfferCore {
  id: string
  slug: string
  name: string
  category_id: string
  extra_categories: string[]
  access: string
  promo_apy: number | null
  is_business: boolean
  institution_name: string
  status: string
  bonus_amount: number | null
  bonus_type: string
  bonus_is_up_to: boolean
  bonus_cash_value: number | null
  min_opening_deposit: number | null
  direct_deposit_required: boolean | null
  direct_deposit_amount: number | null
  required_balance: number | null
  balance_hold_days: number | null
  spend_amount: number | null
  required_transactions: number | null
  qualification_days: number | null
  payout_days: number | null
  keep_open_days: number | null
  monthly_fee: number | null
  annual_fee: number | null
  nationwide: boolean | null
  states: string[]
  inquiry: string
  online_opening: boolean | null
  expires_on: string | null
  published_at: string | null
}

export const SORTS = {
  bonus: 'Highest bonus',
  net: 'Highest estimated net',
  effort: 'Easiest to qualify',
  newest: 'Recently added',
  expiring: 'Expiring soon',
} as const
export type SortKey = keyof typeof SORTS

export interface OfferFilters {
  q: string
  categories: string[]
  audience: '' | 'personal' | 'business'
  state: string
  nationwide: boolean
  noDirectDeposit: boolean
  noBalance: boolean
  noFee: boolean
  noHardPull: boolean
  openToAll: boolean
  rewards: string[]
  online: boolean
  minBonus: number | null
  maxDeposit: number | null
  maxDays: number | null
  sort: SortKey
}

export const EMPTY_FILTERS: OfferFilters = {
  q: '', categories: [], audience: '', state: '', nationwide: false, noDirectDeposit: false, noBalance: false,
  noFee: false, noHardPull: false, openToAll: false, rewards: [], online: false, minBonus: null, maxDeposit: null, maxDays: null, sort: 'bonus',
}

const FLAGS = [
  ['nationwide', 'nationwide'], ['noDirectDeposit', 'nodd'], ['noBalance', 'nobal'],
  ['noFee', 'nofee'], ['noHardPull', 'nohard'], ['online', 'online'], ['openToAll', 'open'],
] as const
/** Groups of reward types a visitor can choose from. */
export const REWARDS: Record<string, { label: string; types: string[] }> = {
  cash: { label: 'Cash', types: ['cash', 'statement_credit'] },
  points: { label: 'Points or miles', types: ['points', 'miles'] },
  stock: { label: 'Stock', types: ['stock'] },
  match: { label: 'Match', types: ['match'] },
  crypto: { label: 'Crypto', types: ['crypto'] },
  rate: { label: 'Promotional rate', types: ['apy'] },
}
export const categoriesOf = (o: Pick<OfferCore, 'category_id' | 'extra_categories'>) => [o.category_id, ...(o.extra_categories ?? [])]
const NUMBERS = [['minBonus', 'minbonus'], ['maxDeposit', 'maxdep'], ['maxDays', 'maxdays']] as const

export function parseFilters(params: URLSearchParams): OfferFilters {
  const f: OfferFilters = { ...EMPTY_FILTERS }
  f.q = (params.get('q') ?? '').slice(0, 100)
  f.categories = (params.get('cat') ?? '').split(',').filter((c) => /^[a-z0-9-]{1,40}$/.test(c))
  f.rewards = (params.get('reward') ?? '').split(',').filter((r) => Object.hasOwn(REWARDS, r))
  const audience = params.get('for')
  if (audience === 'personal' || audience === 'business') f.audience = audience
  const state = (params.get('state') ?? '').toUpperCase()
  if (/^[A-Z]{2}$/.test(state)) f.state = state
  for (const [key, param] of FLAGS) f[key] = params.get(param) === '1'
  for (const [key, param] of NUMBERS) {
    const raw = params.get(param)
    const n = Number(raw)
    f[key] = raw && Number.isFinite(n) && n >= 0 ? n : null
  }
  const sort = params.get('sort')
  if (sort && Object.hasOwn(SORTS, sort)) f.sort = sort as SortKey
  return f
}

export function serializeFilters(f: OfferFilters): string {
  const p = new URLSearchParams()
  if (f.q.trim()) p.set('q', f.q.trim())
  if (f.categories.length) p.set('cat', [...f.categories].sort().join(','))
  if (f.rewards.length) p.set('reward', [...f.rewards].sort().join(','))
  if (f.audience) p.set('for', f.audience)
  if (f.state) p.set('state', f.state)
  for (const [key, param] of FLAGS) if (f[key]) p.set(param, '1')
  for (const [key, param] of NUMBERS) if (f[key] !== null) p.set(param, String(f[key]))
  if (f.sort !== 'bonus') p.set('sort', f.sort)
  return p.toString()
}

export function countActive(f: OfferFilters): number {
  return f.categories.length + f.rewards.length + (f.audience ? 1 : 0) + (f.state ? 1 : 0) +
    FLAGS.filter(([k]) => f[k]).length + NUMBERS.filter(([k]) => f[k] !== null).length
}

/** The largest amount of money the customer must bring, or null when nothing is known. */
export function requiredFunds(o: OfferCore): number | null {
  const known = [o.min_opening_deposit, o.required_balance].filter((n): n is number => n !== null)
  return known.length ? Math.max(...known) : null
}

/** Dollar value of the reward, or null when it cannot be stated in dollars. A match depends on how much you bring, so it has no single value. */
export function cashValue(o: Pick<OfferCore, 'bonus_cash_value' | 'bonus_type' | 'bonus_amount'>): number | null {
  if (o.bonus_cash_value !== null) return o.bonus_cash_value
  return ['cash', 'statement_credit', 'stock', 'crypto'].includes(o.bonus_type) ? o.bonus_amount : null
}

type Verdict = 'yes' | 'no' | 'unknown'
const all = (...v: Verdict[]): Verdict => v.includes('no') ? 'no' : v.includes('unknown') ? 'unknown' : 'yes'
const known = (value: unknown, test: () => boolean): Verdict =>
  value === null || value === undefined || value === 'unknown' ? 'unknown' : test() ? 'yes' : 'no'

/** 'unknown' means the offer fits everything we know, but a filtered detail is unconfirmed. */
export function matchOffer(o: OfferCore, f: OfferFilters): Verdict {
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean)
  const haystack = `${o.institution_name} ${o.name} ${categoriesOf(o).join(' ').replace(/-/g, ' ')}`.toLowerCase()
  if (!words.every((w) => haystack.includes(w))) return 'no'
  if (f.categories.length && !categoriesOf(o).some((c) => f.categories.includes(c))) return 'no'
  if (f.rewards.length && !f.rewards.some((r) => REWARDS[r]?.types.includes(o.bonus_type))) return 'no'
  if (f.openToAll && o.access !== 'public') return 'no'
  if (f.audience && (f.audience === 'business') !== o.is_business) return 'no'
  const checks: Verdict[] = []
  if (f.state) {
    checks.push(o.nationwide === true || o.states.includes(f.state) ? 'yes' : o.states.length ? 'no' : known(o.nationwide, () => false))
  }
  if (f.nationwide) checks.push(o.states.length ? 'no' : known(o.nationwide, () => o.nationwide === true))
  if (f.noDirectDeposit) checks.push(known(o.direct_deposit_required, () => !o.direct_deposit_required))
  if (f.noBalance) checks.push(known(o.required_balance, () => o.required_balance === 0))
  if (f.noFee) checks.push(known(o.monthly_fee, () => o.monthly_fee === 0), o.annual_fee === null && isCard(o) ? 'unknown' : (o.annual_fee ?? 0) === 0 ? 'yes' : 'no')
  if (f.noHardPull) checks.push(known(o.inquiry, () => o.inquiry !== 'hard'))
  if (f.online) checks.push(known(o.online_opening, () => o.online_opening === true))
  // A promotional rate pays interest, not a bonus, so it cannot meet a minimum bonus.
  if (f.minBonus !== null) checks.push(o.bonus_type === 'apy' ? 'no' : known(cashValue(o), () => cashValue(o)! >= f.minBonus!))
  if (f.maxDeposit !== null) checks.push(known(requiredFunds(o), () => requiredFunds(o)! <= f.maxDeposit!))
  if (f.maxDays !== null) checks.push(known(o.qualification_days, () => o.qualification_days! <= f.maxDays!))
  return all(...checks)
}

const isCard = (o: Pick<OfferCore, 'category_id'>) => o.category_id.endsWith('credit-card')
/** False when an estimate leaves out a fee nobody could confirm. */
export const feesKnown = (o: Pick<OfferCore, 'category_id' | 'monthly_fee' | 'annual_fee'>) => isCard(o) ? o.annual_fee !== null : o.monthly_fee !== null

/** Longest known commitment, in days. */
export function commitmentDays(o: OfferCore): number {
  return Math.max(o.qualification_days ?? 0, o.balance_hold_days ?? 0, o.keep_open_days ?? 0,
    (o.qualification_days ?? 0) + (o.payout_days ?? 0))
}

export interface NetEstimate { value: number; fees: number; opportunity: number; months: number; net: number }

/** Conservative estimate: assumes no fee is ever waived and idle cash could have earned `apy`. */
export function estimateNet(o: OfferCore, apy = 0.04): NetEstimate | null {
  const value = cashValue(o)
  if (value === null) return null
  // The largest of several rewards says nothing about yours when we do not know what it takes.
  if (o.bonus_is_up_to && requiredFunds(o) === null && !o.direct_deposit_amount && !o.spend_amount && !o.required_transactions) return null
  // Without a holding time the lost interest is unknown. Give no figure when three months of it would be a tenth of the reward or more.
  if (o.balance_hold_days === null && o.qualification_days === null && (requiredFunds(o) ?? 0) * apy / 4 >= value / 10) return null
  const months = Math.max(1, Math.ceil(commitmentDays(o) / 30))
  const fees = (o.monthly_fee ?? 0) * months + (o.annual_fee ?? 0)
  const hold = o.balance_hold_days ?? o.qualification_days ?? 0
  const opportunity = (requiredFunds(o) ?? 0) * (Math.pow(1 + apy, hold / 365) - 1)
  const r = (n: number) => Math.round(n * 100) / 100
  return { value, fees: r(fees), opportunity: r(opportunity), months, net: r(value - fees - opportunity) }
}

/** Yearly return on the money an offer ties up: bonus less fees, over the time it is held. Null when nothing is tied up or a figure is unknown. */
export function annualizedReturn(o: OfferCore): number | null {
  const value = cashValue(o), funds = requiredFunds(o), hold = o.balance_hold_days ?? null
  if (value === null || !funds || funds < 500 || !hold) return null
  const fees = (o.monthly_fee ?? 0) * Math.ceil(hold / 30) + (o.annual_fee ?? 0)
  return Math.round(((value - fees) / funds) * (365 / hold) * 1000) / 10
}

/** 0 (trivial) to 100. Unknown requirements count against an offer so it cannot look easy by omission. */
export function effortScore(o: OfferCore): number {
  const log = (n: number, full: number) => Math.min(1, Math.log10(1 + n) / Math.log10(1 + full))
  let score = 0
  score += o.direct_deposit_required === null ? 10
    : o.direct_deposit_required ? 12 + 13 * log(o.direct_deposit_amount ?? 1000, 10000) : 0
  const funds = requiredFunds(o)
  score += funds === null ? 8 : 55 * Math.pow(log(funds, 250000), 2)
  score += o.spend_amount ? 40 * log(o.spend_amount, 15000) ** 2 : 0
  score += Math.min(12, (o.required_transactions ?? 0) * 0.8)
  score += Math.min(12, commitmentDays(o) / 20)
  return Math.round(Math.min(100, score))
}
/** False when nothing about the requirements is known, so no effort rating can be given. */
export const effortKnown = (o: OfferCore) => o.direct_deposit_required !== null
  && (o.direct_deposit_required || requiredFunds(o) !== null || o.spend_amount !== null || o.required_transactions !== null)
export const effortLabel = (o: OfferCore) => {
  if (!effortKnown(o)) return null
  const score = effortScore(o)
  return score < 28 ? 'Easy' : score < 50 ? 'Moderate' : 'Demanding'
}

export function sortOffers<T extends OfferCore>(offers: T[], sort: SortKey): T[] {
  const by: Record<SortKey, (o: T) => number> = {
    bonus: (o) => -(cashValue(o) ?? -1),
    net: (o) => -(estimateNet(o)?.net ?? -1e9),
    effort: (o) => (effortKnown(o) ? effortScore(o) : 101),
    newest: (o) => -Date.parse(o.published_at ?? '1970-01-01'),
    expiring: (o) => (o.expires_on ? Date.parse(o.expires_on) : 8.64e15),
  }
  return [...offers].sort((a, b) => by[sort](a) - by[sort](b) || a.name.localeCompare(b.name))
}

export function applyFilters<T extends OfferCore>(offers: T[], f: OfferFilters): { matches: T[]; unconfirmed: T[] } {
  const matches: T[] = [], unconfirmed: T[] = []
  for (const o of offers) {
    const v = matchOffer(o, f)
    if (v === 'yes') matches.push(o)
    else if (v === 'unknown') unconfirmed.push(o)
  }
  return { matches: sortOffers(matches, f.sort), unconfirmed: sortOffers(unconfirmed, f.sort) }
}
