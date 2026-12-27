import type { Metadata } from 'next'
import { Compare } from '@/components/compare'
import { getActiveOffers } from '@/lib/data'
import { eligibilityFacts, feeFacts, requirementFacts } from '@/lib/facts'

export const revalidate = 300
export const metadata: Metadata = { title: 'Compare offers', description: 'Compare up to four bank bonuses side by side.', alternates: { canonical: '/compare' } }

export default async function Page() {
  const offers = (await getActiveOffers()).map((o) => ({ offer: o, facts: [...requirementFacts(o), ...feeFacts(o), ...eligibilityFacts(o)] }))
  return <div className="wrap pt-8"><h1 className="mb-6">Compare offers</h1><Compare items={offers} /></div>
}
