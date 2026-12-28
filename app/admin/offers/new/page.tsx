import { Title } from '@/components/admin-fields'
import { OfferForm } from '@/components/offer-form'
import { Notice } from '@/components/ui'
import { options } from '@/lib/admin'
import type { Tables } from '@/lib/database.types'
import { supabaseServer } from '@/lib/supabase/server'

const id = (v: string | string[] | undefined) => typeof v === 'string' && /^\d{1,15}$/.test(v) ? v : undefined
export default async function Page({ searchParams }: PageProps<'/admin/offers/new'>) {
  const sp = await searchParams, db = await supabaseServer(), opts = await options()
  const queueId = id(sp.queue), submissionId = id(sp.submission)
  let offer: Partial<Tables<'offers'>> = {}, from = ''
  if (queueId) {
    const { data } = await db.from('review_queue').select('title,payload').eq('id', Number(queueId)).single()
    const p = (data?.payload ?? {}) as { url?: string; amount?: number; institution_id?: string; category?: string; secondhand?: boolean; found_on?: string }
    offer = { name: data?.title, official_url: p.secondhand ? undefined : p.url, discovery_url: p.url, bonus_amount: p.amount ?? null, institution_id: p.institution_id, category_id: p.category }; from = 'an automatic discovery'
  } else if (submissionId) {
    const { data: s } = await db.from('submissions').select('*').eq('id', Number(submissionId)).single()
    if (s) { offer = { name: s.offer_name, official_url: s.url.startsWith('https://') ? s.url : undefined, bonus_amount: s.bonus_amount, expires_on: s.expires_on, category_id: s.category_id ?? undefined, institution_id: opts.institutions.find((i) => i.name.toLowerCase() === s.institution_name.toLowerCase())?.id }; from = `a member who named ${s.institution_name}` }
  }
  return <><Title>New offer</Title>{from && <div className="mb-5"><Notice tone="warn">These values came from {from}. Check each one on the official page before you publish.</Notice></div>}<OfferForm offer={offer} {...opts} queueId={queueId} submissionId={submissionId} /></>
}
