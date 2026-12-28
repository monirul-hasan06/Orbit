import { redirect } from "next/navigation";
import { access } from "@/lib/guard";
import { dayNumber, dhakaDate } from "@/lib/time";
import { cookies } from "next/headers";
import { tr } from "@/lib/lang";

export default async function Compare({ searchParams }: { searchParams: Promise<{ app?: string; ids?: string[] | string }> }) {
  const { app: appId = "", ids: raw = [] } = await searchParams;
  const L = tr((await cookies()).get("lang")?.value ?? "en");
  const ids = (Array.isArray(raw) ? raw : [raw]).filter(Boolean).slice(0, 8);
  const { db, can, inScope } = await access();
  if (!can("approve_testers", appId)) redirect("/admin");
  const { data: app } = await db.from("apps").select("name,required_days").eq("id", appId).maybeSingle();
  if (!app || !inScope(appId)) redirect("/admin");
  const { data: candidates } = await db.from("testers").select("id,full_name,status").eq("app_id", appId).is("trashed_at", null).in("status", ["approved", "completed", "removed", "banned"]);
  const { data: testers } = ids.length ? await db.from("testers").select("id,full_name,status,approved_at,reward_days_total,checkins(day_number,status,proof_hash,checkin_date)").eq("app_id", appId).in("id", ids) : { data: [] };
  const { data: hashRows } = await db.from("checkins").select("proof_hash").eq("app_id", appId).not("proof_hash", "is", null);
  const hashes = new Map<string, number>();
  for (const row of hashRows ?? []) if (row.proof_hash) hashes.set(row.proof_hash, (hashes.get(row.proof_hash) ?? 0) + 1);
  return <main className="wrap space-y-4">
    <a href="/admin" className="underline">{L("Back to admin")}</a><h1 className="text-2xl font-bold">{L("Compare testers")} · {app.name}</h1>
    <p>{L("Risk indicators help review activity; they do not change tester status by themselves.")}</p>
    <form method="get" className="space-y-2"><input type="hidden" name="app" value={appId} /><p>{L("Select up to eight testers.")}</p><div className="grid gap-1 sm:grid-cols-2">{candidates?.map((t) => <label key={t.id} className="flex gap-2"><input type="checkbox" name="ids" value={t.id} defaultChecked={ids.includes(t.id)} />{t.full_name} · {L(t.status)}</label>)}</div><button className="btn">{L("Compare selected")}</button></form>
    {!testers?.length && <p>{L("Choose testers from the admin list to compare.")}</p>}
    <div className="grid gap-3 md:grid-cols-2">{testers?.map((t) => {
      const today = t.approved_at ? dayNumber(t.approved_at) : 0;
      const required = t.reward_days_total ?? app.required_days;
      const checkins = t.checkins as { day_number: number; status: string; proof_hash: string | null; checkin_date: string }[];
      const present = new Set(checkins.filter((c) => c.status !== "rejected").map((c) => c.day_number));
      let missStreak = 0;
      for (let day = Math.min(today - 1, required); day > 0 && !present.has(day); day--) missStreak++;
      const rejects = checkins.filter((c) => c.status === "rejected").length;
      const duplicates = checkins.filter((c) => c.proof_hash && (hashes.get(c.proof_hash) ?? 0) > 1).length;
      const late = t.approved_at ? checkins.filter((c) => c.checkin_date > dhakaDate(new Date(Date.parse(t.approved_at!) + (c.day_number - 1) * 86400000))).length : 0;
      const verified = checkins.filter((c) => ["verified", "excused"].includes(c.status)).length;
      return <section key={t.id} className="rounded border p-3"><h2 className="font-bold">{t.full_name}</h2><p>{L("Status")}: {L(t.status)}; {L("verified")}: {verified}/{required}; {L("current consecutive misses")}: {missStreak}</p><ul className="list-disc pl-5">{missStreak > 0 && <li>{L("Missed-day pattern")}: {missStreak} {L("consecutive day(s)")}</li>}{late > 0 && <li>{L("Late check-in dates")}: {late}</li>}{rejects > 0 && <li>{L("Screenshot reviews rejected")}: {rejects}</li>}{duplicates > 0 && <li>{L("Duplicate screenshot hashes")}: {duplicates}</li>}{!missStreak && !late && !rejects && !duplicates && <li>{L("No current risk indicators")}</li>}</ul></section>;
    })}</div>
  </main>;
}
