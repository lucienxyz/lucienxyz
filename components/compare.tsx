'use client'
import Link from 'next/link'
import { X } from 'lucide-react'
import type { Offer } from '@/lib/data'
import type { Fact } from '@/lib/facts'
import { compareStore } from '@/lib/client'
import { bonusText, money, shortDate } from '@/lib/format'
import { effortLabel, effortScore, estimateNet } from '@/supabase/functions/_shared/offers.ts'
import { Empty, StatusIcon } from './ui'

const ROWS = ['direct_deposit_required', 'min_opening_deposit', 'required_balance', 'required_transactions', 'qualification_days', 'payout_days', 'monthly_fee', 'fee_waiver', 'early_closure_fee', 'nationwide', 'new_customer_only', 'inquiry', 'chexsystems', 'online_opening', 'promo_code']

export function Compare({ items }: { items: { offer: Offer; facts: Fact[] }[] }) {
  const ids = compareStore.use()
  const chosen = ids.map((id) => items.find((i) => i.offer.id === id)).filter((x) => x !== undefined)
  if (!chosen.length) return <Empty title="Nothing to compare yet"><p>Use the scale icon on any offer to add it here. You can compare up to four.</p><Link href="/offers" className="btn btn-primary mt-4">Browse offers</Link></Empty>
  const best = Math.max(...chosen.map(({ offer }) => estimateNet(offer)?.net ?? -Infinity))
  return (
    <>
      <div className="card overflow-x-auto" tabIndex={0} role="region" aria-label="Comparison table">
        <table className="table" style={{ minWidth: `${9 + chosen.length * 12}rem` }}>
          <thead><tr><th className="sticky left-0 z-10 w-32 bg-card sm:w-44"><span className="sr-only">Detail</span></th>
            {chosen.map(({ offer: o }) => (
              <th key={o.id} className="min-w-44 align-top text-ink"><div className="flex items-start justify-between gap-1"><span><span className="block text-[0.8125rem] font-normal text-muted">{o.institution_name}</span><Link href={`/offers/${o.slug}`} className="text-sm hover:underline">{o.name}</Link></span>
                <button type="button" className="icon-btn -mt-2 -mr-2" aria-label={`Remove ${o.name}`} onClick={() => compareStore.toggle(o.id)}><X size={16} /></button></div></th>
            ))}</tr></thead>
          <tbody>
            <tr><th scope="row" className="sticky left-0 bg-card">Bonus</th>{chosen.map(({ offer: o }) => <td key={o.id} className="figure text-xl font-bold text-brand">{bonusText(o)}</td>)}</tr>
            <tr><th scope="row" className="sticky left-0 bg-card">Estimated net</th>{chosen.map(({ offer: o }) => { const n = estimateNet(o); return <td key={o.id} className="font-semibold">{n ? money(n.net) : 'n/a'}{n && n.net === best && chosen.length > 1 && <span className="tag tag-ok ml-2">Highest</span>}</td> })}</tr>
            <tr><th scope="row" className="sticky left-0 bg-card">Effort</th>{chosen.map(({ offer: o }) => <td key={o.id}>{effortLabel(effortScore(o))}</td>)}</tr>
            {ROWS.map((key) => {
              const cells = chosen.map((c) => c.facts.find((f) => f.key === key))
              return <tr key={key}><th scope="row" className="sticky left-0 bg-card">{cells[0]?.label}</th>{cells.map((f, i) => <td key={chosen[i].offer.id}>{f && <span className={`flex items-start gap-1.5 ${f.status === 'unknown' ? 'text-muted' : ''}`}><span className="mt-0.5"><StatusIcon status={f.status} /></span>{f.value}</span>}</td>)}</tr>
            })}
            <tr><th scope="row" className="sticky left-0 bg-card">Ends</th>{chosen.map(({ offer: o }) => <td key={o.id}>{o.expires_on ? shortDate(o.expires_on) : 'Not listed'}</td>)}</tr>
          </tbody>
        </table>
      </div>
      <button type="button" className="btn mt-4" onClick={() => compareStore.clear()}>Clear comparison</button>
    </>
  )
}
