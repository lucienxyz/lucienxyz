import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { OfferListPage } from '@/components/offer-list-page'
import { getActiveOffers, getCategories } from '@/lib/data'
import { categoriesOf } from '@/supabase/functions/_shared/offers.ts'

export const revalidate = 300
export const generateStaticParams = async () => (await getCategories()).map((c) => ({ id: c.id }))

export async function generateMetadata({ params }: PageProps<'/category/[id]'>): Promise<Metadata> {
  const { id } = await params
  const c = (await getCategories()).find((x) => x.id === id)
  return c ? { title: `${c.name}: current bonuses`, description: c.description, alternates: { canonical: `/category/${id}` } } : {}
}
export default async function Page({ params }: PageProps<'/category/[id]'>) {
  const { id } = await params
  const c = (await getCategories()).find((x) => x.id === id)
  if (!c) notFound()
  const offers = (await getActiveOffers()).filter((o) => categoriesOf(o).includes(id))
  return <OfferListPage title={`${c.name} bonuses`} intro={c.description} crumbs={[['Offers', '/offers'], [c.name]]} offers={offers} />
}
