import type { Offer } from '@/lib/shape'
import { bonusText, money, shortDate } from '@/lib/format'

export type FactStatus = 'confirmed' | 'reported' | 'unknown'
export interface Fact { key: string; label: string; value: string; status: FactStatus; note?: string }

export function factStatus(o: Offer, key: string, known: boolean): FactStatus {
  if (!known) return 'unknown'
  return o.field_status[key] ?? (o.verification === 'verified' ? 'confirmed' : 'reported')
}

/** Nothing on this offer was read on the bank's own page. */
export const reportedOnly = (o: Pick<Offer, 'verification' | 'field_status'>) =>
  o.verification !== 'verified' && o.field_status.bonus_amount === 'reported'

type Part = [key: keyof Offer & string, label: string, value: string | null, note?: string | null]
const build = (o: Offer, parts: Part[]): Fact[] => parts.map(([key, label, value, note]) => ({
  key, label, value: value ?? 'Unknown', status: factStatus(o, key, value !== null), note: note ?? undefined,
}))
const dollars = (n: number | null, zero = 'None') => n === null ? null : n === 0 ? zero : money(n)
const days = (n: number | null) => n === null ? null : `${n} days`
const yesNo = (b: boolean | null) => b === null ? null : b ? 'Yes' : 'No'

export const availability = (o: Pick<Offer, 'nationwide' | 'states'>) =>
  o.nationwide ? 'Nationwide' : o.states.length ? (o.states.length > 4 ? `${o.states.length} states` : o.states.join(', ')) : null
export const directDeposit = (o: Pick<Offer, 'direct_deposit_required' | 'direct_deposit_amount'>) =>
  o.direct_deposit_required === null ? null : !o.direct_deposit_required ? 'Not required'
    : o.direct_deposit_amount ? `${money(o.direct_deposit_amount)}+` : 'Required'

export const requirementFacts = (o: Offer) => build(o, [
  ['direct_deposit_required', 'Direct deposit', directDeposit(o), o.direct_deposit_note],
  ...(o.promo_apy !== null ? [['promo_apy', 'Promotional rate', `${o.promo_apy.toFixed(2)}% APY`, o.apy_note] as Part, ['standard_apy', 'Rate after the promotion', o.standard_apy === null ? null : `${o.standard_apy.toFixed(2)}% APY`] as Part] : []),
  ...(o.bonus_min !== null && o.bonus_is_up_to ? [['bonus_min', 'Smallest bonus if you qualify', bonusText({ ...o, bonus_amount: o.bonus_min, bonus_is_up_to: false })] as Part] : []),
  ['min_opening_deposit', 'Opening deposit', dollars(o.min_opening_deposit)],
  ['required_balance', 'Balance to hold', dollars(o.required_balance), o.required_balance && o.balance_hold_days ? `Hold for ${o.balance_hold_days} days` : null],
  ...(o.spend_amount !== null ? [['spend_amount', 'Spending', dollars(o.spend_amount)] as Part] : []),
  ['required_transactions', 'Transactions', o.required_transactions === null ? null : o.required_transactions === 0 ? 'None' : String(o.required_transactions), o.transactions_note],
  ['qualification_days', 'Time to qualify', days(o.qualification_days)],
  ['payout_days', 'Estimated payout', o.payout_days === null ? null : `Within ${o.payout_days} days of qualifying`, o.payout_note],
])
export const feeFacts = (o: Offer) => build(o, [
  ['monthly_fee', 'Monthly fee', dollars(o.monthly_fee)],
  ...(o.annual_fee !== null ? [['annual_fee', 'Annual fee', dollars(o.annual_fee)] as Part] : []),
  ['fee_waiver', 'How to avoid it', o.fee_waiver ?? (o.monthly_fee === 0 ? 'No monthly fee to avoid' : null)],
  ['early_closure_fee', 'Early closure fee', dollars(o.early_closure_fee), o.early_closure_note],
  ['keep_open_days', 'Keep open for', days(o.keep_open_days)],
])
export const eligibilityFacts = (o: Offer) => build(o, [
  ['nationwide', 'Available in', o.nationwide ? 'Nationwide' : o.states.length ? o.states.join(', ') : null, o.geo_note],
  ['access', 'Who can use it', { public: 'Anyone who qualifies', targeted: 'Customers the institution selects', referral: 'People an existing customer refers' }[o.access] ?? null],
  ...(o.membership_note ? [['membership_note', 'Membership', o.membership_note] as Part] : []),
  ['new_customer_only', 'New customers only', yesNo(o.new_customer_only), o.eligibility_note],
  ['previous_bonus_note', 'If you had a bonus before', o.previous_bonus_note],
  ...(o.household_note ? [['household_note', 'Household limit', o.household_note] as Part] : []),
  ['online_opening', 'Open online', yesNo(o.online_opening)],
  ['inquiry', 'Credit check', o.inquiry === 'unknown' ? null : { none: 'None', soft: 'Soft inquiry', hard: 'Hard inquiry' }[o.inquiry]],
  ['chexsystems', 'ChexSystems', o.chexsystems === 'unknown' ? null : o.chexsystems === 'yes' ? 'Checked' : 'Not checked', o.chex_note],
  ['promo_code', 'Promo code', o.promo_code ?? null],
])

export function checklist(o: Offer): { label: string; kind: 'direct_deposit' | 'balance' | 'transactions' | 'spend' | 'other'; target: number | null }[] {
  const out: ReturnType<typeof checklist> = []
  if (o.promo_code) out.push({ label: `Apply promo code ${o.promo_code} when you open the account`, kind: 'other', target: null })
  if (o.min_opening_deposit) out.push({ label: `Make an opening deposit of at least ${money(o.min_opening_deposit)}`, kind: 'other', target: o.min_opening_deposit })
  if (o.direct_deposit_required) out.push({ label: o.direct_deposit_amount ? `Receive direct deposits totaling ${money(o.direct_deposit_amount)} or more` : 'Receive a qualifying direct deposit', kind: 'direct_deposit', target: o.direct_deposit_amount })
  if (o.required_balance) out.push({ label: `Keep a balance of ${money(o.required_balance)}${o.balance_hold_days ? ` for ${o.balance_hold_days} days` : ''}`, kind: 'balance', target: o.required_balance })
  if (o.spend_amount) out.push({ label: `Spend ${money(o.spend_amount)} on purchases`, kind: 'spend', target: o.spend_amount })
  if (o.required_transactions) out.push({ label: `Complete ${o.required_transactions} qualifying transactions`, kind: 'transactions', target: o.required_transactions })
  return out
}
export const headline = (o: Offer) => `${bonusText(o)} ${o.institution_name} bonus`
export const freshness = (o: Pick<Offer, 'last_verified_at' | 'verification'>) =>
  `${o.verification === 'verified' ? 'Verified' : 'Last reviewed'} ${shortDate(o.last_verified_at)}`
