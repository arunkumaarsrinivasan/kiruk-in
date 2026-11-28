import {
  IV_BYTES,
  KEY_BYTES,
  blobAad,
  grantAad,
  normalizePassword,
  vaultUrl,
  type VaultManifest,
  type VaultMeta,
} from "./format";

/**
 * Opening a vault set in the browser with WebCrypto. Nothing here talks to a
 * server beyond fetching public files: the password and the key never leave
 * the tab.
 */

const text = new TextEncoder();

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function canDecrypt(): boolean {
  return typeof crypto !== "undefined" && !!crypto.subtle;
}

export async function fetchManifest(set: string): Promise<VaultManifest | null> {
  const response = await fetch(vaultUrl(set, "manifest.json"), { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`manifest ${response.status}`);
  return (await response.json()) as VaultManifest;
}

/**
 * Tries the password against every grant. Each try is one PBKDF2 run, which
 * is slow on purpose, so this takes a moment. Returns the raw content key,
 * or null when no grant opens.
 */
export async function unlock(manifest: VaultManifest, password: string): Promise<Uint8Array<ArrayBuffer> | null> {
  const material = await crypto.subtle.importKey("raw", text.encode(normalizePassword(password)), "PBKDF2", false, ["deriveKey"]);
  for (const grant of manifest.grants) {
    const wrapping = await crypto.subtle.deriveKey(
      { name: "PBKDF2", hash: manifest.kdf.hash, salt: fromBase64(grant.salt), iterations: manifest.kdf.iterations },
      material,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"],
    );
    try {
      const raw = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: fromBase64(grant.iv), additionalData: text.encode(grantAad(manifest.set, grant.id)) },
        wrapping,
        fromBase64(grant.wrapped),
      );
      if (raw.byteLength === KEY_BYTES) return new Uint8Array(raw);
    } catch {
      // not this grant: the tag did not verify
    }
  }
  return null;
}

export function importKey(raw: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
}

/** Fetches one blob and decrypts it. Throws when the key is not the set's key. */
export async function openBlob(set: string, name: string, key: CryptoKey, signal?: AbortSignal): Promise<ArrayBuffer> {
  const response = await fetch(vaultUrl(set, name), { signal });
  if (!response.ok) throw new Error(`blob ${response.status}`);
  const blob = new Uint8Array(await response.arrayBuffer());
  return crypto.subtle.decrypt(
    { name: "AES-GCM", iv: blob.subarray(0, IV_BYTES), additionalData: text.encode(blobAad(set, name)) },
    key,
    blob.subarray(IV_BYTES),
  );
}

export async function openMeta(manifest: VaultManifest, key: CryptoKey): Promise<VaultMeta> {
  const plain = await openBlob(manifest.set, manifest.meta, key);
  return JSON.parse(new TextDecoder().decode(plain)) as VaultMeta;
}

/* ── the key for this tab ───────────────────────────────── */

const slot = (set: string) => `vault:${set}`;

/** Kept for the tab only, so a reload does not ask again. Storage can be blocked; then it asks again. */
export function rememberKey(set: string, raw: Uint8Array): void {
  try {
    sessionStorage.setItem(slot(set), toBase64(raw));
  } catch {
    // private mode or blocked storage
  }
}

export function recallKey(set: string): Uint8Array<ArrayBuffer> | null {
  try {
    const stored = sessionStorage.getItem(slot(set));
    if (!stored) return null;
    const raw = fromBase64(stored);
    return raw.length === KEY_BYTES ? raw : null;
  } catch {
    return null;
  }
}

export function forgetKey(set: string): void {
  try {
    sessionStorage.removeItem(slot(set));
  } catch {
    // nothing was stored
  }
}
