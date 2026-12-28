import Link from 'next/link'
import { confirmTerms, reviewQueueItem } from '../actions'
import { Pager, StatusTag, Title } from '@/components/admin-fields'
import { ActionButton } from '@/components/confirm-button'
import { Empty } from '@/components/ui'
import { PAGE, pageOf, when } from '@/lib/admin'
import { supabaseServer } from '@/lib/supabase/server'

const KIND = { new_offer: 'New promotion', changed: 'Terms changed', expired: 'May have ended', broken_link: 'Broken link', blocked: 'Check by hand', stale: 'Overdue check', duplicate: 'Possible duplicate' }
interface Payload { url?: string; note?: string; amount?: number; found_on?: string; listed?: number | null; category?: string; http_status?: number; problems?: string[]; changes?: { field?: string; before?: unknown; after?: unknown }[] | string[]; redirected_to?: string | null }
export default async function Page({ searchParams }: PageProps<'/admin/queue'>) {
  const sp = await searchParams, page = pageOf(sp.page), done = sp.view === 'done', kind = Object.keys(KIND).find((k) => k === sp.kind) as keyof typeof KIND | undefined
  const db = await supabaseServer()
  let q = db.from('review_queue').select('*', { count: 'exact' })
  if (kind) q = q.eq('kind', kind)
  const { data, count, error } = await (done ? q.neq('status', 'pending') : q.eq('status', 'pending')).order('created_at', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1)
  if (error) throw new Error(error.message)
  return (
    <>
      <Title action={<Link className="btn" href={done ? '/admin/queue' : '/admin/queue?view=done'}>{done ? 'Waiting' : 'Reviewed'}</Link>}>Review queue</Title>
      <p className="mb-5 max-w-prose text-sm text-muted">Automatic checks put differences here. Nothing on the public site changes until you act.</p>
      <nav aria-label="Kinds" className="mb-4 flex flex-wrap gap-2"><Link href={`/admin/queue${done ? '?view=done' : ''}`} className={`btn btn-sm ${kind ? '' : 'btn-primary'}`}>All</Link>{Object.entries(KIND).map(([k, l]) => <Link key={k} href={`/admin/queue?${done ? 'view=done&' : ''}kind=${k}`} className={`btn btn-sm ${kind === k ? 'btn-primary' : ''}`}>{l}</Link>)}</nav>
      {data.length ? <ul className="grid gap-4">{data.map((r) => {
        const p = r.payload as unknown as Payload
        return (
          <li key={r.id} className="card p-5">
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted"><span className="tag tag-plain">{KIND[r.kind]}</span>{when(r.created_at)}{done && <StatusTag s={r.status} />}</p>
            <h2 className="mt-2 text-lg sm:text-lg">{r.title}</h2>
            {p.url && <p className="mt-1 text-sm"><a href={p.url} target="_blank" rel="noopener noreferrer" className="break-all underline">{p.url}</a></p>}
            {p.note && <p className="mt-2 max-w-prose text-sm">{p.note}</p>}
            <ul className="mt-3 list-disc pl-5 text-sm">
              {p.amount && <li>Amount found: ${p.amount.toLocaleString('en-US')}</li>}{p.listed != null && <li>Amount listed now: ${p.listed.toLocaleString('en-US')}</li>}{p.category && <li>Suggested category: {p.category.replace(/-/g, ' ')}</li>}{p.found_on && <li>Found on {p.found_on}</li>}{p.http_status && <li>The site answered with code {p.http_status}</li>}{p.redirected_to && <li>Now leads to {p.redirected_to}</li>}
              {p.problems?.map((x) => <li key={x}>{x}</li>)}{p.changes?.map((c, i) => <li key={i}>{typeof c === 'string' ? c : `${c.field}: ${JSON.stringify(c.before)} → ${JSON.stringify(c.after)}`}</li>)}
            </ul>
            {!done && <div className="mt-4 flex flex-wrap gap-2">
              {r.kind === 'new_offer' ? <Link href={`/admin/offers/new?queue=${r.id}`} className="btn btn-sm btn-primary">Create draft</Link> : r.offer_id && <>
                <Link href={`/admin/offers/${r.offer_id}`} className="btn btn-sm btn-primary">Edit offer</Link>
                <ActionButton run={confirmTerms.bind(null, r.id, r.offer_id)} question="Did you check the official page, and are the published terms still right?">Terms are still right</ActionButton>
                {r.kind === 'expired' && <ActionButton run={reviewQueueItem.bind(null, r.id, 'approved')} question="Mark this offer as expired on the public site?">Mark expired</ActionButton>}
                {r.kind !== 'expired' && <ActionButton run={reviewQueueItem.bind(null, r.id, 'approved')}>Handled</ActionButton>}
              </>}
              <ActionButton className="btn btn-sm btn-quiet" run={reviewQueueItem.bind(null, r.id, 'rejected')}>Dismiss</ActionButton>
            </div>}
          </li>
        )
      })}</ul> : <Empty title={done ? 'Nothing reviewed yet' : 'Nothing is waiting'} />}
      <Pager page={page} total={count ?? 0} size={PAGE} href={(n) => `/admin/queue?${done ? 'view=done&' : ''}${kind ? `kind=${kind}&` : ''}page=${n}`} />
    </>
  )
}
