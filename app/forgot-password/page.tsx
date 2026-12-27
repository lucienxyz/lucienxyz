import type { Metadata } from 'next'
import { AuthForm } from '@/components/auth-forms'
import { safeNext } from '@/lib/ledger'

export const metadata: Metadata = { title: 'Reset your password', robots: { index: false } }

export default async function Page({ searchParams }: PageProps<'/forgot-password'>) {
  const { next, error } = await searchParams
  return <AuthForm mode="forgot" next={safeNext(typeof next === 'string' ? next : null)} initialError={error ? 'That link has expired or was already used. Try again.' : undefined} />
}
