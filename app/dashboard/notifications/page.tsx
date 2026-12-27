import Link from 'next/link'
import { Submit } from '@/components/forms'
import { Empty } from '@/components/ui'
import { must } from '@/lib/data'
import { shortDate } from '@/lib/format'
import { supabaseServer } from '@/lib/supabase/server'
import { markAllRead } from '../actions'

export default async function Page() {
  const list = must(await (await supabaseServer()).from('notifications').select('id,title,body,path,read_at,created_at').order('created_at', { ascending: false }).limit(100))
  return (
    <div className="mx-auto max-w-2xl pt-2">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h1>Notifications</h1>{list.some((n) => !n.read_at) && <form action={markAllRead}><Submit className="btn btn-sm">Mark all as read</Submit></form>}</div>
      {list.length ? <ul className="card divide-y divide-rule">{list.map((n) => (
        <li key={n.id}><Link href={n.path} className="block px-4 py-3 hover:bg-sunken"><span className="flex items-center gap-2 font-semibold">{!n.read_at && <span className="size-2 rounded-full bg-chart"><span className="sr-only">Unread</span></span>}{n.title}</span><span className="block text-sm">{n.body}</span><span className="text-[0.8125rem] text-muted">{shortDate(n.created_at)}</span></Link></li>))}</ul>
        : <Empty title="No notifications yet"><p>Deadline, payout and offer alerts appear here once a day. <Link href="/settings" className="link">Choose what you hear about</Link></p></Empty>}
    </div>
  )
}
