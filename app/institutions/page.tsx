import type { Metadata } from 'next'
import Link from 'next/link'
import { Monogram } from '@/components/ui'
import { getActiveOffers, getInstitutions } from '@/lib/data'

export const revalidate = 300
export const metadata: Metadata = { title: 'Institutions', description: 'Banks, credit unions and brokerages with offers tracked on ChurnLedger.', alternates: { canonical: '/institutions' } }

export default async function Page() {
  const [list, offers] = await Promise.all([getInstitutions(), getActiveOffers()])
  return (
    <div className="wrap pt-8">
      <h1 className="mb-6">Institutions</h1>
      <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((i) => {
          const n = offers.filter((o) => o.institution_id === i.id).length
          return <li key={i.id} className="border-b border-rule"><Link href={`/institutions/${i.slug}`} className="flex min-h-16 items-center gap-3 hover:text-brand"><Monogram name={i.name} color={i.brand_color} logo={i.logo_url} size={36} /><span className="flex-1 font-semibold">{i.name}</span><span className="text-sm text-muted">{n} {n === 1 ? 'offer' : 'offers'}</span></Link></li>
        })}
      </ul>
    </div>
  )
}
