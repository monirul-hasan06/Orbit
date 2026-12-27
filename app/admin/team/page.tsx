import Link from "next/link";
import { redirect } from "next/navigation";
import { access } from "@/lib/guard";
import { saveAdmin } from "../extra";
import { cookies } from "next/headers";
import { tr } from "@/lib/lang";
import { primaryAdminEmail } from "@/lib/admin-identity";
import LoadingButton from "../../LoadingButton";

const perms = ["approve_testers", "verify_checkins", "announcements", "mark_paid", "ban", "manage_apps", "danger_zone"];

export default async function Team({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { db, isSuper } = await access();
  const L = tr((await cookies()).get("lang")?.value ?? "en");
  if (!isSuper) redirect("/admin");
  const { msg } = await searchParams;
  const primary = primaryAdminEmail();
  const { data: admins } = await db.from("admin_users").select("*");
  const { data: apps } = await db.from("apps").select("id,name");
  return (
    <main className="wrap max-w-5xl">
      <Link href="/admin" className="text-sm font-semibold text-teal-800 underline dark:text-teal-300">{L("Back to admin")}</Link>
      <header className="panel">
        <p className="eyebrow">Orbit · {L("Access control")}</p>
        <h1 className="text-3xl font-bold">{L("Co-admins")}</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">{L("Only the primary admin can manage co-admins. Each co-admin needs an Orbit account with the same email, and receives only the permissions and app access selected here.")}</p>
        <p className="mt-3 rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-950 dark:bg-teal-950 dark:text-teal-100"><b>{L("Primary admin")}</b>: {primary} <span className="ml-1">· {L("Full access; managed by deployment settings")}</span></p>
      </header>
      {msg && <p role="status" className="notice">{L(msg.slice(0, 80))}</p>}
      <section className="grid gap-4 lg:grid-cols-2">
      {[...(admins ?? []).filter((a: any) => a.email !== primary), { email: "", permissions: {}, app_ids: null, is_active: true }].map((a: any) => (
        <form key={a.email || "new"} action={saveAdmin} className="panel space-y-3">
          <div><p className="eyebrow">{a.email ? L("Co-admin account") : L("Add co-admin")}</p><label className="field-label">{L("Admin email")}<input name="email" type="email" required defaultValue={a.email} readOnly={!!a.email} placeholder="name@gmail.com" className="input" /></label></div>
          <fieldset className="space-y-2"><legend className="mb-2 font-semibold">{L("Permissions")}</legend>{perms.map((p) => <label key={p} className="check-row"><input type="checkbox" name="perm" value={p} defaultChecked={!!a.permissions[p]} />{L(p.replaceAll("_", " "))}</label>)}</fieldset>
          <fieldset className="space-y-2"><legend className="mb-2 font-semibold">{L("App access")}</legend><p className="text-sm text-slate-600 dark:text-slate-300">{L("Select at least one app. No selection gives no app access.")}</p>{apps?.map((x) => <label key={x.id} className="check-row"><input type="checkbox" name="apps" value={x.id} defaultChecked={a.app_ids?.includes(x.id)} />{x.name}</label>)}</fieldset>
          <label className="check-row"><input type="checkbox" name="active" defaultChecked={a.is_active} />{L("Active")}</label>
          <LoadingButton className="btn" pendingText={L("Saving…")}>{L("Save admin")}</LoadingButton>
        </form>
      ))}
      </section>
    </main>
  );
}
