import Link from "next/link";
import { redirect } from "next/navigation";
import { access } from "@/lib/guard";
import { saveAdmin } from "../extra";
import { cookies } from "next/headers";
import { tr } from "@/lib/lang";

const perms = ["approve_testers", "verify_checkins", "announcements", "mark_paid", "ban", "manage_apps", "danger_zone"];

export default async function Team({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { db, isSuper } = await access();
  const L = tr((await cookies()).get("lang")?.value ?? "en");
  if (!isSuper) redirect("/admin");
  const { msg } = await searchParams;
  const { data: admins } = await db.from("admin_users").select("*");
  const { data: apps } = await db.from("apps").select("id,name");
  return (
    <main className="wrap">
      <Link href="/admin" className="underline">{L("Back to admin")}</Link>
      <h1 className="text-2xl font-bold">{L("Co-admins")}</h1>
      <p role="status">{msg?.slice(0, 80)}</p>
      {[...(admins ?? []), { email: "", permissions: {}, app_ids: null, is_active: true }].map((a: any) => (
        <form key={a.email || "new"} action={saveAdmin} className="space-y-2 border-t pt-3">
          <input name="email" type="email" required defaultValue={a.email} readOnly={!!a.email} placeholder={L("New admin Gmail")} className="input" />
          {perms.map((p) => <label key={p} className="flex gap-2"><input type="checkbox" name="perm" value={p} defaultChecked={!!a.permissions[p]} />{L(p.replaceAll("_", " "))}</label>)}
          <p className="font-semibold">{L("Limit to apps (none ticked means all)")}</p>
          {apps?.map((x) => <label key={x.id} className="flex gap-2"><input type="checkbox" name="apps" value={x.id} defaultChecked={a.app_ids?.includes(x.id)} />{x.name}</label>)}
          <label className="flex gap-2"><input type="checkbox" name="active" defaultChecked={a.is_active} />{L("Active")}</label>
          <button className="btn">{L("Save admin")}</button>
        </form>
      ))}
    </main>
  );
}
