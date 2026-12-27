import Link from "next/link";
import { cookies } from "next/headers";
import { tr } from "@/lib/lang";
export default async function Home() {
  const L = tr((await cookies()).get("lang")?.value ?? "en");
  return (
    <main className="wrap max-w-5xl pt-20">
      <section className="panel overflow-hidden border-teal-100 bg-gradient-to-br from-white via-white to-teal-50 p-7 sm:p-12 dark:border-teal-950 dark:from-slate-900 dark:via-slate-900 dark:to-teal-950">
        <p className="eyebrow">Orbit · {L("Closed testing, made clear")}</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">{L("Test Android apps and earn rewards")}</h1>
        <p className="mt-4 max-w-2xl text-lg leading-8 text-slate-600 dark:text-slate-300">{L("Join a closed test, check in daily and get paid for your testing work.")}</p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link href="/login" className="btn">{L("Join or log in")}</Link>
          <Link href="/faq" className="rounded-xl border border-slate-300 px-4 py-3 text-center font-semibold dark:border-slate-700">{L("Rules and privacy")}</Link>
        </div>
        <Link href="/paid-testers" className="mt-5 inline-block text-sm font-medium">{L("Public paid testers")}</Link>
      </section>
      <footer className="pt-3 text-center text-sm text-slate-500"><Link href="/admin">{L("Admin sign in")}</Link></footer>
    </main>
  );
}
