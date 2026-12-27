import type { Metadata } from 'next'
import Link from 'next/link'
import { getViewer, requireViewer, supabaseServer } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'My ledger', robots: { index: false } }

export default async function Layout({ children }: LayoutProps<'/dashboard'>) {
  await requireViewer('/dashboard')
  const viewer = (await getViewer())!
  const { count } = await (await supabaseServer()).from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null)
  return (
    <div className="wrap">
      <nav aria-label="My ledger" className="-mx-1 flex gap-1 overflow-x-auto py-3 text-sm font-semibold text-muted">
        <Link className="rounded-md px-3 py-2 hover:bg-sunken hover:text-ink" href="/dashboard">Ledger</Link>
        <Link className="rounded-md px-3 py-2 whitespace-nowrap hover:bg-sunken hover:text-ink" href="/dashboard/notifications">Notifications{count ? <span className="tag tag-ok ml-1.5">{count}</span> : null}</Link>
        <Link className="rounded-md px-3 py-2 hover:bg-sunken hover:text-ink" href="/settings">Settings</Link>
        {viewer.role !== 'user' && <Link className="rounded-md px-3 py-2 hover:bg-sunken hover:text-ink" href="/admin">Admin</Link>}
      </nav>
      {children}
    </div>
  )
}
