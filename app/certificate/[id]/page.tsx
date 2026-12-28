import { notFound } from "next/navigation";
import { adminClient, requireUser } from "@/lib/server";
import { cookies } from "next/headers";
import { tr } from "@/lib/lang";
import OrbitLogo from "@/app/OrbitLogo";

export default async function Certificate({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const L = tr((await cookies()).get("lang")?.value ?? "en");
  const { id } = await params;
  const { data: t } = await adminClient().from("testers").select("full_name,reward_days_total,apps(name,required_days)").eq("id", id).eq("user_id", user.id).eq("status", "completed").maybeSingle();
  if (!t) notFound();
  const app = t.apps as unknown as { name: string; required_days: number };
  return (
    <main className="mx-auto my-10 max-w-xl space-y-4 border-4 border-teal-700 p-10 text-center">
      <OrbitLogo size="large" href={null} className="mx-auto justify-center" />
      <h1 className="text-3xl font-bold">{L("Verified beta tester")}</h1>
      <p className="text-2xl">{t.full_name}</p>
      <p>{L("completed")} {t.reward_days_total ?? app.required_days} {L("days of testing for")} {app.name}.</p>
      <p className="text-sm print:hidden">{L("Use your browser’s Print option to save this as a PDF.")}</p>
    </main>
  );
}
