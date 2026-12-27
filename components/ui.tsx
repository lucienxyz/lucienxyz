import type { ReactNode } from 'react'
import { BadgeCheck, CircleHelp, MessageCircle } from 'lucide-react'
import type { Fact, FactStatus } from '@/lib/facts'

export function Monogram({ name, color, logo, size = 40 }: { name: string; color?: string | null; logo?: string | null; size?: number }) {
  const short = name.replace(/\b(bank|credit|union|federal|the|of|and|national|financial)\b/gi, '').trim()
  // "Bank of America" would otherwise become a lone "A".
  const initials = (/^bank of /i.test(name) ? `Bo${short[0]}` : short.split(/[\s.-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()) || name[0]
  if (logo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logo} alt="" width={size} height={size} loading="lazy" className="shrink-0 rounded-md border border-rule bg-white object-contain" />
  }
  return (
    <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-md font-display font-bold text-white"
      style={{ width: size, height: size, background: color ?? '#3d5247', fontSize: size * 0.4 }}>{initials}</span>
  )
}

const STATUS: Record<FactStatus, { label: string; icon: typeof BadgeCheck; cls: string }> = {
  confirmed: { label: 'Confirmed on the official page', icon: BadgeCheck, cls: 'text-brand' },
  reported: { label: 'Reported, not confirmed on the official page', icon: MessageCircle, cls: 'text-warn' },
  unknown: { label: 'Unknown', icon: CircleHelp, cls: 'text-muted' },
}
export function StatusIcon({ status }: { status: FactStatus }) {
  const { label, icon: Icon, cls } = STATUS[status]
  return <span title={label} className={`inline-flex shrink-0 ${cls}`}><Icon size={16} aria-hidden="true" /><span className="sr-only">{label}</span></span>
}
export const StatusKey = () => (
  <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem] text-muted">
    {(['confirmed', 'reported', 'unknown'] as const).map((s) => <li key={s} className="flex items-center gap-1.5"><StatusIcon status={s} /><span aria-hidden="true">{STATUS[s].label}</span></li>)}
  </ul>
)
export function FactList({ facts }: { facts: Fact[] }) {
  return (
    <dl className="divide-y divide-rule">
      {facts.map((f) => (
        <div key={f.key} className="grid gap-x-4 py-2.5 sm:grid-cols-[12rem_1fr]">
          <dt className="text-sm text-muted">{f.label}</dt>
          <dd>
            <span className={`flex items-start gap-2 text-[0.9375rem] ${f.status === 'unknown' ? 'text-muted' : 'font-semibold'}`}><span className="mt-1"><StatusIcon status={f.status} /></span>{f.value}</span>
            {f.note && <span className="mt-0.5 block pl-6 text-sm text-muted">{f.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="rounded-lg border border-dashed border-edge px-6 py-10 text-center">
    <p className="font-display text-lg font-bold">{title}</p>
    {children && <div className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</div>}
  </div>
)
export const Notice = ({ tone = 'plain', children, role }: { tone?: 'plain' | 'warn' | 'bad' | 'ok'; children: ReactNode; role?: 'alert' | 'status' }) => (
  <div role={role} className={`rounded-md px-4 py-3 text-sm ${{ plain: 'bg-sunken', warn: 'bg-warn-soft text-warn', bad: 'bg-bad-soft text-bad', ok: 'bg-brand-soft text-brand' }[tone]}`}>{children}</div>
)
export function Crumbs({ items }: { items: [string, string?][] }) {
  return (
    <nav aria-label="Breadcrumb" className="py-4 text-sm text-muted">
      <ol className="flex flex-wrap gap-x-2">
        {items.map(([label, href], i) => (
          <li key={label} className="flex gap-2">{i > 0 && <span aria-hidden="true">/</span>}
            {href ? <a href={href} className="hover:text-ink hover:underline">{label}</a> : <span aria-current="page">{label}</span>}</li>
        ))}
      </ol>
    </nav>
  )
}
export const JsonLd = ({ data }: { data: object }) => (
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
)
