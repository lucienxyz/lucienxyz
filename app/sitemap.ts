import type { MetadataRoute } from 'next'
import { getActiveOffers, getArticles, getCategories, getInstitutions } from '@/lib/data'
import { SITE_URL } from '@/lib/env'
import { slugify } from '@/lib/format'
import { categoriesOf } from '@/supabase/functions/_shared/offers.ts'
import { STATES } from '@/supabase/functions/_shared/extract.ts'

export const revalidate = 3600
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [offers, articles, categories, institutions] = await Promise.all([getActiveOffers(), getArticles(), getCategories(), getInstitutions()])
  const page = (path: string, priority = 0.5, lastModified?: string) => ({ url: SITE_URL + path, priority, ...(lastModified ? { lastModified } : {}) })
  const has = (code: string) => offers.some((o) => o.nationwide || o.states.includes(code))
  return [
    page('/', 1), page('/offers', 0.9), page('/calculator', 0.7), page('/guides', 0.7), page('/institutions'), page('/submit', 0.3),
    ...['/methodology', '/disclosures', '/privacy', '/terms'].map((p) => page(p, 0.2)),
    ...offers.map((o) => page(`/offers/${o.slug}`, 0.8, o.updated_at)),
    ...categories.filter((c) => offers.some((o) => categoriesOf(o).includes(c.id))).map((c) => page(`/category/${c.id}`, 0.7)),
    ...institutions.filter((i) => offers.some((o) => o.institution_id === i.id)).map((i) => page(`/institutions/${i.slug}`, 0.6)),
    ...Object.entries(STATES).filter(([c]) => has(c)).map(([, n]) => page(`/bonuses/${slugify(n)}`, 0.5)),
    ...articles.map((a) => page(`/guides/${a.slug}`, 0.6, a.updated_at)),
  ]
}
