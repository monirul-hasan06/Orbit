<<<<<<< HEAD
# Orbit
Included: tester side, admin apps, approvals, screenshot review, excused and grace days, completion, payment, Gmail list.
Added: rules page, opt-in confirmation, announcements, ban and blacklist, search and filter, payout totals and CSV, co-admins. Updating an existing database: run `supabase/phase2.sql` once. Also added: withdraw, re-check requests, bulk approve, clone, archive, trusted and milestone badges, install to home screen. Final update: run `supabase/final.sql` once on an existing database. Added Bangla for the tester dashboard, referral, leaderboard, daily quiz, device and source summary, saved note draft, maintenance notice. Not built: Bangla for admin and other pages, side-by-side comparison, late-pattern and risk flags, onboarding tour, quiet hours, auto retention cleanup, automatic backups, bulk pay and delete, message templates, two-step payout lock.
=======
# Tester Portal (Phase 1, part 4)
Included: tester side, admin apps, approvals, screenshot review, excused and grace days, completion, payment, Gmail list.
Still missing: Play opt-in confirmation box, FAQ and privacy pages, Bangla toggle, and all Phase 2 and 3 features.
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea

## Setup
1. Create a Supabase project. In SQL Editor run `supabase/schema.sql` once.
2. Authentication: keep **Confirm email ON** (admin access depends on it). Set Site URL to `http://localhost:3000` and add redirect URL `http://localhost:3000/**` (add your live domain later).
3. For Google login, enable the Google provider with your OAuth client ID and secret.
4. Create your admin user under Authentication > Users (auto confirm), with a new strong password.
5. Copy `.env.example` to `.env.local` and fill it in. `ADMIN_EMAILS` is your admin email. Never share the service role key.
6. `npm install`, then `npm run dev`.

## Updating from part 1
Run `supabase/part2.sql` once (new installs only need `schema.sql`). Copy your `.env.local` into this folder.

## Test data (you can now use the admin page instead)
```sql
insert into apps(name,slug,package_name,reward_bdt) values('Test App','test-app','com.example.test',300);
-- apply from the dashboard, then approve yourself:
update testers set status='approved', approved_at=now() where email='your-tester@gmail.com';
```

## Go live and auto delete
1. Push to a private GitHub repo, import it in Vercel and add every variable from `.env.example`. `CRON_SECRET` is a long random string.
2. In Supabase set Site URL and redirect URLs to the live domain.
3. Enable the `pg_cron` and `pg_net` extensions, then run (replace both placeholders):
```sql
select cron.schedule('cleanup','0 * * * *', $$
  select net.http_get(url:='https://YOUR-DOMAIN/api/cron',
    headers:=jsonb_build_object('Authorization','Bearer YOUR_CRON_SECRET'))
$$);
```
Declined applications are removed within about an hour after their 24 hours end.

## Test before real testers
Use a dummy app: apply, approve, upload, review, decline one account, trash and restore, clear, download, purge. Check that the Storage folder is empty.
