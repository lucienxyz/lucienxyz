'use client'
import Link from 'next/link'
import { useState } from 'react'
import { calculate, type CalcInput } from '@/lib/calculator'
import { money } from '@/lib/format'
import { Notice } from './ui'

type Preset = { slug: string; label: string } & Pick<CalcInput, 'bonus' | 'deposit' | 'holdDays' | 'monthlyFee' | 'feeMonths' | 'otherFees'>
const FIELDS: [keyof CalcInput, string, string, 'dollars' | 'plain' | 'percent', number][] = [
  ['bonus', 'Advertised bonus', '', 'dollars', 1_000_000],
  ['deposit', 'Money you must keep there', 'Opening deposit or required balance, whichever is larger', 'dollars', 10_000_000],
  ['holdDays', 'Days it stays there', '', 'plain', 1825],
  ['monthlyFee', 'Monthly fee', 'Enter 0 if you will meet the waiver', 'dollars', 1000],
  ['feeMonths', 'Months you will pay it', '', 'plain', 60],
  ['otherFees', 'Other fees', 'Early closure, wires, checks or annual fee', 'dollars', 10_000],
  ['benchmarkApy', 'APY you could earn elsewhere', '', 'percent', 100],
  ['accountApy', 'APY this account pays', '', 'percent', 100],
  ['taxRate', 'Your marginal tax rate', 'Leave at 0 for a before-tax estimate', 'percent', 60],
]
const START: CalcInput = { bonus: 300, deposit: 1500, holdDays: 90, monthlyFee: 12, feeMonths: 0, otherFees: 0, benchmarkApy: 4, accountApy: 0.01, taxRate: 0 }

export function CalculatorForm({ presets, selected }: { presets: Preset[]; selected: string }) {
  const [slug, setSlug] = useState(selected)
  const fromPreset = (s: string): CalcInput => {
    const p = presets.find((x) => x.slug === s)
    return p ? { ...START, bonus: p.bonus, deposit: p.deposit, holdDays: p.holdDays, monthlyFee: p.monthlyFee, feeMonths: p.monthlyFee ? p.feeMonths : 0, otherFees: p.otherFees } : START
  }
  const [raw, setRaw] = useState<Record<keyof CalcInput, string>>(() => stringify(fromPreset(selected)))
  const input = Object.fromEntries(FIELDS.map(([k, , , , max]) => [k, Math.min(max, Math.max(0, Number(raw[k]) || 0))])) as unknown as CalcInput
  const r = calculate(input)
  const signed = (n: number) => n > 0.004 ? `−${money(n, { cents: true })}` : n < -0.004 ? `+${money(-n, { cents: true })}` : money(0, { cents: true })
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_24rem]">
      <form className="card p-4 sm:p-6" onSubmit={(e) => e.preventDefault()}>
        <label className="block"><span className="label">Start from an offer</span>
          <select className="field" value={slug} onChange={(e) => { setSlug(e.target.value); setRaw((x) => ({ ...stringify(fromPreset(e.target.value)), benchmarkApy: x.benchmarkApy, taxRate: x.taxRate })) }}>
            <option value="">Enter my own numbers</option>{presets.map((p) => <option key={p.slug} value={p.slug}>{p.label}</option>)}
          </select>
        </label>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {FIELDS.map(([key, label, hint, unit, max]) => (
            <div key={key}><label className="label" htmlFor={key}>{label}</label>
              <span className="relative block">{unit === 'dollars' && <span aria-hidden="true" className="absolute top-1/2 left-3 -translate-y-1/2 text-muted">$</span>}
                <input id={key} type="number" inputMode="decimal" min={0} max={max} step="any" className={`field tabular-nums ${unit === 'dollars' ? 'pl-7' : ''} ${unit === 'percent' ? 'pr-8' : ''}`} value={raw[key]} onChange={(e) => setRaw({ ...raw, [key]: e.target.value })} aria-describedby={hint ? `${key}-hint` : undefined} />
                {unit === 'percent' && <span aria-hidden="true" className="absolute top-1/2 right-3 -translate-y-1/2 text-muted">%</span>}</span>
              {hint && <p id={`${key}-hint`} className="hint">{hint}</p>}
            </div>
          ))}
        </div>
      </form>
      <div className="space-y-4 lg:sticky lg:top-20">
        <section aria-label="Result" className="card p-5 shadow-lift">
          <dl>
            <div className="line"><dt>Bonus</dt><dd>{money(input.bonus, { cents: true })}</dd></div>
            <div className="line"><dt>Fees</dt><dd>{signed(r.fees)}</dd></div>
            <div className="line"><dt>Tax on the bonus</dt><dd>{signed(r.tax)}</dd></div>
            <div className="line"><dt>Interest given up</dt><dd>{signed(r.opportunityCost)}</dd></div>
          </dl>
          <p aria-live="polite" className="mt-3 flex items-baseline justify-between border-t border-ink pt-3"><span className="font-semibold">Estimated net</span><span className={`total figure text-3xl font-bold ${r.netProfit >= 0 ? 'text-brand' : 'text-bad'}`}>{r.netProfit < 0 ? '−' : ''}{money(Math.abs(r.netProfit), { cents: true })}</span></p>
          <p className="mt-4 text-sm"><span className="font-semibold">Annualized return: </span>{r.annualizedReturn === null ? 'needs a deposit and a holding period' : `${r.annualizedReturn.toLocaleString('en-US', { maximumFractionDigits: 1 })}%`}</p>
        </section>
        <Notice><strong>Annualized return is not APY.</strong> It stretches a one-time bonus across a year so you can compare offers of different lengths. The account does not pay this rate, and you cannot repeat the bonus on demand.</Notice>
        {r.netProfit < 0 && <Notice tone="warn">With these numbers the offer costs more than it pays.</Notice>}
      </div>
      <section className="prose lg:col-span-2">
        <h2>What this assumes</h2>
        <ul>
          <li>The bonus is paid in full. Missing one requirement usually means no bonus at all.</li>
          <li>Interest given up compares the two APYs on your deposit for the days you enter, compounded daily, after tax.</li>
          <li>Bank bonuses are generally taxed as interest income. Fees are not treated as deductible. <Link href="/guides/bank-bonus-taxes">Read about taxes</Link>.</li>
          <li>Annualized return is the after-fee, after-tax gain divided by the deposit, multiplied by 365 over the days held.</li>
        </ul>
      </section>
    </div>
  )
}
const stringify = (i: CalcInput) => Object.fromEntries(Object.entries(i).map(([k, v]) => [k, String(v)])) as Record<keyof CalcInput, string>
