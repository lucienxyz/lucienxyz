import type { Metadata } from 'next'
import { Unsubscribe } from '@/components/public-forms'
export const metadata: Metadata = { title: 'Unsubscribe', robots: { index: false } }
export default async function Page({ searchParams }: PageProps<'/unsubscribe'>) {
  const { token } = await searchParams
  return <div className="mx-auto max-w-md px-4 pt-16"><h1 className="mb-4 text-2xl">Email preferences</h1><Unsubscribe token={typeof token === 'string' ? token : ''} /></div>
}
