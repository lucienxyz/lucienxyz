'use client'
import { useSyncExternalStore } from 'react'
import { SUPABASE_KEY, SUPABASE_URL } from '@/lib/env'

/** Calls a public RPC without loading the full client library. */
export async function rpc<T = unknown>(name: string, body: Record<string, unknown>, keepalive = false): Promise<T> {
  const headers: Record<string, string> = { 'content-type': 'application/json', apikey: SUPABASE_KEY }
  if (!keepalive && hasSession()) {
    const { supabaseBrowser } = await import('@/lib/supabase/browser')
    const { data } = await supabaseBrowser().auth.getSession()
    if (data.session) headers.authorization = `Bearer ${data.session.access_token}`
  }
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, { method: 'POST', headers, body: JSON.stringify(body), keepalive })
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.message ?? 'request_failed')
  return (res.status === 204 ? null : await res.json()) as T
}
/** Cheap hint used only to decide whether to load account state. Never used for authorization. */
export const hasSession = () => typeof document !== 'undefined' && /(?:^|; )sb-[^=]*auth-token/.test(document.cookie)

const optedOut = () => navigator.doNotTrack === '1' || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true
const device = () => innerWidth < 640 ? 'mobile' : innerWidth < 1024 ? 'tablet' : 'desktop'
export function track(kind: 'view' | 'click' | 'search', extra: Record<string, unknown> = {}) {
  if (optedOut()) return
  rpc('track_event', { p_kind: kind, p_path: location.pathname, p_device: device(), ...extra }, true).catch(() => {})
}

/** Small persisted set of ids shared across components and tabs. */
function createIdStore(key: string, max: number) {
  let cache: { raw: string | null; ids: string[] } = { raw: null, ids: [] }
  const EMPTY: string[] = []
  const listeners = new Set<() => void>()
  const read = () => {
    let raw: string | null = null
    try { raw = localStorage.getItem(key) } catch { return cache.ids }
    if (raw !== cache.raw) {
      let ids: string[] = []
      try { ids = (JSON.parse(raw ?? '[]') as unknown[]).filter((x): x is string => typeof x === 'string').slice(0, max) } catch {}
      cache = { raw, ids }
    }
    return cache.ids
  }
  const write = (ids: string[]) => {
    try { localStorage.setItem(key, JSON.stringify(ids)) } catch {}
    listeners.forEach((l) => l())
  }
  const subscribe = (l: () => void) => {
    listeners.add(l); addEventListener('storage', l)
    return () => { listeners.delete(l); removeEventListener('storage', l) }
  }
  return {
    max,
    use: () => useSyncExternalStore(subscribe, read, () => EMPTY),
    toggle(id: string): boolean {
      const ids = read()
      if (ids.includes(id)) { write(ids.filter((x) => x !== id)); return true }
      if (ids.length >= max) return false
      write([...ids, id]); return true
    },
    clear: () => write([]),
  }
}
export const compareStore = createIdStore('cl-compare', 4)
