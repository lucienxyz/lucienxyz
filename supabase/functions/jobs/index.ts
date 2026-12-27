// Scheduled jobs: verify, discover, notify, email. Called by pg_cron with a vault-held secret.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  checkStored, diffFacts, extractFacts, findCandidates, htmlToText, isPublicHttps, robotsAllows, type PageFacts,
} from '../_shared/extract.ts'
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
  private async wait(host: string) {
    const since = Date.now() - (this.last.get(host) ?? 0)
    if (since < HOST_DELAY_MS) await sleep(HOST_DELAY_MS - since)
    this.last.set(host, Date.now())
  }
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
    await this.wait(new URL(raw).host)
    return politeFetch(raw, headers)
  }
}

interface Source {
  id: string; offer_id: string | null; institution_id: string | null; url: string; kind: string; interval_hours: number
  etag: string | null; last_modified: string | null; facts: PageFacts | null; consecutive_failures: number
  offers: { id: string; name: string; status: string; bonus_amount: number | null; bonus_type: string; expires_on: string | null; verification: string } | null
}

async function queue(row: Record<string, unknown>, stats: Stats) {
  const { error, count } = await db.from('review_queue').upsert(row, { onConflict: 'dedupe_key', ignoreDuplicates: true, count: 'exact' })
  if (error) throw new Error(error.message)
  if (count) bump(stats, 'queued')
}

async function dueSources(kinds: string[], limit: number): Promise<Source[]> {
  return must(await db.from('offer_sources')
    .select('*, offers(id,name,status,bonus_amount,bonus_type,expires_on,verification)')
    .eq('active', true).in('kind', kinds).lte('next_check_at', new Date().toISOString())
    .order('next_check_at').limit(limit)) as unknown as Source[]
}

async function record(s: Source, runId: number, outcome: string, http: number | null, findings: unknown, patch: Record<string, unknown> = {}) {
  const failed = ['broken', 'error', 'blocked'].includes(outcome)
  const failures = failed ? s.consecutive_failures + 1 : 0
  // Back off on failure: 1x, 2x, 4x the interval, up to 30 days.
  const hours = Math.min(720, s.interval_hours * 2 ** Math.min(failures, 5))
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
      must(await db.from('offers').update({ link_ok: false }).eq('id', s.offers.id).select('id'))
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
  must(await db.from('offers').update({ link_ok: true }).eq('id', s.offers.id).select('id'))
  if (outcome === 'unchanged') return refresh(s.offers)
  const signature = JSON.stringify([check.problems, facts])
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(signature)))].slice(0, 8)
    .map((b) => b.toString(16).padStart(2, '0')).join('')
  await queue({ kind: facts.ended ? 'expired' : 'changed', offer_id: s.offer_id, source_id: s.id,
    title: `${facts.ended ? 'May have ended' : 'Terms may have changed'}: ${s.offers.name}`,
    payload: { url: s.url, problems: check.problems, changes, facts, redirected_to: redirected ? page.finalUrl : null },
    dedupe_key: `changed:${s.id}:${digest}` }, stats)
}

/** Extends the verification date only for offers a person already confirmed. */
async function refresh(o: NonNullable<Source['offers']>) {
  if (o.verification !== 'verified' || o.status !== 'active') return
  must(await db.from('offers').update({ last_verified_at: new Date().toISOString(), link_ok: true }).eq('id', o.id).select('id'))
}

async function forEachHost(sources: Source[], stats: Stats, work: (s: Source) => Promise<unknown>) {
  const hosts = Map.groupBy(sources, (s) => new URL(s.url).host)
  const deadline = Date.now() + 110_000
  // Different hosts run side by side; requests to one host stay sequential and spaced out.
  await Promise.all([...hosts.values()].map(async (list) => {
    for (const s of list) {
      if (Date.now() > deadline) { bump(stats, 'deferred'); continue }
      try { await work(s) } catch (e) {
        bump(stats, 'errors')
        await logError(`crawl:${s.kind}`, e, { url: s.url })
      }
    }
  }))
}

async function verify(runId: number, stats: Stats) {
  const crawler = new Crawler()
  const sources = (await dueSources(['official', 'terms'], 24)).filter((s) => s.offers?.status === 'active')
  await forEachHost(sources, stats, async (s) => {
    bump(stats, 'checked')
    try { await verifyOne(s, crawler, runId, stats) } catch (e) {
      await record(s, runId, 'error', null, { message: String(e).slice(0, 300) })
      throw e
    }
  })
}

async function discover(runId: number, stats: Stats) {
  const crawler = new Crawler()
  const known = new Set((await allRows((a, b) => db.from('offers').select('official_url').order('id').range(a, b)) as { official_url: string }[])
    .map((o) => { const u = new URL(o.official_url); return u.origin + u.pathname }))
  await forEachHost(await dueSources(['discovery', 'feed'], 20), stats, async (s) => {
    bump(stats, 'checked')
    if (!isPublicHttps(s.url) || !(await crawler.allowed(s.url))) {
      bump(stats, 'blocked')
      return record(s, runId, 'blocked', null, {})
    }
    let page: Fetched
    try { page = await crawler.get(s.url) } catch (e) {
      await record(s, runId, 'error', null, { message: String(e).slice(0, 300) })
      throw e
    }
    if (page.status >= 400) {
      const outcome = [401, 403, 429].includes(page.status) ? 'blocked' : 'broken'
      bump(stats, outcome)
      return record(s, runId, outcome, page.status, {})
    }
    const found = findCandidates(page.body, page.finalUrl).filter((c) => { const u = new URL(c.url); return !known.has(u.origin + u.pathname) })
    await record(s, runId, 'ok', page.status, { candidates: found.length })
    bump(stats, 'candidates', found.length)
    for (const c of found) {
      const u = new URL(c.url)
      await queue({ kind: 'new_offer', source_id: s.id, title: c.title,
        payload: { ...c, institution_id: s.institution_id, found_on: s.url },
        dedupe_key: `new:${u.origin}${u.pathname}:${c.amount}` }, stats)
    }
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
