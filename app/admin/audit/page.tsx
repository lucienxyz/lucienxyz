import { Pager, Table, Title } from '@/components/admin-fields'
import { PAGE, pageOf, when } from '@/lib/admin'
import { supabaseServer } from '@/lib/supabase/server'

export default async function Page({ searchParams }: PageProps<'/admin/audit'>) {
  const page = pageOf((await searchParams).page), db = await supabaseServer()
  const { data, count, error } = await db.from('audit_log').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1)
  if (error) throw new Error(error.message)
  const actors = [...new Set(data.map((r) => r.actor).filter((x): x is string => !!x))]
  const { data: names } = await db.from('profiles').select('id,display_name').in('id', actors)
  const name = new Map(names?.map((n) => [n.id, n.display_name]))
  const diff = (b: unknown, a: unknown) => { const x = (b ?? {}) as Record<string, unknown>, y = (a ?? {}) as Record<string, unknown>; return [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => k !== 'updated_at' && JSON.stringify(x[k]) !== JSON.stringify(y[k])) }
  return (
    <>
      <Title>Audit log</Title>
      {data.length ? <Table head={['When', 'Who', 'Action', 'What changed']}>{data.map((r) => { const keys = diff(r.before, r.after); return <tr key={r.id}><td className="whitespace-nowrap">{when(r.created_at)}</td><td>{r.actor ? name.get(r.actor) ?? r.actor.slice(0, 8) : 'System'}</td><td>{r.action.toLowerCase()} {r.entity.replace(/_/g, ' ')}</td><td className="max-w-lg"><details><summary>{r.action.toLowerCase() === 'update' ? keys.slice(0, 5).join(', ').replace(/_/g, ' ') || 'No field changes' : 'Details'}</summary><pre className="mt-2 text-xs break-all whitespace-pre-wrap">{keys.map((k) => `${k}: ${JSON.stringify((r.before as Record<string, unknown> | null)?.[k])} → ${JSON.stringify((r.after as Record<string, unknown> | null)?.[k])}`).join('\n')}</pre></details></td></tr> })}</Table> : <p className="text-muted">Nothing recorded yet.</p>}
      <Pager page={page} total={count ?? 0} size={PAGE} href={(p) => `/admin/audit?page=${p}`} />
    </>
  )
}
