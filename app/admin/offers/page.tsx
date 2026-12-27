import Link from 'next/link'
import { Pager, StatusTag, Table, Title } from '@/components/admin-fields'
import { PAGE, pageOf } from '@/lib/admin'
import { bonusText, shortDate } from '@/lib/format'
import { supabaseServer } from '@/lib/supabase/server'

const STATUSES = ['active', 'draft', 'expired', 'archived'] as const
export default async function Page({ searchParams }: PageProps<'/admin/offers'>) {
  const sp = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])) as Record<string, string | undefined>
  const page = pageOf(sp.page), db = await supabaseServer()
  let q = db.from('offers').select('id,name,status,verification,bonus_amount,bonus_type,bonus_is_up_to,expires_on,last_verified_at,link_ok,institutions(name)', { count: 'exact' })
  const status = STATUSES.find((s) => s === sp.status)
  if (status) q = q.eq('status', status)
  if (sp.verification === 'partial') q = q.neq('verification', 'verified')
  if (sp.q) q = q.ilike('name', `%${sp.q.replace(/[%_\\]/g, '\\$&')}%`)
  q = sp.sort === 'expires' ? q.order('expires_on', { nullsFirst: false }) : q.order('updated_at', { ascending: false })
  const { data, count, error } = await q.range((page - 1) * PAGE, page * PAGE - 1)
  if (error) throw new Error(error.message)
  const href = (o: Record<string, string | number | undefined>) => `/admin/offers?${new URLSearchParams(Object.entries({ ...sp, page: undefined, ...o }).flatMap(([k, v]) => v ? [[k, String(v)]] : []))}`
  return (
    <>
      <Title action={<Link href="/admin/offers/new" className="btn btn-primary">New offer</Link>}>Offers</Title>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href={href({ status: undefined })} className={`btn btn-sm ${!status ? 'btn-primary' : ''}`}>All</Link>{STATUSES.map((s) => <Link key={s} href={href({ status: s })} className={`btn btn-sm capitalize ${status === s ? 'btn-primary' : ''}`}>{s}</Link>)}
        <form className="ml-auto flex gap-2"><label htmlFor="q" className="sr-only">Search offers</label><input id="q" name="q" type="search" defaultValue={sp.q} placeholder="Search by name" className="field" />{status && <input type="hidden" name="status" value={status} />}<button className="btn">Search</button></form>
      </div>
      {data.length ? <Table head={['Offer', ['Bonus', 'num'], 'Status', 'Verification', 'Checked', 'Ends']}>{data.map((o) => (
        <tr key={o.id}><td><Link href={`/admin/offers/${o.id}`} className="font-semibold underline">{o.name}</Link><span className="block text-muted">{o.institutions?.name}</span></td><td className="num">{bonusText(o)}</td><td><StatusTag s={o.status} />{o.link_ok === false && <span className="tag tag-bad ml-1">broken link</span>}</td><td><StatusTag s={o.verification} /></td><td>{o.last_verified_at ? shortDate(o.last_verified_at) : 'Never'}</td><td>{o.expires_on ? shortDate(o.expires_on) : 'Unknown'}</td></tr>
      ))}</Table> : <p className="text-muted">No offers match.</p>}
      <Pager page={page} total={count ?? 0} size={PAGE} href={(p) => href({ page: p })} />
    </>
  )
}
