import { createServer, type Server } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { functionsUrl, member, service } from './helpers'

// Runs the real chain: admin RPC, pg_net, edge function, fixture pages, database.
const BANK = '00000000-0000-4000-8000-000000000001', host = 'crawl.example.com'
const filler = '<p>Read these terms before you apply. Accounts are subject to approval and other conditions may apply. </p>'.repeat(6)
const terms = (amount: string, date = 'March 31, 2027') => `<html><body><h1>Earn a $${amount} bonus</h1><p>Receive direct deposits totaling $1,000 or more within 90 days.</p><p>Offer expires ${date}.</p>${filler}</body></html>`
const pages: Record<string, { status?: number; body?: string }> = {}
const agents: string[] = []
type Member = Awaited<ReturnType<typeof member>>
const extra: Member[] = []
let server: Server, admin: Member, second: Member, runs = 0

async function run(job: string) {
  const since = (await service.from('job_runs').select('id').order('id', { ascending: false }).limit(1)).data?.[0]?.id ?? 0
  // Each administrator may start ten jobs in ten minutes, so take turns.
  const { error } = await (runs++ < 9 ? admin : second).db.rpc('admin_run_job', { p_job: job })
  if (error) throw new Error(error.message)
  for (let i = 0; i < 100; i++) {
    const { data } = await service.from('job_runs').select('*').eq('job', job).gt('id', since).neq('status', 'running').limit(1)
    if (data?.[0]) return data[0]
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error(`${job} did not finish`)
}
const slugs = ['same', 'changed', 'gone', 'refused', 'robots']
const ids: Record<string, string> = {}
const due = () => service.from('offer_sources').update({ next_check_at: '2026-01-01' }).in('offer_id', Object.values(ids))
const get = async (slug: string) => (await service.from('offers').select('*').eq('id', ids[slug]).single()).data!
const queued = async (slug: string) => (await service.from('review_queue').select('kind,status,payload').eq('offer_id', ids[slug])).data!

beforeAll(async () => {
  const up = await fetch(`${functionsUrl}/jobs`, { method: 'POST' })
  if (up.status !== 401) throw new Error(`The jobs function is not running (${up.status}). See docs/SETUP.md.`)
  server = createServer((req, res) => {
    agents.push(req.headers['user-agent'] ?? '')
    const p = pages[req.url!] ?? { status: 404 }
    res.writeHead(p.status ?? 200, { 'content-type': 'text/html' }).end(p.body ?? '')
  }).listen(4999, '0.0.0.0')
  admin = await member('admin'); second = await member('admin')
  // Only this file's pages should be due.
  await service.from('offer_sources').update({ next_check_at: '2099-01-01' }).neq('url', '')
  pages[`/${host}/robots.txt`] = { body: 'User-agent: *\nDisallow: /robots' }
  pages[`/${host}/same`] = { body: terms('300') }
  pages[`/${host}/changed`] = { body: terms('400') }
  pages[`/${host}/refused`] = { status: 403 }
  pages[`/${host}/robots`] = { body: terms('300') }
  for (const s of slugs) {
    const { data, error } = await service.from('offers').insert({ slug: `crawl-${s}-${Date.now()}`, institution_id: BANK, category_id: 'personal-checking', name: `Crawl ${s}`, status: 'active', bonus_amount: 300, expires_on: '2027-03-31', official_url: `https://${host}/${s}`, verification: 'verified', last_verified_at: '2026-12-01T00:00:00Z' }).select('id').single()
    if (error) throw error
    ids[s] = data.id
    await service.from('offer_sources').insert({ offer_id: data.id, url: `https://${host}/${s}`, kind: 'official' })
  }
})
// Removes only the rows this file created.
afterAll(async () => {
  server?.close()
  await service.from('offers').delete().in('id', Object.values(ids))
  await service.from('offer_sources').delete().like('url', `https://${host}%`)
  await service.from('review_queue').delete().like('dedupe_key', `%${host}%`)
  for (const m of [admin, second, ...extra]) if (m) await service.auth.admin.deleteUser(m.id)
})

describe('verification job', () => {
  it('rejects callers without the shared secret', async () => {
    for (const secret of ['', 'x'.repeat(64)]) expect((await fetch(`${functionsUrl}/jobs`, { method: 'POST', headers: { 'x-cron-secret': secret }, body: '{"job":"email"}' })).status).toBe(401)
  })
  it('checks each page and handles every outcome', async () => {
    const r = await run('verify')
    expect(r).toMatchObject({ status: 'ok', trigger: 'manual', stats: { checked: 5, unchanged: 1, changed: 1, broken: 1, blocked: 2 } })
    expect(agents.every((a) => a.includes('ChurnLedgerBot'))).toBe(true)
  })
  it('refreshes the date when the page still supports the terms', async () => expect(Date.parse((await get('same')).last_verified_at!)).toBeGreaterThan(Date.now() - 60_000))
  it('queues a changed amount for review and leaves the offer alone', async () => {
    expect(await get('changed')).toMatchObject({ bonus_amount: 300, status: 'active', last_verified_at: '2026-12-01T00:00:00+00:00' })
    const q = await queued('changed')
    expect(q).toHaveLength(1)
    expect(q[0]).toMatchObject({ kind: 'changed', status: 'pending' })
    expect(JSON.stringify(q[0].payload)).toContain('300')
  })
  it('waits for a second failure before calling a link broken', async () => {
    expect((await get('gone')).link_ok).toBeNull()
    expect(await queued('gone')).toEqual([])
    await due()
    await run('verify')
    expect((await get('gone')).link_ok).toBe(false)
    expect((await queued('gone')).map((q) => q.kind)).toEqual(['broken_link'])
  })
  it('does not queue the same change twice', async () => expect(await queued('changed')).toHaveLength(1))
  it('asks a person after a site refuses three times, and never verifies it', async () => {
    await due()
    await run('verify')
    expect((await queued('refused')).map((q) => q.kind)).toEqual(['blocked'])
    expect((await get('refused')).last_verified_at).toBe('2026-12-01T00:00:00+00:00')
  })
  it('stays out of pages that robots.txt closes', async () => {
    const { data } = await service.from('verification_checks').select('outcome,http_status').eq('offer_id', ids.robots).limit(1)
    expect(data![0]).toEqual({ outcome: 'blocked', http_status: null })
  })
  it('marks an offer whose terms no longer match, without changing the terms', async () => {
    expect(await get('changed')).toMatchObject({ needs_review: true, bonus_amount: 300 })
    expect(await get('same')).toMatchObject({ needs_review: false })
    expect((await queued('changed'))[0].payload).toMatchObject({ facts: { bonuses: [400] } })
  })
  it('takes an offer down once its page has been missing three times', async () => {
    await due()
    await run('verify')
    expect((await get('gone')).status).toBe('expired')
  })
  it('waits for a second ended notice before taking an offer down', async () => {
    pages[`/${host}/same`] = { body: `<p>This offer has ended.</p>${filler}` }
    await due()
    await run('verify')
    expect((await queued('same')).map((q) => q.kind)).toEqual(['expired'])
    expect(await get('same')).toMatchObject({ status: 'active', needs_review: true })
    await due()
    await run('verify')
    expect((await get('same')).status).toBe('expired')
  })
})

describe('discovery job', () => {
  it('queues new promotions and never publishes them', async () => {
    pages[`/${host}/promos`] = { body: '<a href="/new-one">Earn a $425 bonus with new checking</a><a href="/same">Earn a $300 bonus with checking</a><a href="/help">Help</a>' }
    await service.from('offer_sources').insert({ url: `https://${host}/promos`, kind: 'discovery', institution_id: BANK })
    const before = (await service.from('offers').select('id', { count: 'exact', head: true })).count
    expect(await run('discover')).toMatchObject({ status: 'ok', stats: { candidates: 2, known: 1, queued: 1 } })
    const { data } = await service.from('review_queue').select('kind,payload').like('dedupe_key', `new:https://${host}%`)
    expect(data).toHaveLength(1)
    expect(data![0]).toMatchObject({ kind: 'new_offer', payload: { amount: 425, url: `https://${host}/new-one`, institution_id: BANK } })
    expect((await service.from('offers').select('id', { count: 'exact', head: true })).count).toBe(before)
  })
  it('reads feeds and site maps, and files a changed amount against the listed offer', async () => {
    pages[`/${host}/feed`] = { body: `<rss><item><title>Example National Bank $950 Business Checking Bonus</title><link>https://${host}/post</link></item><item><title>Example National Bank $300 Checking Bonus</title><link>https://${host}/post2</link></item></rss>` }
    pages[`/${host}/sitemap.xml`] = { body: `<urlset><url><loc>https://${host}/hidden-bonus</loc></url><url><loc>https://${host}/about</loc></url></urlset>` }
    pages[`/${host}/hidden-bonus`] = { body: `<h1>Savings bonus</h1><p>Earn a $175 bonus with a new savings account.</p>${filler}` }
    await service.from('offer_sources').insert([{ url: `https://${host}/feed`, kind: 'feed', collector: 'feed' }, { url: `https://${host}/sitemap.xml`, kind: 'discovery', collector: 'sitemap', institution_id: BANK }])
    expect(await run('discover')).toMatchObject({ status: 'ok', stats: { checked: 2, raised: 1, known: 1, opened: 1 } })
    const { data } = await service.from('review_queue').select('kind,offer_id,payload').or(`dedupe_key.like.new:https://${host}/hidden%,dedupe_key.like.moved:%`).order('id')
    expect(data).toHaveLength(2)
    expect(data!.find((q) => q.kind === 'changed')).toMatchObject({ offer_id: '00000000-0000-4000-9000-000000000002', payload: { amount: 950, listed: 750 } })
    expect(data!.find((q) => q.kind === 'new_offer')).toMatchObject({ payload: { amount: 175, category: 'savings' } })
    await service.from('review_queue').delete().like('dedupe_key', 'moved:%')
  })
})
describe('daily housekeeping', () => {
  it('expires ended offers and reports overdue checks and likely duplicates', async () => {
    const base = { institution_id: BANK, category_id: 'personal-checking', bonus_amount: 111, official_url: `https://${host}/twin`, verification: 'verified' as const, status: 'active' as const }
    const { data, error } = await service.from('offers').insert([
      { ...base, slug: `crawl-twin-a-${Date.now()}`, name: 'Twin A', last_verified_at: '2026-01-01T00:00:00Z' }, { ...base, slug: `crawl-twin-b-${Date.now()}`, name: 'Twin B', last_verified_at: new Date().toISOString() },
      { ...base, slug: `crawl-over-${Date.now()}`, name: 'Over', bonus_amount: 112, expires_on: '2026-01-31', last_verified_at: new Date().toISOString() }]).select('id,name')
    if (error) throw error
    const id = Object.fromEntries(data.map((d) => [d.name, d.id]))
    Object.assign(ids, id)
    await run('maintenance')
    expect((await service.from('offers').select('status').eq('id', id.Over).single()).data).toEqual({ status: 'expired' })
    const q = (await service.from('review_queue').select('kind,offer_id').in('offer_id', Object.values(id))).data!
    expect(q.filter((x) => x.kind === 'duplicate')).toHaveLength(1)
    expect(q.filter((x) => x.kind === 'stale').map((x) => x.offer_id)).toEqual([id['Twin A']])
  })
  it('refuses a category that does not exist', async () => {
    expect((await service.from('offers').update({ extra_categories: ['nope'] }).eq('id', ids['Twin A'])).error?.code).toBe('23503')
  })
})

describe('alert jobs', () => {
  it('creates a reminder once, emails it once, and respects opting out', async () => {
    const [on, off] = await Promise.all([member(), member()])
    extra.push(on, off)
    await on.db.from('notification_preferences').update({ email_enabled: true }).eq('user_id', on.id)
    const soon = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10)
    for (const m of [on, off]) await m.db.from('tracked_offers').insert({ title: 'Reminder account', institution_name: 'Bank', status: 'opened', deadline_on: soon })
    await run('notify')
    await run('notify')
    for (const m of [on, off]) expect((await m.db.from('notifications').select('kind')).data).toEqual([{ kind: 'deadline' }])
    expect(await run('email')).toMatchObject({ status: 'ok', stats: { sent: 1 } })
    expect((await run('email')).stats).toEqual({})
    const inbox = async (to: string) => (await (await fetch(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)).json()).messages as { ID: string; Subject: string }[]
    const got = await inbox(on.email)
    expect(got).toHaveLength(1)
    expect(got[0].Subject).toContain('Reminder account')
    expect(await inbox(off.email)).toHaveLength(0)
    const full = await (await fetch(`http://127.0.0.1:54324/api/v1/message/${got[0].ID}`)).json()
    expect(full.Text).toMatch(/\/unsubscribe\?token=[0-9a-f-]{36}/)
  })
})
