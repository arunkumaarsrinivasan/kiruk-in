/**
 * The builder: whoever made the desk is still on it. A small figure of blocks
 * that strolls between the things, turns to what you point at, and puts back
 * whatever you break. It moves twelve times a second, like a flip book, so the
 * desk is only redrawn when it takes a step.
 */

import { CORNER, MAT } from "./blocks";
import type { Cell, Grid } from "./block-mesh";
import type { Placed } from "./desk";

export const LIMBS = 7;
const TICK = 1 / 12;
/** Blocks to a second. */
const PACE = 7.5;

type Spot = { x: number; z: number };

/** Each part of the figure: where it hangs, its box about that joint, and its stuff. */
const PARTS: { joint: [number, number, number]; box: [number, number, number, number, number, number]; m: number }[] = [
  { joint: [0, 3.5, 0], box: [-0.7, 0, -0.65, 1.4, 1.4, 1.3], m: MAT.face },
  { joint: [0, 1.75, 0], box: [-0.7, 0, -0.35, 1.4, 1.75, 0.7], m: MAT.light },
  { joint: [-0.35, 1.75, 0], box: [-0.34, -1.75, -0.34, 0.68, 1.75, 0.68], m: MAT.dark },
  { joint: [0.35, 1.75, 0], box: [-0.34, -1.75, -0.34, 0.68, 1.75, 0.68], m: MAT.dark },
  { joint: [-0.98, 3.35, 0], box: [-0.28, -1.6, -0.3, 0.56, 1.7, 0.6], m: MAT.light },
  { joint: [0.98, 3.35, 0], box: [-0.28, -1.6, -0.3, 0.56, 1.7, 0.6], m: MAT.light },
  { joint: [0, 2.3, 0.95], box: [-0.5, 0, -0.5, 1, 1, 1], m: MAT.paper },
];

/** The figure's boxes, in the same shape as the desk's blocks. */
export function limbData(): ArrayBuffer {
  const data = new ArrayBuffer(LIMBS * 56);
  const f = new Float32Array(data);
  const u = new Uint32Array(data);
  PARTS.forEach((p, i) => {
    const o = i * 14;
    f.set([p.box[0], p.box[1], p.box[2], p.box[3], p.box[4], p.box[5]], o);
    u[o + 10] = p.m | (i << 8);
  });
  return data;
}
export const CORNERS = CORNER;

export class Builder {
  x = 0;
  z = 0;
  y = 0;
  /** Which way it faces, and which way its head is turned from that. */
  private turn = 0;
  private look = 0;
  private swing = 0;
  private walking = false;
  private path: Spot[] = [];
  private left = 0;
  private rest = 3;
  private reach = 0;
  shown = false;
  /** The desk is going up: it directs, both arms in the air. */
  making = false;
  /** How far it still has to fall to its feet. */
  air = 0;
  readonly limbs = new Float32Array(16 * 8);
  /** What is broken, and when it may be put back. */
  private jobs: { cell: Cell; wait: number }[] = [];
  private seen: Spot | null = null;

  constructor(
    private grid: Grid,
    private things: Placed[],
    private put: (cell: Cell, from: [number, number, number]) => void,
  ) {
    // the first patch of ground is laid under its feet
    this.x = Math.floor(grid.w / 2) + 0.5;
    this.z = grid.d - 3.5;
    this.y = grid.floor(Math.floor(this.x), Math.floor(this.z)) ?? 0;
    this.pose();
  }

  mend(cell: Cell) {
    this.jobs.push({ cell, wait: 1.1 });
    if (this.jobs.length === 1) this.path = [];
  }

  /** The visitor's pointer, on the ground. */
  watch(at: Spot | null) {
    this.seen = at;
  }

  get busy() {
    return this.jobs.length > 0;
  }

  /** Lets time pass. True when it moved, and the picture is out of date. */
  live(dt: number): boolean {
    if (!this.shown) return false;
    this.left += Math.min(dt, 0.2);
    if (this.left < TICK) return false;
    let moved = false;
    while (this.left >= TICK) {
      this.left -= TICK;
      moved = this.tick() || moved;
    }
    if (moved) this.pose();
    return moved;
  }

  private tick(): boolean {
    if (this.making) {
      this.swing += 0.9;
      return true;
    }
    for (const j of this.jobs) j.wait -= TICK;
    if (this.reach > 0) {
      this.reach -= TICK;
      return true;
    }
    if (this.path.length) return this.stride();
    const was = this.walking;
    this.walking = false;
    const job = this.jobs[0];
    if (job) {
      if (job.wait > 0) return was;
      const near = Math.hypot(job.cell.x + 0.5 - this.x, job.cell.z + 0.5 - this.z) < 4.5;
      if (!near) {
        this.path = this.way({ x: job.cell.x, z: job.cell.z }, 3.6);
        if (this.path.length) return true;
      }
      // close enough, or as close as it gets: up it goes
      this.jobs.shift();
      this.turn = Math.atan2(job.cell.x + 0.5 - this.x, job.cell.z + 0.5 - this.z);
      this.reach = 0.34;
      this.put(job.cell, [this.x - job.cell.x - 0.5, this.y + 3.4 - job.cell.y, this.z - job.cell.z - 0.5]);
      if (this.jobs[0]) this.jobs[0].wait = Math.min(this.jobs[0].wait, 0.05);
      this.rest = 4;
      return true;
    }
    let look = 0;
    if (this.seen) {
      let a = Math.atan2(this.seen.x - this.x, this.seen.z - this.z) - this.turn;
      while (a > Math.PI) a -= 2 * Math.PI;
      while (a < -Math.PI) a += 2 * Math.PI;
      look = Math.max(-1.1, Math.min(1.1, a));
    }
    look = Math.round(look * 5) / 5;
    const turned = look !== this.look;
    this.look = look;
    this.rest -= TICK;
    if (this.rest <= 0) {
      const t = this.things[Math.floor(Math.random() * this.things.length)];
      // beside it, not in front of its name
      this.path = this.way({ x: Math.min(t.x + t.w + 1, this.grid.w - 3), z: t.z + t.d + 1 }, 1.2);
      this.rest = 7 + Math.random() * 8;
    }
    return was || turned;
  }

  private stride(): boolean {
    this.walking = true;
    this.look = 0;
    let far = PACE * TICK * (this.jobs.length ? 1.7 : 1);
    while (far > 0 && this.path.length) {
      const to = this.path[0];
      const dx = to.x + 0.5 - this.x;
      const dz = to.z + 0.5 - this.z;
      const len = Math.hypot(dx, dz);
      if (len > 0.01) this.turn = Math.atan2(dx, dz);
      if (len <= far) {
        this.x = to.x + 0.5;
        this.z = to.z + 0.5;
        this.path.shift();
        far -= len;
      } else {
        this.x += (dx / len) * far;
        this.z += (dz / len) * far;
        far = 0;
      }
    }
    this.y = this.grid.floor(Math.floor(this.x), Math.floor(this.z)) ?? this.y;
    this.swing += 1.15;
    return true;
  }

  /** The shortest walk to within `close` of a place, never up or down more than a block at once. */
  private way(goal: Spot, close: number): Spot[] {
    const { w, d } = this.grid;
    const start = { x: Math.floor(this.x), z: Math.floor(this.z) };
    const key = (x: number, z: number) => z * w + x;
    const floors = new Float32Array(w * d).fill(-99);
    for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) floors[key(x, z)] = this.grid.floor(x, z) ?? -99;
    const back = new Int32Array(w * d).fill(-1);
    const queue = [key(start.x, start.z)];
    back[queue[0]] = queue[0];
    let best = queue[0];
    let bestFar = Infinity;
    for (let i = 0; i < queue.length; i++) {
      const k = queue[i];
      const x = k % w;
      const z = (k - x) / w;
      const far = Math.hypot(x - goal.x, z - goal.z);
      if (far < bestFar) {
        bestFar = far;
        best = k;
        if (far <= close) break;
      }
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= w || nz >= d) continue;
        const n = key(nx, nz);
        if (back[n] >= 0 || floors[n] < -9 || Math.abs(floors[n] - floors[k]) > 1.01) continue;
        back[n] = k;
        queue.push(n);
      }
    }
    const out: Spot[] = [];
    for (let k = best; k !== back[k]; k = back[k]) out.unshift({ x: k % w, z: Math.floor(k / w) });
    return out;
  }

  pose() {
    const s = this.walking ? Math.sin(this.swing) : 0;
    const up = this.reach > 0 ? -2.6 : 0;
    const carry = this.jobs.length > 0 && this.reach <= 0;
    const call = Math.sin(this.swing) * 0.55;
    const angles = this.making
      ? [-0.25, 0, 0, 0, -2.5 + call, -2.5 - call, 0]
      : [0, 0, s * 0.75, -s * 0.75, carry ? -1.25 : up || -s * 0.6, carry ? -1.25 : up || s * 0.6, 0];
    const bob = this.walking ? Math.abs(Math.cos(this.swing)) * 0.12 : 0;
    PARTS.forEach((p, i) => {
      const yaw = this.turn + (i === 0 ? this.look : 0);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cx = Math.cos(angles[i]);
      const sx = Math.sin(angles[i]);
      const ty = Math.cos(this.turn);
      const tx = Math.sin(this.turn);
      const [jx, jy, jz] = p.joint;
      const size = i === 6 && !carry ? 0 : 1.15;
      const m = this.limbs.subarray(i * 16, i * 16 + 16);
      m.set([cy * size, 0, -sy * size, 0, sy * sx * size, cx * size, cy * sx * size, 0, sy * cx * size, -sx * size, cy * cx * size, 0]);
      m[12] = this.x + (jx * ty + jz * tx) * 1.15;
      m[13] = this.y + this.air + (jy + bob) * 1.15;
      m[14] = this.z + (-jx * tx + jz * ty) * 1.15;
      m[15] = 1;
    });
  }
}
