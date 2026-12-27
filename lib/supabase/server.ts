import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'
import { SUPABASE_KEY, SUPABASE_URL } from '@/lib/env'

/** Acts as the signed-in visitor. Every query is subject to row level security. */
export async function supabaseServer() {
  const store = await cookies()
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)) } catch {
          // Server Components cannot write cookies; proxy.ts refreshes the session instead.
        }
      },
    },
  })
}

/** Anonymous client for cacheable public reads. */
export const supabasePublic = () =>
  createClient<Database>(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })

/** Verified with the auth server, once per request. */
export const getViewer = cache(async () => {
  const db = await supabaseServer()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return null
  const { data: profile } = await db.from('profiles').select('display_name,role,state,plan,suspended').eq('id', user.id).single()
  return { id: user.id, email: user.email ?? '', ...(profile ?? { display_name: null, role: 'user' as const, state: null, plan: 'free', suspended: false }) }
})

export async function requireViewer(next: string) {
  const viewer = await getViewer()
  if (!viewer) redirect(`/login?next=${encodeURIComponent(next)}`)
  return viewer
}
