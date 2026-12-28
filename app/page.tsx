import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { OfferCard, SavedProvider } from '@/components/offer-card'
import { JsonLd, Monogram } from '@/components/ui'
import { getActiveOffers, getArticles, getCategories, type ListOffer as Offer } from '@/lib/data'
import { SITE_URL } from '@/lib/env'
import { bonusText, money, shortDate, today } from '@/lib/format'
import { categoriesOf, estimateNet, sortOffers } from '@/supabase/functions/_shared/offers.ts'

export const revalidate = 300
export const metadata = { alternates: { canonical: '/' } }

/** The hero is a real entry worked out the way the product works everything out. */
function Statement({ o }: { o: Offer }) {
  const net = estimateNet(o)
  if (!net) return null
  return (
    <figure className="card rise p-5 shadow-lift sm:p-6">
      <figcaption className="flex items-center gap-3 border-b border-rule pb-4">
        <Monogram name={o.institution_name} color={o.brand_color} logo={o.logo_url} />
        <span className="min-w-0"><span className="block text-sm text-muted">{o.institution_name}</span><span className="block truncate font-display font-bold">{o.name}</span></span>
      </figcaption>
      <dl className="py-3">
        <div className="line"><dt>Advertised bonus</dt><dd>{money(net.value, { cents: true })}</dd></div>
        <div className="line"><dt>Fees over {net.months} months, if not waived</dt><dd>−{money(net.fees, { cents: true })}</dd></div>
        <div className="line"><dt>Interest missed at 4% APY</dt><dd>−{money(net.opportunity, { cents: true })}</dd></div>
      </dl>
      <p className="flex items-baseline justify-between border-t border-ink pt-3"><span className="font-semibold">Estimated net</span><span className="total figure text-3xl font-bold text-brand">{money(net.net, { cents: true })}</span></p>
      <Link href={`/offers/${o.slug}`} className="btn mt-5 w-full">See the requirements</Link>
    </figure>
  )
}

export default async function Home() {
  const [offers, categories, articles] = await Promise.all([getActiveOffers(), getCategories(), getArticles()])
  const checking = offers.filter((o) => o.category_id === 'personal-checking')
  const top = sortOffers(checking.filter((o) => o.verification === 'verified').length >= 3 ? checking.filter((o) => o.verification === 'verified') : checking, 'net')
  const ending = sortOffers(offers.filter((o) => o.expires_on && o.expires_on >= today()), 'expiring').slice(0, 5)
  const count = (id: string) => offers.filter((o) => categoriesOf(o).includes(id)).length
  const hero = top.find((o) => (o.monthly_fee ?? 0) > 0) ?? top[0] ?? offers[0]
  return (
    <SavedProvider>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'ChurnLedger', url: SITE_URL, potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/offers?q={search_term_string}`, 'query-input': 'required name=search_term_string' } }} />
      <section className="border-b border-rule">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] items-center gap-10 py-10 sm:py-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div>
            <h1 className="text-4xl sm:text-5xl">Bank bonuses, worked out to the last dollar</h1>
            <p className="mt-4 max-w-xl text-lg text-muted">Find bonuses. Track requirements. Maximize rewards. Every offer lists its source, when it was last checked and what it is worth after fees.</p>
            <form action="/offers" className="mt-7 flex max-w-lg gap-2">
              <label className="min-w-0 flex-1"><span className="sr-only">Search by bank or offer</span><input name="q" type="search" className="field min-h-12" placeholder="Search by bank or offer" /></label>
              <button className="btn btn-primary min-h-12">Search</button>
            </form>
            <ul className="mt-4 flex flex-wrap gap-2 text-sm">
              {[['/offers?nodd=1', 'No direct deposit'], ['/offers?nofee=1', 'No monthly fee'], ['/offers?nationwide=1', 'Nationwide'], ['/offers?sort=expiring', 'Ending soon']].map(([href, label]) => (
                <li key={href}><Link href={href} className="inline-flex min-h-9 items-center rounded-full border border-edge px-3.5 font-semibold hover:bg-sunken">{label}</Link></li>
              ))}
            </ul>
          </div>
          {hero && <Statement o={hero} />}
        </div>
      </section>

      <section className="wrap pt-12">
        <div className="mb-5 flex items-end justify-between gap-4"><h2>Top checking bonuses by net value</h2><Link href="/offers?cat=personal-checking&sort=net" className="link inline-flex shrink-0 items-center gap-1 text-sm">See all <ArrowRight size={15} /></Link></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{top.slice(0, 6).map((o) => <OfferCard key={o.id} offer={o} />)}</div>
      </section>

      <section className="wrap grid gap-10 pt-14 lg:grid-cols-2">
        <div>
          <h2 className="mb-3">Ending soon</h2>
          <ul className="divide-y divide-rule border-y border-rule">
            {ending.map((o) => (
              <li key={o.id}><Link href={`/offers/${o.slug}`} className="flex min-h-14 items-center gap-3 py-2 hover:bg-sunken">
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{o.name}</span><span className="text-sm text-muted">{o.institution_name}</span></span>
                <span className="text-right"><span className="figure block font-bold text-brand">{bonusText(o)}</span><span className="text-sm text-muted">{shortDate(o.expires_on, false)}</span></span>
              </Link></li>
            ))}
            {!ending.length && <li className="py-6 text-sm text-muted">No listed offers have an upcoming end date.</li>}
          </ul>
        </div>
        <div>
          <h2 className="mb-3">Browse by type</h2>
          <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
            {categories.map((c) => (
              <li key={c.id} className="border-b border-rule"><Link href={`/category/${c.id}`} className="flex min-h-12 items-center justify-between gap-3 text-sm font-semibold hover:text-brand">{c.name}<span className="font-normal text-muted tabular-nums">{count(c.id)}</span></Link></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="wrap pt-14">
        <div className="grid gap-8 rounded-lg bg-brand p-6 text-on-brand sm:p-10 lg:grid-cols-[1.3fr_1fr] lg:items-center">
          <div>
            <h2>Opened an account? Put it in your ledger.</h2>
            <p className="mt-3 max-w-xl opacity-90">Log direct deposits, balances and fees. See which deadline comes next and what you have actually earned. We never ask for bank logins, Social Security numbers or account numbers.</p>
          </div>
          <div className="lg:text-right"><Link href="/dashboard" className="btn border-on-brand bg-on-brand text-brand hover:bg-on-brand hover:opacity-90">Start tracking</Link></div>
        </div>
      </section>

      {articles.length > 0 && (
        <section className="wrap pt-14">
          <h2 className="mb-4">Learn the rules first</h2>
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {articles.slice(0, 6).map((a) => (
              <li key={a.id} className="border-t border-rule py-4"><Link href={`/guides/${a.slug}`} className="font-display font-bold hover:underline">{a.title}</Link><p className="mt-1 text-sm text-muted">{a.description}</p></li>
            ))}
          </ul>
        </section>
      )}
    </SavedProvider>
  )
}
