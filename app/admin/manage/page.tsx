import Link from "next/link";
import { access } from "@/lib/guard";
import { announce } from "../extra";
import { resolveDispute } from "../../batch";
import { deleteApp, manage } from "./actions";
import LoadingButton from "../../LoadingButton";
import { updateApp } from "../actions";
import { updateAnnouncement, deleteAnnouncement, saveTemplate, deleteTemplate, sendTemplate } from "../extra";
import { bulkTrash } from "../../batch";
import Onboarding from "../../Onboarding";
import { cookies } from "next/headers";
import { tr } from "@/lib/lang";

export default async function Manage({ searchParams }: { searchParams: Promise<{ app?: string; msg?: string }> }) {
  const { app: id = "", msg } = await searchParams;
  const L = tr((await cookies()).get("lang")?.value ?? "en");
  const { db, can, inScope } = await access();
  const { data: app } = await db.from("apps").select("*,testers(id,full_name,email,trashed_at,android_version,source_tag,status),feedback(id,type,message,anonymous,testers(full_name)),announcements(id,title,body,scheduled_day),message_templates(id,name,subject,body)").eq("id", id).maybeSingle();
  if (!app || !inScope(id)) return <p className="wrap">{L("App not found.")}</p>;
  const { data: disputes } = await db.from("disputes").select("id,message,checkins!inner(app_id,day_number,testers(full_name))").eq("status", "open").eq("checkins.app_id", id);
  const hidden = (action: string) => <><input type="hidden" name="app_id" value={id} /><input type="hidden" name="action" value={action} /></>;
  return (
    <main className="wrap">
      <Link href="/admin" className="underline">{L("Back to admin")}</Link>
      <h1 className="text-2xl font-bold">{app.name}</h1>
      <Onboarding role="admin" />
      {msg && <p role="status" className="font-semibold">{L(msg.slice(0, 120))}</p>}
      {can("manage_apps", id) && <details className="rounded border p-3"><summary className="font-bold">{L("App settings")}</summary>
        <p className="pt-2 text-sm">{L("Reward and required days are saved on each tester application. Changes here apply to future applicants.")}</p>
        <form action={updateApp} className="grid gap-2 pt-3 md:grid-cols-2"><input type="hidden" name="app_id" value={id} />
          <label>{L("Name")}<input name="name" defaultValue={app.name} required className="input" /></label><label>{L("Slug")}<input name="slug" defaultValue={app.slug} required className="input" /></label>
          <label>{L("Package name")}<input name="package_name" defaultValue={app.package_name} required className="input" /></label><label>{L("Play opt-in link")}<input name="play_link" defaultValue={app.play_link ?? ""} className="input" /></label>
          <label>{L("Required days")}<input name="required_days" type="number" min="1" defaultValue={app.required_days} className="input" /></label><label>{L("Tester limit")}<input name="max_testers" type="number" min="1" defaultValue={app.max_testers} className="input" /></label>
          <label>{L("Reward BDT")}<input name="reward_bdt" type="number" min="0" defaultValue={app.reward_bdt} className="input" /></label><label>{L("Grace days")}<input name="grace_days" type="number" min="0" defaultValue={app.grace_days} className="input" /></label>
          <label>{L("Consecutive missed-day limit")}<input name="miss_limit" type="number" min="1" defaultValue={app.miss_limit} className="input" /></label><label>{L("Legacy screenshot retention days")}<input name="retention_days" type="number" min="1" defaultValue={app.retention_days} className="input" /></label>
          <label className="md:col-span-2">{L("Rules")}<textarea name="rules" defaultValue={app.rules ?? ""} className="input" /></label>
          <label className="flex gap-2"><input type="checkbox" name="show_paid_list" defaultChecked={app.show_paid_list} />{L("Show opted-in payment confirmations publicly")}</label>
          <LoadingButton className="btn md:col-span-2" pendingText={L("Saving…")}>{L("Save settings")}</LoadingButton>
        </form>
      </details>}
      {can("manage_apps", id) && <form action={manage} className="space-y-2">{hidden("task")}
        <input name="day" type="number" min="1" placeholder={L("Day")} className="input" /><input name="task" placeholder={L("Task for that day")} className="input" /><input name="question" placeholder={L("Quiz question (optional)")} className="input" /><input name="answer" placeholder={L("Correct answer")} className="input" /><LoadingButton pendingText={L("Saving…")}>{L("Save task")}</LoadingButton></form>
      }
      {can("announcements", id) && <form action={announce} className="space-y-2"><input type="hidden" name="app_id" value={id} />
        <input name="title" required placeholder={L("Announcement title")} className="input" /><textarea name="body" required placeholder={L("Message")} className="input" /><input name="day" type="number" min="1" placeholder={L("Show from day (optional)")} className="input" /><LoadingButton pendingText={L("Posting…")}>{L("Post announcement")}</LoadingButton></form>
      }
      {can("announcements", id) && <section className="space-y-2"><h2 className="font-bold">{L("Announcements")}</h2>{app.announcements.map((n: any) => <form key={n.id} action={updateAnnouncement} className="grid gap-2 rounded border p-2"><input type="hidden" name="app_id" value={id} /><input type="hidden" name="id" value={n.id} /><input name="title" defaultValue={n.title} className="input" /><textarea name="body" defaultValue={n.body} className="input" /><input name="day" type="number" min="1" defaultValue={n.scheduled_day ?? ""} className="input" /><div className="flex gap-3"><LoadingButton className="underline" pendingText={L("Saving…")}>{L("Save announcement")}</LoadingButton><LoadingButton formAction={deleteAnnouncement} className="text-red-700 underline" pendingText={L("Deleting…")}>{L("Delete")}</LoadingButton></div></form>)}</section>}
      {can("announcements", id) && <section className="space-y-2 rounded border p-3"><h2 className="font-bold">{L("Message templates")}</h2><p>{L("Use {{name}} to insert the tester’s first and last name.")}</p>
        {app.message_templates.map((t: any) => <form key={t.id} action={saveTemplate} className="grid gap-2 border-t py-2"><input type="hidden" name="app_id" value={id} /><input type="hidden" name="id" value={t.id} /><input name="name" defaultValue={t.name} className="input" /><input name="subject" defaultValue={t.subject} className="input" /><textarea name="body" defaultValue={t.body} className="input" /><div className="flex gap-3"><LoadingButton className="underline" pendingText={L("Saving…")}>{L("Save template")}</LoadingButton><LoadingButton formAction={deleteTemplate} className="text-red-700 underline" pendingText={L("Deleting…")}>{L("Delete")}</LoadingButton></div></form>)}
        <form action={saveTemplate} className="grid gap-2 border-t py-2"><input type="hidden" name="app_id" value={id} /><input name="name" required placeholder={L("Template name")} className="input" /><input name="subject" required placeholder={L("Email subject")} className="input" /><textarea name="body" required placeholder={L("Email body")} className="input" /><LoadingButton pendingText={L("Saving…")}>{L("Add template")}</LoadingButton></form>
        {app.message_templates.map((t: any) => <form key={`send-${t.id}`} action={sendTemplate} className="space-y-2 border-t py-2"><input type="hidden" name="app_id" value={id} /><input type="hidden" name="template_id" value={t.id} /><p>{L("Send template to selected active testers")}: {t.name}</p><div className="grid gap-1 sm:grid-cols-2">{app.testers.filter((x: any) => !x.trashed_at && ["approved", "completed"].includes(x.status)).map((x: any) => <label key={x.id} className="flex gap-2"><input type="checkbox" name="tester_ids" value={x.id} />{x.full_name}</label>)}</div><button className="underline">{L("Send")}</button></form>)}
      </section>}
      {can("verify_checkins", id) && <><h2 className="font-bold">{L("Re-check requests")}</h2>
      {disputes?.map((d: any) => <form key={d.id} action={resolveDispute} className="space-y-1"><p>{d.checkins.testers.full_name}, {L("day")} {d.checkins.day_number}: {d.message}</p><input type="hidden" name="id" value={d.id} /><button name="decision" value="reopen" className="mr-3 underline">{L("Review again")}</button><button name="decision" value="close" className="underline">{L("Close")}</button></form>)}</>}
      <h2 className="font-bold">{L("Devices and sources")}</h2>
      {["android_version", "source_tag"].map((k) => <p key={k}>{Object.entries(app.testers.reduce((m: Record<string, number>, t: any) => { const v = k === "source_tag" && t[k]?.startsWith("ref:") ? "referral" : t[k] || "unknown"; m[v] = (m[v] ?? 0) + 1; return m; }, {})).map(([v, n]) => `${k === "source_tag" ? "Source" : "Android"} ${v}: ${n}`).join(", ")}</p>)}
      <h2 className="font-bold">{L("Feedback")}</h2>
      {app.feedback.map((x: any) => <p key={x.id}>{L(x.type === "bug" ? "Bug" : x.type === "crash" ? "Crash" : "Feedback")} {L("from")} {x.anonymous ? L("hidden name") : x.testers?.full_name}: {x.message}</p>)}
      {can("danger_zone", id) && <>
        <section className="space-y-3 rounded-xl border p-4">
          <h2 className="font-bold">{L("Database cleanup")}</h2>
          <p className="text-sm">{L("Remove delivered notifications, admin update notices, and closed disputes older than the selected age. Check-ins and payout history are kept.")}</p>
          <form action={manage} className="space-y-3">
            {hidden("cleanup_operations")}
            <label className="block">{L("Keep records newer than (days)")}<input name="retention_days" type="number" min="30" max="3650" defaultValue="90" required className="input" /></label>
            <label className="flex gap-2"><input type="checkbox" name="notifications" />{L("Delivered notifications")}</label>
            <label className="flex gap-2"><input type="checkbox" name="admin_notifications" />{L("Admin update notices")}</label>
            <label className="flex gap-2"><input type="checkbox" name="disputes" />{L("Closed disputes")}</label>
            <label className="block">{L("Type the app slug to confirm")}<input name="slug" required autoComplete="off" className="input" placeholder={app.slug} /></label>
            <label className="flex gap-2"><input name="confirm" type="checkbox" required />{L("I understand selected old records will be permanently deleted.")}</label>
            <LoadingButton className="btn" pendingText={L("Cleaning…")}>{L("Clean selected records")}</LoadingButton>
          </form>
        </section>
        <h2 className="font-bold">{L("Testers (trash keeps them 7 days)")}</h2>
        <form id={`bulk-trash-${id}`} action={bulkTrash}><input type="hidden" name="app_id" value={id} /><button className="underline">{L("Trash selected testers")}</button></form>
        {app.testers.map((t: any) => <div key={t.id} className="flex justify-between gap-2">{!t.trashed_at && <input type="checkbox" name="tester_ids" value={t.id} form={`bulk-trash-${id}`} aria-label={`${L("Select")} ${t.full_name}`} />}{<form action={manage} className="flex flex-1 justify-between gap-2">{hidden(t.trashed_at ? "restore" : "trash")}<input type="hidden" name="tester_id" value={t.id} /><span>{t.full_name} ({t.email})</span><button className="underline">{L(t.trashed_at ? "Restore" : "Delete")}</button></form>}</div>)}
        <h2 className="font-bold text-red-600">{L("Danger zone (permanent)")}</h2>
        <a className="btn block text-center" href={`/api/export?app=${id}`}>{L("Download summary")}</a>
        {[["clear", "Clear stored legacy screenshots"], ["purge", "Purge project users"]].map(([a, label]) => <form key={a} action={manage} className="space-y-2">{hidden(a)}<input name="slug" required placeholder={`${L("Type")} ${app.slug}`} className="input" /><button className="w-full rounded-lg bg-red-700 py-3 font-semibold text-white">{L(label)}</button></form>)}
        <section className="space-y-3 rounded-xl border border-red-300 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/40">
          <h3 className="font-bold text-red-800 dark:text-red-200">{L("Delete this app permanently")}</h3>
          <p className="text-sm">{L("This removes the app, tester records, related feedback, and screenshots. Download the summary first. Tester accounts used by another app are kept.")}</p>
          <form action={deleteApp} className="space-y-2">
            <input type="hidden" name="app_id" value={id} />
            <label className="field-label">{L("Type the app slug to confirm")}<input name="slug" required autoComplete="off" className="input" placeholder={app.slug} /></label>
            <label className="check-row"><input name="confirm" type="checkbox" required />{L("I understand this permanently deletes this app and its data.")}</label>
            <LoadingButton className="btn w-full bg-red-700 hover:bg-red-800 dark:bg-red-700" pendingText={L("Deleting app…")}>{L("Delete app permanently")}</LoadingButton>
          </form>
        </section>
      </>}
    </main>
  );
}
