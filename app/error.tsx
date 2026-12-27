'use client'
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <div className="mx-auto max-w-md px-4 pt-20 text-center"><h1 className="text-2xl">This page did not load</h1><p className="mt-3 text-muted">The problem is on our side. Your ledger is safe.</p><button className="btn btn-primary mt-6" onClick={reset}>Try again</button></div>
}
