import { IndexArt } from '@/components/index-art'
import { STATES } from '@/supabase/functions/_shared/extract.ts'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { CompactOffers, SavedProvider } from '@/components/offer-card'
import { JsonLd } from '@/components/ui'
import { getActiveOffers, getArticles, getCategories, getOutboundLink } from '@/lib/data'
import { featuredReferrals } from '@/lib/featured-referrals'
import { SITE_URL } from '@/lib/env'
import { today } from '@/lib/format'
import { categoriesOf, sortOffers } from '@/supabase/functions/_shared/offers.ts'

export const revalidate = 300
export const metadata = { alternates: { canonical: '/' } }

export default async function Home() {
  const [offers, categories, articles] = await Promise.all([getActiveOffers(), getCategories(), getArticles()])
  const featured = await featuredReferrals(offers, process.env.FEATURED_REFERRAL_SLUGS ?? '', today(), getOutboundLink)
  const checking = offers.filter((o) => categoriesOf(o).includes('personal-checking'))
  const top = sortOffers(checking.filter((o) => o.verification === 'verified').length >= 3 ? checking.filter((o) => o.verification === 'verified') : checking, 'net')
  const ending = sortOffers(offers.filter((o) => o.expires_on && o.expires_on >= today()), 'expiring').slice(0, 5)
  const count = (id: string) => offers.filter((o) => categoriesOf(o).includes(id)).length
  return (
    <SavedProvider>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Bonus Index', url: SITE_URL, potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/offers?q={search_term_string}`, 'query-input': 'required name=search_term_string' } }} />
      {featured.length > 0 && (
        <section aria-labelledby="featured-title" className="wrap py-7 sm:py-10">
          <h2 id="featured-title" className="text-2xl sm:text-3xl">Featured referral offers</h2>
          <p className="mt-2 mb-5 text-sm text-muted">
            We feature these offers because we may earn a referral bonus if you qualify. <Link className="link" href="/disclosures">How we earn</Link>
          </p>
          <CompactOffers offers={featured} />
        </section>
      )}
      <section className="index-hero">
        <IndexArt />
        <div className="wrap relative">
          <p className="mb-4 flex items-center gap-2 text-sm font-semibold text-brand"><span className="size-2 rounded-full bg-brand" />{offers.length} active offers</p>
          <h1>Find your next <br />bank bonus.</h1>
          <p className="mt-4 max-w-md text-muted">Compare requirements, deadlines and what you could earn after fees.</p>
          <form action="/offers" className="finder card mt-7 grid items-end gap-4 p-4 shadow-lift sm:grid-cols-2 lg:grid-cols-4 lg:p-6">
            <label><span className="label">Your state</span><select name="state" className="field">
              <option value="">Any state</option>
              {Object.entries(STATES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
            </select></label>
            <label><span className="label">Account type</span><select name="cat" className="field">
              <option value="">All accounts</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label>
            <label><span className="label">Money available</span><select name="maxdep" className="field">
              <option value="">Any amount</option>
              {[0, 100, 1000, 5000, 15000, 50000].map(n => <option key={n} value={n}>Up to ${n.toLocaleString('en-US')}</option>)}
            </select></label>
            <button className="btn btn-primary">Find offers <ArrowRight size={17} /></button>
          </form>
        </div>
      </section>
      <section className="wrap pt-9">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2>Top checking bonuses</h2>
          <Link href="/offers?cat=personal-checking&sort=net" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand">See all <ArrowRight size={15} /></Link>
        </div>
        <CompactOffers offers={top.slice(0, 6)} />
      </section>
      <section className="wrap pt-9">
        <h2 className="mb-4">Ending soon</h2>
        {ending.length ? <CompactOffers offers={ending} /> : <p>No upcoming deadlines listed.</p>}
      </section>
      <section className="wrap pt-9">
        <div>
          <h2 className="mb-3">Search all offers</h2>
          <form action="/offers" className="mb-3 flex max-w-xl gap-2">
            <label className="min-w-0 flex-1"><span className="sr-only">Search by bank or offer</span><input name="q" type="search" className="field" placeholder="Search by bank or offer" /></label>
            <button className="btn btn-primary">Search</button>
          </form>
          <div className="mb-8 flex flex-wrap gap-2">
            {[['nodd', 'No direct deposit'], ['nofee', 'No monthly fee'], ['nationwide', 'Nationwide']].map(([key, label]) => (
              <Link key={key} href={`/offers?${key}=1`} className="btn btn-sm">{label}</Link>
            ))}
          </div>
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
