import { describe, expect, it } from 'vitest'
import { checkStored, crawlDelay, diffFacts, extractFacts, findCandidates, findDates, htmlToText, isPublicHttps, robotsAllows } from '@/supabase/functions/_shared/extract.ts'

const page = `<html><head><style>.x{}</style><script>var bonus="$9,999"</script></head><body>
<h1>Earn a $300 bonus<sup>1</sup></h1><p>Open a new checking account and receive direct deposits totaling $1,000 or more within 90 days.</p>
<p>The $15 monthly service fee can be waived.</p><p>Offer expires January 27, 2027. Use promo code: SAVE300.</p><p>Available to residents of Ohio and Texas.</p></body></html>`

describe('reading a promotion page', () => {
  const text = htmlToText(page), facts = extractFacts(text)
  it('drops scripts, styles and footnote marks', () => { expect(text).not.toMatch(/9,999|\.x/); expect(text).toContain('Earn a $300 bonus') })
  it('sorts amounts by what they mean', () => expect(facts).toMatchObject({ bonuses: [300], deposits: [1000], fees: [15] }))
  it('finds dates, codes and states', () => expect(facts).toMatchObject({ dates: ['2027-01-27'], promoCodes: ['SAVE300'], states: ['OH', 'TX'], ended: false }))
  it('reads a date with stray space before the comma', () => expect(findDates('Offer expires December 31 , 2026.')).toEqual(['2026-12-31']))
  it('reads several date formats and rejects impossible ones', () => expect(findDates('Jan. 5, 2027, 2/29/2027, 03/01/27 and March 3rd, 2027')).toEqual(['2027-01-05', '2027-03-01', '2027-03-03']))
  it('supports matching terms', () => expect(checkStored({ bonus_amount: 300, bonus_type: 'cash', expires_on: '2027-01-27' }, facts, text)).toEqual({ supported: true, problems: [] }))
  it('flags a changed amount or date', () => {
    expect(checkStored({ bonus_amount: 400, bonus_type: 'cash', expires_on: '2027-03-01' }, facts, text).problems).toHaveLength(2)
    expect(checkStored({ bonus_amount: 30, bonus_type: 'cash', expires_on: null }, facts, text).supported).toBe(false)
  })
  it('checks a promotional rate', () => {
    const t = 'Earn 4.50% APY for six months.'
    expect(checkStored({ bonus_amount: null, bonus_type: 'apy', promo_apy: 4.5, expires_on: null }, extractFacts(t), t).supported).toBe(true)
    expect(checkStored({ bonus_amount: null, bonus_type: 'apy', promo_apy: 4.6, expires_on: null }, extractFacts(t), t).supported).toBe(false)
  })
  it('notices an ended offer', () => {
    const ended = extractFacts('This offer has ended. See our other accounts.')
    expect(checkStored({ bonus_amount: null, bonus_type: 'cash', expires_on: null }, ended, '').supported).toBe(false)
  })
  it('reports what changed between readings', () => {
    const later = extractFacts(htmlToText(page.replace('$300', '$400').replace('$15', '$12')))
    expect(diffFacts(facts, later).map((c) => c.field)).toEqual(['bonus amounts', 'fees'])
  })
})
describe('discovery', () => {
  it('keeps same-site links with a plausible amount', () => {
    const html = `<a href="/offers/checking">Earn a $400 bonus with a new checking account</a><a href="https://other.example.org/x">Get a $500 bonus checking account</a>
      <a href="/about">About us</a><a href="http://bank.example.com/y">Earn $200 bonus checking</a>`
    expect(findCandidates(html, 'https://www.bank.example.com/offers')).toEqual([{ title: 'Earn a $400 bonus with a new checking account', url: 'https://www.bank.example.com/offers/checking', amount: 400 }])
  })
})
describe('good manners and safety', () => {
  it('follows robots.txt', () => {
    const r = 'User-agent: *\nDisallow: /private\nAllow: /private/offers\n\nUser-agent: BadBot\nDisallow: /'
    expect(robotsAllows(r, '/offers', 'ChurnLedgerBot')).toBe(true)
    expect(robotsAllows(r, '/private/x', 'ChurnLedgerBot')).toBe(false)
    expect(robotsAllows(r, '/private/offers', 'ChurnLedgerBot')).toBe(true)
    expect(robotsAllows('User-agent: ChurnLedgerBot\nDisallow: /', '/offers', 'ChurnLedgerBot')).toBe(false)
    expect(robotsAllows('User-agent: *\nDisallow: /*.pdf$', '/terms.pdf', 'ChurnLedgerBot')).toBe(false)
  })
  it('reads the pause a site asks for', () => {
    expect(crawlDelay('User-agent: *\nCrawl-delay: 600\n', 'ChurnLedgerBot')).toBe(600)
    expect(crawlDelay('User-agent: BadBot\nCrawl-delay: 50\n\nUser-agent: *\nDisallow: /x', 'ChurnLedgerBot')).toBe(0)
    expect(crawlDelay('User-agent: *\nCrawl-delay: 5\n\nUser-agent: ChurnLedgerBot\nCrawl-delay: 20', 'ChurnLedgerBot')).toBe(20)
  })
  it('refuses addresses that are not public https sites', () => {
    for (const u of ['http://bank.com', 'https://localhost/x', 'https://127.0.0.1', 'https://169.254.169.254/latest', 'https://[::1]/', 'https://db.internal', 'https://user@bank.com', 'https://bank.com:8443', 'nope']) expect(isPublicHttps(u), u).toBe(false)
    expect(isPublicHttps('https://www.bank.com/offers')).toBe(true)
  })
})
