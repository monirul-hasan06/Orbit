import { adminClient } from "@/lib/server";
import { cookies } from "next/headers";
import { tr } from "@/lib/lang";

export const dynamic = "force-dynamic";

export default async function PaidTesters() {
  const lang = (await cookies()).get("lang")?.value ?? "en";
  const L = tr(lang);
  const db = adminClient();
  const { data } = await db.from("testers")
    .select("full_name,bonus_bdt,paid_at,apps!inner(name,reward_bdt,show_paid_list)")
    .eq("status", "completed").eq("payment_status", "paid").eq("public_paid_opt_in", true)
    .eq("apps.show_paid_list", true).is("trashed_at", null).order("paid_at", { ascending: false }).limit(200);
  return <main className="wrap space-y-4">
    <a href="/" className="underline">Orbit</a>
    <h1 className="text-2xl font-bold">{L("Paid testers")}</h1>
    <p>{L("Testers listed here chose to share a masked name and payment confirmation. Contact and payment details are never shown.")}</p>
    {!data?.length && <p>{L("No public payment confirmations yet.")}</p>}
    <ul className="space-y-2">{data?.map((row, i) => {
      const app = row.apps as unknown as { name: string; reward_bdt: number };
      const first = row.full_name.trim().split(/\s+/)[0] ?? "Tester";
      return <li key={`${row.paid_at}-${i}`} className="rounded border p-3">{first.slice(0, 1)}*** · {app.name} · ৳{app.reward_bdt + row.bonus_bdt} · {row.paid_at ? new Date(row.paid_at).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { timeZone: "Asia/Dhaka" }) : L("Paid")}</li>;
    })}</ul>
  </main>;
}
