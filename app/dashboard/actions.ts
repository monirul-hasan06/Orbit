"use server";
import { redirect } from "next/navigation";
<<<<<<< HEAD
import { telegram } from "@/lib/notify";
=======
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
import { adminClient, requireUser } from "@/lib/server";

const text = (f: FormData, k: string, max = 100) => String(f.get(k) ?? "").trim().slice(0, max);
const back = (m: string): never => redirect("/dashboard?msg=" + encodeURIComponent(m));

export async function apply(f: FormData) {
  const user = await requireUser();
  const db = adminClient();
  const { data: app } = await db.from("apps").select("id,invite_code,max_testers").eq("id", text(f, "app_id")).eq("is_active", true).maybeSingle();
  if (!app) back("This test is not open.");
  if (app!.invite_code && app!.invite_code !== text(f, "invite")) back("Wrong invite code.");
  const email = text(f, "email").toLowerCase();
  const phone = text(f, "number");
  if (!/^[^@\s]+@gmail\.com$/.test(email)) back("Enter the Gmail used in your Play Store.");
  if (!/^01\d{9}$/.test(phone)) back("Enter an 11 digit bKash or Nagad number.");
  if (!text(f, "name") || !f.get("consent")) back("Enter your name and accept the terms.");
  const { count } = await db.from("testers").select("id", { count: "exact", head: true }).eq("app_id", app!.id).eq("status", "approved");
  const { error } = await db.from("testers").insert({
    user_id: user.id, app_id: app!.id, full_name: text(f, "name"), email,
    phone_model: text(f, "phone"), android_version: text(f, "android", 20),
    payment_method: text(f, "method") === "nagad" ? "nagad" : "bkash", payment_number: phone,
    status: (count ?? 0) >= app!.max_testers ? "waitlisted" : "pending",
<<<<<<< HEAD
    source_tag: text(f, "source", 80) || null,
    consented_at: new Date().toISOString(),
  });
  if (!error) await telegram("Orbit: new tester application");
=======
    consented_at: new Date().toISOString(),
  });
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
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
<<<<<<< HEAD
  if (!error && type !== "feedback") await telegram(`Orbit ${type} report: ${message.slice(0, 200)}`);
=======
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
  back(error ? "Could not send. Try again." : "Feedback sent.");
}
