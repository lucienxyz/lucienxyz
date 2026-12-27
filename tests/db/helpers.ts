import { execSync } from 'node:child_process'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'

/** Reads the local stack's own keys. These tests refuse to run anywhere else. */
const env = Object.fromEntries(execSync('supabase status -o env', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().split('\n').flatMap((l) => { const m = l.match(/^([A-Z_]+)="?(.*?)"?$/); return m ? [[m[1], m[2]]] : [] }))
const url = env.API_URL as string
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error('Tests need the local Supabase stack. Run npm run db:start.')
const opts = { auth: { persistSession: false, autoRefreshToken: false } }
export const service = createClient<Database>(url, env.SECRET_KEY ?? env.SERVICE_ROLE_KEY, opts)
export const anon = () => createClient<Database>(url, env.PUBLISHABLE_KEY ?? env.ANON_KEY, opts)
export const functionsUrl = `${url}/functions/v1`

export async function member(role: 'user' | 'moderator' | 'admin' = 'user') {
  const email = `test-${crypto.randomUUID()}@example.com`, password = 'correct-horse-42'
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: 'Tester' } })
  if (error) throw error
  if (role !== 'user') { const r = await service.from('profiles').update({ role }).eq('id', data.user.id); if (r.error) throw r.error }
  const db = anon()
  const s = await db.auth.signInWithPassword({ email, password })
  if (s.error) throw s.error
  return { id: data.user.id, email, password, db }
}
export const OFFER = '00000000-0000-4000-9000-000000000001', DRAFT = '00000000-0000-4000-9000-000000000007'
