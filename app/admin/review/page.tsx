import { access } from "@/lib/guard";
import Lightbox from "./Lightbox";
import { cookies } from "next/headers";
import { tr } from "@/lib/lang";

export default async function Review() {
  const L = tr((await cookies()).get("lang")?.value ?? "en");
  const { db, can } = await access();
  const { data: allApps } = await db.from("apps").select("id");
  const appIds = (allApps ?? []).map((app) => app.id).filter((id) => can("verify_checkins", id));
  if (!appIds.length) return <main className="wrap"><p>{L("No pending check-ins in your assigned apps.")}</p></main>;
  const { data } = await db.from("checkins").select("id,app_id,day_number,note,submission_ref,proof_path,proof_hash,testers!inner(full_name,trashed_at),apps(name)").in("app_id", appIds).eq("status", "pending").is("testers.trashed_at", null).order("created_at").limit(200);
  const rows = data ?? [];
  const items = await Promise.all(rows.map(async (c: any) => {
    const signed = c.proof_path ? await db.storage.from("screenshots").createSignedUrl(c.proof_path, 3600) : null;
    const same = c.proof_hash ? await db.from("checkins").select("id", { count: "exact", head: true }).eq("proof_hash", c.proof_hash).neq("id", c.id) : { count: 0 };
    return { id: c.id, url: signed?.data?.signedUrl ?? "", title: `${c.testers.full_name}, ${c.apps.name}, ${L("day")} ${c.day_number}`, reference: c.submission_ref ?? "", note: c.note ?? "", duplicate: (same.count ?? 0) > 0 };
  }));
  return <Lightbox items={items} />;
}
