import type { ReactNode } from 'react'
import type { Offer } from '@/lib/data'
import { sortOffers } from '@/supabase/functions/_shared/offers.ts'
import { OfferCard, SavedProvider } from './offer-card'
import { Crumbs, Empty } from './ui'

export function OfferListPage({ title, intro, crumbs, offers, children, header }: { title: string; intro: string; crumbs: [string, string?][]; offers: Offer[]; children?: ReactNode; header?: ReactNode }) {
  return (
    <div className="wrap">
      <Crumbs items={crumbs} />
      <div className="flex items-center gap-4">{header}<h1>{title}</h1></div>
      <p className="mt-3 mb-8 max-w-2xl text-muted">{intro}</p>
      <SavedProvider>
        {offers.length
          ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{sortOffers(offers, 'bonus').map((o) => <OfferCard key={o.id} offer={o} />)}</div>
          : <Empty title="No verified offers here right now">Only offers we could check against a source are listed. <a className="link" href="/submit">Know of one? Send it in.</a></Empty>}
      </SavedProvider>
      {children}
    </div>
  )
}
