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
export async function deleteTester(t: { id: string; app_id: string }) {
  await removeFiles(`${t.app_id}/${t.id}`);
  const { error } = await adminClient().from("testers").delete().eq("id", t.id);
  if (error) throw error;
}
