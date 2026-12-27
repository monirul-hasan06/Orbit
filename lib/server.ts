import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isPrimaryAdminEmail } from "@/lib/admin-identity";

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
  let user: User | null = null;
  try {
    const { data, error } = await (await serverClient()).auth.getUser();
    if (!error) user = data.user;
  } catch {
    // Expired or malformed browser sessions should go back through login,
    // instead of turning protected pages into a server error.
  }
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  const email = user.email?.toLowerCase();
  if (!email || !user.email_confirmed_at) redirect("/dashboard");
  if (isPrimaryAdminEmail(email)) return { user, isSuper: true };
  const { data } = await adminClient().from("admin_users").select("email").eq("email", email).eq("is_active", true).maybeSingle();
  if (!data) redirect("/dashboard");
  return { user, isSuper: false };
}
