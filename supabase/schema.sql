create table apps(id uuid primary key default gen_random_uuid(), name text not null, slug text unique not null, package_name text not null, play_link text, version text, required_days int not null default 14, reward_bdt int not null default 0, invite_code text, max_testers int not null default 20, is_active boolean not null default true, show_paid_list boolean not null default false, rules text, grace_days int not null default 1, miss_limit int not null default 3, retention_days int not null default 21, archived_at timestamptz, archived_testers int not null default 0, archived_paid_bdt int not null default 0, created_at timestamptz not null default now());
create table site_settings(id int primary key check(id=1), whatsapp_number text, updated_at timestamptz not null default now());

create table testers(id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade, app_id uuid not null references apps on delete cascade, full_name text not null, email text not null, phone_model text, android_version text, payment_method text not null check(payment_method in('bkash','nagad')), payment_number text not null, reward_total_bdt int not null default 0, reward_days_total int not null default 14, payout_requested_at timestamptz, status text not null default 'pending' check(status in('pending','approved','waitlisted','declined','completed','banned','withdrawn','removed')), banned_from_status text, payment_status text not null default 'unpaid' check(payment_status in('unpaid','processing','paid')), trusted boolean not null default false, public_paid_opt_in boolean not null default false, strikes int not null default 0, grace_used int not null default 0, bonus_bdt int not null default 0, trx_id text, paid_at timestamptz, source_tag text, consented_at timestamptz not null, approved_at timestamptz, opted_in_at timestamptz, decline_reason text, delete_after timestamptz, cleanup_attempted_at timestamptz, removed_at timestamptz, trashed_at timestamptz, created_at timestamptz not null default now(), unique(app_id,email), unique(app_id,user_id));
create table tester_notes(tester_id uuid primary key references testers on delete cascade, note text not null);
create table checkins(id uuid primary key default gen_random_uuid(), tester_id uuid not null references testers on delete cascade, app_id uuid not null references apps on delete cascade, day_number int not null, checkin_date date not null, submission_ref text, proof_path text, proof_hash text, note text, status text not null default 'pending' check(status in('pending','verified','rejected','excused')), reject_reason text, created_at timestamptz not null default now(), unique(tester_id,checkin_date));
create table feedback(id uuid primary key default gen_random_uuid(), tester_id uuid references testers on delete cascade, app_id uuid not null references apps on delete cascade, type text not null default 'feedback' check(type in('feedback','bug','crash')), message text not null, anonymous boolean not null default false, status text not null default 'open', reply text, created_at timestamptz not null default now());
create table announcements(id uuid primary key default gen_random_uuid(), app_id uuid not null references apps on delete cascade, title text not null, body text not null, scheduled_day int, is_active boolean not null default true);
create table daily_tasks(app_id uuid references apps on delete cascade, day_number int, instruction text not null, question text, answer text, primary key(app_id,day_number));
create table change_log(id uuid primary key default gen_random_uuid(), app_id uuid not null references apps on delete cascade, version text, change text not null, feedback_id uuid references feedback on delete set null, created_at timestamptz not null default now());
create table disputes(id uuid primary key default gen_random_uuid(), checkin_id uuid not null references checkins on delete cascade, message text not null, status text not null default 'open', created_at timestamptz not null default now(), closed_at timestamptz);
create table blacklist(id uuid primary key default gen_random_uuid(), email text, payment_number text, reason text, created_at timestamptz not null default now());
create table admin_users(email text primary key check(email=lower(email)), is_super_admin boolean not null default false, app_ids uuid[], permissions jsonb not null default '{}', is_active boolean not null default true);
create table activity_logs(id bigint generated always as identity primary key, admin_email text not null, app_id uuid references apps on delete set null, action text not null, target text, details jsonb, created_at timestamptz not null default now());
create table tester_notifications(id uuid primary key default gen_random_uuid(), tester_id uuid not null references testers on delete cascade, kind text not null, reference_day int not null, title text not null, body text not null, email_sent_at timestamptz, email_claimed_at timestamptz, created_at timestamptz not null default now(), unique(tester_id,kind,reference_day));
create table admin_notifications(id uuid primary key default gen_random_uuid(), app_id uuid references apps on delete cascade, title text not null, body text not null, created_at timestamptz not null default now());
create table tester_preferences(user_id uuid primary key references auth.users on delete cascade, quiet_hours_enabled boolean not null default false, quiet_start time not null default '22:00', quiet_end time not null default '08:00', updated_at timestamptz not null default now());
create table message_templates(id uuid primary key default gen_random_uuid(), app_id uuid not null references apps on delete cascade, name text not null, subject text not null, body text not null, created_at timestamptz not null default now());
create table auth_cleanup_queue(user_id uuid primary key references auth.users on delete cascade, created_at timestamptz not null default now(), last_checked_at timestamptz);
create index tester_notifications_tester_created_idx on tester_notifications(tester_id,created_at desc);
create index admin_notifications_app_created_idx on admin_notifications(app_id,created_at desc);
create unique index checkins_submission_ref_idx on checkins(submission_ref) where submission_ref is not null;
create index auth_cleanup_queue_retry_idx on auth_cleanup_queue(last_checked_at,created_at);

-- RLS on everything. No write policies: all writes go through server routes.
do $$ declare t text; begin
  foreach t in array array['apps','site_settings','testers','tester_notes','checkins','feedback','announcements','daily_tasks','change_log','disputes','blacklist','admin_users','activity_logs','tester_notifications','admin_notifications','tester_preferences','message_templates','auth_cleanup_queue'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;
grant select on testers, checkins to authenticated;
create policy own_tester on testers for select to authenticated using(user_id=auth.uid() and trashed_at is null);
create policy own_checkins on checkins for select to authenticated using(tester_id in(select id from testers where user_id=auth.uid()));
create policy own_notifications on tester_notifications for select to authenticated using(tester_id in(select id from testers where user_id=auth.uid()));
create policy own_preferences on tester_preferences for select to authenticated using(user_id=auth.uid());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('screenshots','screenshots',false,1048576,array['image/webp']);

-- Approval is serialized per app so concurrent admin actions cannot exceed its cohort limit.
create or replace function public.approve_testers_atomic(p_app_id uuid, p_tester_ids uuid[])
returns table(id uuid, email text) language plpgsql security definer set search_path=public as $$
declare slots integer; max_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_app_id::text, 0));
  select a.max_testers into max_count from apps a where a.id=p_app_id;
  if max_count is null then return; end if;
  select greatest(0, max_count-count(*)) into slots from testers
    where app_id=p_app_id and status in ('approved','completed') and trashed_at is null;
  return query with candidates as (
    select t.id from testers t where t.app_id=p_app_id and t.id=any(p_tester_ids)
      and t.status in ('pending','waitlisted') and t.trashed_at is null
    order by t.created_at, t.id limit slots for update
  ) update testers t set status='approved', approved_at=now() from candidates c
    where t.id=c.id returning t.id,t.email;
end $$;
revoke all on function public.approve_testers_atomic(uuid,uuid[]) from public, anon, authenticated;
grant execute on function public.approve_testers_atomic(uuid,uuid[]) to service_role;

create or replace function public.purge_app_testers_atomic(p_app_id uuid)
returns table(tester_id uuid,user_id uuid) language plpgsql security definer set search_path=public as $$
declare reward integer; n integer; paid integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_app_id::text, 0));
  select reward_bdt into reward from public.apps where id=p_app_id;
  if reward is null then return; end if;
  select count(*),coalesce(sum(t.reward_total_bdt + t.bonus_bdt) filter(where t.payment_status='paid'),0)
    into n,paid from public.testers t where t.app_id=p_app_id;
  insert into public.auth_cleanup_queue(user_id)
    select distinct t.user_id from public.testers t where t.app_id=p_app_id and t.user_id is not null on conflict do nothing;
  update public.apps set is_active=false,archived_at=coalesce(archived_at,now()),
    archived_testers=archived_testers+n,archived_paid_bdt=archived_paid_bdt+paid where id=p_app_id;
  return query with deleted as (
    delete from public.testers t where t.app_id=p_app_id returning t.id as tester_id,t.user_id
  ) select d.tester_id,d.user_id from deleted d;
end $$;
revoke all on function public.purge_app_testers_atomic(uuid) from public, anon, authenticated;
grant execute on function public.purge_app_testers_atomic(uuid) to service_role;

drop function if exists public.cleanup_app_operations(uuid,timestamptz,boolean,boolean);
create or replace function public.cleanup_app_operations(p_app_id uuid, p_before timestamptz, p_notifications boolean, p_disputes boolean, p_admin_notifications boolean)
returns table(notifications_deleted integer, disputes_deleted integer, admin_notifications_deleted integer) language plpgsql security definer set search_path=public as $$
begin
  notifications_deleted := 0;
  disputes_deleted := 0;
  admin_notifications_deleted := 0;
  if p_notifications then
    delete from public.tester_notifications n using public.testers t
      where n.tester_id=t.id and t.app_id=p_app_id and n.email_sent_at is not null and n.created_at < p_before;
    get diagnostics notifications_deleted = row_count;
  end if;
  if p_disputes then
    delete from public.disputes d using public.checkins c
      where d.checkin_id=c.id and c.app_id=p_app_id and d.status='closed' and coalesce(d.closed_at,d.created_at) < p_before;
    get diagnostics disputes_deleted = row_count;
  end if;
  if p_admin_notifications then
    delete from public.admin_notifications where app_id=p_app_id and created_at < p_before;
    get diagnostics admin_notifications_deleted = row_count;
  end if;
  return next;
end $$;
revoke all on function public.cleanup_app_operations(uuid,timestamptz,boolean,boolean,boolean) from public,anon,authenticated;
grant execute on function public.cleanup_app_operations(uuid,timestamptz,boolean,boolean,boolean) to service_role;
