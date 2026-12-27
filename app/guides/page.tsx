import type { Metadata } from 'next'
import Link from 'next/link'
import { getArticles } from '@/lib/data'
import { shortDate } from '@/lib/format'
export const revalidate = 300
export const metadata: Metadata = { title: 'Guides to bank account bonuses', description: 'How checking account churning works, what counts as direct deposit, ChexSystems, fees, deadlines and taxes.', alternates: { canonical: '/guides' } }
export default async function Page() {
  const articles = await getArticles()
  return (
    <div className="wrap max-w-3xl pt-8"><h1>Guides</h1><p className="mt-2 text-muted">How bank bonuses work, with sources you can check.</p>
      <ul className="mt-6">{articles.map((a) => <li key={a.id} className="border-t border-rule py-5"><h2 className="text-xl sm:text-xl"><Link href={`/guides/${a.slug}`} className="hover:underline">{a.title}</Link></h2><p className="mt-1.5 text-muted">{a.description}</p>{a.reviewed_on && <p className="mt-1 text-sm text-muted">Reviewed {shortDate(a.reviewed_on)}</p>}</li>)}</ul></div>
  )
}
