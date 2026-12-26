/**
 * The stairwell as solids. heerich builds every one of them out of voxels and
 * hands back only the faces that can be seen; this file turns those faces into
 * one vertex buffer, and works out which edges of each face are real creases
 * (the ones a draughtsman would ink) and which are only the seam between two
 * voxels.
 */

import type { Face, Heerich as Engine } from "heerich";
import { SUBJECT, type RecordId } from "../../terminal/home/home-model";
import { FIG, FIGURES, setLetters, type Heights } from "./well-figures";
import { KEYS, type Plan } from "./well-layout";

export const MAT = { landing: 0, relief: 1, key: 2, marker: 3, well: 4, rim: 5, stair: 6, letter: 7 } as const;

/** Something that moves as one piece. */
export interface Part {
  /** The part it stands on, or -1. */
  parent: number;
  drop: number;
  turn: number;
  /** The landing it belongs to, or -1. */
  tag: number;
  /** The key it is, or -1. */
  key: number;
  /** How far it rises to meet the pointer, in cells. */
  bump: number;
  cx: number;
  cy: number;
}

/** Heights over the plan, two to a cell, for shadows and for the marker's footing. */
export interface Ground {
  w: number;
  h: number;
  /** Plan position of its first cell. */
  x: number;
  y: number;
  per: number;
  tread: Int16Array;
  relief: Int16Array;
  rise: Float32Array;
}

export interface Solids {
  vertices: Float32Array;
  indices: Uint32Array;
  /** Where the marker's own faces begin in `indices`; everything before is the stair. */
  markerAt: number;
  parts: Part[];
  ground: Ground;
  /** For each tread, the treads it touches. */
  beside: Uint16Array[];
}

/** Floats per vertex: x y z, part, normal, crease mask, material. */
export const STRIDE = 7;
const OVER = 3;

const NORMAL: Record<string, number> = { front: 0, left: 1, right: 2, top: 3, bottom: 4 };

type Triple = [number, number, number];
/** heerich's typings leave out each shape's own fields; these are the two shapes used here. */
type Shape =
  | { type: "box"; position: Triple; size: Triple }
  | { type: "fill"; bounds: [Triple, Triple]; test: (x: number, y: number, z: number) => boolean };
const carve = (engine: Engine, shape: Shape) =>
  engine.applyGeometry(shape as unknown as Parameters<Engine["applyGeometry"]>[0]);

type Place = (part: number) => { ox: number; oy: number; oz: number; sx: number; sy: number; sz: number; mat: number };

export async function buildSolids(plan: Plan): Promise<Solids> {
  const { Heerich } = await import("heerich");
  const parts: Part[] = [];
  const out: number[] = [];
  const index: number[] = [];

  /** Ink the faces of one heerich model. `slot` says which part a voxel belongs to. */
  const take = (faces: Face[], slot: (v: { x: number; y: number; z: number }) => { part: number; x: number; y: number; z: number }, place: Place) => {
    const known = new Set<string>();
    const kept: { n: number; part: number; x: number; y: number; z: number }[] = [];
    for (const f of faces) {
      const n = NORMAL[f.type];
      if (n === undefined) continue;
      const s = slot(f.voxel);
      kept.push({ n, ...s });
      known.add(`${n}|${s.part}|${s.x}|${s.y}|${s.z}`);
    }
    for (const f of kept) {
      const { n, part, x, y, z } = f;
      const next = (dx: number, dy: number, dz: number) => known.has(`${n}|${part}|${x + dx}|${y + dy}|${z + dz}`);
      // u and v run along the face: x,y on the front, z,y on the sides, x,z on top and bottom
      const [u0, u1, v0, v1] =
        n === 0
          ? [next(-1, 0, 0), next(1, 0, 0), next(0, -1, 0), next(0, 1, 0)]
          : n < 3
            ? [next(0, 0, -1), next(0, 0, 1), next(0, -1, 0), next(0, 1, 0)]
            : [next(-1, 0, 0), next(1, 0, 0), next(0, 0, -1), next(0, 0, 1)];
      const mask = (u0 ? 0 : 1) | (u1 ? 0 : 2) | (v0 ? 0 : 4) | (v1 ? 0 : 8);
      const p = place(part);
      const base = out.length / STRIDE;
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]) {
        const lx = n === 0 || n > 2 ? x + u : n === 1 ? x : x + 1;
        const ly = n < 3 ? y + v : n === 3 ? y : y + 1;
        const lz = n === 0 ? z : n < 3 ? z + u : z + v;
        out.push(p.ox + lx * p.sx, p.oy + ly * p.sy, p.oz + lz * p.sz, part, n, mask, p.mat);
      }
      index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  };

  /* ── the treads: one voxel deep each, the shader lets their sides down the well ── */
  // heerich packs a voxel's place into ten bits an axis, so the layers that keep
  // neighbours apart are used again; treads that share one never touch
  const LAYERS = 240;
  const owner = new Map<number, number>();
  const cell = (x: number, y: number) => (y + OVER) * 2048 + (x + OVER);
  const stair = new Heerich();
  plan.treads.forEach((t, i) => {
    for (let y = t.y; y < t.y + t.h; y += 1) for (let x = t.x; x < t.x + t.w; x += 1) owner.set(cell(x, y), i);
    carve(stair, { type: "box", position: [t.x, t.y, 2 * (i % LAYERS)], size: [t.w, t.h, 1] });
    parts.push({
      parent: -1,
      drop: t.drop,
      turn: t.turn,
      tag: t.tag,
      key: -1,
      bump: t.kind === "well" && t.tag < 0 ? (plan.portrait ? 0.9 : 1.9) : t.kind === "stair" ? 0.5 : 0,
      cx: t.x + t.w / 2,
      cy: t.y + t.h / 2,
    });
  });
  const matOf = plan.treads.map((t) =>
    t.kind === "rim" ? MAT.rim : t.kind === "stair" ? MAT.stair : t.tag < 0 ? MAT.well : MAT.landing,
  );
  take(
    stair.getFaces({ raw: true }),
    (v) => ({ part: owner.get(cell(v.x, v.y)) ?? 0, x: v.x, y: v.y, z: 0 }),
    (i) => ({ ox: 0, oy: 0, oz: 0, sx: 1, sy: 1, sz: 1, mat: matOf[i] }),
  );

  /* ── what stands on them: the name's letters, the seven figures, the keys ── */
  const partOf = (tag: number) => plan.treads.findIndex((t) => t.tag === tag);
  const reliefs: { part: number; shape: Heights; x: number; y: number; unit: number; tall: number; mat: number }[] = [];
  const stand = (shape: Heights, tag: number, x: number, y: number, unit: number, tall: number, bump: number, mat: number = MAT.relief) => {
    reliefs.push({ part: parts.length, shape, x, y, unit, tall, mat });
    parts.push({
      parent: partOf(tag),
      drop: 0,
      turn: 0,
      tag,
      key: -1,
      bump,
      cx: x + (shape.w * unit) / 2,
      cy: y + (shape.h * unit) / 2,
    });
  };

  const name = plan.landings[0];
  const set = setLetters([...SUBJECT.nameLines], 2);
  const top = name.y + (plan.portrait ? 2 : 2.4);
  // as wide as its tile, and no taller than leaves the line under it clear
  const foot = plan.keys[0].y - (plan.portrait ? 2 : 3.6);
  const unit = Math.min(0.5, (name.w - 2.4) / set.width, (foot - top) / (2 * set.rows + 2.5));
  for (const l of set.letters) stand(l.shape, 0, name.x + 1.2 + l.x * unit, top + l.line * (set.rows + 2) * unit, unit, unit, 0.7, MAT.letter);

  for (const land of plan.landings) {
    const figure = FIGURES[land.id as RecordId];
    if (!figure) continue;
    const u = land.fig.size / FIG;
    stand(figure(), land.order, land.fig.x - land.fig.size / 2, land.fig.y - land.fig.size / 2, u, u * 0.9, 0);
  }

  const SLOT = 40;
  const ACROSS = 10;
  const model = new Heerich();
  reliefs.forEach((r, i) => {
    const ox = (i % ACROSS) * SLOT;
    const oy = Math.floor(i / ACROSS) * SLOT;
    carve(model, {
      type: "fill",
      bounds: [
        [ox, oy, -20],
        [ox + r.shape.w, oy + r.shape.h, 0],
      ],
      test: (x, y, z) => {
        const i2 = x - ox;
        const j = y - oy;
        return i2 >= 0 && j >= 0 && i2 < r.shape.w && j < r.shape.h && z < 0 && -z <= r.shape.at[j * r.shape.w + i2];
      },
    });
  });
  const firstRelief = plan.treads.length;
  take(
    model.getFaces({ raw: true }),
    (v) => {
      const c = Math.floor(v.x / SLOT);
      const r = Math.floor(v.y / SLOT);
      return { part: firstRelief + r * ACROSS + c, x: v.x - c * SLOT, y: v.y - r * SLOT, z: v.z };
    },
    (part) => {
      const r = reliefs[part - firstRelief];
      return { ox: r.x, oy: r.y, oz: 0, sx: r.unit, sy: r.unit, sz: r.tall, mat: r.mat };
    },
  );

  const firstKey = parts.length;
  const keyTall = plan.portrait ? 0.45 : 0.8;
  const board = new Heerich();
  plan.keys.forEach((k, i) => {
    carve(board, { type: "box", position: [i * 2, 0, 0], size: [1, 1, 1] });
    parts.push({ parent: partOf(0), drop: 0, turn: 0, tag: 0, key: i, bump: 0, cx: k.x + k.w / 2, cy: k.y + k.h / 2 });
  });
  take(
    board.getFaces({ raw: true }),
    (v) => ({ part: firstKey + v.x / 2, x: 0, y: 0, z: 0 }),
    (part) => {
      const k = plan.keys[part - firstKey];
      return { ox: k.x, oy: k.y, oz: -keyTall, sx: k.w, sy: k.h, sz: keyTall + 0.6, mat: MAT.key };
    },
  );

  /* ── the marker: one cube, placed by the renderer ── */
  const markerAt = index.length;
  const one = new Heerich();
  carve(one, { type: "box", position: [0, 0, 0], size: [1, 1, 1] });
  const cube = one.getFaces({ raw: true });
  take(
    cube,
    () => ({ part: 0, x: 0, y: 0, z: 0 }),
    () => ({ ox: -0.5, oy: -0.5, oz: -0.5, sx: 1, sy: 1, sz: 1, mat: MAT.marker }),
  );
  // its far side too: it is the one solid that turns over
  {
    const base = out.length / STRIDE;
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ])
      out.push(u - 0.5, v - 0.5, 0.5, 0, 5, 15, MAT.marker);
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /* ── the heights ── */
  const per = 2;
  const gw = (plan.cols + 2 * OVER) * per;
  const gh = (plan.rows + 2 * OVER) * per;
  const ground: Ground = {
    w: gw,
    h: gh,
    x: -OVER,
    y: -OVER,
    per,
    tread: new Int16Array(gw * gh),
    relief: new Int16Array(gw * gh).fill(-1),
    rise: new Float32Array(gw * gh),
  };
  const fill = (x: number, y: number, w: number, h: number, f: (i: number, px: number, py: number) => void) => {
    const c0 = Math.max(0, Math.round((x + OVER) * per));
    const c1 = Math.min(gw, Math.round((x + w + OVER) * per));
    const r0 = Math.max(0, Math.round((y + OVER) * per));
    const r1 = Math.min(gh, Math.round((y + h + OVER) * per));
    for (let r = r0; r < r1; r += 1) for (let c = c0; c < c1; c += 1) f(r * gw + c, (c + 0.5) / per - OVER, (r + 0.5) / per - OVER);
  };
  plan.treads.forEach((t, i) => fill(t.x, t.y, t.w, t.h, (at) => (ground.tread[at] = i)));
  for (const r of reliefs)
    fill(r.x, r.y, r.shape.w * r.unit, r.shape.h * r.unit, (at, px, py) => {
      const i = Math.floor((px - r.x) / r.unit);
      const j = Math.floor((py - r.y) / r.unit);
      const rise = i >= 0 && j >= 0 && i < r.shape.w && j < r.shape.h ? r.shape.at[j * r.shape.w + i] * r.tall : 0;
      if (rise > 0) {
        ground.relief[at] = r.part;
        ground.rise[at] = rise;
      }
    });
  plan.keys.forEach((k, i) =>
    fill(k.x, k.y, k.w, k.h, (at) => {
      ground.relief[at] = firstKey + i;
      ground.rise[at] = keyTall;
    }),
  );

  const touch = plan.treads.map(() => new Set<number>());
  for (let r = 0; r < gh; r += 1)
    for (let c = 0; c < gw; c += 1) {
      const a = ground.tread[r * gw + c];
      for (const b of [c + 1 < gw ? ground.tread[r * gw + c + 1] : a, r + 1 < gh ? ground.tread[(r + 1) * gw + c] : a])
        if (a !== b) {
          touch[a].add(b);
          touch[b].add(a);
        }
    }
  const beside = touch.map((s) => Uint16Array.from(s));

  return { beside, vertices: new Float32Array(out), indices: new Uint32Array(index), markerAt, parts, ground };
}

export { KEYS };
