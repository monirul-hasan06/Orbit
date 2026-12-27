import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (url && key) {
      const supabase = createServerClient(url, key, {
        cookies: {
          getAll: () => req.cookies.getAll(),
          setAll: (list) => {
            list.forEach((c) => req.cookies.set(c.name, c.value));
            res = NextResponse.next({ request: req });
            list.forEach((c) => res.cookies.set(c.name, c.value, c.options));
          },
        },
      });
      await supabase.auth.getUser();
    }
  } catch {
    // Session refresh is best-effort here. Server routes still verify the
    // user before returning protected data; a refresh outage must not turn
    // every /admin and /dashboard request into a middleware 500.
  }
  const q = req.nextUrl.searchParams;
  const source = q.get("ref") ? `ref:${q.get("ref")}` : q.get("src");
  if (source) res.cookies.set("source", source.slice(0, 80), { maxAge: 604800, sameSite: "lax" });
  return res;
}
export const config = { matcher: ["/dashboard/:path*", "/admin/:path*", "/reset", "/api/checkins", "/api/export", "/api/payouts"] };
