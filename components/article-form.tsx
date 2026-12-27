import { saveArticle } from '@/app/admin/actions'
import type { Tables } from '@/lib/database.types'
import { Area, Select, Text } from './admin-fields'
import { ActionForm, Submit } from './forms'

export function ArticleForm({ a }: { a?: Tables<'articles'> }) {
  const sources = ((a?.sources ?? []) as { title: string; url: string; accessed?: string }[]).map((s) => [s.title, s.url, s.accessed].filter(Boolean).join(' | ')).join('\n')
  return (
    <ActionForm action={saveArticle.bind(null, a?.id ?? null)} className="grid gap-4 sm:grid-cols-4">
      <input type="hidden" name="was" value={a?.status ?? ''} />
      <Text name="title" label="Title" value={a?.title} required span="sm:col-span-2" /><Text name="slug" label="Page address" value={a?.slug} hint="Filled in if blank" span="sm:col-span-2" />
      <Text name="description" label="Description" value={a?.description} span="sm:col-span-4" />
      <Area name="body" label="Text" rows={24} value={a?.body} hint="Markdown: ## headings, lists, **bold**, [links](https://...), tables" span="sm:col-span-4" />
      <Area name="sources" label="Sources" rows={5} value={sources} hint="One per line: Title | https://address | 2026-12-27" span="sm:col-span-4" />
      <Select name="status" label="Status" value={a?.status} options={['draft', 'published', 'archived']} /><Text name="reviewed_on" label="Facts checked on" type="date" value={a?.reviewed_on} /><Text name="sort" label="Order" type="number" step="1" value={a?.sort ?? 100} />
      <div className="self-end"><Submit>Save guide</Submit></div>
    </ActionForm>
  )
}
