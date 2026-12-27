import { NextResponse, type NextRequest } from 'next/server'
import { must } from '@/lib/data'
import { toCsv } from '@/lib/csv'
import { today } from '@/lib/format'
import { allRows } from '@/supabase/functions/_shared/pages.ts'
import { getViewer, supabaseServer } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const viewer = await getViewer()
  if (!viewer) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const db = await supabaseServer()
  const [tracked, requirements, entries, saved, filters, preferences, notifications, submissions, reports] = await Promise.all([
    allRows((a, b) => db.from('tracked_offers').select('*').order('id').range(a, b)), allRows((a, b) => db.from('tracked_requirements').select('*').order('id').range(a, b)), allRows((a, b) => db.from('tracked_entries').select('*').order('occurred_on').order('id').range(a, b)),
    db.from('saved_offers').select('*').then(must), db.from('saved_filters').select('*').then(must), db.from('notification_preferences').select('*').eq('user_id', viewer.id).then(must),
    allRows((a, b) => db.from('notifications').select('*').order('id').range(a, b)), db.from('submissions').select('*').eq('user_id', viewer.id).then(must), db.from('offer_reports').select('*').eq('user_id', viewer.id).then(must),
  ])
  const headers = { 'Cache-Control': 'private, no-store' }
  if (request.nextUrl.searchParams.get('format') === 'csv') {
    const names = new Map(tracked.map((t) => [t.id, t]))
    const csv = toCsv([['Date', 'Institution', 'Account', 'Type', 'Amount', 'Note'],
      ...entries.map((e) => [e.occurred_on, names.get(e.tracked_id)?.institution_name ?? '', names.get(e.tracked_id)?.title ?? '', e.kind, e.amount, e.note])])
    return new NextResponse(csv, { headers: { ...headers, 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="churnledger-${today()}.csv"` } })
  }
  return new NextResponse(JSON.stringify({ exported_at: new Date().toISOString(), account: viewer, tracked, requirements, entries, saved, filters, preferences, notifications, submissions, reports }, null, 2),
    { headers: { ...headers, 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="churnledger-${today()}.json"` } })
}
