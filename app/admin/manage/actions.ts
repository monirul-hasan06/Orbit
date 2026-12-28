"use server";
import { redirect } from "next/navigation";
import { access } from "@/lib/guard";
import { removeFiles } from "@/lib/cleanup";

export async function manage(f: FormData) {
  const { db, can, log } = await access();
  const id = String(f.get("app_id")), action = String(f.get("action"));
  const back = (m: string): never => redirect(`/admin/manage?app=${encodeURIComponent(id)}&msg=${encodeURIComponent(m)}`);
  if (!can(action === "task" ? "manage_apps" : "danger_zone", id)) back("No permission.");
  const { data: app } = await db.from("apps").select("*").eq("id", id).single();
  if (!app) back("App not found.");

  if (action === "task") {
    const day = Number(f.get("day")), instruction = String(f.get("task") ?? "").trim().slice(0, 300);
    if (!Number.isInteger(day) || day < 1 || !instruction) back("Enter a day and a task.");
    const { error } = await db.from("daily_tasks").upsert({ app_id: id, day_number: day, instruction, question: String(f.get("question") ?? "").trim() || null, answer: String(f.get("answer") ?? "").trim() || null });
    back(error ? "Could not save." : "Task saved.");
  }
  if (action === "trash" || action === "restore") {
    const { error } = await db.from("testers").update({ trashed_at: action === "trash" ? new Date().toISOString() : null }).eq("id", String(f.get("tester_id"))).eq("app_id", id);
    if (!error) await log(id, action, String(f.get("tester_id")));
    back(error ? "Could not save." : "Done.");
  }
  if (f.get("slug") !== app.slug) back("Type the app slug exactly to confirm.");
  let message = "";
  try {
    if (action === "clear") {
      const pending = await db.from("checkins").select("id", { count: "exact", head: true }).eq("app_id", id).eq("status", "pending").not("proof_path", "is", null);
      if (pending.error || pending.count !== 0) message = "Review all pending screenshots first.";
      else {
        await removeFiles(id);
        const { error } = await db.from("checkins").update({ proof_path: null }).eq("app_id", id);
        if (error) throw error;
        message = "Screenshots cleared.";
      }
    } else if (action === "purge") {
      const recent = await db.from("activity_logs").select("id").eq("app_id", id).eq("action", "export").gte("created_at", new Date(Date.now() - 3600000).toISOString()).limit(1);
      if (!recent.data?.length) message = "Download the summary first (within the last hour).";
      else {
        await removeFiles(id);
        const { data, error } = await db.rpc("purge_app_testers_atomic", { p_app_id: id });
        if (error) throw error;
        message = `${data?.length ?? 0} project users purged. Auth accounts without other tester records will be cleaned by the next cron run.`;
      }
    } else if (action === "cleanup_operations") {
      const days = Number(f.get("retention_days"));
      const notifications = f.get("notifications") === "on", disputes = f.get("disputes") === "on", adminNotifications = f.get("admin_notifications") === "on";
      if (f.get("confirm") !== "on" || (!notifications && !disputes && !adminNotifications) || !Number.isInteger(days) || days < 30 || days > 3650) back("Select cleanup records, confirm, and choose a retention age of 30 to 3650 days.");
      const before = new Date(Date.now() - days * 86400000).toISOString();
      const { data, error } = await db.rpc("cleanup_app_operations", { p_app_id: id, p_before: before, p_notifications: notifications, p_disputes: disputes, p_admin_notifications: adminNotifications });
      if (error) throw error;
      const result = data?.[0] ?? { notifications_deleted: 0, disputes_deleted: 0, admin_notifications_deleted: 0 };
      message = `Removed ${result.notifications_deleted} delivered tester notification(s), ${result.disputes_deleted} closed dispute(s), and ${result.admin_notifications_deleted} admin notice(s) older than ${days} days.`;
    } else message = "Unknown action.";
    await log(id, action, message);
  } catch { message = "Some items could not be deleted. Run it again."; }
  back(message);
}

export async function deleteApp(f: FormData) {
  const { db, can, log } = await access();
  const id = String(f.get("app_id") ?? "");
  const back = (message: string): never => redirect(`/admin/manage?app=${encodeURIComponent(id)}&msg=${encodeURIComponent(message)}`);
  if (!can("danger_zone", id)) back("No permission.");

  const { data: app, error: appError } = await db.from("apps").select("id,slug,name").eq("id", id).maybeSingle();
  if (appError || !app) return back("App not found.");
  if (String(f.get("slug") ?? "") !== app.slug || f.get("confirm") !== "on") return back("Type the app slug and tick the confirmation box.");

  const recent = await db.from("activity_logs").select("id").eq("app_id", id).eq("action", "export")
    .gte("created_at", new Date(Date.now() - 3600000).toISOString()).limit(1);
  if (recent.error || !recent.data?.length) return back("Download the summary first (within the last hour).");

  try {
    const paused = await db.from("apps").update({ is_active: false }).eq("id", id);
    if (paused.error) throw paused.error;
    await removeFiles(id);
    const purged = await db.rpc("purge_app_testers_atomic", { p_app_id: id });
    if (purged.error) throw purged.error;
    await log(id, "delete_app", app.slug);
    const deleted = await db.from("apps").delete().eq("id", id).eq("slug", app.slug).select("id").maybeSingle();
    if (deleted.error) throw deleted.error;
    if (!deleted.data) throw new Error("App row was not deleted");
  } catch (error) {
    console.error("Admin app deletion failed", error instanceof Error ? error.message : "Unknown error");
    back("App deletion did not finish. It is paused; review the error and try again.");
  }
  redirect(`/admin?msg=${encodeURIComponent(`${app.name} was deleted. Orphaned tester accounts will be cleaned by the next cron run.`)}`);
}
