import "server-only";
import { adminClient } from "@/lib/server";

export async function removeFiles(prefix: string) {
  const store = adminClient().storage.from("screenshots");
  for (;;) {
    const { data, error } = await store.list(prefix, { limit: 100 });
    if (error) throw error;
    if (!data.length) return;
    const files = data.filter((x) => x.id).map((x) => `${prefix}/${x.name}`);
    for (const dir of data.filter((x) => !x.id)) await removeFiles(`${prefix}/${dir.name}`);
    if (files.length) { const r = await store.remove(files); if (r.error || !r.data.length) throw new Error("remove failed"); }
  }
}
export async function deleteTester(t: { id: string; app_id: string; user_id?: string | null }, deleteAccount = false) {
  await removeFiles(`${t.app_id}/${t.id}`);
  const db = adminClient();
  if (deleteAccount && t.user_id) {
    const { count, error: countError } = await db.from("testers").select("id", { count: "exact", head: true }).eq("user_id", t.user_id);
    if (countError) throw countError;
    if (count === 1) {
      const { data } = await db.auth.admin.getUserById(t.user_id);
      const userEmail = data.user?.email?.toLowerCase();
      const admins = (process.env.ADMIN_EMAILS ?? "").toLowerCase().split(",").map((e) => e.trim());
      if (userEmail && !admins.includes(userEmail)) {
        const { data: admin, error: adminError } = await db.from("admin_users").select("email").eq("email", userEmail).maybeSingle();
        if (adminError) throw adminError;
        if (!admin) {
          const { error: authError } = await db.auth.admin.deleteUser(t.user_id);
          if (authError) throw authError;
          return; // Auth deletion cascades to the last tester record.
        }
      }
    }
  }
  const { error } = await db.from("testers").delete().eq("id", t.id);
  if (error) throw error;
}
