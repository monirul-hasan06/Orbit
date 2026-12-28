import Link from "next/link";
import { access } from "@/lib/guard";
import { dayNumber } from "@/lib/time";
import { createApp, testerAction, toggleApp, saveWhatsAppNumber } from "./actions";
import { ban, unban, restoreRemoved } from "./extra";
import { archive, bulkApprove, cloneApp } from "../batch";
import CopyButton from "./CopyButton";
import { beginBulkPayout } from "./payouts";
import Onboarding from "../Onboarding";
import { cookies } from "next/headers";
import { tr } from "@/lib/lang";
import LoadingButton from "../LoadingButton";

export default async function Admin({ searchParams }: { searchParams: Promise<{ msg?: string; q?: string; status?: string }> }) {
  const { db, isSuper, can } = await access();
  const lang = (await cookies()).get("lang")?.value ?? "en";
  const L = tr(lang);
  const { msg, q = "", status = "" } = await searchParams;
  const { data: black } = await db.from("blacklist").select("email,payment_number");
  const { data: settings } = await db.from("site_settings").select("whatsapp_number").eq("id", 1).maybeSingle();
  const { data } = await db.from("apps").select("*,testers(*,checkins(day_number,status))").order("created_at", { ascending: false });
  // Admins can always see every app in the dashboard. `can()` still gates
  // app-specific actions for co-admins according to their assigned scope.
  const apps = data ?? [];
  const appIds = apps.map((a) => a.id);
  const { data: updateAlerts } = appIds.length
    ? await db.from("admin_notifications").select("id,app_id,title,body,created_at").in("app_id", appIds).order("created_at", { ascending: false }).limit(25)
    : { data: [] };
  const Act = ({ id, action, label, field }: { id: string; action: string; label: string; field?: string }) => (
    <form action={testerAction} className="flex gap-1">
      <input type="hidden" name="tester_id" value={id} /><input type="hidden" name="action" value={action} />
      {field && <input name={field} placeholder={L(field)} className="w-28 rounded border bg-transparent px-2" />}
      <LoadingButton className="rounded border px-3 py-1" pendingText={L("Saving…")}>{label}</LoadingButton>
    </form>
  );

  return (
    <main className="wrap">
      <header className="panel flex flex-wrap items-center justify-between gap-4">
        <div><h1 className="text-2xl font-bold">{L("Admin")}</h1></div>
        <form action="/auth/signout" method="post"><LoadingButton className="btn" pendingText={L("Signing out…")}>{L("Log out")}</LoadingButton></form>
      </header>
      <Onboarding role="admin" />
      <Link href="/admin/review" className="underline">{L("Review check-ins")}</Link>
      <Link href="/paid-testers" className="ml-4 underline">{L("Public paid testers page")}</Link>
      {!!updateAlerts?.length && <section aria-label={L("Recent updates")} className="panel space-y-2"><h2 className="font-bold">{L("Recent updates")}</h2>{updateAlerts.map((n) => <article key={n.id} className="rounded border p-2"><b>{L(n.title)}</b><p>{L(n.body)}</p><time className="text-xs opacity-70">{new Date(n.created_at).toLocaleString(lang === "bn" ? "bn-BD" : "en-US", { timeZone: "Asia/Dhaka" })}</time></article>)}</section>}
      {msg && <p role="status" className="font-semibold">{L(msg.slice(0, 120))}</p>}
      {isSuper && <Link href="/admin/team" className="block underline">{L("Co-admins")}</Link>}
      {isSuper && <details className="panel"><summary className="font-semibold">{L("WhatsApp check-in number")}</summary><form action={saveWhatsAppNumber} className="flex flex-wrap items-end gap-2 pt-2"><label>{L("International number, digits only with country code")}<input name="whatsapp" inputMode="tel" placeholder="8801XXXXXXXXX" defaultValue={settings?.whatsapp_number ?? ""} className="input" /></label><LoadingButton className="btn" pendingText={L("Saving…")}>{L("Save WhatsApp number")}</LoadingButton></form></details>}
      <form className="flex flex-wrap gap-2"><input name="q" defaultValue={q} placeholder={L("Search name, Gmail or number")} className="rounded border bg-transparent px-2 py-1" />
        <select name="status" defaultValue={status} className="rounded border bg-transparent">{["", "pending", "waitlisted", "approved", "completed", "declined", "banned", "withdrawn", "removed"].map((s) => <option key={s} value={s}>{L(s || "all")}</option>)}</select>
        <button className="rounded border px-3">{L("Filter")}</button></form>
      {isSuper ? <details className="panel"><summary className="font-semibold">{L("Add an app")}</summary>
        <form action={createApp} className="grid max-w-2xl gap-3 pt-4 sm:grid-cols-2">
          <label className="field-label">{L("Name")}<input name="name" required maxLength={300} className="input" placeholder={L("Name")} /></label>
          <label className="field-label">{L("Slug")}<input name="slug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" title={L("Use lowercase letters, numbers, and hyphens.")} className="input" placeholder="learn-c" /></label>
          <label className="field-label">{L("Package name")}<input name="package" required maxLength={300} pattern="[A-Za-z0-9._]+" title={L("Enter the Android package name.")} className="input" placeholder="com.example.learnc" /></label>
          <label className="field-label">{L("Play opt-in link")}<input name="link" type="url" pattern="https://.*" className="input" placeholder="https://play.google.com/..." /></label>
          <label className="field-label">{L("Reward BDT")}<input name="reward" type="number" min="0" defaultValue="0" className="input" /></label>
          <label className="field-label">{L("Invite code (optional)")}<input name="invite" maxLength={300} className="input" /></label>
          <p className="text-sm text-slate-600 dark:text-slate-300 sm:col-span-2">{L("Required days and tester limits can be adjusted after creating the app.")}</p>
          <LoadingButton className="btn sm:col-span-2" pendingText={L("Adding app…")}>{L("Add an app")}</LoadingButton>
        </form></details> : <p className="notice">{L("Only the primary admin can add apps. Co-admins can manage existing apps when granted permission.")}</p>}
      {apps.map((a) => {
        const testers = a.testers.filter((t: any) => !t.trashed_at);
        const active = testers.filter((t: any) => ["approved", "completed"].includes(t.status));
        const optedTesters = active.filter((t: any) => !!t.opted_in_at);
        const opted = optedTesters.length;
        const continuous = optedTesters.filter((t: any) => Date.now() - Date.parse(t.opted_in_at) >= a.required_days * 86400000).length;
        const longest = optedTesters.reduce((n: number, t: any) => Math.max(n, dayNumber(t.opted_in_at)), 0);
        const readiness = Math.min(1, continuous / 12, longest / a.required_days);
        return (
          <section key={a.id} className="panel space-y-3">
            <h2 className="text-xl font-bold">{a.name} <span className="text-sm font-normal opacity-70">({a.slug})</span>: {active.length} {L("approved testers")}</h2>
            {active.length <= 14 && <p className="font-semibold text-red-600">{L("14 or fewer approved testers. Google needs 12 opted in; check the count in Play Console.")}</p>}
            <section aria-label={L("Play readiness estimate")} className="space-y-1"><p>{L("Play readiness estimate")}: {Math.round(readiness * 100)}% · {opted} {L("confirmations")} · {continuous}/12 {L("recorded for at least")} {a.required_days} {L("days")} · {L("longest recorded opt-in")} {longest} {L("days")}.</p><progress className="w-full" max="100" value={Math.round(readiness * 100)} /><p className="text-sm">{L("This is an Orbit estimate based on tester confirmations. Orbit cannot verify live Play Console opt-in status, and this does not guarantee production access.")}</p></section>
            {can("manage_apps", a.id) && <form action={toggleApp}><input type="hidden" name="app_id" value={a.id} /><input type="hidden" name="active" value={String(!a.is_active)} /><LoadingButton className="underline" pendingText={L("Saving…")}>{L(a.is_active ? "Pause this test" : "Resume this test")}</LoadingButton></form>}
            <Link href={`/admin/manage?app=${a.id}`} className="underline">{L("Tasks, feedback and database cleanup")}</Link>
            {can("mark_paid", a.id) && <form id={`bulk-pay-${a.id}`} action={beginBulkPayout}><input type="hidden" name="app_id" value={a.id} /><LoadingButton className="rounded border px-3 py-1" pendingText={L("Opening review…")}>{L("Review selected payouts")}</LoadingButton></form>}
            {can("approve_testers", a.id) && <Link href={`/admin/compare?app=${a.id}`} className="underline">{L("Compare tester risk and timing")}</Link>}
            {can("approve_testers", a.id) && <form id={`bulk-${a.id}`} action={bulkApprove}><input type="hidden" name="app_id" value={a.id} /><LoadingButton className="rounded border px-3 py-1" pendingText={L("Approving…")}>{L("Approve ticked")}</LoadingButton></form>}
            {can("manage_apps", a.id) && <form action={archive}><input type="hidden" name="app_id" value={a.id} /><LoadingButton className="underline" pendingText={L("Archiving…")}>{L("Archive")}</LoadingButton></form>}
            {isSuper && <details><summary>{L("Clone settings to a new app")}</summary><form action={cloneApp} className="max-w-xs space-y-2 pt-2"><input type="hidden" name="app_id" value={a.id} />{["name", "slug", "package"].map((n) => <input key={n} name={n} required placeholder={L(n === "name" ? "Name" : n === "slug" ? "Slug" : "Package name")} className="input" />)}<LoadingButton pendingText={L("Cloning…")}>{L("Clone")}</LoadingButton></form></details>}
            <div className="max-w-xs"><CopyButton text={active.map((t: any) => t.email).join(", ")} lang={lang} /></div>
            <p>{L("Paid")} ৳{testers.filter((t: any) => t.payment_status === "paid").reduce((s: number, t: any) => s + t.reward_total_bdt + t.bonus_bdt, 0)}, {L("still due")} ৳{active.filter((t: any) => t.payment_status !== "paid").reduce((s: number, t: any) => s + t.reward_total_bdt + t.bonus_bdt, 0)}. <a className="underline" href={`/api/payouts?app=${a.id}`}>{L("Payout CSV")}</a></p>
            {testers.filter((t: any) => (!status || t.status === status) && `${t.full_name} ${t.email} ${t.payment_number}`.toLowerCase().includes(q.toLowerCase())).map((t: any) => {
              const today = t.approved_at ? dayNumber(t.approved_at) : 0;
              const required = t.reward_days_total ?? a.required_days;
              const done = new Set(t.checkins.filter((c: any) => c.day_number >= 1 && c.day_number <= required && ["verified", "excused"].includes(c.status)).map((c: any) => c.day_number)).size;
              const last = Math.min(today - 1, required + t.grace_used);
              const present = new Set(t.checkins.filter((c: any) => c.status !== "rejected").map((c: any) => c.day_number));
              const missed = Array.from({ length: Math.max(0, last) }, (_, i) => i + 1).filter((day) => !present.has(day)).length;
              return (
                <div key={t.id} className="space-y-1 rounded border p-3">
                  <p>{["pending", "waitlisted"].includes(t.status) && can("approve_testers", a.id) && <input type="checkbox" name="ids" value={t.id} form={`bulk-${a.id}`} aria-label={`Select ${t.full_name}`} className="mr-2" />}{(data ?? []).some((x) => x.id !== a.id && x.testers.some((o: any) => o.email === t.email && o.status === "completed")) && <span className="mr-2 font-semibold text-teal-700">{L("Trusted")}</span>}<b>{t.full_name}</b> ({t.email}), {t.payment_method} {t.payment_number}</p>
                  <p>{L(t.status)}, {L(t.payment_status)}. {L("Verified")} {done}/{required}, {L("missed")} {missed}. {L("Reward")} ৳{t.reward_total_bdt}.</p>
                  {t.payout_requested_at && t.payment_status === "unpaid" && <p className="font-semibold text-emerald-700">{L("Tester requested balance withdrawal.")}</p>}
                    {t.status === "completed" && t.payment_status === "unpaid" && can("mark_paid", a.id) && <label className="mr-3"><input type="checkbox" name="tester_ids" value={t.id} form={`bulk-pay-${a.id}`} className="mr-2" />{L("Select payout")}</label>}
                  {black?.some((b) => b.email === t.email || b.payment_number === t.payment_number) && <p className="font-semibold text-red-600">{L("On the blacklist")}</p>}
                  {["approved", "completed"].includes(t.status) && !t.opted_in_at && <p>{L("Opt-in not confirmed")}</p>}
                  <div className="flex flex-wrap gap-2">
                    {t.status !== "banned" && can("ban", a.id) && <form action={ban}><input type="hidden" name="tester_id" value={t.id} /><LoadingButton className="rounded border border-red-600 px-3 py-1" pendingText={L("Saving…")}>{L("Ban")}</LoadingButton></form>}
                    {["pending", "waitlisted"].includes(t.status) && can("approve_testers", a.id) && <><Act id={t.id} action="approve" label={L("Approve")} />{t.status === "pending" && <Act id={t.id} action="waitlist" label={L("Waitlist")} />}<Act id={t.id} action="decline" label={L("Decline")} field="reason" /></>}
                    {t.status === "approved" && can("verify_checkins", a.id) && <><Act id={t.id} action="excuse" label={L("Excuse day")} field="day" /><Act id={t.id} action="grace" label={L("Add grace day")} /><Act id={t.id} action="complete" label={L("Mark completed")} /></>}
                    {t.status === "completed" && t.payment_status === "unpaid" && can("mark_paid", a.id) && <Act id={t.id} action="processing" label={L("Start payout")} />}
                    {t.status === "completed" && t.payment_status === "processing" && can("mark_paid", a.id) && <Act id={t.id} action="pay" label={L("Confirm paid")} field="trx" />}
                    {t.status === "completed" && t.payment_status === "processing" && can("mark_paid", a.id) && <Act id={t.id} action="cancel_processing" label={L("Cancel payout")} />}
                    {t.status === "banned" && can("ban", a.id) && <form action={unban}><input type="hidden" name="tester_id" value={t.id} /><LoadingButton className="rounded border px-3 py-1" pendingText={L("Saving…")}>{L("Unban")}</LoadingButton></form>}
                    {t.status === "removed" && can("approve_testers", a.id) && <form action={restoreRemoved}><input type="hidden" name="tester_id" value={t.id} /><LoadingButton className="rounded border px-3 py-1" pendingText={L("Saving…")}>{L("Restore tester")}</LoadingButton></form>}
                  </div>
                </div>
              );
            })}
          </section>
        );
      })}
    </main>
  );
}
