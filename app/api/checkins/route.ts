import { NextResponse } from "next/server";
import { notifyAdmins } from "@/lib/update-notifications";
import { adminClient, serverClient } from "@/lib/server";
import { dayNumber, dhakaDate } from "@/lib/time";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const { data: auth } = await (await serverClient()).auth.getUser();
  if (!auth.user) return fail("Log in again.", 401);
  const f = await req.formData();
  const photoCount = Number(f.get("photo_count"));
  if (!Number.isInteger(photoCount) || photoCount < 1 || photoCount > 10) return fail("Select between 1 and 10 photos.");
  const submissionRef = String(f.get("submission_ref") ?? "").toUpperCase();
  if (!/^[A-F0-9]{16}$/.test(submissionRef)) return fail("Invalid check-in reference.");

  const db = adminClient();
  const { data: t } = await db.from("testers").select("id,app_id,full_name,approved_at,grace_used,reward_days_total,apps(is_active)")
    .eq("id", String(f.get("tester_id"))).eq("user_id", auth.user.id).eq("status", "approved").is("trashed_at", null).maybeSingle();
  if (!t?.approved_at) return fail("You are not an active tester.", 403);
  const app = t.apps as unknown as { is_active: boolean };
  const requiredDays = t.reward_days_total;
  const today = dayNumber(t.approved_at);
  const day = Number(f.get("day"));
  if (!Number.isInteger(day) || day < 1) return fail("Invalid test day.");
  const { data: old } = await db.from("checkins").select("id,status,submission_ref").eq("tester_id", t.id).eq("day_number", day).maybeSingle();
  if (old?.submission_ref === submissionRef) return NextResponse.json({ ok: true, reference: submissionRef });
  const redo = old?.status === "rejected";
  if (!redo && (old || day !== today || day > requiredDays + t.grace_used)) return fail("This day is closed or already submitted.");
  if (!app.is_active) return fail("This test is paused.");

  const { data: quiz } = await db.from("daily_tasks").select("answer").eq("app_id", t.app_id).eq("day_number", day).maybeSingle();
  if (quiz?.answer && String(f.get("answer") ?? "").trim().toLowerCase() !== quiz.answer.trim().toLowerCase()) return fail("Wrong quiz answer. Check the app and try again.");
  const values = { submission_ref: submissionRef, proof_path: null, proof_hash: null, note: `WhatsApp photos: ${photoCount}. ${String(f.get("note") ?? "").slice(0, 430)}`.slice(0, 500), status: "pending", reject_reason: null };
  const { error } = redo
    ? await db.from("checkins").update(values).eq("id", old!.id)
    : await db.from("checkins").insert({ ...values, tester_id: t.id, app_id: t.app_id, day_number: day, checkin_date: dhakaDate() });
  if (error) return fail("Could not save. Try again.", 500);
  await notifyAdmins(db, t.app_id, "New check-in submitted", `${t.full_name} submitted day ${day} for review.`);
  return NextResponse.json({ ok: true });
}
