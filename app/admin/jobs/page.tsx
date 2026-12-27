import { addSource, resolveError, runJob, toggleSource } from '../actions'
import { Select, StatusTag, Table, Text, Title } from '@/components/admin-fields'
import { ActionButton } from '@/components/confirm-button'
import { ActionForm, Submit } from '@/components/forms'
import { options, when } from '@/lib/admin'
import { must } from '@/lib/data'
import { supabaseServer } from '@/lib/supabase/server'

const JOBS: [string, string][] = [['verify', 'Compare published offers with their official pages'], ['discover', 'Look for new promotions on watched pages'], ['notify', 'Create member alerts'], ['email', 'Send waiting alert emails'], ['maintenance', 'Expire ended offers and clear old records']]
export default async function Page() {
  const db = await supabaseServer()
  const [{ institutions }, runs, errors, sources] = await Promise.all([options(),
    db.from('job_runs').select('*').order('started_at', { ascending: false }).limit(40).then(must),
    db.from('system_errors').select('*').eq('resolved', false).order('created_at', { ascending: false }).limit(50).then(must),
    db.from('offer_sources').select('*,institutions(name)').in('kind', ['discovery', 'feed']).order('created_at').limit(200).then(must)])
  return (
    <>
      <Title>Jobs and errors</Title>
      <ul className="card divide-y divide-rule">{JOBS.map(([j, d]) => { const last = runs.find((r) => r.job === j); return <li key={j} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm"><span className="min-w-0 flex-1"><strong className="block capitalize">{j}</strong><span className="text-muted">{d}</span></span><span className="text-muted">{last ? when(last.started_at) : 'Never run'}</span>{last && <StatusTag s={last.status} />}<ActionButton run={runJob.bind(null, j)}>Run now</ActionButton></li> })}</ul>
      <h2 className="mt-10 mb-3 text-xl">Open errors</h2>
      {errors.length ? <Table head={['When', 'Source', 'Message', 'Action']}>{errors.map((e) => <tr key={e.id}><td className="whitespace-nowrap">{when(e.created_at)}</td><td>{e.source}</td><td className="max-w-lg break-words">{e.message}<details><summary className="text-muted">Details</summary><pre className="text-xs whitespace-pre-wrap">{JSON.stringify(e.context, null, 1)}</pre></details></td><td><ActionButton run={resolveError.bind(null, e.id)}>Resolve</ActionButton></td></tr>)}</Table> : <p className="text-sm text-muted">None.</p>}
      <h2 className="mt-10 mb-3 text-xl">Pages watched for new promotions</h2>
      <ActionForm action={addSource} reset className="card mb-4 grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4"><Text name="url" label="Official page" type="url" required hint="On the institution's own site" /><Select name="institution_id" label="Institution" options={institutions.map((i) => [i.id, i.name])} /><Text name="label" label="Label" /><Text name="interval_hours" label="Check every (hours)" type="number" step="1" value={24} /><div><Submit>Watch page</Submit></div></ActionForm>
      {sources.length ? <Table head={['Page', 'Result', 'Checked', 'State']}>{sources.map((s) => <tr key={s.id}><td className="max-w-md"><strong>{s.institutions?.name ?? s.label}</strong><span className="block break-all text-muted">{s.url}</span></td><td><StatusTag s={s.last_outcome ?? 'not checked'} /></td><td>{when(s.last_checked_at)}</td><td><ActionButton run={toggleSource.bind(null, s.id, !s.active)}>{s.active ? 'Turn off' : 'Turn on'}</ActionButton></td></tr>)}</Table> : <p className="text-sm text-muted">None yet.</p>}
      <h2 className="mt-10 mb-3 text-xl">Recent runs</h2>
      {runs.length ? <Table head={['Started', 'Job', 'Result', ['Seconds', 'num'], 'Counts']}>{runs.map((r) => <tr key={r.id}><td className="whitespace-nowrap">{when(r.started_at)}</td><td>{r.job}{r.trigger === 'manual' && <span className="text-muted"> (by hand)</span>}</td><td><StatusTag s={r.status} /></td><td className="num">{r.finished_at ? ((Date.parse(r.finished_at) - Date.parse(r.started_at)) / 1000).toFixed(1) : ''}</td><td className="max-w-md">{r.error && <span className="block text-bad">{r.error}</span>}{Object.entries(r.stats as Record<string, number>).map(([k, v]) => `${k} ${v}`).join(', ')}</td></tr>)}</Table> : <p className="text-sm text-muted">No job has run yet.</p>}
    </>
  )
}
