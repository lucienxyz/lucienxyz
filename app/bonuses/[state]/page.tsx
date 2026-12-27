import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { OfferListPage } from '@/components/offer-list-page'
import { getActiveOffers } from '@/lib/data'
import { slugify } from '@/lib/format'
import { applyFilters, EMPTY_FILTERS } from '@/supabase/functions/_shared/offers.ts'
import { STATES } from '@/supabase/functions/_shared/extract.ts'

export const revalidate = 300
export const generateStaticParams = () => Object.values(STATES).map((n) => ({ state: slugify(n) }))
const find = (slug: string) => Object.entries(STATES).find(([, n]) => slugify(n) === slug)

export async function generateMetadata({ params }: PageProps<'/bonuses/[state]'>): Promise<Metadata> {
  const s = find((await params).state)
  return s ? { title: `Bank bonuses in ${s[1]}`, description: `Bank account bonuses open to ${s[1]} residents, with requirements and fees.`, alternates: { canonical: `/bonuses/${slugify(s[1])}` } } : {}
}
export default async function Page({ params }: PageProps<'/bonuses/[state]'>) {
  const s = find((await params).state)
  if (!s) notFound()
  const { matches, unconfirmed } = applyFilters(await getActiveOffers(), { ...EMPTY_FILTERS, state: s[0] })
  return <OfferListPage title={`Bank bonuses in ${s[1]}`} intro={`Nationwide offers and offers limited to areas that include ${s[1]}. Some banks also require you to live near a branch.`} crumbs={[['Offers', '/offers'], [s[1]]]} offers={matches} unconfirmed={unconfirmed} />
}
