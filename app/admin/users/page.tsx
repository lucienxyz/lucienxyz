import { notFound } from 'next/navigation'
import { setUser } from '../actions'
import { Check, Select, Title } from '@/components/admin-fields'
import { ActionForm, Submit } from '@/components/forms'
import { shortDate } from '@/lib/format'
import { getViewer, supabaseServer } from '@/lib/supabase/server'

export default async function Page({ searchParams }: PageProps<'/admin/users'>) {
  const viewer = await getViewer()
  if (viewer?.role !== 'admin') notFound()
  const { q } = await searchParams, search = typeof q === 'string' ? q.trim() : ''
  const { data, error } = await (await supabaseServer()).rpc('admin_list_users', { p_search: search || undefined })
  if (error) throw new Error(error.message)
  return (
    <>
      <Title action={<form className="flex gap-2"><label htmlFor="q" className="sr-only">Search users</label><input id="q" name="q" type="search" defaultValue={search} placeholder="Name or email" className="field" /><button className="btn">Search</button></form>}>Users</Title>
      <p className="mb-4 text-sm text-muted">You can see how many accounts a member tracks, but not their ledger.</p>
      {data.length ? <div className="card divide-y divide-rule">{data.map((u) => (
        <details key={u.id}><summary className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm"><strong className="break-all">{u.email}</strong><span className="text-muted">{u.display_name}</span>{u.role !== 'user' && <span className="tag tag-ok">{u.role}</span>}{u.suspended && <span className="tag tag-bad">suspended</span>}<span className="ml-auto text-muted">Joined {shortDate(u.created_at)}, tracks {u.tracked_count}</span></summary>
          {u.id === viewer.id ? <p className="px-5 pb-4 text-sm text-muted">This is you. Another admin can change your role.</p> : <ActionForm action={setUser.bind(null, u.id)} className="grid items-end gap-4 px-5 pb-5 sm:grid-cols-4"><Select name="role" label="Role" value={u.role} options={['user', 'moderator', 'admin']} /><Select name="plan" label="Plan" value={u.plan} options={['free', 'premium']} /><Check name="suspended" label="Suspended" on={u.suspended} /><Submit confirm="Change this account?">Save</Submit></ActionForm>}</details>
      ))}</div> : <p className="text-muted">No one matches.</p>}
    </>
  )
}
