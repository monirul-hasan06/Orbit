"use server";
import { redirect } from "next/navigation";
import { adminClient, requireUser } from "@/lib/server";
import { email } from "@/lib/notify";
import { access } from "@/lib/guard";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim().slice(0, 300);
const go = (path: string, m: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}msg=${encodeURIComponent(m)}`);

export async function withdraw(f: FormData) {
  const user = await requireUser();
  if (!f.get("sure")) go("/dashboard", "Tick the box to confirm.");
  const { error } = await adminClient().from("testers").update({ status: "withdrawn" }).eq("id", s(f, "tester_id")).eq("user_id", user.id).in("status", ["pending", "waitlisted", "approved"]);
  go("/dashboard", error ? "Could not withdraw." : "You have withdrawn.");
}

export async function dispute(f: FormData) {
  const user = await requireUser();
  const db = adminClient();
  const { data: c } = await db.from("checkins").select("id,status,testers!inner(user_id),disputes(status)").eq("id", s(f, "checkin_id")).eq("testers.user_id", user.id).maybeSingle();
  if (!c || c.status !== "rejected" || !s(f, "message") || c.disputes.some((d) => d.status === "open")) go("/dashboard", "A request is already open or not allowed.");
  const { error } = await db.from("disputes").insert({ checkin_id: c!.id, message: s(f, "message") });
  go("/dashboard", error ? "Could not send." : "Re-check requested.");
}

export async function resolveDispute(f: FormData) {
  const { db, can, log } = await access();
  const { data: d } = await db.from("disputes").select("id,checkin_id,checkins(app_id,proof_path)").eq("id", s(f, "id")).single();
  const c = d?.checkins as unknown as { app_id: string; proof_path: string | null } | undefined;
  if (!d || !c || !can("verify_checkins", c.app_id)) go("/admin", "No permission.");
  const reopen = s(f, "decision") === "reopen" && !!c!.proof_path;
  if (reopen) {
    const r = await db.from("checkins").update({ status: "pending", reject_reason: null }).eq("id", d!.checkin_id).eq("status", "rejected");
    if (r.error) go(`/admin/manage?app=${c!.app_id}`, "Could not reopen.");
  }
  await db.from("disputes").update({ status: "closed" }).eq("id", d!.id);
  await log(c!.app_id, reopen ? "dispute_reopen" : "dispute_close", d!.id);
  go(`/admin/manage?app=${c!.app_id}`, reopen ? "Sent back to review." : "Request closed.");
}

export async function bulkApprove(f: FormData) {
  const { db, can, log } = await access();
  const id = s(f, "app_id"), ids = f.getAll("ids").map(String);
  if (!can("approve_testers", id)) go("/admin", "No permission.");
  if (!ids.length) go("/admin", "Tick some testers first.");
  const { data: app, error: appError } = await db.from("apps").select("max_testers").eq("id", id).maybeSingle();
  const { count, error: countError } = await db.from("testers").select("id", { count: "exact", head: true })
    .eq("app_id", id).in("status", ["approved", "completed"]).is("trashed_at", null);
  if (appError || countError) go("/admin", "Could not check tester capacity.");
  if (!app) go("/admin", "App not found.");
  const capacity = Math.max(0, app!.max_testers - (count ?? 0));
  if (!capacity) go("/admin", "This app has reached its tester limit.");
  const { data, error } = await db.from("testers").update({ status: "approved", approved_at: new Date().toISOString() }).eq("app_id", id).in("id", ids.slice(0, capacity)).in("status", ["pending", "waitlisted"]).select("id,email");
  if (!error) {
    await log(id, "bulk_approve", String(data.length));
    await Promise.all(data.map((t) => email(t.email, "Orbit update", "You are approved. Open your Orbit dashboard to start.")));
  }
  go("/admin", error ? "Could not approve." : `${data.length} approved.`);
}

export async function cloneApp(f: FormData) {
  const { db, isSuper, log } = await access();
  const id = s(f, "app_id"), slug = s(f, "slug").toLowerCase(), name = s(f, "name"), pkg = s(f, "package");
  if (!isSuper || !name || !pkg || !/^[a-z0-9-]+$/.test(slug)) go("/admin", "Enter name, package and a valid slug.");
  const { data: a } = await db.from("apps").select("*").eq("id", id).single();
  if (!a) go("/admin", "App not found.");
  const { data, error } = await db.from("apps").insert({ name, slug, package_name: pkg, reward_bdt: a.reward_bdt, required_days: a.required_days, max_testers: a.max_testers, rules: a.rules, grace_days: a.grace_days, miss_limit: a.miss_limit, retention_days: a.retention_days, is_active: false }).select("id").single();
  if (!error) await log(data.id, "clone_app", slug);
  go("/admin", error ? "Could not clone. Is the slug used?" : "Cloned as paused. Resume it when ready.");
}

export async function archive(f: FormData) {
  const { db, can, log } = await access();
  const id = s(f, "app_id");
  if (!can("manage_apps", id)) go("/admin", "No permission.");
  const { error } = await db.from("apps").update({ is_active: false, archived_at: new Date().toISOString() }).eq("id", id);
  if (!error) await log(id, "archive", id);
  go("/admin", error ? "Could not archive." : "Archived.");
}
