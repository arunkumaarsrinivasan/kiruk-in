/**
 * The desk: where everything stands, for a wide window and for a tall one.
 * It is cut in steps, like the rows of a theatre, so that nothing in front
 * hides the name of what stands behind it.
 */

import { SUBJECT } from "../../terminal/home/home-model";
import { type Block, Build, MAT } from "./blocks";
import { nameHeight, nameWidth, setName, THINGS } from "./things";

export interface Placed {
  id: string;
  g: number;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

export interface Desk {
  kind: "wide" | "tall";
  w: number;
  d: number;
  blocks: Block[];
  things: Placed[];
  /** The two lines of the name, as things that open nothing. */
  name: Placed[];
  /** How the desk is held when nobody is turning it, in degrees. */
  yaw: number;
  pitch: number;
}

interface Row {
  /** Height of the step it stands on, and where its fronts line up. */
  y: number;
  z: number;
  ids: string[];
}

const PLANS = {
  wide: {
    w: 82,
    d: 50,
    yaw: 11,
    pitch: 32,
    steps: [
      { to: 5, y: 12 },
      { to: 11, y: 7 },
      { to: 25, y: 2 },
      { to: 50, y: 0 },
    ],
    name: [
      { y: 12, z: 2 },
      { y: 7, z: 8 },
    ],
    rows: [
      { y: 2, z: 21, ids: ["why", "about", "empathy", "journey", "impact", "sort", "test"] },
      { y: 0, z: 43, ids: ["notebook", "contact", "work", "progress", "era", "eras"] },
    ] as Row[],
  },
  tall: {
    w: 45,
    d: 78,
    yaw: 6,
    pitch: 37,
    steps: [
      { to: 5, y: 11 },
      { to: 10, y: 7 },
      { to: 24, y: 4 },
      { to: 40, y: 2 },
      { to: 78, y: 0 },
    ],
    name: [
      { y: 11, z: 2 },
      { y: 7, z: 7 },
    ],
    rows: [
      { y: 4, z: 21, ids: ["why", "about", "empathy", "notebook"] },
      { y: 2, z: 37, ids: ["journey", "impact", "sort", "test"] },
      { y: 0, z: 56, ids: ["work", "contact"] },
      { y: 0, z: 73, ids: ["progress", "era", "eras"] },
    ] as Row[],
  },
} as const;

/** Cheap, steady chance: the same desk every visit. */
export const chance = (x: number, y: number, z = 0) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

export function planDesk(kind: "wide" | "tall"): Desk {
  const plan = PLANS[kind];
  const b = new Build();

  /* the ground, in steps, two blocks thick under the lowest */
  let from = 0;
  for (const s of plan.steps) {
    b.thing(0).box(0, -2, from, plan.w, s.y + 2, s.to - from, MAT.desk);
    from = s.to;
  }
  // its rim is still being laid: whole patches are missing
  for (let x = 0; x < plan.w; x += 2) {
    for (const z of [0, plan.d - 2]) {
      const n = Math.floor(chance(x >> 2, z) * 2 + chance(x, z) * 1.6);
      if (n && z) b.cut(x, -2, plan.d - n, 2, 30, n);
    }
  }
  for (let z = 0; z < plan.d; z += 2) {
    const l = Math.floor(chance(3, z >> 2) * 1.6 + chance(5, z) * 1.3);
    const r = Math.floor(chance(9, z >> 2) * 1.6 + chance(7, z) * 1.3);
    if (l) b.cut(0, -2, z, l, 30, 2);
    if (r) b.cut(plan.w - r, -2, z, r, 30, 2);
  }
  // stairs between the steps, for whoever has to walk there
  from = 0;
  plan.steps.forEach((s, i) => {
    const below = plan.steps[i + 1];
    if (!below) return;
    const x = i % 2 ? 3 : plan.w - 8;
    const rise = s.y - below.y;
    for (let k = 0; k < rise; k++) {
      const z = s.to + rise - 1 - k;
      if (k) b.box(x, below.y, z, 4, k, 1, MAT.gray);
      b.box(x, below.y + k, z, 4, 1, 1, MAT.gray, { slope: "+z" });
    }
  });

  /* the name */
  const narrow = kind === "tall";
  const name: Placed[] = SUBJECT.nameLines.map((text, i) => {
    const at = plan.name[Math.min(i, plan.name.length - 1)];
    const w = nameWidth(text, narrow);
    const x = Math.round((plan.w - w) / 2);
    b.thing(1 + i, x, at.y, at.z);
    setName(b, text, narrow, MAT.paper);
    return { id: `name-${i}`, g: 1 + i, x, y: at.y, z: at.z, w, h: nameHeight(narrow), d: narrow ? 1 : 2 };
  });

  /* the things */
  const things: Placed[] = [];
  let g = 1 + name.length;
  for (const row of plan.rows) {
    const all = row.ids.reduce((n, id) => n + THINGS[id].w, 0);
    const side = narrow ? 2 : 4;
    const gap = Math.min(narrow ? 7 : 5, (plan.w - 2 * side - all) / (row.ids.length - 1));
    let x = (plan.w - all - gap * (row.ids.length - 1)) / 2;
    for (const id of row.ids) {
      const t = THINGS[id];
      const px = Math.round(x);
      b.thing(g, px, row.y, row.z - t.d);
      t.make(b);
      things.push({ id, g, x: px, y: row.y, z: row.z - t.d, w: t.w, h: t.h, d: t.d });
      x += t.w + gap;
      g++;
    }
  }

  return { kind, w: plan.w, d: plan.d, blocks: b.read(), things, name, yaw: plan.yaw, pitch: plan.pitch };
}
