import Link from 'next/link'
import { notFound } from 'next/navigation'
import { X } from 'lucide-react'
import { ActionForm, Submit } from '@/components/forms'
import { Requirement } from '@/components/requirement'
import { Notice } from '@/components/ui'
import { must } from '@/lib/data'
import { daysUntil, money, shortDate, today } from '@/lib/format'
import { STATUSES, sumOf } from '@/lib/ledger'
import { supabaseServer } from '@/lib/supabase/server'
import { addEntry, addRequirement, deleteEntry, deleteTracked, updateTracked } from '../actions'

const KINDS = { direct_deposit: 'Direct deposit', transaction: 'Transaction', balance: 'Balance check', fee: 'Fee paid', bonus: 'Bonus received', note: 'Note' }
const DATES = [['opened_on', 'Date opened'], ['deadline_on', 'Requirements due'], ['expected_payout_on', 'Bonus expected'], ['keep_open_until', 'Keep open until'], ['closed_on', 'Date closed'], ['next_eligible_on', 'May be eligible again']] as const

export default async function Page({ params }: PageProps<'/dashboard/[id]'>) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const db = await supabaseServer()
  const { data: t } = await db.from('tracked_offers').select('*,offers(slug,status)').eq('id', id).maybeSingle()
  if (!t) notFound()
  const [reqs, entries] = await Promise.all([
    db.from('tracked_requirements').select('*').eq('tracked_id', id).order('sort').order('label').then(must),
    db.from('tracked_entries').select('*').eq('tracked_id', id).order('occurred_on', { ascending: false }).order('created_at', { ascending: false }).then(must),
  ])
  const now = today()
  const deposits = sumOf(entries, 'direct_deposit'), fees = sumOf(entries, 'fee'), bonus = sumOf(entries, 'bonus')
  const ddTarget = reqs.find((r) => r.kind === 'direct_deposit')?.target ?? null
  const txTarget = reqs.find((r) => r.kind === 'transactions')?.target ?? null
  const transactions = entries.filter((e) => e.kind === 'transaction').length
  const step = STATUSES.findIndex(([k]) => k === t.status)
  const late = t.deadline_on && ['opened', 'in_progress'].includes(t.status) ? daysUntil(t.deadline_on, now) : null
  const closeRisk = t.keep_open_until && t.keep_open_until > now && t.status !== 'closed'
  const progress = (label: string, have: number, want: number, text: string) => (
    <div><p className="flex justify-between text-sm"><span>{label}</span><span className="font-semibold tabular-nums">{text}</span></p>
      <div role="progressbar" aria-label={label} aria-valuenow={Math.min(have, want)} aria-valuemin={0} aria-valuemax={want} className="mt-1.5 h-2 overflow-hidden rounded-full bg-sunken"><div className="h-full rounded-full bg-chart" style={{ width: `${Math.min(100, (have / want) * 100)}%` }} /></div></div>
  )
  return (
    <>
      <header className="pt-2"><p className="text-muted">{t.institution_name}</p><h1 className="text-2xl sm:text-3xl">{t.title}</h1>
        {t.offers && <Link href={`/offers/${t.offers.slug}`} className="link text-sm">View the offer terms</Link>}</header>
      <ol aria-label="Progress" className="mt-5 flex gap-1.5">
        {STATUSES.map(([k, l], i) => <li key={k} aria-current={i === step ? 'step' : undefined} className="flex-1"><span className={`block h-1.5 rounded-full ${i <= step ? 'bg-chart' : 'bg-rule'}`} /><span className={`mt-1.5 hidden text-xs lg:block ${i === step ? 'font-bold' : 'text-muted'}`}>{l}</span></li>)}
      </ol>
      <p className="mt-2 text-sm font-semibold lg:hidden">{STATUSES[step][1]}</p>
      <div className="mt-4 space-y-3">
        {late !== null && late < 0 && <Notice tone="bad">The qualifying deadline passed {-late} {late === -1 ? 'day' : 'days'} ago. Ask the institution whether you still qualify.</Notice>}
        {late !== null && late >= 0 && late <= 21 && <Notice tone="warn">{late === 0 ? 'Requirements are due today.' : `${late} ${late === 1 ? 'day' : 'days'} left to finish the requirements.`}</Notice>}
        {closeRisk && ['bonus_received', 'awaiting_bonus'].includes(t.status) && <Notice>Closing before {shortDate(t.keep_open_until)} could trigger a fee or cost you the bonus.</Notice>}
      </div>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <section className="card p-5"><h2>Checklist</h2>
            {(ddTarget || txTarget) && <div className="mt-4 space-y-4">{ddTarget ? progress('Direct deposits logged', deposits, ddTarget, `${money(deposits)} of ${money(ddTarget)}`) : null}{txTarget ? progress('Transactions logged', transactions, txTarget, `${transactions} of ${txTarget}`) : null}</div>}
            <ul className="mt-3 divide-y divide-rule">{reqs.map((r) => <Requirement key={r.id} id={r.id} trackedId={id} label={r.label} due={r.due_on} done={r.completed_on} />)}{!reqs.length && <li className="py-3 text-sm text-muted">No steps yet.</li>}</ul>
            <ActionForm action={addRequirement.bind(null, id)} reset className="mt-4 grid gap-3 border-t border-rule pt-4 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
              <label><span className="label">New step</span><input name="label" required minLength={2} maxLength={200} className="field" /></label><label><span className="label">Due</span><input name="due_on" type="date" className="field" /></label><Submit className="btn">Add step</Submit>
            </ActionForm>
          </section>
          <section className="card p-5"><h2>Activity</h2>
            <dl className="mt-3"><div className="line"><dt>Direct deposits</dt><dd>{money(deposits)}</dd></div><div className="line"><dt>Fees paid</dt><dd>{money(fees)}</dd></div><div className="line"><dt>Bonuses received</dt><dd>{money(bonus)}</dd></div></dl>
            <p className="mt-2 flex items-baseline justify-between border-t border-ink pt-2"><span className="font-semibold">Net so far</span><span className="total figure text-lg font-bold">{bonus < fees ? '−' : ''}{money(Math.abs(bonus - fees))}</span></p>
            <ActionForm action={addEntry.bind(null, id)} reset className="mt-5 grid grid-cols-2 gap-3 border-t border-rule pt-4">
              <label><span className="label">Type</span><select name="kind" className="field">{Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
              <label><span className="label">Amount ($)</span><input name="amount" type="number" inputMode="decimal" min={0} step="0.01" className="field" /></label>
              <label><span className="label">Date</span><input name="occurred_on" type="date" required defaultValue={now} className="field" /></label>
              <label><span className="label">Note</span><input name="note" maxLength={500} className="field" /></label>
              <div className="col-span-2"><Submit>Add entry</Submit></div>
            </ActionForm>
            <ul className="mt-5 divide-y divide-rule">{entries.map((e) => (
              <li key={e.id} className="flex items-center gap-3 py-1.5"><span className="w-24 shrink-0 text-sm text-muted">{shortDate(e.occurred_on)}</span><span className="min-w-0 flex-1"><span className="font-semibold">{KINDS[e.kind]}</span>{e.note && <span className="block text-sm text-muted">{e.note}</span>}</span>{e.amount !== null && <span className="font-semibold tabular-nums">{e.kind === 'fee' ? '−' : ''}{money(e.amount)}</span>}<form action={deleteEntry.bind(null, e.id)}><Submit className="icon-btn" confirm="Delete this entry?"><X size={16} /><span className="sr-only">Delete entry</span></Submit></form></li>))}</ul>
          </section>
        </div>
        <section className="card p-5"><h2 className="mb-4">Details</h2>
          <ActionForm key={t.updated_at} action={updateTracked.bind(null, id)} className="grid grid-cols-2 gap-4">
            <label className="col-span-2"><span className="label">Status</span><select name="status" className="field" defaultValue={t.status}>{STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label><span className="label">Expected bonus ($)</span><input name="expected_bonus" type="number" inputMode="decimal" min={0} step="0.01" defaultValue={t.expected_bonus} className="field" /></label>
            <label><span className="label">Minimum balance ($)</span><input name="min_balance" type="number" inputMode="decimal" min={0} step="0.01" defaultValue={t.min_balance ?? ''} className="field" /></label>
            {DATES.map(([k, l]) => <label key={k}><span className="label">{l}</span><input name={k} type="date" defaultValue={t[k] ?? ''} className="field" /></label>)}
            <label className="col-span-2"><span className="label">Notes</span><textarea name="notes" maxLength={4000} defaultValue={t.notes ?? ''} className="field" /><span className="hint">Do not store account numbers or passwords.</span></label>
            <div className="col-span-2"><Submit className="btn btn-primary w-full">Save details</Submit></div>
          </ActionForm>
          <form action={deleteTracked.bind(null, id)} className="mt-4 border-t border-rule pt-4"><Submit className="btn btn-danger w-full" confirm="Delete this account and its history from your ledger?">Delete from ledger</Submit></form>
        </section>
      </div>
    </>
  )
}
