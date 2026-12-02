import { NextResponse, type NextRequest } from "next/server";
import { accessReady, readRequest, signAccess } from "@/lib/vault/access";
import { approvedMail, declinedMail, send } from "@/lib/vault/mail";
import { vaultEntry } from "@/lib/vault/server";

const DAYS = new Set([7, 30, 90]);

/**
 * Arun's answer, from the review page. The signed request token is the
 * permission: only his inbox ever had it. Approving mails the visitor an
 * access link; declining mails a short note, or nothing.
 */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  const claim = readRequest(typeof body.t === "string" ? body.t : null);
  if (claim === "expired") return NextResponse.json({ error: "This request is over 30 days old. Ask them to request again." }, { status: 410 });
  if (!claim) return NextResponse.json({ error: "This review link is not valid." }, { status: 400 });

  const entry = vaultEntry(claim.s);
  if (!entry || !accessReady(claim.s)) return NextResponse.json({ error: "This gallery has no key on this deployment." }, { status: 404 });

  try {
    if (body.decision === "approve") {
      const days = Number(body.days);
      if (!DAYS.has(days)) return NextResponse.json({ error: "Pick how long the link works." }, { status: 400 });
      const { token, claim: access } = signAccess(claim, days);
      const openUrl = `${new URL(request.url).origin}/api/vault/open?t=${encodeURIComponent(token)}`;
      await send(approvedMail({ title: entry.title, name: claim.n, email: claim.e, openUrl, expires: access.x }));
      return NextResponse.json({ ok: true, id: access.i, expires: access.x });
    }
    if (body.decision === "decline") {
      if (body.notify !== false) await send(declinedMail({ title: entry.title, name: claim.n, email: claim.e }));
      return NextResponse.json({ ok: true });
    }
  } catch (error) {
    console.error("[vault] decision mail failed", error);
    return NextResponse.json({ error: "The email did not send. Try again in a moment." }, { status: 502 });
  }
  return NextResponse.json({ error: "Bad request." }, { status: 400 });
}
