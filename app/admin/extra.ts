"use server";
import { redirect } from "next/navigation";
import { access } from "@/lib/guard";
import { isPrimaryAdminEmail } from "@/lib/admin-identity";
import { notifyAppTesters, notifyTesterUpdate } from "@/lib/update-notifications";

export async function ban(f: FormData) {
  const { db, can, log } = await access();
  const { data: t } = await db.from("testers").select("id,app_id,email,payment_number,status").eq("id", String(f.get("tester_id"))).single();
  if (!t || !can("ban", t.app_id)) redirect("/admin?msg=No%20permission.");
  const listed = await db.from("blacklist").insert({ email: t.email, payment_number: t.payment_number, reason: "Banned by admin" });
  const { error } = listed.error ? listed : await db.from("testers").update({ status: "banned", banned_from_status: t.status }).eq("id", t.id);
  if (!error) {
    await log(t.app_id, "ban", t.id);
    await notifyTesterUpdate(db, [t.id], "Account status updated", "Your tester account was disabled. Contact the organiser if you need help.", "status_update");
  }
  redirect("/admin?msg=" + (error ? "Could%20not%20ban." : "Tester%20banned."));
}

export async function unban(f: FormData) {
  const { db, can, log } = await access();
  const id = String(f.get("tester_id"));
  const { data: t } = await db.from("testers").select("id,app_id,banned_from_status,email,payment_number").eq("id", id).eq("status", "banned").maybeSingle();
  if (!t || !can("ban", t.app_id)) redirect("/admin?msg=No%20permission.");
  const status = ["pending", "waitlisted", "approved", "completed", "withdrawn"].includes(t.banned_from_status ?? "") ? t.banned_from_status : "pending";
  const { error } = await db.from("testers").update({ status, banned_from_status: null }).eq("id", id).eq("status", "banned");
  const blacklist = !error ? await db.from("blacklist").delete().eq("email", t.email).eq("payment_number", t.payment_number).eq("reason", "Banned by admin") : { error: null };
  if (!error) {
    await log(t.app_id, "unban", id);
    await notifyTesterUpdate(db, [id], "Account status updated", "Your tester account was restored. Open your dashboard for current details.", "status_update");
  }
  redirect(`/admin?msg=${encodeURIComponent(error ? "Could not unban." : blacklist.error ? "Tester unbanned but blacklist entry remains." : "Tester unbanned.")}`);
}

export async function restoreRemoved(f: FormData) {
  const { db, can, log } = await access();
  const id = String(f.get("tester_id"));
  const { data: t } = await db.from("testers").select("id,app_id").eq("id", id).eq("status", "removed").maybeSingle();
  if (!t || !can("approve_testers", t.app_id)) redirect("/admin?msg=No%20permission.");
  const { error } = await db.from("testers").update({ status: "pending", removed_at: null }).eq("id", id).eq("status", "removed");
  if (!error) {
    await log(t.app_id, "restore_removed", id);
    await notifyTesterUpdate(db, [id], "Tester status updated", "Your test application was restored to pending review.", "status_update");
  }
  redirect(`/admin?msg=${encodeURIComponent(error ? "Could not restore tester." : "Tester restored to pending applications.")}`);
}

export async function announce(f: FormData) {
  const { db, can, log } = await access();
  const id = String(f.get("app_id"));
  const title = String(f.get("title") ?? "").trim().slice(0, 100), body = String(f.get("body") ?? "").trim().slice(0, 500);
  let msg = "No permission.";
  if (can("announcements", id) && title && body) {
    const { error } = await db.from("announcements").insert({ app_id: id, title, body, scheduled_day: Number(f.get("day")) || null });
    msg = error ? "Could not post." : "Announcement posted.";
    if (!error) {
      await log(id, "announce", title);
      await notifyAppTesters(db, id, title, body);
    }
  }
  redirect(`/admin/manage?app=${encodeURIComponent(id)}&msg=${encodeURIComponent(msg)}`);
}

export async function updateAnnouncement(f: FormData) {
  const { db, can, log } = await access();
  const id = String(f.get("app_id")), announcementId = String(f.get("id"));
  if (!can("announcements", id)) redirect("/admin?msg=No%20permission.");
  const title = String(f.get("title") ?? "").trim().slice(0, 100), body = String(f.get("body") ?? "").trim().slice(0, 500);
  if (!title || !body) redirect(`/admin/manage?app=${id}&msg=Enter%20a%20title%20and%20message.`);
  const { error } = await db.from("announcements").update({ title, body, scheduled_day: Number(f.get("day")) || null }).eq("id", announcementId).eq("app_id", id);
  if (!error) {
    await log(id, "update_announcement", announcementId);
    await notifyAppTesters(db, id, title, body);
  }
  redirect(`/admin/manage?app=${id}&msg=${encodeURIComponent(error ? "Could not update announcement." : "Announcement updated.")}`);
}

export async function deleteAnnouncement(f: FormData) {
  const { db, can, log } = await access();
  const id = String(f.get("app_id")), announcementId = String(f.get("id"));
  if (!can("announcements", id)) redirect("/admin?msg=No%20permission.");
  const { error } = await db.from("announcements").delete().eq("id", announcementId).eq("app_id", id);
  if (!error) await log(id, "delete_announcement", announcementId);
  redirect(`/admin/manage?app=${id}&msg=${encodeURIComponent(error ? "Could not delete announcement." : "Announcement deleted.")}`);
}

export async function saveTemplate(f: FormData) {
  const { db, can, log } = await access();
  const appId = String(f.get("app_id")), id = String(f.get("id") ?? "");
  if (!can("announcements", appId)) redirect("/admin?msg=No%20permission.");
  const name = String(f.get("name") ?? "").trim().slice(0, 80), subject = String(f.get("subject") ?? "").trim().slice(0, 150), body = String(f.get("body") ?? "").trim().slice(0, 2000);
  if (!name || !subject || !body) redirect(`/admin/manage?app=${appId}&msg=Complete%20the%20template%20fields.`);
  const { error } = id
    ? await db.from("message_templates").update({ name, subject, body }).eq("id", id).eq("app_id", appId)
    : await db.from("message_templates").insert({ app_id: appId, name, subject, body });
  if (!error) await log(appId, "save_template", name);
  redirect(`/admin/manage?app=${appId}&msg=${encodeURIComponent(error ? "Could not save template." : "Template saved.")}`);
}

export async function deleteTemplate(f: FormData) {
  const { db, can, log } = await access();
  const appId = String(f.get("app_id")), id = String(f.get("id"));
  if (!can("announcements", appId)) redirect("/admin?msg=No%20permission.");
  const { error } = await db.from("message_templates").delete().eq("id", id).eq("app_id", appId);
  if (!error) await log(appId, "delete_template", id);
  redirect(`/admin/manage?app=${appId}&msg=${encodeURIComponent(error ? "Could not delete template." : "Template deleted.")}`);
}

export async function sendTemplate(f: FormData) {
  const { db, can, log } = await access();
  const appId = String(f.get("app_id")), templateId = String(f.get("template_id"));
  if (!can("announcements", appId)) redirect("/admin?msg=No%20permission.");
  const { data: template } = await db.from("message_templates").select("subject,body").eq("id", templateId).eq("app_id", appId).maybeSingle();
  if (!template) redirect(`/admin/manage?app=${appId}&msg=Template%20not%20found.`);
  const ids = f.getAll("tester_ids").map(String);
  if (!ids.length) redirect(`/admin/manage?app=${appId}&msg=Select%20testers%20to%20message.`);
  const { data, error } = await db.from("testers").select("id,email,full_name").eq("app_id", appId).in("id", ids).in("status", ["approved", "completed"]).is("trashed_at", null);
  if (error) redirect(`/admin/manage?app=${appId}&msg=Could%20not%20load%20testers.`);
  const { email } = await import("@/lib/notify");
  const results = await Promise.all((data ?? []).map((t) => email(t.email, template.subject.replaceAll("{{name}}", t.full_name), template.body.replaceAll("{{name}}", t.full_name))));
  const sent = results.filter(Boolean).length;
  await log(appId, "send_template", `${templateId}:${sent}/${results.length}`);
  redirect(`/admin/manage?app=${appId}&msg=${encodeURIComponent(`Email sent to ${sent} of ${results.length} tester(s). Check Resend configuration for failures.`)}`);
}

export async function saveAdmin(f: FormData) {
  const { db, isSuper } = await access();
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  if (!isSuper || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || isPrimaryAdminEmail(email)) redirect("/admin");
  const apps = f.getAll("apps").map(String);
  const { error } = await db.from("admin_users").upsert({ email, app_ids: apps, permissions: Object.fromEntries(f.getAll("perm").map((p) => [String(p), true])), is_active: !!f.get("active"), is_super_admin: false });
  redirect("/admin/team?msg=" + (error ? "Could%20not%20save." : "Saved."));
}

export async function optIn(f: FormData) {
  const { requireUser, adminClient } = await import("@/lib/server");
  const user = await requireUser();
  await adminClient().from("testers").update({ opted_in_at: new Date().toISOString() }).eq("id", String(f.get("tester_id"))).eq("user_id", user.id).eq("status", "approved");
  redirect("/dashboard");
}
