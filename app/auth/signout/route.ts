import { NextResponse } from "next/server";
import { serverClient } from "@/lib/server";

export async function POST(req: Request) {
  await (await serverClient()).auth.signOut();
  return NextResponse.redirect(new URL("/", req.url), 303);
}
