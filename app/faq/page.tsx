import { cookies } from "next/headers";
import { tr } from "@/lib/lang";
export default async function Faq() {
  const L = tr((await cookies()).get("lang")?.value ?? "en");
  const rows = [
    ["How do I take part?", "Apply, wait for approval, open the Play opt-in link, stay opted in and submit a screenshot each day."],
    ["When am I paid?", "After your required days are verified. Payment goes to your bKash or Nagad number."],
    ["What if I miss a day?", "Each test shows its grace days and miss limit on the application form."],
    ["What data is stored?", "Name, Gmail, phone details, payment number, check-in status, notes and feedback. Daily check-in photos are sent through WhatsApp and are not stored in Orbit. Older screenshots already uploaded to Orbit are removed after the app's configured retention period."],
    ["Reviews", "You are paid for testing only, never for ratings or reviews."],
  ];
  return <main className="wrap"><h1 className="text-2xl font-bold">{L("Rules and privacy")}</h1>{rows.map(([q, a]) => <section key={q}><h2 className="font-semibold">{L(q)}</h2><p>{L(a)}</p></section>)}</main>;
}
