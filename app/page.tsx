import Link from "next/link";
import { cookies } from "next/headers";
import { tr } from "@/lib/lang";
export default async function Home() {
  const L = tr((await cookies()).get("lang")?.value ?? "en");
  return (
    <main className="wrap">
      <p className="font-bold text-teal-700">Orbit</p>
      <h1 className="text-3xl font-bold">{L("Test an Android app for 14 days")}</h1>
      <p>{L("Join a closed test, check in daily and get paid for your testing work.")}</p>
      <Link href="/login" className="btn block text-center">{L("Join or log in")}</Link>
      <Link href="/faq" className="block underline">{L("Rules and privacy")}</Link>
      <Link href="/paid-testers" className="block underline">{L("Public paid testers")}</Link>
      <footer className="pt-24 text-center text-xs text-slate-500"><Link href="/admin">Admin</Link></footer>
    </main>
  );
}
