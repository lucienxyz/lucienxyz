import { saveInstitution } from '../actions'
import { Area, Check, Select, Text, Title } from '@/components/admin-fields'
import { ActionForm, Submit } from '@/components/forms'
import { Monogram } from '@/components/ui'
import { must } from '@/lib/data'
import type { Tables } from '@/lib/database.types'
import { supabaseServer } from '@/lib/supabase/server'

const Form = ({ i }: { i?: Tables<'institutions'> }) => (
  <ActionForm action={saveInstitution.bind(null, i?.id ?? null)} reset={!i} className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
    <Text name="name" label="Name" value={i?.name} required /><Text name="slug" label="Page address" value={i?.slug} hint="Filled in if blank" /><Select name="kind" label="Type" value={i?.kind} options={[['bank', 'Bank'], ['credit_union', 'Credit union'], ['brokerage', 'Brokerage'], ['card_issuer', 'Card issuer'], ['crypto', 'Crypto'], ['payment_app', 'Payment app'], ['fintech', 'Fintech']]} />
    <Text name="website" label="Website" type="url" value={i?.website} required /><Text name="logo_url" label="Logo address" value={i?.logo_url} hint="Only a logo you may use" /><Text name="brand_color" label="Color" value={i?.brand_color} hint="For example #1f4d3a" />
    <Area name="description" label="Description" rows={2} value={i?.description} span="sm:col-span-2" /><Check name="active" label="Shown on the site" on={i?.active ?? true} /><div><Submit>{i ? 'Save' : 'Add institution'}</Submit></div>
  </ActionForm>
)
export default async function Page() {
  const rows = await (await supabaseServer()).from('institutions').select('*').order('name').then(must)
  return <><Title>Institutions</Title><section className="card mb-8"><h2 className="px-5 pt-5 text-lg sm:text-lg">Add an institution</h2><Form /></section>
    <div className="card divide-y divide-rule">{rows.map((i) => <details key={i.id}><summary className="flex items-center gap-3 px-5 py-3 font-semibold"><Monogram name={i.name} color={i.brand_color} logo={i.logo_url} size={32} />{i.name}{!i.active && <span className="tag tag-plain">hidden</span>}</summary><Form i={i} /></details>)}</div></>
}
