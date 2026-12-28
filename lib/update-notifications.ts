import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function notifyTesterUpdate(
  db: SupabaseClient,
  testerIds: string[],
  title: string,
  body: string,
  kind = "app_update",
  sendEmail = true,
) {
  if (!testerIds.length) return;
  const referenceDay = Math.floor(Date.now() / 1000);
  await db.from("tester_notifications").insert(testerIds.map((tester_id) => ({
    tester_id, kind, reference_day: referenceDay, title: title.slice(0, 100), body: body.slice(0, 500),
    email_sent_at: sendEmail ? null : new Date().toISOString(),
  })));
}

export async function notifyAdmins(db: SupabaseClient, appId: string, title: string, body: string) {
  await db.from("admin_notifications").insert({ app_id: appId, title: title.slice(0, 100), body: body.slice(0, 500) });
}

export async function notifyAppTesters(db: SupabaseClient, appId: string, title: string, body: string) {
  const { data } = await db.from("testers").select("id").eq("app_id", appId)
    .in("status", ["approved", "completed"]).is("trashed_at", null);
  await notifyTesterUpdate(db, (data ?? []).map((row) => row.id), title, body);
}
