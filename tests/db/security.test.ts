import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { anon, DRAFT, member, OFFER, service } from './helpers'

type Member = Awaited<ReturnType<typeof member>>
let alice: Member, bob: Member, admin: Member, mod: Member
beforeAll(async () => { [alice, bob, admin, mod] = await Promise.all([member(), member(), member('admin'), member('moderator')]) })
afterAll(async () => { for (const m of [alice, bob, admin, mod]) if (m) await service.auth.admin.deleteUser(m.id) })

describe('visitors', () => {
  const db = anon()
  it('see published offers but never drafts', async () => {
    const { data } = await db.from('offers').select('id,status')
    expect(data!.length).toBeGreaterThan(0)
    expect(data!.every((o) => ['active', 'expired'].includes(o.status))).toBe(true)
  })
  it('cannot read private or staff tables', async () => {
    for (const t of ['profiles', 'tracked_offers', 'tracked_entries', 'notifications', 'notification_preferences', 'submissions', 'offer_reports', 'review_queue', 'audit_log', 'analytics_events', 'system_errors', 'job_runs', 'offer_sources', 'push_subscriptions'] as const) {
      const { data, error } = await db.from(t).select('*').limit(1)
      expect(error?.code ?? data?.length, t).toBe('42501')
    }
  })
  it('cannot write anything directly', async () => {
    expect((await db.from('offers').update({ bonus_amount: 1 }).eq('id', OFFER)).error?.code).toBe('42501')
    expect((await db.from('submissions').insert({ institution_name: 'xx', offer_name: 'xxx', url: 'https://a.example' })).error?.code).toBe('42501')
  })
  it('cannot call staff or job functions', async () => {
    for (const [fn, args] of [['admin_list_users', {}], ['admin_analytics', {}], ['admin_run_job', { p_job: 'maintenance' }], ['verify_cron_secret', { p_secret: 'x' }], ['delete_my_account', {}]] as const) expect((await db.rpc(fn, args as never)).error?.code, fn).toBe('42501')
  })
  it('cannot see who edited an offer or who wrote an experience', async () => {
    expect((await db.from('offer_changes').select('actor')).error?.code).toBe('42501')
    expect((await db.from('experiences').select('user_id')).error?.code).toBe('42501')
  })
})

describe('members', () => {
  it('keep their ledger to themselves, even from staff', async () => {
    const { data: t, error } = await alice.db.from('tracked_offers').insert({ title: 'Alice account', institution_name: 'Bank' }).select().single()
    expect(error).toBeNull()
    expect((await alice.db.from('tracked_entries').insert({ tracked_id: t!.id, kind: 'bonus', amount: 300 })).error).toBeNull()
    for (const other of [bob, admin, mod]) {
      expect((await other.db.from('tracked_offers').select('*').eq('id', t!.id)).data).toEqual([])
      expect((await other.db.from('tracked_entries').select('*').eq('tracked_id', t!.id)).data).toEqual([])
      expect((await other.db.from('tracked_offers').update({ title: 'taken' }).eq('id', t!.id).select()).data).toEqual([])
      expect((await other.db.from('tracked_entries').insert({ tracked_id: t!.id, kind: 'fee', amount: 1 })).error?.code).toBe('42501')
    }
    expect((await bob.db.from('tracked_offers').insert({ title: 'planted', institution_name: 'Bank', user_id: alice.id })).error?.code).toBe('42501')
  })
  it('cannot promote themselves or lift a suspension', async () => {
    for (const patch of [{ role: 'admin' }, { plan: 'premium' }, { suspended: false }] as const) expect((await alice.db.from('profiles').update(patch as never).eq('id', alice.id)).error?.code).toBe('42501')
    expect((await alice.db.rpc('admin_set_user', { p_user: alice.id, p_role: 'admin' })).error?.code).toBe('42501')
  })
  it('cannot edit offers or read drafts', async () => {
    expect((await alice.db.from('offers').update({ bonus_amount: 9999 }).eq('id', OFFER).select()).data).toEqual([])
    expect((await alice.db.from('offers').select('id').eq('id', DRAFT)).data).toEqual([])
    expect((await service.from('offers').select('bonus_amount').eq('id', OFFER).single()).data!.bonus_amount).toBe(300)
  })
  it('share experiences that stay hidden until approved, and cannot approve their own', async () => {
    const add = await alice.db.from('experiences').insert({ offer_id: OFFER, outcome: 'received', days_to_payout: 12, body: 'Posted after payroll landed.' })
    expect(add.error).toBeNull()
    expect((await alice.db.from('experiences').insert({ offer_id: OFFER, outcome: 'received', body: 'Trying to skip review.', status: 'approved' } as never)).error?.code).toBe('42501')
    const { data: row } = await service.from('experiences').select('id,status,author_name').eq('user_id', alice.id).single()
    expect(row).toMatchObject({ status: 'pending', author_name: 'Tester' })
    expect((await alice.db.from('experiences').update({ status: 'approved' }).eq('id', row!.id).select('id')).data).toEqual([])
    expect((await anon().from('experiences').select('id').eq('id', row!.id)).data).toEqual([])
    expect((await bob.db.from('experience_votes').insert({ experience_id: row!.id })).error?.code).toBe('42501')
    expect((await mod.db.from('experiences').update({ status: 'approved' }).eq('id', row!.id).select('id')).data).toHaveLength(1)
    expect((await bob.db.from('experience_votes').insert({ experience_id: row!.id })).error).toBeNull()
    expect((await bob.db.from('experience_votes').insert({ experience_id: row!.id })).error?.code).toBe('23505')
    expect((await anon().from('experiences').select('helpful_count').eq('id', row!.id).single()).data!.helpful_count).toBe(1)
  })
  it('reports never change an offer', async () => {
    const before = (await service.from('offers').select('*').eq('id', OFFER).single()).data
    expect((await alice.db.rpc('report_offer', { p_offer: OFFER, p_field: 'Bonus amount', p_message: 'It is $500 now' })).error).toBeNull()
    expect((await service.from('offers').select('*').eq('id', OFFER).single()).data).toEqual(before)
    expect((await alice.db.rpc('report_offer', { p_offer: DRAFT, p_message: 'probing drafts' })).error?.message).toBe('offer_not_found')
  })
  it('are limited in how much they can send', async () => {
    const send = () => bob.db.rpc('submit_offer', { p_institution: 'Bank', p_name: 'Offer', p_url: 'https://bank.example.com/x' })
    for (let i = 0; i < 5; i++) expect((await send()).error).toBeNull()
    expect((await send()).error?.message).toBe('rate_limited')
  })
  it('lose posting rights when suspended', async () => {
    const eve = await member()
    expect((await admin.db.rpc('admin_set_user', { p_user: eve.id, p_suspended: true })).error).toBeNull()
    expect((await eve.db.rpc('submit_offer', { p_institution: 'Bank', p_name: 'Offer', p_url: 'https://bank.example.com/x' })).error?.message).toBe('account_suspended')
    expect((await eve.db.from('experiences').insert({ offer_id: OFFER, outcome: 'received', body: 'I should not be able to post.' })).error?.code).toBe('42501')
    await service.auth.admin.deleteUser(eve.id)
  })
  it('can delete their account and everything in it', async () => {
    const eve = await member()
    await eve.db.from('tracked_offers').insert({ title: 'Gone soon', institution_name: 'Bank' })
    expect((await eve.db.rpc('delete_my_account')).error).toBeNull()
    expect((await service.from('tracked_offers').select('id').eq('user_id', eve.id)).data).toEqual([])
    expect((await service.auth.admin.getUserById(eve.id)).data.user).toBeNull()
  })
  it('can unsubscribe by link', async () => {
    await bob.db.from('notification_preferences').update({ email_enabled: true }).eq('user_id', bob.id)
    const { data } = await service.from('notification_preferences').select('unsubscribe_token').eq('user_id', bob.id).single()
    expect((await anon().rpc('unsubscribe_email', { p_token: data!.unsubscribe_token })).data).toBe(true)
    expect((await anon().rpc('unsubscribe_email', { p_token: crypto.randomUUID() })).data).toBe(false)
    expect((await service.from('notification_preferences').select('email_enabled').eq('user_id', bob.id).single()).data!.email_enabled).toBe(false)
  })
})

describe('staff', () => {
  it('moderators cannot edit offers, read the user list or change roles', async () => {
    expect((await mod.db.from('offers').update({ bonus_amount: 1 }).eq('id', OFFER).select()).data).toEqual([])
    expect((await mod.db.rpc('admin_list_users')).error?.code).toBe('42501')
    expect((await mod.db.rpc('admin_set_user', { p_user: mod.id, p_role: 'admin' })).error?.code).toBe('42501')
  })
  it('admin edits are logged field by field', async () => {
    expect((await admin.db.from('offers').update({ monthly_fee: 13 }).eq('id', OFFER)).error).toBeNull()
    const { data } = await service.from('offer_changes').select('*').eq('offer_id', OFFER).order('id', { ascending: false }).limit(1)
    expect(data![0]).toMatchObject({ field: 'monthly_fee', old_value: 12, new_value: 13, source: 'admin', actor: admin.id })
    expect((await service.from('audit_log').select('id').eq('actor', admin.id).eq('entity', 'offers')).data!.length).toBeGreaterThan(0)
    await admin.db.from('offers').update({ monthly_fee: 12 }).eq('id', OFFER)
  })
  it('cannot publish an offer that was never verified', async () => {
    expect((await admin.db.from('offers').update({ status: 'active' }).eq('id', DRAFT)).error?.message).toContain('published_needs_verification')
  })
  it('cannot rewrite the audit log or demote themselves', async () => {
    expect((await admin.db.from('audit_log').delete().neq('id', 0)).error?.code).toBe('42501')
    expect((await admin.db.rpc('admin_set_user', { p_user: admin.id, p_role: 'user' })).error?.message).toBe('cannot_change_self')
  })
  it('see totals for tracked accounts but nothing inside them', async () => {
    const { data } = await admin.db.rpc('admin_list_users', { p_search: alice.email })
    expect(data).toHaveLength(1); expect(data![0].tracked_count).toBe(1)
  })
})

describe('housekeeping', () => {
  it('expires offers after their last day and records it', async () => {
    const { data: o } = await service.from('offers').insert({ slug: `past-${Date.now()}`, institution_id: '00000000-0000-4000-8000-000000000001', category_id: 'personal-checking', name: 'Past offer', status: 'active', official_url: 'https://bank.example.com/past', last_verified_at: new Date().toISOString(), expires_on: '2026-01-01' }).select('id').single()
    expect((await admin.db.rpc('admin_run_job', { p_job: 'maintenance' })).error).toBeNull()
    expect((await service.from('offers').select('status').eq('id', o!.id).single()).data!.status).toBe('expired')
    expect((await service.from('offer_changes').select('field,source').eq('offer_id', o!.id)).data).toEqual([{ field: 'status', source: 'pipeline' }])
    await service.from('offers').delete().eq('id', o!.id)
  })
})
