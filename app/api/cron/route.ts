import { NextResponse } from "next/server";
import { adminClient } from "@/lib/server";
import { deleteTester } from "@/lib/cleanup";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new NextResponse("Forbidden", { status: 403 });
  const db = adminClient();
  const now = new Date().toISOString();
  const week = new Date(Date.now() - 7 * 86400000).toISOString();
  const { data } = await db.from("testers").select("id,app_id,user_id,status").or(`and(status.eq.declined,delete_after.lte."${now}"),trashed_at.lte."${week}"`).limit(50);
  let deleted = 0, failed = 0;
  const supers = (process.env.ADMIN_EMAILS ?? "").toLowerCase().split(",").map((e) => e.trim());
  for (const t of data ?? []) {
    try {
      await deleteTester(t); deleted++;
      if (t.status !== "declined" || !t.user_id) continue;
      const other = await db.from("testers").select("id", { count: "exact", head: true }).eq("user_id", t.user_id);
      const u = await db.auth.admin.getUserById(t.user_id);
      const email = u.data.user?.email?.toLowerCase();
      if (other.error || other.count !== 0 || !email || supers.includes(email)) continue;
      const admin = await db.from("admin_users").select("email").eq("email", email).maybeSingle();
      if (!admin.error && !admin.data) await db.auth.admin.deleteUser(t.user_id);
    } catch { failed++; }
  }
  return NextResponse.json({ deleted, failed });
}
