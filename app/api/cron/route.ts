import { NextResponse } from "next/server";
import { adminClient } from "@/lib/server";
import { deleteTester } from "@/lib/cleanup";
import { email } from "@/lib/notify";
import { dayNumber, dhakaDate } from "@/lib/time";
import { isPrimaryAdminEmail } from "@/lib/admin-identity";

export const dynamic = "force-dynamic";

function inQuietHours(enabled: boolean, start: string, end: string) {
  if (!enabled) return false;
  const now = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  const toMinutes = (s: string) => { const [h, m] = s.slice(0, 5).split(":").map(Number); return h * 60 + m; };
  const n = toMinutes(now), a = toMinutes(start), b = toMinutes(end);
  return a <= b ? n >= a && n < b : n >= a || n < b;
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new NextResponse("Forbidden", { status: 403 });
  const db = adminClient();
  const now = new Date().toISOString();
  const week = new Date(Date.now() - 7 * 86400000).toISOString();
  const retryBefore = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const [expiredDeclined, expiredTrash] = await Promise.all([
    db.from("testers").select("id,app_id,user_id,status").eq("status", "declined").lte("delete_after", now)
      .or(`cleanup_attempted_at.is.null,cleanup_attempted_at.lt.${retryBefore}`).order("cleanup_attempted_at", { ascending: true, nullsFirst: true }).order("created_at").limit(50),
    db.from("testers").select("id,app_id,user_id,status").lte("trashed_at", week)
      .or(`cleanup_attempted_at.is.null,cleanup_attempted_at.lt.${retryBefore}`).order("cleanup_attempted_at", { ascending: true, nullsFirst: true }).order("created_at").limit(50),
  ]);
  const expiredById = new Map<string, { id: string; app_id: string; user_id: string | null; status: string }>();
  for (const t of [...(expiredDeclined.data ?? []), ...(expiredTrash.data ?? [])]) expiredById.set(t.id, t);
  const expired = [...expiredById.values()];
  let deleted = 0, failed = expiredDeclined.error || expiredTrash.error ? 1 : 0, warned = 0, removed = 0, screenshots = 0;
  for (const t of expired ?? []) {
    try {
      await deleteTester(t, true); deleted++;
    } catch {
      failed++;
      await db.from("testers").update({ cleanup_attempted_at: now }).eq("id", t.id);
    }
  }
  const { data: queuedUsers, error: queueError } = await db.from("auth_cleanup_queue").select("user_id").order("last_checked_at", { ascending: true, nullsFirst: true }).order("created_at").limit(100);
  if (queueError) failed++;
  for (const row of queuedUsers ?? []) {
    try {
      const { count, error } = await db.from("testers").select("id", { count: "exact", head: true }).eq("user_id", row.user_id);
      if (error) throw error;
      if (count) {
        await db.from("auth_cleanup_queue").update({ last_checked_at: now }).eq("user_id", row.user_id);
        continue;
      }
      const { data: authUser, error: authLookupError } = await db.auth.admin.getUserById(row.user_id);
      if (authLookupError && authLookupError.code !== "user_not_found") throw authLookupError;
      const userEmail = authUser.user?.email?.toLowerCase();
      if (userEmail && !isPrimaryAdminEmail(userEmail)) {
        const { data: admin, error: adminError } = await db.from("admin_users").select("email").eq("email", userEmail).maybeSingle();
        if (adminError) throw adminError;
        if (!admin) {
          const { error: authError } = await db.auth.admin.deleteUser(row.user_id);
          if (authError && authError.code !== "user_not_found") throw authError;
        }
      }
      await db.from("auth_cleanup_queue").delete().eq("user_id", row.user_id);
    } catch {
      failed++;
      await db.from("auth_cleanup_queue").update({ last_checked_at: now }).eq("user_id", row.user_id);
    }
  }

  let afterId = "";
  for (;;) {
    const { data: active, error: activeError } = await db.from("testers")
      .select("id,user_id,email,full_name,app_id,status,approved_at,grace_used,reward_days_total,checkins(day_number,status),apps(name,miss_limit,is_active)")
      .eq("status", "approved").is("trashed_at", null).not("approved_at", "is", null)
      .order("id").limit(500).gt("id", afterId || "00000000-0000-0000-0000-000000000000");
    if (activeError) { failed++; break; }
    if (active?.length) afterId = active[active.length - 1].id;
    for (const t of active ?? []) {
    try {
      if (!(t.apps as any).is_active) continue;
      const today = dayNumber(t.approved_at!);
      const lastClosed = Math.min(today - 1, t.reward_days_total + t.grace_used);
      if (lastClosed < 1) continue;
      const present = new Set(t.checkins.filter((c: { status: string }) => c.status !== "rejected").map((c: { day_number: number }) => c.day_number));
      let streak = 0;
      while (lastClosed - streak > 0 && !present.has(lastClosed - streak)) streak++;
      if (!streak) continue;
      const startDay = lastClosed - streak + 1;
      const title = "You missed a daily check-in";
      const body = `You missed a daily check-in. Your current consecutive missed-day count is ${streak}.`;
      const notification = await db.from("tester_notifications").upsert({ tester_id: t.id, kind: "missed_day", reference_day: startDay, title, body }, { onConflict: "tester_id,kind,reference_day", ignoreDuplicates: true }).select("id").maybeSingle();
      if (notification.error) { failed++; continue; }
      if (streak >= (t.apps as any).miss_limit) {
        const changed = await db.from("testers").update({ status: "removed", removed_at: now }).eq("id", t.id).eq("status", "approved").select("id");
        if (changed.error) { failed++; continue; }
        if (changed.data?.length) {
          removed++;
          await db.from("tester_notifications").upsert({ tester_id: t.id, kind: "missed_removed", reference_day: startDay, title: "Removed from this test", body: `You missed ${streak} consecutive days and were removed from ${(t.apps as any).name}. Contact the organiser if you think this is a mistake.` }, { onConflict: "tester_id,kind,reference_day", ignoreDuplicates: true });
        }
      }
      if (notification.data) warned++;
    } catch { failed++; }
    }
    if ((active?.length ?? 0) < 500) break;
  }

  // Send queued warnings only outside each tester's Asia/Dhaka quiet hours.
  const { data: queued } = await db.from("tester_notifications").select("id,tester_id,title,body,testers(user_id,email)").is("email_sent_at", null).order("created_at").limit(100);
  for (const n of queued ?? []) {
    const tester = n.testers as unknown as { user_id: string | null; email: string } | null;
    if (!tester) continue;
    const { data: pref } = tester.user_id ? await db.from("tester_preferences").select("quiet_hours_enabled,quiet_start,quiet_end").eq("user_id", tester.user_id).maybeSingle() : { data: null };
    if (inQuietHours(!!pref?.quiet_hours_enabled, pref?.quiet_start ?? "22:00", pref?.quiet_end ?? "08:00")) continue;
    const staleClaim = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const claim = await db.from("tester_notifications").update({ email_claimed_at: now }).eq("id", n.id).is("email_sent_at", null).or(`email_claimed_at.is.null,email_claimed_at.lt.${staleClaim}`).select("id").maybeSingle();
    if (claim.error || !claim.data) continue;
    const sent = await email(tester.email, `Orbit: ${n.title}`, n.body);
    await db.from("tester_notifications").update({ email_sent_at: sent ? new Date().toISOString() : null, email_claimed_at: null }).eq("id", n.id).is("email_sent_at", null);
  }

  const { data: apps, error: appsError } = await db.from("apps").select("id,retention_days");
  if (appsError) failed++;
  const store = db.storage.from("screenshots");
  for (const app of apps ?? []) {
    const cutoff = dhakaDate(new Date(Date.now() - app.retention_days * 86400000));
    const { data: old, error } = await db.from("checkins").select("id,proof_path").eq("app_id", app.id).neq("status", "pending").not("proof_path", "is", null).lt("checkin_date", cutoff).limit(100);
    if (error) { failed++; continue; }
    const paths = (old ?? []).map((x) => x.proof_path).filter((x): x is string => !!x);
    if (!paths.length) continue;
    const removedFiles = await store.remove(paths);
    if (removedFiles.error) { failed++; continue; }
    const { error: cleared } = await db.from("checkins").update({ proof_path: null, proof_hash: null }).in("id", (old ?? []).map((x) => x.id));
    if (cleared) failed++; else screenshots += paths.length;
  }
  return NextResponse.json({ deleted, failed, warned, removed, screenshots });
}
