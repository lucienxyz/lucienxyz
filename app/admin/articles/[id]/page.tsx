import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Title } from '@/components/admin-fields'
import { ArticleForm } from '@/components/article-form'
import { supabaseServer } from '@/lib/supabase/server'

export default async function Page({ params }: PageProps<'/admin/articles/[id]'>) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const { data: a } = await (await supabaseServer()).from('articles').select('*').eq('id', id).maybeSingle()
  if (!a) notFound()
  return <><Title action={a.status === 'published' && <Link className="btn" href={`/guides/${a.slug}`}>View guide</Link>}>{a.title}</Title><ArticleForm key={a.updated_at} a={a} /></>
}
