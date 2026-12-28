import type { ReactNode } from 'react'
import type { ListOffer as Offer } from '@/lib/shape'
import { sortOffers } from '@/supabase/functions/_shared/offers.ts'
import { OfferCard, SavedProvider } from './offer-card'
import { Crumbs, Empty } from './ui'

export function OfferListPage({ title, intro, crumbs, offers, unconfirmed = [], children, header }: { title: string; intro: string; crumbs: [string, string?][]; offers: Offer[]; unconfirmed?: Offer[]; children?: ReactNode; header?: ReactNode }) {
  return (
    <div className="wrap">
      <Crumbs items={crumbs} />
      <div className="flex items-center gap-4">{header}<h1>{title}</h1></div>
      <p className="mt-3 mb-8 max-w-2xl text-muted">{intro}</p>
      <SavedProvider>
        {offers.length > 0 && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{sortOffers(offers, 'bonus').map((o) => <OfferCard key={o.id} offer={o} />)}</div>}
        {!offers.length && !unconfirmed.length && <Empty title="No verified offers here right now">Only offers we could check against a source are listed. <a className="link" href="/submit">Know of one? Send it in.</a></Empty>}
        {unconfirmed.length > 0 && <section className={offers.length ? 'mt-10' : ''}>
          <h2>State not confirmed</h2>
          <p className="mt-1 mb-4 max-w-prose text-sm text-muted">These banks do not say which states the offer covers. Check with the bank before you apply.</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{sortOffers(unconfirmed, 'bonus').map((o) => <OfferCard key={o.id} offer={o} />)}</div>
        </section>}
      </SavedProvider>
      {children}
    </div>
  )
}
