import { cookies } from "next/headers";
import { tr } from "@/lib/lang";

export default async function Loading() {
  const L = tr((await cookies()).get("lang")?.value ?? "en");
  return (
    <main className="wrap max-w-4xl" aria-busy="true" aria-live="polite">
      <div role="status" className="panel flex min-h-56 flex-col items-center justify-center gap-4 text-center">
        <span aria-hidden="true" className="h-9 w-9 animate-spin rounded-full border-4 border-teal-700/20 border-t-teal-700 dark:border-teal-300/20 dark:border-t-teal-300" />
        <p className="font-semibold">{L("Loading Orbit…")}</p>
        <span className="sr-only">{L("Please wait while the page loads.")}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2" aria-hidden="true">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      </div>
    </main>
  );
}
