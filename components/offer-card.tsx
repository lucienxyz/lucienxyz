'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Bookmark, BookmarkCheck, Scale } from 'lucide-react'
import { compareStore, hasSession } from '@/lib/client'
import { reportedOnly, availability, directDeposit } from '@/lib/facts'
import { bonusText, daysUntil, money, shortDate } from '@/lib/format'
import type { ListOffer as Offer } from '@/lib/shape'
import { effortLabel, estimateNet, feesKnown, requiredFunds } from '@/supabase/functions/_shared/offers.ts'
import { Monogram } from './ui'

const Saved = createContext<{ ids: Set<string>; toggle: (id: string) => void }>({ ids: new Set(), toggle: () => {} })

export function SavedProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<Set<string>>(new Set())
  const router = useRouter()
  // The current set lives in a ref so quick clicks see each other; toggles wait for the first load so it cannot undo them.
  const current = useRef<Set<string>>(new Set())
  const loaded = useRef<Promise<void> | null>(null)
  const load = useCallback(() => loaded.current ??= (async () => {
    const { supabaseBrowser } = await import('@/lib/supabase/browser')
    const { data } = await supabaseBrowser().from('saved_offers').select('offer_id')
    current.current = new Set(data?.map((r) => r.offer_id)); setIds(current.current)
  })(), [])
  useEffect(() => { if (hasSession()) void load() }, [load])
  const toggle = useCallback(async (id: string) => {
    if (!hasSession()) { router.push(`/login?next=${encodeURIComponent(location.pathname + location.search)}`); return }
    const { supabaseBrowser } = await import('@/lib/supabase/browser')
    await load()
    const had = current.current.has(id)
    const flip = (on: boolean) => { const n = new Set(current.current); if (on) n.add(id); else n.delete(id); current.current = n; setIds(n) }
    flip(!had)
    const db = supabaseBrowser()
    const { error } = had ? await db.from('saved_offers').delete().eq('offer_id', id) : await db.from('saved_offers').insert({ offer_id: id })
    if (error) flip(had)
  }, [load, router])
  return <Saved value={useMemo(() => ({ ids, toggle }), [ids, toggle])}>{children}</Saved>
}

export function SaveButton({ id, name, full }: { id: string; name: string; full?: boolean }) {
  const { ids, toggle } = use(Saved)
  const on = ids.has(id)
  const Icon = on ? BookmarkCheck : Bookmark
  return (
    <button type="button" className={full ? 'btn w-full' : 'icon-btn'} aria-pressed={on} onClick={() => toggle(id)} aria-label={full ? undefined : `Save ${name}`} title={on ? 'Saved' : 'Save'}>
      <Icon size={19} />{full && (on ? 'Saved' : 'Save offer')}
    </button>
  )
}
export function CompareButton({ id, name, full }: { id: string; name: string; full?: boolean }) {
  const on = compareStore.use().includes(id)
  const [limit, setLimit] = useState(false)
  return (
    <>
      <button type="button" className={full ? 'btn w-full' : 'icon-btn'} aria-pressed={on} title={on ? 'Remove from comparison' : 'Compare'}
        onClick={() => setLimit(!compareStore.toggle(id))} aria-label={full ? undefined : `Compare ${name}`}>
        <Scale size={19} />{full && (on ? 'Added to compare' : 'Compare')}
      </button>
      <span role="status" className={limit ? 'text-xs text-warn' : 'sr-only'}>{limit ? `You can compare up to ${compareStore.max}.` : ''}</span>
    </>
  )
}

export function Expiry({ date }: { date: string | null }) {
  if (!date) return <span className="tag tag-plain">No end date listed</span>
  const d = daysUntil(date)
  if (d < 0) return <span className="tag tag-bad">Ended {shortDate(date)}</span>
  return <span className={`tag ${d <= 14 ? 'tag-warn' : 'tag-plain'}`}>{d === 0 ? 'Ends today' : d <= 14 ? `Ends in ${d} ${d === 1 ? 'day' : 'days'}` : `Ends ${shortDate(date)}`}</span>
}
export const EffortTag = ({ offer }: { offer: Offer }) => { const l = effortLabel(offer); return <span className="tag tag-plain">{l ? `${l} to qualify` : 'Requirements not confirmed'}</span> }

export function BonusFigure({ offer: o }: { offer: Offer }) {
  const text = bonusText({ ...o, bonus_is_up_to: false })
  return <>{o.bonus_is_up_to && <span className="mr-1 text-[0.45em] font-semibold tracking-normal">Up to </span>}{text}</>
}

/** Marks offers that need an invitation, and offers whose official page no longer shows the listed terms. */
export const AccessTag = ({ offer: o }: { offer: Pick<Offer, 'access' | 'needs_review'> }) => <>
  {o.access === 'targeted' && <span className="tag tag-warn">Selected customers only</span>}
  {o.access === 'referral' && <span className="tag tag-warn">Needs a referral</span>}
  {o.needs_review && <span className="tag tag-warn">Terms may have changed</span>}
</>

const funds = (o: Offer) => { const f = requiredFunds(o); return f === null ? 'Unknown' : f === 0 ? 'None' : money(f) }
const verified = (o: Offer) => `${o.verification === 'verified' ? 'Verified' : reportedOnly(o) ? 'Reported' : 'Partly verified'} ${shortDate(o.last_verified_at, false)}`

export function OfferCard({ offer: o }: { offer: Offer }) {
  const net = estimateNet(o)
  return (
    <article className="card relative flex flex-col p-4 transition-shadow hover:shadow-lift sm:p-5">
      <div className="flex items-start gap-3">
        <Monogram name={o.institution_name} color={o.brand_color} logo={o.logo_url} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-muted">{o.institution_name}</p>
          <h3 className="leading-snug"><Link href={`/offers/${o.slug}`} className="after:absolute after:inset-0 hover:underline">{o.name}</Link></h3>
        </div>
        {o.sponsored && <span className="tag tag-warn" title={`Paid placement by ${o.sponsored}`}>Sponsored</span>}
      </div>
      <p className="mt-4 flex items-end justify-between gap-3">
        <span className="figure text-3xl leading-none font-bold text-brand"><BonusFigure offer={o} /></span>
        {net && <span className="text-right text-sm text-muted">{!feesKnown(o) ? 'Before fees' : 'Est. net'} <span className="total figure font-bold whitespace-nowrap text-ink">{money(Math.round(net.net))}</span></span>}
      </p>
      <dl className="mt-4 border-t border-rule pt-3">
        <div className="line"><dt>Direct deposit</dt><dd>{directDeposit(o) ?? 'Unknown'}</dd></div>
        <div className="line"><dt>Money needed</dt><dd>{funds(o)}</dd></div>
        <div className="line"><dt>Time to qualify</dt><dd>{o.qualification_days === null ? 'Unknown' : `${o.qualification_days} days`}</dd></div>
        <div className="line"><dt>Available in</dt><dd>{availability(o) ?? 'Unknown'}</dd></div>
      </dl>
      <div className="mt-3 flex flex-wrap gap-1.5"><Expiry date={o.expires_on} /><EffortTag offer={o} /><AccessTag offer={o} /></div>
      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
        <span className={`text-[0.8125rem] ${o.verification === 'verified' ? 'text-muted' : 'text-warn'}`}>{verified(o)}</span>
        <span className="relative z-10 -mr-2 -mb-2 flex items-center"><SaveButton id={o.id} name={o.name} /><CompareButton id={o.id} name={o.name} /></span>
      </div>
    </article>
  )
}

export function OfferTable({ offers }: { offers: Offer[] }) {
  return (
    <div className="card overflow-x-auto">
      <table className="table min-w-[52rem]">
        <caption className="sr-only">Offers</caption>
        <thead><tr><th>Offer</th><th className="num">Bonus</th><th className="num">Est. net</th><th className="num">Direct deposit</th><th className="num">Money needed</th><th>Available in</th><th>Ends</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {offers.map((o) => {
            const net = estimateNet(o)
            return (
              <tr key={o.id} className="hover:bg-sunken/60">
                <td><Link href={`/offers/${o.slug}`} className="font-semibold hover:underline">{o.name}</Link><span className="block text-[0.8125rem] text-muted">{o.institution_name}{o.sponsored ? ' (sponsored)' : ''}{o.access === 'referral' ? ', needs a referral' : o.access === 'targeted' ? ', selected customers only' : ''}</span></td>
                <td className="num font-bold text-brand">{bonusText(o)}</td><td className="num">{net ? money(Math.round(net.net)) : 'n/a'}{net && !feesKnown(o) && <span className="block text-[0.8125rem] text-muted">before fees</span>}</td>
                <td className="num">{directDeposit(o) ?? 'Unknown'}</td><td className="num">{funds(o)}</td>
                <td>{availability(o) ?? 'Unknown'}</td><td className="whitespace-nowrap">{o.expires_on ? shortDate(o.expires_on) : 'Not listed'}</td>
                <td className="py-0 whitespace-nowrap"><SaveButton id={o.id} name={o.name} /><CompareButton id={o.id} name={o.name} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function CompactOffer({ offer: o }: { offer: Offer }) {
  const net = estimateNet(o)
  const tasks = [
    o.direct_deposit_required && (o.direct_deposit_amount ? `${money(o.direct_deposit_amount)} direct deposit` : 'Direct deposit'),
    o.required_balance && `Hold ${money(o.required_balance)}${o.balance_hold_days ? ' for ' + o.balance_hold_days + ' days' : ''}`,
    o.spend_amount && `Spend ${money(o.spend_amount)}`,
    o.required_transactions && `${o.required_transactions} transactions`,
  ].filter(Boolean)
  if (!tasks.length && o.min_opening_deposit) tasks.push(`Open with ${money(o.min_opening_deposit)}`)
  return (
    <article className="index-row relative text-sm">
      <div className="flex items-center gap-3">
        <Monogram name={o.institution_name} color={o.brand_color} logo={o.logo_url} />
        <div>
          <p className="text-xs text-muted">{o.institution_name}</p>
          <h3 className="my-1 text-[15px]"><Link href={`/offers/${o.slug}`} className="after:absolute after:inset-0 hover:underline">{o.name}</Link></h3>
          <div className="flex flex-wrap items-center gap-1 text-xs">
            <span className={o.verification === 'verified' ? 'text-brand' : 'text-warn'}>{verified(o)}</span>
            <AccessTag offer={o} />{o.sponsored && <span className="tag tag-warn">Sponsored</span>}
          </div>
        </div>
      </div>
      <div className="reward">
        <p className="figure text-xl font-bold"><BonusFigure offer={o} /></p>
        {net && <p className="text-xs text-muted">{feesKnown(o) ? 'Est. net' : 'Before fees'} {money(Math.round(net.net))}</p>}
      </div>
      <div>{tasks.join(' · ') || 'See terms'}{o.qualification_days ? <span className="block text-xs text-muted">Within {o.qualification_days} days</span> : null}</div>
      <div><Expiry date={o.expires_on} /></div>
      <div className="row-actions relative flex"><SaveButton id={o.id} name={o.name} /><CompareButton id={o.id} name={o.name} /></div>
    </article>
  )
}

export function CompactOffers({ offers, grid = false }: { offers: Offer[]; grid?: boolean }) {
  return (
    <div className={grid ? 'index-grid grid gap-4 sm:grid-cols-2 xl:grid-cols-3' : 'index-list'}>
      {!grid && <div className="index-head" aria-hidden="true"><span>Institution &amp; offer</span><span>Bonus</span><span>Requirements</span><span>Deadline</span></div>}
      {offers.map(o => <CompactOffer key={o.id} offer={o} />)}
    </div>
  )
}
