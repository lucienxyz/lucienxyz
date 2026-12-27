import type { Metadata } from 'next'
import { SubNav } from '@/components/sub-nav'
import { getViewer, requireViewer, supabaseServer } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'My ledger', robots: { index: false } }

export default async function Layout({ children }: LayoutProps<'/dashboard'>) {
  await requireViewer('/dashboard')
  const viewer = (await getViewer())!
  const { count } = await (await supabaseServer()).from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null)
  return (
    <div className="wrap">
      <SubNav label="My ledger" className="-mx-1 flex gap-1 overflow-x-auto py-3 text-sm font-semibold text-muted" itemClassName="min-h-10" items={[
        { href: '/dashboard', label: 'Ledger' }, { href: '/dashboard/notifications', label: 'Notifications', count: count ?? 0, tone: 'ok' }, { href: '/settings', label: 'Settings' },
        ...(viewer.role !== 'user' ? [{ href: '/admin', label: 'Admin' }] : []),
      ]} />
      {children}
    </div>
  )
}
