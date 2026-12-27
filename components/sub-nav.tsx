'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export type SubNavItem = { href: string; label: string; count?: number; tone?: 'ok' | 'warn' }
/** Section navigation. The most specific matching entry is marked as the current page. */
export function SubNav({ label, items, className, itemClassName }: { label: string; items: SubNavItem[]; className: string; itemClassName: string }) {
  const path = usePathname()
  const current = items.filter((i) => path === i.href || path.startsWith(`${i.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.href
  return (
    <nav aria-label={label} className={className}>
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={i.href === current ? 'page' : undefined} className={`flex shrink-0 items-center gap-2 rounded-md px-3 whitespace-nowrap hover:bg-sunken hover:text-ink aria-[current]:bg-sunken aria-[current]:text-ink ${itemClassName}`}>
          {i.label}{i.count ? <span className={`tag tag-${i.tone ?? 'warn'}`}>{i.count}</span> : null}</Link>
      ))}
    </nav>
  )
}
