import type { Metadata } from 'next'
import { SubmitOffer } from '@/components/public-forms'
import { getCategories } from '@/lib/data'
export const revalidate = 300
export const metadata: Metadata = { title: 'Submit an offer', description: 'Send us a bank bonus we have missed.', alternates: { canonical: '/submit' } }
export default async function Page() {
  return <div className="wrap max-w-2xl pt-8"><h1>Submit an offer</h1><p className="mt-2 mb-6 text-muted">Found a bonus we have not listed? Send the official link and we will check it.</p><SubmitOffer categories={await getCategories()} /></div>
}
