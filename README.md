# Orbit

Orbit manages paid Google Play closed tests across multiple apps. Testers apply, opt in through Play, share daily check-in photos through WhatsApp, and are paid after verified testing days. Daily check-ins are Orbit's own rule. Meeting Google's minimum does not guarantee production access.

## Setup

1. Create a Supabase project. For a new database, run `supabase/schema.sql` once in the SQL Editor.
2. For an existing Orbit database, apply any earlier Orbit migrations required by that database version, then run the current `supabase/whole_site.sql`. It adds the WhatsApp destination, saved tester reward terms, WhatsApp check-in references, and cleanup retry fields.
3. Keep Supabase email confirmation on. For local work, set Supabase Authentication > URL Configuration Site URL to `http://localhost:3000` and allow `http://localhost:3000/**`.
4. Create and confirm the primary admin Auth user. Set only `ADMIN_EMAIL=dev.get.in.touch@gmail.com`. This is the sole unrestricted admin identity; add scoped co-admins later from `/admin/team`.
5. Copy `.env.example` to `.env.local` and set the values. Never publish the service role key.
6. Run `npm install`, then `npm run dev`.

Google login is optional. Enable Google under Supabase Authentication > Sign In / Providers and set the OAuth redirect URL to `https://<project-ref>.supabase.co/auth/v1/callback`.

## Install Orbit

Orbit includes a web app manifest, install icons, a service worker, and an install control. Serve it over HTTPS in production (localhost is supported for development). On supported browsers, select **Install Orbit** and accept the browser prompt. On iPhone or iPad, open Orbit in Safari, select Share, then Add to Home Screen.

Offline support is intentionally limited to the offline help page and static app assets. Dashboard, admin, authentication, API responses, screenshots, and account data are never cached for offline use.
Optional Resend messages include Orbit branding and load the logo from the public URL configured in `NEXT_PUBLIC_SITE_URL`; the text-only email body remains available when remote images are blocked.

## Deploy to Vercel

1. Push this repository to a private GitHub repository and import it in Vercel as a Next.js project.
2. Add the variables from `.env.example` to Vercel Project Settings > Environment Variables. Set `NEXT_PUBLIC_SITE_URL=https://orbit-web-field.vercel.app` and `ADMIN_EMAIL=dev.get.in.touch@gmail.com`; do not add co-admin addresses to `ADMIN_EMAIL`. Add `CRON_SECRET` as a strong random value. Keep the Supabase secret key server-only and never prefix it with `NEXT_PUBLIC_`.
3. Deploy to production. In Supabase Authentication > URL Configuration, set the Site URL to `https://orbit-web-field.vercel.app` and add `https://orbit-web-field.vercel.app/auth/callback` to the redirect URLs. Keep `http://localhost:3000/**` for local development. For Google OAuth, the authorized redirect URI in Google remains `https://<project-ref>.supabase.co/auth/v1/callback`.
4. `vercel.json` schedules cleanup once per day at 02:00 UTC (08:00 Dhaka). Hobby Cron Jobs run at most daily. Use either the Vercel schedule or the hourly `pg_cron` schedule below. If switching to hourly `pg_cron`, disable the Vercel cron to avoid duplicate runs. Confirm the first run in Vercel Logs.
5. Add the production environment variables to Preview only when preview deployments should connect to real services. Prefer a separate Supabase project for previews.

Vercel Cron Jobs use the `CRON_SECRET` value as a bearer token for `/api/cron`. See [Vercel Cron Jobs](https://vercel.com/docs/cron-jobs) for current plan limits.

## Scheduled cleanup

Set `CRON_SECRET` to a long random value. To run cleanup hourly instead of using Vercel Cron, enable `pg_cron` and `pg_net`, then schedule the request below with your deployed domain and the same secret. The job removes expired declined applications and 7-day trash, warns/removes testers after the configured consecutive miss limit, sends queued warning emails outside quiet hours when Resend is configured, and deletes legacy screenshot files after each app's retention period.

```sql
select cron.schedule('orbit-cleanup','0 * * * *', $$
  select net.http_get(url:='https://YOUR-DOMAIN/api/cron',
    headers:=jsonb_build_object('Authorization','Bearer YOUR_CRON_SECRET'))
$$);
```

## Backups

Use Supabase-managed daily database backups when available on your plan, or enable Point-in-Time Recovery if the project needs finer restore points. Check the Supabase Dashboard under Database > Backups and test a restore into a separate project. Database backups do not include Storage objects; preserve screenshot files separately only if they must be recoverable. Orbit does not provide a separate backup export service. See [Supabase Database backups](https://supabase.com/docs/guides/platform/backups) for current plan availability and restore steps.

## Security and privacy behavior

- Testers can read only their own tester and check-in records through direct Supabase access. Server actions enforce ownership and admin app permissions for writes.
- New daily check-in photos are shared through WhatsApp and are not stored in Orbit. Orbit stores only the check-in status, note, and selected photo count. Older uploaded screenshots remain in the private bucket and follow the configured retention period.
- A paid tester appears on `/paid-testers` only when both the app's public-list switch and the tester's separate consent are on. The list shows a masked name, app, amount, and paid date only.
- Payout number editing stops when payment is marked processing. Bulk payout has a review and confirmation step; Orbit records an external payment and does not send money.
- Purging an app removes its tester records, related screenshot files, and Auth accounts that have no other tester records and are not admins. The blacklist is retained.
- The missed-day automation and screenshot retention require the cron job above.

## Before using real testers

Use a dummy app and two tester accounts. Check cross-account visibility, application and approval limits, WhatsApp check-in references and review, rejected check-in resubmission, day-share balance and saved reward terms, missed-day warnings and removal, payout processing and confirmation, co-admin permissions, trash restore, purge, and legacy screenshot cleanup. Confirm the cron route runs and test the backup restore procedure separately.
