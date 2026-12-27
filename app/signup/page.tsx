import type { Metadata } from 'next'
import { AuthForm } from '@/components/auth-forms'
import { safeNext } from '@/lib/ledger'

export const metadata: Metadata = { title: 'Create an account', robots: { index: false } }

export default async function Page({ searchParams }: PageProps<'/signup'>) {
  const { next, error } = await searchParams
  return <AuthForm mode="signup" next={safeNext(typeof next === 'string' ? next : null)} initialError={error ? 'That link has expired or was already used. Try again.' : undefined} />
}
