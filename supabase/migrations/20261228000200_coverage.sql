-- Wider coverage: several categories per offer, promotional rates, invitation-only offers, modular collectors.
alter table public.offers
  add column extra_categories text[] not null default '{}',
  add column access text not null default 'public' check (access in ('public', 'targeted', 'referral')),
  -- Smallest reward a qualifying customer gets. Null when it is not known.
  add column bonus_min numeric(12, 2) check (bonus_min >= 0),
  add column promo_apy numeric(6, 3) check (promo_apy between 0 and 100),
  add column standard_apy numeric(6, 3) check (standard_apy between 0 and 100),
  add column apy_note text,
  add column membership_note text,
  add column household_note text,
  -- Where the offer was first noticed. Terms are still checked on official_url.
  add column discovery_url text check (discovery_url ~ '^https://'),
  -- Short quotes from the official page that support the headline terms, with their addresses.
  add column evidence jsonb not null default '[]' check (jsonb_typeof(evidence) = 'array'),
  -- Set when the latest reading of the official page no longer supports the listed terms.
  add column needs_review boolean not null default false,
  add constraint bonus_min_below_max check (bonus_min is null or bonus_amount is null or bonus_min <= bonus_amount);
create index offers_extra_categories_idx on public.offers using gin (extra_categories);

create function private.check_extra_categories() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.extra_categories := coalesce((select array_agg(distinct c order by c) from unnest(new.extra_categories) c
    where c <> new.category_id), '{}');
  if exists (select 1 from unnest(new.extra_categories) c where not exists (select 1 from public.categories k where k.id = c)) then
    raise exception 'unknown category' using errcode = '23503';
  end if;
  return new;
end $$;
create trigger check_extra_categories before insert or update of extra_categories, category_id on public.offers
  for each row execute function private.check_extra_categories();

-- How a watched page is read. New collectors are added in supabase/functions/_shared/collectors.ts.
alter table public.offer_sources
  add column collector text not null default 'links' check (collector in ('links', 'page', 'feed', 'sitemap')),
  -- Pages a sitemap collector has already looked at.
  add column seen jsonb not null default '[]' check (jsonb_typeof(seen) = 'array');

-- Routine flags are not terms, so they stay out of the public history.
create or replace function private.log_offer_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := to_jsonb(old); n jsonb := to_jsonb(new); k text;
  src text := coalesce(nullif(current_setting('app.change_source', true), ''),
                       case when (select auth.uid()) is null then 'system' else 'admin' end);
begin
  for k in select jsonb_object_keys(n) loop
    if k in ('id', 'created_at', 'updated_at', 'field_status', 'last_verified_at', 'link_ok', 'published_at',
             'needs_review', 'discovery_url', 'evidence') then continue; end if;
    if (o -> k) is distinct from (n -> k) then
      insert into public.offer_changes (offer_id, field, old_value, new_value, source, actor)
      values (new.id, k, o -> k, n -> k, src, (select auth.uid()));
    end if;
  end loop;
  return new;
end $$;

-- Daily housekeeping: expiry, overdue checks, likely duplicates, retention.
create or replace function private.maintenance(p_trigger text default 'schedule') returns void
language plpgsql volatile security definer set search_path = '' as $$
declare expired integer; overdue integer; twins integer; run bigint;
begin
  insert into public.job_runs (job, trigger) values ('maintenance', p_trigger) returning id into run;
  perform set_config('app.change_source', 'pipeline', true);
  -- Offers run through the end of their last day in the westernmost contiguous time zone.
  update public.offers set status = 'expired'
    where status = 'active' and expires_on < (now() at time zone 'America/Los_Angeles')::date;
  get diagnostics expired = row_count;
  -- Anything nobody and nothing has confirmed for three weeks goes to a person, once a month at most.
  insert into public.review_queue (kind, offer_id, title, payload, dedupe_key)
    select 'stale', o.id, 'Not confirmed for 21 days: ' || o.name,
      jsonb_build_object('url', o.official_url, 'last_verified_at', o.last_verified_at),
      'stale:' || o.id || ':' || to_char(now(), 'YYYY-MM')
    from public.offers o where o.status = 'active' and o.last_verified_at < now() - interval '21 days'
    on conflict (dedupe_key) do nothing;
  get diagnostics overdue = row_count;
  insert into public.review_queue (kind, offer_id, title, payload, dedupe_key)
    select 'duplicate', b.id, 'May be listed twice: ' || b.name,
      jsonb_build_object('url', b.official_url, 'same_as', a.id, 'note', 'Same institution, category and reward as "' || a.name || '".'),
      'duplicate:' || a.id || ':' || b.id
    from public.offers a join public.offers b on a.institution_id = b.institution_id and a.category_id = b.category_id
      and a.bonus_type = b.bonus_type and a.bonus_amount = b.bonus_amount and a.promo_code is not distinct from b.promo_code
      and a.official_url = b.official_url and (a.created_at, a.id) < (b.created_at, b.id)
    where a.status = 'active' and b.status = 'active'
    on conflict (dedupe_key) do nothing;
  get diagnostics twins = row_count;
  delete from private.rate_limits where bucket < now() - interval '2 days';
  delete from public.analytics_events where created_at < now() - interval '400 days';
  delete from public.verification_checks where checked_at < now() - interval '180 days';
  delete from public.job_runs where started_at < now() - interval '180 days';
  update public.job_runs set status = 'failed', error = 'timed out', finished_at = now()
    where status = 'running' and started_at < now() - interval '1 hour';
  update public.job_runs set status = 'ok', finished_at = now(),
    stats = jsonb_build_object('expired', expired, 'overdue', overdue, 'duplicates', twins) where id = run;
end $$;
revoke execute on function private.maintenance(text), private.check_extra_categories() from public;

-- Every offer is read once a day and every watched page once per its own interval.
-- Small batches keep each run inside the function's time and CPU limits.
select cron.schedule('churnledger-verify', '4-59/10 * * * *', $$select private.invoke_job('verify')$$);
select cron.schedule('churnledger-discover', '9-59/15 * * * *', $$select private.invoke_job('discover')$$);
