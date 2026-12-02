import { NextResponse, type NextRequest } from "next/server";
import { accessCookie, cookieOptions, linkSet, readAccess } from "@/lib/vault/access";
import { vaultEntry } from "@/lib/vault/server";

/**
 * The link in the approval email. It keeps the access token in an httpOnly
 * cookie for this browser and goes on to the viewing page, which unlocks
 * itself. A link that no longer works lands on the same page with a reason.
 */
export function GET(request: NextRequest) {
  const url = new URL(request.url);
  const token = url.searchParams.get("t");
  const state = readAccess(token);
  const set = linkSet(token);
  const target = new URL(set && vaultEntry(set) ? `/access/${set}` : "/work", url.origin);

  if (!state || typeof state === "string") {
    target.searchParams.set("link", state ?? "invalid");
    return NextResponse.redirect(target, 303);
  }
  const response = NextResponse.redirect(target, 303);
  response.cookies.set(accessCookie(state.s), token!, cookieOptions(state));
  // the token stays out of the history and referrers of the page that follows
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
