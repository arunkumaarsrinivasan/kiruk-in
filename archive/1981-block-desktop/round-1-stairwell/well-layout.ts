/**
 * The plan of the 1981 stairwell.
 *
 * Star's windows were tiled, never overlapped. Here the tiles are the treads
 * of a square stair: the name is the desktop itself, each record is a landing
 * one flight further down, clockwise, and Work is the floor of the well.
 *
 * Everything is measured in cells (one voxel). x runs right, y runs down and
 * z runs away from the visitor, which is heerich's own space.
 */

import { LINKS, RECORDS } from "../../terminal/home/home-model";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A place the visitor can point at: the name, a record, or Work. */
export interface Landing extends Rect {
  id: string;
  /** Position round the stair: 0 the name, 1–7 the records, 8 Work. */
  order: number;
  drop: number;
  /** Where its figure stands, and the side of the square it fits in. */
  fig: { x: number; y: number; size: number };
  /** Where the marker rests on it. */
  seat: { x: number; y: number };
}

/** One solid that moves as a whole: a landing, a stair tread, a step of the well. */
export interface Tread extends Rect {
  drop: number;
  /** When it falls as the stair opens, 0–1. */
  turn: number;
  kind: "rim" | "landing" | "stair" | "well";
  /** Index into `landings`, or -1. */
  tag: number;
}

export interface KeyPlan extends Rect {
  id: string;
  label: string;
}

export interface Plan {
  cols: number;
  rows: number;
  /** Screen pixels to one cell, at the surface. */
  ppc: number;
  portrait: boolean;
  /** Distance from the eye to the surface. */
  far: number;
  landings: Landing[];
  treads: Tread[];
  keys: KeyPlan[];
  /** Depth of the floor. */
  floor: number;
  /** Rows of rim above and below the tiles. */
  rim: { top: number; bottom: number };
}

export interface Lids {
  top: number;
  bottom: number;
}

const OVER = 3;

/** Clockwise from the top left; the middle is the well. */
const RING: [number, number][] = [
  [0, 0],
  [1, 0],
  [2, 0],
  [2, 1],
  [2, 2],
  [1, 2],
  [0, 2],
  [0, 1],
];

export const WORK = "work";
export const NAME = "name";
/** The ways out that are keys on the desktop. Work is the well itself. */
export const KEYS = LINKS.filter((l) => l.id !== "work");

export function planWell(width: number, height: number, lids: Lids): Plan {
  const portrait = width / height < 0.9;
  const cols = portrait ? (width < 560 ? 26 : 34) : width < 900 ? 78 : 96;
  const ppc = width / cols;
  const rows = Math.ceil(height / ppc);
  const top = Math.ceil((lids.top + 1) / ppc);
  const bottom = Math.ceil((lids.bottom * 0.8) / ppc);

  const x0 = 1;
  const inW = cols - 2;
  const k = portrait ? (cols / 26) * 0.42 : cols / 96;
  const flight = 3 * k;
  const treadsPerFlight = portrait ? 1 : 3;

  // On a phone the name lies across the top and the ring starts under it.
  const band = portrait ? Math.round(13 * (cols / 26) * (cols > 30 ? 0.8 : 1)) : 0;
  const y0 = top + band;
  const inH = rows - top - bottom - band;

  const a = Math.round(inW * (portrait ? 0.335 : 0.32));
  const b = Math.round(inH * 0.335);
  const xs = [x0, x0 + a, x0 + inW - a, x0 + inW];
  const ys = [y0, y0 + b, y0 + inH - b, y0 + inH];
  const slot = ([c, r]: [number, number]): Rect => ({ x: xs[c], y: ys[r], w: xs[c + 1] - xs[c], h: ys[r + 1] - ys[r] });

  const treads: Tread[] = [];
  const landings: Landing[] = [];
  const add = (r: Rect, id: string, order: number, drop: number) => {
    const size = portrait ? Math.min(r.w - 1.4, r.h - 6, 9) : Math.min(11.5, r.h - 3.4, r.w * 0.42);
    landings.push({
      ...r,
      id,
      order,
      drop,
      fig: portrait
        ? { x: r.x + r.w / 2, y: r.y + r.h - size / 2 - 0.9, size }
        : { x: r.x + r.w - size / 2 - 2.2, y: r.y + 1.6 + (r.h - 1.6) / 2, size },
      // the box at the end of its title bar
      seat: { x: r.x + r.w - 0.95, y: r.y + (portrait ? 0.75 : 0.85) },
    });
    treads.push({ ...r, drop, turn: order / 9, kind: order === 8 ? "well" : "landing", tag: landings.length - 1 });
  };

  const nameRect: Rect = portrait ? { x: x0, y: top, w: inW, h: band } : slot(RING[0]);
  add(nameRect, NAME, 0, 0);

  // On a phone the eighth tile of the ring belongs to the last flight before the well.
  const places = portrait ? RING.slice(0, 7) : RING.slice(1);
  RECORDS.forEach((rec, i) => {
    const place = places[i];
    const r = slot(place);
    const order = i + 1;
    const from = (order - 1) * flight;
    const prev = portrait ? (i ? places[i - 1] : ([0, -1] as [number, number])) : RING[i];
    const dx = place[0] - prev[0];
    const dy = place[1] - prev[1];
    for (let s = 0; s < treadsPerFlight; s += 1) {
      const strip: Rect =
        dx > 0
          ? { x: r.x + s, y: r.y, w: 1, h: r.h }
          : dx < 0
            ? { x: r.x + r.w - 1 - s, y: r.y, w: 1, h: r.h }
            : dy > 0
              ? { x: r.x, y: r.y + s, w: r.w, h: 1 }
              : { x: r.x, y: r.y + r.h - 1 - s, w: r.w, h: 1 };
      treads.push({
        ...strip,
        drop: from + (flight * (s + 1)) / (treadsPerFlight + 1),
        turn: (order - 1 + (s + 1) / (treadsPerFlight + 1)) / 9,
        kind: "stair",
        tag: -1,
      });
    }
    const n = treadsPerFlight;
    const land: Rect =
      dx > 0
        ? { x: r.x + n, y: r.y, w: r.w - n, h: r.h }
        : dx < 0
          ? { x: r.x, y: r.y, w: r.w - n, h: r.h }
          : dy > 0
            ? { x: r.x, y: r.y + n, w: r.w, h: r.h - n }
            : { x: r.x, y: r.y, w: r.w, h: r.h - n };
    add(land, rec.id, order, order * flight);
  });

  if (portrait) {
    // the ring's last place: a plain flight of steps up to the well's edge
    const r = slot(RING[7]);
    const from = 7 * flight;
    for (let s = 0; s < r.h; s += 1) {
      treads.push({
        x: r.x,
        y: r.y + r.h - 1 - s,
        w: r.w,
        h: 1,
        drop: from + (flight * (s + 1)) / r.h,
        turn: (7 + s / r.h) / 9,
        kind: "stair",
        tag: -1,
      });
    }
  }

  // The well: a finer spiral of single steps down to the floor.
  const mid = slot([1, 1]);
  const edge = (portrait ? 8 : 7) * flight;
  const deep = 24 * k;
  const doorH = portrait ? 5 : 6;
  const rings = Math.max(1, Math.min(Math.floor((mid.h - doorH) / 2), Math.floor((mid.w - (portrait ? 5 : 16)) / 2)));
  const perim: { x: number; y: number; at: number }[] = [];
  for (let ring = 0; ring < rings; ring += 1) {
    const r: Rect = { x: mid.x + ring, y: mid.y + ring, w: mid.w - 2 * ring, h: mid.h - 2 * ring };
    const path: [number, number][] = [];
    for (let y = r.h - 1; y > 0; y -= 1) path.push([0, y]);
    for (let x = 0; x < r.w - 1; x += 1) path.push([x, 0]);
    for (let y = 0; y < r.h - 1; y += 1) path.push([r.w - 1, y]);
    for (let x = r.w - 1; x > 0; x -= 1) path.push([x, r.h - 1]);
    // begin half way up the left side, where the last landing meets the well
    const start = Math.floor(r.h / 2);
    path.forEach((_, i) => {
      const [x, y] = path[(i + start) % path.length];
      perim.push({ x: r.x + x, y: r.y + y, at: ring + i / path.length });
    });
  }
  for (const s of perim) {
    const t = s.at / rings;
    treads.push({ x: s.x, y: s.y, w: 1, h: 1, drop: edge + deep * t, turn: 0.72 + 0.28 * t, kind: "well", tag: -1 });
  }
  const floor = edge + deep + flight * 0.4;
  add({ x: mid.x + rings, y: mid.y + rings, w: mid.w - 2 * rings, h: mid.h - 2 * rings }, WORK, 8, floor);
  const door = landings[landings.length - 1];
  door.seat = { x: door.x + 1.8, y: door.y + door.h / 2 };

  // The desk round the tiles, run out past the edges of the screen.
  const rim = (x: number, y: number, w: number, h: number) =>
    treads.push({ x, y, w, h, drop: 0, turn: 0, kind: "rim", tag: -1 });
  const last = rows - bottom;
  rim(-OVER, -OVER, cols + 2 * OVER, top + OVER);
  rim(-OVER, last, cols + 2 * OVER, bottom + OVER);
  rim(-OVER, top, 1 + OVER, last - top);
  rim(cols - 1, top, 1 + OVER, last - top);

  // The keys, in a row along the foot of the name.
  const name = landings[0];
  const gap = portrait ? 0.4 : 0.5;
  const keyH = portrait ? 2.2 * (cols / 26) * 0.95 : 2;
  const each = (name.w - 2.4 - gap * (KEYS.length - 1)) / KEYS.length;
  const keys = KEYS.map((l, i) => ({
    id: l.id,
    label: l.label,
    x: name.x + 1.2 + i * (each + gap),
    y: name.y + name.h - keyH - 0.9,
    w: each,
    h: keyH,
  }));

  return { cols, rows, ppc, portrait, far: 70 * (portrait ? (cols / 26) * 0.4 : k), landings, treads, keys, floor, rim: { top, bottom } };
}
