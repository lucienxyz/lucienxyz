import type { Metadata } from 'next'
import Link from 'next/link'
import { ActionForm, Submit } from '@/components/forms'
import { must } from '@/lib/data'
import { requireViewer, supabaseServer } from '@/lib/supabase/server'
import { STATES } from '@/supabase/functions/_shared/extract.ts'
import { deleteAccount, savePreferences, saveProfile } from './actions'

export const metadata: Metadata = { title: 'Settings', robots: { index: false } }

export default async function Page() {
  const viewer = await requireViewer('/settings')
  const prefs = must(await (await supabaseServer()).from('notification_preferences').select('*').eq('user_id', viewer.id).single())
  const options = [
    ['deadlines', 'Qualification deadlines', '21, 7 and 1 day before'], ['payouts', 'Expected payout dates', 'When a bonus should have arrived'], ['eligibility', 'Possible repeat eligibility', 'When your waiting period ends'],
    ['expiring', 'Saved offers ending', '7 days and 1 day before'], ['saved_filter_matches', 'New matches for my search alerts', ''], ['state_offers', 'New offers in my state', viewer.state ? STATES[viewer.state] : 'Set your state above'], ['new_offers', 'Every new offer', ''],
  ] as const
  const check = 'mt-0.5 size-5 shrink-0 accent-(--brand)'
  return (
    <div className="wrap max-w-3xl pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1>Settings</h1><div className="flex gap-2">{viewer.role !== 'user' && <Link href="/admin" className="btn btn-sm">Admin</Link>}<form action="/auth/signout" method="post"><button className="btn btn-sm">Sign out</button></form></div></div>
      <p className="mt-1 text-muted">{viewer.email}</p>
      <section className="card mt-6 p-5"><h2 className="mb-4">Profile</h2>
        <ActionForm action={saveProfile} className="grid gap-4 sm:grid-cols-2">
          <label><span className="label">Display name</span><input name="display_name" maxLength={60} defaultValue={viewer.display_name ?? ''} className="field" /></label>
          <label><span className="label">Home state</span><select name="state" defaultValue={viewer.state ?? ''} className="field"><option value="">Not set</option>{Object.entries(STATES).map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
          <div className="sm:col-span-2"><Submit>Save profile</Submit></div>
        </ActionForm></section>
      <section className="card mt-6 p-5"><h2>Notifications</h2>
        <ActionForm action={savePreferences} className="mt-4 grid gap-1">
          {options.map(([k, l, note]) => <label key={k} className="flex min-h-11 cursor-pointer items-start gap-3 py-2"><input type="checkbox" name={k} defaultChecked={prefs[k]} className={check} /><span><span className="font-semibold">{l}</span>{note && <span className="block text-sm text-muted">{note}</span>}</span></label>)}
          <div className="mt-2 border-t border-rule pt-3"><label className="flex min-h-11 cursor-pointer items-start gap-3 py-2"><input type="checkbox" name="email_enabled" defaultChecked={prefs.email_enabled} className={check} /><span><span className="font-semibold">Also send these by email</span><span className="block text-sm text-muted">Otherwise they only appear in your ledger.</span></span></label>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2"><input type="checkbox" name="newsletter" defaultChecked={prefs.newsletter} className={check} /><span><span className="font-semibold">Newsletter</span><span className="block text-sm text-muted">Occasional roundups. May include labeled sponsors.</span></span></label></div>
          <div className="mt-2"><Submit>Save notifications</Submit></div>
        </ActionForm></section>
      <section className="card mt-6 p-5"><h2>Your data</h2><p className="mt-2 text-sm text-muted">Download everything stored under your account.</p><div className="mt-4 flex flex-wrap gap-2"><a className="btn" href="/settings/export?format=json" download>Download JSON</a><a className="btn" href="/settings/export?format=csv" download>Download ledger CSV</a><Link className="btn" href="/forgot-password">Change password</Link></div></section>
      <section className="card mt-6 border-bad p-5"><h2>Delete account</h2><p className="mt-2 text-sm text-muted">This removes your profile, ledger, alerts and experiences right away. It cannot be undone.</p>
        <ActionForm action={deleteAccount} className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"><label><span className="label">Type delete to confirm</span><input name="confirm" autoComplete="off" className="field" /></label><Submit className="btn btn-danger">Delete my account</Submit></ActionForm></section>
    </div>
  )
}
