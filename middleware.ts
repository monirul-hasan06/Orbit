import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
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
<<<<<<< HEAD
  const q = req.nextUrl.searchParams;
  const source = q.get("ref") ? `ref:${q.get("ref")}` : q.get("src");
  if (source) res.cookies.set("source", source.slice(0, 80), { maxAge: 604800, sameSite: "lax" });
  return res;
}
export const config = { matcher: ["/dashboard/:path*", "/admin/:path*", "/reset", "/api/checkins", "/api/export", "/api/payouts"] };
=======
  return res;
}
export const config = { matcher: ["/dashboard/:path*", "/admin/:path*", "/reset", "/api/checkins", "/api/export"] };
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
