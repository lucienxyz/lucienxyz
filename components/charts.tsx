'use client'
import { useId, useState } from 'react'

export interface Bar { label: string; full: string; value: number }

/** Single-series column chart with hover, keyboard focus and a table alternative. */
export function Columns({ data, title, format = 'money', height = 180, empty }: { data: Bar[]; title: string; format?: 'money' | 'count'; height?: number; empty: string }) {
  const id = useId()
  const [on, setOn] = useState<number | null>(null)
  const fmt = (n: number) => format === 'money' ? n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n % 1 ? 2 : 0 }) : n.toLocaleString('en-US')
  const max = Math.max(...data.map((d) => d.value))
  if (!(max > 0)) return <p className="grid place-items-center rounded-md bg-sunken px-4 text-center text-sm text-muted" style={{ height }}>{empty}</p>
  const step = nice(max / 3), top = Math.ceil(max / step) * step
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  const every = Math.ceil(data.length / 12)
  return (
    <figure aria-labelledby={id}>
      <figcaption id={id} className="sr-only">{title}</figcaption>
      <div className="flex gap-2">
        <div aria-hidden="true" className="relative w-12 shrink-0 text-right text-xs text-muted tabular-nums" style={{ height }}>
          {ticks.map((t) => <span key={t} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(t / top) * 100}%` }}>{fmt(t)}</span>)}
        </div>
        <div className="relative min-w-0 flex-1" style={{ height }} onPointerLeave={() => setOn(null)}>
          {ticks.map((t) => <span key={t} aria-hidden="true" className={`absolute inset-x-0 border-t ${t ? 'border-rule' : 'border-edge'}`} style={{ bottom: `${(t / top) * 100}%` }} />)}
          <ul className="absolute inset-0 flex">
            {data.map((d, i) => (
              <li key={d.full} className="relative flex h-full flex-1 items-end justify-center">
                <button type="button" tabIndex={d.value ? 0 : -1} aria-label={`${d.full}: ${fmt(d.value)}`} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} className="group flex h-full w-full cursor-default items-end justify-center px-px">
                  <span className={`block w-full max-w-6 rounded-t bg-chart transition-opacity ${on !== null && on !== i ? 'opacity-45' : ''}`} style={{ height: `${(d.value / top) * 100}%` }} />
                </button>
                {on === i && <span className={`pointer-events-none absolute z-10 rounded-md bg-ink px-2 py-1 text-xs whitespace-nowrap text-paper ${i > data.length / 2 ? 'right-1/2' : 'left-1/2'}`} style={{ bottom: `min(calc(${(d.value / top) * 100}% + 6px), calc(100% - 1.75rem))` }}><strong>{fmt(d.value)}</strong> {d.full}</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div aria-hidden="true" className="mt-1.5 flex pl-14 text-xs text-muted">{data.map((d, i) => <span key={d.full} className="flex-1 overflow-visible text-center whitespace-nowrap">{(data.length - 1 - i) % every === 0 ? d.label : ''}</span>)}</div>
      <details className="mt-3 text-sm"><summary className="text-muted">View as table</summary>
        <table className="table mt-2"><thead><tr><th>Period</th><th className="num">{title}</th></tr></thead><tbody>{data.map((d) => <tr key={d.full}><td>{d.full}</td><td className="num">{fmt(d.value)}</td></tr>)}</tbody></table></details>
    </figure>
  )
}
function nice(n: number) {
  const p = 10 ** Math.floor(Math.log10(n)), f = n / p
  return Math.max(1, (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p)
}
