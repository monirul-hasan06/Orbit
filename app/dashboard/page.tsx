import { adminClient, requireUser } from "@/lib/server";
<<<<<<< HEAD
import { dayNumber, dhakaDate } from "@/lib/time";
import { apply, sendFeedback } from "./actions";
import { optIn } from "../admin/extra";
import { dispute, withdraw } from "../batch";
import { cookies, headers } from "next/headers";
import { tr } from "@/lib/lang";
import LangToggle from "../LangToggle";
=======
import { dayNumber } from "@/lib/time";
import { apply, sendFeedback } from "./actions";
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
import Upload from "./Upload";

const color: Record<string, string> = { verified: "bg-green-600 text-white", excused: "bg-green-600 text-white", pending: "bg-yellow-400 text-black", rejected: "bg-red-600 text-white", missed: "bg-red-600 text-white", upcoming: "bg-slate-300 text-black dark:bg-slate-700 dark:text-white" };

<<<<<<< HEAD
export default async function Dashboard({ searchParams }: { searchParams: Promise<{ msg?: string; ref?: string; src?: string }> }) {
  const user = await requireUser();
  const { msg, ref, src } = await searchParams;
  const lang = (await cookies()).get("lang")?.value ?? "en";
  const L = tr(lang);
  const host = (await headers()).get("host");
  const source = ref ? `ref:${ref}` : src ?? (await cookies()).get("source")?.value ?? "";
=======
export default async function Dashboard({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const user = await requireUser();
  const { msg } = await searchParams;
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
  const db = adminClient();
  const { data: mine } = await db.from("testers").select("*,apps(*),checkins(*)").eq("user_id", user.id).is("trashed_at", null);
  const { data: apps } = await db.from("apps").select("id,name,reward_bdt,required_days,rules,invite_code,miss_limit,grace_days,retention_days").eq("is_active", true);
  const open = (apps ?? []).filter((a) => !mine?.some((t) => t.app_id === a.id));
  const ids = (mine ?? []).filter((t) => t.status === "approved").map((t) => t.app_id);
  const { data: notices } = await db.from("announcements").select("*").in("app_id", ids).eq("is_active", true);
<<<<<<< HEAD
  const { data: todays } = await db.from("checkins").select("app_id").in("app_id", ids).eq("checkin_date", dhakaDate());
  const { data: board } = await db.from("testers").select("app_id,full_name,checkins(status)").in("app_id", ids).in("status", ["approved", "completed"]);
  const { data: referred } = await db.from("testers").select("source_tag").in("source_tag", (mine ?? []).map((t) => `ref:${t.id}`)).eq("status", "completed");
=======
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
  const { data: tasks } = await db.from("daily_tasks").select("*").in("app_id", ids);

  return (
    <main className="wrap">
<<<<<<< HEAD
      <LangToggle lang={lang} />
      {process.env.MAINTENANCE_NOTICE && <p className="font-semibold">{process.env.MAINTENANCE_NOTICE}</p>}
      <h1 className="text-2xl font-bold">{L("Your tests")}</h1>
=======
      <h1 className="text-2xl font-bold">Your tests</h1>
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
      {msg && <p role="status" className="font-semibold">{msg.slice(0, 120)}</p>}

      {mine?.map((t) => {
        const today = t.approved_at ? dayNumber(t.approved_at) : 0;
        const total = t.apps.required_days + t.grace_used;
        const byDay = new Map<number, any>(t.checkins.map((c: any) => [c.day_number, c]));
        const rejected = t.checkins.filter((c: any) => c.status === "rejected");
        const todo = [...rejected.map((c: any) => c.day_number), ...(today >= 1 && today <= total && !byDay.has(today) ? [today] : [])];
        return (
          <section key={t.id} className="space-y-3 border-t border-slate-300 pt-4">
            <h2 className="text-xl font-bold">{t.apps.name}</h2>
<<<<<<< HEAD
            <p>{L("Status")}: {t.status}. {L("Payment")}: {t.payment_status}{t.trx_id ? `, transaction ${t.trx_id}` : ""}.</p>
            {t.status === "declined" && <p>Reason: {t.decline_reason || "not given"}. This application will be deleted.</p>}
            {t.status === "completed" && <p className="font-semibold">Badge: Verified beta tester. Stay opted in until the organiser says otherwise.</p>}
            {["pending", "waitlisted", "approved"].includes(t.status) && <details><summary>Withdraw from this test</summary><form action={withdraw} className="space-y-2 pt-2"><input type="hidden" name="tester_id" value={t.id} /><label className="flex gap-2"><input type="checkbox" name="sure" />I want to leave this test</label><button className="underline">Withdraw</button></form></details>}
            {t.status === "completed" && <a className="underline" href={`/certificate/${t.id}`}>Open certificate</a>}
            {t.status === "approved" && <>
              <p>{todays?.filter((c) => c.app_id === t.app_id).length ?? 0} testers in this batch have checked in today.</p>
              <a className="underline" href="/api/reminder">Add a daily 8 PM reminder</a>
              {process.env.NEXT_PUBLIC_SUPPORT_URL && <a className="block underline" href={process.env.NEXT_PUBLIC_SUPPORT_URL}>Contact support</a>}
              {notices?.filter((n) => n.app_id === t.app_id && (n.scheduled_day ?? 0) <= today).map((n) => <p key={n.id}><b>{n.title}:</b> {n.body}</p>)}
              {t.apps.play_link && /^https:\/\//.test(t.apps.play_link) && <a className="btn block text-center" href={t.apps.play_link}>{L("Open Play Store opt-in link")}</a>}
              {!t.opted_in_at && <form action={optIn}><input type="hidden" name="tester_id" value={t.id} /><button className="btn">{L("I have opted in on Google Play")}</button></form>}
=======
            <p>Status: {t.status}. Payment: {t.payment_status}{t.trx_id ? `, transaction ${t.trx_id}` : ""}.</p>
            {t.status === "declined" && <p>Reason: {t.decline_reason || "not given"}. This application will be deleted.</p>}
            {t.status === "approved" && <>
              {notices?.filter((n) => n.app_id === t.app_id && (n.scheduled_day ?? 0) <= today).map((n) => <p key={n.id}><b>{n.title}:</b> {n.body}</p>)}
              {t.apps.play_link && /^https:\/\//.test(t.apps.play_link) && <a className="btn block text-center" href={t.apps.play_link}>Open Play Store opt-in link</a>}
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
              <ol className="grid grid-cols-7 gap-1">
                {Array.from({ length: total }, (_, i) => i + 1).map((d) => {
                  const s: string = byDay.get(d)?.status ?? (d < today ? "missed" : "upcoming");
                  return <li key={d} title={s} aria-label={`Day ${d}: ${s}`} className={`rounded py-2 text-center text-sm ${color[s]}`}>{d}</li>;
                })}
              </ol>
<<<<<<< HEAD
              {tasks?.filter((k) => k.app_id === t.app_id && k.day_number === today).map((k) => <p key={k.day_number}><b>{L("Today’s task")}:</b> {k.instruction}</p>)}
              {rejected.map((c: any) => <form key={c.id} action={dispute} className="space-y-1"><p>Day {c.day_number} rejected: {c.reject_reason || "no reason given"}</p><input type="hidden" name="checkin_id" value={c.id} /><input name="message" required className="input" placeholder="Why should it be checked again?" /><button className="underline">Request re-check</button></form>)}
              {t.checkins.filter((c: any) => ["verified", "excused"].includes(c.status)).length >= 7 && <p className="font-semibold">Badge: Halfway hero</p>}
              {todo.length ? <Upload key={todo[0]} testerId={t.id} day={todo[0]} lang={lang} question={tasks?.find((k) => k.app_id === t.app_id && k.day_number === todo[0])?.question ?? ""} /> : <p>{L("Nothing to upload right now.")}</p>}
              <p className="break-all">{L("Your referral link")}: https://{host}/dashboard?ref={t.id}</p>
              <p>{L("Completed referrals")}: {referred?.filter((r) => r.source_tag === `ref:${t.id}`).length ?? 0}</p>
              <h3 className="font-bold">{L("Leaderboard")}</h3>
              <ol className="list-decimal pl-5">{(board ?? []).filter((b) => b.app_id === t.app_id).map((b) => ({ name: b.full_name.slice(0, 1) + "***", n: b.checkins.filter((c) => c.status === "verified").length })).sort((a, b) => b.n - a.n).slice(0, 5).map((b, i) => <li key={i}>{b.name}: {b.n} {L("days")}</li>)}</ol>
              <form action={sendFeedback} className="space-y-2">
                <input type="hidden" name="tester_id" value={t.id} />
                <select name="type" className="input"><option value="feedback">Feedback</option><option value="bug">Bug</option><option value="crash">Crash</option></select>
                <textarea name="message" required maxLength={1000} className="input" placeholder={L("What did you notice?")} />
                <label className="flex gap-2"><input type="checkbox" name="anonymous" />Hide my name</label>
                <button className="btn">{L("Send feedback")}</button>
=======
              {tasks?.filter((k) => k.app_id === t.app_id && k.day_number === today).map((k) => <p key={k.day_number}><b>Today’s task:</b> {k.instruction}</p>)}
              {rejected.map((c: any) => <p key={c.id}>Day {c.day_number} rejected: {c.reject_reason || "no reason given"}</p>)}
              {todo.length ? <Upload key={todo[0]} testerId={t.id} day={todo[0]} /> : <p>Nothing to upload right now.</p>}
              <form action={sendFeedback} className="space-y-2">
                <input type="hidden" name="tester_id" value={t.id} />
                <select name="type" className="input"><option value="feedback">Feedback</option><option value="bug">Bug</option><option value="crash">Crash</option></select>
                <textarea name="message" required maxLength={1000} className="input" placeholder="What did you notice?" />
                <label className="flex gap-2"><input type="checkbox" name="anonymous" />Hide my name</label>
                <button className="btn">Send feedback</button>
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
              </form>
            </>}
          </section>
        );
      })}

      {open.map((a) => (
        <details key={a.id} className="border-t border-slate-300 pt-4">
          <summary className="font-bold">Apply to test {a.name} (৳{a.reward_bdt})</summary>
          <form action={apply} className="space-y-2 pt-3">
            <input type="hidden" name="app_id" value={a.id} />
<<<<<<< HEAD
            <input type="hidden" name="source" value={source} />
=======
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
            <input name="name" required className="input" placeholder="Full name" />
            <input name="email" type="email" required className="input" placeholder="Play Store Gmail" />
            <input name="number" required inputMode="numeric" className="input" placeholder="bKash or Nagad number" />
            <select name="method" className="input"><option value="bkash">bKash</option><option value="nagad">Nagad</option></select>
            <input name="phone" className="input" placeholder="Phone model" />
            <input name="android" className="input" placeholder="Android version" />
            {a.invite_code && <input name="invite" required className="input" placeholder="Invite code" />}
            <p className="text-sm">Reward ৳{a.reward_bdt} for {a.required_days} days of testing. {a.grace_days} grace day(s); {a.miss_limit} missed days in a row can remove you. Screenshots are kept up to {a.retention_days} days. {a.rules}</p>
            <label className="flex gap-2"><input type="checkbox" name="consent" required />I accept these terms</label>
<<<<<<< HEAD
            <button className="btn">{L("Send application")}</button>
=======
            <button className="btn">Send application</button>
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
          </form>
        </details>
      ))}
      {!mine?.length && !open.length && <p>No tests are open right now.</p>}
<<<<<<< HEAD
      <form action="/auth/signout" method="post"><button className="underline">{L("Log out")}</button></form>
=======
      <form action="/auth/signout" method="post"><button className="underline">Log out</button></form>
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
    </main>
  );
}
