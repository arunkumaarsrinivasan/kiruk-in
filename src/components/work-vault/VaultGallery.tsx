"use client";

import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import {
  canDecrypt,
  fetchManifest,
  forgetKey,
  importKey,
  openMeta,
  recallKey,
  rememberKey,
  unlock,
} from "@/lib/vault/client";
import { DEFAULT_GROUPS, type VaultManifest, type VaultMeta } from "@/lib/vault/format";
import { Board, Node, Person, Wire } from "./board";
import { CanvasFrame } from "./CanvasFrame";
import { ghostData, ghostResolve } from "./ghost";
import { OpenedVault } from "./OpenedVault";
import "./vault.css";

/**
 * A private set, as the visitor meets it: a small node graph on the atlas's
 * pale ground. You (a request card) wire to Arun, who wires to the work,
 * drawn as blank frames in its real shape until it opens.
 *
 *   ask      the You node holds the form; both wires are dashed
 *   asked    the You node shows who asked; a dot travels the wire to Arun
 *   open     the emailed link opened it: the atlas to explore, or a list
 *
 * A password, for someone Arun gave one to directly, is the quiet second way in.
 */

const DEFAULT_KINDS = DEFAULT_GROUPS.map((g) => g.label.toLowerCase()).join(", ");

type Via = { kind: "link"; email: string; expires: number } | { kind: "password" };
type Opened = { manifest: VaultManifest; key: CryptoKey; meta: VaultMeta; via: Via };
type Asked = { name: string; email: string; at: number };
type Phase = "checking" | "ask" | "asked" | "password" | "open" | "missing";
/** Why an access link did not open: from the link's redirect, or from the cookie it left. */
export type LinkState = "expired" | "revoked" | "invalid" | null;

const askedSlot = (set: string) => `vault-request:${set}`;

function readAsked(set: string): Asked | null {
  try {
    const raw = localStorage.getItem(askedSlot(set));
    return raw ? (JSON.parse(raw) as Asked) : null;
  } catch {
    return null;
  }
}
function writeAsked(set: string, asked: Asked | null) {
  try {
    if (asked) localStorage.setItem(askedSlot(set), JSON.stringify(asked));
    else localStorage.removeItem(askedSlot(set));
  } catch {
    // storage blocked: the "asked" note just won't survive a reload
  }
}

const day = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

const fromBase64 = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

export function VaultGallery({
  set,
  title,
  kinds = DEFAULT_KINDS,
  count: knownCount,
  link: linkFromUrl = null,
  children,
}: {
  set: string;
  title: string;
  kinds?: string;
  /** From the server, when this build carries the set. */
  count: number | null;
  link?: LinkState;
  children?: ReactNode;
}) {
  const id = useId();
  const [phase, setPhase] = useState<Phase>("checking");
  const [count, setCount] = useState(knownCount);
  const [shape, setShape] = useState<VaultManifest["skeleton"] | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [asked, setAsked] = useState<Asked | null>(null);
  const [link, setLink] = useState<LinkState>(linkFromUrl);
  /** Set when a visitor closes a gallery their emailed link opened. */
  const [closed, setClosed] = useState<string | null>(null);
  const manifest = useRef<Promise<VaultManifest | null> | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusTitle = useRef(false);

  // What this device already has: an opened link, a password key for this tab, or a request in flight.
  useEffect(() => {
    let live = true;
    const loading = fetchManifest(set);
    manifest.current = loading;
    // a link that did not open sends the visitor back to asking, with the reason
    let failedLink = linkFromUrl !== null;
    (async () => {
      const m = await loading.catch(() => null);
      if (!live) return;
      if (!m) {
        manifest.current = null;
        setPhase((p) => (p === "checking" ? "ask" : p));
        return;
      }
      setCount(m.count);
      setShape(m.skeleton ?? null);
      if (canDecrypt()) {
        try {
          const response = await fetch(`/api/vault/key?set=${encodeURIComponent(set)}`, { cache: "no-store" });
          const answer = (await response.json()) as { state: string; key?: string; email?: string; expires?: number };
          if (answer.state === "open" && answer.key) {
            const key = await importKey(fromBase64(answer.key));
            const meta = await openMeta(m, key);
            if (!live) return;
            setOpened({ manifest: m, key, meta, via: { kind: "link", email: answer.email ?? "", expires: (answer.expires ?? 0) * 1000 } });
            setPhase("open");
            // the request was answered: nothing left to wait for
            writeAsked(set, null);
            return;
          }
          if (answer.state === "expired" || answer.state === "revoked") {
            setLink(answer.state);
            failedLink = true;
          }
        } catch {
          // no access route here (a static copy of the site), or offline
        }
        const raw = recallKey(set);
        if (raw) {
          try {
            const key = await importKey(raw);
            const meta = await openMeta(m, key);
            if (!live) return;
            setOpened({ manifest: m, key, meta, via: { kind: "password" } });
            setPhase("open");
            return;
          } catch {
            forgetKey(set);
          }
        }
      }
      if (!live) return;
      if (failedLink) writeAsked(set, null);
      const before = failedLink ? null : readAsked(set);
      setAsked(before);
      setPhase(before ? "asked" : "ask");
    })();
    return () => {
      live = false;
    };
  }, [set, linkFromUrl]);

  useEffect(() => {
    if (focusTitle.current) heading.current?.focus();
    focusTitle.current = false;
  }, [phase]);

  /** Move to a phase and put focus on the box's title, so a screen reader hears what changed. */
  const go = (next: Phase) => {
    focusTitle.current = true;
    setPhase(next);
  };

  async function close() {
    const via = opened?.via;
    if (via?.kind === "link") {
      await fetch(`/api/vault/close?set=${encodeURIComponent(set)}`, { method: "POST" }).catch(() => {});
      setClosed(`Closed on this device. The link in your email opens it again until ${day(via.expires)}.`);
    }
    forgetKey(set);
    setOpened(null);
    go(asked ? "asked" : "ask");
  }

  const ghost = useMemo(() => (shape ? ghostData(shape) : null), [shape]);
  const ghostR = useMemo(() => (ghost ? ghostResolve(ghost) : null), [ghost]);
  const frames = shape ? shape.clusters.reduce((n, c) => n + c.n, 0) : null;
  const clusters = shape?.clusters.length ?? null;

  const linkNote =
    link === "expired"
      ? "That access link has expired. Ask again and Arun will send a fresh one."
      : link === "revoked"
        ? "That access link no longer works. You can ask again."
        : link === "invalid"
          ? "That link didn't work. It may have been cut short when it was copied. You can ask again."
          : null;

  const eyebrow =
    phase === "open"
      ? opened?.via.kind === "link"
        ? `Open for ${opened.via.email} until ${day(opened.via.expires)}`
        : "Open in this tab"
      : "Private · on request";

  const youTag = phase === "asked" ? "sent" : phase === "password" ? "password" : undefined;
  const toArun: "idle" | "live" | "done" = phase === "asked" ? "live" : "idle";

  return (
    <section className="wv" id={`vault-${set}`} aria-labelledby={`${id}-title`} data-phase={phase}>
      <div className="wv__head">
        <div className="wv__intro">
          <p className="ws-eyebrow">{eyebrow}</p>
          <h4 id={`${id}-title`} ref={heading} tabIndex={-1} className="wv__title">
            {title}
          </h4>
          {phase === "open" && opened ? (
            <p className="wv__why">Shared with you in confidence. Please keep it to yourself: no screenshots in decks, no forwarding.</p>
          ) : children ? (
            <div className="wv__why">{children}</div>
          ) : null}
        </div>
        {phase === "open" ? (
          <button type="button" className="wv__ghost" onClick={close}>
            Close
          </button>
        ) : null}
      </div>

      {phase === "open" && opened ? (
        <OpenedVault set={set} cryptoKey={opened.key} meta={opened.meta} />
      ) : (
        <Board label={`How to see ${title}`}>
          <Node name="You" tag={youTag}>
            <div aria-live="polite">
              {phase === "ask" ? (
                <AskForm
                  set={set}
                  notice={closed ?? linkNote}
                  onAsked={(a) => {
                    writeAsked(set, a);
                    setAsked(a);
                    setLink(null);
                    go("asked");
                  }}
                  onPassword={() => go("password")}
                />
              ) : phase === "asked" && asked ? (
                <AskedNote
                  asked={asked}
                  onAgain={() => {
                    writeAsked(set, null);
                    go("ask");
                  }}
                  onPassword={() => go("password")}
                />
              ) : phase === "password" ? (
                <PasswordForm
                  set={set}
                  manifest={manifest}
                  onOpen={(o) => {
                    setOpened(o);
                    go("open");
                  }}
                  onMissing={() => setPhase("missing")}
                  onBack={() => go(asked ? "asked" : "ask")}
                />
              ) : phase === "missing" ? (
                <p className="wv__note">The gallery is not on this copy of the site yet.</p>
              ) : (
                <p className="wv__note wv__note--quiet">Checking for access on this device…</p>
              )}
            </div>
          </Node>

          <Wire state={toArun} label={phase === "asked" ? "request" : undefined} />

          <Node name="Arun" kind="person">
            <Person
              initial="A"
              name="Arun"
              pulse={phase === "asked"}
              line={phase === "asked" ? "Has your request. He answers by email." : "Reads each request and opens it for you."}
            />
          </Node>

          <Wire state="idle" />

          <Node
            name={title.split(",")[0]}
            kind="frame"
            wide
            tag={
              <>
                <svg className="vx-lock" viewBox="0 0 12 12" aria-hidden>
                  <rect x="2" y="5.5" width="8" height="5.5" rx="1" />
                  <path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" fill="none" />
                </svg>
                {frames ? `${frames} frames in ${clusters} clusters` : count ? `${count} images` : "locked"}
              </>
            }
          >
            {ghost && ghostR ? (
              <CanvasFrame data={ghost} resolve={ghostR} />
            ) : (
              <div className="vx-blank">
                <p className="wv__note">{count ? `${count} images: ${kinds}.` : kinds}</p>
              </div>
            )}
          </Node>
        </Board>
      )}
    </section>
  );
}

/* ── ask ────────────────────────────────────────────────── */

type Field = "name" | "email" | "note";

function AskForm({
  set,
  notice,
  onAsked,
  onPassword,
}: {
  set: string;
  notice: string | null;
  onAsked: (asked: Asked) => void;
  onPassword: () => void;
}) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field | "form", string>>>({});
  /** After a first failed submit, fields re-check as they change ("reward early, punish late"). */
  const [tried, setTried] = useState(false);

  function check(data: FormData): Partial<Record<Field, string>> {
    const out: Partial<Record<Field, string>> = {};
    if (!String(data.get("name") ?? "").trim()) out.name = "Add your name, so Arun knows who is asking.";
    const email = String(data.get("email") ?? "").trim();
    if (!email) out.email = "Add the email the link should go to.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) out.email = "That email does not look right.";
    if (String(data.get("note") ?? "").length > 600) out.note = "Keep the note under 600 characters.";
    return out;
  }

  function focusFirst(found: Partial<Record<Field, string>>) {
    const first = (["name", "email", "note"] as Field[]).find((f) => found[f]);
    if (first) (form.current?.elements.namedItem(first) as HTMLElement | null)?.focus();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const found = check(data);
    setTried(true);
    setErrors(found);
    if (Object.keys(found).length) {
      focusFirst(found);
      return;
    }
    setBusy(true);
    try {
      const name = String(data.get("name")).trim();
      const email = String(data.get("email")).trim();
      const response = await fetch("/api/vault/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ set, name, email, note: String(data.get("note") ?? ""), website: String(data.get("website") ?? "") }),
      });
      const answer = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!response.ok || !answer.ok) {
        setErrors({ form: answer.error ?? "The request did not go through. Try again in a moment." });
        return;
      }
      onAsked({ name, email, at: Date.now() });
    } catch {
      setErrors({ form: "You seem to be offline. Try again when you're connected." });
    } finally {
      setBusy(false);
    }
  }

  const recheck = () => {
    if (tried && form.current) setErrors((e) => ({ form: e.form, ...check(new FormData(form.current!)) }));
  };

  const submitOnCmdEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  const described = (f: Field, extra?: string) => [errors[f] ? `${id}-${f}-error` : null, extra].filter(Boolean).join(" ") || undefined;

  return (
    <form ref={form} className="wv__form" onSubmit={onSubmit} noValidate>
      {notice ? (
        <p className="wv__notice" role="status">
          {notice}
        </p>
      ) : null}
      <div className="wv__fields">
        <div className="wv__field">
          <label className="wv__label" htmlFor={`${id}-name`}>
            Your name
          </label>
          <input
            id={`${id}-name`}
            className="wv__input"
            name="name"
            type="text"
            autoComplete="name"
            maxLength={80}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={described("name")}
            onChange={recheck}
          />
          {errors.name ? (
            <p id={`${id}-name-error`} className="wv__error">
              {errors.name}
            </p>
          ) : null}
        </div>
        <div className="wv__field">
          <label className="wv__label" htmlFor={`${id}-email`}>
            Email
          </label>
          <input
            id={`${id}-email`}
            className="wv__input"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={described("email")}
            onChange={recheck}
          />
          {errors.email ? (
            <p id={`${id}-email-error`} className="wv__error">
              {errors.email}
            </p>
          ) : null}
        </div>
        <div className="wv__field wv__field--wide">
          <label className="wv__label" htmlFor={`${id}-note`}>
            What it&apos;s for <span className="wv__optional">optional</span>
          </label>
          <textarea
            id={`${id}-note`}
            className="wv__input wv__textarea"
            name="note"
            rows={2}
            maxLength={600}
            placeholder="Hiring for a design engineer at…"
            aria-invalid={errors.note ? true : undefined}
            aria-describedby={described("note")}
            onChange={recheck}
            onKeyDown={submitOnCmdEnter}
          />
          {errors.note ? (
            <p id={`${id}-note-error`} className="wv__error">
              {errors.note}
            </p>
          ) : null}
        </div>
        {/* left empty by people; filled by form bots */}
        <input className="wv__trap" name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      </div>

      <div className="wv__submitrow">
        <button type="submit" className="wv__submit" disabled={busy}>
          {busy ? "Sending…" : "Request access"}
        </button>
        <button type="button" className="wv__text" onClick={onPassword}>
          I have a password
        </button>
      </div>
      {errors.form ? (
        <p className="wv__error" role="alert">
          {errors.form}
        </p>
      ) : null}
      <p className="wv__how">When Arun says yes, a link comes to your inbox and opens it. No account, no password.</p>
    </form>
  );
}

function AskedNote({ asked, onAgain, onPassword }: { asked: Asked; onAgain: () => void; onPassword: () => void }) {
  const first = asked.name.split(" ")[0];
  const today = new Date().toDateString() === new Date(asked.at).toDateString();
  return (
    <div className="wv__asked">
      <p className="wv__asked-lead">{today ? `Thanks, ${first}. Arun has your request.` : `You asked on ${day(asked.at)}.`}</p>
      <p className="wv__asked-body">
        When he approves it, a link goes to <strong>{asked.email}</strong>. Open it on any device and the gallery opens. If nothing comes within
        a couple of days, check spam, or ask again.
      </p>
      <div className="wv__submitrow">
        <button type="button" className="wv__ghost" onClick={onAgain}>
          {today ? "Use a different email" : "Ask again"}
        </button>
        <button type="button" className="wv__text" onClick={onPassword}>
          I have a password
        </button>
      </div>
    </div>
  );
}

/* ── password ───────────────────────────────────────────── */

function PasswordForm({
  set,
  manifest,
  onOpen,
  onMissing,
  onBack,
}: {
  set: string;
  manifest: React.MutableRefObject<Promise<VaultManifest | null> | null>;
  onOpen: (opened: Opened) => void;
  onMissing: () => void;
  onBack: () => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The visitor just chose this, so the field takes focus (not on page load).
  useEffect(() => {
    input.current?.focus();
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    const fail = (message: string) => {
      setError(message);
      input.current?.focus();
      input.current?.select();
    };
    if (!password) return fail("Type the password you were given.");
    if (!canDecrypt()) return fail("This browser cannot open the gallery here. Open the page over HTTPS in a current browser.");
    setBusy(true);
    setError(null);
    try {
      manifest.current ??= fetchManifest(set);
      const m = await manifest.current;
      if (!m) {
        onMissing();
        return;
      }
      const raw = await unlock(m, password);
      if (!raw) return fail("That password does not open this gallery.");
      const key = await importKey(raw);
      const meta = await openMeta(m, key);
      rememberKey(set, raw);
      onOpen({ manifest: m, key, meta, via: { kind: "password" } });
    } catch {
      manifest.current = null;
      fail("It could not be opened just now. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="wv__form" onSubmit={onSubmit} noValidate>
      <label className="wv__label" htmlFor={`${id}-password`}>
        Password
      </label>
      <div className="wv__row">
        <input
          ref={input}
          id={`${id}-password`}
          className="wv__input"
          name="password"
          type="password"
          autoComplete="current-password"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onInput={() => {
            if (error) setError(null);
          }}
        />
        <button type="submit" className="wv__submit" disabled={busy}>
          {busy ? "Unlocking…" : "Unlock"}
        </button>
      </div>
      <p id={`${id}-error`} className="wv__error" role="alert">
        {error}
      </p>
      <button type="button" className="wv__text" onClick={onBack}>
        Request access instead
      </button>
    </form>
  );
}
