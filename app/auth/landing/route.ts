import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { adminClient, serverClient } from "@/lib/server";
import { isPrimaryAdminEmail } from "@/lib/admin-identity";

export async function GET(req: Request) {
  let user: User | null = null;
  try {
    const { data, error } = await (await serverClient()).auth.getUser();
    if (!error) user = data.user;
  } catch {
    // Treat unreadable or expired sessions as signed out.
  }
  if (!user) return NextResponse.redirect(new URL("/login", req.url));

  const email = user.email?.trim().toLowerCase() ?? "";
  let isAdmin = isPrimaryAdminEmail(email);
  if (!isAdmin && email) {
    try {
      const { data, error } = await adminClient().from("admin_users").select("email")
        .eq("email", email).eq("is_active", true).maybeSingle();
      isAdmin = !error && !!data;
    } catch {
      isAdmin = false;
    }
  }
  return NextResponse.redirect(new URL(isAdmin ? "/admin" : "/dashboard", req.url));
}
