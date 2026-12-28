import 'server-only'
import { unstable_cache } from 'next/cache'
import type { Tables } from '@/lib/database.types'
import { LIST_SELECT, OFFER_SELECT, shapeOffer, type ListOffer, type Offer } from '@/lib/shape'
import { allRows } from '@/supabase/functions/_shared/pages.ts'
import { supabasePublic } from '@/lib/supabase/server'

export type Category = Tables<'categories'>
export type Institution = Tables<'institutions'>
export type Article = Tables<'articles'>

export type { ListOffer, Offer }

/** Thrown database errors keep the last good cached page instead of caching an empty one. */
export function must<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message)
  return r.data as NonNullable<T>
}
const opts = (tag: string) => ({ tags: [tag], revalidate: 300 })

/** Every active offer, trimmed to what lists, filters and cards need. Notes and tiers load with the offer page. */
export const getActiveOffers = unstable_cache(async (): Promise<ListOffer[]> =>
  (await allRows((a, b) => supabasePublic().from('offers').select(LIST_SELECT).eq('status', 'active').order('bonus_amount', { ascending: false, nullsFirst: false }).order('id').range(a, b)))
    .map((r) => shapeOffer(r as never) as ListOffer), ['active-offers'], opts('offers'))

export const getOffer = unstable_cache(async (slug: string): Promise<Offer | null> => {
  const row = await supabasePublic().from('offers').select(OFFER_SELECT).eq('slug', slug).in('status', ['active', 'expired']).maybeSingle()
  if (row.error) throw new Error(row.error.message)
  return row.data ? shapeOffer(row.data as never) : null
}, ['offer'], opts('offers'))

export const getOfferHistory = unstable_cache(async (offerId: string) =>
  must(await supabasePublic().from('offer_changes').select('id,field,old_value,new_value,created_at')
    .eq('offer_id', offerId).order('created_at', { ascending: false }).limit(20)), ['offer-history'], opts('offers'))

export const getExperiences = unstable_cache(async (offerId: string) =>
  must(await supabasePublic().from('experiences')
    .select('id,author_name,outcome,days_to_payout,deposit_source,body,helpful_count,created_at')
    .eq('offer_id', offerId).eq('status', 'approved').order('helpful_count', { ascending: false }).limit(50)), ['experiences'], opts('community'))
export type Experience = Awaited<ReturnType<typeof getExperiences>>[number]

export const getCategories = unstable_cache(async () =>
  must(await supabasePublic().from('categories').select('*').eq('active', true).order('sort')), ['categories'], opts('categories'))

export const getInstitutions = unstable_cache(async () =>
  must(await supabasePublic().from('institutions').select('*').eq('active', true).order('name')), ['institutions'], opts('institutions'))

export const getArticles = unstable_cache(async () =>
  must(await supabasePublic().from('articles').select('*').eq('status', 'published').order('sort')), ['articles'], opts('articles'))

export const getOutboundLink = unstable_cache(async (offerId: string) => {
  const r = await supabasePublic().from('affiliate_links').select('url,kind').eq('offer_id', offerId).eq('active', true).maybeSingle()
  if (r.error) throw new Error(r.error.message)
  return r.data
}, ['affiliate'], opts('affiliates'))
