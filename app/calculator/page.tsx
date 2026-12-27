import type { Metadata } from 'next'
import { CalculatorForm } from '@/components/calculator'
import { getActiveOffers } from '@/lib/data'
import { cashValue, commitmentDays, requiredFunds } from '@/supabase/functions/_shared/offers.ts'

export const metadata: Metadata = {
  title: 'Bank bonus calculator', description: 'Estimate what a bank bonus is worth after fees, tax and the interest you give up.', alternates: { canonical: '/calculator' },
}
export default async function Page({ searchParams }: PageProps<'/calculator'>) {
  const { offer } = await searchParams
  const presets = (await getActiveOffers()).filter((o) => cashValue(o) !== null).map((o) => ({
    slug: o.slug, label: `${o.institution_name}: ${o.name}`, bonus: cashValue(o)!, deposit: requiredFunds(o) ?? 0,
    holdDays: o.balance_hold_days ?? o.qualification_days ?? 90, monthlyFee: o.monthly_fee ?? 0,
    feeMonths: Math.max(1, Math.ceil(commitmentDays(o) / 30)), otherFees: o.annual_fee ?? 0,
  })).sort((a, b) => a.label.localeCompare(b.label))
  return (
    <div className="wrap pt-8">
      <h1>Bonus calculator</h1>
      <p className="mt-2 mb-8 max-w-2xl text-muted">See what a bonus is worth once fees, tax and missed interest are counted.</p>
      <CalculatorForm presets={presets} selected={typeof offer === 'string' ? offer : ''} />
    </div>
  )
}
