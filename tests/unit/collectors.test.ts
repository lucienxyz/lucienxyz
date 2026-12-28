import { describe, expect, it } from 'vitest'
import { classify, COLLECTORS, institutionIn, pageLead, triage, type KnownOffer } from '@/supabase/functions/_shared/collectors.ts'

describe('classification', () => {
  it.each([
    ['Capital One 360 Checking $250 bonus', 'personal-checking'], ['Chase Business Complete Checking $500', 'business-checking'],
    ['Ink Business Preferred credit card 100,000 points', 'business-credit-card'], ['Chase Sapphire Preferred 75,000 points', 'personal-credit-card'],
    ['Webull 2% IRA transfer match', 'brokerage'], ['Coinbase: $100 new user bonus', 'crypto'], ['Refer a friend and you both get $50', 'referral'],
    ['BMW Bank High-Yield Savings Account: $1000 Bonus', 'high-yield-savings'], ['Savings account $200 bonus', 'savings'], ['$200 CD bonus', 'other'], ['Cash App $15 sign up', 'payment-app'],
  ])('%s is %s', (title, category) => expect(classify(title)).toBe(category))
})
describe('collectors', () => {
  it('reads a news feed and skips roundups, expired posts and foreign links', () => {
    const item = (t: string, l: string) => `<item><title><![CDATA[${t}]]></title><link>${l}</link></item>`
    const xml = `<rss>${item('Fifth Third Bank $450 New Checking Account Bonus', 'https://blog.example.org/a?utm=1')}${item('[Expired] Old Bank $300 Checking Bonus', 'https://blog.example.org/b')}${item('Best checking account bonuses of December', 'https://blog.example.org/c')}${item('Some Bank $200 Bonus', 'http://127.0.0.1/x')}</rss>`
    expect(COLLECTORS.feed(xml, 'https://blog.example.org/feed').leads).toEqual([{ title: 'Fifth Third Bank $450 New Checking Account Bonus', url: 'https://blog.example.org/a', amount: 450, category: 'personal-checking', secondhand: true }])
  })
  it('reads several offers from one page', () => {
    const html = '<h2>Earn a $300 checking bonus</h2><p>Direct deposit required.</p><h2>Our history</h2><p>Since 1901.</p><h3>Get $200 with a new savings account</h3>'
    expect(COLLECTORS.page(html, 'https://bank.example.com/offers').leads.map((l) => [l.amount, l.category])).toEqual([[300, 'personal-checking'], [200, 'savings']])
  })
  it('picks promotion pages of the same site from a site map', () => {
    const xml = ['https://www.bank.example.com/checking-bonus', 'https://www.bank.example.com/about', 'https://www.bank.example.com/blog/bonus-tips', 'https://other.example.net/bonus', 'https://www.bank.example.com/promo/2024-offer'].map((u) => `<url><loc>${u}</loc></url>`).join('')
    expect(COLLECTORS.sitemap(xml, 'https://bank.example.com/sitemap.xml').follow).toEqual(['https://www.bank.example.com/checking-bonus'])
  })
})
describe('promotion pages', () => {
  const html = (title: string, h1: string, body: string) => `<title>${title}</title><h1>${h1}</h1><p>${body}</p>`
  it('trusts the amount in the heading over others on the page', () => {
    expect(pageLead(html('Bank', 'Get a $200 checking bonus', 'Earn a $200 bonus. Savings customers can earn a $900 bonus.'), 'https://b.example.com/x')).toMatchObject({ amount: 200, category: 'personal-checking' })
  })
  it('ignores legal pages, small rewards and pages without a bonus', () => {
    expect(pageLead(html('Referral Agreement', 'Referral Agreement', 'Earn a $75 bonus.'), 'https://b.example.com/x')).toBeNull()
    expect(pageLead(html('New customers', 'Get a $15 bonus', 'Earn a $15 bonus.'), 'https://b.example.com/x')).toBeNull()
    expect(pageLead(html('Loans', 'Great loans', 'Borrow $5,000 today.'), 'https://b.example.com/x')).toBeNull()
  })
  it('uses the page title when the heading says nothing', () => {
    expect(pageLead(html('Refer a Friend', 'What our members say', 'You both get a $100 bonus.'), 'https://b.example.com/membership')).toMatchObject({ title: 'Refer a Friend', category: 'referral', amount: 100 })
  })
})
describe('triage', () => {
  const listed: KnownOffer = { id: 'o1', name: 'Checking', institution_id: 'i1', institution_name: 'Test Bank', bonus_amount: 300, tiers: [{ amount: 100 }], category_id: 'personal-checking', official_url: 'https://www.test.example.com/offer/' }
  const lead = (amount: number | null, category = 'personal-checking') => ({ title: 'x', url: 'https://news.example.org/post', amount, category, secondhand: true })
  it('recognises an offer or tier that is already listed', () => {
    expect(triage(lead(300), 'i1', [listed]).kind).toBe('known')
    expect(triage(lead(100), 'i1', [listed]).kind).toBe('known')
    expect(triage({ ...lead(300), url: 'https://www.test.example.com/offer', secondhand: false }, null, [listed]).kind).toBe('known')
  })
  it('notices a raised or lowered bonus', () => {
    expect(triage(lead(400), 'i1', [listed]).kind).toBe('raised')
    expect(triage(lead(200), 'i1', [listed]).kind).toBe('lowered')
  })
  it('knows a page that shows the listed amount among others', () => {
    expect(triage({ ...lead(1000), amounts: [300, 1000] }, 'i1', [listed]).kind).toBe('known')
  })
  it('does not call a far larger amount a raise', () => expect(triage(lead(1000), 'i1', [listed]).kind).toBe('new'))
  it('treats another product or bank as new', () => {
    expect(triage(lead(400, 'savings'), 'i1', [listed]).kind).toBe('new')
    expect(triage(lead(300), 'i2', [listed]).kind).toBe('new')
  })
  it('finds the institution named in a headline', () => {
    const list = [{ id: 'a', name: 'First Bank' }, { id: 'b', name: 'Bank of America' }, { id: 'c', name: 'Wells Fargo' }]
    expect(institutionIn('Wells Fargo $325 bonus', list)).toBe('c')
    expect(institutionIn('Unknown CU $100', list)).toBeNull()
  })
})
