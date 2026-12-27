'use client'
import Link from 'next/link'
import { useState } from 'react'
import { rpc } from '@/lib/client'
import type { Category } from '@/lib/data'
import { Notice } from './ui'

export function Unsubscribe({ token }: { token: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'error'>('idle')
  if (state === 'done') return <Notice tone="ok" role="status">You will not get any more emails from us. Alerts still appear in your ledger.</Notice>
  return (
    <div className="space-y-4"><p>Stop all ChurnLedger emails, including deadline reminders?</p>
      {state === 'error' && <Notice tone="bad" role="alert">This link is not valid. You can turn emails off in <Link href="/settings" className="link">Settings</Link>.</Notice>}
      <button className="btn btn-primary" onClick={async () => { try { setState(await rpc<boolean>('unsubscribe_email', { p_token: token }) ? 'done' : 'error') } catch { setState('error') } }}>Unsubscribe</button></div>
  )
}

export function SubmitOffer({ categories }: { categories: Category[] }) {
  const [state, setState] = useState<{ status: 'idle' | 'busy' | 'done' | 'error'; message?: string }>({ status: 'idle' })
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const s = (k: string) => String(d.get(k) ?? '').trim() || null
    if (s('website')) { setState({ status: 'done' }); return } // hidden field, only bots fill it
    setState({ status: 'busy' })
    try {
      await rpc('submit_offer', { p_institution: s('institution'), p_name: s('name'), p_url: s('url'), p_category: s('category'), p_amount: s('amount') ? Number(s('amount')) : null, p_expires: s('expires'), p_details: s('details') })
      setState({ status: 'done' })
    } catch (err) {
      setState({ status: 'error', message: (err as Error).message === 'rate_limited' ? 'You have sent several offers recently. Try again in an hour.' : 'The offer was not sent. Check the link and try again.' })
    }
  }
  if (state.status === 'done') return <div className="space-y-4"><Notice tone="ok" role="status">Offer sent. We publish it only after checking the terms against an official source.</Notice><button className="btn" onClick={() => setState({ status: 'idle' })}>Send another</button></div>
  return (
    <form onSubmit={submit} className="card grid gap-4 p-5 sm:grid-cols-2">
      <label><span className="label">Institution</span><input name="institution" required minLength={2} maxLength={120} className="field" /></label>
      <label><span className="label">Offer or account name</span><input name="name" required minLength={3} maxLength={160} className="field" /></label>
      <label className="sm:col-span-2"><span className="label">Link to the official page</span><input name="url" type="url" required pattern="https?://.+" maxLength={600} placeholder="https://" className="field" /></label>
      <label><span className="label">Type</span><select name="category" className="field">{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label><span className="label">Bonus in dollars (optional)</span><input name="amount" type="number" inputMode="decimal" min={0} max={1000000} className="field" /></label>
      <label><span className="label">End date (optional)</span><input name="expires" type="date" className="field" /></label>
      <label className="hidden" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <label className="sm:col-span-2"><span className="label">Anything else we should know? (optional)</span><textarea name="details" maxLength={3000} className="field" /></label>
      {state.status === 'error' && <div className="sm:col-span-2"><Notice tone="bad" role="alert">{state.message}</Notice></div>}
      <div className="sm:col-span-2"><button className="btn btn-primary" disabled={state.status === 'busy'}>Send for review</button></div>
    </form>
  )
}
