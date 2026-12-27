import 'server-only'
import { unstable_cache } from 'next/cache'
import type { Tables } from '@/lib/database.types'
import type { OfferCore, OfferTier } from '@/supabase/functions/_shared/offers.ts'
import { supabasePublic } from '@/lib/supabase/server'

export type Category = Tables<'categories'>
export type Institution = Tables<'institutions'>
export type Article = Tables<'articles'>

type Row = Tables<'offers'>
export interface Offer extends Omit<Row, 'tiers' | 'field_status'>, OfferCore {
  bonus_type: Row['bonus_type']
  status: Row['status']
  inquiry: Row['inquiry']
  tiers: OfferTier[]
  field_status: Record<string, 'confirmed' | 'reported'>
  institution_slug: string
  brand_color: string | null
  logo_url: string | null
  category_name: string
  sponsored: string | null
}

/** Thrown database errors keep the last good cached page instead of caching an empty one. */
export function must<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message)
  return r.data as NonNullable<T>
}
const opts = (tag: string) => ({ tags: [tag], revalidate: 300 })

const SELECT = '*, institutions!inner(slug,name,brand_color,logo_url), categories!inner(name,is_business), sponsored_placements(sponsor,starts_on,ends_on,active)'
type Joined = Row & {
  institutions: { slug: string; name: string; brand_color: string | null; logo_url: string | null }
  categories: { name: string; is_business: boolean }
  sponsored_placements: { sponsor: string; starts_on: string; ends_on: string; active: boolean }[]
}
function shape({ institutions: i, categories: c, sponsored_placements: s, ...o }: Joined): Offer {
  const now = new Date().toISOString().slice(0, 10)
  return {
    ...o, tiers: o.tiers as unknown as OfferTier[], field_status: o.field_status as Offer['field_status'],
    institution_slug: i.slug, institution_name: i.name, brand_color: i.brand_color, logo_url: i.logo_url,
    category_name: c.name, is_business: c.is_business,
    sponsored: s.find((x) => x.active && x.starts_on <= now && x.ends_on >= now)?.sponsor ?? null,
  }
}

export const getActiveOffers = unstable_cache(async (): Promise<Offer[]> => {
  const rows = must(await supabasePublic().from('offers').select(SELECT).eq('status', 'active').order('bonus_amount', { ascending: false }).limit(1000))
  return (rows as unknown as Joined[]).map(shape)
}, ['active-offers'], opts('offers'))

export const getOffer = unstable_cache(async (slug: string): Promise<Offer | null> => {
  const row = await supabasePublic().from('offers').select(SELECT).eq('slug', slug).in('status', ['active', 'expired']).maybeSingle()
  if (row.error) throw new Error(row.error.message)
  return row.data ? shape(row.data as unknown as Joined) : null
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
