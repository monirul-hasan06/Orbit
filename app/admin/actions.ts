"use server";
import { redirect } from "next/navigation";
import { access } from "@/lib/guard";
<<<<<<< HEAD
import { email } from "@/lib/notify";
=======
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
import { dayNumber, dhakaDate } from "@/lib/time";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim().slice(0, 300);
const back = (m: string): never => redirect("/admin?msg=" + encodeURIComponent(m));

export async function createApp(f: FormData) {
  const { db, isSuper, log } = await access();
  const name = str(f, "name"), slug = str(f, "slug").toLowerCase(), link = str(f, "link");
  if (!isSuper) back("Only a super admin can add apps.");
  if (!name || !/^[a-z0-9-]+$/.test(slug) || !str(f, "package")) back("Name, package and a slug (a-z, 0-9, -) are required.");
  if (link && !link.startsWith("https://")) back("The Play link must start with https://");
  const { data, error } = await db.from("apps").insert({ name, slug, package_name: str(f, "package"), play_link: link, reward_bdt: Math.max(0, Number(str(f, "reward")) || 0), invite_code: str(f, "invite") || null }).select("id").single();
  if (error) back("Could not add the app. Is the slug already used?");
  await log(data!.id, "create_app", slug);
  back("App added.");
}

export async function toggleApp(f: FormData) {
  const { db, can, log } = await access();
  const id = str(f, "app_id");
  if (!can("manage_apps", id)) back("No permission.");
  const { error } = await db.from("apps").update({ is_active: str(f, "active") === "true" }).eq("id", id);
  if (!error) await log(id, "toggle_app", id);
  back(error ? "Could not update." : "App updated.");
}

export async function testerAction(f: FormData) {
  const { db, can, log } = await access();
  const action = str(f, "action");
  const { data: t } = await db.from("testers").select("*,apps(required_days,grace_days),checkins(day_number,status)").eq("id", str(f, "tester_id")).single();
  if (!t) back("Tester not found.");
  const perm = action === "pay" ? "mark_paid" : ["excuse", "grace"].includes(action) ? "verify_checkins" : "approve_testers";
  if (!can(perm, t.app_id)) back("No permission.");
  const waiting = ["pending", "waitlisted"].includes(t.status);
  let patch: Record<string, unknown> | null = null;

  if (action === "approve" && waiting) patch = { status: "approved", approved_at: new Date().toISOString() };
  if (action === "waitlist" && t.status === "pending") patch = { status: "waitlisted" };
  if (action === "decline" && waiting) patch = { status: "declined", decline_reason: str(f, "reason"), delete_after: new Date(Date.now() + 86400000).toISOString() };
  if (action === "grace" && t.status === "approved" && t.grace_used < t.apps.grace_days) patch = { grace_used: t.grace_used + 1 };
  if (action === "complete" && t.status === "approved") {
    const done = t.checkins.filter((c: any) => ["verified", "excused"].includes(c.status)).length;
    if (done < t.apps.required_days) back(`Only ${done} of ${t.apps.required_days} days are verified.`);
    patch = { status: "completed" };
  }
  if (action === "pay" && t.status === "completed" && t.payment_status !== "paid") {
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
  const { error } = await db.from("testers").update(patch!).eq("id", t.id).eq("status", t.status).eq("payment_status", t.payment_status);
<<<<<<< HEAD
  if (!error) {
    await log(t.app_id, action, t.id);
    const note = action === "approve" ? "You are approved. Open your Orbit dashboard to start." : action === "decline" ? `Your application was not accepted. ${str(f, "reason")} It will be deleted after 24 hours.` : action === "pay" ? `Payment sent. Transaction ID: ${str(f, "trx")}` : "";
    if (note) await email(t.email, "Orbit update", note);
  }
=======
  if (!error) await log(t.app_id, action, t.id);
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
  back(error ? "Could not save." : "Saved.");
}

export async function review(id: string, status: "verified" | "rejected", reason: string) {
  const { db, can, log } = await access();
<<<<<<< HEAD
  const { data: c } = await db.from("checkins").select("app_id,day_number,testers(email)").eq("id", id).single();
=======
  const { data: c } = await db.from("checkins").select("app_id").eq("id", id).single();
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
  if (!c || !can("verify_checkins", c.app_id) || !["verified", "rejected"].includes(status)) return "No permission.";
  const { error } = await db.from("checkins").update({ status, reject_reason: status === "rejected" ? reason.slice(0, 200) : null }).eq("id", id).eq("status", "pending");
  if (error) return "Could not save.";
  await log(c.app_id, status, id);
<<<<<<< HEAD
  const to = (c.testers as unknown as { email: string } | null)?.email;
  if (status === "rejected" && to) await email(to, "Orbit: screenshot rejected", `Day ${c.day_number} was rejected. ${reason.slice(0, 200)} Upload it again from your dashboard.`);
=======
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
  return "";
}
