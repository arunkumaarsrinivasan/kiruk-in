import type { AtlasResolve } from "@/components/work-showcase/atlas/engine";
import { CELL, SPRITE_OVERVIEW, type AtlasData } from "@/components/work-showcase/atlas/layout";
import type { VaultSkeleton } from "@/lib/vault/format";

/**
 * The locked atlas: the set's real shape (from the public skeleton) drawn
 * with blank frames. Each frame is a small wireframe made here in the
 * browser, so nothing private is fetched to draw it.
 */

export function ghostData(skeleton: VaultSkeleton): AtlasData {
  return {
    base: "",
    colors: skeleton.colors,
    anchors: skeleton.anchors,
    links: skeleton.links,
    clusters: skeleton.clusters.map((c) => {
      const [cw, ch] = CELL[c.cell];
      return {
        id: c.id,
        label: "",
        group: c.group,
        cell: c.cell,
        note: "",
        tiles: Array.from({ length: c.n }, () => [cw * 20, ch * 20] as [number, number]),
        sprite: c.sprite,
        sheetCols: c.sprite[2],
      };
    }),
  };
}

/** A stable 0..1 value. */
function rand(a: number, b: number): number {
  let h = Math.imul(a ^ 0x2545f491, 0x9e3779b1) ^ Math.imul(b + 0x6c8e9cf5, 0x85ebca6b);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** One blank frame: a pale page, a bar, a few grey lines and blocks where the content was. */
function frame(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#c9c9c1";
  ctx.fillRect(x, y, w, Math.max(2, h * 0.12));
  const pad = Math.max(2, w * 0.08);
  const layout = Math.floor(rand(seed, 3) * 3);
  ctx.fillStyle = "#dadad2";
  if (layout === 0) {
    // a side panel and a page
    ctx.fillRect(x + pad, y + h * 0.22, w * 0.28, h * 0.66);
    ctx.fillRect(x + w * 0.42, y + h * 0.22, w * 0.5, h * 0.66);
  } else if (layout === 1) {
    // a picture over lines of text
    ctx.fillRect(x + pad, y + h * 0.22, w - pad * 2, h * 0.36);
    for (let i = 0; i < 3; i++) ctx.fillRect(x + pad, y + h * (0.66 + i * 0.1), (w - pad * 2) * (0.5 + rand(seed, i) * 0.5), Math.max(1, h * 0.04));
  } else {
    // lines of text
    for (let i = 0; i < 5; i++) ctx.fillRect(x + pad, y + h * (0.24 + i * 0.13), (w - pad * 2) * (0.4 + rand(seed, i + 9) * 0.6), Math.max(1, h * 0.05));
  }
}

/** Serves `overview.webp` as a sprite of blank frames laid out where the real one would be. */
export function ghostResolve(data: AtlasData): AtlasResolve {
  let made: Promise<string> | null = null;
  return (path) => {
    if (path !== "overview.webp") return Promise.reject(new Error("locked"));
    made ??= new Promise<string>((done, fail) => {
      const cells = data.clusters.map((c) => {
        const [cw, ch] = CELL[c.cell];
        return { c, sw: cw * SPRITE_OVERVIEW, sh: ch * SPRITE_OVERVIEW };
      });
      const width = Math.max(...cells.map(({ c, sw }) => c.sprite[0] + c.sprite[2] * sw));
      const height = Math.max(...cells.map(({ c, sh }) => c.sprite[1] + Math.ceil(c.tiles.length / c.sprite[2]) * sh));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return fail(new Error("no canvas"));
      cells.forEach(({ c, sw, sh }, k) => {
        const [x0, y0, cols] = c.sprite;
        for (let i = 0; i < c.tiles.length; i++) frame(ctx, x0 + (i % cols) * sw, y0 + Math.floor(i / cols) * sh, sw, sh, k * 97 + i);
      });
      canvas.toBlob((blob) => (blob ? done(URL.createObjectURL(blob)) : fail(new Error("no blob"))), "image/png");
    });
    return made;
  };
}
