import type { ListOffer } from './shape'

type Candidate = Pick<ListOffer, 'id' | 'slug' | 'expires_on' | 'needs_review' | 'status'>

/** The owner confirms payout terms separately. A referral link alone is insufficient. */
export async function featuredReferrals<T extends Candidate>(
  offers: T[], configured: string, today: string,
  lookup: (id: string) => Promise<{ kind: string } | null>,
): Promise<T[]> {
  const slugs = [...new Set(configured.split(',').map(s => s.trim()).filter(Boolean))].slice(0, 4)
  const candidates = slugs.flatMap(slug => offers.filter(o =>
    o.slug === slug && o.status === 'active' && !o.needs_review && (!o.expires_on || o.expires_on >= today)
  ))
  const links = await Promise.all(candidates.map(o => lookup(o.id)))
  return candidates.filter((_, i) => links[i]?.kind === 'referral')
}
