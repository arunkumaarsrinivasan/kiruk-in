import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import type { VaultAtlasIndex } from "../../src/lib/vault/format";

/**
 * A set may hold an atlas: the same work drawn as clusters of tiles
 * (src/components/work-showcase/atlas). It sits in <private>/<set>/atlas/,
 * built by scripts/work-intake/atlas-slices.cjs and atlas-sprites.cjs, with
 * an atlas.json describing it (AtlasData without `base`, plus chapters,
 * label and summary). Every file is sealed like a picture; the index that
 * maps each file's path to its blob is sealed too, and the set's metadata
 * points at it, so the atlas opens with the same password as the gallery.
 */

const FILE = /\.(webp|png|jpe?g|avif)$/i;

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...walk(path));
    else if (FILE.test(name)) out.push(path);
  }
  return out;
}

export function atlasDir(setDir: string): string | null {
  const dir = join(setDir, "atlas");
  return existsSync(join(dir, "atlas.json")) ? dir : null;
}

/** Seals the atlas's files and its index; returns the index's blob name. */
export function sealAtlas(dir: string, put: (plain: Buffer) => string): { index: string; files: number } {
  const described = JSON.parse(readFileSync(join(dir, "atlas.json"), "utf8")) as Omit<VaultAtlasIndex, "files">;
  const files: Record<string, string> = {};
  for (const path of walk(dir).sort()) files[relative(dir, path).split(sep).join("/")] = put(readFileSync(path));
  const index: VaultAtlasIndex = { ...described, files };
  return { index: put(Buffer.from(JSON.stringify(index), "utf8")), files: Object.keys(files).length };
}
