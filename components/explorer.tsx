'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { BellPlus, LayoutGrid, Rows3, Search, SlidersHorizontal, X } from 'lucide-react'
import type { Category } from '@/lib/data'
import type { ListOffer as Offer } from '@/lib/shape'
import { hasSession, track } from '@/lib/client'
import { STATES } from '@/supabase/functions/_shared/extract.ts'
import {
  categoriesOf, matchOffer, REWARDS,
  applyFilters, countActive, EMPTY_FILTERS, parseFilters, serializeFilters, SORTS, type OfferFilters, type SortKey,
} from '@/supabase/functions/_shared/offers.ts'
import { CompactOffers, SavedProvider } from './offer-card'
import { Empty } from './ui'

const PAGE = 24
const FLAGS = [
  ['noDirectDeposit', 'No direct deposit'], ['noBalance', 'No minimum balance'], ['noFee', 'No monthly fee'],
  ['noHardPull', 'No hard credit inquiry'], ['online', 'Opens online'], ['nationwide', 'Nationwide'], ['openToAll', 'No invitation needed'],
] as const

function Panel({ quick = false, f, set, categories, counts }: { quick?: boolean; f: OfferFilters; set: (p: Partial<OfferFilters>) => void; categories: Category[]; counts: Map<string, number> }) {
  const group = useId()
  const number = (key: 'minBonus' | 'maxDeposit' | 'maxDays', label: string, options: [number, string][]) => (
    <label className="block"><span className="label">{label}</span>
      <select className="field" value={f[key] ?? ''} onChange={(e) => set({ [key]: e.target.value ? Number(e.target.value) : null })}>
        <option value="">Any</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        {f[key] !== null && !options.some(([v]) => v === f[key]) && <option value={f[key]!}>{f[key]!.toLocaleString('en-US')}</option>}
      </select>
    </label>
  )
  const state = (
      <label className="block"><span className="label">Your state</span>
        <select className="field" value={f.state} onChange={(e) => set({ state: e.target.value })}>
          <option value="">Any state</option>
          {Object.entries(STATES).map(([c, n]) => <option key={c} value={c}>{n}</option>)}
        </select>
      </label>
  )
  const budget = number('maxDeposit', 'Money available', [[0, '$0'], [100, '$100'], [1000, '$1,000'], [5000, '$5,000'], [15000, '$15,000'], [50000, '$50,000']])
  if (quick) return (
    <div className="mb-4 hidden grid-cols-3 gap-4 lg:grid">
      {state}
      <label><span className="label">Account type</span>
        <select className="field" value={f.categories.length > 1 ? 'multiple' : f.categories[0] ?? ''}
          onChange={e => set({ categories: e.target.value ? [e.target.value] : [] })}>
          <option value="">All accounts</option>
          {f.categories.length > 1 && <option value="multiple" disabled>Multiple types</option>}
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      {budget}
    </div>
  )
  return (
    <div className="space-y-6">
      {state}
      {budget}
      <fieldset><legend className="label">Must have</legend>
        {FLAGS.map(([key, label]) => (
          <label key={key} className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" className="size-4.5 accent-(--brand)" checked={f[key]} onChange={(e) => set({ [key]: e.target.checked })} />{label}
          </label>
        ))}
      </fieldset>
      <fieldset><legend className="label">Customer type</legend>
        <div className="grid grid-cols-3 rounded-md border border-edge p-0.5 text-sm">
          {([['', 'All'], ['personal', 'Personal'], ['business', 'Business']] as const).map(([v, l]) => (
            <label key={l} className="cursor-pointer rounded py-2 text-center font-semibold text-muted has-checked:bg-brand has-checked:text-on-brand has-focus-visible:outline-2 has-focus-visible:outline-brand">
              <input type="radio" name={group} className="sr-only" checked={f.audience === v} onChange={() => set({ audience: v })} />{l}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset><legend className="label">Account type</legend>
        {categories.map((c) => (
          <label key={c.id} className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" className="size-4.5 accent-(--brand)" checked={f.categories.includes(c.id)}
              onChange={(e) => set({ categories: e.target.checked ? [...f.categories, c.id] : f.categories.filter((x) => x !== c.id) })} />
            <span className="flex-1">{c.short_name}</span><span className="text-muted tabular-nums">{counts.get(c.id) ?? 0}</span>
          </label>
        ))}
      </fieldset>
      <fieldset><legend className="label">Reward</legend>
        {Object.entries(REWARDS).map(([k, r]) => (
          <label key={k} className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" className="size-4.5 accent-(--brand)" checked={f.rewards.includes(k)}
              onChange={(e) => set({ rewards: e.target.checked ? [...f.rewards, k] : f.rewards.filter((x) => x !== k) })} />{r.label}
          </label>
        ))}
      </fieldset>
      {number('minBonus', 'Bonus of at least', [[100, '$100'], [200, '$200'], [300, '$300'], [500, '$500'], [1000, '$1,000']])}
      {number('maxDays', 'Qualify within', [[30, '30 days'], [60, '60 days'], [90, '90 days'], [120, '120 days'], [180, '180 days']])}
    </div>
  )
}

function SaveSearch({ f }: { f: OfferFilters }) {
  const [state, setState] = useState<'idle' | 'busy' | 'saved' | 'error'>('idle')
  const query = serializeFilters(f)
  const router = useRouter()
  const save = async () => {
    if (!hasSession()) { router.push(`/login?next=${encodeURIComponent(`/offers?${query}`)}`); return }
    setState('busy')
    const { supabaseBrowser } = await import('@/lib/supabase/browser')
    const bits = [f.q && `"${f.q}"`, f.state && STATES[f.state], ...FLAGS.filter(([k]) => f[k]).map(([, l]) => l), ...f.rewards.map((r) => REWARDS[r].label), f.audience,
      ...f.categories.map((c) => c.replace(/-/g, ' '))].filter(Boolean)
    const { error } = await supabaseBrowser().from('saved_filters').insert({ name: (bits.join(', ') || 'All offers').slice(0, 80), query })
    setState(error ? 'error' : 'saved')
  }
  return (
    <button type="button" className="btn btn-sm" onClick={save} disabled={state === 'busy' || state === 'saved'}>
      <BellPlus size={16} />{{ idle: 'Alert me', busy: 'Saving', saved: 'Alert saved', error: 'Try again' }[state]}
    </button>
  )
}

export function Explorer({ offers, categories, initial }: { offers: Offer[]; categories: Category[]; initial: string }) {
  const [f, setF] = useState(() => parseFilters(new URLSearchParams(initial)))
  const [view, setView] = useState<'grid' | 'list'>(() => new URLSearchParams(initial).get('view') === 'grid' ? 'grid' : 'list')
  const [shown, setShown] = useState(PAGE)
  const sheet = useRef<HTMLDialogElement>(null)
  const { matches, unconfirmed } = useMemo(() => applyFilters(offers, f), [offers, f])
  const [shownMore, setShownMore] = useState(PAGE)
  const total = matches.length + unconfirmed.length
  // Most banks never say which states they cover, so explain that case by name.
  const onlyState = !!f.state && unconfirmed.every((o) => matchOffer(o, { ...f, state: '' }) === 'yes')
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    const all = applyFilters(offers, { ...f, categories: [] })
    for (const o of [...all.matches, ...all.unconfirmed]) for (const c of categoriesOf(o)) m.set(c, (m.get(c) ?? 0) + 1)
    return m
  }, [offers, f])
  const set = (p: Partial<OfferFilters>) => { setF((x) => ({ ...x, ...p })); setShown(PAGE); setShownMore(PAGE) }
  const active = countActive(f)

  useEffect(() => {
    const qs = new URLSearchParams(serializeFilters(f))
    if (view === 'grid') qs.set('view', 'grid')
    const url = qs.size ? `${location.pathname}?${qs}` : location.pathname
    if (url !== location.pathname + location.search) history.replaceState(history.state, '', url)
  }, [f, view])
  useEffect(() => {
    if (f.q.trim().length < 2) return
    const t = setTimeout(() => track('search', { p_query: f.q, p_results: matches.length }), 1500)
    return () => clearTimeout(t)
  }, [f.q, matches.length])

  const sponsored = offers.filter((o) => o.sponsored)
  const list = matches.slice(0, shown)
  const chips: [string, Partial<OfferFilters>][] = [
    ...(f.state ? [[STATES[f.state], { state: '' }] as [string, Partial<OfferFilters>]] : []),
    ...(f.audience ? [[f.audience === 'business' ? 'Business' : 'Personal', { audience: '' }] as [string, Partial<OfferFilters>]] : []),
    ...FLAGS.filter(([k]) => f[k]).map(([k, l]) => [l, { [k]: false }] as [string, Partial<OfferFilters>]),
    ...f.categories.map((c) => [categories.find((x) => x.id === c)?.short_name ?? c, { categories: f.categories.filter((x) => x !== c) }] as [string, Partial<OfferFilters>]),
    ...f.rewards.map((r) => [REWARDS[r].label, { rewards: f.rewards.filter((x) => x !== r) }] as [string, Partial<OfferFilters>]),
    ...(f.minBonus !== null ? [[`$${f.minBonus}+ bonus`, { minBonus: null }] as [string, Partial<OfferFilters>]] : []),
    ...(f.maxDeposit !== null ? [[`Up to $${f.maxDeposit.toLocaleString('en-US')} needed`, { maxDeposit: null }] as [string, Partial<OfferFilters>]] : []),
    ...(f.maxDays !== null ? [[`Within ${f.maxDays} days`, { maxDays: null }] as [string, Partial<OfferFilters>]] : []),
  ]
  const clear = () => set({ ...EMPTY_FILTERS, sort: f.sort })
  const render = (items: Offer[]) => <CompactOffers offers={items} grid={view === 'grid'} />

  return (
    <SavedProvider>
      <div>
        <section aria-label="Results" className="min-w-0">
          <div className="card p-3 sm:p-5">
            <Panel quick f={f} set={set} categories={categories} counts={counts} />
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-0 flex-1 basis-full sm:basis-64">
                <span className="sr-only">Search by bank or offer</span>
                <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
                <input type="search" className="field pl-10" placeholder="Search by bank or offer" value={f.q} onChange={(e) => set({ q: e.target.value })} />
              </label>
              <button type="button" className="btn shrink-0 max-sm:px-3" onClick={() => sheet.current?.showModal()}><SlidersHorizontal size={17} /><span className="hidden lg:inline">More filters</span><span className="lg:hidden">Filters</span>{active > 0 && ` (${active})`}</button>
              <label className="min-w-0 flex-1 sm:flex-none"><span className="sr-only">Sort by</span>
                <select className="field font-semibold max-sm:px-1 max-sm:text-sm" value={f.sort} onChange={(e) => set({ sort: e.target.value as SortKey })}>
                  {Object.entries(SORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </label>
              <div className="hidden rounded-md border border-edge sm:flex" role="group" aria-label="Layout">
                {([['grid', LayoutGrid, 'Grid view'], ['list', Rows3, 'List view']] as const).map(([v, Icon, l]) => (
                  <button key={v} type="button" aria-label={l} aria-pressed={view === v} onClick={() => setView(v)} className="grid size-10.5 place-items-center text-muted aria-pressed:bg-sunken aria-pressed:text-ink"><Icon size={18} /></button>
                ))}
              </div>
            </div>
          </div>
          <div className="my-4 flex flex-wrap items-center gap-2">
            <p role="status" className="mr-auto text-sm font-semibold">{matches.length} {matches.length === 1 ? 'offer' : 'offers'}{unconfirmed.length > 0 && `, ${unconfirmed.length} to check`}</p>
            {(active > 0 || f.q) && <SaveSearch key={serializeFilters(f)} f={f} />}
            {(active > 0 || f.q) && <button type="button" className="btn btn-quiet btn-sm" onClick={clear}>Clear all</button>}
          </div>
          {chips.length > 0 && (
            <ul className="mb-4 flex flex-wrap gap-2" aria-label="Active filters">
              {chips.map(([label, patch]) => (
                <li key={label}><button type="button" onClick={() => set(patch)} aria-label={`Remove filter: ${label}`} className="flex min-h-9 items-center gap-1.5 rounded-full bg-brand-soft pr-2.5 pl-3.5 text-sm font-semibold text-brand hover:brightness-95">{label}<X size={14} /></button></li>
              ))}
            </ul>
          )}
          {sponsored.length > 0 && !f.q && active === 0 && (
            <div className="mb-6 rounded-lg bg-warn-soft p-4">
              <h2 className="text-sm font-bold sm:text-sm">Sponsored</h2>
              <p className="mb-3 text-[0.8125rem] text-muted">Paid placements. They do not affect the ranking below. <Link className="link" href="/disclosures">Learn more</Link></p>
              {render(sponsored.slice(0, 3))}
            </div>
          )}
          <h2 className="sr-only">Results</h2>
          {list.length ? render(list) : !total && (
            <Empty title="No matches">
              <p>Remove a filter, or raise the amount of money or time you can commit.</p>
              <button type="button" className="btn mt-4" onClick={clear}>Clear all filters</button>
            </Empty>
          )}
          {matches.length > shown && <button type="button" className="btn mx-auto mt-6 flex" onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, matches.length - shown)} more</button>}
          {unconfirmed.length > 0 && (
            <div className={list.length ? 'mt-8 border-t border-rule pt-6' : ''}>
              <h2 className="text-lg sm:text-lg">{onlyState ? `Might be open in ${STATES[f.state]}` : 'Might fit'}</h2>
              <p className="mt-1 mb-4 max-w-prose text-sm text-muted">{onlyState
                ? 'These banks do not say which states the offer covers. Check with the bank before you apply.'
                : 'Something you filtered on is not confirmed for these. Check with the bank before you apply.'}</p>
              {render(unconfirmed.slice(0, shownMore))}
              {unconfirmed.length > shownMore && <button type="button" className="btn mx-auto mt-6 flex" onClick={() => setShownMore((n) => n + PAGE)}>Show {Math.min(PAGE, unconfirmed.length - shownMore)} more</button>}
            </div>
          )}
        </section>
      </div>
      <dialog ref={sheet} aria-label="Filters" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}
        className="m-0 mt-auto max-h-[88dvh] w-full max-w-none rounded-t-2xl bg-card text-ink backdrop:bg-black/50 sm:ml-auto sm:h-dvh sm:max-h-none sm:w-96 sm:rounded-none">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-rule bg-card px-4 py-2">
          <h2 className="text-lg sm:text-lg">Filters</h2><button type="button" className="icon-btn" aria-label="Close filters" onClick={() => sheet.current?.close()}><X size={20} /></button>
        </div>
        <div className="p-4"><Panel f={f} set={set} categories={categories} counts={counts} /></div>
        <div className="sticky bottom-0 flex gap-2 border-t border-rule bg-card p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button type="button" className="btn" onClick={clear}>Clear</button>
          <button type="button" className="btn btn-primary flex-1" onClick={() => sheet.current?.close()}>Show {total} {total === 1 ? 'offer' : 'offers'}</button>
        </div>
      </dialog>
    </SavedProvider>
  )
}
