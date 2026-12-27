'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getOffer } from '@/lib/data'
import type { TablesUpdate } from '@/lib/database.types'
import { checklist } from '@/lib/facts'
import { addMonths, today } from '@/lib/format'
import { planDates, STATUSES } from '@/lib/ledger'
import { requireViewer, supabaseServer } from '@/lib/supabase/server'

export interface FormState { error?: string; ok?: string }

const empty = (v: unknown) => v === '' || v === null || v === undefined ? null : v
const date = z.preprocess(empty, z.iso.date().nullable())
const amount = z.preprocess(empty, z.coerce.number().min(0).max(100_000_000).nullable())
const text = (max: number) => z.preprocess(empty, z.string().trim().max(max).nullable())
const status = z.enum(STATUSES.map(([k]) => k) as [string, ...string[]])
const uuid = z.uuid()
const FAILED = 'That did not save. Try again.'

const first = (e: z.ZodError) => { const i = e.issues[0]; return `Check the ${String(i.path[0] ?? 'form').replace(/_/g, ' ').replace(/ on$/, ' date')}.` }

export async function createTracked(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer('/dashboard/new')
  const parsed = z.object({
    title: z.string().trim().min(2).max(160), institution_name: z.string().trim().min(2).max(120), status,
    expected_bonus: z.preprocess((v) => empty(v) ?? 0, z.coerce.number().min(0).max(10_000_000)), opened_on: date, slug: text(120),
  }).safeParse(Object.fromEntries(form))
  if (!parsed.success) return { error: first(parsed.error) }
  const { slug, ...v } = parsed.data
  const offer = slug ? await getOffer(slug) : null
  const db = await supabaseServer()
  const { data, error } = await db.from('tracked_offers').insert({
    ...v, status: v.status as never, user_id: viewer.id, offer_id: offer?.id ?? null, min_balance: offer?.required_balance ?? null,
    ...(offer && v.opened_on ? planDates(v.opened_on, offer) : {}),
  }).select('id,deadline_on').single()
  if (error) return { error: FAILED }
  if (offer) {
    const steps = checklist(offer)
    if (steps.length) {
      const r = await db.from('tracked_requirements').insert(steps.map((s, i) => ({ ...s, sort: i, tracked_id: data.id, user_id: viewer.id, due_on: data.deadline_on })))
      if (r.error) return { error: 'The account was added, but its checklist did not save. Open it from your ledger and add the steps.' }
    }
  }
  revalidatePath('/dashboard')
  redirect(`/dashboard/${data.id}`)
}

export async function updateTracked(id: string, _: FormState, form: FormData): Promise<FormState> {
  await requireViewer(`/dashboard/${id}`)
  const parsed = z.object({
    status, expected_bonus: z.preprocess((v) => empty(v) ?? 0, z.coerce.number().min(0).max(10_000_000)), opened_on: date, deadline_on: date,
    expected_payout_on: date, keep_open_until: date, closed_on: date, next_eligible_on: date, min_balance: amount, notes: text(4000),
  }).safeParse(Object.fromEntries(form))
  if (!parsed.success || !uuid.safeParse(id).success) return { error: parsed.success ? FAILED : first(parsed.error) }
  const v = parsed.data
  if (v.opened_on && v.closed_on && v.closed_on < v.opened_on) return { error: 'The closing date is before the opening date.' }
  const db = await supabaseServer()
  const { data: row } = await db.from('tracked_offers').select('opened_on,offers(qualification_days,payout_days,keep_open_days)').eq('id', id).single()
  if (!row) return { error: 'This entry no longer exists.' }
  const patch: TablesUpdate<'tracked_offers'> = { ...v, status: v.status as never }
  // Fill in dates the first time an opening date is entered; never overwrite what the member typed.
  if (v.opened_on && !row.opened_on && row.offers) {
    const plan = planDates(v.opened_on, row.offers)
    patch.deadline_on ??= plan.deadline_on; patch.expected_payout_on ??= plan.expected_payout_on; patch.keep_open_until ??= plan.keep_open_until
  }
  const { error } = await db.from('tracked_offers').update(patch).eq('id', id)
  if (error) return { error: FAILED }
  revalidatePath('/dashboard', 'layout')
  return { ok: 'Saved' }
}

export async function deleteTracked(id: string) {
  await requireViewer('/dashboard')
  const { error } = await (await supabaseServer()).from('tracked_offers').delete().eq('id', id)
  if (error) throw new Error('delete failed')
  revalidatePath('/dashboard', 'layout')
  redirect('/dashboard')
}

export async function addEntry(id: string, _: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer(`/dashboard/${id}`)
  const parsed = z.object({ kind: z.enum(['direct_deposit', 'transaction', 'balance', 'fee', 'bonus', 'note']), amount, occurred_on: z.iso.date(), note: text(500) })
    .safeParse(Object.fromEntries(form))
  if (!parsed.success) return { error: first(parsed.error) }
  const v = parsed.data
  if (v.amount === null && !['note', 'transaction'].includes(v.kind)) return { error: 'Enter an amount.' }
  if (v.kind === 'note' && !v.note) return { error: 'Write a note.' }
  const db = await supabaseServer()
  const { error } = await db.from('tracked_entries').insert({ ...v, tracked_id: id, user_id: viewer.id })
  if (error) return { error: FAILED }
  if (v.kind === 'bonus') {
    const { data: t } = await db.from('tracked_offers').select('status,next_eligible_on,offers(repeat_months)').eq('id', id).single()
    if (t && t.status !== 'closed') {
      await db.from('tracked_offers').update({ status: 'bonus_received',
        next_eligible_on: t.next_eligible_on ?? (t.offers?.repeat_months ? addMonths(v.occurred_on, t.offers.repeat_months) : null) }).eq('id', id)
    }
  }
  revalidatePath('/dashboard', 'layout')
  return { ok: 'Added' }
}
export async function deleteEntry(id: string) {
  await requireViewer('/dashboard')
  const { error } = await (await supabaseServer()).from('tracked_entries').delete().eq('id', id)
  if (error) throw new Error('delete failed')
  revalidatePath('/dashboard', 'layout')
}

export async function addRequirement(id: string, _: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer(`/dashboard/${id}`)
  const parsed = z.object({ label: z.string().trim().min(2).max(200), due_on: date }).safeParse(Object.fromEntries(form))
  if (!parsed.success) return { error: first(parsed.error) }
  const { error } = await (await supabaseServer()).from('tracked_requirements').insert({ ...parsed.data, tracked_id: id, user_id: viewer.id, sort: 100 })
  if (error) return { error: FAILED }
  revalidatePath('/dashboard', 'layout')
  return { ok: 'Added' }
}
export async function toggleRequirement(id: string, trackedId: string, done: boolean) {
  await requireViewer('/dashboard')
  const db = await supabaseServer()
  const { error } = await db.from('tracked_requirements').update({ completed_on: done ? today() : null }).eq('id', id)
  if (error) throw new Error('update failed')
  const [{ data: all }, { data: t }] = await Promise.all([
    db.from('tracked_requirements').select('completed_on').eq('tracked_id', trackedId),
    db.from('tracked_offers').select('status').eq('id', trackedId).single(),
  ])
  // Move along the obvious part of the pipeline; anything later is the member's call.
  if (all && t && ['opened', 'in_progress', 'completed'].includes(t.status)) {
    const n = all.filter((r) => r.completed_on).length
    const status = n === all.length ? 'completed' : n > 0 ? 'in_progress' : 'opened'
    if (status !== t.status) await db.from('tracked_offers').update({ status }).eq('id', trackedId)
  }
  revalidatePath('/dashboard', 'layout')
}
export async function deleteRequirement(id: string) {
  await requireViewer('/dashboard')
  const { error } = await (await supabaseServer()).from('tracked_requirements').delete().eq('id', id)
  if (error) throw new Error('delete failed')
  revalidatePath('/dashboard', 'layout')
}

export async function removeSaved(offerId: string) {
  await requireViewer('/dashboard')
  await (await supabaseServer()).from('saved_offers').delete().eq('offer_id', offerId)
  revalidatePath('/dashboard')
}
export async function removeFilter(id: string) {
  await requireViewer('/dashboard')
  await (await supabaseServer()).from('saved_filters').delete().eq('id', id)
  revalidatePath('/dashboard')
}
export async function markAllRead() {
  await requireViewer('/dashboard/notifications')
  await (await supabaseServer()).from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null)
  revalidatePath('/dashboard', 'layout')
}
