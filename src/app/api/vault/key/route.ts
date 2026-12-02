import { NextResponse, type NextRequest } from "next/server";
import { accessCookie, contentKeyFor, readAccess } from "@/lib/vault/access";

/** Trades an opened access link (the cookie) for the set's content key. */
export function GET(request: NextRequest) {
  const set = new URL(request.url).searchParams.get("set") ?? "";
  const state = readAccess(request.cookies.get(accessCookie(set))?.value, set);
  const headers = { "Cache-Control": "no-store" };
  if (!state) return NextResponse.json({ state: "none" }, { status: 401, headers });
  if (typeof state === "string") {
    const response = NextResponse.json({ state }, { status: 401, headers });
    response.cookies.delete(accessCookie(set));
    return response;
  }
  const key = contentKeyFor(set);
  if (!key) return NextResponse.json({ state: "unavailable" }, { status: 503, headers });
  return NextResponse.json({ state: "open", key: key.toString("base64"), email: state.e, expires: state.x }, { headers });
}
