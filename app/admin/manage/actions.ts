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
      const pending = await db.from("checkins").select("id", { count: "exact", head: true }).eq("app_id", id).eq("status", "pending");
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
    } else message = "Unknown action.";
    await log(id, action, message);
  } catch { message = "Some items could not be deleted. Run it again."; }
  back(message);
}
