import { NextResponse } from "next/server";
import { access } from "@/lib/guard";

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("app") ?? "";
  const { db, can, log } = await access();
  if (!can("danger_zone", id)) return new NextResponse("Forbidden", { status: 403 });
  const app = await db.from("apps").select("*").eq("id", id).single();
  const testers = await db.from("testers").select("*,checkins(*)").eq("app_id", id);
  const feedback = await db.from("feedback").select("*").eq("app_id", id);
  if (app.error || testers.error || feedback.error) return new NextResponse("Export failed", { status: 500 });
  await log(id, "export", id);
  return NextResponse.json({ app: app.data, testers: testers.data, feedback: feedback.data }, { headers: { "Content-Disposition": `attachment; filename="${app.data.slug}-summary.json"`, "Cache-Control": "private, no-store" } });
}
