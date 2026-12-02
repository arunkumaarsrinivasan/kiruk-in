import { NextResponse, type NextRequest } from "next/server";
import { contentKeyFor, readRequest } from "@/lib/vault/access";

/**
 * The review page shows Arun what a person would see. The signed request
 * token is the permission: it reached only his inbox, and it can already
 * approve the request, so it may also show him the set.
 */
export async function POST(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  let token: unknown;
  try {
    token = ((await request.json()) as { t?: unknown }).t;
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400, headers });
  }
  const claim = readRequest(typeof token === "string" ? token : null);
  if (!claim || claim === "expired") return NextResponse.json({ error: "Not a valid request." }, { status: 401, headers });
  const key = contentKeyFor(claim.s);
  if (!key) return NextResponse.json({ error: "No key here." }, { status: 503, headers });
  return NextResponse.json({ key: key.toString("base64") }, { headers });
}
