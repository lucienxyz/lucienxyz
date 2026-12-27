import type { Metadata } from 'next'
export const metadata: Metadata = { title: 'Offline', robots: { index: false } }
export default function Page() {
  return <div className="mx-auto max-w-md px-4 pt-20 text-center"><h1 className="text-2xl">You are offline</h1><p className="mt-3 text-muted">Reconnect to see current offers and your ledger.</p></div>
}
