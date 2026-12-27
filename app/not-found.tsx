import Link from 'next/link'
export default function NotFound() {
  return <div className="mx-auto max-w-md px-4 pt-20 text-center"><h1 className="text-2xl">Page not found</h1><p className="mt-3 text-muted">The page may have moved, or the offer may have been removed.</p><Link href="/offers" className="btn btn-primary mt-6">Browse offers</Link></div>
}
