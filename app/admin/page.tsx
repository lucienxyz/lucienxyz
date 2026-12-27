import Link from 'next/link'
import { StatusTag, Table, Title } from '@/components/admin-fields'
import { when } from '@/lib/admin'
import { must } from '@/lib/data'
import { addDays, shortDate, today } from '@/lib/format'
import { supabaseServer } from '@/lib/supabase/server'
import { allRows } from '@/supabase/functions/_shared/pages.ts'

export default async function Page() {
  const db = await supabaseServer()
  const now = today()
  const [offers, runs, stale, broken] = await Promise.all([
    allRows((a, b) => db.from('offers').select('status,expires_on,verification').order('id').range(a, b)),
    db.from('job_runs').select('id,job,status,started_at,error').order('started_at', { ascending: false }).limit(60).then(must),
    db.from('offers').select('id,name,last_verified_at').eq('status', 'active').lt('last_verified_at', addDays(now, -14)).order('last_verified_at').limit(10).then(must),
    db.from('offers').select('id,name,official_url').eq('status', 'active').eq('link_ok', false).limit(10).then(must),
  ])
  const active = offers.filter((o) => o.status === 'active')
  const soon = active.filter((o) => o.expires_on && o.expires_on <= addDays(now, 14)).length
  const latest = [...new Map(runs.map((r) => [r.job, r] as const).reverse()).values()]
  const stats: [string, number, string][] = [['Active offers', active.length, '/admin/offers?status=active'], ['Drafts', offers.filter((o) => o.status === 'draft').length, '/admin/offers?status=draft'], ['Ending within 14 days', soon, '/admin/offers?status=active&sort=expires'], ['Partly verified', active.filter((o) => o.verification !== 'verified').length, '/admin/offers?status=active&verification=partial']]
  return (
    <>
      <Title action={<Link href="/admin/offers/new" className="btn btn-primary">New offer</Link>}>Overview</Title>
      <dl className="card grid grid-cols-2 divide-rule lg:grid-cols-4 lg:divide-x">{stats.map(([l, n, href]) => <div key={l} className="p-5"><dt className="text-sm text-muted"><Link href={href} className="hover:underline">{l}</Link></dt><dd className="figure text-3xl font-bold">{n}</dd></div>)}</dl>
      <div className="mt-8 grid gap-8 xl:grid-cols-2">
        <section><h2 className="mb-3 text-xl">Broken links</h2>{broken.length ? <ul className="card divide-y divide-rule">{broken.map((o) => <li key={o.id} className="px-4 py-3 text-sm"><Link href={`/admin/offers/${o.id}`} className="font-semibold underline">{o.name}</Link></li>)}</ul> : <p className="text-sm text-muted">None found.</p>}</section>
        <section><h2 className="mb-3 text-xl">Not verified in 14 days</h2>{stale.length ? <ul className="card divide-y divide-rule">{stale.map((o) => <li key={o.id} className="flex justify-between gap-3 px-4 py-3 text-sm"><Link href={`/admin/offers/${o.id}`} className="font-semibold underline">{o.name}</Link><span className="text-muted">{shortDate(o.last_verified_at)}</span></li>)}</ul> : <p className="text-sm text-muted">Everything is recent.</p>}</section>
      </div>
      <h2 className="mt-8 mb-3 text-xl">Latest job runs</h2>
      {latest.length ? <Table head={['Job', 'Result', 'Started']}>{latest.map((r) => <tr key={r.id}><td className="font-semibold">{r.job}</td><td><StatusTag s={r.status} />{r.error && <span className="ml-2 text-bad">{r.error}</span>}</td><td>{when(r.started_at)}</td></tr>)}</Table> : <p className="text-sm text-muted">No job has run yet.</p>}
    </>
  )
}
