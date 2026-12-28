// Source-specific collection. Each collector turns one fetched page into candidates or pages worth opening.
// To add a source type: write a collector here, add its name to the offer_sources.collector check, done.
import { extractFacts, findCandidates, htmlToText, isPublicHttps } from './extract.ts'

export interface Lead {
  title: string
  url: string
  amount: number | null
  category: string
  /** Every bonus amount on the page, when a whole page was read. */
  amounts?: number[]
  /** True when the link leads to a third-party article, not the institution. */
  secondhand?: boolean
}
export interface Collected { leads: Lead[]; follow: string[] }
export type Collector = (body: string, url: string) => Collected

const RULES: [string, RegExp][] = [
  ['business-credit-card', /\bbusiness\b.{0,60}\b(credit )?card\b|\b(ink (business|cash|unlimited|preferred)|spark (cash|miles|classic)|business (platinum|gold|green))\b/i],
  ['business-checking', /\bbusiness\b.{0,60}\b(checking|bank(ing)?|account)\b|\bchecking for (small )?business/i],
  ['referral', /\brefer(ral|-a-friend| a friend)\b/i],
  ['brokerage', /\b(brokerage|invest(ing|ment)?|ira|acats|stocks?|401\(?k\)?|rollover|trading)\b/i],
  ['crypto', /\b(crypto|bitcoin|btc|ethereum|coinbase|kraken|gemini|binance)\b/i],
  ['personal-credit-card', /\b(credit card|cardmembers?|mastercard|visa|annual fee|(bonus )?(points|miles) (bonus|after|offer)|sapphire|freedom (flex|unlimited))\b/i],
  ['other', /\b(certificate|cds?|cd (bonus|special)|money market|529|hsa|mortgage|heloc|auto (loan|refi))\b/i],
  ['high-yield-savings', /\b(high[- ]yield|apy (boost|bonus))\b/i],
  ['personal-checking', /\b(checking|direct deposit|debit card)\b/i],
  ['savings', /\bsavings?\b/i],
  ['payment-app', /\b(cash app|venmo|paypal|wallet|money transfer|remit)\b/i],
]
/** First matching rule wins, so the specific products come before the general ones. */
export function classify(text: string): string {
  // "Rewards Checking ... Visa debit card" is a checking account, not a credit card.
  if (/\bchecking\b/i.test(text) && !/\b(business|credit card|refer(ral)?)\b/i.test(text)) return 'personal-checking'
  return RULES.find(([, re]) => re.test(text))?.[0] ?? 'other'
}

const unescape = (s: string) => htmlToText(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).replace(/\s+/g, ' ').trim()
const tag = (xml: string, name: string) => xml.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, 'i'))?.[1] ?? ''
const headline = (s: string) => {
  const facts = extractFacts(s)
  const amounts = [...facts.bonuses, ...[...s.matchAll(/\$\s?(\d{1,3}(?:,\d{3})+|\d+)(?!\d|\s?(k|,?000)?\s*(deposit|spend|minimum|direct))/gi)].map((m) => +m[1].replace(/,/g, ''))]
  return amounts.filter((n) => n >= 20 && n <= 25_000).sort((a, b) => b - a)[0] ?? null
}

/** Links on an institution's promotions page. */
const links: Collector = (body, url) => ({
  leads: findCandidates(body, url).map((c) => ({ ...c, category: classify(`${c.title} ${c.url.replace(/[-/_]/g, ' ')}`) })), follow: [],
})

/** One page that describes several offers under headings. */
const page: Collector = (body, url) => {
  const leads: Lead[] = []
  for (const m of body.matchAll(/<h([1-4])\b[^>]*>([\s\S]{3,400}?)<\/h\1>/gi)) {
    const title = unescape(m[2]).slice(0, 160)
    if (!/\$\s?\d/.test(title) || !/(bonus|earn|get|receive|reward|cash|offer)/i.test(title)) continue
    const amount = headline(title)
    if (amount && !leads.some((l) => l.amount === amount && l.title === title)) leads.push({ title, url, amount, category: classify(`${title} ${unescape(body.slice(m.index + m[0].length, m.index + m[0].length + 600)).slice(0, 200)}`) })
  }
  return { leads: leads.slice(0, 15), follow: [] }
}

/** RSS or Atom. News sites report offers early; every item still needs the official page. */
const feed: Collector = (body, url) => {
  const leads: Lead[] = []
  for (const m of body.matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/gi)) {
    const title = unescape(tag(m[0], 'title')).slice(0, 160)
    const link = unescape(tag(m[0], 'link')) || m[0].match(/<link\b[^>]*href="([^"]+)"/i)?.[1] || ''
    if (!title || !/(bonus|sign[- ]?up|welcome offer|new (account|member|customer)|match|refer)/i.test(title)) continue
    if (/(expired|dead|ended|review\b|coupon codes?|starlink|rakuten|status match|who is eligible|roundup|round-up|best .{0,40}(bonuses|offers)|recap|giveaway|sweepstakes|transfer bonus|amex offers?|chase offers?|gift ?cards?|last (day|chance) .{0,20}hotel)/i.test(title)) continue
    let target: URL
    try { target = new URL(link, url) } catch { continue }
    if (!isPublicHttps(target.origin + target.pathname)) continue
    leads.push({ title, url: target.origin + target.pathname, amount: headline(title), category: classify(title), secondhand: true })
  }
  return { leads: leads.slice(0, 40), follow: [] }
}

/** Finds promotion pages an institution never links from its menus. */
const sitemap: Collector = (body, url) => {
  const host = new URL(url).hostname.split('.').slice(-2).join('.')
  const locs = [...body.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, '&'))
  const same = locs.filter((l) => { try { return isPublicHttps(l) && new URL(l).hostname.split('.').slice(-2).join('.') === host } catch { return false } })
  const promo = same.filter((l) => /(bonus|promo(tion)?s?\b|special-?offer|offer|switch|refer|new-(account|member|customer)|welcome)/i.test(new URL(l).pathname)
    && !/(\.(pdf|jpe?g|png|xml)$|terms|privacy|career|blog|news|press|article|merch|sweepstake|20(1\d|2[0-5]))/i.test(l))
  return { leads: [], follow: promo.slice(0, 200) }
}

/** What one promotion page offers, or null when it offers nothing. A heading that names an amount beats the rest of the page. */
export function pageLead(html: string, url: string): Lead | null {
  const text = htmlToText(html), facts = extractFacts(text)
  const amounts = facts.bonuses.filter((n) => n >= 10 && n <= 25_000)
  if (!amounts.length || facts.ended || !/\bbonus\b/i.test(text)) return null
  const names = [html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1], html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]].map((n) => unescape(n ?? '')).filter(Boolean)
  const title = names.find((n) => /\$\s?\d/.test(n)) ?? names.find((n) => /(bonus|refer|offer|earn|checking|savings|card)/i.test(n)) ?? names[0] ?? url
  if (/\b(agreement|terms|disclosures?|conditions|policy|rules)\b/i.test(title)) return null
  const named = [...title.matchAll(/\$\s?(\d[\d,]*)/g)].map((m) => +m[1].replace(/,/g, '')).filter((n) => n >= 10)
  const amount = Math.max(...(named.length ? named : amounts))
  if (amount < 50) return null
  const own = classify(`${title} ${new URL(url).pathname.replace(/[-/_]/g, ' ')}`)
  return { title, url, amount, amounts: named.length ? named : amounts, category: own === 'other' ? classify(text.slice(0, 1500)) : own }
}

export const COLLECTORS: Record<string, Collector> = { links, page, feed, sitemap }

export interface KnownOffer { id: string; name: string; institution_id: string; institution_name: string; bonus_amount: number | null; tiers: { amount: number }[]; category_id: string; official_url: string }
export type Triage = { kind: 'known' | 'new' } | { kind: 'raised' | 'lowered'; offer: KnownOffer }

const words = (s: string) => s.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()
/** Matches a headline to an institution by its full name, longest first. */
export function institutionIn(text: string, institutions: { id: string; name: string }[]): string | null {
  const hay = ` ${words(text)} `
  return [...institutions].sort((a, b) => b.name.length - a.name.length)
    .find((i) => { const n = words(i.name), short = n.replace(/ (bank|credit union|federal credit union|cu|fcu|financial)$/, ''); return hay.includes(` ${n} `) || (short.length >= 5 && hay.includes(` ${short} `)) })?.id ?? null
}
/** Compares a lead with what is already listed: a duplicate, a new offer, or a different amount for the same product. */
export function triage(lead: Lead, institutionId: string | null, offers: KnownOffer[]): Triage {
  const u = new URL(lead.url), path = u.origin + u.pathname.replace(/\/$/, '')
  const same = offers.filter((o) => o.institution_id === institutionId)
  const byUrl = lead.secondhand ? undefined : offers.find((o) => { const v = new URL(o.official_url); return v.origin + v.pathname.replace(/\/$/, '') === path })
  const mine = lead.amounts ?? [lead.amount]
  const has = (o: KnownOffer) => lead.amount === null || mine.includes(o.bonus_amount) || o.tiers.some((t) => mine.includes(t.amount))
  if (byUrl && has(byUrl)) return { kind: 'known' }
  const product = same.filter((o) => o.category_id === lead.category)
  // "Other" means the headline did not say which product, so any match on the amount counts.
  if ((lead.category === 'other' && lead.amount !== null ? same : product).some(has)) return { kind: 'known' }
  const one = byUrl ?? (product.length === 1 ? product[0] : undefined)
  // More than three times apart is more likely another offer, or a deposit misread as a bonus.
  const close = one?.bonus_amount && lead.amount && Math.max(one.bonus_amount / lead.amount, lead.amount / one.bonus_amount) <= 3
  if (one && lead.amount !== null && one.bonus_amount !== null && close) return { kind: lead.amount > one.bonus_amount ? 'raised' : 'lowered', offer: one }
  return { kind: 'new' }
}
