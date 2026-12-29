import type { Metadata } from 'next'
import { Explorer } from '@/components/explorer'
import { getActiveOffers, getCategories } from '@/lib/data'

export const metadata: Metadata = {
  title: 'All bank bonuses and sign-up offers',
  description: 'Search and filter current bank account bonuses by state, direct deposit, balance, fees and time to qualify.',
  alternates: { canonical: '/offers' },
}

export default async function Page({ searchParams }: PageProps<'/offers'>) {
  const [offers, categories, params] = await Promise.all([getActiveOffers(), getCategories(), searchParams])
  const flat = new URLSearchParams(Object.entries(params).flatMap(([k, v]) => typeof v === 'string' ? [[k, v]] : []))
  return (
    <div className="index-directory wrap pt-8">
      <h1>Offers</h1>
      <p className="mt-2 mb-6 max-w-2xl text-muted">Ranked by advertised value by default. Net estimates assume you pay all fees.</p>
      <Explorer key={flat.get('_') ?? 'x'} offers={offers} categories={categories} initial={flat.toString()} />
    </div>
  )
}
