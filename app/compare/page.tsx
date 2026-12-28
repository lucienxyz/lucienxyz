import type { Metadata } from 'next'
import { Compare } from '@/components/compare'

export const metadata: Metadata = { title: 'Compare offers', description: 'Compare up to four bank bonuses side by side.', alternates: { canonical: '/compare' } }

export default function Page() {
  return <div className="wrap pt-8"><h1 className="mb-6">Compare offers</h1><Compare /></div>
}
