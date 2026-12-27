"use server";
import { redirect } from "next/navigation";
import { access } from "@/lib/guard";

export async function ban(f: FormData) {
  const { db, can, log } = await access();
  const { data: t } = await db.from("testers").select("id,app_id,email,payment_number").eq("id", String(f.get("tester_id"))).single();
  if (!t || !can("ban", t.app_id)) redirect("/admin?msg=No%20permission.");
  const listed = await db.from("blacklist").insert({ email: t.email, payment_number: t.payment_number, reason: "Banned by admin" });
  const { error } = listed.error ? listed : await db.from("testers").update({ status: "banned" }).eq("id", t.id);
  if (!error) await log(t.app_id, "ban", t.id);
  redirect("/admin?msg=" + (error ? "Could%20not%20ban." : "Tester%20banned."));
}

export async function announce(f: FormData) {
  const { db, can, log } = await access();
  const id = String(f.get("app_id"));
  const title = String(f.get("title") ?? "").trim().slice(0, 100), body = String(f.get("body") ?? "").trim().slice(0, 500);
  let msg = "No permission.";
  if (can("announcements", id) && title && body) {
    const { error } = await db.from("announcements").insert({ app_id: id, title, body, scheduled_day: Number(f.get("day")) || null });
    msg = error ? "Could not post." : "Announcement posted.";
    if (!error) await log(id, "announce", title);
  }
  redirect(`/admin/manage?app=${encodeURIComponent(id)}&msg=${encodeURIComponent(msg)}`);
}

export async function saveAdmin(f: FormData) {
  const { db, isSuper } = await access();
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  if (!isSuper || !email.includes("@")) redirect("/admin");
  const apps = f.getAll("apps").map(String);
  const { error } = await db.from("admin_users").upsert({ email, app_ids: apps.length ? apps : null, permissions: Object.fromEntries(f.getAll("perm").map((p) => [String(p), true])), is_active: !!f.get("active") });
  redirect("/admin/team?msg=" + (error ? "Could%20not%20save." : "Saved."));
}

export async function optIn(f: FormData) {
  const { requireUser, adminClient } = await import("@/lib/server");
  const user = await requireUser();
  await adminClient().from("testers").update({ opted_in_at: new Date().toISOString() }).eq("id", String(f.get("tester_id"))).eq("user_id", user.id).eq("status", "approved");
  redirect("/dashboard");
}
