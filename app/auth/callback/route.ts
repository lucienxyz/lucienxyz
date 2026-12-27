import { NextResponse, type NextRequest } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { safeNext } from '@/lib/ledger'
import { supabaseServer } from '@/lib/supabase/server'

/** Finishes email links: PKCE codes, and token hashes for links opened in another browser. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams
  const next = safeNext(q.get('next'))
  const db = await supabaseServer()
  const code = q.get('code'), hash = q.get('token_hash'), type = q.get('type')
  const { error } = code ? await db.auth.exchangeCodeForSession(code)
    : hash && type ? await db.auth.verifyOtp({ token_hash: hash, type: type as EmailOtpType })
      : { error: new Error('missing code') }
  const target = request.nextUrl.clone()
  target.search = ''
  if (error) { target.pathname = '/login'; target.search = '?error=link' } else {
    const [path, search = ''] = next.split('?')
    target.pathname = path; target.search = search
  }
  return NextResponse.redirect(target)
}
