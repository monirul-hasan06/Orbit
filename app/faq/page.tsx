import { cookies } from "next/headers";
import { tr } from "@/lib/lang";
export default async function Faq() {
  const L = tr((await cookies()).get("lang")?.value ?? "en");
  const rows = [
    ["How do I take part?", "Apply, wait for approval, open the Play opt-in link, stay opted in, then send your daily check-in photos to the admin through WhatsApp. Your day share is added after the check-in is verified or excused."],
    ["When am I paid?", "After you complete the required test days and an admin marks your tester record complete. Your earned day shares are visible in your balance; payout is recorded after the admin sends it to your bKash or Nagad number."],
    ["What if I miss a day?", "Each test shows its grace days and miss limit on the application form."],
    ["What data is stored?", "Name, Gmail, phone details, payment number, check-in status, notes and feedback. Daily check-in photos are sent through WhatsApp and are not stored in Orbit. Older screenshots already uploaded to Orbit are removed after the app's configured retention period."],
    ["Reviews", "You are paid for testing only, never for ratings or reviews."],
  ];
  return <main className="wrap"><h1 className="text-2xl font-bold">{L("Rules and privacy")}</h1>{rows.map(([q, a]) => <section key={q}><h2 className="font-semibold">{L(q)}</h2><p>{L(a)}</p></section>)}</main>;
}
