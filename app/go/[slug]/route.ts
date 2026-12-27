import { NextResponse } from 'next/server'
import { getOffer, getOutboundLink } from '@/lib/data'
import { SITE_URL } from '@/lib/env'

/** Outbound redirect. Destinations come only from admin-managed records, never from the request. */
export async function GET(_: Request, { params }: RouteContext<'/go/[slug]'>) {
  const offer = await getOffer((await params).slug)
  if (!offer) return NextResponse.redirect(new URL('/offers', SITE_URL), 302)
  const link = await getOutboundLink(offer.id)
  const res = NextResponse.redirect(link?.url ?? offer.official_url, 302)
  res.headers.set('X-Robots-Tag', 'noindex, nofollow')
  res.headers.set('Cache-Control', 'no-store')
  return res
}
