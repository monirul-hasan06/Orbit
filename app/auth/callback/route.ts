import { NextResponse } from "next/server";
import { serverClient } from "@/lib/server";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") === "/reset" ? "/reset" : "/auth/landing";
  if (code) {
    const { error } = await (await serverClient()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url));
  }
  return NextResponse.redirect(new URL("/login", url));
}
