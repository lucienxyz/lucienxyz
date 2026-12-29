'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { BookOpen, Calculator, LayoutList, Moon, NotebookPen, Scale, Sun, X } from 'lucide-react'
import { compareStore, hasSession, track } from '@/lib/client'
import { Logo } from './logo'

const NAV = [
  { href: '/offers', label: 'Offers', icon: LayoutList },
  { href: '/calculator', label: 'Calculator', icon: Calculator },
  { href: '/guides', label: 'Guides', icon: BookOpen },
  { href: '/dashboard', label: 'My ledger', icon: NotebookPen },
]
const noop = () => () => {}

export function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null)
  const initial = useSyncExternalStore(noop, () => document.documentElement.dataset.theme === 'dark', () => false)
  const isDark = dark ?? initial
  const toggle = () => {
    const next = isDark ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('cl-theme', next) } catch {}
    setDark(!isDark)
  }
  return (
    <button type="button" className="icon-btn" onClick={toggle} aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}>
      {isDark ? <Sun size={20} /> : <Moon size={20} />}
    </button>
  )
}

export function Header() {
  const path = usePathname()
  const signedIn = useSyncExternalStore(noop, hasSession, () => false)
  const compare = compareStore.use()
  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-paper/95 backdrop-blur">
      <a href="#main" className="btn btn-primary absolute top-2 left-2 z-50 -translate-y-20 focus:translate-y-0">Skip to content</a>
      <div className="wrap flex h-16 items-center gap-2">
        <Link href="/" aria-label={path === '/' || path === '/offers' || path.startsWith('/offers/') ? 'Bonus Index home' : 'ChurnLedger home'} className="mr-auto md:mr-6"><Logo /></Link>
        <nav aria-label="Main" className="mr-auto hidden items-center gap-1 md:flex">
          {NAV.map((n) => {
            const on = path.startsWith(n.href)
            return (
              <Link key={n.href} href={n.href} aria-current={on ? 'page' : undefined}
                className={`rounded-md px-3 py-2 text-sm font-semibold transition-colors hover:text-ink ${on ? 'bg-sunken text-ink' : 'text-muted'}`}>
                {n.label}
              </Link>
            )
          })}
        </nav>
        {compare.length > 0 && (
          <Link href="/compare" className="btn btn-quiet btn-sm" aria-label={`Compare ${compare.length} offers`}>
            <Scale size={18} /> <span className="hidden sm:inline">Compare</span> {compare.length}
          </Link>
        )}
        <ThemeToggle />
        {signedIn
          ? <Link href="/settings" className="btn btn-sm">Account</Link>
          : <Link href="/login" className="btn btn-sm">Sign in</Link>}
      </div>
    </header>
  )
}

export function BottomNav() {
  const path = usePathname()
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-4">
        {NAV.map(({ href, label, icon: Icon }) => {
          const on = path.startsWith(href)
          return (
            <li key={href}>
              <Link href={href} aria-current={on ? 'page' : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${on ? 'text-brand' : 'text-muted'}`}>
                <Icon size={21} strokeWidth={on ? 2.4 : 1.9} /> {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export function PageViews() {
  const path = usePathname()
  const first = useRef(true)
  useEffect(() => {
    let host: string | undefined
    if (first.current && document.referrer) {
      try { const h = new URL(document.referrer).host; if (h !== location.host) host = h } catch {}
    }
    first.current = false
    if (!path.startsWith('/admin')) track('view', { p_referrer: host ?? null })
  }, [path])
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') navigator.serviceWorker.register('/sw.js').catch(() => {})
  }, [])
  return null
}

interface InstallEvent extends Event { prompt: () => Promise<void> }
export function InstallPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null)
  useEffect(() => {
    const on = (e: Event) => {
      e.preventDefault()
      try { if (localStorage.getItem('cl-install') === 'no') return } catch {}
      setEvent(e as InstallEvent)
    }
    addEventListener('beforeinstallprompt', on)
    return () => removeEventListener('beforeinstallprompt', on)
  }, [])
  if (!event) return null
  const close = () => { try { localStorage.setItem('cl-install', 'no') } catch {}; setEvent(null) }
  return (
    <div className="card rise fixed inset-x-4 bottom-20 z-40 flex items-center gap-3 p-3 shadow-lift md:hidden">
      <p className="mr-auto text-sm">Add ChurnLedger to your home screen.</p>
      <button className="btn btn-primary btn-sm" onClick={async () => { await event.prompt(); setEvent(null) }}>Install</button>
      <button className="icon-btn" onClick={close} aria-label="Dismiss"><X size={18} /></button>
    </div>
  )
}
