import "server-only";

// Server half of the Link Previews tool: the manifest on disk, the guard every
// write endpoint shares, and the checks on what the tool sends. Development
// only; the route files that call it are `*.dev.ts`, which only `next dev`
// compiles (next.config.ts).
// Checks: .claude/skills/link-previews/references/adapters.md.

import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join, normalize } from "node:path";
import { isTemplateName, TEMPLATE_NAMES } from "./template-names";
import {
  ID_RULE,
  PATH_RULE,
  type Entry,
  type EntryImage,
  type Layout,
  type Manifest,
  type Source,
  type Theme,
} from "./types";

const ROOT = process.cwd();
export const MANIFEST_PATH = "og-images.json";
export const SOURCES_DIR = "og/sources";
export const SERVED_DIR = "public";
export const OUT_DIR = "public/og";
export const REGISTRY_PATH = "src/lib/link-previews/templates.tsx";

export const abs = (...parts: string[]) => join(ROOT, ...parts);

export const MIB = 1024 * 1024;

/* ── replies ──────────────────────────────────────────────────────────── */

export class Refusal extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function reply(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export function refuse(error: unknown, fallback: string): Response {
  if (error instanceof Refusal) return reply({ error: error.message }, error.status);
  console.error("[link-previews]", error);
  return reply({ error: fallback }, 500);
}

/* ── who may call ─────────────────────────────────────────────────────── */

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const LOCAL_IPS = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

/** Local callers only: a dev server, a local Host, nothing forwarded from elsewhere. */
export function localOnly(request: Request): void {
  if (process.env.NODE_ENV !== "development") throw new Refusal(403, "Development only.");
  const headers = request.headers;
  const host = headers.get("host") ?? "";
  const forwardedHost = headers.get("x-forwarded-host");
  const forwardedIps = [headers.get("x-forwarded-for"), headers.get("x-real-ip")]
    .filter((value): value is string => !!value)
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean);
  let url: URL | null = null;
  try {
    url = new URL(request.url);
  } catch {}
  if (
    !LOCAL_HOST.test(host) ||
    !url ||
    url.protocol !== "http:" ||
    !LOCAL_HOST.test(url.host) ||
    headers.has("forwarded") ||
    (forwardedHost !== null && forwardedHost !== host) ||
    forwardedIps.some((ip) => !LOCAL_IPS.has(ip))
  ) {
    throw new Refusal(403, "Local requests only.");
  }
}

/** The guard both write endpoints share. */
export function guard(request: Request, contentTypes: string[] = ["application/json"]): void {
  if (process.env.NODE_ENV !== "development") throw new Refusal(403, "Development only.");
  if (request.method !== "POST") throw new Refusal(403, "POST only.");
  localOnly(request);
  const headers = request.headers;
  if (
    headers.get("origin") !== `http://${headers.get("host")}` ||
    headers.get("sec-fetch-site") !== "same-origin" ||
    headers.get("x-link-previews") !== "1"
  ) {
    throw new Refusal(403, "Use the Link Previews tool.");
  }
  const type = (headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!contentTypes.includes(type)) throw new Refusal(403, "Send JSON.");
}

/** Reads the body as a stream and refuses as soon as it passes `limit` bytes. */
export async function readBody(request: Request, limit: number, tooLarge: (bytes?: number) => string): Promise<Buffer> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > limit) throw new Refusal(413, tooLarge(declared));
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel().catch(() => undefined);
      throw new Refusal(413, tooLarge());
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export function parseJson(body: Buffer): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(body.toString("utf8"));
    if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  } catch {}
  throw new Refusal(400, "Send JSON.");
}

/* ── manifest ─────────────────────────────────────────────────────────── */

export function readManifest(): Manifest {
  return JSON.parse(readFileSync(abs(MANIFEST_PATH), "utf8")) as Manifest;
}

/** A temp file renamed into place, so a reader never sees half a file. */
export function writeAtomic(file: string, data: string | Buffer): void {
  const temp = `${file}.${randomBytes(6).toString("hex")}.tmp`;
  writeFileSync(temp, data);
  renameSync(temp, file);
}

export function writeManifest(manifest: Manifest): void {
  writeAtomic(abs(MANIFEST_PATH), `${JSON.stringify(manifest, null, 2)}\n`);
}

let queue: Promise<unknown> = Promise.resolve();

/** One manifest write at a time across the save and video endpoints. */
export function inQueue<T>(task: () => T | Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

export const sha12 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex").slice(0, 12);

/**
 * How a saved image is written. The tool captures a 2400×1260 PNG as the Link
 * Previews skill specifies; the save endpoint then writes it as a 1200×630
 * JPEG, like public/og/share.jpg, because a photo PNG at 2× runs past 2 MB and
 * WhatsApp drops large previews (.claude/skills/eye-share-card: keep a card
 * under 300 KB). To go back to the skill's PNG, set format to "png": the
 * capture is then written untouched.
 */
export const OUTPUT = { format: "jpeg" as "jpeg" | "png", width: 1200, quality: 86 };
export const OUTPUT_TYPE = OUTPUT.format === "jpeg" ? "image/jpeg" : "image/png";
const OUTPUT_EXT = OUTPUT.format === "jpeg" ? "jpg" : "png";

export const imageFile = (id: string) => `${OUT_DIR}/${id}.${OUTPUT_EXT}`;
export const videoFile = (id: string) => `${OUT_DIR}/${id}.mp4`;

export function ensureOutDir(): void {
  mkdirSync(abs(OUT_DIR), { recursive: true });
}

export function fileBytes(file: string): number | null {
  try {
    return statSync(abs(file)).size;
  } catch {
    return null;
  }
}

/* ── sources ──────────────────────────────────────────────────────────── */

const SOURCE_NAME = /^[A-Za-z0-9_-][A-Za-z0-9._-]*\.(png|jpe?g|webp)$/;

/** Every folder a source may come from. Only the sources folder: each page's image was copied there at setup. */
const SOURCE_FOLDERS = [SOURCES_DIR];

export function listSources(): Source[] {
  const dir = abs(SOURCES_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => SOURCE_NAME.test(name))
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ src: `${SOURCES_DIR}/${name}`, label: name, folder: SOURCES_DIR }));
}

function checkSource(src: unknown): string {
  const refusal = new Refusal(400, "Use an image from the picker.");
  if (typeof src !== "string" || src.length > 300) throw refusal;
  if (normalize(src).replace(/\\/g, "/") !== src) throw refusal;
  const cut = src.lastIndexOf("/");
  const folder = src.slice(0, cut);
  const name = src.slice(cut + 1);
  if (!SOURCE_FOLDERS.includes(folder) || !SOURCE_NAME.test(name) || !existsSync(abs(src))) throw refusal;
  return src;
}

/* ── entry ────────────────────────────────────────────────────────────── */

const LAYOUTS: Layout[] = ["type-only", "type-and-image", "image-only"];

const unit = (value: unknown): value is number => typeof value === "number" && value >= 0 && value <= 1;

function checkImage(image: unknown): EntryImage {
  const refusal = new Refusal(400, "Use an image from the picker.");
  if (image === null || image === undefined) return null;
  if (typeof image !== "object") throw refusal;
  const value = image as Record<string, unknown>;
  if (Array.isArray(value.sheet)) {
    const columns = value.columns;
    if (value.sheet.length < 1 || value.sheet.length > 12) throw refusal;
    if (typeof columns !== "number" || !Number.isInteger(columns) || columns < 1 || columns > 6) throw refusal;
    return { sheet: value.sheet.map(checkSource), columns };
  }
  const focus = value.focus as Record<string, unknown> | undefined;
  if (!focus || !unit(focus.x) || !unit(focus.y)) throw refusal;
  const zoom = value.zoom;
  if (zoom !== undefined && (typeof zoom !== "number" || zoom < 1 || zoom > 4)) throw refusal;
  return {
    src: checkSource(value.src),
    focus: { x: focus.x, y: focus.y },
    ...(typeof zoom === "number" && zoom !== 1 ? { zoom } : {}),
  };
}

/** The entry as it will be written: every key checked, nothing else kept. */
export function checkEntry(input: unknown): Entry {
  if (!input || typeof input !== "object") throw new Refusal(400, "Send a page.");
  const value = input as Record<string, unknown>;
  const { id, path, title, group, theme, alt } = value;
  if (typeof id !== "string" || id.length > 64 || !ID_RULE.test(id)) throw new Refusal(400, "Choose a page.");
  if (typeof path !== "string" || path.length > 200 || !PATH_RULE.test(path)) {
    throw new Refusal(400, "Use a path such as /notes, lowercase, without a query or hash.");
  }
  if (typeof title !== "string" || !title.trim() || title.length > 200) throw new Refusal(400, "Add a title.");
  let altText: string | undefined;
  if (alt !== undefined) {
    if (typeof alt !== "string" || !alt.trim() || alt.trim().length > 420) {
      throw new Refusal(400, "The alt text must be 1 to 420 characters.");
    }
    altText = alt.trim();
  }
  if (typeof group !== "string" || !group.trim() || group.trim().length > 40) throw new Refusal(400, "Add a group.");
  if (theme !== "light" && theme !== "dark") throw new Refusal(400, "Choose a theme: light, dark.");
  const image = checkImage(value.image);
  const layout = (value.layout ?? (image ? "type-and-image" : "type-only")) as Layout;
  if (!LAYOUTS.includes(layout)) {
    throw new Refusal(400, "Choose a layout: type-only, type-and-image, image-only.");
  }
  if (layout !== "type-only" && !image) throw new Refusal(400, "Choose an image for this layout.");
  return {
    id,
    path,
    title,
    group: group.trim(),
    theme: theme as Theme,
    image,
    ...(altText ? { alt: altText } : {}),
    layout,
    version: null,
    savedHash: null,
  };
}

export function checkTemplate(template: unknown) {
  if (!isTemplateName(template)) throw new Refusal(400, `Choose a template: ${TEMPLATE_NAMES.join(", ")}.`);
  return template;
}

export function checkColor(color: unknown): string | undefined {
  if (color === undefined || color === null) return undefined;
  if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) {
    throw new Refusal(400, "The color must be a six-digit hex, such as #000000.");
  }
  return color.toLowerCase();
}

/* ── bytes ────────────────────────────────────────────────────────────── */

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function pngSize(bytes: Buffer): { width: number; height: number } | null {
  if (bytes.length < 24 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  if (bytes.toString("latin1", 12, 16) !== "IHDR") return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

export function imageKind(bytes: Buffer): "png" | "jpg" | "webp" | null {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return "png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes.length >= 12 && bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") {
    return "webp";
  }
  return null;
}

const MP4_BRANDS = new Set([
  "isom",
  "iso2",
  "iso3",
  "iso4",
  "iso5",
  "iso6",
  "mp41",
  "mp42",
  "avc1",
  "M4V ",
  "mmp4",
  "MSNV",
  "dash",
]);

export function isMp4(bytes: Buffer): boolean {
  return (
    bytes.length >= 12 && bytes.toString("latin1", 4, 8) === "ftyp" && MP4_BRANDS.has(bytes.toString("latin1", 8, 12))
  );
}

/** Decimal megabytes with one decimal, two under 0.1 MB: the unit Apple's limit uses. */
export function megabytes(bytes: number): string {
  const mb = bytes / 1_000_000;
  return `${mb.toFixed(mb < 0.1 ? 2 : 1)} MB`;
}
