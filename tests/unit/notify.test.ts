import { describe, expect, it } from 'vitest'
import { buildNotifications, renderDigest, type UserContext } from '@/supabase/functions/_shared/notify.ts'

const prefs = { user_id: 'u', email_enabled: true, new_offers: true, state_offers: true, saved_filter_matches: true, expiring: true, deadlines: true, payouts: true, eligibility: true }
const offer = { id: 'o1', slug: 'o1', name: 'Checking bonus', institution_name: 'Test Bank', category_id: 'personal-checking', is_business: false, bonus_amount: 300, bonus_type: 'cash', bonus_cash_value: null, nationwide: true, states: [], expires_on: '2027-01-02' } as never
const user = (o: Partial<UserContext> = {}): UserContext => ({ prefs, state: 'TX', savedOfferIds: [], filters: [], tracked: [], ...o })
const tracked = (o: object) => ({ id: 't1', title: 'My account', status: 'opened', deadline_on: null, expected_payout_on: null, next_eligible_on: null, ...o })
const kinds = (u: UserContext, fresh: never[] = []) => buildNotifications(u, [offer], fresh, '2026-12-27').map((n) => n.kind)

describe('alerts', () => {
  it('announces an offer once even when several reasons match', () => expect(kinds(user({ filters: [{ id: 'f', name: 'Big', query: 'minbonus=200', notify: true }] }), [offer])).toEqual(['filter_match']))
  it('respects every switch', () => {
    const off = Object.fromEntries(Object.entries(prefs).map(([k, v]) => [k, typeof v === 'boolean' ? false : v])) as unknown as UserContext['prefs']
    expect(kinds(user({ prefs: off, savedOfferIds: ['o1'], tracked: [tracked({ deadline_on: '2026-12-28' })] }), [offer])).toEqual([])
  })
  it('warns about saved offers that end soon', () => expect(kinds(user({ savedOfferIds: ['o1'] }))).toEqual(['expiring']))
  it('reminds at 21, 7 and 1 days, once per mark', () => {
    const key = (d: string) => buildNotifications(user({ tracked: [tracked({ deadline_on: d })] }), [], [], '2026-12-27')[0]?.dedupe_key
    expect(key('2027-02-27')).toBeUndefined(); expect(key('2027-01-10')).toMatch(/:21$/); expect(key('2027-01-02')).toMatch(/:7$/); expect(key('2026-12-28')).toMatch(/:1$/); expect(key('2026-12-20')).toBeUndefined()
  })
  it('covers payouts and repeat eligibility', () => expect(kinds(user({ tracked: [tracked({ status: 'awaiting_bonus', expected_payout_on: '2026-12-27' }), tracked({ id: 't2', status: 'closed', next_eligible_on: '2026-12-01' })] }))).toEqual(['payout', 'eligibility']))
  it('escapes content in email and offers a way out', () => {
    const m = renderDigest([{ title: '<b>x</b>', body: '&', path: '/a' }], 'https://site.example', 'tok')
    expect(m.html).not.toContain('<b>x'); expect(m.text).toContain('https://site.example/unsubscribe?token=tok')
  })
})
