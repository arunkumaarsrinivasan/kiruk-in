import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import revoked from "@/data/vault-revoked.json";
import { KEY_BYTES, SET_ID } from "./format";
import { keyEnvName, privateRoot } from "./private-root";

/**
 * Access by request. A visitor asks with their email; Arun gets a signed
 * review link; approving it mails the visitor a signed access link; opening
 * that link sets a cookie; the gallery trades the cookie for the set's
 * content key. Nothing is stored: every step is a token signed with
 * VAULT_SECRET, so the approval emails are the record.
 *
 * Production reads VAULT_SECRET and VAULT_KEY_<SET> from the environment.
 * The dev server falls back to the private folder (npm run vault:env prints
 * the lines to paste into the host's settings).
 */

const DEV = process.env.NODE_ENV !== "production";

/* ── secrets ────────────────────────────────────────────── */

function devFile(name: string): string | null {
  if (!DEV) return null;
  try {
    const file = join(privateRoot(), name);
    return existsSync(file) ? readFileSync(file, "utf8") : null;
  } catch {
    return null;
  }
}

let devSecret: Buffer | null = null;

function secret(): Buffer {
  const env = process.env.VAULT_SECRET;
  if (env) return Buffer.from(env, "base64url");
  if (!DEV) throw new Error("VAULT_SECRET is not set");
  if (devSecret) return devSecret;
  const stored = devFile(".vault-secret");
  if (stored) return (devSecret = Buffer.from(stored.trim(), "base64url"));
  // first run on this machine: make one, as vault:env would
  const made = randomBytes(32);
  const root = privateRoot();
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, ".vault-secret"), made.toString("base64url"), { mode: 0o600 });
  return (devSecret = made);
}

/** The set's content key, raw. Null when this deployment has none for it. */
export function contentKeyFor(set: string): Buffer | null {
  if (!SET_ID.test(set)) return null;
  const env = process.env[keyEnvName(set)];
  const b64 = env ?? (() => {
    const file = devFile(".vault-key");
    return file ? (JSON.parse(file) as { keys: Record<string, string> }).keys[set] : undefined;
  })();
  if (!b64) return null;
  const key = Buffer.from(b64, "base64");
  return key.length === KEY_BYTES ? key : null;
}

/** Whether a request can be approved here at all: a secret and the set's key. */
export function accessReady(set: string): boolean {
  try {
    secret();
  } catch {
    return false;
  }
  return !!contentKeyFor(set);
}

/* ── tokens: base64url(json).base64url(hmac) ────────────── */

export interface RequestClaim {
  k: "r";
  /** set */
  s: string;
  e: string;
  n: string;
  /** note */
  m: string;
  /** issued, seconds */
  t: number;
}

export interface AccessClaim {
  k: "a";
  s: string;
  e: string;
  n: string;
  /** id, for revoking */
  i: string;
  /** expires, seconds */
  x: number;
}

/** A request stays reviewable this long. */
const REQUEST_TTL = 30 * 86_400;

const mac = (body: string) => createHmac("sha256", secret()).update(`kiruk-vault-link/v1.${body}`).digest();

function sign(claim: RequestClaim | AccessClaim): string {
  const body = Buffer.from(JSON.stringify(claim), "utf8").toString("base64url");
  return `${body}.${mac(body).toString("base64url")}`;
}

function verify(token: string | null | undefined): RequestClaim | AccessClaim | null {
  if (!token || token.length > 2048) return null;
  const [body, tag, extra] = token.split(".");
  if (!body || !tag || extra !== undefined) return null;
  let given: Buffer;
  let expected: Buffer;
  try {
    given = Buffer.from(tag, "base64url");
    expected = mac(body);
  } catch {
    return null;
  }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as RequestClaim | AccessClaim;
  } catch {
    return null;
  }
}

const now = () => Math.floor(Date.now() / 1000);

export function signRequest(set: string, email: string, name: string, note: string): string {
  return sign({ k: "r", s: set, e: email, n: name, m: note, t: now() });
}

export function readRequest(token: string | null | undefined): RequestClaim | "expired" | null {
  const claim = verify(token);
  if (!claim || claim.k !== "r" || !SET_ID.test(claim.s)) return null;
  return now() - claim.t > REQUEST_TTL ? "expired" : claim;
}

export function signAccess(request: RequestClaim, days: number): { token: string; claim: AccessClaim } {
  const claim: AccessClaim = {
    k: "a",
    s: request.s,
    e: request.e,
    n: request.n,
    i: randomBytes(6).toString("hex"),
    x: now() + Math.round(days * 86_400),
  };
  return { token: sign(claim), claim };
}

export type AccessState = AccessClaim | "expired" | "revoked" | null;

export function readAccess(token: string | null | undefined, set?: string): AccessState {
  const claim = verify(token);
  if (!claim || claim.k !== "a" || (set && claim.s !== set)) return null;
  if ((revoked as string[]).includes(claim.i)) return "revoked";
  return claim.x <= now() ? "expired" : claim;
}

/* ── the cookie that holds an opened link ───────────────── */

export const accessCookie = (set: string) => `vault-${set}`;

export function cookieOptions(claim: AccessClaim) {
  return {
    httpOnly: true,
    secure: !DEV,
    sameSite: "lax" as const,
    path: "/",
    maxAge: Math.max(0, claim.x - now()),
  };
}

/* ── input from the request form ────────────────────────── */

const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[^\s@<>"]{2,24}$/;

export function cleanRequest(body: unknown): { name: string; email: string; note: string } | string {
  if (!body || typeof body !== "object") return "Fill in your name and email.";
  const { name, email, note } = body as Record<string, unknown>;
  const n = typeof name === "string" ? name.replace(/\s+/g, " ").trim() : "";
  const e = typeof email === "string" ? email.trim().toLowerCase() : "";
  const m = typeof note === "string" ? note.trim() : "";
  if (!n) return "Add your name, so Arun knows who is asking.";
  if (n.length > 80) return "That name is too long.";
  if (!EMAIL.test(e)) return "That email does not look right.";
  if (m.length > 600) return "Keep the note under 600 characters.";
  return { name: n, email: e, note: m };
}

/**
 * Which gallery page an access link belongs on, for sending its visitor
 * there even when the link is expired, revoked or damaged. Read without
 * checking the signature: it only picks a page, it opens nothing.
 */
export function linkSet(token: string | null | undefined): string | null {
  try {
    const claim = JSON.parse(Buffer.from((token ?? "").split(".")[0], "base64url").toString("utf8")) as { s?: unknown };
    return typeof claim.s === "string" && SET_ID.test(claim.s) ? claim.s : null;
  } catch {
    return null;
  }
}
