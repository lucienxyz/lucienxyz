import { getOffer } from '@/lib/data'
import { bonusText, shortDate } from '@/lib/format'
import { ogImage, ogSize } from '@/lib/og'
export const alt = 'Bonus summary'
export const size = ogSize
export const contentType = 'image/png'
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const o = await getOffer((await params).slug)
  return ogImage(o ? { eyebrow: `${o.institution_name}: ${o.name}`.slice(0, 70), big: bonusText(o), detail: `${o.expires_on ? `Ends ${shortDate(o.expires_on)}. ` : ''}Last checked ${shortDate(o.last_verified_at)}` } : { eyebrow: 'Offers', big: 'ChurnLedger', detail: 'Find bonuses. Track requirements.' })
}
