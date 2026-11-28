/**
 * The vault's file format, shared by the scripts that seal a set
 * (scripts/vault) and the browser code that opens one (./client.ts).
 * How it is used day to day: docs/WORK_VAULT.md.
 *
 * A set is a folder of blobs under public/vault/<set>/:
 *
 *   manifest.json   public. Set id, item count, KDF parameters, the name of
 *                   the metadata blob, and one wrapped copy of the content
 *                   key per grant.
 *   <hex>.bin       AES-256-GCM. 12-byte IV, then ciphertext, then the
 *                   16-byte tag. One per image, plus one holding the
 *                   metadata (titles, captions, order, sizes, groups).
 *
 * Every blob is encrypted under the set's content key and bound to its own
 * path through the additional data, so a blob cannot be swapped for another.
 * A grant is the content key encrypted under a key derived from one person's
 * password (PBKDF2-SHA-256, a salt per grant).
 */

export const VAULT_VERSION = 1;

export const VAULT_KDF = { name: "PBKDF2", hash: "SHA-256", iterations: 600_000 } as const;

export const IV_BYTES = 12;
export const TAG_BYTES = 16;
export const KEY_BYTES = 32;
export const SALT_BYTES = 16;

export interface VaultGrant {
  /** Random, so the manifest never names a person. */
  id: string;
  salt: string;
  iv: string;
  /** The content key, AES-GCM encrypted under the password's key. Base64. */
  wrapped: string;
}

export interface VaultManifest {
  v: typeof VAULT_VERSION;
  set: string;
  /** How many items are inside. Shown before unlock. */
  count: number;
  kdf: { name: "PBKDF2"; hash: "SHA-256"; iterations: number };
  /** File name of the encrypted metadata blob. */
  meta: string;
  grants: VaultGrant[];
}

export interface VaultImage {
  /** Blob file name inside the set's folder. */
  f: string;
  w: number;
  h: number;
}

export interface VaultView extends VaultImage {
  /** "Overview", or what a crop shows. */
  label: string;
}

export interface VaultItem {
  id: string;
  group: string;
  title: string;
  caption: string;
  alt: string;
  thumb: VaultImage;
  /** The whole picture first, then any closer crops. */
  views: VaultView[];
}

export interface VaultMeta {
  v: typeof VAULT_VERSION;
  set: string;
  title: string;
  groups: { id: string; label: string }[];
  items: VaultItem[];
}

export const DEFAULT_GROUPS: VaultMeta["groups"] = [
  { id: "flows", label: "Flows and sections" },
  { id: "components", label: "Components" },
  { id: "brand", label: "Brand" },
];

export const SET_ID = /^[a-z0-9][a-z0-9-]*$/;

/** Additional data for a blob: its own address. */
export const blobAad = (set: string, name: string) => `kiruk-vault/v${VAULT_VERSION}/${set}/${name}`;
/** Additional data for a wrapped key: the grant it belongs to. */
export const grantAad = (set: string, id: string) => `kiruk-vault/v${VAULT_VERSION}/${set}/grant/${id}`;

export const vaultUrl = (set: string, name: string) => `/vault/${set}/${name}`;

/** Passwords are compared as typed, after Unicode normalisation only. */
export const normalizePassword = (password: string) => password.normalize("NFKC");
