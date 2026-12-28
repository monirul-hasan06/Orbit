import { NextResponse } from "next/server";
import { access } from "@/lib/guard";

const cell = (v: unknown) => `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("app") ?? "";
  const { db, can } = await access();
  if (!can("mark_paid", id)) return new NextResponse("Forbidden", { status: 403 });
  const { data, error } = await db.from("testers").select("full_name,payment_method,payment_number,reward_total_bdt,bonus_bdt,payment_status,trx_id,paid_at").eq("app_id", id).eq("status", "completed");
  if (error) return new NextResponse("Export failed", { status: 500 });
  const rows = [["name", "method", "number", "amount", "status", "trx", "paid_at"], ...data.map((t) => [t.full_name, t.payment_method, t.payment_number, t.reward_total_bdt + t.bonus_bdt, t.payment_status, t.trx_id, t.paid_at])];
  return new NextResponse(rows.map((r) => r.map(cell).join(",")).join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="payouts.csv"', "Cache-Control": "private, no-store" } });
}
