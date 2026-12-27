-- Helpers -------------------------------------------------------------------
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and not suspended);
$$;
create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
    where id = (select auth.uid()) and role in ('admin', 'moderator') and not suspended);
$$;
create function private.can_post() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and not suspended);
$$;
create function private.owns_tracked(tid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tracked_offers where id = tid and user_id = (select auth.uid()));
$$;

-- Fixed-window limiter keyed by a daily-salted hash of the caller's address, so no raw IP is stored.
create function private.hit(scope text, max_hits integer, window_seconds integer) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  hdr json := nullif(current_setting('request.headers', true), '')::json;
  who text := coalesce((select auth.uid())::text, hdr ->> 'cf-connecting-ip',
                       split_part(hdr ->> 'x-forwarded-for', ',', 1), 'unknown');
  b timestamptz := to_timestamp(floor(extract(epoch from now()) / window_seconds) * window_seconds);
  n integer;
begin
  insert into private.rate_limits as r (key, bucket)
  values (scope || ':' || md5(who || current_date::text), b)
  on conflict (key, bucket) do update set hits = r.hits + 1
  returning hits into n;
  return n <= max_hits;
end $$;

-- Triggers ------------------------------------------------------------------
create function private.touch() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create trigger touch before update on public.institutions for each row execute function private.touch();
create trigger touch before update on public.offers for each row execute function private.touch();
create trigger touch before update on public.articles for each row execute function private.touch();
create trigger touch before update on public.tracked_offers for each row execute function private.touch();
create trigger touch before update on public.notification_preferences for each row execute function private.touch();

create function private.on_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(left(trim(new.raw_user_meta_data ->> 'display_name'), 60), ''));
  insert into public.notification_preferences (user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.on_new_user();

-- Field-level offer history
create function private.log_offer_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := to_jsonb(old); n jsonb := to_jsonb(new); k text;
  src text := coalesce(nullif(current_setting('app.change_source', true), ''),
                       case when (select auth.uid()) is null then 'system' else 'admin' end);
begin
  for k in select jsonb_object_keys(n) loop
    if k in ('id', 'created_at', 'updated_at', 'field_status', 'last_verified_at', 'link_ok', 'published_at') then continue; end if;
    if (o -> k) is distinct from (n -> k) then
      insert into public.offer_changes (offer_id, field, old_value, new_value, source, actor)
      values (new.id, k, o -> k, n -> k, src, (select auth.uid()));
    end if;
  end loop;
  return new;
end $$;
create trigger log_changes after update on public.offers
  for each row execute function private.log_offer_changes();

create function private.set_published() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'active' and new.published_at is null then new.published_at := now(); end if;
  return new;
end $$;
create trigger set_published before insert or update on public.offers
  for each row execute function private.set_published();

-- Audit every staff write to managed tables
create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  b jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  a jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  if (select auth.uid()) is null or not private.is_staff() then return null; end if;
  insert into public.audit_log (actor, action, entity, entity_id, before, after)
  values ((select auth.uid()), lower(tg_op), tg_table_name, coalesce(a ->> 'id', b ->> 'id'), b, a);
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['offers','institutions','categories','affiliate_links','sponsored_placements',
    'articles','review_queue','submissions','offer_reports','experiences','offer_sources','profiles'] loop
    execute format('create trigger audit after insert or update or delete on public.%I
                    for each row execute function private.audit()', t);
  end loop;
end $$;

create function private.experience_defaults() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.author_name := coalesce((select display_name from public.profiles where id = new.user_id), 'Member');
  return new;
end $$;
create trigger experience_defaults before insert on public.experiences
  for each row execute function private.experience_defaults();

create function private.count_votes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare eid uuid := coalesce(new.experience_id, old.experience_id);
begin
  update public.experiences set helpful_count =
    (select count(*) from public.experience_votes where experience_id = eid) where id = eid;
  return null;
end $$;
create trigger count_votes after insert or delete on public.experience_votes
  for each row execute function private.count_votes();

-- Row level security ---------------------------------------------------------
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
revoke execute on all functions in schema private from public;
grant usage on schema private to anon, authenticated, service_role;
grant execute on function private.is_admin(), private.is_staff(), private.can_post(), private.owns_tracked(uuid)
  to anon, authenticated, service_role;
grant usage on all sequences in schema public to authenticated, service_role;

-- Public catalogue: readable by everyone, writable by admins
grant select on public.institutions, public.categories, public.offers, public.articles,
  public.affiliate_links, public.sponsored_placements to anon, authenticated;
-- offer_changes.actor and experiences.user_id are deliberately not exposed
grant select (id, offer_id, field, old_value, new_value, source, created_at) on public.offer_changes to anon, authenticated;
grant select (id, offer_id, author_name, outcome, days_to_payout, deposit_source, body, status, helpful_count, created_at)
  on public.experiences to anon, authenticated;
grant insert, update, delete on public.institutions, public.categories, public.offers, public.articles,
  public.affiliate_links, public.sponsored_placements, public.offer_sources to authenticated;

create policy read_public on public.institutions for select using (active or (select private.is_staff()));
create policy read_public on public.categories for select using (true);
create policy read_public on public.offers for select
  using (status in ('active', 'expired') or (select private.is_staff()));
create policy read_public on public.articles for select using (status = 'published' or (select private.is_staff()));
create policy read_public on public.affiliate_links for select using (active or (select private.is_staff()));
create policy read_public on public.sponsored_placements for select using (active or (select private.is_staff()));
create policy read_public on public.offer_changes for select
  using (exists (select 1 from public.offers o where o.id = offer_id));

do $$ declare t text; begin
  foreach t in array array['institutions','categories','offers','articles','affiliate_links',
    'sponsored_placements','offer_sources'] loop
    execute format('create policy admin_insert on public.%I for insert to authenticated with check ((select private.is_admin()))', t);
    execute format('create policy admin_update on public.%I for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
    execute format('create policy admin_delete on public.%I for delete to authenticated using ((select private.is_admin()))', t);
  end loop;
end $$;

-- Staff-only operational tables
grant select on public.offer_sources, public.job_runs, public.verification_checks, public.review_queue,
  public.system_errors, public.audit_log, public.submissions, public.offer_reports, public.analytics_events to authenticated;
do $$ declare t text; begin
  foreach t in array array['offer_sources','job_runs','verification_checks','review_queue','system_errors',
    'audit_log','analytics_events'] loop
    execute format('create policy staff_read on public.%I for select to authenticated using ((select private.is_staff()))', t);
  end loop;
end $$;
grant update (status, reviewed_by, reviewed_at) on public.review_queue to authenticated;
create policy admin_update on public.review_queue for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant update (resolved) on public.system_errors to authenticated;
create policy admin_update on public.system_errors for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Community: inserts go through rate-limited RPCs or restricted columns; staff moderate
create policy read_own_or_staff on public.submissions for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));
create policy read_own_or_staff on public.offer_reports for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));
grant update (status, moderator_note, offer_id) on public.submissions to authenticated;
grant update (status) on public.offer_reports to authenticated;
create policy staff_update on public.submissions for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy staff_update on public.offer_reports for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

create policy read_approved on public.experiences for select
  using (status = 'approved' or user_id = (select auth.uid()) or (select private.is_staff()));
grant insert (offer_id, outcome, days_to_payout, deposit_source, body) on public.experiences to authenticated;
grant update (status) on public.experiences to authenticated;
grant delete on public.experiences to authenticated;
create policy member_insert on public.experiences for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending' and (select private.can_post()));
create policy staff_update on public.experiences for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy own_or_staff_delete on public.experiences for delete to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

grant select, delete on public.experience_votes to authenticated;
grant insert (experience_id) on public.experience_votes to authenticated;
create policy own on public.experience_votes for select to authenticated using (user_id = (select auth.uid()));
create policy own_delete on public.experience_votes for delete to authenticated using (user_id = (select auth.uid()));
create policy own_insert on public.experience_votes for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.can_post())
    and exists (select 1 from public.experiences e where e.id = experience_id and e.status = 'approved'));

-- Private user data: owner only. Staff have no read path to anyone's ledger.
grant select on public.profiles to authenticated;
grant update (display_name, state) on public.profiles to authenticated;
create policy own_or_staff on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));
create policy own_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select on public.notification_preferences to authenticated;
grant update (email_enabled, push_enabled, new_offers, state_offers, saved_filter_matches, expiring, deadlines,
  payouts, eligibility, newsletter) on public.notification_preferences to authenticated;
create policy own_select on public.notification_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy own_update on public.notification_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy own_select on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy own_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_delete on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.saved_offers, public.saved_filters, public.tracked_offers,
  public.tracked_requirements, public.tracked_entries, public.push_subscriptions to authenticated;
do $$ declare t text; begin
  foreach t in array array['saved_offers','saved_filters','tracked_offers','push_subscriptions'] loop
    execute format('create policy own on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
  foreach t in array array['tracked_requirements','tracked_entries'] loop
    execute format('create policy own on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and private.owns_tracked(tracked_id))', t);
  end loop;
end $$;
