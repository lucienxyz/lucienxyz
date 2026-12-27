import Link from 'next/link'
import { moderate } from '../actions'
import { StatusTag, Title } from '@/components/admin-fields'
import { ActionButton } from '@/components/confirm-button'
import { Empty } from '@/components/ui'
import { when } from '@/lib/admin'
import { must } from '@/lib/data'
import { money } from '@/lib/format'
import { supabaseServer } from '@/lib/supabase/server'

export default async function Page({ searchParams }: PageProps<'/admin/community'>) {
  const done = (await searchParams).view === 'done', db = await supabaseServer()
  const statuses = done ? ['approved' as const, 'rejected' as const] : ['pending' as const]
  const [subs, reports, exps] = await Promise.all([
    db.from('submissions').select('*').in('status', statuses).order('created_at', { ascending: false }).limit(100).then(must),
    db.from('offer_reports').select('*,offers(name)').in('status', statuses).order('created_at', { ascending: false }).limit(100).then(must),
    db.from('experiences').select('id,author_name,outcome,days_to_payout,deposit_source,body,status,created_at,offers(name,slug)').in('status', statuses).order('created_at', { ascending: false }).limit(100).then(must),
  ])
  const row = 'card p-5 text-sm'
  return (
    <>
      <Title action={<Link className="btn" href={done ? '/admin/community' : '/admin/community?view=done'}>{done ? 'Waiting' : 'Reviewed'}</Link>}>Community</Title>
      <h2 className="mb-3 text-xl">Submitted bonuses</h2>
      {subs.length ? <ul className="grid gap-4">{subs.map((s) => <li key={s.id} className={row}><p className="text-muted">{when(s.created_at)} {done && <StatusTag s={s.status} />}</p><h3 className="mt-1 text-base">{s.institution_name}: {s.offer_name}</h3><p className="mt-1">{s.bonus_amount === null ? 'No amount given' : money(s.bonus_amount)}</p><a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="break-all underline">{s.url}</a>{s.details && <p className="mt-2 whitespace-pre-wrap">{s.details}</p>}
        {!done && <div className="mt-4 flex gap-2"><Link className="btn btn-sm btn-primary" href={`/admin/offers/new?submission=${s.id}`}>Create draft</Link><ActionButton run={moderate.bind(null, 'submissions', String(s.id), 'rejected')}>Reject</ActionButton></div>}</li>)}</ul> : <Empty title="No submissions" />}
      <h2 className="mt-10 mb-3 text-xl">Reported problems</h2>
      {reports.length ? <ul className="grid gap-4">{reports.map((r) => <li key={r.id} className={row}><p className="text-muted">{when(r.created_at)} {done && <StatusTag s={r.status} />}</p><h3 className="mt-1 text-base">{r.offers?.name}{r.field ? `: ${r.field.replace(/_/g, ' ')}` : ''}</h3><p className="mt-2 whitespace-pre-wrap">{r.message}</p>
        {!done && <div className="mt-4 flex flex-wrap gap-2"><Link className="btn btn-sm" href={`/admin/offers/${r.offer_id}`}>Open offer</Link><ActionButton run={moderate.bind(null, 'offer_reports', String(r.id), 'approved')}>Fixed</ActionButton><ActionButton run={moderate.bind(null, 'offer_reports', String(r.id), 'rejected')}>Dismiss</ActionButton></div>}</li>)}</ul> : <Empty title="No reports" />}
      <h2 className="mt-10 mb-3 text-xl">Experiences</h2>
      {exps.length ? <ul className="grid gap-4">{exps.map((e) => <li key={e.id} className={row}><p className="text-muted">{e.author_name}, {when(e.created_at)} {done && <StatusTag s={e.status} />}</p><h3 className="mt-1 text-base">{e.offers?.name}</h3><p className="mt-1">{e.outcome.replace(/_/g, ' ')}{e.days_to_payout !== null && `, ${e.days_to_payout} days to payout`}{e.deposit_source && `, deposit from ${e.deposit_source}`}</p><p className="mt-2 whitespace-pre-wrap">{e.body}</p>
        <div className="mt-4 flex gap-2">{e.status !== 'approved' && <ActionButton className="btn btn-sm btn-primary" run={moderate.bind(null, 'experiences', e.id, 'approved')}>Publish</ActionButton>}{e.status !== 'rejected' && <ActionButton run={moderate.bind(null, 'experiences', e.id, 'rejected')}>{done ? 'Take down' : 'Reject'}</ActionButton>}</div></li>)}</ul> : <Empty title="No experiences" />}
    </>
  )
}
