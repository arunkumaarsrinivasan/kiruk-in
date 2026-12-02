import { NextResponse, type NextRequest } from "next/server";
import { accessCookie } from "@/lib/vault/access";

/** Forgets an opened link in this browser. The emailed link still opens it again. */
export function POST(request: NextRequest) {
  const set = new URL(request.url).searchParams.get("set") ?? "";
  const response = NextResponse.json({ ok: true });
  if (/^[a-z0-9-]+$/.test(set)) response.cookies.delete(accessCookie(set));
  return response;
}
