import 'server-only'
import { must } from '@/lib/data'
import { supabaseServer } from '@/lib/supabase/server'

export async function options() {
  const db = await supabaseServer()
  const [institutions, categories] = await Promise.all([
    db.from('institutions').select('id,name').order('name').then(must), db.from('categories').select('id,name').order('sort').then(must),
  ])
  return { institutions, categories }
}
export const when = (d: string | null) => d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) + ' ET' : 'Never'
export const PAGE = 50
export const pageOf = (v: string | string[] | undefined) => Math.max(1, Math.floor(Number(v)) || 1)
