import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Experiences, OfferActions, OpenAccount, ReportButton } from '@/components/offer-actions'
import { AccessTag, BonusFigure, EffortTag, Expiry, CompactOffers, SavedProvider } from '@/components/offer-card'
import { Crumbs, FactList, JsonLd, Monogram, Notice, StatusKey } from '@/components/ui'
import { getActiveOffers, getExperiences, getOffer, getOfferHistory, getOutboundLink } from '@/lib/data'
import { SITE_URL } from '@/lib/env'
import { reportedOnly, availability, checklist, eligibilityFacts, feeFacts, headline, requirementFacts } from '@/lib/facts'
import { bonusText, money, shortDate } from '@/lib/format'
import { annualizedReturn, categoriesOf, estimateNet, feesKnown, requiredFunds } from '@/supabase/functions/_shared/offers.ts'

export const revalidate = 300
// The most valuable offers are built ahead of time. The rest are built on their first visit, then cached.
export const generateStaticParams = async () => (await getActiveOffers()).slice(0, 120).map((o) => ({ slug: o.slug }))

export async function generateMetadata({ params }: PageProps<'/offers/[slug]'>): Promise<Metadata> {
  const o = await getOffer((await params).slug)
  if (!o) return {}
  const description = `${o.summary || o.name} Requirements, fees, eligibility and sources. Checked ${shortDate(o.last_verified_at)}.`.slice(0, 300)
  return {
    title: `${headline(o)}: ${o.name}`, description, alternates: { canonical: `/offers/${o.slug}` },
    openGraph: { title: headline(o), description, url: `/offers/${o.slug}` },
    robots: o.status === 'expired' ? { index: false, follow: true } : undefined,
  }
}

const HISTORY: Record<string, string> = {
  bonus_amount: 'Bonus', expires_on: 'End date', status: 'Status', monthly_fee: 'Monthly fee', direct_deposit_amount: 'Direct deposit', states: 'States',
  required_balance: 'Balance to hold', min_opening_deposit: 'Opening deposit', qualification_days: 'Days to qualify', promo_code: 'Promo code', tiers: 'Bonus tiers',
  nationwide: 'Nationwide', verification: 'Verification', name: 'Name', summary: 'Summary', promo_apy: 'Promotional rate', access: 'Who can use it',
}
const show = (v: unknown) => v === null || v === undefined ? 'unknown' : Array.isArray(v) ? (v.length ? v.map((x) => typeof x === 'object' ? JSON.stringify(x) : String(x)).join(', ') : 'none') : String(v)

export default async function Page({ params }: PageProps<'/offers/[slug]'>) {
  const o = await getOffer((await params).slug)
  if (!o) notFound()
  const [experiences, history, link, active] = await Promise.all([getExperiences(o.id), getOfferHistory(o.id), getOutboundLink(o.id), getActiveOffers()])
  const mine = categoriesOf(o).filter((c) => !['credit-union', 'other', 'referral'].includes(c) || c === o.category_id)
  const related = active.filter((x) => x.id !== o.id && (categoriesOf(x).some((c) => mine.includes(c)) || x.institution_id === o.institution_id))
    .sort((a, b) => Number(b.institution_id === o.institution_id) - Number(a.institution_id === o.institution_id) || Math.abs((a.bonus_amount ?? 0) - (o.bonus_amount ?? 0)) - Math.abs((b.bonus_amount ?? 0) - (o.bonus_amount ?? 0))).slice(0, 3)
  const net = estimateNet(o), yearly = annualizedReturn(o)
  const moved = history.find((h) => h.field === 'bonus_amount' && typeof h.old_value === 'number' && typeof h.new_value === 'number' && h.new_value === o.bonus_amount)
  const steps = checklist(o)
  const where = availability(o)
  const changes = history.filter((h) => h.field in HISTORY)
  const ended = o.status === 'expired'
  const panel = 'card p-4 sm:p-6'

  return (
    <SavedProvider>
      <JsonLd data={{ '@context': 'https://schema.org', '@graph': [
        { '@type': 'BreadcrumbList', itemListElement: [['Offers', '/offers'], [o.category_name, `/category/${o.category_id}`], [o.name, `/offers/${o.slug}`]].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE_URL + path })) },
        { '@type': 'WebPage', name: headline(o), url: `${SITE_URL}/offers/${o.slug}`, dateModified: o.updated_at, about: { '@type': o.category_id.includes('checking') || o.category_id.includes('savings') ? 'BankAccount' : 'FinancialProduct', name: o.name, provider: { '@type': 'Organization', name: o.institution_name }, ...(o.monthly_fee !== null ? { feesAndCommissionsSpecification: `Monthly fee: ${money(o.monthly_fee)}` } : {}) } },
      ] }} />
      <div className="wrap index-detail">
        <Crumbs items={[['Offers', '/offers'], [o.category_name, `/category/${o.category_id}`], [o.institution_name]]} />
        {ended && <div className="mb-5"><Notice tone="bad">This offer has ended. The details below are kept for reference.</Notice></div>}
        <header className="flex items-start gap-4">
          <Monogram name={o.institution_name} color={o.brand_color} logo={o.logo_url} size={52} />
          <div><Link href={`/institutions/${o.institution_slug}`} className="text-muted hover:underline">{o.institution_name}</Link><h1 className="text-2xl sm:text-3xl">{o.name}</h1>
            <div className="mt-2 flex flex-wrap gap-1.5"><span className={o.verification === 'verified' ? 'tag tag-ok' : 'tag tag-warn'}>{o.verification === 'verified' ? 'Verified' : reportedOnly(o) ? 'Reported' : 'Partly verified'} {shortDate(o.last_verified_at)}</span><Expiry date={o.expires_on} /><EffortTag offer={o} />{where && <span className="tag tag-plain">{where}</span>}<AccessTag offer={o} />{moved && <span className={`tag ${Number(moved.new_value) > Number(moved.old_value) ? 'tag-ok' : 'tag-plain'}`}>{Number(moved.new_value) > Number(moved.old_value) ? 'Raised' : 'Lowered'} from {bonusText({ ...o, bonus_amount: Number(moved.old_value), bonus_is_up_to: false })}</span>}{o.sponsored && <span className="tag tag-warn">Sponsored by {o.sponsored}</span>}</div></div>
        </header>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_23rem]">
          <aside className="card value-panel p-5 shadow-lift lg:sticky lg:top-20 lg:order-2">
            <p className="text-sm font-semibold text-muted">Advertised bonus</p>
            <p className="figure text-4xl font-bold text-brand"><BonusFigure offer={o} /></p>
            {o.bonus_type !== 'cash' && o.bonus_cash_value !== null && <p className="text-sm text-muted">Valued at about {money(o.bonus_cash_value)}</p>}
            {net && (
              <dl className="mt-3 border-t border-rule pt-3">
                <div className="line"><dt>Bonus value</dt><dd>{money(net.value)}</dd></div>
                <div className="line"><dt>Fees, {net.months} mo, not waived</dt><dd>−{money(net.fees)}</dd></div>
                <div className="line"><dt>Interest missed at 4%</dt><dd>−{money(net.opportunity)}</dd></div>
                <div className="mt-2 flex items-baseline justify-between border-t border-ink pt-2"><dt className="font-semibold">{feesKnown(o) ? 'Estimated net' : 'Before fees'}</dt><dd className="total figure text-xl font-bold">{money(net.net)}</dd></div>
                {yearly !== null && <div className="line mt-1"><dt>Yearly return on money held</dt><dd>{yearly.toLocaleString('en-US')}%</dd></div>}
              </dl>
            )}
            <p className="mt-3 text-[0.8125rem] text-muted">An estimate before tax, not a promise. {!feesKnown(o) && 'A fee is unknown and not included. '}{yearly !== null && `The yearly return is the bonus less fees on ${money(requiredFunds(o))} held ${o.balance_hold_days} days, without other interest. `}<Link href={`/calculator?offer=${o.slug}`} className="link">Adjust the numbers</Link></p>
            <div className="mt-4 grid gap-2">
              {!ended && <OpenAccount slug={o.slug} id={o.id} affiliate={!!link} label="Open account" />}
              {link && <p className="text-[0.8125rem] text-muted">We may earn a commission if you use this link. It does not affect rankings. <Link href="/disclosures" className="link">Disclosure</Link></p>}
            </div>
          </aside>

          <div className="min-w-0 space-y-6 lg:order-1">
            <section className={panel}>
              <h2>Qualification checklist</h2>
              <p className="mt-2 text-sm text-muted">{o.expires_on ? `Open by ${shortDate(o.expires_on)}` : 'Opening deadline unknown'}{o.payout_days !== null && ` · Payout about ${o.payout_days} days after qualifying`}</p>
              {steps.length ? <ol className="steps mt-5">{steps.map((s, i) => <li key={s.label} className="flex gap-3"><span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand">{i + 1}</span><span>{s.label}{o.qualification_days && s.kind !== 'other' ? `, within ${o.qualification_days} days` : ''}</span></li>)}</ol>
                : <p className="mt-3 text-muted">We could not confirm the exact steps. Read the official terms before you open the account.</p>}
              <div className="mt-4"><OfferActions id={o.id} slug={o.slug} name={o.name} /></div>
            </section>
            <section className={panel}>
              <h2>Overview</h2>
              {o.summary && <p className="mt-3 text-[1.0625rem]">{o.summary}</p>}
              {o.tiers.length > 0 && (
                <table className="table mt-4"><caption className="sr-only">Bonus tiers</caption><thead><tr><th className="num w-28">Bonus</th><th>What it takes</th></tr></thead>
                  <tbody>{o.tiers.map((t, i) => <tr key={i}><td className="num font-bold text-brand">{['points', 'miles'].includes(o.bonus_type) ? t.amount.toLocaleString('en-US') : o.bonus_type === 'apy' ? `${t.amount.toFixed(2)}%` : money(t.amount)}</td><td>{t.requirement}</td></tr>)}</tbody></table>
              )}
              <div className="mt-5 border-t border-rule pt-4"><StatusKey /></div>
            </section>
            <section className={panel}>
              <h2>Requirements</h2>
              <div className="mt-4 border-t border-rule"><FactList facts={requirementFacts(o)} /></div>
            </section>
            <section className={panel}><h2 className="mb-2">Who can get it</h2><FactList facts={eligibilityFacts(o)} /><p className="mt-3 text-sm text-muted">The institution decides who qualifies. Meeting these points does not guarantee approval.</p></section>
            <section className={panel}><h2 className="mb-2">Fees and how to avoid them</h2><FactList facts={feeFacts(o)} /></section>
            <section className={panel}>
              <h2>Important dates</h2>
              <dl className="mt-3">
                <div className="line"><dt>Open the account by</dt><dd>{o.expires_on ? shortDate(o.expires_on) : 'No end date listed'}</dd></div>
                <div className="line"><dt>Meet the requirements</dt><dd>{o.qualification_days ? `Within ${o.qualification_days} days` : 'Unknown'}</dd></div>
                <div className="line"><dt>Bonus expected</dt><dd>{o.payout_days !== null ? `About ${o.payout_days} days after qualifying` : 'Unknown'}</dd></div>
                {o.repeat_months !== null && <div className="line"><dt>May be eligible again</dt><dd>After {o.repeat_months} months</dd></div>}
              </dl>
            </section>
            <section className={panel}>
              <h2>Sources and verification</h2>
              <p className="mt-3">{o.verification === 'verified' ? 'The main terms were confirmed on the official page.' : reportedOnly(o) ? 'These terms are reported. We have not confirmed them on the official page.' : 'Some terms come from secondary sources and are marked as reported.'} Last checked {shortDate(o.last_verified_at)}.{o.link_ok === false && ' The official link failed on our latest check.'}</p>
              {o.needs_review && <p className="mt-2 text-sm font-semibold text-warn">Our latest reading of the official page did not match these terms. A person will check it.</p>}
              {o.verification_note && <p className="mt-2 text-sm text-muted">{o.verification_note}</p>}
              <ul className="mt-3 space-y-1 text-sm">
                <li><a className="link break-all" href={o.official_url} target="_blank" rel="nofollow noopener">Official offer page</a></li>
                {o.terms_url && <li><a className="link break-all" href={o.terms_url} target="_blank" rel="nofollow noopener">Official terms</a></li>}
              </ul>
              {o.discovery_url && new URL(o.discovery_url).host !== new URL(o.official_url).host && <p className="mt-2 text-sm text-muted">First noticed through {new URL(o.discovery_url).host.replace(/^www\./, '')}.</p>}
              {changes.length > 0 && (
                <details className="mt-4 border-t border-rule pt-3"><summary className="font-semibold">Change history ({changes.length})</summary>
                  <ul className="mt-2 space-y-1.5 text-sm">{changes.map((c) => <li key={c.id}><span className="text-muted">{shortDate(c.created_at)}</span> {HISTORY[c.field]}: {show(c.old_value).slice(0, 160)} → {show(c.new_value).slice(0, 160)}</li>)}</ul></details>
              )}
              <div className="mt-3 -ml-3"><ReportButton offerId={o.id} /></div>
            </section>
            <div className={panel}><Experiences offerId={o.id} items={experiences} /></div>
          </div>
        </div>
        {related.length > 0 && <section className="mt-12"><h2 className="mb-4">Related offers</h2><CompactOffers offers={related} /></section>}
      </div>
    </SavedProvider>
  )
}
