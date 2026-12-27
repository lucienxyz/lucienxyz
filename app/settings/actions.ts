'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { requireViewer, supabaseServer } from '@/lib/supabase/server'
import { STATES } from '@/supabase/functions/_shared/extract.ts'
import type { FormState } from '@/app/dashboard/actions'

export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer('/settings')
  const p = z.object({ display_name: z.string().trim().max(60), state: z.string().refine((s) => s === '' || s in STATES) }).safeParse(Object.fromEntries(form))
  if (!p.success) return { error: 'Check your name and state.' }
  const { error } = await (await supabaseServer()).from('profiles').update({ display_name: p.data.display_name || null, state: p.data.state || null }).eq('id', viewer.id)
  if (error) return { error: 'Your profile did not save. Try again.' }
  revalidatePath('/settings')
  return { ok: 'Saved' }
}
const KEYS = ['email_enabled', 'new_offers', 'state_offers', 'saved_filter_matches', 'expiring', 'deadlines', 'payouts', 'eligibility', 'newsletter'] as const
export async function savePreferences(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer('/settings')
  const patch = Object.fromEntries(KEYS.map((k) => [k, form.get(k) === 'on'])) as Record<(typeof KEYS)[number], boolean>
  const { error } = await (await supabaseServer()).from('notification_preferences').update(patch).eq('user_id', viewer.id)
  if (error) return { error: 'Your choices did not save. Try again.' }
  revalidatePath('/settings')
  return { ok: 'Saved' }
}
export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  await requireViewer('/settings')
  if (String(form.get('confirm')).trim().toLowerCase() !== 'delete') return { error: 'Type delete to confirm.' }
  const db = await supabaseServer()
  const { error } = await db.rpc('delete_my_account')
  if (error) return { error: error.message.includes('last_admin') ? 'You are the only administrator. Give someone else the role first.' : 'Your account was not deleted. Try again.' }
  await db.auth.signOut({ scope: 'local' }).catch(() => {})
  redirect('/?deleted=1')
}
