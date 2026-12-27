create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Public RPCs ---------------------------------------------------------------
create function public.track_event(p_kind text, p_path text, p_offer uuid default null, p_query text default null,
  p_results integer default null, p_referrer text default null, p_device text default null, p_affiliate boolean default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_kind not in ('view', 'click', 'search') or not private.hit('track', 120, 60) then return; end if;
  insert into public.analytics_events (kind, path, offer_id, query, results, referrer_host, device, affiliate)
  values (p_kind, left(split_part(p_path, '?', 1), 300),
    (select id from public.offers where id = p_offer and status in ('active', 'expired')),
    nullif(lower(left(trim(p_query), 120)), ''), p_results, left(p_referrer, 120),
    case when p_device in ('mobile', 'tablet', 'desktop') then p_device end, p_affiliate);
end $$;

create function public.submit_offer(p_institution text, p_name text, p_url text, p_category text default null,
  p_amount numeric default null, p_expires date default null, p_details text default null)
returns bigint language plpgsql volatile security definer set search_path = '' as $$
declare new_id bigint;
begin
  if (select auth.uid()) is not null and not private.can_post() then raise exception 'account_suspended'; end if;
  if not private.hit('submit', 5, 3600) then raise exception 'rate_limited'; end if;
  insert into public.submissions (user_id, institution_name, offer_name, url, category_id, bonus_amount, expires_on, details)
  values ((select auth.uid()), trim(p_institution), trim(p_name), trim(p_url),
    (select id from public.categories where id = p_category), p_amount, p_expires, nullif(trim(p_details), ''))
  returning id into new_id;
  return new_id;
end $$;

create function public.report_offer(p_offer uuid, p_message text, p_field text default null)
returns bigint language plpgsql volatile security definer set search_path = '' as $$
declare new_id bigint;
begin
  if (select auth.uid()) is not null and not private.can_post() then raise exception 'account_suspended'; end if;
  if not private.hit('report', 10, 3600) then raise exception 'rate_limited'; end if;
  insert into public.offer_reports (offer_id, user_id, field, message)
  select id, (select auth.uid()), p_field, trim(p_message)
  from public.offers where id = p_offer and status in ('active', 'expired')
  returning id into new_id;
  if new_id is null then raise exception 'offer_not_found'; end if;
  return new_id;
end $$;

create function public.unsubscribe_email(p_token uuid) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.hit('unsub', 20, 3600) then raise exception 'rate_limited'; end if;
  update public.notification_preferences set email_enabled = false, newsletter = false where unsubscribe_token = p_token;
  return found;
end $$;

create function public.delete_my_account() returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if private.is_admin() and (select count(*) from public.profiles where role = 'admin') = 1 then
    raise exception 'last_admin';
  end if;
  delete from auth.users where id = (select auth.uid());
end $$;

-- Admin RPCs ----------------------------------------------------------------
create function public.admin_list_users(p_search text default null, p_limit integer default 100)
returns table (id uuid, email text, display_name text, role public.user_role, plan text, suspended boolean,
  created_at timestamptz, last_sign_in_at timestamptz, tracked_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select p.id, u.email::text, p.display_name, p.role, p.plan, p.suspended, p.created_at, u.last_sign_in_at,
    (select count(*) from public.tracked_offers t where t.user_id = p.id)
  from public.profiles p join auth.users u on u.id = p.id
  where p_search is null or strpos(lower(u.email), lower(p_search)) > 0
    or strpos(lower(coalesce(p.display_name, '')), lower(p_search)) > 0
  order by p.created_at desc limit least(p_limit, 500);
end $$;

create function public.admin_set_user(p_user uuid, p_role public.user_role default null,
  p_suspended boolean default null, p_plan text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = (select auth.uid()) and (p_role is distinct from null or p_suspended) then
    raise exception 'cannot_change_self';
  end if;
  update public.profiles set role = coalesce(p_role, role), suspended = coalesce(p_suspended, suspended),
    plan = coalesce(p_plan, plan) where id = p_user;
end $$;

create function public.admin_analytics(p_days integer default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare since timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 365));
begin
  if not private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'daily', (select coalesce(jsonb_agg(d order by d.day), '[]') from (
      select g::date as day,
        count(e.id) filter (where e.kind = 'view') as views,
        count(e.id) filter (where e.kind = 'click') as clicks
      from generate_series(since::date, current_date, interval '1 day') g
      left join public.analytics_events e on e.created_at::date = g::date and e.created_at >= since
      group by g) d),
    'pages', (select coalesce(jsonb_agg(x), '[]') from (select path, count(*) as n from public.analytics_events
      where kind = 'view' and created_at >= since group by path order by n desc limit 15) x),
    'clicks', (select coalesce(jsonb_agg(x), '[]') from (select o.name, o.slug, count(*) as n,
        count(*) filter (where e.affiliate) as affiliate from public.analytics_events e
      join public.offers o on o.id = e.offer_id
      where e.kind = 'click' and e.created_at >= since group by o.id order by n desc limit 15) x),
    'searches', (select coalesce(jsonb_agg(x), '[]') from (select query, count(*) as n,
        min(results) as results from public.analytics_events
      where kind = 'search' and query is not null and created_at >= since group by query order by n desc limit 20) x),
    'referrers', (select coalesce(jsonb_agg(x), '[]') from (select referrer_host as host, count(*) as n
      from public.analytics_events where kind = 'view' and referrer_host is not null and created_at >= since
      group by referrer_host order by n desc limit 10) x),
    'devices', (select coalesce(jsonb_agg(x), '[]') from (select device, count(*) as n
      from public.analytics_events where kind = 'view' and device is not null and created_at >= since
      group by device order by n desc) x));
end $$;

-- Scheduled jobs ------------------------------------------------------------
-- The shared secret is generated here and never leaves the database vault.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'cron_secret', 'Authenticates cron to edge functions')
where not exists (select 1 from vault.secrets where name = 'cron_secret');

create function public.verify_cron_secret(p_secret text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'cron_secret' and decrypted_secret = p_secret);
$$;

create function private.invoke_job(p_job text, p_trigger text default 'schedule') returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare base text; secret text; req bigint;
begin
  select decrypted_secret into base from vault.decrypted_secrets where name = 'functions_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'cron_secret';
  if base is null then
    insert into public.system_errors (source, message, context)
    values ('scheduler', 'Vault secret "functions_url" is not set; job skipped', jsonb_build_object('job', p_job));
    return null;
  end if;
  select net.http_post(url := base || '/jobs', timeout_milliseconds := 5000,
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', secret),
    body := jsonb_build_object('job', p_job, 'trigger', p_trigger)) into req;
  return req;
end $$;

create function public.admin_run_job(p_job text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_job not in ('verify', 'discover', 'notify', 'email', 'maintenance') then raise exception 'unknown_job'; end if;
  if not private.hit('run_job', 10, 600) then raise exception 'rate_limited'; end if;
  if p_job = 'maintenance' then perform private.maintenance('manual');
  else perform private.invoke_job(p_job, 'manual'); end if;
end $$;

-- Pure-SQL housekeeping: expiry and retention keep working even if edge functions are down.
create function private.maintenance(p_trigger text default 'schedule') returns void
language plpgsql volatile security definer set search_path = '' as $$
declare expired integer; run bigint;
begin
  insert into public.job_runs (job, trigger) values ('maintenance', p_trigger) returning id into run;
  perform set_config('app.change_source', 'pipeline', true);
  -- Offers run through the end of their last day in the westernmost contiguous time zone.
  update public.offers set status = 'expired'
    where status = 'active' and expires_on < (now() at time zone 'America/Los_Angeles')::date;
  get diagnostics expired = row_count;
  delete from private.rate_limits where bucket < now() - interval '2 days';
  delete from public.analytics_events where created_at < now() - interval '400 days';
  delete from public.verification_checks where checked_at < now() - interval '180 days';
  delete from public.job_runs where started_at < now() - interval '180 days';
  update public.job_runs set status = 'failed', error = 'timed out', finished_at = now()
    where status = 'running' and started_at < now() - interval '1 hour';
  update public.job_runs set status = 'ok', finished_at = now(), stats = jsonb_build_object('expired', expired)
    where id = run;
end $$;

revoke execute on all functions in schema private from public;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
grant execute on function public.track_event(text, text, uuid, text, integer, text, text, boolean),
  public.submit_offer(text, text, text, text, numeric, date, text), public.report_offer(uuid, text, text),
  public.unsubscribe_email(uuid) to anon, authenticated;
grant execute on function public.delete_my_account(), public.admin_list_users(text, integer),
  public.admin_set_user(uuid, public.user_role, boolean, text), public.admin_analytics(integer),
  public.admin_run_job(text) to authenticated;

select cron.schedule('churnledger-maintenance', '7 8 * * *', $$select private.maintenance()$$);
select cron.schedule('churnledger-verify', '23 */3 * * *', $$select private.invoke_job('verify')$$);
select cron.schedule('churnledger-discover', '41 9 * * *', $$select private.invoke_job('discover')$$);
select cron.schedule('churnledger-notify', '12 13 * * *', $$select private.invoke_job('notify')$$);
select cron.schedule('churnledger-email', '*/20 * * * *', $$select private.invoke_job('email')$$);

insert into public.categories (id, name, short_name, description, is_business, sort) values
  ('personal-checking', 'Personal checking', 'Checking', 'Cash bonuses for opening a new personal checking account, usually with direct deposit.', false, 10),
  ('business-checking', 'Business checking', 'Business checking', 'Welcome bonuses on business checking accounts, usually based on deposits and transactions.', true, 20),
  ('savings', 'Savings accounts', 'Savings', 'Bonuses for bringing new money to a savings or money market account.', false, 30),
  ('high-yield-savings', 'High-yield savings', 'High-yield savings', 'Savings bonuses at institutions that also pay a competitive ongoing rate.', false, 40),
  ('credit-union', 'Credit unions', 'Credit unions', 'New-member bonuses from credit unions, often limited by location or membership.', false, 50),
  ('brokerage', 'Brokerage accounts', 'Brokerage', 'Bonuses for funding or transferring an investment account.', false, 60),
  ('personal-credit-card', 'Personal credit cards', 'Personal cards', 'Welcome offers on personal credit cards. These typically involve a hard credit inquiry.', false, 70),
  ('business-credit-card', 'Business credit cards', 'Business cards', 'Welcome offers on small-business credit cards.', true, 80),
  ('crypto', 'Crypto platforms', 'Crypto', 'Sign-up promotions from cryptocurrency platforms. Rewards can lose value.', false, 90),
  ('payment-app', 'Payment apps', 'Payment apps', 'New-user promotions from payment and money apps.', false, 100),
  ('referral', 'Referral bonuses', 'Referrals', 'Bonuses that require an invitation from an existing customer.', false, 110),
  ('other', 'Other sign-up bonuses', 'Other', 'Other legitimate sign-up bonuses that do not fit elsewhere.', false, 120);
