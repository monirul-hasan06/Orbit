"use server";
import { redirect } from "next/navigation";
import { access } from "@/lib/guard";
import { deleteTester, removeFiles } from "@/lib/cleanup";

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
<<<<<<< HEAD
    const { error } = await db.from("daily_tasks").upsert({ app_id: id, day_number: day, instruction, question: String(f.get("question") ?? "").trim() || null, answer: String(f.get("answer") ?? "").trim() || null });
=======
    const { error } = await db.from("daily_tasks").upsert({ app_id: id, day_number: day, instruction });
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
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
        const { data: testers, error } = await db.from("testers").select("id,app_id,payment_status,bonus_bdt").eq("app_id", id);
        if (error) throw error;
        const paid = testers.filter((t) => t.payment_status === "paid").reduce((s, t) => s + app.reward_bdt + t.bonus_bdt, 0);
        const saved = await db.from("apps").update({ is_active: false, archived_at: new Date().toISOString(), archived_testers: app.archived_testers + testers.length, archived_paid_bdt: app.archived_paid_bdt + paid }).eq("id", id);
        if (saved.error) throw saved.error;
        await removeFiles(id);
        for (const t of testers) await deleteTester(t);
        message = "Project users purged.";
      }
    } else message = "Unknown action.";
    await log(id, action, message);
  } catch { message = "Some items could not be deleted. Run it again."; }
  back(message);
}
