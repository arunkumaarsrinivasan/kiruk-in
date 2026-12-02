import { NextResponse, type NextRequest } from "next/server";
import { ajForm } from "@/lib/arcjet";
import { accessReady, cleanRequest, signRequest } from "@/lib/vault/access";
import { requestMail, send } from "@/lib/vault/mail";
import { vaultEntry } from "@/lib/vault/server";

/** A visitor asks to see a locked set. Arun gets an email with a review link; nothing is stored. */
export async function POST(request: NextRequest) {
  if (ajForm) {
    const decision = await ajForm.protect(request);
    if (decision.isDenied()) {
      return NextResponse.json(
        { error: decision.reason.isRateLimit() ? "Too many requests from here. Try again in a few minutes." : "This request was blocked." },
        { status: decision.reason.isRateLimit() ? 429 : 403 },
      );
    }
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Fill in your name and email." }, { status: 400 });
  }

  // a field people never see; a form filler that fills it gets a quiet yes
  if (typeof body.website === "string" && body.website.trim()) return NextResponse.json({ ok: true });

  const set = typeof body.set === "string" ? body.set : "";
  const entry = vaultEntry(set);
  if (!entry || !accessReady(set)) {
    return NextResponse.json({ error: "Requests for this gallery are not open right now. Write to Arun from the contact page." }, { status: 404 });
  }

  const input = cleanRequest(body);
  if (typeof input === "string") return NextResponse.json({ error: input }, { status: 400 });

  const token = signRequest(set, input.email, input.name, input.note);
  const reviewUrl = `${new URL(request.url).origin}/access/review?t=${encodeURIComponent(token)}`;
  try {
    await send(requestMail({ title: entry.title, ...input, reviewUrl }));
  } catch (error) {
    console.error("[vault] request mail failed", error);
    return NextResponse.json({ error: "The request did not go through. Try again, or write from the contact page." }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
