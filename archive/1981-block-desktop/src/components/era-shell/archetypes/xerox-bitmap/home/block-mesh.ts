/**
 * The desk as it now stands: a grid that answers what is where, and the
 * buffers the picture is drawn from. Only blocks with a side in the open are
 * drawn. Corners are darkened and edges inked by what stands next to them.
 */

import { type Block, SIDES } from "./blocks";
import type { Desk } from "./desk";

/** Room round the desk for a visitor's blocks. */
const PAD = 10;
const UP = 34;
const DOWN = 4;
/** Bytes to a whole block, for the few that are drawn whole, and to one side of one. */
export const STRIDE = 56;
export const SIDE_BYTES = 40;

export interface Cell extends Block {
  /** When it set off, on the desk's own clock, and where from, relative to its place. */
  at: number;
  from: [number, number, number];
}

export interface Hit {
  x: number;
  y: number;
  z: number;
  side: number;
  cell: Cell;
}

export class Grid {
  private nx: number;
  private ny = UP + DOWN;
  private nz: number;
  private grid: (Cell | null)[];
  cells = 0;

  constructor(
    readonly w: number,
    readonly d: number,
  ) {
    this.nx = w + 2 * PAD;
    this.nz = d + 2 * PAD;
    this.grid = new Array(this.nx * this.ny * this.nz).fill(null);
  }

  private index(x: number, y: number, z: number) {
    const i = x + PAD;
    const j = y + DOWN;
    const k = z + PAD;
    return i < 1 || j < 1 || k < 1 || i >= this.nx - 1 || j >= this.ny - 1 || k >= this.nz - 1 ? -1 : (j * this.nz + k) * this.nx + i;
  }

  inside = (x: number, y: number, z: number) => this.index(x, y, z) >= 0;

  get(x: number, y: number, z: number): Cell | null {
    const i = this.index(x, y, z);
    return i < 0 ? null : this.grid[i];
  }

  set(cell: Cell) {
    const i = this.index(cell.x, cell.y, cell.z);
    if (i < 0) return false;
    if (!this.grid[i]) this.cells++;
    this.grid[i] = cell;
    return true;
  }

  drop(x: number, y: number, z: number) {
    const i = this.index(x, y, z);
    const had = i < 0 ? null : this.grid[i];
    if (had) {
      this.grid[i] = null;
      this.cells--;
    }
    return had;
  }

  /** The height you stand at over (x, z), or null where there is nothing to stand on. */
  floor(x: number, z: number): number | null {
    for (let y = UP - 1; y >= -DOWN; y--) {
      const c = this.get(x, y, z);
      if (c) return y + (c.slope ? 0.5 : c.tall);
    }
    return null;
  }

  /** The first block along a line of sight. */
  cast(o: readonly number[], dir: readonly number[], far = 260): Hit | null {
    const at = [Math.floor(o[0]), Math.floor(o[1]), Math.floor(o[2])];
    const step = dir.map((v) => (v > 0 ? 1 : -1));
    const per = dir.map((v) => (Math.abs(v) < 1e-9 ? 1e9 : Math.abs(1 / v)));
    const next = dir.map((v, i) => (Math.abs(v) < 1e-9 ? 1e9 : ((v > 0 ? at[i] + 1 - o[i] : o[i] - at[i]) * per[i])));
    let axis = 1;
    for (let t = 0; t < far; ) {
      const c = this.get(at[0], at[1], at[2]);
      if (c) return { x: at[0], y: at[1], z: at[2], side: axis * 2 + (step[axis] > 0 ? 1 : 0), cell: c };
      axis = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : next[1] < next[2] ? 1 : 2;
      t = next[axis];
      next[axis] += per[axis];
      at[axis] += step[axis];
    }
    return null;
  }

  /**
   * Every side that can be seen. The desk's own blocks send only the sides in
   * the open; a thing sends all of every block that shows, because its blocks
   * part when it hops. `apart`: every block is still on its way, and shows all round.
   */
  pack(apart: boolean): { sides: ArrayBuffer; runs: { first: number; count: number }[]; pieces: Map<string, Cell[]> } {
    const { nx, nz, grid } = this;
    const flat = nx * nz;
    const all: number[] = [];
    const whole = new Uint8Array(grid.length);
    for (let i = 0; i < grid.length; i++) {
      const c = grid[i];
      if (!c) continue;
      all.push(i);
      if (!c.slope && c.tall === 1) whole[i] = 1;
    }
    const step = SIDES.map((s) => {
      const to = (v: readonly number[]) => v[0] + v[2] * nx + v[1] * flat;
      return { n: to(s.n), u: to(s.u), v: to(s.v) };
    });
    const pieces = new Map<string, Cell[]>();
    const lists: number[][] = SIDES.map(() => []);
    // things before the desk: what they hide is then never drawn
    for (const desk of [false, true]) {
      for (const i of all) {
        const c = grid[i] as Cell;
        if ((c.g === 0) !== desk) continue;
        if (c.slope) {
          const list = pieces.get(c.slope);
          if (list) list.push(c);
          else pieces.set(c.slope, [c]);
          continue;
        }
        let open = 0;
        // a thing can be opened and leave: it hides nothing that is not its own
        for (let k = 0; k < 6; k++) if (!whole[i + step[k].n] || c.tall < 1 || grid[i + step[k].n]?.g !== c.g) open |= 1 << k;
        if (!open) continue;
        for (let k = 0; k < 6; k++) if (open & (1 << k) || !desk || apart) lists[k].push(i, open);
      }
    }
    let total = 0;
    for (const l of lists) total += l.length / 2;
    const sides = new ArrayBuffer(total * SIDE_BYTES);
    const f = new Float32Array(sides);
    const u = new Uint32Array(sides);
    const runs: { first: number; count: number }[] = [];
    let at = 0;
    lists.forEach((list, k) => {
      runs.push({ first: at, count: list.length / 2 });
      const s = step[k];
      for (let j = 0; j < list.length; j += 2) {
        const i = list[j];
        const c = grid[i] as Cell;
        const p = (at * SIDE_BYTES) / 4;
        f[p] = c.x;
        f[p + 1] = c.y;
        f[p + 2] = c.z;
        f[p + 3] = c.tall;
        f[p + 4] = c.from[0];
        f[p + 5] = c.from[1];
        f[p + 6] = c.from[2];
        f[p + 7] = c.at;
        u[p + 8] = c.m | (c.g << 8) | ((c.own ? 1 : 0) << 16) | (k << 18);
        const o = i + s.n;
        if (list[j + 1] & (1 << k) && !whole[o]) {
          // what overhangs each edge, and what carries the side on past it
          const l = whole[o - s.u];
          const r = whole[o + s.u];
          const dn = whole[o - s.v];
          const up = whole[o + s.v];
          const shut = (a: number, b: number, e: number) => (a && b ? 3 : a + b + whole[e]);
          const ends = (e: number, over: number) => {
            const n = grid[e];
            return n !== null && n !== undefined && (n.g === c.g || over === 1) ? 0 : 1;
          };
          u[p + 9] =
            shut(l, dn, o - s.u - s.v) |
            (shut(r, dn, o + s.u - s.v) << 2) |
            (shut(r, up, o + s.u + s.v) << 4) |
            (shut(l, up, o - s.u + s.v) << 6) |
            (ends(i - s.u, l) << 8) |
            (ends(i + s.u, r) << 9) |
            (ends(i - s.v, dn) << 10) |
            (ends(i + s.v, up) << 11);
        }
        at++;
      }
    });
    return { sides, runs, pieces };
  }
}

/** The sloped pieces of one kind, as whole blocks. */
export function packPieces(list: Cell[]): ArrayBuffer {
  const data = new ArrayBuffer(list.length * STRIDE);
  const f = new Float32Array(data);
  const u = new Uint32Array(data);
  list.forEach((c, i) => {
    const p = i * 14;
    f.set([c.x, c.y, c.z, 1, c.tall, 1, c.from[0], c.from[1], c.from[2], c.at], p);
    u[p + 10] = c.m | (c.g << 8) | ((c.own ? 1 : 0) << 16);
  });
  return data;
}

/**
 * When each block of the desk sets off, and from where: the ground out from the
 * builder's feet, then the name, then the things, each from the floor up.
 */
export function schedule(desk: Desk, chance: (x: number, y: number, z?: number) => number): { cells: Cell[]; ends: Float32Array; done: number } {
  const midX = desk.w / 2;
  const midZ = desk.d - 4;
  const reach = Math.hypot(midX, midZ);
  const ends = new Float32Array(24);
  const GROUND = 1.5;
  const name = new Map(desk.name.map((n) => [n.g, n]));
  const order = new Map(desk.things.map((t, i) => [t.g, i]));
  const each = 2.1 / Math.max(1, desk.things.length);
  let done = 0;
  const cells = desk.blocks.map((b): Cell => {
    let at: number;
    let from: [number, number, number];
    if (b.g === 0) {
      // patches of four by four, spreading from the middle, pushed up from below
      const px = Math.floor(b.x / 4) * 4 + 2;
      const pz = Math.floor(b.z / 4) * 4 + 2;
      at = 0.1 + (Math.hypot(px - midX, pz - midZ) / reach) * GROUND + chance(px, pz) * 0.18 + Math.max(0, b.y) * 0.03 + chance(b.x, b.z) * 0.05;
      from = [0, -7, 0];
    } else {
      const n = name.get(b.g);
      if (n) {
        at = 1.35 + ((b.x - n.x) / n.w) * 1.1 + (b.g - 1) * 0.3 + (b.y - n.y) * 0.07 + chance(b.x, b.y, b.z) * 0.06;
        from = [0, 15, 0];
      } else {
        const i = order.get(b.g) ?? 0;
        const t = desk.things[i];
        at = 1.75 + i * each + (b.y - t.y) * 0.065 + chance(b.x, b.y, b.z) * 0.14;
        from = [0, 11 + chance(b.z, b.x) * 4, 0];
      }
    }
    ends[b.g] = Math.max(ends[b.g], at + 0.45);
    done = Math.max(done, at + 0.7);
    return { ...b, at, from };
  });
  return { cells, ends, done };
}
