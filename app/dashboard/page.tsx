import { adminClient, requireUser } from "@/lib/server";
import { dayNumber, dhakaDate } from "@/lib/time";
import { apply, sendFeedback, updatePaymentDetails, savePreferences, updatePublicPaidConsent } from "./actions";
import { optIn } from "../admin/extra";
import { dispute, withdraw } from "../batch";
import { cookies, headers } from "next/headers";
import { tr } from "@/lib/lang";
import Upload from "./Upload";
import Onboarding from "../Onboarding";
import LoadingButton from "../LoadingButton";
import Balance from "./Balance";

const color: Record<string, string> = { verified: "bg-green-600 text-white", excused: "bg-green-600 text-white", pending: "bg-yellow-400 text-black", rejected: "bg-red-600 text-white", missed: "bg-red-600 text-white", upcoming: "bg-slate-300 text-black dark:bg-slate-700 dark:text-white" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ msg?: string; ref?: string; src?: string }> }) {
  const user = await requireUser();
  const { msg, ref, src } = await searchParams;
  const lang = (await cookies()).get("lang")?.value ?? "en";
  const L = tr(lang);
  const host = (await headers()).get("host");
  const source = ref ? `ref:${ref}` : src ?? (await cookies()).get("source")?.value ?? "";
  const db = adminClient();
  const { data: mine } = await db.from("testers").select("*,apps(*),checkins(*)").eq("user_id", user.id).is("trashed_at", null);
  const { data: preferences } = await db.from("tester_preferences").select("quiet_hours_enabled,quiet_start,quiet_end").eq("user_id", user.id).maybeSingle();
  const { data: apps } = await db.from("apps").select("id,name,reward_bdt,required_days,rules,invite_code,miss_limit,grace_days,retention_days").eq("is_active", true);
  const { data: whatsappSettings } = await db.from("site_settings").select("whatsapp_number").eq("id", 1).maybeSingle();
  const open = (apps ?? []).filter((a) => !mine?.some((t) => t.app_id === a.id));
  const ids = (mine ?? []).filter((t) => t.status === "approved").map((t) => t.app_id);
  const { data: notices } = await db.from("announcements").select("*").in("app_id", ids).eq("is_active", true);
  const { data: todays } = await db.from("checkins").select("app_id").in("app_id", ids).eq("checkin_date", dhakaDate());
  const { data: board } = await db.from("testers").select("app_id,full_name,checkins(status)").in("app_id", ids).in("status", ["approved", "completed"]);
  const { data: referred } = await db.from("testers").select("source_tag").in("source_tag", (mine ?? []).map((t) => `ref:${t.id}`)).eq("status", "completed");
  const { data: tasks } = await db.from("daily_tasks").select("*").in("app_id", ids);
  const { data: alerts } = await db.from("tester_notifications").select("id,title,body,created_at").in("tester_id", (mine ?? []).map((t) => t.id)).order("created_at", { ascending: false }).limit(20);

  return (
    <main className="wrap">
      <Onboarding role="tester" />
      <Balance tests={(mine ?? []).map((t: any) => ({ id: t.id, status: t.status, payment_status: t.payment_status, payout_requested_at: t.payout_requested_at, reward_total_bdt: t.reward_total_bdt, reward_days_total: t.reward_days_total, bonus_bdt: t.bonus_bdt, apps: { name: t.apps.name, reward_bdt: t.apps.reward_bdt, required_days: t.apps.required_days }, checkins: t.checkins }))} lang={lang} />
      {process.env.MAINTENANCE_NOTICE && <p className="font-semibold">{process.env.MAINTENANCE_NOTICE}</p>}
      <h1 className="text-2xl font-bold">{L("Your tests")}</h1>
      <a className="underline" href="/paid-testers">{L("Public paid testers")}</a>
      {!!alerts?.length && <section aria-label={L("Recent updates")} className="space-y-2"><h2 className="font-bold">{L("Recent updates")}</h2>{alerts.map((a) => <aside key={a.id} className="rounded border border-amber-500 p-3"><b>{L(a.title)}</b><p>{L(a.body)}</p><time className="text-xs opacity-70">{new Date(a.created_at).toLocaleString(lang === "bn" ? "bn-BD" : "en-US", { timeZone: "Asia/Dhaka" })}</time></aside>)}</section>}
      <details className="rounded border p-3"><summary className="font-semibold">{L("Reminder quiet hours")}</summary><form action={savePreferences} className="space-y-2 pt-2"><label className="flex gap-2"><input name="quiet_hours_enabled" type="checkbox" defaultChecked={preferences?.quiet_hours_enabled} />{L("Pause reminder emails during quiet hours")}</label><label>{L("Start in Dhaka time")}<input name="quiet_start" type="time" defaultValue={(preferences?.quiet_start ?? "22:00:00").slice(0, 5)} className="input" /></label><label>{L("End in Dhaka time")}<input name="quiet_end" type="time" defaultValue={(preferences?.quiet_end ?? "08:00:00").slice(0, 5)} className="input" /></label><LoadingButton className="underline" pendingText={L("Saving…")}>{L("Save quiet hours")}</LoadingButton></form></details>
      {msg && <p role="status" className="font-semibold">{L(msg.slice(0, 120))}</p>}

      {mine?.map((t) => {
        const today = t.approved_at ? dayNumber(t.approved_at) : 0;
        const total = (t.reward_days_total ?? t.apps.required_days) + t.grace_used;
        const byDay = new Map<number, any>(t.checkins.map((c: any) => [c.day_number, c]));
        const rejected = t.checkins.filter((c: any) => c.status === "rejected");
        const todo = [...rejected.map((c: any) => c.day_number), ...(today >= 1 && today <= total && !byDay.has(today) ? [today] : [])];
        return (
          <section key={t.id} className="panel space-y-3">
            <h2 className="text-xl font-bold">{t.apps.name}</h2>
            <p>{L("Status")}: {t.status}. {L("Payment")}: {t.payment_status}{t.trx_id ? `, transaction ${t.trx_id}` : ""}.</p>
            {t.payment_status === "unpaid" && <form action={updatePaymentDetails} className="flex flex-wrap items-end gap-2"><input type="hidden" name="tester_id" value={t.id} /><label>{L("Payout number")}<input name="number" defaultValue={t.payment_number} inputMode="numeric" className="input" /></label><label>{L("Method")}<select name="method" defaultValue={t.payment_method} className="input"><option value="bkash">bKash</option><option value="nagad">Nagad</option></select></label><LoadingButton className="underline" pendingText={L("Saving…")}>{L("Update payout details")}</LoadingButton></form>}
            {(t.status === "completed" || t.public_paid_opt_in) && <form action={updatePublicPaidConsent} className="flex gap-2"><input type="hidden" name="tester_id" value={t.id} /><label className="flex gap-2"><input type="checkbox" name="public_paid_opt_in" defaultChecked={t.public_paid_opt_in} />{L("Show my masked paid confirmation publicly")}</label><LoadingButton className="underline" pendingText={L("Saving…")}>{L("Save")}</LoadingButton></form>}
            {t.status === "declined" && <p>{L("Reason")}: {t.decline_reason || L("not given")}. {L("This application will be deleted.")}</p>}
            {t.status === "removed" && <p className="font-semibold text-red-700">{L("You were removed after consecutive missed days. Contact the organiser if you need a review.")}</p>}
            {t.status === "completed" && <p className="font-semibold">{L("Badge")}: {L("Verified beta tester")}. {L("Stay opted in until the organiser says otherwise.")}</p>}
            {["pending", "waitlisted", "approved"].includes(t.status) && <details><summary>{L("Withdraw from this test")}</summary><form action={withdraw} className="space-y-2 pt-2"><input type="hidden" name="tester_id" value={t.id} /><label className="flex gap-2"><input type="checkbox" name="sure" />{L("I want to leave this test")}</label><LoadingButton className="underline" pendingText={L("Saving…")}>{L("Withdraw")}</LoadingButton></form></details>}
            {t.status === "completed" && <a className="underline" href={`/certificate/${t.id}`}>{L("Open certificate")}</a>}
            {t.status === "approved" && <>
              <p>{todays?.filter((c) => c.app_id === t.app_id).length ?? 0} {L("testers in this batch have checked in today.")}</p>
              <a className="underline" href="/api/reminder">{L("Add a daily 8 PM reminder")}</a>
              {process.env.NEXT_PUBLIC_SUPPORT_URL && <a className="block underline" href={process.env.NEXT_PUBLIC_SUPPORT_URL}>{L("Contact support")}</a>}
              {notices?.filter((n) => n.app_id === t.app_id && (n.scheduled_day ?? 0) <= today).map((n) => <p key={n.id}><b>{n.title}:</b> {n.body}</p>)}
              {t.apps.play_link && /^https:\/\//.test(t.apps.play_link) && <a className="btn block text-center" href={t.apps.play_link}>{L("Open Play Store opt-in link")}</a>}
              {!t.opted_in_at && <form action={optIn}><input type="hidden" name="tester_id" value={t.id} /><LoadingButton className="btn" pendingText={L("Saving…")}>{L("I have opted in on Google Play")}</LoadingButton></form>}
              <ol className="grid grid-cols-7 gap-1">
                {Array.from({ length: total }, (_, i) => i + 1).map((d) => {
                  const s: string = byDay.get(d)?.status ?? (d < today ? "missed" : "upcoming");
                  return <li key={d} title={s} aria-label={`Day ${d}: ${s}`} className={`rounded py-2 text-center text-sm ${color[s]}`}>{d}</li>;
                })}
              </ol>
              {tasks?.filter((k) => k.app_id === t.app_id && k.day_number === today).map((k) => <p key={k.day_number}><b>{L("Today’s task")}:</b> {k.instruction}</p>)}
              {rejected.map((c: any) => <form key={c.id} action={dispute} className="space-y-1"><p>{L("Day")} {c.day_number} {L("rejected:")} {c.reject_reason || L("no reason given")}</p><input type="hidden" name="checkin_id" value={c.id} /><input name="message" required className="input" placeholder={L("Why should it be checked again?")} /><LoadingButton className="underline" pendingText={L("Sending…")}>{L("Request re-check")}</LoadingButton></form>)}
              {t.checkins.filter((c: any) => ["verified", "excused"].includes(c.status)).length >= 7 && <p className="font-semibold">{L("Badge")}: {L("Halfway hero")}</p>}
              {todo.length ? (whatsappSettings?.whatsapp_number ? <Upload key={todo[0]} testerId={t.id} day={todo[0]} lang={lang} testerName={t.full_name} appName={t.apps.name} whatsapp={whatsappSettings.whatsapp_number} question={tasks?.find((k) => k.app_id === t.app_id && k.day_number === todo[0])?.question ?? ""} /> : <p className="notice">{L("WhatsApp check-ins are not configured yet. Contact the organiser.")}</p>) : <p>{L("Nothing to upload right now.")}</p>}
              <p className="break-all">{L("Your referral link")}: https://{host}/dashboard?ref={t.id}</p>
              <p>{L("Completed referrals")}: {referred?.filter((r) => r.source_tag === `ref:${t.id}`).length ?? 0}</p>
              <h3 className="font-bold">{L("Leaderboard")}</h3>
              <ol className="list-decimal pl-5">{(board ?? []).filter((b) => b.app_id === t.app_id).map((b) => ({ name: b.full_name.slice(0, 1) + "***", n: b.checkins.filter((c) => c.status === "verified").length })).sort((a, b) => b.n - a.n).slice(0, 5).map((b, i) => <li key={i}>{b.name}: {b.n} {L("days")}</li>)}</ol>
              <form action={sendFeedback} className="space-y-2">
                <input type="hidden" name="tester_id" value={t.id} />
                <select name="type" className="input"><option value="feedback">{L("Feedback")}</option><option value="bug">{L("Bug")}</option><option value="crash">{L("Crash")}</option></select>
                <textarea name="message" required maxLength={1000} className="input" placeholder={L("What did you notice?")} />
                <label className="flex gap-2"><input type="checkbox" name="anonymous" />{L("Hide my name")}</label>
                <LoadingButton className="btn" pendingText={L("Sending…")}>{L("Send feedback")}</LoadingButton>
              </form>
            </>}
          </section>
        );
      })}

      {open.map((a) => (
        <details key={a.id} className="panel">
          <summary className="font-bold">{L("Apply to test")} {a.name} (৳{a.reward_bdt})</summary>
          <form action={apply} className="space-y-2 pt-3">
            <input type="hidden" name="app_id" value={a.id} />
            <input type="hidden" name="source" value={source} />
            <input name="name" required className="input" placeholder={L("Full name")} />
            <input name="email" type="email" required className="input" placeholder={L("Play Store Gmail")} />
            <input name="number" required inputMode="numeric" className="input" placeholder={L("bKash or Nagad number")} />
            <select name="method" className="input"><option value="bkash">bKash</option><option value="nagad">Nagad</option></select>
            <input name="phone" className="input" placeholder={L("Phone model")} />
            <input name="android" className="input" placeholder={L("Android version")} />
            {a.invite_code && <input name="invite" required className="input" placeholder={L("Invite code")} />}
            <p className="text-sm">{L("Reward")} ৳{a.reward_bdt} {L("for")}{" "}{a.required_days} {L("days of testing.")} {L("Each day share is added after admin verification or excuse.")} {a.grace_days} {L("grace day(s);")} {a.miss_limit} {L("missed days in a row can remove you.")} {L("New daily photos go through WhatsApp and are not stored in Orbit. Previously uploaded screenshots are kept up to")} {a.retention_days} {L("days.")} {a.rules}</p>
            <label className="flex gap-2"><input type="checkbox" name="consent" required />{L("I accept these terms")}</label>
            <label className="flex gap-2"><input type="checkbox" name="public_paid_opt_in" />{L("If paid, show my masked name, app, amount and paid date on Orbit’s public paid list")}</label>
            <LoadingButton className="btn" pendingText={L("Applying…")}>{L("Send application")}</LoadingButton>
          </form>
        </details>
      ))}
      {!mine?.length && !open.length && <p>{L("No tests are open right now.")}</p>}
      <form action="/auth/signout" method="post"><LoadingButton className="underline" pendingText={L("Signing out…")}>{L("Log out")}</LoadingButton></form>
    </main>
  );
}
