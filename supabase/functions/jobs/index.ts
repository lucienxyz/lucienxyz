// Scheduled jobs: verify, discover, notify, email. Called by pg_cron with a vault-held secret.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  checkStored, crawlDelay, diffFacts, extractFacts, htmlToText, isPublicHttps, robotsAllows, type PageFacts,
} from '../_shared/extract.ts'
import { classify, COLLECTORS, institutionIn, triage, type KnownOffer, type Lead } from '../_shared/collectors.ts'
import { buildNotifications, renderDigest, type UserContext } from '../_shared/notify.ts'
import type { OfferCore } from '../_shared/offers.ts'
import { allRows } from '../_shared/pages.ts'

const SITE = (Deno.env.get('SITE_URL') ?? 'http://localhost:3000').replace(/\/$/, '')
const AGENT = 'ChurnLedgerBot'
const UA = `Mozilla/5.0 (compatible; ${AGENT}/1.0; +${SITE}/methodology)`
const MAX_BYTES = 1_500_000
// Local tests only: serve every host from one fixture server. Never set this in production.
const FIXTURES = Deno.env.get('CRAWL_FIXTURES_URL')
const HOST_DELAY_MS = FIXTURES ? 10 : 2_000
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

type Stats = Record<string, number>
const bump = (s: Stats, k: string, n = 1) => { s[k] = (s[k] ?? 0) + n }
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
function must<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message)
  return r.data as NonNullable<T>
}

interface Fetched { status: number; body: string; finalUrl: string; etag: string | null; modified: string | null }

/** Follows redirects itself so every hop is checked, and caps size and time. */
async function politeFetch(url: string, headers: Record<string, string> = {}): Promise<Fetched> {
  let next = url
  for (let hop = 0; hop < 6; hop++) {
    if (!isPublicHttps(next)) throw new Error('refused non-public URL')
    const u = new URL(next)
    const res = await fetch(FIXTURES ? `${FIXTURES}/${u.host}${u.pathname}${u.search}` : next, {
      redirect: 'manual', signal: AbortSignal.timeout(15_000),
      headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,application/xml;q=0.9', 'accept-language': 'en-US', ...headers },
    })
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      await res.body?.cancel()
      next = new URL(res.headers.get('location')!, next).href
      continue
    }
    let body = ''
    if (res.body) {
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
      for (let size = 0; size < MAX_BYTES;) {
        const { done, value } = await reader.read()
        if (done) break
        body += value; size += value.length
      }
      await reader.cancel().catch(() => {})
    }
    return { status: res.status, body, finalUrl: next, etag: res.headers.get('etag'), modified: res.headers.get('last-modified') }
  }
  throw new Error('too many redirects')
}

class Crawler {
  private robots = new Map<string, string>()
  private last = new Map<string, number>()
  private pages = new Map<string, number>()
  private delay(host: string) { return FIXTURES ? HOST_DELAY_MS : Math.max(HOST_DELAY_MS, crawlDelay(this.robots.get(host) ?? '', AGENT) * 1000) }
  private async wait(host: string) {
    const since = Date.now() - (this.last.get(host) ?? 0), pause = Math.min(this.delay(host), 15_000)
    if (since < pause) await sleep(pause - since)
    this.last.set(host, Date.now())
  }
  /** A site that asks for a longer pause than a run can wait gets one page per run; the rest stay due. */
  spent(raw: string) { const h = new URL(raw).host; return this.delay(h) > 15_000 && (this.pages.get(h) ?? 0) > 0 }
  async allowed(raw: string): Promise<boolean> {
    const u = new URL(raw)
    if (!this.robots.has(u.host)) {
      await this.wait(u.host)
      const r = await politeFetch(`${u.origin}/robots.txt`).catch(() => null)
      // RFC 9309: a missing file allows crawling, an unreachable one does not.
      this.robots.set(u.host, !r || r.status >= 500 ? 'User-agent: *\nDisallow: /' : r.status === 200 ? r.body : '')
    }
    return robotsAllows(this.robots.get(u.host)!, u.pathname + u.search, AGENT)
  }
  async get(raw: string, headers?: Record<string, string>) {
    const host = new URL(raw).host
    await this.wait(host)
    this.pages.set(host, (this.pages.get(host) ?? 0) + 1)
    // One retry for a dropped connection or a server hiccup. Refusals are never retried.
    const first = await politeFetch(raw, headers).catch((e) => e as Error)
    if (!(first instanceof Error) && first.status < 500) return first
    if (this.spent(raw)) { if (first instanceof Error) throw first; return first }
    await sleep(HOST_DELAY_MS)
    return politeFetch(raw, headers)
  }
}

interface Source {
  id: string; offer_id: string | null; institution_id: string | null; url: string; kind: string; interval_hours: number
  etag: string | null; last_modified: string | null; facts: PageFacts | null; consecutive_failures: number; collector: string; seen: string[]
  offers: { id: string; name: string; status: string; bonus_amount: number | null; bonus_type: string; promo_apy: number | null; expires_on: string | null; verification: string } | null
}

async function queue(row: Record<string, unknown>, stats: Stats) {
  const { error, count } = await db.from('review_queue').upsert(row, { onConflict: 'dedupe_key', ignoreDuplicates: true, count: 'exact' })
  if (error) throw new Error(error.message)
  if (count) bump(stats, 'queued')
}

async function dueSources(kinds: string[], limit: number): Promise<Source[]> {
  return must(await db.from('offer_sources')
    .select('*, offers(id,name,status,bonus_amount,bonus_type,promo_apy,expires_on,verification)')
    .eq('active', true).in('kind', kinds).lte('next_check_at', new Date().toISOString())
    .order('next_check_at').limit(limit)) as unknown as Source[]
}

async function record(s: Source, runId: number, outcome: string, http: number | null, findings: unknown, patch: Record<string, unknown> = {}) {
  const failed = ['broken', 'error', 'blocked'].includes(outcome)
  const failures = failed ? s.consecutive_failures + 1 : 0
  // Look again at a missing page within hours. Otherwise back off: 2x, 4x the interval, up to 30 days.
  const hours = outcome === 'broken' && failures < 3 ? 12 : Math.min(720, s.interval_hours * 2 ** Math.min(failures, 5))
  must(await db.from('offer_sources').update({
    last_checked_at: new Date().toISOString(), next_check_at: new Date(Date.now() + hours * 3_600_000).toISOString(),
    last_http_status: http, last_outcome: outcome, consecutive_failures: failures, ...patch,
  }).eq('id', s.id).select('id'))
  must(await db.from('verification_checks').insert({
    source_id: s.id, offer_id: s.offer_id, run_id: runId, outcome, http_status: http, findings,
  }).select('id'))
}

async function verifyOne(s: Source, crawler: Crawler, runId: number, stats: Stats) {
  const day = new Date().toISOString().slice(0, 10)
  if (!isPublicHttps(s.url) || !(await crawler.allowed(s.url))) {
    bump(stats, 'blocked')
    return record(s, runId, 'blocked', null, { reason: 'robots.txt does not allow this page, or it could not be read' })
  }
  const cond: Record<string, string> = {}
  if (s.facts && s.etag) cond['if-none-match'] = s.etag
  if (s.facts && s.last_modified) cond['if-modified-since'] = s.last_modified
  const page = await crawler.get(s.url, cond)

  if (page.status === 304) {
    bump(stats, 'unchanged')
    await record(s, runId, 'unchanged', 304, {})
    // An unmodified page confirms the terms only if the previous reading supported them.
    const last = must(await db.from('verification_checks').select('findings').eq('source_id', s.id)
      .not('findings->supported', 'is', null).order('checked_at', { ascending: false }).limit(1)) as { findings: { supported?: boolean } }[]
    if (s.offers && last[0]?.findings.supported) await refresh(s.offers)
    return
  }
  if ([401, 403, 429].includes(page.status)) {
    // The site declines automated visits. Respect that; a person has to check this one.
    bump(stats, 'blocked')
    await record(s, runId, 'blocked', page.status, {})
    if (s.consecutive_failures + 1 === 3 && s.offers) {
      await queue({ kind: 'blocked', offer_id: s.offer_id, source_id: s.id, title: `Manual check needed: ${s.offers.name}`,
        payload: { url: s.url, http_status: page.status }, dedupe_key: `blocked:${s.id}:${day.slice(0, 7)}` }, stats)
    }
    return
  }
  if (page.status >= 400) {
    bump(stats, 'broken')
    await record(s, runId, 'broken', page.status, {})
    // Require two failures in a row so a brief outage does not raise a flag.
    if (s.offers && s.consecutive_failures + 1 >= 2) {
      // Two misses raise a flag. A third, for a page that is plainly gone, takes the offer down.
      const gone = [404, 410].includes(page.status) && s.consecutive_failures + 1 >= 3
      must(await db.from('offers').update({ link_ok: false, needs_review: true, ...(gone ? { status: 'expired' } : {}) }).eq('id', s.offers.id).select('id'))
      if (gone) bump(stats, 'taken_down')
      await queue({ kind: 'broken_link', offer_id: s.offer_id, source_id: s.id, title: `Broken link: ${s.offers.name}`,
        payload: { url: s.url, http_status: page.status }, dedupe_key: `broken:${s.id}:${day.slice(0, 7)}` }, stats)
    }
    return
  }

  const text = htmlToText(page.body)
  const facts = extractFacts(text)
  const patch = { etag: page.etag, last_modified: page.modified, facts }
  if (text.length < 400 || page.body.startsWith('%PDF')) {
    // Rendered by script, or a PDF; nothing trustworthy to compare.
    bump(stats, 'unreadable')
    return record(s, runId, 'unreadable', page.status, { length: text.length })
  }
  const changes = s.facts ? diffFacts(s.facts, facts) : []
  const check = s.offers ? checkStored(s.offers, facts, text) : { supported: true, problems: [] }
  const redirected = new URL(page.finalUrl).pathname !== new URL(s.url).pathname
  const outcome = check.problems.length || changes.length ? 'changed' : 'unchanged'
  bump(stats, outcome)
  await record(s, runId, outcome, page.status, { supported: check.supported, problems: check.problems, changes, facts, redirected_to: redirected ? page.finalUrl : null }, patch)
  if (!s.offers) return
  // Takes an offer down only when two readings in a row say it ended and its reward is no longer on the page.
  const over = facts.ended && s.facts?.ended === true && check.problems.length > 1
  if (over) bump(stats, 'taken_down')
  must(await db.from('offers').update({ link_ok: true, needs_review: !check.supported, ...(over ? { status: 'expired' } : {}) }).eq('id', s.offers.id).select('id'))
  if (check.supported) await refresh(s.offers)
  if (outcome === 'unchanged') return
  // Say which way the reward moved when the listed one is gone and the page shows another.
  const listed = s.offers.bonus_amount, shown = facts.bonuses.filter((n) => n >= 20)
  const move = listed !== null && check.problems.some((p) => p.includes('listed bonus')) && shown.length ? Math.max(...shown) - listed : 0
  if (move) bump(stats, move > 0 ? 'raised' : 'lowered')
  const signature = JSON.stringify([check.problems, facts])
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(signature)))].slice(0, 8)
    .map((b) => b.toString(16).padStart(2, '0')).join('')
  await queue({ kind: facts.ended ? 'expired' : 'changed', offer_id: s.offer_id, source_id: s.id,
    title: `${facts.ended ? 'May have ended' : move > 0 ? 'Bonus may have gone up' : move < 0 ? 'Bonus may have gone down' : 'Terms may have changed'}: ${s.offers.name}`,
    payload: { url: s.url, problems: check.problems, changes, facts, redirected_to: redirected ? page.finalUrl : null },
    dedupe_key: `changed:${s.id}:${digest}` }, stats)
}

/** Extends the verification date only for offers a person already confirmed. */
async function refresh(o: NonNullable<Source['offers']>) {
  if (o.verification !== 'verified' || o.status !== 'active') return
  must(await db.from('offers').update({ last_verified_at: new Date().toISOString(), link_ok: true, needs_review: false }).eq('id', o.id).select('id'))
}

async function forEachHost(sources: Source[], crawler: Crawler, stats: Stats, work: (s: Source) => Promise<unknown>) {
  const hosts = Map.groupBy(sources, (s) => new URL(s.url).host)
  const deadline = Date.now() + 110_000
  // Different hosts run side by side; requests to one host stay sequential and spaced out.
  await Promise.all([...hosts.values()].map(async (list) => {
    for (const s of list) {
      if (Date.now() > deadline || crawler.spent(s.url)) { bump(stats, 'deferred'); continue }
      try { await work(s) } catch (e) {
        bump(stats, 'errors')
        await logError(`crawl:${s.kind}`, e, { url: s.url })
      }
    }
  }))
}

async function verify(runId: number, stats: Stats) {
  const crawler = new Crawler()
  const sources = (await dueSources(['official', 'terms'], 20)).filter((s) => s.offers?.status === 'active')
  await forEachHost(sources, crawler, stats, async (s) => {
    bump(stats, 'checked')
    try { await verifyOne(s, crawler, runId, stats) } catch (e) {
      await record(s, runId, 'error', null, { message: String(e).slice(0, 300) })
      throw e
    }
  })
}

async function discover(runId: number, stats: Stats) {
  const crawler = new Crawler()
  const institutions = await allRows((a, b) => db.from('institutions').select('id,name').order('id').range(a, b)) as { id: string; name: string }[]
  const names = new Map(institutions.map((i) => [i.id, i.name]))
  const offers = (await allRows((a, b) => db.from('offers').select('id,name,institution_id,bonus_amount,tiers,category_id,official_url').eq('status', 'active').order('id').range(a, b)) as unknown as KnownOffer[])
    .map((o) => ({ ...o, institution_name: names.get(o.institution_id) ?? '' }))

  /** Sorts one lead into known, new, raised or lowered, and queues anything a person should see. */
  async function file(lead: Lead, s: Source) {
    const institution = s.institution_id ?? institutionIn(lead.title, institutions)
    const t = triage(lead, institution, offers)
    if (t.kind === 'known') return bump(stats, 'known')
    const u = new URL(lead.url), where = `${u.origin}${u.pathname}`
    const payload = { ...lead, institution_id: institution, found_on: s.url, ...(lead.secondhand ? { note: 'Reported by a news site. Find the official page before publishing.' } : {}) }
    if (t.kind === 'new') return queue({ kind: 'new_offer', source_id: s.id, title: lead.title, payload, dedupe_key: `new:${where}:${lead.amount}` }, stats)
    bump(stats, t.kind)
    await queue({ kind: 'changed', offer_id: t.offer.id, source_id: s.id, title: `Bonus may have gone ${t.kind === 'raised' ? 'up' : 'down'}: ${t.offer.name}`,
      payload: { ...payload, listed: t.offer.bonus_amount }, dedupe_key: `moved:${t.offer.id}:${lead.amount}` }, stats)
  }

  /** Opens a few pages a sitemap names and keeps the ones that advertise a bonus. */
  async function open(follow: string[], s: Source): Promise<string[]> {
    const seen = new Set(s.seen ?? []), fresh = follow.filter((u) => !seen.has(u)).slice(0, 3)
    for (const url of fresh) {
      if (crawler.spent(url)) break
      seen.add(url)
      if (!(await crawler.allowed(url))) continue
      const page = await crawler.get(url).catch(() => null)
      if (!page || page.status !== 200) continue
      bump(stats, 'opened')
      const text = htmlToText(page.body), facts = extractFacts(text)
      const amount = facts.bonuses.filter((n) => n >= 50 && n <= 25_000).pop()
      if (!amount || facts.ended || !/\bbonus\b/i.test(text)) continue
      const name = htmlToText(page.body.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? page.body.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? url).replace(/\s+/g, ' ')
      await file({ title: `${names.get(s.institution_id ?? '') ?? ''}: ${name}`.slice(0, 160), url, amount, category: classify(`${name} ${text.slice(0, 1500)}`) }, s)
    }
    return [...seen].slice(-400)
  }

  await forEachHost(await dueSources(['discovery', 'feed'], 16), crawler, stats, async (s) => {
    bump(stats, 'checked')
    const collect = COLLECTORS[s.collector]
    if (!collect) throw new Error(`no collector named ${s.collector}`)
    if (!isPublicHttps(s.url) || !(await crawler.allowed(s.url))) {
      bump(stats, 'blocked')
      return record(s, runId, 'blocked', null, {})
    }
    let page: Fetched
    try {
      page = await crawler.get(s.url, s.collector === 'feed' && s.etag ? { 'if-none-match': s.etag } : {})
      const child = page.status === 200 && /<sitemapindex\b/i.test(page.body) ? [...page.body.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1]) : []
      const next = child.find((u) => /page|offer|promo/i.test(u)) ?? child[0]
      if (next && !crawler.spent(next) && await crawler.allowed(next)) page = await crawler.get(next)
    } catch (e) {
      await record(s, runId, 'error', null, { message: String(e).slice(0, 300) })
      throw e
    }
    if (page.status === 304) { bump(stats, 'unchanged'); return record(s, runId, 'unchanged', 304, {}) }
    if (page.status >= 400) {
      const outcome = [401, 403, 429].includes(page.status) ? 'blocked' : 'broken'
      bump(stats, outcome)
      return record(s, runId, outcome, page.status, {})
    }
    const { leads, follow } = collect(page.body, page.finalUrl)
    for (const l of leads) await file(l, s)
    const seen = follow.length ? await open(follow, s) : s.seen
    await record(s, runId, 'ok', page.status, { collector: s.collector, candidates: leads.length, listed: follow.length }, { etag: page.etag, last_modified: page.modified, seen })
    bump(stats, 'candidates', leads.length)
    // Come back soon while a sitemap still has unopened pages.
    if (follow.some((u) => !seen.includes(u))) must(await db.from('offer_sources').update({ next_check_at: new Date(Date.now() + 3 * 3_600_000).toISOString() }).eq('id', s.id).select('id'))
  })
}

type OfferJoin = OfferCore & { institutions: { name: string }; categories: { is_business: boolean } }

async function notify(_run: number, stats: Stats) {
  const today = new Date().toISOString().slice(0, 10)
  const rows = await allRows((a, b) => db.from('offers').select('*, institutions(name), categories(is_business)').eq('status', 'active').order('id').range(a, b)) as unknown as OfferJoin[]
  const offers: OfferCore[] = rows.map((o) => ({ ...o, institution_name: o.institutions.name, is_business: o.categories.is_business }))
  const since = Date.now() - 48 * 3_600_000
  const fresh = offers.filter((o) => o.published_at && Date.parse(o.published_at) > since)
  for (let from = 0; ; from += 200) {
    const prefs = must(await db.from('notification_preferences').select('*').order('user_id').range(from, from + 199))
    if (!prefs.length) break
    const ids = prefs.map((p) => p.user_id)
    const [profiles, saved, filters, tracked] = await Promise.all([
      db.from('profiles').select('id,state,suspended').in('id', ids).then(must),
      allRows((a, b) => db.from('saved_offers').select('user_id,offer_id').in('user_id', ids).order('user_id').order('offer_id').range(a, b)),
      allRows((a, b) => db.from('saved_filters').select('*').in('user_id', ids).order('id').range(a, b)),
      allRows((a, b) => db.from('tracked_offers').select('id,user_id,title,status,deadline_on,expected_payout_on,next_eligible_on').in('user_id', ids).order('id').range(a, b)),
    ])
    const out: Record<string, unknown>[] = []
    for (const p of prefs) {
      const profile = profiles.find((x) => x.id === p.user_id)
      if (!profile || profile.suspended) continue
      const ctx: UserContext = {
        prefs: p, state: profile.state,
        savedOfferIds: saved.filter((x) => x.user_id === p.user_id).map((x) => x.offer_id),
        filters: filters.filter((x) => x.user_id === p.user_id),
        tracked: tracked.filter((x) => x.user_id === p.user_id),
      }
      for (const n of buildNotifications(ctx, offers, fresh, today)) {
        out.push({ ...n, user_id: p.user_id, email_status: p.email_enabled ? 'queued' : 'none' })
      }
    }
    if (out.length) {
      const { count, error } = await db.from('notifications').upsert(out, { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true, count: 'exact' })
      if (error) throw new Error(error.message)
      bump(stats, 'created', count ?? 0)
    }
    if (prefs.length < 200) break
  }
}

interface Mail { to: string; subject: string; text: string; html: string; unsub: string }

/** Swap providers here. Returns null when no provider is configured. */
function mailer(): ((m: Mail) => Promise<Response>) | null {
  const from = Deno.env.get('EMAIL_FROM')
  const resend = Deno.env.get('RESEND_API_KEY')
  const mailpit = Deno.env.get('MAILPIT_URL')
  if (resend && from) {
    return (m) => fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { authorization: `Bearer ${resend}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from, to: [m.to], subject: m.subject, text: m.text, html: m.html, headers: { 'List-Unsubscribe': `<${m.unsub}>` } }),
    })
  }
  if (mailpit) {
    return (m) => fetch(`${mailpit}/api/v1/send`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ From: { Email: 'alerts@churnledger.test', Name: 'ChurnLedger' }, To: [{ Email: m.to }], Subject: m.subject, Text: m.text, HTML: m.html }),
    })
  }
  return null
}

async function email(_run: number, stats: Stats) {
  const send = mailer()
  const rows = must(await db.from('notifications').select('id,user_id,title,body,path,email_attempts')
    .eq('email_status', 'queued')
    // Reminders lose their point after a few days, for example when no provider was set up at first.
    .gte('created_at', new Date(Date.now() - 3 * 86_400_000).toISOString()).order('id').limit(400))
  if (!rows.length) return
  if (!send) { bump(stats, 'waiting_for_provider', rows.length); return }
  const byUser = Map.groupBy(rows, (r) => r.user_id)
  for (const [userId, items] of [...byUser].slice(0, 60)) {
    const ids = items.map((i) => i.id)
    const pref = must(await db.from('notification_preferences').select('email_enabled,unsubscribe_token').eq('user_id', userId).single())
    if (!pref.email_enabled) {
      must(await db.from('notifications').update({ email_status: 'none' }).in('id', ids).select('id'))
      continue
    }
    const { data, error } = await db.auth.admin.getUserById(userId)
    let failure = error?.message ?? (data.user?.email && data.user.email_confirmed_at ? null : 'no confirmed address')
    if (!failure) {
      const res = await send({ to: data.user!.email!, ...renderDigest(items, SITE, pref.unsubscribe_token) }).catch((e) => new Response(String(e), { status: 599 }))
      if (!res.ok) failure = `provider responded ${res.status}: ${(await res.text()).slice(0, 200)}`
    }
    if (failure) {
      bump(stats, 'failed', items.length)
      const attempts = Math.max(...items.map((i) => i.email_attempts)) + 1
      must(await db.from('notifications').update({ email_attempts: attempts, email_status: attempts >= 5 ? 'failed' : 'queued' }).in('id', ids).select('id'))
      await logError('email', failure, { user_id: userId })
    } else {
      bump(stats, 'sent')
      must(await db.from('notifications').update({ email_status: 'sent', emailed_at: new Date().toISOString() }).in('id', ids).select('id'))
    }
    await sleep(550) // provider limit: 2 requests per second
  }
}

async function logError(source: string, e: unknown, context: Record<string, unknown> = {}) {
  await db.from('system_errors').insert({ source, message: (e instanceof Error ? e.message : String(e)).slice(0, 1000), context })
}

const JOBS: Record<string, (run: number, stats: Stats) => Promise<void>> = { verify, discover, notify, email }

Deno.serve(async (req) => {
  const reply = (status: number, body: unknown) => Response.json(body, { status })
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' })
  const secret = req.headers.get('x-cron-secret') ?? ''
  const { data: ok } = secret.length > 20 ? await (db as SupabaseClient).rpc('verify_cron_secret', { p_secret: secret }) : { data: false }
  if (ok !== true) return reply(401, { error: 'unauthorized' })
  const { job, trigger } = await req.json().catch(() => ({}))
  if (!Object.hasOwn(JOBS, job)) return reply(400, { error: 'unknown_job' })

  const run = must(await db.from('job_runs').insert({ job, trigger: trigger === 'manual' ? 'manual' : 'schedule' }).select('id').single()) as { id: number }
  const work = async () => {
    const stats: Stats = {}
    let status = 'ok', error: string | null = null
    try { await JOBS[job](run.id, stats); if (stats.errors || stats.failed) status = 'partial' } catch (e) {
      status = 'failed'; error = e instanceof Error ? e.message : String(e)
      await logError(`job:${job}`, e)
    }
    await db.from('job_runs').update({ status, error, stats, finished_at: new Date().toISOString() }).eq('id', run.id)
  }
  // pg_net does not wait, so finish in the background.
  ;(globalThis as unknown as { EdgeRuntime: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime.waitUntil(work())
  return reply(202, { run: run.id })
})
