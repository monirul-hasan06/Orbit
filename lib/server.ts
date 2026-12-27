import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function serverClient() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try { list.forEach((c) => store.set(c.name, c.value, c.options)); } catch {}
      },
    },
  });
}

export const adminClient = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });

export async function requireUser() {
  const { data } = await (await serverClient()).auth.getUser();
  if (!data.user) redirect("/login");
  return data.user;
}

export async function requireAdmin() {
  const user = await requireUser();
  const email = user.email?.toLowerCase();
  if (!email || !user.email_confirmed_at) redirect("/dashboard");
  const supers = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase());
  if (supers.includes(email)) return { user, isSuper: true };
  const { data } = await adminClient().from("admin_users").select("is_super_admin").eq("email", email).eq("is_active", true).maybeSingle();
  if (!data) redirect("/dashboard");
  return { user, isSuper: data.is_super_admin as boolean };
}
