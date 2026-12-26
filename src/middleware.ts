import { NextRequest, NextResponse } from "next/server";
import { aj } from "@/lib/arcjet";

/**
 * Shield, bot and rate protection for the API.
 *
 * Next only runs this file from `src/`, next to `app`; at the repo root it is
 * ignored without a word. It covers `/api` alone on purpose: pages and files
 * are static and served from the edge, and one page view fetches enough
 * pictures and fonts to use up a per-minute limit by itself. The speed guard
 * (scripts/perf/guard.mjs) holds both rules.
 */
export const config = { matcher: ["/api/:path*"] };

/** These call Arcjet in their handler with stricter rules of their own; one check is enough. */
const SELF_GUARDED = new Set(["/api/analytics", "/api/contact", "/api/github", "/api/vault/request", "/api/visitors"]);

export async function middleware(request: NextRequest) {
  if (!aj || SELF_GUARDED.has(request.nextUrl.pathname)) return NextResponse.next();

  const decision = await aj.protect(request);
  if (!decision.isDenied()) return NextResponse.next();

  return decision.reason.isRateLimit()
    ? NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 })
    : NextResponse.json({ error: "Request blocked." }, { status: 403 });
}
