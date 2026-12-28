import { dayShareAmount, earnedReward, REWARD_SHARE_DAYS } from "@/lib/reward";
import { tr } from "@/lib/lang";

type Checkin = { day_number: number; status: string };
type Test = { id: string; status: string; apps: { name: string; reward_bdt: number }; checkins: Checkin[] };

export default function Balance({ tests, lang }: { tests: Test[]; lang: string }) {
  const L = tr(lang);
  const rows = tests.map((test) => {
    const dayStatus = new Map<number, string>();
    for (const checkin of test.checkins) {
      if (checkin.day_number >= 1 && checkin.day_number <= REWARD_SHARE_DAYS) dayStatus.set(checkin.day_number, checkin.status);
    }
    const earnedDays = [...dayStatus].filter(([, status]) => status === "verified" || status === "excused").map(([day]) => day);
    return { ...test, dayStatus, earnedDays, earned: earnedReward(test.apps.reward_bdt, earnedDays) };
  });
  const total = rows.reduce((sum, row) => sum + row.earned, 0);

  return (
    <details className="panel border-2 border-emerald-600">
      <summary className="cursor-pointer list-none"><span aria-hidden="true" className="mr-2">▾</span><span className="text-sm font-semibold">{L("Current reward balance")}</span><strong className="ml-3 text-2xl">৳{total}</strong><span className="ml-2 text-sm">{L("Tap to see the day-by-day balance")}</span></summary>
      <div className="space-y-4 border-t pt-3">
        {!rows.length && <p>{L("Your earned balance will appear here after you join a test.")}</p>}
        {rows.map((row) => (
          <section key={row.id} className="space-y-2">
            <div className="flex flex-wrap justify-between gap-2"><h2 className="font-bold">{row.apps.name}</h2><p>{L("Earned")}: ৳{row.earned} / ৳{row.apps.reward_bdt}</p></div>
            <ol className="grid grid-cols-7 gap-1 sm:grid-cols-[repeat(14,minmax(0,1fr))]">
              {Array.from({ length: REWARD_SHARE_DAYS }, (_, index) => {
                const day = index + 1;
                const status = row.dayStatus.get(day);
                const earned = status === "verified" || status === "excused";
                return <li key={day} title={`${L("Day")} ${day}: ${earned ? L("Earned") : L(status ?? "Not earned")}`} className={`rounded border p-1 text-center ${earned ? "border-emerald-700 bg-emerald-600 text-white" : "border-slate-300"}`}><span className="block text-xs">{day}</span><span className="text-[10px]">৳{dayShareAmount(row.apps.reward_bdt, day)}</span></li>;
              })}
            </ol>
            <p className="text-sm">{row.earnedDays.length} / {REWARD_SHARE_DAYS} {L("days earned. A day is added after its check-in is verified or excused by an admin.")}</p>
          </section>
        ))}
      </div>
    </details>
  );
}
