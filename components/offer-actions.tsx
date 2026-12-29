'use client'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ExternalLink, Flag, NotebookPen, ThumbsUp } from 'lucide-react'
import { hasSession, rpc, track } from '@/lib/client'
import type { Experience } from '@/lib/data'
import { shortDate } from '@/lib/format'
import { CompareButton, SaveButton } from './offer-card'
import { Notice } from './ui'

export function OpenAccount({ slug, id, label, affiliate }: { slug: string; id: string; label: string; affiliate: boolean }) {
  return (
    <a href={`/go/${slug}`} target="_blank" rel={affiliate ? 'sponsored nofollow noopener' : 'nofollow noopener'} className="btn btn-primary min-h-12 w-full"
      onClick={() => track('click', { p_offer: id, p_affiliate: affiliate })}>
      {label}<ExternalLink size={17} />
    </a>
  )
}

export function OfferActions({ id, slug, name }: { id: string; slug: string; name: string }) {
  return (
    <div className="grid gap-2 sm:grid-cols-[1fr_1.6fr]">
      <Link href={`/dashboard/new?offer=${slug}`} className="btn w-full" prefetch={false}><NotebookPen size={18} />Start tracking</Link>
      <div className="grid grid-cols-2 gap-2"><SaveButton id={id} name={name} full /><CompareButton id={id} name={name} full /></div>
    </div>
  )
}

const ERRORS: Record<string, string> = {
  rate_limited: 'You have sent several of these recently. Try again in an hour.',
  account_suspended: 'This account cannot post.',
}
const REPORT_FIELDS = ['Bonus amount', 'Requirements', 'Expiration date', 'Fees', 'Eligible states', 'Link does not work', 'Offer has ended', 'Something else']

export function ReportButton({ offerId }: { offerId: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [state, setState] = useState<{ status: 'idle' | 'busy' | 'done' | 'error'; message?: string }>({ status: 'idle' })
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setState({ status: 'busy' })
    try {
      await rpc('report_offer', { p_offer: offerId, p_field: data.get('field'), p_message: data.get('message') })
      setState({ status: 'done' })
    } catch (err) {
      setState({ status: 'error', message: ERRORS[(err as Error).message] ?? 'The report was not sent. Check your connection and try again.' })
    }
  }
  return (
    <>
      <button type="button" className="btn btn-quiet btn-sm text-muted" onClick={() => { setState({ status: 'idle' }); dialog.current?.showModal() }}><Flag size={16} />Report incorrect information</button>
      <dialog ref={dialog} aria-label="Report incorrect information" className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg bg-card p-5 text-ink shadow-lift backdrop:bg-black/50">
        <h2 className="text-lg sm:text-lg">Report incorrect information</h2>
        {state.status === 'done' ? (
          <div className="mt-4 space-y-4"><Notice tone="ok" role="status">Report sent. We check it against the official page before changing anything.</Notice>
            <button className="btn w-full" onClick={() => dialog.current?.close()}>Close</button></div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-4">
            <label className="block"><span className="label">What is wrong?</span><select name="field" className="field">{REPORT_FIELDS.map((f) => <option key={f}>{f}</option>)}</select></label>
            <label className="block"><span className="label">What did you see?</span><textarea name="message" required minLength={5} maxLength={2000} className="field" placeholder="Include a link if you have one" /></label>
            {state.status === 'error' && <Notice tone="bad" role="alert">{state.message}</Notice>}
            <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={() => dialog.current?.close()}>Cancel</button><button className="btn btn-primary" disabled={state.status === 'busy'}>Send report</button></div>
          </form>
        )}
      </dialog>
    </>
  )
}

const OUTCOMES: Record<string, [string, string]> = {
  received: ['Bonus received', 'tag-ok'], waiting: ['Still waiting', 'tag-plain'], denied: ['Bonus denied', 'tag-bad'], not_approved: ['Account not approved', 'tag-bad'],
}
function Vote({ id, count }: { id: string; count: number }) {
  const [n, setN] = useState(count)
  const [voted, setVoted] = useState(false)
  const router = useRouter()
  const vote = async () => {
    if (!hasSession()) { router.push(`/login?next=${encodeURIComponent(location.pathname)}`); return }
    const { supabaseBrowser } = await import('@/lib/supabase/browser')
    const db = supabaseBrowser()
    if (voted) {
      const { error } = await db.from('experience_votes').delete().eq('experience_id', id)
      if (!error) { setN((x) => x - 1); setVoted(false) }
      return
    }
    const { error } = await db.from('experience_votes').insert({ experience_id: id })
    if (!error) setN((x) => x + 1)
    if (!error || error.code === '23505') setVoted(true)
  }
  return <button type="button" className="btn btn-quiet btn-sm -ml-3 text-muted" aria-pressed={voted} onClick={vote}><ThumbsUp size={15} />Helpful{n > 0 && ` (${n})`}</button>
}

export function Experiences({ offerId, items }: { offerId: string; items: Experience[] }) {
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<{ status: 'idle' | 'busy' | 'done' | 'error'; message?: string }>({ status: 'idle' })
  const router = useRouter()
  const payouts = items.filter((i) => i.outcome === 'received' && i.days_to_payout !== null).map((i) => i.days_to_payout!).sort((a, b) => a - b)
  const median = payouts.length ? payouts[Math.floor(payouts.length / 2)] : null
  const start = () => hasSession() ? setOpen(true) : router.push(`/login?next=${encodeURIComponent(location.pathname)}`)
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    setState({ status: 'busy' })
    const { supabaseBrowser } = await import('@/lib/supabase/browser')
    const days = String(d.get('days') ?? '')
    const { error } = await supabaseBrowser().from('experiences').insert({
      offer_id: offerId, outcome: String(d.get('outcome')), days_to_payout: days ? Number(days) : null,
      deposit_source: String(d.get('source') ?? '').trim() || null, body: String(d.get('body')).trim(),
    })
    if (!error) { setState({ status: 'done' }); setOpen(false) } else {
      setState({ status: 'error', message: error.code === '23505' ? 'You already shared an experience for this offer.' : 'Your experience was not saved. Check the form and try again.' })
    }
  }
  return (
    <section aria-labelledby="experiences">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="experiences">Member experiences</h2>{!open && state.status !== 'done' && <button type="button" className="btn btn-sm" onClick={start}>Share yours</button>}</div>
      <p className="mt-2 text-sm text-muted">Personal reports, not official terms. They never change the verified details above.{median !== null && ` Median reported payout: ${median} days (${payouts.length} ${payouts.length === 1 ? 'report' : 'reports'}).`}</p>
      {state.status === 'done' && <div className="mt-4"><Notice tone="ok" role="status">Thanks. Your experience will appear once a moderator approves it.</Notice></div>}
      {open && (
        <form onSubmit={submit} className="card mt-4 grid gap-4 p-4 sm:grid-cols-2">
          <label><span className="label">What happened?</span><select name="outcome" className="field">{Object.entries(OUTCOMES).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label><span className="label">Days until payout (optional)</span><input name="days" type="number" min={0} max={1000} inputMode="numeric" className="field" /></label>
          <label className="sm:col-span-2"><span className="label">What counted as direct deposit? (optional)</span><input name="source" maxLength={120} className="field" placeholder="Employer payroll" /></label>
          <label className="sm:col-span-2"><span className="label">Your experience</span><textarea name="body" required minLength={10} maxLength={3000} className="field" /><span className="hint">Leave out account numbers and other personal details.</span></label>
          {state.status === 'error' && <div className="sm:col-span-2"><Notice tone="bad" role="alert">{state.message}</Notice></div>}
          <div className="flex gap-2 sm:col-span-2"><button className="btn btn-primary" disabled={state.status === 'busy'}>Submit for review</button><button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button></div>
        </form>
      )}
      <ul className="mt-4 divide-y divide-rule">
        {items.map((i) => (
          <li key={i.id} className="py-4">
            <p className="flex flex-wrap items-center gap-2 text-sm"><span className="font-semibold">{i.author_name}</span><span className={`tag ${OUTCOMES[i.outcome]?.[1]}`}>{OUTCOMES[i.outcome]?.[0]}</span>{i.days_to_payout !== null && <span className="text-muted">{i.days_to_payout} days to payout</span>}<span className="text-muted">{shortDate(i.created_at)}</span></p>
            <p className="mt-2 whitespace-pre-line">{i.body}</p>
            {i.deposit_source && <p className="mt-1 text-sm text-muted">Direct deposit: {i.deposit_source}</p>}
            <Vote id={i.id} count={i.helpful_count} />
          </li>
        ))}
        {!items.length && <li className="py-6 text-sm text-muted">No experiences yet.</li>}
      </ul>
    </section>
  )
}
