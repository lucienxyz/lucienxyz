import Link from 'next/link'
import { StatusTag, Table, Title } from '@/components/admin-fields'
import { must } from '@/lib/data'
import { shortDate } from '@/lib/format'
import { supabaseServer } from '@/lib/supabase/server'

export default async function Page() {
  const rows = await (await supabaseServer()).from('articles').select('id,title,status,reviewed_on').order('sort').then(must)
  return <><Title action={<Link href="/admin/articles/new" className="btn btn-primary">New guide</Link>}>Guides</Title>{rows.length ? <Table head={['Guide', 'Status', 'Facts checked']}>{rows.map((a) => <tr key={a.id}><td><Link className="font-semibold underline" href={`/admin/articles/${a.id}`}>{a.title}</Link></td><td><StatusTag s={a.status} /></td><td>{a.reviewed_on ? shortDate(a.reviewed_on) : 'Never'}</td></tr>)}</Table> : <p className="text-muted">No guides yet.</p>}</>
}
