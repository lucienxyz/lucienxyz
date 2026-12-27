import { addAffiliate, addSponsor, deactivate } from '../actions'
import { Select, Table, Text, Title } from '@/components/admin-fields'
import { ActionButton } from '@/components/confirm-button'
import { ActionForm, Submit } from '@/components/forms'
import { must } from '@/lib/data'
import { shortDate, today } from '@/lib/format'
import { supabaseServer } from '@/lib/supabase/server'

export default async function Page() {
  const db = await supabaseServer()
  const [offers, links, sponsors] = await Promise.all([
    db.from('offers').select('id,name').in('status', ['active', 'draft']).order('name').then(must),
    db.from('affiliate_links').select('*,offers(name)').order('created_at', { ascending: false }).limit(200).then(must),
    db.from('sponsored_placements').select('*,offers(name)').order('starts_on', { ascending: false }).limit(200).then(must)])
  const pick: [string, string][] = offers.map((o) => [o.id, o.name])
  return (
    <>
      <Title>Links and sponsors</Title>
      <p className="mb-6 max-w-prose text-sm text-muted">A paid link shows a disclosure beside the button. A sponsored offer is labeled wherever it appears. Neither one changes how offers are sorted.</p>
      <section><h2 className="mb-3 text-xl">Affiliate and referral links</h2>
        <ActionForm action={addAffiliate} reset className="card mb-4 grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4"><Select name="offer_id" label="Offer" options={pick} /><Text name="url" label="Link" type="url" required /><Select name="kind" label="Type" options={['affiliate', 'referral']} /><Text name="network" label="Network" /><div><Submit>Add link</Submit></div></ActionForm>
        {links.length ? <Table head={['Offer', 'Link', 'Type', 'State']}>{links.map((l) => <tr key={l.id}><td>{l.offers?.name}</td><td className="max-w-sm break-all">{l.url}</td><td>{l.kind}{l.network && `, ${l.network}`}</td><td>{l.active ? <ActionButton run={deactivate.bind(null, 'affiliate_links', l.id)}>Turn off</ActionButton> : 'Off'}</td></tr>)}</Table> : <p className="text-sm text-muted">None. Buttons go to the official page.</p>}
      </section>
      <section className="mt-10"><h2 className="mb-3 text-xl">Sponsored placements</h2>
        <ActionForm action={addSponsor} reset className="card mb-4 grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4"><Select name="offer_id" label="Offer" options={pick} /><Text name="sponsor" label="Sponsor" required /><Text name="starts_on" label="Starts" type="date" value={today()} required /><Text name="ends_on" label="Ends" type="date" required /><div><Submit>Add placement</Submit></div></ActionForm>
        {sponsors.length ? <Table head={['Offer', 'Sponsor', 'Dates', 'State']}>{sponsors.map((s) => <tr key={s.id}><td>{s.offers?.name}</td><td>{s.sponsor}</td><td>{shortDate(s.starts_on)} to {shortDate(s.ends_on)}</td><td>{s.active ? <ActionButton run={deactivate.bind(null, 'sponsored_placements', s.id)}>Turn off</ActionButton> : 'Off'}</td></tr>)}</Table> : <p className="text-sm text-muted">None.</p>}
      </section>
    </>
  )
}
