import { saveCategory } from '../actions'
import { Check, Text, Title } from '@/components/admin-fields'
import { ActionForm, Submit } from '@/components/forms'
import { must } from '@/lib/data'
import type { Tables } from '@/lib/database.types'
import { supabaseServer } from '@/lib/supabase/server'

const Form = ({ c }: { c?: Tables<'categories'> }) => (
  <ActionForm action={saveCategory.bind(null, c?.id ?? null)} reset={!c} className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
    {!c && <Text name="id" label="Page address" required hint="Cannot be changed later" />}<Text name="name" label="Name" value={c?.name} required /><Text name="short_name" label="Short name" value={c?.short_name} required /><Text name="sort" label="Order" type="number" step="1" value={c?.sort ?? 100} />
    <Text name="description" label="Description" value={c?.description} span="sm:col-span-2" /><Check name="is_business" label="For businesses" on={c?.is_business} /><Check name="active" label="Shown on the site" on={c?.active ?? true} /><div><Submit>{c ? 'Save' : 'Add category'}</Submit></div>
  </ActionForm>
)
export default async function Page() {
  const rows = await (await supabaseServer()).from('categories').select('*').order('sort').then(must)
  return <><Title>Categories</Title><div className="card divide-y divide-rule">{rows.map((c) => <details key={c.id}><summary className="px-5 py-3 font-semibold">{c.name} {!c.active && <span className="tag tag-plain">hidden</span>}</summary><Form c={c} /></details>)}</div><section className="card mt-8"><h2 className="px-5 pt-5 text-lg sm:text-lg">Add a category</h2><Form /></section></>
}
