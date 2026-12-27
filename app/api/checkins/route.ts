import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { adminClient, serverClient } from "@/lib/server";
<<<<<<< HEAD
import { telegram } from "@/lib/notify";
=======
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
import { dayNumber, dhakaDate } from "@/lib/time";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const { data: auth } = await (await serverClient()).auth.getUser();
  if (!auth.user) return fail("Log in again.", 401);
  if (Number(req.headers.get("content-length")) > 1_200_000) return fail("Image is too large.", 413);
  const f = await req.formData();
  const file = f.get("file");
  if (!(file instanceof File) || file.size > 1_048_576) return fail("Choose an image under 1 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP") return fail("Use Chrome on Android to upload.");

  const db = adminClient();
  const { data: t } = await db.from("testers").select("id,app_id,approved_at,grace_used,apps(required_days,is_active)")
    .eq("id", String(f.get("tester_id"))).eq("user_id", auth.user.id).eq("status", "approved").is("trashed_at", null).maybeSingle();
  if (!t?.approved_at) return fail("You are not an active tester.", 403);
  const app = t.apps as unknown as { required_days: number; is_active: boolean };
  const today = dayNumber(t.approved_at);
  const day = Number(f.get("day"));
  const { data: old } = await db.from("checkins").select("id,status,proof_path").eq("tester_id", t.id).eq("day_number", day).maybeSingle();
  const redo = old?.status === "rejected";
  if (!redo && (old || day !== today || day > app.required_days + t.grace_used)) return fail("This day is closed or already submitted.");
  if (!app.is_active) return fail("This test is paused.");

<<<<<<< HEAD
  const { data: quiz } = await db.from("daily_tasks").select("answer").eq("app_id", t.app_id).eq("day_number", day).maybeSingle();
  if (quiz?.answer && String(f.get("answer") ?? "").trim().toLowerCase() !== quiz.answer.trim().toLowerCase()) return fail("Wrong quiz answer. Check the app and try again.");
=======
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
  const hash = createHash("sha256").update(bytes).digest("hex");
  const path = `${t.app_id}/${t.id}/${day}-${Date.now()}.webp`;
  const store = db.storage.from("screenshots");
  const up = await store.upload(path, bytes, { contentType: "image/webp" });
  if (up.error) return fail("Upload failed. Try again.", 500);
  const values = { proof_path: path, proof_hash: hash, note: String(f.get("note") ?? "").slice(0, 500), status: "pending", reject_reason: null };
  const { error } = redo
    ? await db.from("checkins").update(values).eq("id", old!.id)
    : await db.from("checkins").insert({ ...values, tester_id: t.id, app_id: t.app_id, day_number: day, checkin_date: dhakaDate() });
  if (error) { await store.remove([path]); return fail("Could not save. Try again.", 500); }
  if (old?.proof_path) await store.remove([old.proof_path]);
<<<<<<< HEAD
  const same = await db.from("checkins").select("id", { count: "exact", head: true }).eq("proof_hash", hash);
  if ((same.count ?? 0) > 1) await telegram("Orbit: duplicate screenshot submitted");
=======
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
  return NextResponse.json({ ok: true });
}
