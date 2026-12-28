"use server";
import { redirect } from "next/navigation";
import { access } from "@/lib/guard";
import { email } from "@/lib/notify";
import { dayNumber, dhakaDate } from "@/lib/time";
import { notifyTesterUpdate } from "@/lib/update-notifications";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim().slice(0, 300);
const back = (m: string): never => redirect("/admin?msg=" + encodeURIComponent(m));

export async function saveWhatsAppNumber(f: FormData) {
  const { db, isSuper } = await access();
  if (!isSuper) back("Only the primary admin can update the WhatsApp number.");
  const raw = String(f.get("whatsapp") ?? "").trim();
  const number = raw.replace(/[+\s()-]/g, "");
  if (number && !/^\d{8,15}$/.test(number)) back("Enter a WhatsApp number with country code, using 8 to 15 digits.");
  const { error } = await db.from("site_settings").upsert({ id: 1, whatsapp_number: number || null, updated_at: new Date().toISOString() });
  if (error) back("Could not save the WhatsApp number. Apply the database migration first.");
  back("WhatsApp number saved.");
}

export async function createApp(f: FormData) {
  const { db, isSuper, log } = await access();
  const name = str(f, "name"), slug = str(f, "slug").toLowerCase(), link = str(f, "link");
  if (!isSuper) back("Only a super admin can add apps.");
  if (!name || !/^[a-z0-9-]+$/.test(slug) || !str(f, "package")) back("Name, package and a slug (a-z, 0-9, -) are required.");
  if (link && !link.startsWith("https://")) back("The Play link must start with https://");
  const { data, error } = await db.from("apps").insert({ name, slug, package_name: str(f, "package"), play_link: link, reward_bdt: Math.max(0, Number(str(f, "reward")) || 0), invite_code: str(f, "invite") || null }).select("id").single();
  if (error) {
    console.error("Admin app creation failed", { code: error.code, message: error.message });
    if (error.code === "23505") back("That app slug is already in use. Choose a different slug.");
    back("Could not add the app. Check the database migration and try again.");
  }
  await log(data!.id, "create_app", slug);
  back("App added.");
}

export async function toggleApp(f: FormData) {
  const { db, can, log } = await access();
  const id = str(f, "app_id");
  if (!can("manage_apps", id)) back("No permission.");
  const active = str(f, "active") === "true";
  const { error } = await db.from("apps").update({ is_active: active }).eq("id", id);
  if (!error) {
    await log(id, "toggle_app", id);
    const { notifyAppTesters } = await import("@/lib/update-notifications");
    await notifyAppTesters(db, id, active ? "Test resumed" : "Test paused", active ? "The test has resumed. Open your dashboard for current instructions." : "The test is paused. Check your dashboard for updates.");
  }
  back(error ? "Could not update." : "App updated.");
}

export async function testerAction(f: FormData) {
  const { db, can, log } = await access();
  const action = str(f, "action");
  const { data: t } = await db.from("testers").select("*,apps(required_days,grace_days,max_testers),checkins(day_number,status)").eq("id", str(f, "tester_id")).single();
  if (!t) back("Tester not found.");
  const perm = ["pay", "processing", "cancel_processing"].includes(action) ? "mark_paid" : ["excuse", "grace"].includes(action) ? "verify_checkins" : "approve_testers";
  if (!can(perm, t.app_id)) back("No permission.");
  const waiting = ["pending", "waitlisted"].includes(t.status);
  let patch: Record<string, unknown> | null = null;

  if (action === "approve" && waiting) {
    const { data, error } = await db.rpc("approve_testers_atomic", { p_app_id: t.app_id, p_tester_ids: [t.id] });
    if (error) back("Could not approve tester.");
    if (!data?.length) back("This app has reached its tester limit or the application changed.");
    await log(t.app_id, "approve", t.id);
    await notifyTesterUpdate(db, [t.id], "Application approved", "Your application was approved. Open your dashboard to see the test details.", "status_update", false);
    await email(t.email, "Orbit update", "You are approved. Open your Orbit dashboard to start.");
    back("Tester approved.");
  }
  if (action === "waitlist" && t.status === "pending") patch = { status: "waitlisted" };
  if (action === "decline" && waiting) patch = { status: "declined", decline_reason: str(f, "reason"), delete_after: new Date(Date.now() + 86400000).toISOString() };
  if (action === "grace" && t.status === "approved" && t.grace_used < t.apps.grace_days) patch = { grace_used: t.grace_used + 1 };
  if (action === "complete" && t.status === "approved") {
    if (!t.opted_in_at) back("Confirm Google Play opt-in before completing this tester.");
    const required = t.reward_days_total ?? t.apps.required_days;
    const done = new Set(t.checkins.filter((c: any) => c.day_number >= 1 && c.day_number <= required && ["verified", "excused"].includes(c.status)).map((c: any) => c.day_number)).size;
    if (done < required) back(`Only ${done} of ${required} days are verified.`);
    patch = { status: "completed" };
  }
  if (action === "processing" && t.status === "completed" && t.payment_status === "unpaid") {
    patch = { payment_status: "processing" };
  }
  if (action === "cancel_processing" && t.status === "completed" && t.payment_status === "processing") {
    patch = { payment_status: "unpaid" };
  }
  if (action === "pay" && t.status === "completed" && t.payment_status === "processing") {
    if (!str(f, "trx")) back("Enter the transaction ID.");
    patch = { payment_status: "paid", trx_id: str(f, "trx"), paid_at: new Date().toISOString() };
  }
  if (action === "excuse" && t.status === "approved") {
    const day = Number(str(f, "day"));
    if (!Number.isInteger(day) || day < 1 || day > dayNumber(t.approved_at)) back("Enter a day up to today.");
    const date = dhakaDate(new Date(Date.parse(t.approved_at) + (day - 1) * 86400000));
    const old = t.checkins.find((c: any) => c.day_number === day);
    const { error } = old
      ? await db.from("checkins").update({ status: "excused", reject_reason: null }).eq("tester_id", t.id).eq("day_number", day)
      : await db.from("checkins").insert({ tester_id: t.id, app_id: t.app_id, day_number: day, checkin_date: date, status: "excused" });
    if (error) back("Could not excuse that day.");
    await log(t.app_id, `excuse_day_${day}`, t.id);
    back("Day excused.");
  }
  if (!patch) back("That action is not allowed now.");
  const { data: changed, error } = await db.from("testers").update(patch!).eq("id", t.id).eq("status", t.status).eq("payment_status", t.payment_status).select("id").maybeSingle();
  if (!error && changed) {
    await log(t.app_id, action, t.id);
    const note = action === "decline" ? `Your application was not accepted. ${str(f, "reason")} It will be deleted after 24 hours.` : action === "pay" ? `Payment sent. Transaction ID: ${str(f, "trx")}` : "";
    const title = action === "decline" ? "Application update" : action === "pay" ? "Payment update" : "Test status update";
    const body = note || ({ waitlist: "Your application is now waitlisted.", grace: "An extra grace day was added to your test.", complete: "Your test was marked complete.", processing: "Your payout is being reviewed.", cancel_processing: "Your payout review was cancelled." } as Record<string, string>)[action] || "Your test details were updated. Open your dashboard for details.";
    await notifyTesterUpdate(db, [t.id], title, body, "status_update", !note);
    if (note) await email(t.email, "Orbit update", note);
  }
  back(error ? "Could not save." : changed ? "Saved." : "This tester changed before the action finished. Refresh and try again.");
}

export async function updateApp(f: FormData) {
  const { db, can, log } = await access();
  const id = str(f, "app_id");
  if (!can("manage_apps", id)) back("No permission.");
  const name = str(f, "name"), slug = str(f, "slug").toLowerCase(), packageName = str(f, "package_name");
  const days = Number(str(f, "required_days")), max = Number(str(f, "max_testers"));
  const reward = Number(str(f, "reward_bdt")), grace = Number(str(f, "grace_days"));
  const misses = Number(str(f, "miss_limit")), retention = Number(str(f, "retention_days"));
  const link = str(f, "play_link");
  if (!name || !/^[a-z0-9-]+$/.test(slug) || !packageName || !Number.isInteger(days) || days < 1 || !Number.isInteger(max) || max < 1 || !Number.isInteger(reward) || reward < 0 || !Number.isInteger(grace) || grace < 0 || !Number.isInteger(misses) || misses < 1 || !Number.isInteger(retention) || retention < 1 || (link && !/^https:\/\//.test(link))) back("Check the app settings and try again.");
  const { error } = await db.from("apps").update({ name, slug, package_name: packageName, required_days: days, max_testers: max, reward_bdt: reward, grace_days: grace, miss_limit: misses, retention_days: retention, rules: str(f, "rules"), play_link: link || null, show_paid_list: !!f.get("show_paid_list") }).eq("id", id);
  if (!error) {
    await log(id, "update_app", slug);
    const { notifyAppTesters } = await import("@/lib/update-notifications");
    await notifyAppTesters(db, id, "Test information updated", "The test settings or instructions have changed. Open your dashboard to review the latest details.");
  }
  redirect(`/admin/manage?app=${id}&msg=${encodeURIComponent(error ? "Could not update app settings." : "App settings saved.")}`);
}

export async function review(id: string, status: "verified" | "rejected", reason: string) {
  const { db, can, log } = await access();
  const { data: c } = await db.from("checkins").select("app_id,day_number,submission_ref,testers(id,email)").eq("id", id).single();
  if (!c || !can("verify_checkins", c.app_id) || !["verified", "rejected"].includes(status)) return "No permission.";
  const { data: updated, error } = await db.from("checkins").update({ status, reject_reason: status === "rejected" ? reason.slice(0, 200) : null }).eq("id", id).eq("status", "pending").select("id").maybeSingle();
  if (error) return "Could not save.";
  if (!updated) return "This check-in was already reviewed. Refresh the queue.";
  await log(c.app_id, status, id);
  const testerId = (c.testers as unknown as { id?: string } | null)?.id;
  if (testerId) await notifyTesterUpdate(db, [testerId], status === "verified" ? "Check-in approved" : "Check-in needs another look", status === "verified" ? `Day ${c.day_number} was approved.` : `Day ${c.day_number} was rejected. ${reason.slice(0, 200)}`, "checkin_update", status !== "rejected");
  const to = (c.testers as unknown as { email: string } | null)?.email;
  if (status === "rejected" && to) await email(to, "Orbit: check-in needs another look", `Day ${c.day_number} was rejected. ${reason.slice(0, 200)} Resend your photos through WhatsApp from your dashboard. ${c.submission_ref ? `Previous reference: ${c.submission_ref}.` : ""}`);
  return "";
}
