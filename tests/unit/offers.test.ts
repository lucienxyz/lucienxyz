import { describe, expect, it } from 'vitest'
import { annualizedReturn, applyFilters, EMPTY_FILTERS, effortLabel, effortScore, estimateNet, matchOffer, parseFilters, serializeFilters, sortOffers, type OfferCore } from '@/supabase/functions/_shared/offers.ts'

const offer = (o: Partial<OfferCore> = {}): OfferCore => ({
  id: 'a', slug: 'a', name: 'Checking', institution_name: 'Test Bank', category_id: 'personal-checking', extra_categories: [], access: 'public', promo_apy: null, is_business: false,
  bonus_amount: 300, bonus_type: 'cash', bonus_cash_value: null, min_opening_deposit: 0, direct_deposit_required: false, direct_deposit_amount: null, required_balance: 0,
  balance_hold_days: null, spend_amount: null, required_transactions: null, qualification_days: 90, payout_days: 15, keep_open_days: null, monthly_fee: 0, annual_fee: null,
  nationwide: true, states: [], inquiry: 'none', online_opening: true, expires_on: null, published_at: '2026-12-01T00:00:00Z', ...o,
} as OfferCore)

describe('filters', () => {
  it('round-trips through the address bar', () => {
    const q = 'q=chase&cat=business-checking%2Cpersonal-checking&for=business&state=TX&nodd=1&nofee=1&minbonus=200&maxdep=0&sort=net'
    expect(serializeFilters(parseFilters(new URLSearchParams(q)))).toBe(q)
  })
  it('ignores malformed input', () => {
    expect(parseFilters(new URLSearchParams('state=Texas&minbonus=-5&maxdays=abc&sort=constructor&for=x&cat=<script>'))).toEqual(EMPTY_FILTERS)
  })
  it('finds an offer under every category it belongs to, once', () => {
    const o = offer({ extra_categories: ['credit-union', 'referral'] })
    expect(applyFilters([o], { ...EMPTY_FILTERS, categories: ['credit-union', 'personal-checking'] }).matches).toHaveLength(1)
    expect(matchOffer(o, { ...EMPTY_FILTERS, categories: ['brokerage'] })).toBe('no')
  })
  it('filters by reward type and by who can use an offer', () => {
    expect(matchOffer(offer({ bonus_type: 'miles' }), { ...EMPTY_FILTERS, rewards: ['points'] })).toBe('yes')
    expect(matchOffer(offer({ bonus_type: 'stock' }), { ...EMPTY_FILTERS, rewards: ['cash', 'rate'] })).toBe('no')
    for (const access of ['targeted', 'referral']) expect(matchOffer(offer({ access }), { ...EMPTY_FILTERS, openToAll: true })).toBe('no')
    const q = 'reward=points%2Crate&open=1'
    expect(serializeFilters(parseFilters(new URLSearchParams(q)))).toBe(q)
  })
  it('never counts a promotional rate as a cash bonus', () => {
    const rate = offer({ bonus_type: 'apy', bonus_amount: null, promo_apy: 4.5 })
    expect(matchOffer(rate, { ...EMPTY_FILTERS, minBonus: 100 })).toBe('no')
    expect(estimateNet(rate)).toBeNull()
  })
  it('separates unknown from no', () => {
    const f = { ...EMPTY_FILTERS, noDirectDeposit: true }
    expect(matchOffer(offer(), f)).toBe('yes')
    expect(matchOffer(offer({ direct_deposit_required: true }), f)).toBe('no')
    expect(matchOffer(offer({ direct_deposit_required: null }), f)).toBe('unknown')
  })
  it('lets a definite mismatch win over an unknown', () => {
    expect(matchOffer(offer({ direct_deposit_required: null, monthly_fee: 12 }), { ...EMPTY_FILTERS, noDirectDeposit: true, noFee: true })).toBe('no')
  })
  it('handles state availability', () => {
    const f = { ...EMPTY_FILTERS, state: 'TX' }
    expect(matchOffer(offer(), f)).toBe('yes')
    expect(matchOffer(offer({ nationwide: false, states: ['TX'] }), f)).toBe('yes')
    expect(matchOffer(offer({ nationwide: false, states: ['CA'] }), f)).toBe('no')
    expect(matchOffer(offer({ nationwide: null }), f)).toBe('unknown')
  })
  it('combines filters and keeps unconfirmed offers apart', () => {
    const r = applyFilters([offer(), offer({ id: 'b', inquiry: 'unknown' }), offer({ id: 'c', bonus_amount: 50 })], { ...EMPTY_FILTERS, noHardPull: true, minBonus: 100 })
    expect(r.matches.map((o) => o.id)).toEqual(['a'])
    expect(r.unconfirmed.map((o) => o.id)).toEqual(['b'])
  })
})

describe('estimates', () => {
  it('subtracts fees for the whole commitment and the cost of idle cash', () => {
    const n = estimateNet(offer({ monthly_fee: 10, required_balance: 10_000, balance_hold_days: 365, qualification_days: 90, payout_days: 0 }))!
    expect(n).toMatchObject({ months: 13, fees: 130, opportunity: 400, net: -230 })
  })
  it('gives no net value when a large balance has no stated holding time', () => {
    const big = { bonus_amount: 3000, required_balance: 500_000, balance_hold_days: null, qualification_days: null }
    expect(estimateNet(offer(big))).toBeNull()
    expect(estimateNet(offer({ ...big, balance_hold_days: 90 }))!.net).toBeLessThan(0)
    expect(estimateNet(offer({ ...big, required_balance: 500 }))).not.toBeNull()
  })
  it('works out a yearly return only when money is tied up for a known time', () => {
    expect(annualizedReturn(offer({ bonus_amount: 200, required_balance: 10_000, balance_hold_days: 73 }))).toBe(10)
    expect(annualizedReturn(offer({ required_balance: 0 }))).toBeNull()
    expect(annualizedReturn(offer({ required_balance: 10_000, balance_hold_days: null }))).toBeNull()
  })
  it('gives no dollar estimate for points without a stated value', () => {
    expect(estimateNet(offer({ bonus_type: 'points', bonus_amount: 60000 }))).toBeNull()
    expect(estimateNet(offer({ bonus_type: 'points', bonus_amount: 60000, bonus_cash_value: 600 }))?.value).toBe(600)
  })
  it('never rewards missing information with a lower effort score', () => {
    expect(effortScore(offer({ direct_deposit_required: null, required_balance: null, min_opening_deposit: null }))).toBeGreaterThan(effortScore(offer()))
  })
  it('rates a $250,000 balance as harder than a paycheck', () => {
    expect(effortScore(offer({ required_balance: 250_000 }))).toBeGreaterThanOrEqual(50)
    expect(effortScore(offer({ direct_deposit_required: true, direct_deposit_amount: 1000 }))).toBeLessThan(50)
  })
  it('does not call $4,000 of card spending easy', () => {
    expect(effortLabel(offer({ min_opening_deposit: 0, spend_amount: 4000 }))).toBe('Moderate')
    expect(effortLabel(offer({ min_opening_deposit: 0, spend_amount: 500 }))).toBe('Easy')
  })
  it('sorts by each key', () => {
    const list = [offer({ id: 'a', bonus_amount: 100, expires_on: null }), offer({ id: 'b', bonus_amount: 500, expires_on: '2027-02-01' }), offer({ id: 'c', bonus_amount: 300, expires_on: '2027-01-01' })]
    expect(sortOffers(list, 'bonus').map((o) => o.id)).toEqual(['b', 'c', 'a'])
    expect(sortOffers(list, 'expiring').map((o) => o.id)).toEqual(['c', 'b', 'a'])
  })
})
