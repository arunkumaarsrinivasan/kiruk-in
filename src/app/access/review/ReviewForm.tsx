"use client";

import { useRef, useState, type FormEvent } from "react";

type Done = { kind: "approved"; id: string; expires: number } | { kind: "declined"; notified: boolean };

const day = (seconds: number) => new Date(seconds * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Approve with a length, or decline with or without a note. One tap each. */
export function ReviewForm({ token, name, email }: { token: string; name: string; email: string }) {
  const first = name.split(" ")[0];
  const [busy, setBusy] = useState<"approve" | "decline" | null>(null);
  const [declining, setDeclining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const result = useRef<HTMLParagraphElement>(null);

  async function decide(body: Record<string, unknown>, kind: "approve" | "decline") {
    if (busy) return;
    setBusy(kind);
    setError(null);
    try {
      const response = await fetch("/api/vault/decide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ t: token, ...body }),
      });
      const answer = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; id?: string; expires?: number };
      if (!response.ok || !answer.ok) {
        setError(answer.error ?? "That did not go through. Try again.");
        return;
      }
      setDone(kind === "approve" ? { kind: "approved", id: answer.id ?? "", expires: answer.expires ?? 0 } : { kind: "declined", notified: body.notify !== false });
      requestAnimationFrame(() => result.current?.focus());
    } catch {
      setError("You seem to be offline. Try again when you're connected.");
    } finally {
      setBusy(null);
    }
  }

  function onApprove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    decide({ decision: "approve", days: Number(new FormData(event.currentTarget).get("days")) }, "approve");
  }

  if (done?.kind === "approved") {
    return (
      <>
        <p ref={result} tabIndex={-1} className="vr__done" role="status">
          Sent. {first} has a link at {email} that opens the gallery until {day(done.expires)}.
        </p>
        <p className="vr__small">
          To stop that link early: <code>npm run vault:revoke -- --link {done.id}</code>, then deploy.
        </p>
      </>
    );
  }
  if (done?.kind === "declined") {
    return (
      <p ref={result} tabIndex={-1} className="vr__done" role="status">
        {done.notified ? `Declined. ${first} got a short, friendly no.` : "Declined. Nothing was sent."}
      </p>
    );
  }

  return (
    <form onSubmit={onApprove}>
      <fieldset className="vr__fieldset">
        <legend className="vr__legend">The link works for</legend>
        <div className="vr__choices">
          {[7, 30, 90].map((days) => (
            <label key={days} className="vr__choice">
              <input type="radio" name="days" value={days} defaultChecked={days === 30} />
              <span>{days} days</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="vr__actions">
        <button type="submit" className="vr__btn" disabled={!!busy}>
          {busy === "approve" ? "Sending…" : `Approve and email ${first}`}
        </button>
        {declining ? null : (
          <button type="button" className="vr__btn vr__btn--quiet" disabled={!!busy} onClick={() => setDeclining(true)}>
            Decline
          </button>
        )}
      </div>

      {declining ? (
        <div className="vr__ask">
          <p style={{ margin: 0 }}>Send {first} a short, friendly no, or decline without a word?</p>
          <div className="vr__actions">
            <button type="button" className="vr__btn vr__btn--quiet" disabled={!!busy} onClick={() => decide({ decision: "decline", notify: true }, "decline")}>
              {busy === "decline" ? "Sending…" : "Send a short no"}
            </button>
            <button type="button" className="vr__btn vr__btn--quiet" disabled={!!busy} onClick={() => decide({ decision: "decline", notify: false }, "decline")}>
              Decline quietly
            </button>
            <button type="button" className="vr__btn vr__btn--quiet" disabled={!!busy} onClick={() => setDeclining(false)}>
              Back
            </button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p className="vr__error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
