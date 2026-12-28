import Link from 'next/link'
import { notFound } from 'next/navigation'
import { StatusTag, Table, Title } from '@/components/admin-fields'
import { OfferForm } from '@/components/offer-form'
import { options, when } from '@/lib/admin'
import { must } from '@/lib/data'
import { supabaseServer } from '@/lib/supabase/server'

const show = (v: unknown) => v === null || v === undefined ? 'Unknown' : typeof v === 'object' ? JSON.stringify(v) : String(v)
export default async function Page({ params }: PageProps<'/admin/offers/[id]'>) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const db = await supabaseServer()
  const { data: offer } = await db.from('offers').select('*').eq('id', id).maybeSingle()
  if (!offer) notFound()
  const [opts, changes, checks, sources] = await Promise.all([options(),
    db.from('offer_changes').select('id,field,old_value,new_value,source,created_at').eq('offer_id', id).order('created_at', { ascending: false }).limit(50).then(must),
    db.from('verification_checks').select('id,outcome,http_status,checked_at,findings').eq('offer_id', id).order('checked_at', { ascending: false }).limit(25).then(must),
    db.from('offer_sources').select('id,url,kind,active,last_outcome,last_checked_at,next_check_at').eq('offer_id', id).order('created_at').then(must)])
  return (
    <>
      <Title action={<span className="flex gap-2">{['active', 'expired'].includes(offer.status) && <Link href={`/offers/${offer.slug}`} className="btn">View page</Link>}<a href={offer.official_url} target="_blank" rel="noopener noreferrer" className="btn">Official page</a></span>}>{offer.name}</Title>
      <OfferForm key={offer.updated_at} offer={offer} {...opts} />
      {Array.isArray(offer.evidence) && offer.evidence.length > 0 && <><h2 className="mt-10 mb-3 text-xl">Quotes from the official page</h2><ul className="card divide-y divide-rule">{(offer.evidence as { url: string; quote: string }[]).map((e, i) => <li key={i} className="px-5 py-3 text-sm"><q>{e.quote}</q><span className="block break-all text-muted">{e.url}</span></li>)}</ul></>}
      <h2 className="mt-10 mb-3 text-xl">Pages being checked</h2>
      {sources.length ? <Table head={['Address', 'Result', 'Checked', 'Next check']}>{sources.map((s) => <tr key={s.id}><td className="max-w-md break-all">{s.url}</td><td>{s.active ? <StatusTag s={s.last_outcome ?? 'not checked'} /> : 'Off'}</td><td>{when(s.last_checked_at)}</td><td>{s.active ? when(s.next_check_at) : 'Off'}</td></tr>)}</Table> : <p className="text-sm text-muted">None. Save the offer to start checks.</p>}
      <h2 className="mt-10 mb-3 text-xl">Verification history</h2>
      {checks.length ? <Table head={['Checked', 'Result', 'Response', 'Findings']}>{checks.map((c) => <tr key={c.id}><td className="whitespace-nowrap">{when(c.checked_at)}</td><td><StatusTag s={c.outcome} /></td><td>{c.http_status ?? 'None'}</td><td className="max-w-md"><details><summary>Details</summary><pre className="mt-2 text-xs break-all whitespace-pre-wrap">{JSON.stringify(c.findings, null, 1)}</pre></details></td></tr>)}</Table> : <p className="text-sm text-muted">No automatic check has run yet.</p>}
      <h2 className="mt-10 mb-3 text-xl">Change history</h2>
      {changes.length ? <Table head={['When', 'Field', 'Before', 'After', 'Source']}>{changes.map((c) => <tr key={c.id}><td className="whitespace-nowrap">{when(c.created_at)}</td><td>{c.field.replace(/_/g, ' ')}</td><td className="max-w-56 break-words">{show(c.old_value)}</td><td className="max-w-56 break-words">{show(c.new_value)}</td><td>{c.source}</td></tr>)}</Table> : <p className="text-sm text-muted">No changes yet.</p>}
    </>
  )
}
