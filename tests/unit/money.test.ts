import { describe, expect, it } from 'vitest'
import { calculate } from '@/lib/calculator'
import { toCsv } from '@/lib/csv'
import { addMonths, money, slugify } from '@/lib/format'
import { monthly, planDates, safeNext, summarize, sumOf, yearly } from '@/lib/ledger'
import { renderMarkdown } from '@/lib/markdown'
import { allRows } from '@/supabase/functions/_shared/pages.ts'

const base = { bonus: 300, deposit: 0, holdDays: 90, monthlyFee: 0, feeMonths: 0, otherFees: 0, benchmarkApy: 0, accountApy: 0, taxRate: 0 }
describe('calculator', () => {
  it('returns the bonus when nothing is deducted', () => expect(calculate(base)).toMatchObject({ netProfit: 300, annualizedReturn: null }))
  it('adds up exactly', () => {
    const r = calculate({ ...base, deposit: 10_000, holdDays: 365, monthlyFee: 12, feeMonths: 6, otherFees: 5, benchmarkApy: 4, accountApy: 1, taxRate: 20 })
    expect(r.fees).toBe(77); expect(r.tax).toBeCloseTo(60); expect(r.opportunityCost).toBeCloseTo(240)
    expect(r.netProfit).toBeCloseTo(300 - 77 - 60 - 240)
  })
  it('annualizes over the holding period', () => expect(calculate({ ...base, deposit: 10_000, holdDays: 73 }).annualizedReturn).toBeCloseTo(15))
})
describe('ledger', () => {
  const e = (kind: string, amount: number | null, occurred_on: string, tracked_id = 't') => ({ kind, amount, occurred_on, tracked_id }) as never
  it('sums without floating point drift', () => expect(sumOf(Array.from({ length: 10 }, () => e('bonus', 0.1, '2026-01-01')), 'bonus')).toBe(1))
  it('separates earned, pending and upcoming', () => {
    const t = (id: string, status: string, expected_bonus: number, expected_payout_on: string | null) => ({ id, status, expected_bonus, expected_payout_on }) as never
    const s = summarize([t('a', 'bonus_received', 300, null), t('b', 'awaiting_bonus', 400, '2027-01-10'), t('c', 'in_progress', 200, '2027-06-01'), t('d', 'interested', 999, null)],
      [e('bonus', 300, '2026-12-05', 'a'), e('fee', 12.5, '2026-11-05', 'a'), e('bonus', 100, '2025-03-01', 'b')], '2026-12-27')
    expect(s).toEqual({ earned: 400, fees: 12.5, net: 387.5, pending: 500, active: 2, upcoming: 300, upcomingCount: 1, thisMonth: 300, thisYear: 300 })
  })
  it('groups by month and year', () => {
    const list = [e('bonus', 300, '2026-12-31'), e('bonus', 50, '2026-01-01'), e('fee', 10, '2025-12-31')]
    const m = monthly(list, '2026-12-27')
    expect(m).toHaveLength(12); expect(m[0]).toMatchObject({ key: '2026-01', bonus: 50 }); expect(m[11].bonus).toBe(300)
    expect(yearly(list)).toEqual([{ year: '2026', bonus: 350, fees: 0, net: 350 }, { year: '2025', bonus: 0, fees: 10, net: -10 }])
  })
  it('suggests dates only from known terms', () => {
    expect(planDates('2026-12-01', { qualification_days: 90, payout_days: 15, keep_open_days: 180 })).toEqual({ deadline_on: '2027-03-01', expected_payout_on: '2027-03-16', keep_open_until: '2027-05-30' })
    expect(planDates('2026-12-01', { qualification_days: null, payout_days: 15, keep_open_days: null })).toEqual({ deadline_on: null, expected_payout_on: null, keep_open_until: null })
  })
  it('clamps month ends', () => { expect(addMonths('2027-01-31', 1)).toBe('2027-02-28'); expect(addMonths('2026-12-15', 24)).toBe('2028-12-15') })
})
describe('safety', () => {
  it('defuses spreadsheet formulas', () => expect(toCsv([['=HYPERLINK("x")', 'a"b', 5, null]])).toBe(`"'=HYPERLINK(""x"")","a""b",5,`))
  it('only returns to pages on this site', () => { for (const x of ['//evil.com', 'https://evil.com', '/\\evil.com', '/a b', null]) expect(safeNext(x)).toBe('/dashboard'); expect(safeNext('/offers?x=1')).toBe('/offers?x=1') })
  it('strips scripts from guides', () => {
    const html = renderMarkdown('<img src=x onerror=alert(1)>\n\n[a](javascript:alert(1)) [b](/guides/x) [c](//evil.com)')
    expect(html).not.toMatch(/<img|href="javascript|href="\/\/evil/); expect(html).toContain('href="/guides/x"')
  })
  it('formats money and addresses', () => { expect(money(-1429)).toBe('−$1,429'); expect(money(12.5)).toBe('$12.50'); expect(money(null)).toBe('Unknown'); expect(slugify('A+ FCU: $250 Bonus!')).toBe('a-fcu-250-bonus') })
  it('reads past the 1,000 row limit', async () => {
    const data = Array.from({ length: 2300 }, (_, i) => i)
    expect(await allRows(async (a, b) => ({ data: data.slice(a, b + 1), error: null }))).toHaveLength(2300)
  })
})
