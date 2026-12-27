import Link from "next/link";
import { access } from "@/lib/guard";
import { dayNumber } from "@/lib/time";
import { createApp, testerAction, toggleApp } from "./actions";
<<<<<<< HEAD
import { ban } from "./extra";
import { archive, bulkApprove, cloneApp } from "../batch";
import CopyButton from "./CopyButton";

export default async function Admin({ searchParams }: { searchParams: Promise<{ msg?: string; q?: string; status?: string }> }) {
  const { db, isSuper, inScope } = await access();
  const { msg, q = "", status = "" } = await searchParams;
  const { data: black } = await db.from("blacklist").select("email,payment_number");
=======
import CopyButton from "./CopyButton";

export default async function Admin({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { db, isSuper, inScope } = await access();
  const { msg } = await searchParams;
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
  const { data } = await db.from("apps").select("*,testers(*,checkins(day_number,status))").order("created_at", { ascending: false });
  const apps = (data ?? []).filter((a) => inScope(a.id));
  const Act = ({ id, action, label, field }: { id: string; action: string; label: string; field?: string }) => (
    <form action={testerAction} className="flex gap-1">
      <input type="hidden" name="tester_id" value={id} /><input type="hidden" name="action" value={action} />
      {field && <input name={field} placeholder={field} className="w-28 rounded border bg-transparent px-2" />}
      <button className="rounded border px-3 py-1">{label}</button>
    </form>
  );

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-5">
      <h1 className="text-2xl font-bold">Admin</h1>
      <Link href="/admin/review" className="underline">Review screenshots</Link>
      {msg && <p role="status" className="font-semibold">{msg.slice(0, 120)}</p>}
<<<<<<< HEAD
      {isSuper && <Link href="/admin/team" className="block underline">Co-admins</Link>}
      <form className="flex flex-wrap gap-2"><input name="q" defaultValue={q} placeholder="Search name, Gmail or number" className="rounded border bg-transparent px-2 py-1" />
        <select name="status" defaultValue={status} className="rounded border bg-transparent">{["", "pending", "waitlisted", "approved", "completed", "declined", "banned", "withdrawn"].map((s) => <option key={s} value={s}>{s || "all"}</option>)}</select>
        <button className="rounded border px-3">Filter</button></form>
=======
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
      {isSuper && <details><summary className="font-semibold">Add an app</summary>
        <form action={createApp} className="max-w-md space-y-2 pt-2">
          {["name", "slug", "package", "link", "reward", "invite"].map((n) => <input key={n} name={n} placeholder={n === "link" ? "Play opt-in link" : n === "invite" ? "Invite code (optional)" : n} className="input" />)}
          <button className="btn">Add app</button>
        </form></details>}
      {apps.map((a) => {
        const testers = a.testers.filter((t: any) => !t.trashed_at);
        const active = testers.filter((t: any) => ["approved", "completed"].includes(t.status));
        return (
          <section key={a.id} className="space-y-3 border-t pt-4">
            <h2 className="text-xl font-bold">{a.name}: {active.length} approved testers</h2>
            {active.length <= 14 && <p className="font-semibold text-red-600">14 or fewer approved testers. Google needs 12 opted in; check the count in Play Console.</p>}
            <form action={toggleApp}><input type="hidden" name="app_id" value={a.id} /><input type="hidden" name="active" value={String(!a.is_active)} /><button className="underline">{a.is_active ? "Pause this test" : "Resume this test"}</button></form>
            <Link href={`/admin/manage?app=${a.id}`} className="underline">Tasks, feedback and deletion</Link>
<<<<<<< HEAD
            <form id={`bulk-${a.id}`} action={bulkApprove}><input type="hidden" name="app_id" value={a.id} /><button className="rounded border px-3 py-1">Approve ticked</button></form>
            <form action={archive}><input type="hidden" name="app_id" value={a.id} /><button className="underline">Archive</button></form>
            {isSuper && <details><summary>Clone settings to a new app</summary><form action={cloneApp} className="max-w-xs space-y-2 pt-2"><input type="hidden" name="app_id" value={a.id} />{["name", "slug", "package"].map((n) => <input key={n} name={n} required placeholder={n} className="input" />)}<button className="btn">Clone</button></form></details>}
            <div className="max-w-xs"><CopyButton text={active.map((t: any) => t.email).join(", ")} /></div>
            <p>Paid ৳{testers.filter((t: any) => t.payment_status === "paid").reduce((s: number, t: any) => s + a.reward_bdt + t.bonus_bdt, 0)}, still due ৳{active.filter((t: any) => t.payment_status !== "paid").reduce((s: number, t: any) => s + a.reward_bdt + t.bonus_bdt, 0)}. <a className="underline" href={`/api/payouts?app=${a.id}`}>Payout CSV</a></p>
            {testers.filter((t: any) => (!status || t.status === status) && `${t.full_name} ${t.email} ${t.payment_number}`.toLowerCase().includes(q.toLowerCase())).map((t: any) => {
=======
            <div className="max-w-xs"><CopyButton text={active.map((t: any) => t.email).join(", ")} /></div>
            {testers.map((t: any) => {
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
              const today = t.approved_at ? dayNumber(t.approved_at) : 0;
              const done = t.checkins.filter((c: any) => ["verified", "excused"].includes(c.status)).length;
              const last = Math.min(today - 1, a.required_days + t.grace_used);
              const missed = Math.max(0, last - t.checkins.filter((c: any) => c.day_number <= last).length);
              return (
                <div key={t.id} className="space-y-1 rounded border p-3">
<<<<<<< HEAD
                  <p>{["pending", "waitlisted"].includes(t.status) && <input type="checkbox" name="ids" value={t.id} form={`bulk-${a.id}`} aria-label={`Select ${t.full_name}`} className="mr-2" />}{(data ?? []).some((x) => x.id !== a.id && x.testers.some((o: any) => o.email === t.email && o.status === "completed")) && <span className="mr-2 font-semibold text-teal-700">Trusted</span>}<b>{t.full_name}</b> ({t.email}), {t.payment_method} {t.payment_number}</p>
                  <p>{t.status}, {t.payment_status}. Verified {done}/{a.required_days}, missed {missed}.</p>
                  {black?.some((b) => b.email === t.email || b.payment_number === t.payment_number) && <p className="font-semibold text-red-600">On the blacklist</p>}
                  {["approved", "completed"].includes(t.status) && !t.opted_in_at && <p>Opt-in not confirmed</p>}
                  <div className="flex flex-wrap gap-2">
                    {t.status !== "banned" && <form action={ban}><input type="hidden" name="tester_id" value={t.id} /><button className="rounded border border-red-600 px-3 py-1">Ban</button></form>}
=======
                  <p><b>{t.full_name}</b> ({t.email}), {t.payment_method} {t.payment_number}</p>
                  <p>{t.status}, {t.payment_status}. Verified {done}/{a.required_days}, missed {missed}.</p>
                  <div className="flex flex-wrap gap-2">
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
                    {["pending", "waitlisted"].includes(t.status) && <><Act id={t.id} action="approve" label="Approve" />{t.status === "pending" && <Act id={t.id} action="waitlist" label="Waitlist" />}<Act id={t.id} action="decline" label="Decline" field="reason" /></>}
                    {t.status === "approved" && <><Act id={t.id} action="excuse" label="Excuse day" field="day" /><Act id={t.id} action="grace" label="Add grace day" /><Act id={t.id} action="complete" label="Mark completed" /></>}
                    {t.status === "completed" && t.payment_status !== "paid" && <Act id={t.id} action="pay" label="Mark paid" field="trx" />}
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
