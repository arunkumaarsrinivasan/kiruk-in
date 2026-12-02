"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Board, Node, Person, Wire } from "@/components/work-vault/board";
import { CanvasFrame } from "@/components/work-vault/CanvasFrame";
import { ghostData, ghostResolve } from "@/components/work-vault/ghost";
import { useAtlas } from "@/components/work-vault/OpenedVault";
import "@/components/work-vault/vault.css";
import { fetchManifest, importKey, openMeta } from "@/lib/vault/client";
import type { VaultManifest, VaultMeta } from "@/lib/vault/format";

type Done = { kind: "approved"; id: string; expires: number } | { kind: "declined"; notified: boolean };

const day = (seconds: number) => new Date(seconds * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/**
 * Arun's side of the board: the person who asked, his decision, and the file
 * they would see, drawn with its real screens. Approving turns both wires
 * solid; declining cuts them.
 */
export function ReviewBoard({
  token,
  set,
  title,
  name,
  email,
  note,
  askedOn,
}: {
  token: string;
  set: string;
  title: string;
  name: string;
  email: string;
  note: string;
  askedOn: string;
}) {
  const first = name.split(" ")[0];
  const [done, setDone] = useState<Done | null>(null);
  const [manifest, setManifest] = useState<VaultManifest | null>(null);
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [meta, setMeta] = useState<VaultMeta | null>(null);
  const { data, resolve } = useAtlas(set, key, meta);

  // the file as they would see it, opened with this request's own permission
  useEffect(() => {
    let live = true;
    (async () => {
      const m = await fetchManifest(set).catch(() => null);
      if (!live || !m) return;
      setManifest(m);
      try {
        const r = await fetch("/api/vault/review-key", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ t: token }),
        });
        if (!r.ok) return;
        const k = await importKey(Uint8Array.from(atob(((await r.json()) as { key: string }).key), (c) => c.charCodeAt(0)));
        const mt = await openMeta(m, k);
        if (!live) return;
        setKey(k);
        setMeta(mt);
      } catch {
        // the board still works without the preview
      }
    })();
    return () => {
      live = false;
    };
  }, [set, token]);

  const ghost = useMemo(() => (manifest?.skeleton ? ghostData(manifest.skeleton) : null), [manifest]);
  const ghostR = useMemo(() => (ghost ? ghostResolve(ghost) : null), [ghost]);
  const frames = manifest?.skeleton ? manifest.skeleton.clusters.reduce((n, c) => n + c.n, 0) : null;

  const wire: "idle" | "live" | "done" = done?.kind === "approved" ? "done" : done?.kind === "declined" ? "idle" : "live";
  const frameTag =
    done?.kind === "approved" ? `open for ${first} until ${day(done.expires)}` : done?.kind === "declined" ? "stays locked" : frames ? `${frames} frames · what ${first} will see` : "what they will see";

  return (
    <Board label={`${name}'s request to see ${title}`}>
      <Node name="Asked" tag={askedOn}>
        <Person initial={first.slice(0, 1).toUpperCase()} name={name} line={email} />
        <p className="vr-note">{note || "No note."}</p>
      </Node>

      <Wire state={done ? (done.kind === "approved" ? "done" : "idle") : "live"} />

      <Node name="You" tag={done ? (done.kind === "approved" ? "approved" : "declined") : "deciding"}>
        <Decide token={token} first={first} email={email} done={done} onDone={setDone} />
      </Node>

      <Wire state={wire === "live" ? "idle" : wire} />

      <Node name={title.split(",")[0]} kind="frame" wide tag={frameTag}>
        {data && resolve ? (
          <CanvasFrame data={data} resolve={resolve} />
        ) : ghost && ghostR ? (
          <CanvasFrame data={ghost} resolve={ghostR} />
        ) : (
          <div className="vx-blank">
            <p className="wv__note">The file</p>
          </div>
        )}
      </Node>
    </Board>
  );
}

/** Approve with a length, or decline with or without a note. One tap each. */
function Decide({ token, first, email, done, onDone }: { token: string; first: string; email: string; done: Done | null; onDone: (d: Done) => void }) {
  const [busy, setBusy] = useState<"approve" | "decline" | null>(null);
  const [declining, setDeclining] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
      onDone(kind === "approve" ? { kind: "approved", id: answer.id ?? "", expires: answer.expires ?? 0 } : { kind: "declined", notified: body.notify !== false });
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
        <p ref={result} tabIndex={-1} className="vr-done" role="status">
          Sent. {first} has a link at {email} that opens it until {day(done.expires)}.
        </p>
        <p className="vr-small">
          To stop it early: <code>npm run vault:revoke -- --link {done.id}</code>, then deploy.
        </p>
      </>
    );
  }
  if (done?.kind === "declined") {
    return (
      <p ref={result} tabIndex={-1} className="vr-done" role="status">
        {done.notified ? `Declined. ${first} got a short, friendly no.` : "Declined. Nothing was sent."}
      </p>
    );
  }

  return (
    <form onSubmit={onApprove} className="vr-form">
      <fieldset className="vr-fieldset">
        <legend className="vr-legend">Open it for</legend>
        <div className="vr-choices">
          {[7, 30, 90].map((days) => (
            <label key={days} className="vr-choice">
              <input type="radio" name="days" value={days} defaultChecked={days === 30} />
              <span>{days} days</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" className="wv__submit vr-approve" disabled={!!busy}>
        {busy === "approve" ? "Sending…" : `Approve and email ${first}`}
      </button>
      {declining ? (
        <div className="vr-decline">
          <button type="button" className="wv__ghost" disabled={!!busy} onClick={() => decide({ decision: "decline", notify: true }, "decline")}>
            {busy === "decline" ? "Sending…" : "Send a short no"}
          </button>
          <button type="button" className="wv__ghost" disabled={!!busy} onClick={() => decide({ decision: "decline", notify: false }, "decline")}>
            Decline quietly
          </button>
          <button type="button" className="wv__text" onClick={() => setDeclining(false)}>
            Back
          </button>
        </div>
      ) : (
        <button type="button" className="wv__text" disabled={!!busy} onClick={() => setDeclining(true)}>
          Decline
        </button>
      )}
      {error ? (
        <p className="wv__error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
