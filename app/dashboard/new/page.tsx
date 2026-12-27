import { ActionForm, Submit } from '@/components/forms'
import { getOffer } from '@/lib/data'
import { today } from '@/lib/format'
import { STATUSES } from '@/lib/ledger'
import { cashValue } from '@/supabase/functions/_shared/offers.ts'
import { createTracked } from '../actions'

export default async function Page({ searchParams }: PageProps<'/dashboard/new'>) {
  const { offer } = await searchParams
  const o = typeof offer === 'string' ? await getOffer(offer) : null
  return (
    <div className="mx-auto max-w-xl pt-2">
      <h1>{o ? 'Start tracking' : 'Track an account'}</h1>
      <p className="mt-2 mb-6 text-muted">{o ? 'The checklist and estimated dates come from the offer. You can edit everything later.' : 'Add any account, even one that is not listed here.'} Never enter account numbers or passwords.</p>
      <ActionForm action={createTracked} className="card grid gap-4 p-5 sm:grid-cols-2">
        {o && <input type="hidden" name="slug" value={o.slug} />}
        <label className="sm:col-span-2"><span className="label">Institution</span><input name="institution_name" className="field" required minLength={2} maxLength={120} defaultValue={o?.institution_name} /></label>
        <label className="sm:col-span-2"><span className="label">Account or offer</span><input name="title" className="field" required minLength={2} maxLength={160} defaultValue={o?.name} /></label>
        <label><span className="label">Expected bonus ($)</span><input name="expected_bonus" type="number" inputMode="decimal" min={0} step="0.01" className="field" defaultValue={o ? cashValue(o) ?? 0 : undefined} /></label>
        <label><span className="label">Status</span><select name="status" className="field" defaultValue="interested">{STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <div className="sm:col-span-2"><label className="label" htmlFor="opened_on">Date opened (optional)</label><input id="opened_on" name="opened_on" type="date" max={today()} className="field" aria-describedby="opened-hint" /><p id="opened-hint" className="hint">Used to estimate your deadline and payout date.</p></div>
        <div className="sm:col-span-2"><Submit>Add to ledger</Submit></div>
      </ActionForm>
    </div>
  )
}
