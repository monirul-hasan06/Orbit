import "server-only";
import { adminClient, requireAdmin } from "@/lib/server";

export async function access() {
  const { user, isSuper } = await requireAdmin();
  const email = user.email!.toLowerCase();
  const db = adminClient();
  const { data } = isSuper ? { data: null } : await db.from("admin_users").select("app_ids,permissions").eq("email", email).eq("is_active", true).single();
  const inScope = (appId: string) => isSuper || !data?.app_ids || data.app_ids.includes(appId);
  const can = (perm: string, appId: string) => isSuper || (inScope(appId) && data?.permissions?.[perm] === true);
  const log = async (app_id: string, action: string, target: string) => {
    await db.from("activity_logs").insert({ admin_email: email, app_id, action, target });
  };
  return { db, isSuper, inScope, can, log };
}
