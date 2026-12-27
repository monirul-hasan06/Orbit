create table apps(id uuid primary key default gen_random_uuid(), name text not null, slug text unique not null, package_name text not null, play_link text, version text, required_days int not null default 14, reward_bdt int not null default 0, invite_code text, max_testers int not null default 20, is_active boolean not null default true, show_paid_list boolean not null default false, rules text, grace_days int not null default 1, miss_limit int not null default 3, retention_days int not null default 21, archived_at timestamptz, archived_testers int not null default 0, archived_paid_bdt int not null default 0, created_at timestamptz not null default now());

<<<<<<< HEAD
create table testers(id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade, app_id uuid not null references apps on delete cascade, full_name text not null, email text not null, phone_model text, android_version text, payment_method text not null check(payment_method in('bkash','nagad')), payment_number text not null, status text not null default 'pending' check(status in('pending','approved','waitlisted','declined','completed','banned','withdrawn')), payment_status text not null default 'unpaid' check(payment_status in('unpaid','processing','paid')), trusted boolean not null default false, strikes int not null default 0, grace_used int not null default 0, bonus_bdt int not null default 0, trx_id text, paid_at timestamptz, source_tag text, consented_at timestamptz not null, approved_at timestamptz, opted_in_at timestamptz, decline_reason text, delete_after timestamptz, trashed_at timestamptz, created_at timestamptz not null default now(), unique(app_id,email), unique(app_id,user_id));
=======
create table testers(id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade, app_id uuid not null references apps on delete cascade, full_name text not null, email text not null, phone_model text, android_version text, payment_method text not null check(payment_method in('bkash','nagad')), payment_number text not null, status text not null default 'pending' check(status in('pending','approved','waitlisted','declined','completed','banned','withdrawn')), payment_status text not null default 'unpaid' check(payment_status in('unpaid','processing','paid')), trusted boolean not null default false, strikes int not null default 0, grace_used int not null default 0, bonus_bdt int not null default 0, trx_id text, paid_at timestamptz, source_tag text, consented_at timestamptz not null, approved_at timestamptz, decline_reason text, delete_after timestamptz, trashed_at timestamptz, created_at timestamptz not null default now(), unique(app_id,email), unique(app_id,user_id));
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
create table tester_notes(tester_id uuid primary key references testers on delete cascade, note text not null);
create table checkins(id uuid primary key default gen_random_uuid(), tester_id uuid not null references testers on delete cascade, app_id uuid not null references apps on delete cascade, day_number int not null, checkin_date date not null, proof_path text, proof_hash text, note text, status text not null default 'pending' check(status in('pending','verified','rejected','excused')), reject_reason text, created_at timestamptz not null default now(), unique(tester_id,checkin_date));
create table feedback(id uuid primary key default gen_random_uuid(), tester_id uuid references testers on delete cascade, app_id uuid not null references apps on delete cascade, type text not null default 'feedback' check(type in('feedback','bug','crash')), message text not null, anonymous boolean not null default false, status text not null default 'open', reply text, created_at timestamptz not null default now());
create table announcements(id uuid primary key default gen_random_uuid(), app_id uuid not null references apps on delete cascade, title text not null, body text not null, scheduled_day int, is_active boolean not null default true);
<<<<<<< HEAD
create table daily_tasks(app_id uuid references apps on delete cascade, day_number int, instruction text not null, question text, answer text, primary key(app_id,day_number));
=======
create table daily_tasks(app_id uuid references apps on delete cascade, day_number int, instruction text not null, primary key(app_id,day_number));
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
create table change_log(id uuid primary key default gen_random_uuid(), app_id uuid not null references apps on delete cascade, version text, change text not null, feedback_id uuid references feedback on delete set null, created_at timestamptz not null default now());
create table disputes(id uuid primary key default gen_random_uuid(), checkin_id uuid not null references checkins on delete cascade, message text not null, status text not null default 'open');
create table blacklist(id uuid primary key default gen_random_uuid(), email text, payment_number text, reason text, created_at timestamptz not null default now());
create table admin_users(email text primary key check(email=lower(email)), is_super_admin boolean not null default false, app_ids uuid[], permissions jsonb not null default '{}', is_active boolean not null default true);
create table activity_logs(id bigint generated always as identity primary key, admin_email text not null, app_id uuid references apps on delete set null, action text not null, target text, details jsonb, created_at timestamptz not null default now());

-- RLS on everything. No write policies: all writes go through server routes.
do $$ declare t text; begin
  foreach t in array array['apps','testers','tester_notes','checkins','feedback','announcements','daily_tasks','change_log','disputes','blacklist','admin_users','activity_logs'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;
grant select on testers, checkins to authenticated;
create policy own_tester on testers for select to authenticated using(user_id=auth.uid() and trashed_at is null);
create policy own_checkins on checkins for select to authenticated using(tester_id in(select id from testers where user_id=auth.uid()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('screenshots','screenshots',false,1048576,array['image/webp']);
