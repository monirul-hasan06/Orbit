"use server";
import { redirect } from "next/navigation";
import { access } from "@/lib/guard";
import { email } from "@/lib/notify";

const go = (app: string, msg: string): never => redirect(`/admin?msg=${encodeURIComponent(msg)}${app ? `&app=${encodeURIComponent(app)}` : ""}`);

export async function beginBulkPayout(f: FormData) {
  const { db, can, log } = await access();
  const appId = String(f.get("app_id") ?? ""), ids = f.getAll("tester_ids").map(String).slice(0, 200);
  if (!can("mark_paid", appId)) go("", "No permission.");
  if (!ids.length) go(appId, "Select completed testers first.");
  const { data, error } = await db.from("testers").update({ payment_status: "processing" })
    .eq("app_id", appId).eq("status", "completed").eq("payment_status", "unpaid").in("id", ids).select("id");
  const rows = data ?? [];
  if (error || !rows.length) go(appId, "Could not start this payout.");
  await log(appId, "bulk_payout_processing", String(rows.length));
  redirect(`/admin/payouts?app=${encodeURIComponent(appId)}&ids=${encodeURIComponent(rows.map((x) => x.id).join(","))}`);
}

export async function confirmBulkPayout(f: FormData) {
  const { db, can, log } = await access();
  const appId = String(f.get("app_id") ?? ""), ids = String(f.get("ids") ?? "").split(",").filter(Boolean).slice(0, 200);
  const trx = String(f.get("trx") ?? "").trim().slice(0, 100);
  if (!can("mark_paid", appId)) go("", "No permission.");
  if (!f.get("confirm") || !trx || !ids.length) redirect(`/admin/payouts?app=${appId}&ids=${encodeURIComponent(ids.join(","))}&msg=${encodeURIComponent("Confirm the payout and enter its transaction reference.")}`);
  const { data, error } = await db.from("testers").update({ payment_status: "paid", trx_id: trx, paid_at: new Date().toISOString() })
    .eq("app_id", appId).eq("status", "completed").eq("payment_status", "processing").in("id", ids).select("id,email");
  const rows = data ?? [];
  if (error || !rows.length) redirect(`/admin/payouts?app=${appId}&ids=${encodeURIComponent(ids.join(","))}&msg=${encodeURIComponent("No processing payouts could be marked paid.")}`);
  await log(appId, "bulk_paid", `${rows.length}:${trx}`);
  await Promise.all(rows.map((t) => email(t.email, "Orbit payment sent", `Payment recorded. Transaction reference: ${trx}`)));
  go(appId, `${rows.length} payouts marked paid.`);
}

export async function cancelBulkPayout(f: FormData) {
  const { db, can, log } = await access();
  const appId = String(f.get("app_id") ?? ""), ids = String(f.get("ids") ?? "").split(",").filter(Boolean).slice(0, 200);
  if (!can("mark_paid", appId)) go("", "No permission.");
  const { data, error } = await db.from("testers").update({ payment_status: "unpaid" })
    .eq("app_id", appId).eq("status", "completed").eq("payment_status", "processing").in("id", ids).select("id");
  if (!error) await log(appId, "cancel_bulk_payout", String(data?.length ?? 0));
  go(appId, error ? "Could not cancel payout." : "Processing cancelled; payout details are unlocked.");
}
