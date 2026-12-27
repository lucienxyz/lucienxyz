import { matchOffer, parseFilters, type OfferCore } from './offers.ts'

export interface Prefs {
  user_id: string; email_enabled: boolean; new_offers: boolean; state_offers: boolean; saved_filter_matches: boolean
  expiring: boolean; deadlines: boolean; payouts: boolean; eligibility: boolean
}
export interface TrackedRow {
  id: string; title: string; status: string; deadline_on: string | null; expected_payout_on: string | null
  next_eligible_on: string | null
}
export interface UserContext {
  prefs: Prefs
  state: string | null
  savedOfferIds: string[]
  filters: { id: string; name: string; query: string; notify: boolean }[]
  tracked: TrackedRow[]
}
export interface Draft { kind: string; title: string; body: string; path: string; dedupe_key: string }

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
const plural = (n: number) => n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`
const money = (n: number | null) => n === null ? '' : `$${n.toLocaleString('en-US')} `

/** Decides which notifications a user should have today. Dedupe keys make reruns harmless. */
export function buildNotifications(u: UserContext, offers: OfferCore[], newOffers: OfferCore[], today: string): Draft[] {
  const out: Draft[] = []
  const p = u.prefs
  const seen = new Set<string>()
  const announce = (o: OfferCore, kind: string, why: string) => {
    if (seen.has(o.id)) return // one notice per offer, however many reasons match
    seen.add(o.id)
    out.push({ kind, title: `New: ${o.institution_name} ${money(o.bonus_type === 'cash' ? o.bonus_amount : null)}offer`.replace(/\s+/g, ' '),
      body: `${o.name}. ${why}`, path: `/offers/${o.slug}`, dedupe_key: `offer:${o.id}` })
  }
  if (p.saved_filter_matches) {
    for (const f of u.filters.filter((x) => x.notify)) {
      const filters = parseFilters(new URLSearchParams(f.query))
      for (const o of newOffers) if (matchOffer(o, filters) === 'yes') announce(o, 'filter_match', `Matches your saved search "${f.name}".`)
    }
  }
  if (p.state_offers && u.state) {
    for (const o of newOffers) if (o.nationwide || o.states.includes(u.state)) announce(o, 'state_offer', `Available in ${u.state}.`)
  }
  if (p.new_offers) for (const o of newOffers) announce(o, 'new_offer', 'Just added to ChurnLedger.')

  if (p.expiring) {
    for (const o of offers) {
      if (!o.expires_on || !u.savedOfferIds.includes(o.id)) continue
      const d = daysBetween(today, o.expires_on)
      const mark = [1, 7].find((m) => d >= 0 && d <= m)
      if (mark) out.push({ kind: 'expiring', title: `${o.institution_name} offer ends ${plural(d)}`,
        body: `${o.name} is listed as ending ${o.expires_on}.`, path: `/offers/${o.slug}`, dedupe_key: `expiring:${o.id}:${o.expires_on}:${mark}` })
    }
  }
  for (const t of u.tracked) {
    const path = `/dashboard/${t.id}`
    if (p.deadlines && t.deadline_on && ['opened', 'in_progress'].includes(t.status)) {
      const d = daysBetween(today, t.deadline_on)
      const mark = [1, 7, 21].find((m) => d >= 0 && d <= m)
      if (mark) out.push({ kind: 'deadline', title: `Deadline ${plural(d)}: ${t.title}`,
        body: `Finish the qualifying requirements by ${t.deadline_on}.`, path, dedupe_key: `deadline:${t.id}:${t.deadline_on}:${mark}` })
    }
    if (p.payouts && t.expected_payout_on && ['completed', 'awaiting_bonus'].includes(t.status) && daysBetween(today, t.expected_payout_on) <= 0) {
      out.push({ kind: 'payout', title: `Check for your bonus: ${t.title}`,
        body: `You estimated a payout around ${t.expected_payout_on}. If it has not arrived, contact the institution.`,
        path, dedupe_key: `payout:${t.id}:${t.expected_payout_on}` })
    }
    if (p.eligibility && t.next_eligible_on && ['bonus_received', 'closed'].includes(t.status) && daysBetween(today, t.next_eligible_on) <= 0) {
      out.push({ kind: 'eligibility', title: `You may be eligible again: ${t.title}`,
        body: 'Check the current terms before applying. Repeat rules can change.', path, dedupe_key: `eligible:${t.id}:${t.next_eligible_on}` })
    }
  }
  return out
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export function renderDigest(items: { title: string; body: string; path: string }[], site: string, token: string) {
  const unsub = `${site}/unsubscribe?token=${token}`
  const subject = items.length === 1 ? items[0].title : `${items.length} updates from ChurnLedger`
  const text = items.map((i) => `${i.title}\n${i.body}\n${site}${i.path}`).join('\n\n') +
    `\n\nBonuses and dates are estimates. Confirm terms with the institution.\nStop these emails: ${unsub}\n`
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f4f6f3;font-family:Arial,sans-serif;color:#14231c">
<div style="max-width:560px;margin:0 auto;padding:24px"><p style="font-size:18px;font-weight:bold;color:#0b5a41">ChurnLedger</p>
${items.map((i) => `<div style="background:#fff;border:1px solid #d9e0da;border-radius:8px;padding:16px;margin:0 0 12px">
<p style="margin:0 0 6px;font-weight:bold">${esc(i.title)}</p><p style="margin:0 0 10px">${esc(i.body)}</p>
<a href="${esc(site + i.path)}" style="color:#0b5a41">View details</a></div>`).join('')}
<p style="font-size:12px;color:#55645b">Bonuses and dates are estimates. Confirm terms with the institution.
<a href="${esc(unsub)}" style="color:#55645b">Unsubscribe</a></p></div></body></html>`
  return { subject, text, html, unsub }
}
