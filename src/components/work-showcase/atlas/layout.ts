/**
 * Where everything in an atlas sits, worked out once from the data: each
 * cluster's tiles packed into a loose round blob, and the blobs spread by a
 * small force simulation (links pull, blobs push apart, each group leans
 * toward its own side). Seeded, so the picture is the same on every load.
 */

export type CellKind = "screen" | "sketch" | "mark" | "sheet" | "phone";

export interface AtlasClusterData {
  id: string;
  label: string;
  group: string;
  cell: CellKind;
  note: string;
  /** Each tile's large image size, [w, h]; the file is `<n>-lg.webp`, n from 01. */
  tiles: readonly (readonly [number, number])[];
  /** Where the cluster's block sits in `overview.webp`: x, y and its column count. */
  sprite: readonly [number, number, number];
  /** Columns in the cluster's own `sheet.webp`. */
  sheetCols: number;
}

export interface AtlasData {
  /** Folder under public/ holding `overview.webp`, `<cluster>/sheet.webp` and `<cluster>/<n>-lg.webp`. */
  base: string;
  /** One colour per group, for its label mark and its chapter chip. */
  colors: Readonly<Record<string, string>>;
  clusters: readonly AtlasClusterData[];
  links: readonly (readonly [string, string])[];
  /** Where each group leans, in world units. */
  anchors: Readonly<Record<string, readonly [number, number]>>;
}

export interface Slot {
  x: number;
  y: number;
}

export interface PlacedCluster {
  data: AtlasClusterData;
  /** Centre of the blob, world units. */
  x: number;
  y: number;
  /** Cell size and the slots, relative to the centre. */
  cw: number;
  ch: number;
  slots: Slot[];
  /** The blob's box, relative to the centre. */
  box: { x: number; y: number; w: number; h: number };
  r: number;
}

export interface AtlasLayout {
  clusters: PlacedCluster[];
  bounds: { x: number; y: number; w: number; h: number };
}

/** Cell size per kind, in world units. scripts/work-intake/atlas-sprites.cjs packs to the same shapes. */
export const CELL: Record<CellKind, [number, number]> = {
  screen: [34, 21],
  sketch: [19, 27],
  mark: [24, 24],
  sheet: [19, 34],
  phone: [13, 28],
};
export const GAP = 3;
/** Sprite pixels per world unit: the overview sheet, and a cluster's own sheet. */
export const SPRITE_OVERVIEW = 2;
export const SPRITE_SHEET = 8;

/** A stable 0..1 value for two integers. */
function noise(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be59b, 0xc2b2ae35);
  h ^= h >>> 13;
  h = Math.imul(h, 0x27d4eb2f);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** The n cells of a brick grid nearest the centre, with a ragged edge. */
function pack(n: number, cw: number, ch: number, seed: number): Slot[] {
  const sx = cw + GAP;
  const sy = ch + GAP;
  const reach = Math.ceil(Math.sqrt(n)) + 2;
  const cand: { x: number; y: number; d: number }[] = [];
  for (let j = -reach; j <= reach; j++) {
    for (let i = -reach; i <= reach; i++) {
      const x = i * sx + (Math.abs(j) % 2 ? sx / 2 : 0);
      const y = j * sy;
      const d = Math.hypot(x, y * 1.08) + noise(i + seed * 31, j - seed * 17) * sx * 0.9;
      cand.push({ x, y, d });
    }
  }
  cand.sort((a, b) => a.d - b.d);
  const picked = cand.slice(0, n);
  // reading order inside the blob: rows, then left to right
  picked.sort((a, b) => (a.y === b.y ? a.x - b.x : a.y - b.y));
  const minX = Math.min(...picked.map((p) => p.x));
  const maxX = Math.max(...picked.map((p) => p.x));
  const minY = Math.min(...picked.map((p) => p.y));
  const maxY = Math.max(...picked.map((p) => p.y));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return picked.map((p) => ({ x: p.x - cx, y: p.y - cy }));
}

export function layoutAtlas(data: AtlasData): AtlasLayout {
  const placed: PlacedCluster[] = data.clusters.map((c, k) => {
    const [cw, ch] = CELL[c.cell];
    const slots = pack(c.tiles.length, cw, ch, k + 1);
    const x0 = Math.min(...slots.map((s) => s.x)) - cw / 2;
    const x1 = Math.max(...slots.map((s) => s.x)) + cw / 2;
    const y0 = Math.min(...slots.map((s) => s.y)) - ch / 2;
    const y1 = Math.max(...slots.map((s) => s.y)) + ch / 2;
    const [ax, ay] = data.anchors[c.group] ?? [0, 0];
    return {
      data: c,
      x: ax + (noise(k, 7) - 0.5) * 120,
      y: ay + (noise(k, 11) - 0.5) * 120,
      cw,
      ch,
      slots,
      box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
      r: Math.hypot(x1 - x0, y1 - y0) / 2,
    };
  });

  const byId = new Map(placed.map((p) => [p.data.id, p]));
  const links = data.links.map(([a, b]) => [byId.get(a), byId.get(b)] as const).filter((l): l is readonly [PlacedCluster, PlacedCluster] => !!l[0] && !!l[1]);
  // room between blobs, and above each one for its label
  const PAD = 30;
  const LABEL_ROOM = 26;
  // labels keep a constant screen size; at the overview's scale (about 0.5)
  // a character takes some 12 world units
  const reach = (p: PlacedCluster) => Math.max(p.box.w, (p.data.label.length + 4) * 12);

  for (let it = 0; it < 500; it++) {
    const alpha = 1 - it / 500;
    for (const [a, b] of links) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const want = (a.r + b.r) * 0.9 + 40;
      const f = ((d - want) / d) * 0.02 * alpha;
      a.x += dx * f;
      a.y += dy * f;
      b.x -= dx * f;
      b.y -= dy * f;
    }
    for (const p of placed) {
      const [ax, ay] = data.anchors[p.data.group] ?? [0, 0];
      p.x += (ax - p.x) * 0.05 * alpha;
      p.y += (ay - p.y) * 0.08 * alpha;
    }
    // boxes, not circles: blobs are wider than tall, and labels sit on top
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        const ox = Math.min(a.x + a.box.x + reach(a), b.x + b.box.x + reach(b)) - Math.max(a.x + a.box.x, b.x + b.box.x) + PAD;
        const oy = Math.min(a.y + a.box.y + a.box.h, b.y + b.box.y + b.box.h) - Math.max(a.y + a.box.y - LABEL_ROOM, b.y + b.box.y - LABEL_ROOM) + PAD;
        if (ox > 0 && oy > 0) {
          if (ox < oy) {
            const s = (b.x >= a.x ? 1 : -1) * ox * 0.5;
            a.x -= s;
            b.x += s;
          } else {
            const s = (b.y >= a.y ? 1 : -1) * oy * 0.5;
            a.y -= s;
            b.y += s;
          }
        }
      }
    }
  }

  const LABEL = 26;
  const x0 = Math.min(...placed.map((p) => p.x + p.box.x));
  const x1 = Math.max(...placed.map((p) => p.x + p.box.x + Math.max(p.box.w, (p.data.label.length + 4) * 12)));
  const y0 = Math.min(...placed.map((p) => p.y + p.box.y)) - LABEL;
  const y1 = Math.max(...placed.map((p) => p.y + p.box.y + p.box.h));
  return { clusters: placed, bounds: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
}

/** A seeded shuffle of 0..n-1; seed 0 is the identity. */
export function permutation(n: number, seed: number): number[] {
  const out = Array.from({ length: n }, (_, i) => i);
  if (!seed) return out;
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(noise(seed, i) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
