import { saveOffer } from '@/app/admin/actions'
import type { Tables } from '@/lib/database.types'
import { ActionForm, Submit } from './forms'
import { Area, Check, Group, Select, Text, Tri } from './admin-fields'

type Offer = Tables<'offers'>
export function OfferForm({ offer: o, institutions, categories, queueId, submissionId }: { offer: Partial<Offer>; institutions: { id: string; name: string }[]; categories: { id: string; name: string }[]; queueId?: string; submissionId?: string }) {
  const fs = (o.field_status ?? {}) as Record<string, string>
  const listed = (s: string) => Object.entries(fs).filter(([, v]) => v === s).map(([k]) => k).join(', ')
  const tiers = (o.tiers ?? []) as { amount: number; requirement: string }[]
  const wide = 'sm:col-span-2'
  return (
    <ActionForm action={saveOffer.bind(null, o.id ?? null)} className="grid gap-5">
      {queueId && <input type="hidden" name="queue_id" value={queueId} />}{submissionId && <input type="hidden" name="submission_id" value={submissionId} />}
      <p className="text-sm text-muted">Leave a field blank or Unknown when you cannot confirm it. Zero means none. Blank never means zero.</p>
      <Group title="Offer">
        <Text name="name" label="Name" value={o.name} required span={wide} /><Select name="institution_id" label="Institution" value={o.institution_id} options={institutions.map((i) => [i.id, i.name])} /><Select name="category_id" label="Category" value={o.category_id ?? 'personal-checking'} options={categories.map((c) => [c.id, c.name])} />
        <fieldset className="col-span-full"><legend className="label">Also listed under</legend><div className="flex flex-wrap gap-x-5">{categories.map((c) => <label key={c.id} className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" name="extra_categories" value={c.id} defaultChecked={o.extra_categories?.includes(c.id)} className="size-4.5 accent-(--brand)" />{c.name}</label>)}</div></fieldset>
        <Area name="summary" label="Summary" value={o.summary} span={wide} /><Text name="slug" label="Page address" value={o.slug} hint="Lowercase words with hyphens. Filled in if blank." span={wide} />
      </Group>
      <Group title="Reward">
        <Text name="bonus_amount" label="Bonus amount" type="number" value={o.bonus_amount} /><Select name="bonus_type" label="Paid in" value={o.bonus_type ?? 'cash'} options={['cash', 'points', 'miles', 'stock', 'crypto', 'match', 'statement_credit', ['apy', 'promotional rate']]} /><Text name="bonus_cash_value" label="Value in dollars" type="number" value={o.bonus_cash_value} hint="Only for points and miles" /><Text name="bonus_min" label="Smallest bonus" type="number" value={o.bonus_min} hint="What every qualifier gets" /><Text name="promo_apy" label="Promotional APY" type="number" value={o.promo_apy} /><Text name="standard_apy" label="APY afterwards" type="number" value={o.standard_apy} /><Text name="apy_note" label="Rate note" value={o.apy_note} /><Check name="bonus_is_up_to" label="This is an up-to amount" on={o.bonus_is_up_to} />
        <Area name="tiers" label="Tiers" rows={4} value={tiers.map((t) => `${t.amount} | ${t.requirement}`).join('\n')} hint="One per line: 300 | Deposit $5,000" span="col-span-full" />
      </Group>
      <Group title="Requirements">
        <Tri name="direct_deposit_required" label="Direct deposit required" value={o.direct_deposit_required} /><Text name="direct_deposit_amount" label="Direct deposit total" type="number" value={o.direct_deposit_amount} /><Text name="direct_deposit_note" label="Direct deposit note" value={o.direct_deposit_note} span={wide} />
        <Text name="min_opening_deposit" label="Opening deposit" type="number" value={o.min_opening_deposit} /><Text name="required_balance" label="Balance to hold" type="number" value={o.required_balance} /><Text name="balance_hold_days" label="Days to hold it" type="number" step="1" value={o.balance_hold_days} /><Text name="spend_amount" label="Spending" type="number" value={o.spend_amount} />
        <Text name="required_transactions" label="Transactions" type="number" step="1" value={o.required_transactions} /><Text name="transactions_note" label="Transactions note" value={o.transactions_note} span={wide} /><Text name="qualification_days" label="Days to qualify" type="number" step="1" value={o.qualification_days} />
        <Text name="payout_days" label="Days to payout" type="number" step="1" value={o.payout_days} /><Text name="payout_note" label="Payout note" value={o.payout_note} span={wide} /><Text name="keep_open_days" label="Keep open (days)" type="number" step="1" value={o.keep_open_days} />
      </Group>
      <Group title="Fees">
        <Text name="monthly_fee" label="Monthly fee" type="number" value={o.monthly_fee} /><Text name="annual_fee" label="Annual fee" type="number" value={o.annual_fee} /><Text name="early_closure_fee" label="Early closure fee" type="number" value={o.early_closure_fee} /><Text name="early_closure_note" label="Early closure note" value={o.early_closure_note} /><Area name="fee_waiver" label="How to avoid the monthly fee" value={o.fee_waiver} span="col-span-full" />
      </Group>
      <Group title="Eligibility">
        <Select name="access" label="Who can use it" value={o.access ?? 'public'} options={[['public', 'Anyone who qualifies'], ['targeted', 'Selected customers'], ['referral', 'Needs a referral']]} /><Text name="membership_note" label="Membership note" value={o.membership_note} /><Text name="household_note" label="Household limit" value={o.household_note} span={wide} /><Tri name="nationwide" label="Nationwide" value={o.nationwide} /><Text name="states" label="States" value={o.states?.join(', ')} hint="Codes, for example TX, CA" /><Text name="geo_note" label="Location note" value={o.geo_note} span={wide} />
        <Tri name="new_customer_only" label="New customers only" value={o.new_customer_only} /><Text name="eligibility_note" label="Eligibility note" value={o.eligibility_note} span={wide} /><Tri name="online_opening" label="Opens online" value={o.online_opening} />
        <Text name="previous_bonus_note" label="Previous bonus rule" value={o.previous_bonus_note} span={wide} /><Text name="repeat_months" label="Eligible again after (months)" type="number" step="1" value={o.repeat_months} /><Select name="inquiry" label="Credit check" value={o.inquiry ?? 'unknown'} options={['unknown', 'none', 'soft', 'hard']} />
        <Select name="chexsystems" label="ChexSystems" value={o.chexsystems ?? 'unknown'} options={['unknown', 'yes', 'no']} /><Text name="chex_note" label="ChexSystems note" value={o.chex_note} span={wide} /><Text name="promo_code" label="Promo code" value={o.promo_code} />
      </Group>
      <Group title="Dates and sources">
        <Text name="starts_on" label="Starts" type="date" value={o.starts_on} /><Text name="expires_on" label="Ends" type="date" value={o.expires_on} /><Text name="official_url" label="Official page" type="url" value={o.official_url} required span={wide} /><Text name="discovery_url" label="First seen at" type="url" value={o.discovery_url} span={wide} /><Text name="terms_url" label="Official terms" type="url" value={o.terms_url} span={wide} />
        <Text name="confirmed_fields" label="Fields confirmed officially" value={listed('confirmed')} hint="Database names, for example monthly_fee" /><Text name="reported_fields" label="Fields only reported" value={listed('reported')} hint="Overrides the level below" />
        <Select name="verification" label="Verification" value={o.verification ?? 'unverified'} options={[['unverified', 'Not verified'], ['partial', 'Partly verified'], ['verified', 'Verified on official page']]} /><Text name="verification_note" label="Verification note" value={o.verification_note} span={wide} /><Check name="verified_now" label="I checked it today" />
      </Group>
      <div className="card sticky bottom-16 z-10 flex flex-wrap items-end gap-3 p-4 shadow-lift md:bottom-4"><div className="w-40"><Select name="status" label="Status" value={o.status ?? 'draft'} options={['draft', 'active', 'expired', 'archived']} /></div><Submit>Save offer</Submit></div>
    </ActionForm>
  )
}
