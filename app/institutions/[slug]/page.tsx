import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { OfferListPage } from '@/components/offer-list-page'
import { Monogram } from '@/components/ui'
import { getActiveOffers, getInstitutions } from '@/lib/data'

export const revalidate = 300
export const generateStaticParams = async () => (await getInstitutions()).map((i) => ({ slug: i.slug }))
const find = async (slug: string) => (await getInstitutions()).find((i) => i.slug === slug)

export async function generateMetadata({ params }: PageProps<'/institutions/[slug]'>): Promise<Metadata> {
  const i = await find((await params).slug)
  return i ? { title: `${i.name} bonuses`, description: `Current ${i.name} account bonuses, requirements and fees, with sources.`, alternates: { canonical: `/institutions/${i.slug}` } } : {}
}
export default async function Page({ params }: PageProps<'/institutions/[slug]'>) {
  const i = await find((await params).slug)
  if (!i) notFound()
  const offers = (await getActiveOffers()).filter((o) => o.institution_id === i.id)
  return <OfferListPage title={`${i.name} bonuses`} intro={i.description ?? `Current offers from ${i.name}, with the terms we could confirm.`} header={<Monogram name={i.name} color={i.brand_color} logo={i.logo_url} size={48} />} crumbs={[['Institutions', '/institutions'], [i.name]]} offers={offers} />
}
