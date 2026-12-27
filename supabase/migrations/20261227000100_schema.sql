-- ChurnLedger core schema
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.user_role as enum ('user', 'moderator', 'admin');
create type public.offer_status as enum ('draft', 'active', 'expired', 'archived');
create type public.verification_level as enum ('verified', 'partial', 'unverified');
create type public.bonus_type as enum ('cash', 'points', 'miles', 'stock', 'crypto', 'match', 'statement_credit');
create type public.tri_inquiry as enum ('none', 'soft', 'hard', 'unknown');
create type public.tracker_status as enum
  ('interested', 'opened', 'in_progress', 'completed', 'awaiting_bonus', 'bonus_received', 'closed');
create type public.entry_kind as enum ('direct_deposit', 'transaction', 'balance', 'fee', 'bonus', 'note');
create type public.moderation_status as enum ('pending', 'approved', 'rejected');
create type public.queue_kind as enum ('new_offer', 'changed', 'expired', 'broken_link', 'blocked');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 60),
  role public.user_role not null default 'user',
  state char(2),
  plan text not null default 'free' check (plan in ('free', 'premium')),
  suspended boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 120),
  kind text not null default 'bank'
    check (kind in ('bank', 'credit_union', 'brokerage', 'card_issuer', 'crypto', 'payment_app', 'fintech')),
  website text check (website ~ '^https://'),
  logo_url text check (logo_url ~ '^(https://|/)'),
  brand_color text check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  description text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  short_name text not null,
  description text not null default '',
  is_business boolean not null default false,
  sort integer not null default 100,
  active boolean not null default true
);

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  institution_id uuid not null references public.institutions (id) on delete restrict,
  category_id text not null references public.categories (id) on update cascade on delete restrict,
  name text not null check (char_length(name) between 3 and 160),
  summary text not null default '' check (char_length(summary) <= 600),
  status public.offer_status not null default 'draft',
  -- reward
  bonus_amount numeric(12, 2) check (bonus_amount >= 0),
  bonus_type public.bonus_type not null default 'cash',
  bonus_is_up_to boolean not null default false,
  bonus_cash_value numeric(12, 2) check (bonus_cash_value >= 0),
  tiers jsonb not null default '[]' check (jsonb_typeof(tiers) = 'array'),
  -- requirements (null always means "unknown", never "none")
  min_opening_deposit numeric(12, 2) check (min_opening_deposit >= 0),
  direct_deposit_required boolean,
  direct_deposit_amount numeric(12, 2) check (direct_deposit_amount >= 0),
  direct_deposit_note text,
  required_balance numeric(12, 2) check (required_balance >= 0),
  balance_hold_days integer check (balance_hold_days >= 0),
  spend_amount numeric(12, 2) check (spend_amount >= 0),
  required_transactions integer check (required_transactions >= 0),
  transactions_note text,
  qualification_days integer check (qualification_days between 0 and 1100),
  payout_days integer check (payout_days between 0 and 1100),
  payout_note text,
  keep_open_days integer check (keep_open_days between 0 and 1100),
  -- costs
  monthly_fee numeric(8, 2) check (monthly_fee >= 0),
  annual_fee numeric(8, 2) check (annual_fee >= 0),
  fee_waiver text,
  early_closure_fee numeric(8, 2) check (early_closure_fee >= 0),
  early_closure_note text,
  -- eligibility
  nationwide boolean,
  states text[] not null default '{}',
  geo_note text,
  new_customer_only boolean,
  eligibility_note text,
  previous_bonus_note text,
  repeat_months integer check (repeat_months between 0 and 240),
  inquiry public.tri_inquiry not null default 'unknown',
  chexsystems text not null default 'unknown' check (chexsystems in ('yes', 'no', 'unknown')),
  chex_note text,
  online_opening boolean,
  promo_code text,
  starts_on date,
  expires_on date,
  -- provenance
  official_url text not null check (official_url ~ '^https://'),
  terms_url text check (terms_url ~ '^https://'),
  field_status jsonb not null default '{}' check (jsonb_typeof(field_status) = 'object'),
  verification public.verification_level not null default 'unverified',
  verification_note text,
  last_verified_at timestamptz,
  link_ok boolean,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- An offer cannot be shown publicly without a verification date.
  constraint published_needs_verification check (status <> 'active' or last_verified_at is not null)
);
create index offers_status_idx on public.offers (status, category_id);
create index offers_institution_idx on public.offers (institution_id);
create index offers_category_idx on public.offers (category_id);
create index offers_expiry_idx on public.offers (expires_on) where status = 'active';

create table public.offer_changes (
  id bigint generated always as identity primary key,
  offer_id uuid not null references public.offers (id) on delete cascade,
  field text not null,
  old_value jsonb,
  new_value jsonb,
  source text not null default 'admin',
  actor uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index offer_changes_offer_idx on public.offer_changes (offer_id, created_at desc);
create index offer_changes_actor_idx on public.offer_changes (actor);

create table public.offer_sources (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid references public.offers (id) on delete cascade,
  institution_id uuid references public.institutions (id) on delete cascade,
  url text not null check (url ~ '^https://'),
  kind text not null default 'official' check (kind in ('official', 'terms', 'discovery', 'feed', 'reference')),
  label text,
  active boolean not null default true,
  interval_hours integer not null default 24 check (interval_hours between 6 and 720),
  etag text,
  last_modified text,
  content_hash text,
  facts jsonb,
  last_http_status integer,
  last_outcome text,
  consecutive_failures integer not null default 0,
  last_checked_at timestamptz,
  next_check_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique nulls not distinct (url, offer_id)
);
create index offer_sources_due_idx on public.offer_sources (next_check_at) where active;
create index offer_sources_offer_idx on public.offer_sources (offer_id);
create index offer_sources_inst_idx on public.offer_sources (institution_id);

create table public.job_runs (
  id bigint generated always as identity primary key,
  job text not null,
  trigger text not null default 'schedule',
  status text not null default 'running' check (status in ('running', 'ok', 'partial', 'failed')),
  stats jsonb not null default '{}',
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index job_runs_job_idx on public.job_runs (job, started_at desc);

create table public.verification_checks (
  id bigint generated always as identity primary key,
  source_id uuid not null references public.offer_sources (id) on delete cascade,
  offer_id uuid references public.offers (id) on delete cascade,
  run_id bigint references public.job_runs (id) on delete set null,
  outcome text not null,
  http_status integer,
  findings jsonb not null default '{}',
  checked_at timestamptz not null default now()
);
create index verification_checks_offer_idx on public.verification_checks (offer_id, checked_at desc);
create index verification_checks_source_idx on public.verification_checks (source_id, checked_at desc);
create index verification_checks_run_idx on public.verification_checks (run_id);

create table public.review_queue (
  id bigint generated always as identity primary key,
  kind public.queue_kind not null,
  offer_id uuid references public.offers (id) on delete cascade,
  source_id uuid references public.offer_sources (id) on delete set null,
  title text not null,
  payload jsonb not null default '{}',
  dedupe_key text not null,
  status public.moderation_status not null default 'pending',
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index review_queue_dedupe on public.review_queue (dedupe_key);
create index review_queue_status_idx on public.review_queue (status, created_at desc);
create index review_queue_offer_idx on public.review_queue (offer_id);
create index review_queue_source_idx on public.review_queue (source_id);
create index review_queue_reviewer_idx on public.review_queue (reviewed_by);

create table public.submissions (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  institution_name text not null check (char_length(institution_name) between 2 and 120),
  offer_name text not null check (char_length(offer_name) between 3 and 160),
  category_id text references public.categories (id) on update cascade on delete set null,
  bonus_amount numeric(12, 2) check (bonus_amount between 0 and 1000000),
  url text not null check (url ~ '^https?://' and char_length(url) <= 600),
  expires_on date,
  details text check (char_length(details) <= 3000),
  status public.moderation_status not null default 'pending',
  offer_id uuid references public.offers (id) on delete set null,
  moderator_note text,
  created_at timestamptz not null default now()
);
create index submissions_status_idx on public.submissions (status, created_at desc);
create index submissions_user_idx on public.submissions (user_id);
create index submissions_offer_idx on public.submissions (offer_id);
create index submissions_category_idx on public.submissions (category_id);

create table public.offer_reports (
  id bigint generated always as identity primary key,
  offer_id uuid not null references public.offers (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  field text check (char_length(field) <= 60),
  message text not null check (char_length(message) between 5 and 2000),
  status public.moderation_status not null default 'pending',
  created_at timestamptz not null default now()
);
create index offer_reports_status_idx on public.offer_reports (status, created_at desc);
create index offer_reports_offer_idx on public.offer_reports (offer_id);
create index offer_reports_user_idx on public.offer_reports (user_id);

create table public.experiences (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.offers (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_name text not null default 'Member' check (char_length(author_name) <= 60),
  outcome text not null check (outcome in ('received', 'waiting', 'denied', 'not_approved')),
  days_to_payout integer check (days_to_payout between 0 and 1000),
  deposit_source text check (char_length(deposit_source) <= 120),
  body text not null check (char_length(body) between 10 and 3000),
  status public.moderation_status not null default 'pending',
  helpful_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (offer_id, user_id)
);
create index experiences_offer_idx on public.experiences (offer_id, status);
create index experiences_user_idx on public.experiences (user_id);

create table public.experience_votes (
  experience_id uuid not null references public.experiences (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (experience_id, user_id)
);
create index experience_votes_user_idx on public.experience_votes (user_id);

create table public.saved_offers (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  offer_id uuid not null references public.offers (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, offer_id)
);
create index saved_offers_offer_idx on public.saved_offers (offer_id);

create table public.saved_filters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  query text not null check (char_length(query) <= 1000),
  notify boolean not null default true,
  created_at timestamptz not null default now()
);
create index saved_filters_user_idx on public.saved_filters (user_id);

create table public.tracked_offers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  offer_id uuid references public.offers (id) on delete set null,
  title text not null check (char_length(title) between 2 and 160),
  institution_name text not null check (char_length(institution_name) between 2 and 120),
  status public.tracker_status not null default 'interested',
  expected_bonus numeric(12, 2) not null default 0 check (expected_bonus >= 0),
  opened_on date,
  deadline_on date,
  expected_payout_on date,
  closed_on date,
  keep_open_until date,
  next_eligible_on date,
  min_balance numeric(12, 2) check (min_balance >= 0),
  notes text check (char_length(notes) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (closed_on is null or opened_on is null or closed_on >= opened_on)
);
create index tracked_offers_user_idx on public.tracked_offers (user_id, status);
create index tracked_offers_offer_idx on public.tracked_offers (offer_id);

create table public.tracked_requirements (
  id uuid primary key default gen_random_uuid(),
  tracked_id uuid not null references public.tracked_offers (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  label text not null check (char_length(label) between 2 and 200),
  kind text not null default 'other' check (kind in ('direct_deposit', 'balance', 'transactions', 'spend', 'other')),
  target numeric(12, 2) check (target >= 0),
  due_on date,
  completed_on date,
  sort integer not null default 0
);
create index tracked_requirements_tracked_idx on public.tracked_requirements (tracked_id);
create index tracked_requirements_user_idx on public.tracked_requirements (user_id);

-- Every monetary event is a ledger entry; dashboard totals are always derived from these rows.
create table public.tracked_entries (
  id uuid primary key default gen_random_uuid(),
  tracked_id uuid not null references public.tracked_offers (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind public.entry_kind not null,
  amount numeric(12, 2) check (amount >= 0),
  occurred_on date not null default current_date,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  check (kind in ('note', 'transaction') or amount is not null)
);
create index tracked_entries_tracked_idx on public.tracked_entries (tracked_id);
create index tracked_entries_user_idx on public.tracked_entries (user_id, occurred_on desc);

create table public.notification_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email_enabled boolean not null default false,
  push_enabled boolean not null default false,
  new_offers boolean not null default false,
  state_offers boolean not null default false,
  saved_filter_matches boolean not null default true,
  expiring boolean not null default true,
  deadlines boolean not null default true,
  payouts boolean not null default true,
  eligibility boolean not null default true,
  newsletter boolean not null default false,
  unsubscribe_token uuid not null default gen_random_uuid() unique,
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null default '',
  path text not null default '/dashboard',
  dedupe_key text not null,
  read_at timestamptz,
  email_status text not null default 'none' check (email_status in ('none', 'queued', 'sent', 'failed')),
  email_attempts integer not null default 0,
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_email_idx on public.notifications (email_status) where email_status = 'queued';

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://'),
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table public.articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 5 and 160),
  description text not null default '' check (char_length(description) <= 320),
  body text not null default '',
  sources jsonb not null default '[]' check (jsonb_typeof(sources) = 'array'),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  sort integer not null default 100,
  reviewed_on date,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.affiliate_links (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.offers (id) on delete cascade,
  url text not null check (url ~ '^https://'),
  kind text not null default 'affiliate' check (kind in ('affiliate', 'referral')),
  network text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index affiliate_links_one_active on public.affiliate_links (offer_id) where active;
create index affiliate_links_offer_idx on public.affiliate_links (offer_id);

create table public.sponsored_placements (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.offers (id) on delete cascade,
  sponsor text not null,
  starts_on date not null,
  ends_on date not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create index sponsored_offer_idx on public.sponsored_placements (offer_id);

-- First-party analytics: no IP address, no cookie, no user id.
create table public.analytics_events (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('view', 'click', 'search')),
  path text not null check (char_length(path) <= 300),
  offer_id uuid references public.offers (id) on delete set null,
  query text check (char_length(query) <= 120),
  results integer,
  referrer_host text check (char_length(referrer_host) <= 120),
  device text check (device in ('mobile', 'tablet', 'desktop')),
  affiliate boolean,
  created_at timestamptz not null default now()
);
create index analytics_events_idx on public.analytics_events (kind, created_at desc);
create index analytics_events_offer_idx on public.analytics_events (offer_id);

create table public.system_errors (
  id bigint generated always as identity primary key,
  source text not null,
  message text not null,
  context jsonb not null default '{}',
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
create index system_errors_idx on public.system_errors (resolved, created_at desc);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid references auth.users (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_idx on public.audit_log (created_at desc);
create index audit_log_actor_idx on public.audit_log (actor);

create table private.rate_limits (
  key text not null,
  bucket timestamptz not null,
  hits integer not null default 1,
  primary key (key, bucket)
);
