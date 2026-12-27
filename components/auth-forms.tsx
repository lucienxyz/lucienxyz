'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { SITE_URL } from '@/lib/env'
import { Notice } from './ui'

type Mode = 'login' | 'signup' | 'forgot' | 'reset'
const COPY: Record<Mode, { title: string; button: string }> = {
  login: { title: 'Sign in', button: 'Sign in' }, signup: { title: 'Create your account', button: 'Create account' },
  forgot: { title: 'Reset your password', button: 'Send reset link' }, reset: { title: 'Choose a new password', button: 'Save password' },
}
function explain(code: string | undefined, fallback: string): string {
  return ({
    invalid_credentials: 'That email and password do not match an account.',
    email_not_confirmed: 'Confirm your email first. Open the link we sent when you signed up.',
    weak_password: 'Use at least 10 characters, with letters and numbers.',
    over_email_send_rate_limit: 'Too many emails were requested. Wait a few minutes and try again.',
    over_request_rate_limit: 'Too many attempts. Wait a few minutes and try again.',
    same_password: 'Choose a password you have not used here before.',
    session_not_found: 'This reset link has expired. Request a new one.',
  } as Record<string, string>)[code ?? ''] ?? fallback
}

export function AuthForm({ mode, next, initialError }: { mode: Mode; next: string; initialError?: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initialError ?? '')
  const [sent, setSent] = useState('')
  const [ready, setReady] = useState(false)
  // The form posts through script; keep it disabled until then so credentials can never land in a URL.
  useEffect(() => { const t = setTimeout(() => setReady(true), 0); return () => clearTimeout(t) }, [])

  // A full page load is deliberate: it makes the server see the new session cookie everywhere.
  const enter = (path: string) => location.assign(path)

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const email = String(d.get('email') ?? '').trim(), password = String(d.get('password') ?? '')
    setBusy(true); setError('')
    const { supabaseBrowser } = await import('@/lib/supabase/browser')
    const auth = supabaseBrowser().auth
    const origin = typeof location === 'undefined' ? SITE_URL : location.origin
    if (mode === 'login') {
      const { error } = await auth.signInWithPassword({ email, password })
      if (error) { setError(explain(error.code, 'Sign-in failed. Try again.')); setBusy(false); return }
      enter(next)
    } else if (mode === 'signup') {
      const { data, error } = await auth.signUp({ email, password, options: { data: { display_name: String(d.get('name') ?? '').trim() }, emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` } })
      if (error) { setError(explain(error.code, 'Your account was not created. Try again.')); setBusy(false); return }
      if (data.session) enter(next); else setSent(`Check ${email} for a confirmation link.`)
    } else if (mode === 'forgot') {
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=/reset-password` })
      if (error) { setError(explain(error.code, 'The email was not sent. Try again.')); setBusy(false); return }
      setSent(`If ${email} has an account, a reset link is on its way.`)
    } else {
      const { error } = await auth.updateUser({ password })
      if (error) { setError(explain(error.code, 'Your password was not changed. Request a new reset link.')); setBusy(false); return }
      enter('/dashboard')
    }
    setBusy(false)
  }
  const q = next === '/dashboard' ? '' : `?next=${encodeURIComponent(next)}`
  return (
    <div className="mx-auto w-full max-w-md px-4 pt-10 sm:pt-16">
      <h1 className="text-2xl sm:text-3xl">{COPY[mode].title}</h1>
      {mode === 'signup' && <p className="mt-2 text-muted">Free. We never ask for bank logins, Social Security numbers or account numbers.</p>}
      {sent ? <div className="mt-6"><Notice tone="ok" role="status">{sent}</Notice></div> : (
        <form onSubmit={submit} method="post" className="card mt-6 space-y-4 p-5">
          {mode === 'signup' && <div><label className="label" htmlFor="name">Display name (optional)</label><input id="name" name="name" maxLength={60} autoComplete="nickname" className="field" aria-describedby="name-hint" /><p id="name-hint" className="hint">Shown if you share an experience.</p></div>}
          {mode !== 'reset' && <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="email" className="field" /></div>}
          {mode !== 'forgot' && <div><label className="label" htmlFor="password">{mode === 'reset' ? 'New password' : 'Password'}</label><input id="password" name="password" type="password" required minLength={mode === 'login' ? undefined : 10} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className="field" aria-describedby={mode === 'login' ? undefined : 'pw-hint'} />{mode !== 'login' && <p id="pw-hint" className="hint">At least 10 characters, with letters and numbers.</p>}</div>}
          {error && <Notice tone="bad" role="alert">{error}</Notice>}
          <button className="btn btn-primary w-full" disabled={busy || !ready}>{COPY[mode].button}</button>
        </form>
      )}
      <p className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
        {mode === 'login' && <><Link className="link" href={`/signup${q}`}>Create an account</Link><Link className="link" href="/forgot-password">Forgot password?</Link></>}
        {(mode === 'signup' || mode === 'forgot') && <Link className="link" href={`/login${q}`}>I already have an account</Link>}
      </p>
      {mode === 'signup' && <p className="mt-4 text-[0.8125rem] text-muted">By creating an account you accept the <Link href="/terms" className="underline">terms</Link> and <Link href="/privacy" className="underline">privacy policy</Link>.</p>}
    </div>
  )
}
