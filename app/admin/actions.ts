'use server'
import { revalidatePath, updateTag } from 'next/cache'
import { notFound, redirect } from 'next/navigation'
import { z } from 'zod'
import type { FormState } from '@/app/dashboard/actions'
import type { TablesInsert } from '@/lib/database.types'
import { slugify } from '@/lib/format'
import { getViewer, supabaseServer } from '@/lib/supabase/server'
import { STATES } from '@/supabase/functions/_shared/extract.ts'

async function staff(role: 'admin' | 'moderator') {
  const viewer = await getViewer()
  if (!viewer || viewer.suspended || !(viewer.role === 'admin' || (role === 'moderator' && viewer.role === 'moderator'))) notFound()
  return { viewer, db: await supabaseServer() }
}
const empty = (v: unknown) => v === '' || v === null || v === undefined ? null : typeof v === 'string' ? v.trim() : v
const num = z.preprocess(empty, z.coerce.number().min(0).max(100_000_000).nullable())
const rate = z.preprocess(empty, z.coerce.number().min(0).max(100).nullable())
const int = z.preprocess(empty, z.coerce.number().int().min(0).max(1100).nullable())
const text = (max = 2000) => z.preprocess(empty, z.string().max(max).nullable())
const date = z.preprocess(empty, z.iso.date().nullable())
const https = z.preprocess(empty, z.url({ protocol: /^https$/ }).max(1000))
const tri = z.preprocess((v) => v === 'yes' ? true : v === 'no' ? false : null, z.boolean().nullable())
const flag = z.preprocess((v) => v === 'on', z.boolean())
const slug = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
const fail = (e: z.ZodError) => ({ error: `Check ${e.issues.map((i) => String(i.path[0]).replace(/_/g, ' ')).filter((x, i, a) => a.indexOf(x) === i).slice(0, 4).join(', ')}.` })
const dbError = (e: { code?: string; message: string }): FormState => ({
  error: e.code === '23505' ? 'Something with that address or link already exists.' : e.code === '23503' ? 'This is still in use, so it cannot be deleted. Deactivate it instead.' : e.code === '42501' ? 'Your role cannot do that.' : e.message.includes('published_needs_verification') ? 'An active offer needs a verification date.' : 'That did not save. Try again.',
})
const refresh = (...tags: string[]) => { tags.forEach((t) => updateTag(t)); revalidatePath('/', 'layout') }

const TIER = /^\s*\$?([\d,.]+)\s*[:|-]\s*(.+)$/
const offerSchema = z.object({
  slug: z.preprocess(empty, slug.nullable()), institution_id: z.uuid(), category_id: z.string().min(1), name: z.string().trim().min(3).max(160), summary: z.string().trim().max(600),
  status: z.enum(['draft', 'active', 'expired', 'archived']), bonus_amount: num, bonus_type: z.enum(['cash', 'points', 'miles', 'stock', 'crypto', 'match', 'statement_credit', 'apy']), bonus_is_up_to: flag, bonus_cash_value: num, bonus_min: num, promo_apy: rate, standard_apy: rate, apy_note: text(), access: z.enum(['public', 'targeted', 'referral']), membership_note: text(), household_note: text(), discovery_url: z.union([https, z.null()]).catch(null),
  tiers: z.string().transform((s, ctx) => s.split('\n').filter((l) => l.trim()).map((l) => {
    const m = l.match(TIER); const amount = m ? Number(m[1].replace(/,/g, '')) : NaN
    if (!m || !Number.isFinite(amount)) { ctx.addIssue({ code: 'custom', message: 'tier' }); return { amount: 0, requirement: '' } }
    return { amount, requirement: m[2].trim() }
  })),
  min_opening_deposit: num, direct_deposit_required: tri, direct_deposit_amount: num, direct_deposit_note: text(), required_balance: num, balance_hold_days: int, spend_amount: num, required_transactions: int, transactions_note: text(),
  qualification_days: int, payout_days: int, payout_note: text(), keep_open_days: int, monthly_fee: num, annual_fee: num, fee_waiver: text(), early_closure_fee: num, early_closure_note: text(),
  nationwide: tri, states: z.string().transform((s, ctx) => { const l = [...new Set(s.toUpperCase().split(/[\s,]+/).filter(Boolean))]; if (l.some((x) => !(x in STATES))) ctx.addIssue({ code: 'custom', message: 'states' }); return l }), geo_note: text(),
  new_customer_only: tri, eligibility_note: text(), previous_bonus_note: text(), repeat_months: int, inquiry: z.enum(['none', 'soft', 'hard', 'unknown']), chexsystems: z.enum(['yes', 'no', 'unknown']), chex_note: text(), online_opening: tri,
  promo_code: text(60), starts_on: date, expires_on: date, official_url: https, terms_url: z.union([https, z.null()]).catch(null), verification: z.enum(['verified', 'partial', 'unverified']), verification_note: text(),
  reported_fields: z.string().transform((s) => Object.fromEntries(s.split(/[\s,]+/).filter((x) => /^[a-z_]+$/.test(x)).map((x) => [x, 'reported']))), confirmed_fields: z.string().transform((s) => Object.fromEntries(s.split(/[\s,]+/).filter((x) => /^[a-z_]+$/.test(x)).map((x) => [x, 'confirmed']))),
})

export async function saveOffer(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  const { db } = await staff('admin')
  const p = offerSchema.safeParse(Object.fromEntries(form))
  if (!p.success) return fail(p.error)
  const { reported_fields, confirmed_fields, slug: given, ...v } = p.data
  if (v.status === 'active' && v.verification === 'unverified') return { error: 'Confirm the terms and set the verification level before publishing.' }
  if (v.nationwide && v.states.length) return { error: 'Choose nationwide or a list of states, not both.' }
  if (v.bonus_type === 'apy' && v.promo_apy === null) return { error: 'Enter the promotional rate.' }
  const row: TablesInsert<'offers'> = { ...v, extra_categories: form.getAll('extra_categories').map(String).filter((c) => c !== v.category_id), needs_review: false, field_status: { ...reported_fields, ...confirmed_fields }, slug: given ?? slugify(`${v.name}-${v.bonus_amount ?? ''}`), ...(form.get('verified_now') === 'on' ? { last_verified_at: new Date().toISOString(), link_ok: true } : {}) }
  const { data, error } = id ? await db.from('offers').update(row).eq('id', id).select('id,official_url,institution_id').single() : await db.from('offers').insert(row).select('id,official_url,institution_id').single()
  if (error) return dbError(error)
  // Keep the page under automatic checks. If the address changed, retire the old one.
  await db.from('offer_sources').update({ active: false }).eq('offer_id', data.id).eq('kind', 'official').neq('url', data.official_url)
  await db.from('offer_sources').upsert({ offer_id: data.id, institution_id: data.institution_id, url: data.official_url, kind: 'official', active: true }, { onConflict: 'url,offer_id' })
  const queueId = Number(form.get('queue_id')), submissionId = Number(form.get('submission_id'))
  if (queueId) await db.from('review_queue').update({ status: 'approved', reviewed_at: new Date().toISOString() }).eq('id', queueId)
  if (submissionId) await db.from('submissions').update({ status: 'approved', offer_id: data.id }).eq('id', submissionId)
  refresh('offers')
  if (!id) redirect(`/admin/offers/${data.id}`)
  return { ok: 'Saved' }
}
export async function setOfferStatus(id: string, status: 'active' | 'expired' | 'archived' | 'draft') {
  const { db } = await staff('admin')
  const { error } = await db.from('offers').update({ status }).eq('id', id)
  if (error) throw new Error(error.message)
  refresh('offers')
}

export async function reviewQueueItem(id: number, decision: 'approved' | 'rejected') {
  const { viewer, db } = await staff('admin')
  const { data: item, error } = await db.from('review_queue').update({ status: decision, reviewed_by: viewer.id, reviewed_at: new Date().toISOString() }).eq('id', id).select('kind,offer_id').single()
  if (error) throw new Error(error.message)
  if (decision === 'approved' && item.offer_id && item.kind === 'expired') await db.from('offers').update({ status: 'expired' }).eq('id', item.offer_id)
  refresh('offers')
}
/** The reviewer looked at the official page and the stored terms are still right. */
export async function confirmTerms(id: number, offerId: string) {
  const { viewer, db } = await staff('admin')
  const now = new Date().toISOString()
  const { error } = await db.from('offers').update({ last_verified_at: now, link_ok: true, needs_review: false }).eq('id', offerId)
  if (error) throw new Error(error.message)
  await db.from('review_queue').update({ status: 'rejected', reviewed_by: viewer.id, reviewed_at: now }).eq('id', id)
  refresh('offers')
}

export async function saveInstitution(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  const { db } = await staff('admin')
  const p = z.object({ name: z.string().trim().min(2).max(120), slug: z.preprocess(empty, slug.nullable()), kind: z.enum(['bank', 'credit_union', 'brokerage', 'card_issuer', 'crypto', 'payment_app', 'fintech']), website: https, logo_url: text(600), brand_color: z.preprocess(empty, z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable()), description: text(600), active: flag }).safeParse(Object.fromEntries(form))
  if (!p.success) return fail(p.error)
  const row = { ...p.data, slug: p.data.slug ?? slugify(p.data.name) }
  const { error } = id ? await db.from('institutions').update(row).eq('id', id) : await db.from('institutions').insert(row)
  if (error) return dbError(error)
  refresh('institutions', 'offers')
  return { ok: 'Saved' }
}
export async function saveCategory(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  const { db } = await staff('admin')
  const p = z.object({ id: slug, name: z.string().trim().min(2).max(80), short_name: z.string().trim().min(2).max(40), description: z.string().trim().max(400), sort: z.coerce.number().int().min(0).max(9999), is_business: flag, active: flag }).safeParse({ ...Object.fromEntries(form), ...(id ? { id } : {}) })
  if (!p.success) return fail(p.error)
  const { error } = id ? await db.from('categories').update(p.data).eq('id', id) : await db.from('categories').insert(p.data)
  if (error) return dbError(error)
  refresh('categories', 'offers')
  return { ok: 'Saved' }
}

export async function moderate(table: 'submissions' | 'offer_reports' | 'experiences', id: string, status: 'approved' | 'rejected') {
  const { db } = await staff('moderator')
  const { error } = await db.from(table).update({ status }).eq('id', id as never)
  if (error) throw new Error(error.message)
  refresh('community')
}

export async function saveArticle(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  const { db } = await staff('admin')
  const p = z.object({ title: z.string().trim().min(5).max(160), slug: z.preprocess(empty, slug.nullable()), description: z.string().trim().max(320), body: z.string().max(60_000), status: z.enum(['draft', 'published', 'archived']), sort: z.coerce.number().int().min(0).max(9999), reviewed_on: date,
    sources: z.string().transform((s, ctx) => s.split('\n').filter((l) => l.trim()).map((l) => { const [title, url, accessed] = l.split('|').map((x) => x.trim()); if (!title || !/^https:\/\//.test(url ?? '')) ctx.addIssue({ code: 'custom', message: 'sources' }); return { title, url, ...(accessed ? { accessed } : {}) } })) }).safeParse(Object.fromEntries(form))
  if (!p.success) return fail(p.error)
  const row = { ...p.data, slug: p.data.slug ?? slugify(p.data.title), ...(p.data.status === 'published' && form.get('was') !== 'published' ? { published_at: new Date().toISOString() } : {}) }
  const { data, error } = id ? await db.from('articles').update(row).eq('id', id).select('id').single() : await db.from('articles').insert(row).select('id').single()
  if (error) return dbError(error)
  refresh('articles')
  if (!id) redirect(`/admin/articles/${data.id}`)
  return { ok: 'Saved' }
}

export async function addAffiliate(_: FormState, form: FormData): Promise<FormState> {
  const { db } = await staff('admin')
  const p = z.object({ offer_id: z.uuid(), url: https, kind: z.enum(['affiliate', 'referral']), network: text(80) }).safeParse(Object.fromEntries(form))
  if (!p.success) return fail(p.error)
  await db.from('affiliate_links').update({ active: false }).eq('offer_id', p.data.offer_id).eq('active', true)
  const { error } = await db.from('affiliate_links').insert(p.data)
  if (error) return dbError(error)
  refresh('affiliates')
  return { ok: 'Added' }
}
export async function addSponsor(_: FormState, form: FormData): Promise<FormState> {
  const { db } = await staff('admin')
  const p = z.object({ offer_id: z.uuid(), sponsor: z.string().trim().min(2).max(120), starts_on: z.iso.date(), ends_on: z.iso.date() }).safeParse(Object.fromEntries(form))
  if (!p.success) return fail(p.error)
  if (p.data.ends_on < p.data.starts_on) return { error: 'The end date is before the start date.' }
  const { error } = await db.from('sponsored_placements').insert(p.data)
  if (error) return dbError(error)
  refresh('offers')
  return { ok: 'Added' }
}
export async function deactivate(table: 'affiliate_links' | 'sponsored_placements', id: string) {
  const { db } = await staff('admin')
  const { error } = await db.from(table).update({ active: false }).eq('id', id)
  if (error) throw new Error(error.message)
  refresh('affiliates', 'offers')
}
export async function addSource(_: FormState, form: FormData): Promise<FormState> {
  const { db } = await staff('admin')
  const p = z.object({ url: https, institution_id: z.preprocess(empty, z.uuid().nullable()), label: text(120), interval_hours: z.coerce.number().int().min(6).max(720), collector: z.enum(['links', 'page', 'feed', 'sitemap']) }).safeParse(Object.fromEntries(form))
  if (!p.success) return fail(p.error)
  const { error } = await db.from('offer_sources').insert({ ...p.data, kind: p.data.collector === 'feed' ? 'feed' : 'discovery' })
  if (error) return dbError(error)
  revalidatePath('/admin/jobs')
  return { ok: 'Added' }
}
export async function toggleSource(id: string, active: boolean) {
  const { db } = await staff('admin')
  await db.from('offer_sources').update({ active, ...(active ? { consecutive_failures: 0, next_check_at: new Date().toISOString() } : {}) }).eq('id', id)
  revalidatePath('/admin', 'layout')
}
/** Puts one page at the front of the line and starts the matching job. */
export async function checkNow(id: string, job: 'verify' | 'discover') {
  const { db } = await staff('admin')
  const { error } = await db.from('offer_sources').update({ active: true, next_check_at: '2000-01-01T00:00:00Z' }).eq('id', id)
  if (error) throw new Error(error.message)
  await runJob(job)
  revalidatePath('/admin', 'layout')
}
export async function runJob(job: string) {
  const { db } = await staff('admin')
  const { error } = await db.rpc('admin_run_job', { p_job: job })
  if (error) throw new Error(error.message)
  if (job === 'maintenance') refresh('offers')
  revalidatePath('/admin/jobs')
}
export async function resolveError(id: number) {
  const { db } = await staff('admin')
  await db.from('system_errors').update({ resolved: true }).eq('id', id)
  revalidatePath('/admin', 'layout')
}
export async function setUser(id: string, _: FormState, form: FormData): Promise<FormState> {
  const { db } = await staff('admin')
  const p = z.object({ role: z.enum(['user', 'moderator', 'admin']), plan: z.enum(['free', 'premium']), suspended: flag }).safeParse(Object.fromEntries(form))
  if (!p.success) return fail(p.error)
  const { error } = await db.rpc('admin_set_user', { p_user: id, p_role: p.data.role, p_plan: p.data.plan, p_suspended: p.data.suspended })
  if (error) return error.message.includes('cannot_change_self') ? { error: 'You cannot change your own role.' } : dbError(error)
  revalidatePath('/admin/users')
  return { ok: 'Saved' }
}
