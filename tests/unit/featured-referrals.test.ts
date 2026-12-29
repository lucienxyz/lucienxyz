import { expect, test, vi } from 'vitest'
import { featuredReferrals } from '@/lib/featured-referrals'

const date = '2026-12-01'
const offers = ['a', 'b', 'c', 'd', 'e'].map(slug => ({
  id: slug, slug, status: 'active' as const, expires_on: date, needs_review: false,
}))
const referral = async () => ({ kind: 'referral' })

test('only confirmed slugs appear, in owner order, up to four', async () => {
  expect(await featuredReferrals(offers, '', date, referral)).toEqual([])
  const result = await featuredReferrals(offers, ' b,a,b,c,d,e', date, referral)
  expect(result.map(o => o.slug)).toEqual(['b', 'a', 'c', 'd'])
})

test('omits stale, expired, inactive and non-referral placements without filling empty slots', async () => {
  const lookup = vi.fn(async (id: string) => id === 'c' ? { kind: 'affiliate' } : null)
  const rows = [{ ...offers[0], needs_review: true }, { ...offers[1], expires_on: '2026-11-30' }, ...offers.slice(2)]
  expect(await featuredReferrals(rows, 'a,b,c,d', date, lookup)).toEqual([])
  expect(lookup).toHaveBeenCalledTimes(2)
  expect(await featuredReferrals([{ ...offers[0], status: 'expired' }], 'a', date, referral)).toEqual([])
})
