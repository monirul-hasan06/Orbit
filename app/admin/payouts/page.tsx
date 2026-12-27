import { redirect } from "next/navigation";
import { access } from "@/lib/guard";
import { cancelBulkPayout, confirmBulkPayout } from "../payouts";
import { cookies } from "next/headers";
import { tr } from "@/lib/lang";
import LoadingButton from "../../LoadingButton";

export default async function PayoutReview({ searchParams }: { searchParams: Promise<{ app?: string; ids?: string; msg?: string }> }) {
  const { app: appId = "", ids: rawIds = "", msg } = await searchParams;
  const L = tr((await cookies()).get("lang")?.value ?? "en");
  const { db, can } = await access();
  if (!can("mark_paid", appId)) redirect("/admin");
  const ids = rawIds.split(",").filter(Boolean).slice(0, 200);
  const { data: app } = await db.from("apps").select("name,reward_bdt").eq("id", appId).maybeSingle();
  const { data } = ids.length ? await db.from("testers").select("id,full_name,payment_method,payment_number,bonus_bdt")
    .eq("app_id", appId).eq("status", "completed").eq("payment_status", "processing").in("id", ids) : { data: [] };
  const total = (data ?? []).reduce((sum, t) => sum + (app?.reward_bdt ?? 0) + t.bonus_bdt, 0);
  return <main className="wrap space-y-3">
    <a href="/admin" className="underline">{L("Back to admin")}</a>
    <h1 className="text-2xl font-bold">{L("Review payout")} · {app?.name ?? "App"}</h1>
    {msg && <p role="status">{L(msg)}</p>}
    <p>{data?.length ?? 0} {L("tester(s), total")} ৳{total}. {L("This action records an external payment; it does not send money.")}</p>
    <ul className="list-disc pl-5">{data?.map((t) => <li key={t.id}>{t.full_name} · {t.payment_method} {t.payment_number} · ৳{(app?.reward_bdt ?? 0) + t.bonus_bdt}</li>)}</ul>
    {!!data?.length && <form action={confirmBulkPayout} className="space-y-2 rounded border p-3">
      <input type="hidden" name="app_id" value={appId} /><input type="hidden" name="ids" value={data.map((t) => t.id).join(",")} />
      <input name="trx" required maxLength={100} className="input" placeholder={L("Shared batch transaction reference")} />
      <label className="flex gap-2"><input type="checkbox" name="confirm" required />{L("I sent these payments and want to mark them paid.")}</label>
      <LoadingButton className="btn" pendingText={L("Confirming…")}>{L("Confirm and mark paid")}</LoadingButton>
    </form>}
    {!!data?.length && <form action={cancelBulkPayout}><input type="hidden" name="app_id" value={appId} /><input type="hidden" name="ids" value={data.map((t) => t.id).join(",")} /><button className="underline">{L("Cancel payout and unlock numbers")}</button></form>}
  </main>;
}
