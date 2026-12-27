import Link from 'next/link'
import { Plus, X } from 'lucide-react'
import { Columns } from '@/components/charts'
import { Submit } from '@/components/forms'
import { Empty } from '@/components/ui'
import { must } from '@/lib/data'
import { daysUntil, money, shortDate, today } from '@/lib/format'
import { monthly, PENDING, STATUSES, summarize, sumOf, yearly } from '@/lib/ledger'
import { supabaseServer } from '@/lib/supabase/server'
import { allRows } from '@/supabase/functions/_shared/pages.ts'
import { removeFilter, removeSaved } from './actions'

const monthName = (key: string, long = false) => new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-US', { month: long ? 'long' : 'short', ...(long ? { year: 'numeric' } : {}), timeZone: 'UTC' })

export default async function Page() {
  const db = await supabaseServer()
  const [tracked, entries, requirements, saved, filters] = await Promise.all([
    allRows((a, b) => db.from('tracked_offers').select('*').order('updated_at', { ascending: false }).order('id').range(a, b)),
    allRows((a, b) => db.from('tracked_entries').select('tracked_id,kind,amount,occurred_on').order('id').range(a, b)),
    allRows((a, b) => db.from('tracked_requirements').select('tracked_id,completed_on').order('id').range(a, b)),
    db.from('saved_offers').select('offer_id,offers(slug,name,expires_on,bonus_amount,status)').order('created_at', { ascending: false }).then(must),
    db.from('saved_filters').select('*').order('created_at', { ascending: false }).then(must),
  ])
  const now = today()
  const s = summarize(tracked, entries, now)
  const bars = monthly(entries, now).map((m) => ({ label: monthName(m.key), full: monthName(m.key, true), value: m.bonus }))
  const years = yearly(entries)
  const next = tracked.filter((t) => PENDING.includes(t.status)).flatMap((t) => [
    ...(['opened', 'in_progress'].includes(t.status) && t.deadline_on ? [{ t, date: t.deadline_on, what: 'Requirements due' }] : []),
    ...(['completed', 'awaiting_bonus'].includes(t.status) && t.expected_payout_on ? [{ t, date: t.expected_payout_on, what: 'Bonus expected' }] : []),
  ]).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6)

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2"><h1>My ledger</h1><Link href="/dashboard/new" className="btn btn-primary"><Plus size={18} />Track an account</Link></div>
      <section aria-label="Totals" className="card mt-6 grid gap-x-8 gap-y-5 p-5 sm:p-6 lg:grid-cols-[1.1fr_2fr]">
        <div className="lg:border-r lg:border-rule lg:pr-8">
          <p className="text-sm text-muted">Net rewards after fees</p>
          <p className="figure mt-1 text-4xl font-bold text-brand"><span className="total">{s.net < 0 ? '−' : ''}{money(Math.abs(s.net))}</span></p>
          <p className="mt-3 text-sm text-muted">{money(s.earned)} earned, {money(s.fees)} in fees</p>
        </div>
        <dl className="grid grid-cols-2 gap-5 sm:grid-cols-3">
          {([['Pending bonuses', money(s.pending), 'If every requirement is met'], ['Expected in 60 days', money(s.upcoming), `${s.upcomingCount} ${s.upcomingCount === 1 ? 'payout' : 'payouts'}`], ['Active accounts', String(s.active), 'Between opening and payout'],
            ['This month', money(s.thisMonth), 'Bonuses received'], ['This year', money(s.thisYear), 'Bonuses received'], ['All time', money(s.earned), 'Bonuses received']] as const).map(([k, v, note]) => (
            <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="figure text-xl font-bold">{v}</dd><p className="text-[0.8125rem] text-muted">{note}</p></div>
          ))}
        </dl>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card p-5 sm:p-6"><h2 className="mb-5">Bonuses by month</h2><Columns data={bars} title="Bonuses received" empty="Log a bonus on any account and it will show up here." />
          {years.length > 0 && <table className="table mt-5"><caption className="sr-only">Yearly totals</caption><thead><tr><th>Year</th><th className="num">Bonuses</th><th className="num">Fees</th><th className="num">Net</th></tr></thead><tbody>{years.map((y) => <tr key={y.year}><td>{y.year}</td><td className="num">{money(y.bonus)}</td><td className="num">{money(y.fees)}</td><td className="num font-bold">{money(y.net)}</td></tr>)}</tbody></table>}
        </section>
        <section className="card p-5 sm:p-6"><h2 className="mb-3">Coming up</h2>
          {next.length ? <ul className="divide-y divide-rule">{next.map(({ t, date, what }) => { const d = daysUntil(date, now); return (
            <li key={t.id + what}><Link href={`/dashboard/${t.id}`} className="flex min-h-14 items-center gap-3 py-2 hover:text-brand"><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{t.title}</span><span className="text-sm text-muted">{what} {shortDate(date, false)}</span></span><span className={`tag ${d < 0 ? 'tag-bad' : d <= 14 ? 'tag-warn' : 'tag-plain'}`}>{d < 0 ? `${-d} days ago` : d === 0 ? 'Today' : `${d} days`}</span></Link></li>) })}</ul>
            : <p className="text-sm text-muted">Deadlines and payouts appear here once you add dates to an account.</p>}
        </section>
      </div>

      <section className="mt-10">
        <h2 className="mb-4">Accounts</h2>
        {tracked.length ? (
          <div className="space-y-6">
            {STATUSES.filter(([k]) => tracked.some((t) => t.status === k)).map(([k, label]) => (
              <div key={k}><h3 className="mb-1 text-sm text-muted">{label}</h3>
                <ul className="card divide-y divide-rule">
                  {tracked.filter((t) => t.status === k).map((t) => {
                    const reqs = requirements.filter((r) => r.tracked_id === t.id), done = reqs.filter((r) => r.completed_on).length
                    const got = sumOf(entries.filter((e) => e.tracked_id === t.id), 'bonus')
                    return (
                      <li key={t.id}><Link href={`/dashboard/${t.id}`} className="flex min-h-16 items-center gap-4 px-4 py-3 hover:bg-sunken">
                        <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{t.title}</span><span className="text-sm text-muted">{t.institution_name}{t.opened_on && `, opened ${shortDate(t.opened_on)}`}</span></span>
                        {reqs.length > 0 && <span className="hidden text-sm text-muted sm:block">{done} of {reqs.length} steps</span>}
                        <span className={`figure font-bold ${got ? 'text-brand' : ''}`}>{money(got || t.expected_bonus)}</span>
                      </Link></li>
                    )
                  })}
                </ul></div>
            ))}
          </div>
        ) : <Empty title="Your ledger is empty"><p>Choose an offer and press Start tracking. Its requirements and deadlines are filled in for you.</p><Link href="/offers" className="btn btn-primary mt-4">Browse offers</Link></Empty>}
      </section>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <section><h2 className="mb-3">Saved offers</h2>
          {saved.length ? <ul className="card divide-y divide-rule">{saved.map(({ offer_id, offers: o }) => o && (
            <li key={offer_id} className="flex items-center gap-2 pr-1 pl-4"><Link href={`/offers/${o.slug}`} className="min-w-0 flex-1 py-3 hover:text-brand"><span className="block truncate font-semibold">{o.name}</span><span className="text-sm text-muted">{o.status === 'expired' ? 'Ended' : o.expires_on ? `Ends ${shortDate(o.expires_on)}` : 'No end date listed'}</span></Link><form action={removeSaved.bind(null, offer_id)}><Submit className="icon-btn"><X size={17} /><span className="sr-only">Remove {o.name}</span></Submit></form></li>))}</ul>
            : <p className="text-sm text-muted">Use the bookmark on any offer to keep it here.</p>}
        </section>
        <section><h2 className="mb-3">Search alerts</h2>
          {filters.length ? <ul className="card divide-y divide-rule">{filters.map((f) => (
            <li key={f.id} className="flex items-center gap-2 pr-1 pl-4"><Link href={`/offers?${f.query}`} className="min-w-0 flex-1 truncate py-3 font-semibold hover:text-brand">{f.name}</Link><form action={removeFilter.bind(null, f.id)}><Submit className="icon-btn"><X size={17} /><span className="sr-only">Remove alert {f.name}</span></Submit></form></li>))}</ul>
            : <p className="text-sm text-muted">Filter the offers page, then press Alert me to hear about new matches.</p>}
        </section>
      </div>
    </>
  )
}
export const dynamic = 'force-dynamic'
