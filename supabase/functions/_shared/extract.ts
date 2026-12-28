// Deterministic extraction of offer facts from public promotion pages.
// Its output is only ever compared with stored values or queued for a person to review.

export interface PageFacts {
  bonuses: number[]
  deposits: number[]
  fees: number[]
  dates: string[]
  states: string[]
  promoCodes: string[]
  ended: boolean
}

const ENTITIES: Record<string, string> = {
  amp: '&', nbsp: ' ', quot: '"', apos: "'", lt: '<', gt: '>', ndash: '-', mdash: '-', rsquo: "'", lsquo: "'",
  ldquo: '"', rdquo: '"', reg: '', trade: '', copy: '', dagger: '', Dagger: '', bull: ' ',
}

export function htmlToText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<(sup|sub)\b[^>]*>[\s\S]{0,40}?<\/\1\s*>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|td|section|article|br)\s*>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => {
      const code = parseInt(n, x ? 16 : 10)
      return code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : ' '
    })
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n] ?? m)
    .replace(/[\u00a0\t ]+/g, ' ')
    .replace(/ ?\n[\s]*/g, '\n')
    .trim()
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const iso = (y: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? dt.toISOString().slice(0, 10) : null
}

export function findDates(text: string): string[] {
  const out = new Set<string>()
  for (const m of text.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,\s*|\s+)(20\d\d)\b/gi)) {
    const d = iso(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2])
    if (d) out.add(d)
  }
  for (const m of text.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(20\d\d|\d\d)\b/g)) {
    const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]
    const d = iso(y, +m[1], +m[2])
    if (d) out.add(d)
  }
  return [...out].sort()
}

export const STATES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska',
  NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina',
  ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island',
  SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia',
  WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
}

const MONEY = /\$\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{2}))?(?!\d)/g
const uniq = (a: number[]) => [...new Set(a)].sort((x, y) => x - y)

export function extractFacts(text: string): PageFacts {
  const bonuses: number[] = [], deposits: number[] = [], fees: number[] = []
  const states = new Set<string>(), codes = new Set<string>()
  const dates = new Set<string>()
  // Work sentence by sentence so an amount is classified by the words around it.
  for (const s of text.split(/\n|(?<=[.!?;])\s+(?=[A-Z$"(])/)) {
    if (s.length > 1500) continue
    for (const m of s.matchAll(MONEY)) {
      const amount = Number(m[1].replace(/,/g, '') + (m[2] ? '.' + m[2] : ''))
      const before = s.slice(Math.max(0, m.index - 60), m.index).toLowerCase()
      const after = s.slice(m.index + m[0].length, m.index + m[0].length + 60).toLowerCase()
      if (/(fee|charge)[^.$]{0,40}$/.test(before) || /^[^.$]{0,30}\b(monthly|annual|service|maintenance|early)?[^.$]{0,20}\bfee\b/.test(after)) fees.push(amount)
      else if (/^\s*(or more|minimum|in (qualifying|new|direct|deposits)|(or more )?in )/.test(after) || /(deposits?|balance|totaling|at least|minimum|spend|maintain)[^.$]{0,30}$/.test(before)) deposits.push(amount)
      else if (/(bonus|earn|get|receive|reward|up to|offer|enjoy)[^.$]{0,40}$/.test(before) || /^[^.$]{0,30}\b(bonus|reward|offer|cash)\b/.test(after)) bonuses.push(amount)
    }
    if (/(expir|offer end|valid through|valid until|ends|good through|by |before|open(ed)?.{0,40}(through|between))/i.test(s)) {
      for (const d of findDates(s)) dates.add(d)
    }
    if (/(available|offered|resid|valid|eligible|open to)/i.test(s)) {
      for (const [code, name] of Object.entries(STATES)) if (new RegExp(`\\b${name}\\b`).test(s)) states.add(code)
    }
    for (const m of s.matchAll(/\b(?:promo(?:tion(?:al)?)?|offer|coupon|bonus)\s*code:?\s+["']?([A-Z0-9]{4,20})\b/gi)) {
      if (/\d/.test(m[1]) || m[1] === m[1].toUpperCase()) codes.add(m[1].toUpperCase())
    }
  }
  return {
    bonuses: uniq(bonuses), deposits: uniq(deposits), fees: uniq(fees), dates: [...dates].sort(),
    states: [...states].sort(), promoCodes: [...codes].sort(),
    ended: /\b(this|the) (offer|promotion) (has (ended|expired)|is no longer available|is not currently available|expired)\b|\boffer (has )?expired\b/i.test(text),
  }
}

export interface FactChange { field: string; before: unknown; after: unknown }

/** Compares two readings of the same page. */
export function diffFacts(before: PageFacts, after: PageFacts): FactChange[] {
  const label: Partial<Record<keyof PageFacts, string>> = {
    bonuses: 'bonus amounts', deposits: 'requirement amounts', fees: 'fees', dates: 'dates',
    states: 'states', promoCodes: 'promo codes', ended: 'offer ended notice',
  }
  return (Object.keys(label) as (keyof PageFacts)[])
    .filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
    .map((k) => ({ field: label[k]!, before: before[k], after: after[k] }))
}

export interface StoredTerms { bonus_amount: number | null; bonus_type: string; expires_on: string | null; promo_apy?: number | null }

/** Checks the stored headline terms against the page. `supported` must be true to refresh a verification date. */
export function checkStored(stored: StoredTerms, facts: PageFacts, text: string): { supported: boolean; problems: string[] } {
  const problems: string[] = []
  if (facts.ended) problems.push('The page says this offer has ended.')
  if (stored.bonus_amount !== null) {
    const n = stored.bonus_amount
    const plain = n % 1 ? n.toFixed(2) : String(n)
    const comma = n.toLocaleString('en-US')
    const amount = new RegExp(`(?<![\\d,.])(${plain.replace('.', '\\.')}|${comma.replace('.', '\\.')})(?![\\d]|,\\d|\\.\\d)`)
    if (!amount.test(text)) problems.push(`The listed bonus (${comma}) was not found on the page.`)
  }
  if (stored.bonus_type === 'apy' && stored.promo_apy != null) {
    const rate = String(stored.promo_apy).replace('.', '\\.')
    if (!new RegExp(`(?<![\\d.])${rate}0*\\s?%`).test(text)) problems.push(`The listed rate (${stored.promo_apy}%) was not found on the page.`)
  }
  if (stored.expires_on && !findDates(text).includes(stored.expires_on)) {
    problems.push(`The listed expiration date (${stored.expires_on}) was not found on the page.`)
  }
  return { supported: problems.length === 0, problems }
}

export interface Candidate { title: string; url: string; amount: number }

/** Finds links on a promotions hub that advertise a dollar bonus. */
export function findCandidates(html: string, pageUrl: string): Candidate[] {
  const found = new Map<string, Candidate>()
  const base = new URL(pageUrl)
  for (const m of html.matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]{0,1500}?)<\/a>/gi)) {
    const title = htmlToText(m[2]).replace(/\s+/g, ' ').trim()
    // Text above the link describes it only as far back as the previous link.
    const above = html.slice(Math.max(0, m.index - 600), m.index)
    const near = htmlToText(above.slice(above.toLowerCase().lastIndexOf('</a>') + 1).replace(/^\/a>/i, '')).split('\n').slice(-3).join(' ')
    const blob = `${near} ${title}`
    if (!/(bonus|reward|cash|earn|get \$)/i.test(blob) || !/(check|saving|account|card|invest|member|open|deposit)/i.test(blob)) continue
    const facts = extractFacts(blob)
    const amount = facts.bonuses.filter((n) => n >= 25 && n <= 25000).pop()
    if (!amount) continue
    let url: URL
    try { url = new URL(m[1].replace(/&amp;/g, '&'), base) } catch { continue }
    // Stay on the institution's own site.
    const site = (h: string) => h.split('.').slice(-2).join('.')
    if (url.protocol !== 'https:' || site(url.hostname) !== site(base.hostname)) continue
    const key = url.origin + url.pathname
    if (!found.has(key)) found.set(key, { title: (title.length > 8 ? title : near.trim() || title).slice(0, 160), url: url.href, amount })
  }
  return [...found.values()].slice(0, 25)
}

/** Minimal robots.txt evaluation: longest match wins, Allow wins ties (RFC 9309). */
export function robotsAllows(robots: string, path: string, agent: string): boolean {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = []
  let current: (typeof groups)[number] | null = null
  let readingAgents = false
  for (const line of robots.split(/\r?\n/)) {
    const m = line.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i)
    if (!m) continue
    const key = m[1].toLowerCase()
    if (key === 'user-agent') {
      if (!readingAgents) { current = { agents: [], rules: [] }; groups.push(current) }
      current!.agents.push(m[2].toLowerCase()); readingAgents = true
    } else {
      readingAgents = false
      if (current && (key === 'allow' || key === 'disallow') && m[2]) current.rules.push({ allow: key === 'allow', path: m[2] })
    }
  }
  const name = agent.toLowerCase()
  const specific = groups.filter((g) => g.agents.some((a) => a !== '*' && name.includes(a)))
  const rules = (specific.length ? specific : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules)
  let best = { len: -1, allow: true }
  for (const r of rules) {
    const re = new RegExp('^' + r.path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\?\$$/, '$'))
    if (re.test(path) && (r.path.length > best.len || (r.path.length === best.len && r.allow))) best = { len: r.path.length, allow: r.allow }
  }
  return best.allow
}

/** Seconds a site asks automated visitors to wait between requests. */
export function crawlDelay(robots: string, agent: string): number {
  let applies = false, own = false, general = 0, specific: number | null = null, reading = false
  for (const line of robots.split(/\r?\n/)) {
    const m = line.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i)
    if (!m) continue
    const key = m[1].toLowerCase()
    if (key === 'user-agent') {
      if (!reading) { applies = false; own = false }
      reading = true
      if (m[2] === '*') applies = true
      else if (agent.toLowerCase().includes(m[2].toLowerCase())) own = true
    } else {
      reading = false
      const n = Number(m[2])
      if (key === 'crawl-delay' && Number.isFinite(n) && n > 0) { if (own) specific = n; else if (applies) general = n }
    }
  }
  return Math.min(86_400, specific ?? general)
}

/** Rejects anything that is not a public https host. */
export function isPublicHttps(raw: string): boolean {
  let u: URL
  try { u = new URL(raw) } catch { return false }
  const h = u.hostname
  return u.protocol === 'https:' && !u.port && !u.username && h.includes('.') && !/^[\d.]+$/.test(h) &&
    !h.includes(':') && !/(^|\.)(localhost|local|internal|localdomain)$/i.test(h)
}
