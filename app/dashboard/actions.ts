"use server";
import { redirect } from "next/navigation";
import { telegram } from "@/lib/notify";
import { adminClient, requireUser } from "@/lib/server";
import { notifyAdmins } from "@/lib/update-notifications";

const text = (f: FormData, k: string, max = 100) => String(f.get(k) ?? "").trim().slice(0, max);
const back = (m: string): never => redirect("/dashboard?msg=" + encodeURIComponent(m));

export async function apply(f: FormData) {
  const user = await requireUser();
  const db = adminClient();
  const { data: app } = await db.from("apps").select("id,invite_code,max_testers,reward_bdt,required_days").eq("id", text(f, "app_id")).eq("is_active", true).maybeSingle();
  if (!app) back("This test is not open.");
  if (app!.invite_code && app!.invite_code !== text(f, "invite")) back("Wrong invite code.");
  const email = text(f, "email").toLowerCase();
  const phone = text(f, "number");
  if (!/^[^@\s]+@gmail\.com$/.test(email)) back("Enter the Gmail used in your Play Store.");
  if (!/^01\d{9}$/.test(phone)) back("Enter an 11 digit bKash or Nagad number.");
  if (!text(f, "name") || !f.get("consent")) back("Enter your name and accept the terms.");
  const sourceInput = text(f, "source", 80);
  let sourceTag = sourceInput && !sourceInput.startsWith("ref:") ? sourceInput : null;
  if (sourceInput.startsWith("ref:")) {
    const referrerId = sourceInput.slice(4);
    if (/^[0-9a-f-]{36}$/i.test(referrerId)) {
      const { data: referrer } = await db.from("testers").select("id,user_id").eq("id", referrerId).eq("app_id", app!.id).in("status", ["approved", "completed"]).maybeSingle();
      if (referrer && referrer.user_id !== user.id) sourceTag = `ref:${referrer.id}`;
    }
  }
  const { count } = await db.from("testers").select("id", { count: "exact", head: true }).eq("app_id", app!.id).eq("status", "approved");
  const { error } = await db.from("testers").insert({
    user_id: user.id, app_id: app!.id, full_name: text(f, "name"), email,
    reward_total_bdt: app!.reward_bdt, reward_days_total: app!.required_days,
    phone_model: text(f, "phone"), android_version: text(f, "android", 20),
    payment_method: text(f, "method") === "nagad" ? "nagad" : "bkash", payment_number: phone,
    public_paid_opt_in: !!f.get("public_paid_opt_in"),
    status: (count ?? 0) >= app!.max_testers ? "waitlisted" : "pending",
    source_tag: sourceTag,
    consented_at: new Date().toISOString(),
  });
  if (!error) {
    await telegram("Orbit: new tester application");
    await notifyAdmins(db, app!.id, "New tester application", `${text(f, "name")} submitted an application.`);
  }
  back(error ? (error.code === "23505" ? "You have already applied with this account or Gmail." : "Could not apply. Try again.") : "Application sent.");
}

export async function sendFeedback(f: FormData) {
  const user = await requireUser();
  const db = adminClient();
  const { data: t } = await db.from("testers").select("id,app_id").eq("id", text(f, "tester_id")).eq("user_id", user.id).eq("status", "approved").maybeSingle();
  const message = text(f, "message", 1000);
  if (!t || !message) back("Write a message first.");
  const type = ["bug", "crash"].includes(text(f, "type")) ? text(f, "type") : "feedback";
  const { error } = await db.from("feedback").insert({ tester_id: t!.id, app_id: t!.app_id, type, message, anonymous: !!f.get("anonymous") });
  if (!error) await notifyAdmins(db, t!.app_id, `New ${type}`, message);
  if (!error && type !== "feedback") await telegram(`Orbit ${type} report: ${message.slice(0, 200)}`);
  back(error ? "Could not send. Try again." : "Feedback sent.");
}

export async function updatePaymentDetails(f: FormData) {
  const user = await requireUser();
  const db = adminClient();
  const id = text(f, "tester_id");
  const number = text(f, "number");
  const method = text(f, "method");
  if (!/^01\d{9}$/.test(number) || !["bkash", "nagad"].includes(method)) back("Enter valid payout details.");
  const { data, error } = await db.from("testers").update({ payment_number: number, payment_method: method })
    .eq("id", id).eq("user_id", user.id).eq("payment_status", "unpaid").select("id").maybeSingle();
  if (!error && data) {
    const { data: tester } = await db.from("testers").select("app_id").eq("id", id).maybeSingle();
    if (tester) await notifyAdmins(db, tester.app_id, "Payout details updated", "A tester updated their payout details.");
  }
  back(error || !data ? "Payout details are locked or could not be saved." : "Payout details updated.");
}

export async function requestBalancePayout(f: FormData) {
  const user = await requireUser();
  const db = adminClient();
  const id = text(f, "tester_id");
  const { data: t, error } = await db.from("testers").select("id,app_id,status,payment_status,payout_requested_at,reward_days_total,checkins(day_number,status)")
    .eq("id", id).eq("user_id", user.id).is("trashed_at", null).maybeSingle();
  if (error || !t) return back("This payout request is not available.");
  if (!["approved", "completed"].includes(t.status) || t.payment_status !== "unpaid") back("This payout request is not available.");
  if (t.payout_requested_at) back("Your payout has already been requested.");
  const earned = new Set(t.checkins.filter((c: any) => c.day_number >= 1 && c.day_number <= t.reward_days_total && ["verified", "excused"].includes(c.status)).map((c: any) => c.day_number));
  if (earned.size < t.reward_days_total) back("Complete the full task before requesting your balance.");
  const { data: updated, error: updateError } = await db.from("testers").update({ payout_requested_at: new Date().toISOString() })
    .eq("id", t.id).eq("user_id", user.id).in("status", ["approved", "completed"]).eq("payment_status", "unpaid").is("payout_requested_at", null).select("id").maybeSingle();
  if (!updateError && updated) await notifyAdmins(db, t.app_id, "Payout requested", "A tester requested their earned balance payout.");
  back(updateError ? "Could not request payout. Try again." : updated ? "Payout requested. The admin will review it." : "Your payout request was already received.");
}

export async function savePreferences(f: FormData) {
  const user = await requireUser();
  const enabled = !!f.get("quiet_hours_enabled");
  const start = text(f, "quiet_start", 5), end = text(f, "quiet_end", 5);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(end)) back("Enter valid quiet-hour times.");
  const { error } = await adminClient().from("tester_preferences").upsert({ user_id: user.id, quiet_hours_enabled: enabled, quiet_start: start, quiet_end: end, updated_at: new Date().toISOString() });
  back(error ? "Could not save preferences." : "Preferences saved.");
}

export async function updatePublicPaidConsent(f: FormData) {
  const user = await requireUser();
  const id = text(f, "tester_id");
  const { data, error } = await adminClient().from("testers").update({ public_paid_opt_in: !!f.get("public_paid_opt_in") })
    .eq("id", id).eq("user_id", user.id).select("id").maybeSingle();
  if (!error && data) {
    const db = adminClient();
    const { data: tester } = await db.from("testers").select("app_id").eq("id", id).maybeSingle();
    if (tester) await notifyAdmins(db, tester.app_id, "Tester listing preference updated", "A tester changed their public paid listing preference.");
  }
  back(error || !data ? "Could not update public listing consent." : "Public listing preference saved.");
}
