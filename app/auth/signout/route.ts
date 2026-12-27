import { NextResponse, type NextRequest } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  // Reject cross-site form posts.
  const origin = request.headers.get('origin')
  if (origin && new URL(origin).host !== request.headers.get('host')) return new NextResponse(null, { status: 403 })
  await (await supabaseServer()).auth.signOut({ scope: 'local' })
  return NextResponse.redirect(new URL('/', request.url), 303)
}
