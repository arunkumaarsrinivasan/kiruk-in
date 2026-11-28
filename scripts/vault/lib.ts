import { execFileSync } from "node:child_process";
import { createCipheriv, createDecipheriv, createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import {
  IV_BYTES,
  KEY_BYTES,
  SALT_BYTES,
  SET_ID,
  TAG_BYTES,
  VAULT_KDF,
  VAULT_VERSION,
  blobAad,
  grantAad,
  normalizePassword,
  type VaultGrant,
  type VaultManifest,
} from "../../src/lib/vault/format";

/** Shared by the vault commands. What each command does: docs/WORK_VAULT.md. */

export function fail(message: string): never {
  console.error(`vault: ${message}`);
  process.exit(1);
}

/* ── where things live ──────────────────────────────────── */

export const REPO = process.cwd();
if (!existsSync(join(REPO, "package.json"))) fail("run this from the repo root (npm run vault:…).");

/**
 * The private folder: originals, set.json files, the key file and the grant
 * ledger. It sits beside the main checkout, outside every worktree, so
 * nothing in it can be committed and removing a worktree does not lose it.
 */
export function privateRoot(): string {
  if (process.env.VAULT_SRC) return resolve(process.env.VAULT_SRC);
  let checkout = REPO;
  try {
    // In a worktree this is the main checkout's .git, not the worktree's.
    const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], {
      cwd: REPO,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (common) checkout = dirname(common);
  } catch {
    // not a git checkout: fall back to the folder beside this one
  }
  return resolve(checkout, "..", "work-private");
}

export const publicDir = (set: string) => join(REPO, "public", "vault", set);
export const manifestPath = (set: string) => join(publicDir(set), "manifest.json");

export function privateSets(root: string): string[] {
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && SET_ID.test(d.name))
    .map((d) => d.name)
    .sort();
}

export function sealedSets(): string[] {
  const dir = join(REPO, "public", "vault");
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(manifestPath(d.name)))
    .map((d) => d.name)
    .sort();
}

/* ── arguments ──────────────────────────────────────────── */

/** `--name "A B" --set x,y --all` → { name: "A B", set: "x,y", all: true } */
export function args(): Record<string, string | true> {
  const out: Record<string, string | true> = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) fail(`unexpected argument "${a}".`);
    const [key, inline] = a.slice(2).split("=", 2);
    if (inline !== undefined) out[key] = inline;
    else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith("--")) out[key] = argv[++i];
    else out[key] = true;
  }
  return out;
}

export function setsArg(value: string | true | undefined, known: string[]): string[] {
  if (value === undefined || value === true) return known;
  const wanted = value.split(",").map((s) => s.trim()).filter(Boolean);
  for (const set of wanted) if (!known.includes(set)) fail(`no set "${set}". Known: ${known.join(", ") || "none"}.`);
  return wanted;
}

/* ── the key file ───────────────────────────────────────── */

interface KeyFile {
  v: number;
  keys: Record<string, string>;
}

const keyPath = (root: string) => join(root, ".vault-key");

function readKeyFile(root: string): KeyFile {
  if (!existsSync(keyPath(root))) return { v: VAULT_VERSION, keys: {} };
  return JSON.parse(readFileSync(keyPath(root), "utf8")) as KeyFile;
}

function writePrivate(file: string, data: unknown) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  try {
    chmodSync(file, 0o600);
  } catch {
    // Windows keeps its own ACLs
  }
}

export function contentKey(root: string, set: string): Buffer | null {
  const b64 = readKeyFile(root).keys[set];
  if (!b64) return null;
  const key = Buffer.from(b64, "base64");
  if (key.length !== KEY_BYTES) fail(`the key for "${set}" in ${keyPath(root)} is damaged.`);
  return key;
}

export function newContentKey(root: string, set: string): Buffer {
  const file = readKeyFile(root);
  const key = randomBytes(KEY_BYTES);
  file.keys[set] = key.toString("base64");
  writePrivate(keyPath(root), file);
  return key;
}

/* ── the grant ledger: who each grant id belongs to ─────── */

export interface LedgerEntry {
  id: string;
  name: string;
  created: string;
}
type Ledger = Record<string, LedgerEntry[]>;

const ledgerPath = (root: string) => join(root, ".vault-grants.json");

export function readLedger(root: string): Ledger {
  if (!existsSync(ledgerPath(root))) return {};
  return JSON.parse(readFileSync(ledgerPath(root), "utf8")) as Ledger;
}

export function writeLedger(root: string, ledger: Ledger) {
  writePrivate(ledgerPath(root), ledger);
}

/* ── the public manifest ────────────────────────────────── */

export function readManifest(set: string): VaultManifest | null {
  if (!existsSync(manifestPath(set))) return null;
  return JSON.parse(readFileSync(manifestPath(set), "utf8")) as VaultManifest;
}

export function writeManifest(manifest: VaultManifest) {
  mkdirSync(publicDir(manifest.set), { recursive: true });
  writeFileSync(manifestPath(manifest.set), `${JSON.stringify(manifest, null, 2)}\n`);
}

/* ── encryption ─────────────────────────────────────────── */

function encrypt(key: Buffer, plain: Buffer, aad: string): Buffer {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  // the layout WebCrypto reads: IV, ciphertext, tag
  return Buffer.concat([iv, body, cipher.getAuthTag()]);
}

function decrypt(key: Buffer, blob: Buffer, aad: string): Buffer | null {
  if (blob.length < IV_BYTES + TAG_BYTES) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, blob.subarray(0, IV_BYTES));
    decipher.setAAD(Buffer.from(aad, "utf8"));
    decipher.setAuthTag(blob.subarray(blob.length - TAG_BYTES));
    return Buffer.concat([decipher.update(blob.subarray(IV_BYTES, blob.length - TAG_BYTES)), decipher.final()]);
  } catch {
    return null;
  }
}

/**
 * Encrypts one file into the set's folder and returns its name. The name is
 * a keyed hash of the content, so sealing the same picture twice under the
 * same key leaves the blob on disk untouched (no churn in git), and a new
 * key renames everything.
 */
export function sealBlob(set: string, key: Buffer, plain: Buffer): string {
  const digest = createHash("sha256").update(plain).digest();
  const name = `${createHmac("sha256", key).update("name\0").update(digest).digest("hex").slice(0, 32)}.bin`;
  const file = join(publicDir(set), name);
  if (existsSync(file)) {
    const old = decrypt(key, readFileSync(file), blobAad(set, name));
    if (old && old.equals(plain)) return name;
  }
  mkdirSync(publicDir(set), { recursive: true });
  writeFileSync(file, encrypt(key, plain, blobAad(set, name)));
  return name;
}

/** Removes every blob the manifest no longer points at. */
export function sweepBlobs(set: string, keep: Set<string>): number {
  let removed = 0;
  for (const name of readdirSync(publicDir(set))) {
    if (!name.endsWith(".bin") || keep.has(name)) continue;
    rmSync(join(publicDir(set), name));
    removed++;
  }
  return removed;
}

function passwordKey(password: string, salt: Buffer, iterations: number): Buffer {
  return pbkdf2Sync(Buffer.from(normalizePassword(password), "utf8"), salt, iterations, KEY_BYTES, "sha256");
}

export function wrapKey(set: string, key: Buffer, password: string): VaultGrant {
  const id = randomBytes(8).toString("hex");
  const salt = randomBytes(SALT_BYTES);
  const blob = encrypt(passwordKey(password, salt, VAULT_KDF.iterations), key, grantAad(set, id));
  return {
    id,
    salt: salt.toString("base64"),
    iv: blob.subarray(0, IV_BYTES).toString("base64"),
    wrapped: blob.subarray(IV_BYTES).toString("base64"),
  };
}

/** Opens a grant with its password, the way the browser does. Null when the password is wrong. */
export function unwrapKey(manifest: VaultManifest, grant: VaultGrant, password: string): Buffer | null {
  const blob = Buffer.concat([Buffer.from(grant.iv, "base64"), Buffer.from(grant.wrapped, "base64")]);
  return decrypt(
    passwordKey(password, Buffer.from(grant.salt, "base64"), manifest.kdf.iterations),
    blob,
    grantAad(manifest.set, grant.id),
  );
}

/* ── the password prompt ────────────────────────────────── */

let piped: string[] | null = null;

/**
 * Reads a password without showing it. At a terminal the keys are read raw
 * and nothing is echoed. When input is piped (a test), each call takes the
 * next line. The password goes nowhere but memory.
 */
export function readHidden(prompt: string): Promise<string> {
  const { stdin, stderr } = process;
  if (!stdin.isTTY) {
    if (!piped) piped = readFileSync(0, "utf8").split(/\r?\n/);
    return Promise.resolve(piped.shift() ?? "");
  }
  return new Promise((done) => {
    let value = "";
    stderr.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          stderr.write("\n");
          done(value);
          return;
        }
        if (ch === "\u0003") {
          stdin.setRawMode(false);
          stderr.write("\n");
          process.exit(130);
        }
        if (ch === "\u007f" || ch === "\b") value = [...value].slice(0, -1).join("");
        else if (ch >= " ") value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

const COMMON = [
  "password",
  "passwort",
  "qwerty",
  "azerty",
  "letmein",
  "welcome",
  "iloveyou",
  "admin",
  "login",
  "monkey",
  "dragon",
  "football",
  "sunshine",
  "princess",
  "changeme",
  "secret",
  "kiruk",
  "hewlett",
  "packard",
  "printai",
  "portfolio",
];

/** Why a password is refused, or null when it will do. */
export function passwordProblem(password: string, grantName: string): string | null {
  const chars = [...password];
  if (chars.length < 12) return "use at least 12 characters.";
  if (new Set(chars).size < 7) return "too few different characters.";
  if (/^\d+$/.test(password)) return "digits alone are too easy to guess.";

  const lower = password.toLowerCase();
  const letters = lower.replace(/[^a-z]/g, "");
  for (const word of [...COMMON, ...grantName.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 4)]) {
    // refused when a known word, or the person's own name, is most of it
    if (letters.includes(word) && letters.length - word.length < 8) return `it leans on "${word}", which is easy to guess.`;
  }

  // one short piece repeated: abcabcabcabc
  for (let size = 1; size <= chars.length / 2; size++) {
    if (chars.length % size === 0 && chars.slice(0, size).join("").repeat(chars.length / size) === password) {
      return "it repeats one short piece.";
    }
  }

  // runs along the alphabet, the digits or a keyboard row: abcdef, 987654, qwerty
  const rows = ["abcdefghijklmnopqrstuvwxyz", "0123456789", "qwertyuiop", "asdfghjkl", "zxcvbnm"];
  let inRun = 0;
  for (let i = 0; i + 2 < lower.length; i++) {
    const tri = lower.slice(i, i + 3);
    const back = [...tri].reverse().join("");
    if (rows.some((row) => row.includes(tri) || row.includes(back))) inRun++;
  }
  if (inRun >= (lower.length - 2) * 0.6) return "it follows the alphabet, the digits or a keyboard row.";

  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((c) => c.test(password)).length;
  if (chars.length < 16 && classes < 3) {
    return "under 16 characters it needs three of: lower case, upper case, digits, symbols. Or use four or more unrelated words.";
  }
  return null;
}
