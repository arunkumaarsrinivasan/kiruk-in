/**
 * What the 1981 desktop is made of. Every block on it is a heerich voxel: this
 * file wraps the engine in the desktop's own directions (x right, y up, z
 * towards you; heerich counts y down and z away) and names the kinds of block.
 */

import { Heerich } from "heerich";

/** The kinds of block. The shader draws each one's face. */
export const MAT = {
  paper: 0,
  light: 1,
  gray: 2,
  dark: 3,
  ink: 4,
  desk: 5,
  earth: 6,
  lines: 7,
  grid: 8,
  brick: 9,
  hatch: 10,
  screen: 11,
  keys: 12,
  drawer: 13,
  face: 14,
  hair: 15,
} as const;
export type Mat = (typeof MAT)[keyof typeof MAT];

export interface Block {
  x: number;
  y: number;
  z: number;
  m: Mat;
  /** Which thing on the desk it belongs to. 0 is the desk itself. */
  g: number;
  /** heerich's name for a sloped piece, or null for a cube. */
  slope: string | null;
  /** How much of its cell it fills, upwards. */
  tall: number;
  /** Set by the visitor. */
  own: boolean;
}

interface Extra {
  slope?: string;
  tall?: number;
}

export class Build {
  readonly h = new Heerich({ tile: 1 });
  private g = 0;
  private o = [0, 0, 0];

  /** What follows belongs to thing `g`, measured from (x, y, z). */
  thing(g: number, x = 0, y = 0, z = 0) {
    this.g = g;
    this.o = [x, y, z];
    return this;
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, m: Mat, extra: Extra = {}) {
    if (w <= 0 || h <= 0 || d <= 0) return this;
    const [ox, oy, oz] = this.o;
    this.h.addGeometry({
      type: "box",
      position: [ox + x, -(oy + y + h), -(oz + z + d)],
      size: [w, h, d],
      meta: { m, g: this.g },
      ...(extra.slope ? { slope: extra.slope } : {}),
      ...(extra.tall ? { scale: [1, extra.tall, 1], scaleOrigin: [0.5, 1, 0.5] } : {}),
    } as Parameters<Heerich["addGeometry"]>[0]);
    return this;
  }

  cut(x: number, y: number, z: number, w: number, h: number, d: number) {
    const [ox, oy, oz] = this.o;
    this.h.removeGeometry({ type: "box", position: [ox + x, -(oy + y + h), -(oz + z + d)], size: [w, h, d] } as Parameters<
      Heerich["removeGeometry"]
    >[0]);
    return this;
  }

  /** Everything built so far, in the desktop's directions. */
  read(): Block[] {
    type Voxel = { x: number; y: number; z: number; slope?: string; scale?: number[]; meta?: { m: Mat; g: number } };
    return (this.h.findVoxels(() => true) as unknown as Voxel[]).map((v) => ({
      x: v.x,
      y: -1 - v.y,
      z: -1 - v.z,
      m: v.meta?.m ?? MAT.paper,
      g: v.meta?.g ?? 0,
      slope: v.slope ?? null,
      tall: v.scale?.[1] ?? 1,
      own: false,
    }));
  }
}

/* ── the sides of a block ── */

type V3 = readonly [number, number, number];
export interface Side {
  /** Corner (0, 0) of the side, then its two directions and the way it faces. */
  o: V3;
  u: V3;
  v: V3;
  n: V3;
}
export const SIDES: readonly Side[] = [
  { o: [1, 0, 1], u: [0, 0, -1], v: [0, 1, 0], n: [1, 0, 0] },
  { o: [0, 0, 0], u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0] },
  { o: [0, 1, 1], u: [1, 0, 0], v: [0, 0, -1], n: [0, 1, 0] },
  { o: [0, 0, 0], u: [1, 0, 0], v: [0, 0, 1], n: [0, -1, 0] },
  { o: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] },
  { o: [1, 0, 0], u: [-1, 0, 0], v: [0, 1, 0], n: [0, 0, -1] },
];

/** Floats to a corner of a template: place 3, side coordinates 2, distance from a slanted edge 1, normal 3, side 1. */
export const CORNER = 10;

export function cubeTemplate(): Float32Array {
  const out: number[] = [];
  SIDES.forEach((s, f) => {
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ]) {
      for (let i = 0; i < 3; i++) out.push(s.o[i] + s.u[i] * a + s.v[i] * b);
      out.push(a, b, 1, ...s.n, f);
    }
  });
  return new Float32Array(out);
}

/** A sloped piece as heerich cuts it: one voxel, read back as raw faces. */
export function slopeTemplate(slope: string): Float32Array {
  const h = new Heerich({ tile: 1 });
  h.addGeometry({ type: "box", position: [0, 0, 0], size: 1, slope } as Parameters<Heerich["addGeometry"]>[0]);
  const faces = h.getFaces({ raw: true }) as unknown as { type: string; vertices: number[][] }[];
  const out: number[] = [];
  const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (const face of faces) {
    // the same turn as Build: y up, z towards you
    let p = face.vertices.map((v) => [v[0], 1 - v[1], 1 - v[2]]);
    p = p.filter((v, i) => i === 0 || p.slice(0, i).every((w) => Math.abs(w[0] - v[0]) + Math.abs(w[1] - v[1]) + Math.abs(w[2] - v[2]) > 1e-6));
    if (p.length < 3) continue;
    let n = cross(sub(p[1], p[0]), sub(p[2], p[0]));
    const len = Math.hypot(n[0], n[1], n[2]) || 1;
    n = n.map((c) => c / len);
    const mid = p.reduce((a, v) => [a[0] + v[0] / p.length, a[1] + v[1] / p.length, a[2] + v[2] / p.length], [0, 0, 0]);
    // the solid lies under every one of its faces: its middle is a little below the cell's
    if (dot(n, sub(mid, [0.5, 0.35, 0.5])) < 0) {
      n = n.map((c) => -c);
      p.reverse();
    }
    const slanted = face.type === "slope";
    const f = slanted ? 6 : SIDES.findIndex((s) => dot(s.n, n) > 0.9);
    const s = f === 6 ? (Math.abs(n[0]) > 0.3 ? { o: [0, 0, 1], u: [0, 0, -1], v: [1, 0, 0] } : { o: [0, 0, 1], u: [1, 0, 0], v: [0, 0, -1] }) : SIDES[f];
    const uv = p.map((v) => [dot(sub(v, s.o as number[]), s.u), dot(sub(v, s.o as number[]), s.v)]);
    // on a three-cornered side, the corner off the slant is the one square to both others
    const square =
      p.length === 3
        ? p.findIndex((v, i) => Math.abs(dot(sub(p[(i + 1) % 3], v), sub(p[(i + 2) % 3], v))) < 1e-6)
        : -1;
    for (let i = 1; i < p.length - 1; i++) {
      for (const k of [0, i, i + 1]) out.push(...p[k], uv[k][0], uv[k][1], square < 0 ? 1 : k === square ? 1 : 0, ...n, f);
    }
  }
  return new Float32Array(out);
}
