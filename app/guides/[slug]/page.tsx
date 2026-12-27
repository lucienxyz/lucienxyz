import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Crumbs, JsonLd } from '@/components/ui'
import { getArticles } from '@/lib/data'
import { SITE_URL } from '@/lib/env'
import { shortDate } from '@/lib/format'
import { renderMarkdown } from '@/lib/markdown'

export const revalidate = 300
export const generateStaticParams = async () => (await getArticles()).map((a) => ({ slug: a.slug }))
const find = async (slug: string) => (await getArticles()).find((a) => a.slug === slug)

export async function generateMetadata({ params }: PageProps<'/guides/[slug]'>): Promise<Metadata> {
  const a = await find((await params).slug)
  return a ? { title: a.title, description: a.description, alternates: { canonical: `/guides/${a.slug}` }, openGraph: { type: 'article', title: a.title, description: a.description } } : {}
}
export default async function Page({ params }: PageProps<'/guides/[slug]'>) {
  const a = await find((await params).slug)
  if (!a) notFound()
  const sources = a.sources as { title: string; url: string; accessed?: string }[]
  const others = (await getArticles()).filter((x) => x.id !== a.id).slice(0, 4)
  return (
    <article className="wrap max-w-3xl">
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.description, datePublished: a.published_at, dateModified: a.updated_at, mainEntityOfPage: `${SITE_URL}/guides/${a.slug}`, publisher: { '@type': 'Organization', name: 'ChurnLedger' }, author: { '@type': 'Organization', name: 'ChurnLedger' } }} />
      <Crumbs items={[['Guides', '/guides'], [a.title]]} />
      <h1>{a.title}</h1>
      <p className="mt-3 text-lg text-muted">{a.description}</p>
      {a.reviewed_on && <p className="mt-2 text-sm text-muted">Reviewed {shortDate(a.reviewed_on)}</p>}
      <div className="prose mt-6 text-[1.0625rem]" dangerouslySetInnerHTML={{ __html: renderMarkdown(a.body) }} />
      {sources.length > 0 && <section className="mt-10 border-t border-rule pt-5"><h2 className="text-lg sm:text-lg">Sources</h2><ul className="mt-2 space-y-1.5 text-sm">{sources.map((s) => <li key={s.url}><a href={s.url} className="link" target="_blank" rel="noopener">{s.title}</a>{s.accessed && <span className="text-muted">, accessed {shortDate(s.accessed)}</span>}</li>)}</ul></section>}
      <p className="mt-6 text-sm text-muted">General information, not financial, tax or legal advice.</p>
      <nav aria-label="More guides" className="mt-10 border-t border-rule pt-5"><h2 className="text-lg sm:text-lg">More guides</h2><ul className="mt-2">{others.map((o) => <li key={o.id}><Link href={`/guides/${o.slug}`} className="link inline-block py-1.5">{o.title}</Link></li>)}</ul></nav>
    </article>
  )
}
