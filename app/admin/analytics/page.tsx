import Link from 'next/link'
import { Table, Title } from '@/components/admin-fields'
import { Columns } from '@/components/charts'
import { shortDate } from '@/lib/format'
import { supabaseServer } from '@/lib/supabase/server'

interface Data { daily: { day: string; views: number; clicks: number }[]; pages: { path: string; n: number }[]; clicks: { name: string; slug: string; n: number; affiliate: number }[]; searches: { query: string; n: number; results: number | null }[]; referrers: { host: string; n: number }[]; devices: { device: string; n: number }[] }
const List = ({ title, head, rows }: { title: string; head: string; rows: [string, number, string?][] }) => <section><h2 className="mb-3 text-xl">{title}</h2>{rows.length ? <Table head={[head, ['Count', 'num']]}>{rows.map(([l, n, note]) => <tr key={l}><td className="break-all">{l}{note && <span className="block text-muted">{note}</span>}</td><td className="num">{n}</td></tr>)}</Table> : <p className="text-sm text-muted">Nothing recorded yet.</p>}</section>
export default async function Page({ searchParams }: PageProps<'/admin/analytics'>) {
  const picked = Number((await searchParams).days)
  const range = [7, 30, 90].includes(picked) ? picked : 30
  const { data, error } = await (await supabaseServer()).rpc('admin_analytics', { p_days: range })
  if (error) throw new Error(error.message)
  const a = data as unknown as Data
  const bars = (k: 'views' | 'clicks') => a.daily.map((d) => ({ label: shortDate(d.day, false), full: shortDate(d.day), value: d[k] }))
  const sum = (k: 'views' | 'clicks') => a.daily.reduce((s, d) => s + d[k], 0).toLocaleString('en-US')
  return (
    <>
      <Title action={<nav aria-label="Range" className="flex gap-2">{[7, 30, 90].map((d) => <Link key={d} href={`?days=${d}`} aria-current={range === d ? 'page' : undefined} className={`btn btn-sm ${range === d ? 'btn-primary' : ''}`}>{d} days</Link>)}</nav>}>Traffic</Title>
      <div className="grid gap-6 xl:grid-cols-2">{(['views', 'clicks'] as const).map((k) => <section key={k} className="card p-5"><h2 className="text-sm font-semibold text-muted sm:text-sm">{k === 'views' ? 'Page views' : 'Clicks to institutions'}</h2><p className="figure mb-4 text-3xl font-bold">{sum(k)}</p><Columns data={bars(k)} title={k === 'views' ? 'Page views' : 'Clicks'} format="count" empty="Nothing recorded yet" /></section>)}</div>
      <div className="mt-8 grid gap-8 xl:grid-cols-2">
        <List title="Popular pages" head="Page" rows={a.pages.map((p) => [p.path, p.n])} />
        <List title="Clicks by offer" head="Offer" rows={a.clicks.map((c) => [c.name, c.n, c.affiliate ? `${c.affiliate} through a paid link` : undefined])} />
        <List title="Searches" head="Search" rows={a.searches.map((s) => [s.query, s.n, s.results === 0 ? 'Found nothing' : undefined])} />
        <div className="grid content-start gap-8"><List title="Where visitors came from" head="Site" rows={a.referrers.map((r) => [r.host, r.n])} /><List title="Devices" head="Device" rows={a.devices.map((d) => [d.device, d.n])} /></div>
      </div>
      <p className="mt-6 text-sm text-muted">Counted without cookies, IP addresses, or account details.</p>
    </>
  )
}
