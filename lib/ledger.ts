import type { Enums, Tables } from '@/lib/database.types'
import { addDays, addMonths } from '@/lib/format'

export type TrackerStatus = Enums<'tracker_status'>
export const STATUSES: [TrackerStatus, string][] = [
  ['interested', 'Interested'], ['opened', 'Account opened'], ['in_progress', 'Requirements in progress'],
  ['completed', 'Requirements completed'], ['awaiting_bonus', 'Awaiting bonus'], ['bonus_received', 'Bonus received'], ['closed', 'Account closed'],
]
export const statusLabel = (s: string) => STATUSES.find(([k]) => k === s)?.[1] ?? s
export const PENDING: TrackerStatus[] = ['opened', 'in_progress', 'completed', 'awaiting_bonus']

type Tracked = Pick<Tables<'tracked_offers'>, 'id' | 'status' | 'expected_bonus' | 'expected_payout_on'>
type Entry = Pick<Tables<'tracked_entries'>, 'tracked_id' | 'kind' | 'amount' | 'occurred_on'>

const cents = (n: number) => Math.round(n * 100)
/** Summed in cents so repeated additions never drift. */
export const sumOf = (entries: Entry[], kind: Entry['kind']) =>
  entries.reduce((s, e) => s + (e.kind === kind ? cents(e.amount ?? 0) : 0), 0) / 100

export function summarize(tracked: Tracked[], entries: Entry[], today: string) {
  const earned = sumOf(entries, 'bonus'), fees = sumOf(entries, 'fee')
  const received = new Map<string, number>()
  for (const e of entries) if (e.kind === 'bonus') received.set(e.tracked_id, (received.get(e.tracked_id) ?? 0) + (e.amount ?? 0))
  // A partly paid bonus still has the remainder pending.
  const owed = (t: Tracked) => Math.max(0, t.expected_bonus - (received.get(t.id) ?? 0))
  const pendingItems = tracked.filter((t) => PENDING.includes(t.status))
  const horizon = addDays(today, 60)
  const upcoming = pendingItems.filter((t) => t.expected_payout_on && t.expected_payout_on <= horizon)
  const total = (l: Tracked[]) => l.reduce((s, t) => s + cents(owed(t)), 0) / 100
  const month = today.slice(0, 7)
  const inPeriod = (prefix: string) => sumOf(entries.filter((e) => e.occurred_on.startsWith(prefix)), 'bonus')
  return {
    earned, fees, net: (cents(earned) - cents(fees)) / 100, pending: total(pendingItems), active: pendingItems.length,
    upcoming: total(upcoming), upcomingCount: upcoming.length, thisMonth: inPeriod(month), thisYear: inPeriod(today.slice(0, 4)),
  }
}

/** Bonuses received per calendar month, oldest first, ending with the current month. */
export function monthly(entries: Entry[], today: string, months = 12) {
  return Array.from({ length: months }, (_, i) => {
    const key = addMonths(`${today.slice(0, 7)}-01`, i - months + 1).slice(0, 7)
    return { key, bonus: sumOf(entries.filter((e) => e.occurred_on.startsWith(key)), 'bonus'), fees: sumOf(entries.filter((e) => e.occurred_on.startsWith(key)), 'fee') }
  })
}
export function yearly(entries: Entry[]) {
  const years = [...new Set(entries.filter((e) => e.kind === 'bonus' || e.kind === 'fee').map((e) => e.occurred_on.slice(0, 4)))].sort().reverse()
  return years.map((year) => {
    const own = entries.filter((e) => e.occurred_on.startsWith(year))
    const bonus = sumOf(own, 'bonus'), fees = sumOf(own, 'fee')
    return { year, bonus, fees, net: (cents(bonus) - cents(fees)) / 100 }
  })
}

/** Suggested dates from an opening date and what the offer says. */
export function planDates(opened: string, o: { qualification_days: number | null; payout_days: number | null; keep_open_days: number | null }) {
  const deadline_on = o.qualification_days ? addDays(opened, o.qualification_days) : null
  return {
    deadline_on,
    expected_payout_on: deadline_on && o.payout_days !== null ? addDays(deadline_on, o.payout_days) : null,
    keep_open_until: o.keep_open_days ? addDays(opened, o.keep_open_days) : null,
  }
}
export const safeNext = (next: string | null | undefined, fallback = '/dashboard') =>
  next && /^\/(?![/\\])[^\s\\]*$/.test(next) ? next : fallback
