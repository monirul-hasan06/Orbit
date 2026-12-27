import { adminClient, requireUser } from "@/lib/server";
import { dayNumber } from "@/lib/time";
import { apply, sendFeedback } from "./actions";

import Upload from "./Upload";

const color: Record<string, string> = { verified: "bg-green-600 text-white", excused: "bg-green-600 text-white", pending: "bg-yellow-400 text-black", rejected: "bg-red-600 text-white", missed: "bg-red-600 text-white", upcoming: "bg-slate-300 text-black dark:bg-slate-700 dark:text-white" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const user = await requireUser();
  const { msg } = await searchParams;

  const db = adminClient();
  const { data: mine } = await db.from("testers").select("*,apps(*),checkins(*)").eq("user_id", user.id).is("trashed_at", null);
  const { data: apps } = await db.from("apps").select("id,name,reward_bdt,required_days,rules,invite_code,miss_limit,grace_days,retention_days").eq("is_active", true);
  const open = (apps ?? []).filter((a) => !mine?.some((t) => t.app_id === a.id));
  const ids = (mine ?? []).filter((t) => t.status === "approved").map((t) => t.app_id);
  const { data: notices } = await db.from("announcements").select("*").in("app_id", ids).eq("is_active", true);

  const { data: tasks } = await db.from("daily_tasks").select("*").in("app_id", ids);

  return (
    <main className="wrap">
      <h1 className="text-2xl font-bold">Your tests</h1>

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
            <p>Status: {t.status}. Payment: {t.payment_status}{t.trx_id ? `, transaction ${t.trx_id}` : ""}.</p>
            {t.status === "declined" && <p>Reason: {t.decline_reason || "not given"}. This application will be deleted.</p>}
            {t.status === "approved" && <>
              {notices?.filter((n) => n.app_id === t.app_id && (n.scheduled_day ?? 0) <= today).map((n) => <p key={n.id}><b>{n.title}:</b> {n.body}</p>)}
              {t.apps.play_link && /^https:\/\//.test(t.apps.play_link) && <a className="btn block text-center" href={t.apps.play_link}>Open Play Store opt-in link</a>}

              <ol className="grid grid-cols-7 gap-1">
                {Array.from({ length: total }, (_, i) => i + 1).map((d) => {
                  const s: string = byDay.get(d)?.status ?? (d < today ? "missed" : "upcoming");
                  return <li key={d} title={s} aria-label={`Day ${d}: ${s}`} className={`rounded py-2 text-center text-sm ${color[s]}`}>{d}</li>;
                })}
              </ol>
              {tasks?.filter((k) => k.app_id === t.app_id && k.day_number === today).map((k) => <p key={k.day_number}><b>Today’s task:</b> {k.instruction}</p>)}
              {rejected.map((c: any) => <p key={c.id}>Day {c.day_number} rejected: {c.reject_reason || "no reason given"}</p>)}
              {todo.length ? <Upload key={todo[0]} testerId={t.id} day={todo[0]} /> : <p>Nothing to upload right now.</p>}
              <form action={sendFeedback} className="space-y-2">
                <input type="hidden" name="tester_id" value={t.id} />
                <select name="type" className="input"><option value="feedback">Feedback</option><option value="bug">Bug</option><option value="crash">Crash</option></select>
                <textarea name="message" required maxLength={1000} className="input" placeholder="What did you notice?" />
                <label className="flex gap-2"><input type="checkbox" name="anonymous" />Hide my name</label>
                <button className="btn">Send feedback</button>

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

            <input name="name" required className="input" placeholder="Full name" />
            <input name="email" type="email" required className="input" placeholder="Play Store Gmail" />
            <input name="number" required inputMode="numeric" className="input" placeholder="bKash or Nagad number" />
            <select name="method" className="input"><option value="bkash">bKash</option><option value="nagad">Nagad</option></select>
            <input name="phone" className="input" placeholder="Phone model" />
            <input name="android" className="input" placeholder="Android version" />
            {a.invite_code && <input name="invite" required className="input" placeholder="Invite code" />}
            <p className="text-sm">Reward ৳{a.reward_bdt} for {a.required_days} days of testing. {a.grace_days} grace day(s); {a.miss_limit} missed days in a row can remove you. Screenshots are kept up to {a.retention_days} days. {a.rules}</p>
            <label className="flex gap-2"><input type="checkbox" name="consent" required />I accept these terms</label>
            <button className="btn">Send application</button>

          </form>
        </details>
      ))}
      {!mine?.length && !open.length && <p>No tests are open right now.</p>}
      <form action="/auth/signout" method="post"><button className="underline">Log out</button></form>

    </main>
  );
}
