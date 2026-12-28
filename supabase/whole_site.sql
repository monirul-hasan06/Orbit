-- Apply once to an existing Orbit database after the previous Orbit migrations.
create table if not exists public.site_settings(id int primary key check(id=1), whatsapp_number text, updated_at timestamptz not null default now());
alter table public.site_settings enable row level security;
grant all on public.site_settings to service_role;
alter table public.testers add column if not exists reward_total_bdt integer;
alter table public.testers add column if not exists reward_days_total integer;
alter table public.testers add column if not exists payout_requested_at timestamptz;
alter table public.testers add column if not exists cleanup_attempted_at timestamptz;
update public.testers t set reward_total_bdt=a.reward_bdt,reward_days_total=a.required_days from public.apps a where a.id=t.app_id and (t.reward_total_bdt is null or t.reward_days_total is null);
alter table public.testers alter column reward_total_bdt set default 0;
alter table public.testers alter column reward_total_bdt set not null;
alter table public.testers alter column reward_days_total set default 14;
alter table public.testers alter column reward_days_total set not null;
alter table public.checkins add column if not exists submission_ref text;
create unique index if not exists checkins_submission_ref_idx on public.checkins(submission_ref) where submission_ref is not null;
alter table public.testers add column if not exists public_paid_opt_in boolean not null default false;
alter table public.testers add column if not exists removed_at timestamptz;
alter table public.testers add column if not exists banned_from_status text;
alter table public.testers drop constraint if exists testers_status_check;
alter table public.testers add constraint testers_status_check
  check (status in ('pending','approved','waitlisted','declined','completed','banned','withdrawn','removed'));

create table if not exists public.tester_notifications(
  id uuid primary key default gen_random_uuid(),
  tester_id uuid not null references public.testers on delete cascade,
  kind text not null,
  reference_day int not null,
  title text not null,
  body text not null,
  email_sent_at timestamptz,
  email_claimed_at timestamptz,
  created_at timestamptz not null default now(),
  unique(tester_id,kind,reference_day)
);
alter table public.tester_notifications add column if not exists email_claimed_at timestamptz;
create table if not exists public.admin_notifications(
  id uuid primary key default gen_random_uuid(),
  app_id uuid references public.apps on delete cascade,
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists tester_notifications_tester_created_idx on public.tester_notifications(tester_id,created_at desc);
create index if not exists admin_notifications_app_created_idx on public.admin_notifications(app_id,created_at desc);
create table if not exists public.tester_preferences(
  user_id uuid primary key references auth.users on delete cascade,
  quiet_hours_enabled boolean not null default false,
  quiet_start time not null default '22:00',
  quiet_end time not null default '08:00',
  updated_at timestamptz not null default now()
);
create table if not exists public.message_templates(
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.apps on delete cascade,
  name text not null,
  subject text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.auth_cleanup_queue(
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.auth_cleanup_queue add column if not exists last_checked_at timestamptz;
create index if not exists auth_cleanup_queue_retry_idx on public.auth_cleanup_queue(last_checked_at,created_at);
alter table public.disputes add column if not exists created_at timestamptz not null default now();
alter table public.disputes add column if not exists closed_at timestamptz;
alter table public.tester_notifications enable row level security;
alter table public.admin_notifications enable row level security;
alter table public.tester_preferences enable row level security;
alter table public.message_templates enable row level security;
alter table public.auth_cleanup_queue enable row level security;
grant all on public.tester_notifications, public.tester_preferences, public.message_templates, public.auth_cleanup_queue to service_role;
grant all on public.admin_notifications to service_role;
grant select on public.tester_notifications, public.tester_preferences to authenticated;
drop policy if exists own_notifications on public.tester_notifications;
create policy own_notifications on public.tester_notifications for select to authenticated
  using(tester_id in(select id from public.testers where user_id=auth.uid()));
drop policy if exists own_preferences on public.tester_preferences;
create policy own_preferences on public.tester_preferences for select to authenticated using(user_id=auth.uid());

create or replace function public.approve_testers_atomic(p_app_id uuid, p_tester_ids uuid[])
returns table(id uuid, email text) language plpgsql security definer set search_path=public as $$
declare slots integer; max_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_app_id::text, 0));
  select a.max_testers into max_count from public.apps a where a.id=p_app_id;
  if max_count is null then return; end if;
  select greatest(0, max_count-count(*)) into slots from public.testers
    where app_id=p_app_id and status in ('approved','completed') and trashed_at is null;
  return query with candidates as (
    select t.id from public.testers t where t.app_id=p_app_id and t.id=any(p_tester_ids)
      and t.status in ('pending','waitlisted') and t.trashed_at is null
    order by t.created_at,t.id limit slots for update
  ) update public.testers t set status='approved',approved_at=now() from candidates c
    where t.id=c.id returning t.id,t.email;
end $$;
revoke all on function public.approve_testers_atomic(uuid,uuid[]) from public,anon,authenticated;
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
revoke all on function public.purge_app_testers_atomic(uuid) from public,anon,authenticated;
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

create index if not exists tester_notifications_unsent_idx on public.tester_notifications(created_at) where email_sent_at is null;
create index if not exists tester_retention_idx on public.testers(app_id,status,trashed_at);
