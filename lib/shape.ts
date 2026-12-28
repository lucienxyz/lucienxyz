// Turns database rows into the shape the interface uses. Shared by the server and the comparison page in the browser.
import type { Tables } from '@/lib/database.types'
import type { OfferCore, OfferTier } from '@/supabase/functions/_shared/offers.ts'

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

const LIST_COLUMNS = ['id', 'slug', 'institution_id', 'category_id', 'extra_categories', 'name', 'status', 'bonus_amount', 'bonus_type', 'bonus_is_up_to', 'bonus_cash_value', 'promo_apy', 'access',
  'min_opening_deposit', 'direct_deposit_required', 'direct_deposit_amount', 'required_balance', 'balance_hold_days', 'spend_amount', 'required_transactions', 'qualification_days', 'payout_days', 'keep_open_days',
  'monthly_fee', 'annual_fee', 'nationwide', 'states', 'inquiry', 'online_opening', 'expires_on', 'published_at', 'updated_at', 'verification', 'last_verified_at', 'needs_review', 'field_status'] as const
export type ListOffer = Pick<Offer, (typeof LIST_COLUMNS)[number] | 'institution_name' | 'institution_slug' | 'brand_color' | 'logo_url' | 'is_business' | 'sponsored'>

const JOINS = 'institutions!inner(slug,name,brand_color,logo_url), categories!inner(name,is_business), sponsored_placements(sponsor,starts_on,ends_on,active)'
export const OFFER_SELECT = `*, ${JOINS}` as const
export const LIST_SELECT = `${LIST_COLUMNS.join(',')}, ${JOINS}`

type Joined = Row & {
  institutions: { slug: string; name: string; brand_color: string | null; logo_url: string | null }
  categories: { name: string; is_business: boolean }
  sponsored_placements: { sponsor: string; starts_on: string; ends_on: string; active: boolean }[]
}
export function shapeOffer({ institutions: i, categories: c, sponsored_placements: s, ...o }: Joined): Offer {
  const now = new Date().toISOString().slice(0, 10)
  return {
    ...o, tiers: o.tiers as unknown as OfferTier[], field_status: o.field_status as Offer['field_status'],
    institution_slug: i.slug, institution_name: i.name, brand_color: i.brand_color, logo_url: i.logo_url,
    category_name: c.name, is_business: c.is_business || o.extra_categories.some((x) => x.startsWith('business-')),
    sponsored: s.find((x) => x.active && x.starts_on <= now && x.ends_on >= now)?.sponsor ?? null,
  }
}
