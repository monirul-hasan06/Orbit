import { dayShareAmount, earnedReward, REWARD_SHARE_DAYS } from "@/lib/reward";
import { tr } from "@/lib/lang";
import { requestBalancePayout } from "./actions";

type Checkin = { day_number: number; status: string };
type Test = { id: string; status: string; payment_status: string; payout_requested_at: string | null; reward_total_bdt: number; reward_days_total: number; bonus_bdt: number; apps: { name: string; reward_bdt: number; required_days: number }; checkins: Checkin[] };

export default function Balance({ tests, lang }: { tests: Test[]; lang: string }) {
  const L = tr(lang);
  const rows = tests.map((test) => {
    const dayStatus = new Map<number, string>();
    for (const checkin of test.checkins) {
      if (checkin.day_number >= 1 && checkin.day_number <= test.reward_days_total) dayStatus.set(checkin.day_number, checkin.status);
    }
    const earnedDays = [...dayStatus].filter(([, status]) => status === "verified" || status === "excused").map(([day]) => day);
    const reward = test.reward_total_bdt ?? test.apps.reward_bdt;
    const days = test.reward_days_total ?? test.apps.required_days ?? REWARD_SHARE_DAYS;
    const taskComplete = earnedDays.length >= days && ["approved", "completed"].includes(test.status);
    return { ...test, dayStatus, earnedDays, earned: earnedReward(reward, days, earnedDays), reward, days, taskComplete };
  });
  const total = rows.reduce((sum, row) => sum + row.earned, 0);

  return (
    <details className="panel border-2 border-emerald-600">
      <summary className="cursor-pointer list-none"><span aria-hidden="true" className="mr-2">▾</span><span className="text-sm font-semibold">{L("Total earned reward")}</span><strong className="ml-3 text-2xl">৳{total}</strong><span className="ml-2 text-sm">{L("Tap to see the day-by-day balance")}</span></summary>
      <div className="space-y-4 border-t pt-3">
        {!rows.length && <p>{L("Your earned balance will appear here after you join a test.")}</p>}
        {rows.map((row) => (
          <section key={row.id} className="space-y-2">
            <div className="flex flex-wrap justify-between gap-2"><h2 className="font-bold">{row.apps.name}</h2><p>{L("Earned")}: ৳{row.earned} / ৳{row.reward} · {L("Payment")}: {L(row.payment_status)}</p></div>
            <ol className="grid grid-cols-7 gap-1 sm:grid-cols-[repeat(14,minmax(0,1fr))]">
              {Array.from({ length: row.days }, (_, index) => {
                const day = index + 1;
                const status = row.dayStatus.get(day);
                const earned = status === "verified" || status === "excused";
                return <li key={day} title={`${L("Day")} ${day}: ${earned ? L("Earned") : L(status ?? "Not earned")}`} className={`rounded border p-1 text-center ${earned ? "border-emerald-700 bg-emerald-600 text-white" : "border-slate-300"}`}><span className="block text-xs">{day}</span><span className="text-[10px]">৳{dayShareAmount(row.reward, day, row.days)}</span></li>;
              })}
            </ol>
            <p className="text-sm">{row.earnedDays.length} / {row.days} {L("days earned. A day is added after its check-in is verified or excused by an admin.")}</p>
            {row.payment_status === "paid" ? <p className="font-semibold">{L("This reward has been paid.")}</p> : row.payout_requested_at ? <p className="font-semibold">{L("Balance withdrawal requested. Waiting for admin review.")}</p> : <form action={requestBalancePayout} className="space-y-1"><input type="hidden" name="tester_id" value={row.id} /><button type="submit" disabled={!row.taskComplete || row.payment_status !== "unpaid"} className="btn">{L("Withdraw balance")}</button>{!row.taskComplete && <p className="text-sm">{L("Complete the full task to enable balance withdrawal.")}</p>}{row.taskComplete && <p className="text-sm">{L("The admin will review your request and record the external payout.")}</p>}</form>}
          </section>
        ))}
      </div>
    </details>
  );
}
