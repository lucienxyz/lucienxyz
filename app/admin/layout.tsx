import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireViewer, supabaseServer } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Admin', robots: { index: false } }

export default async function Layout({ children }: LayoutProps<'/admin'>) {
  const viewer = await requireViewer('/admin')
  // Convenience only: row level security refuses the data to anyone else.
  if (viewer.role === 'user' || viewer.suspended) notFound()
  const db = await supabaseServer()
  const n = (t: 'review_queue' | 'submissions' | 'offer_reports' | 'experiences') => db.from(t).select('id', { count: 'exact', head: true }).eq('status', 'pending').then((r) => r.count ?? 0)
  const [queue, subs, reports, exps, errors] = await Promise.all([n('review_queue'), n('submissions'), n('offer_reports'), n('experiences'),
    db.from('system_errors').select('id', { count: 'exact', head: true }).eq('resolved', false).then((r) => r.count ?? 0)])
  const items: [string, string, number?, boolean?][] = [
    ['/admin', 'Overview'], ['/admin/queue', 'Review queue', queue], ['/admin/offers', 'Offers'], ['/admin/community', 'Community', subs + reports + exps], ['/admin/institutions', 'Institutions'],
    ['/admin/categories', 'Categories'], ['/admin/articles', 'Guides'], ['/admin/links', 'Links and sponsors'], ['/admin/analytics', 'Traffic'], ['/admin/jobs', 'Jobs and errors', errors], ['/admin/users', 'Users', 0, true], ['/admin/audit', 'Audit log'],
  ]
  return (
    <div className="mx-auto grid w-full max-w-[90rem] gap-x-8 px-4 sm:px-6 lg:grid-cols-[13rem_1fr]">
      <nav aria-label="Admin" className="flex gap-1 overflow-x-auto py-3 text-sm font-semibold lg:sticky lg:top-16 lg:flex-col lg:self-start lg:py-8">
        {items.filter(([, , , adminOnly]) => !adminOnly || viewer.role === 'admin').map(([href, label, count]) => (
          <Link key={href} href={href} className="flex min-h-10 shrink-0 items-center justify-between gap-2 rounded-md px-3 whitespace-nowrap text-muted hover:bg-sunken hover:text-ink">{label}{count ? <span className="tag tag-warn">{count}</span> : null}</Link>
        ))}
      </nav>
      <div className="min-w-0 pt-4 lg:pt-8">{viewer.role === 'moderator' && <p className="mb-4 rounded-md bg-sunken px-4 py-3 text-sm">Moderators can review community posts. Other pages are read-only.</p>}{children}</div>
    </div>
  )
}
