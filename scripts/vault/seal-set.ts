import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import {
  DEFAULT_GROUPS,
  VAULT_KDF,
  VAULT_VERSION,
  type VaultItem,
  type VaultManifest,
  type VaultMeta,
  type VaultView,
} from "../../src/lib/vault/format";
import { contentKey, fail, newContentKey, readManifest, sealBlob, sweepBlobs, writeManifest } from "./lib";
import { atlasDir, sealAtlas, skeletonOf } from "./seal-atlas";

/**
 * Seals one set: reads <private>/<set>/set.json and the originals beside it,
 * makes web versions, encrypts them into public/vault/<set>/ and writes the
 * manifest. Grants already in the manifest are kept unless the key changed.
 */

interface SetFile {
  title?: string;
  groups?: VaultMeta["groups"];
  items: {
    file: string;
    group?: string;
    title?: string;
    caption?: string;
    alt?: string;
    /** Closer looks, in the original's pixels: [left, top, width, height]. */
    crops?: { label: string; rect: [number, number, number, number] }[];
  }[];
}

const IMAGE = /\.(png|jpe?g|webp|avif|gif|tiff?)$/i;

/** A phone decodes a picture into width × height × 4 bytes, so the whole view stays under this. */
const MAX_PIXELS = 16_000_000;
const VIEW_MAX_WIDTH = 3600;
const VIEW_MAX_HEIGHT = 12_000;
const THUMB_MAX = 720;
/** An original this large is unreadable as one picture; it gets tiles when set.json gives no crops. */
const HUGE = 5000;
const TILE = 3000;

const titleOf = (file: string) => {
  const words = file.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : file;
};

function readSetFile(dir: string, set: string): SetFile {
  const file = join(dir, "set.json");
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as SetFile;
  // First run on a new folder: list every picture so there is a file to edit.
  const items = readdirSync(dir)
    .filter((name) => IMAGE.test(name))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
    .map((name) => ({ file: name, group: DEFAULT_GROUPS[0].id, title: titleOf(name), caption: "", alt: titleOf(name) }));
  if (!items.length) fail(`no pictures in ${dir}.`);
  const starter: SetFile = { title: titleOf(set), groups: DEFAULT_GROUPS, items };
  writeFileSync(file, `${JSON.stringify(starter, null, 2)}\n`);
  console.log(`  wrote a starter ${file}. Edit its titles, captions and groups, then seal again.`);
  return starter;
}

/** Flat interface pictures stay exact when small and take a high quality setting when large. */
async function webp(image: ReturnType<typeof sharp>, pixels: number): Promise<{ data: Buffer; w: number; h: number }> {
  const { data, info } = await image
    .webp(pixels <= 1_500_000 ? { lossless: true, effort: 5 } : { quality: 90, alphaQuality: 100, effort: 5, smartSubsample: true })
    .toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

function fit(w: number, h: number, maxW: number, maxH: number, maxPixels = Infinity) {
  const scale = Math.min(1, maxW / w, maxH / h, Math.sqrt(maxPixels / (w * h)));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

const open = (file: string) => sharp(file, { limitInputPixels: false });

export async function sealSet(root: string, set: string, { freshKey = false } = {}): Promise<void> {
  const dir = join(root, set);
  const config = readSetFile(dir, set);
  const groups = config.groups?.length ? config.groups : DEFAULT_GROUPS;

  const previous = readManifest(set);
  const onFile = freshKey ? null : contentKey(root, set);
  const key = onFile ?? newContentKey(root, set);
  const keepGrants = !!onFile;
  if (!onFile) {
    if (previous?.grants.length && !freshKey) {
      console.warn(`  no key on file for "${set}", so a new one was made and its ${previous.grants.length} grant(s) no longer open it.`);
    }
  }

  const listed = new Set(config.items.map((item) => item.file));
  for (const name of readdirSync(dir)) {
    if (IMAGE.test(name) && !listed.has(name)) console.warn(`  ${name} is not in set.json, so it is left out.`);
  }

  const used = new Set<string>();
  const put = (plain: Buffer) => {
    const name = sealBlob(set, key, plain);
    used.add(name);
    return name;
  };

  const items: VaultItem[] = [];
  for (const [index, entry] of config.items.entries()) {
    const file = join(dir, entry.file);
    if (!existsSync(file)) fail(`${set}/set.json lists "${entry.file}", which is not in ${dir}.`);
    if (entry.group && !groups.some((g) => g.id === entry.group)) fail(`${set}/set.json: "${entry.file}" is in an unknown group "${entry.group}".`);
    const meta = await open(file).metadata();
    const W = meta.width ?? 0;
    const H = meta.height ?? 0;
    if (!W || !H) fail(`cannot read the size of ${file}.`);

    const thumbSize = fit(W, H, THUMB_MAX, THUMB_MAX);
    const thumb = await webp(open(file).resize(thumbSize.w, thumbSize.h), thumbSize.w * thumbSize.h);

    const whole = fit(W, H, VIEW_MAX_WIDTH, VIEW_MAX_HEIGHT, MAX_PIXELS);
    const overview = await webp(open(file).resize(whole.w, whole.h), whole.w * whole.h);
    const views: VaultView[] = [{ f: put(overview.data), w: overview.w, h: overview.h, label: "Overview" }];

    let crops = entry.crops ?? [];
    if (!crops.length && Math.max(W, H) > HUGE && whole.w < W * 0.8) {
      // No crops given for a picture too large to read whole: cut it into even tiles.
      const cols = Math.ceil(W / TILE);
      const rows = Math.ceil(H / TILE);
      const tw = Math.ceil(W / cols);
      const th = Math.ceil(H / rows);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const left = c * tw;
          const top = r * th;
          crops.push({ label: `Part ${r * cols + c + 1} of ${cols * rows}`, rect: [left, top, Math.min(tw, W - left), Math.min(th, H - top)] });
        }
      }
      console.warn(`  ${entry.file} is ${W}×${H} with no crops in set.json: cut into ${crops.length} tiles.`);
    }
    for (const crop of crops) {
      const left = Math.max(0, Math.round(crop.rect[0]));
      const top = Math.max(0, Math.round(crop.rect[1]));
      const width = Math.min(W - left, Math.round(crop.rect[2]));
      const height = Math.min(H - top, Math.round(crop.rect[3]));
      if (width < 1 || height < 1) fail(`${set}/set.json: crop "${crop.label}" of "${entry.file}" is outside the picture.`);
      const size = fit(width, height, VIEW_MAX_WIDTH, VIEW_MAX_HEIGHT, MAX_PIXELS);
      const out = await webp(open(file).extract({ left, top, width, height }).resize(size.w, size.h), size.w * size.h);
      views.push({ f: put(out.data), w: out.w, h: out.h, label: crop.label });
    }

    const title = entry.title?.trim() || titleOf(entry.file);
    items.push({
      id: `i${String(index + 1).padStart(2, "0")}`,
      group: entry.group ?? groups[0].id,
      title,
      caption: entry.caption?.trim() ?? "",
      alt: entry.alt?.trim() || title,
      thumb: { f: put(thumb.data), w: thumb.w, h: thumb.h },
      views,
    });
  }

  const atlasFolder = atlasDir(dir);
  const atlas = atlasFolder ? sealAtlas(atlasFolder, put) : null;
  if (atlas) console.log(`  ${set}: atlas of ${atlas.files} files.`);
  const metadata: VaultMeta = { v: VAULT_VERSION, set, title: config.title?.trim() || titleOf(set), groups, items, ...(atlas ? { atlas: atlas.index } : {}) };
  const manifest: VaultManifest = {
    v: VAULT_VERSION,
    set,
    count: items.length,
    kdf: { ...VAULT_KDF },
    meta: put(Buffer.from(JSON.stringify(metadata), "utf8")),
    grants: keepGrants ? previous?.grants ?? [] : [],
    ...(atlasFolder ? { skeleton: skeletonOf(atlasFolder) } : {}),
  };
  writeManifest(manifest);
  const removed = sweepBlobs(set, used);
  console.log(
    `  ${set}: ${items.length} items in ${used.size} encrypted files` +
      (removed ? `, ${removed} old file(s) removed` : "") +
      `, ${manifest.grants.length} grant(s).`,
  );
}
