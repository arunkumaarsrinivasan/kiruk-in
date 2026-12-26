/**
 * The figure that stands on each landing, and the letters of the name.
 *
 * Every figure is a height map on a 21-voxel square: how many voxels each
 * column rises off its tread. The solids themselves are built by heerich
 * (well-solids.ts); the same map tells the shader where shadows fall.
 *
 * What each one is made of comes from the record it stands on: the journey has
 * as many steps as the timeline, the card piles are as tall as the projects
 * sorted under them.
 */

import { CARDS, SORTS, TIMELINE, type RecordId } from "../../terminal/home/home-model";

export const FIG = 21;
const C = (FIG - 1) / 2;

export interface Heights {
  w: number;
  h: number;
  at: Uint8Array;
}

const make = (w: number, h: number, f: (x: number, y: number) => number): Heights => {
  const at = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) at[y * w + x] = Math.max(0, Math.round(f(x, y)));
  return { w, h, at };
};

/** Raise a flat shape in terraces, like a contour map: the further from its edge, the higher. */
const chisel = (shape: Heights, base: number, rise: number, max: number, wide = 1): Heights => {
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < shape.w && y < shape.h && shape.at[y * shape.w + x] > 0;
  return make(shape.w, shape.h, (x, y) => {
    if (!on(x, y)) return 0;
    let d = 1;
    while (d < max) {
      let whole = true;
      for (let j = -d; whole && j <= d; j += 1) for (let i = -d; whole && i <= d; i += 1) whole = on(x + i, y + j);
      if (!whole) break;
      d += 1;
    }
    return base + Math.floor((d - 1) / wide) * rise;
  });
};

/** A bitmap drawn with characters, each one `k` voxels wide, centred on the square. */
const stamp = (rows: string[], k: number): Heights => {
  const w = rows[0].length * k;
  const h = rows.length * k;
  const ox = Math.floor((FIG - w) / 2);
  const oy = Math.floor((FIG - h) / 2);
  return make(FIG, FIG, (x, y) => {
    const c = rows[Math.floor((y - oy) / k)]?.[Math.floor((x - ox) / k)];
    return c && c !== "." ? 1 : 0;
  });
};

const why = () =>
  chisel(
    stamp([".####.", "######", "##..##", "....##", "..###.", "..##..", "......", "..##..", "..##.."], 2),
    4,
    3,
    2,
  );

/** Head and shoulders, stepped like a contour map. */
const about = () => {
  const head = chisel(
    make(FIG, FIG, (x, y) => ((x - C) ** 2 + (y - 5.5) ** 2 < 5.4 ** 2 ? 1 : 0)),
    5,
    3,
    5,
    2,
  );
  const body = chisel(
    make(FIG, FIG, (x, y) => (y < 20 && y > 11 && ((x - C) / 9.6) ** 2 + ((y - 20) / 8.4) ** 2 < 1 ? 1 : 0)),
    2,
    3,
    5,
    2,
  );
  return make(FIG, FIG, (x, y) => Math.max(head.at[y * FIG + x], body.at[y * FIG + x]));
};

/** A heart in four quarters: says, thinks, does, feels. */
const empathy = () => {
  const whole = stamp(
    [
      "..#####.....#####..",
      ".#######...#######.",
      "#########.#########",
      "###################",
      "###################",
      "###################",
      "###################",
      "###################",
      ".#################.",
      "..###############..",
      "...#############...",
      "....###########....",
      ".....#########.....",
      "......#######......",
      ".......#####.......",
      "........###........",
      ".........#.........",
    ],
    1,
  );
  const solid = chisel(whole, 3, 3, 6, 2);
  return make(FIG, FIG, (x, y) => (x === C || y === 9 ? 0 : solid.at[y * FIG + x]));
};

/** One stair for each step of the career. */
const journey = () => {
  const n = TIMELINE.length;
  const w = Math.floor((FIG - 1) / n);
  const ox = Math.floor((FIG - w * n) / 2);
  return make(FIG, FIG, (x, y) => {
    const i = Math.floor((x - ox) / w);
    // each is a little wider than the one before, so the climb reads from above
    const half = 3.5 + i * 1.3;
    return i < 0 || i >= n || Math.abs(y - C) > half ? 0 : 1.8 * (i + 1);
  });
};

/** What one drop does to still water. */
const impact = () =>
  make(FIG, FIG, (x, y) => {
    const r = Math.hypot(x - C, y - C);
    if (r < 2.2) return 11;
    if (r > 4 && r < 6.2) return 6;
    if (r > 7.9 && r < 10.3) return 3;
    return 0;
  });

/** A pile for each kind of work, one card thick for each project in it. */
const sort = () => {
  const piles = SORTS[0].groups.slice(0, 4).map((g) => CARDS.filter((c) => c.kind === g).length);
  return make(FIG, FIG, (x, y) => {
    const i = (x > C ? 1 : 0) + (y > C ? 2 : 0);
    const n = piles[i] ?? 0;
    const px = x > C ? x - 11 : x;
    const py = y > C ? y - 11 : y;
    let top = 0;
    // each card lies a little off the one under it
    for (let c = 0; c < n; c += 1) {
      const off = c % 2;
      if (px >= off && px < 9 + off && py >= 1 - off && py < 10 - off) top = c + 1;
    }
    return top * 1.6;
  });
};

const test = () => {
  const hand = [
    "....##.......",
    "...####......",
    "...####......",
    "...####......",
    "...####......",
    "...#######...",
    "...#########.",
    "...##########",
    "##.##########",
    "#############",
    "#############",
    ".############",
    "..###########",
    "..##########.",
    "...#########.",
    "...########..",
  ];
  const ox = 4;
  const oy = 2;
  return make(FIG, FIG, (x, y) => {
    const c = hand[y - oy]?.[x - ox];
    if (!c || c === ".") return 0;
    const col = x - ox;
    const row = y - oy;
    // the pointing finger stands highest; grooves part the other three
    if (col >= 3 && col <= 6 && row < 9) return 8;
    if ((col === 7 || col === 10) && row >= 5 && row < 10) return 3;
    return row >= 13 ? 4 : 6;
  });
};

export const FIGURES: Record<RecordId, () => Heights> = { why, about, empathy, journey, impact, sort, test };

/* ── the letters ── */

const GLYPHS: Record<string, string> = {
  A: ".##.|#..#|#..#|####|#..#|#..#|#..#",
  B: "###.|#..#|#..#|###.|#..#|#..#|###.",
  C: ".###|#...|#...|#...|#...|#...|.###",
  D: "###.|#..#|#..#|#..#|#..#|#..#|###.",
  E: "####|#...|#...|###.|#...|#...|####",
  F: "####|#...|#...|###.|#...|#...|#...",
  G: ".###|#...|#...|#.##|#..#|#..#|.###",
  H: "#..#|#..#|#..#|####|#..#|#..#|#..#",
  I: "###|.#.|.#.|.#.|.#.|.#.|###",
  J: "..##|...#|...#|...#|#..#|#..#|.##.",
  K: "#..#|#..#|#.#.|##..|#.#.|#..#|#..#",
  L: "#...|#...|#...|#...|#...|#...|####",
  M: "#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#",
  N: "#...#|##..#|##..#|#.#.#|#..##|#..##|#...#",
  O: ".##.|#..#|#..#|#..#|#..#|#..#|.##.",
  P: "###.|#..#|#..#|###.|#...|#...|#...",
  Q: ".##.|#..#|#..#|#..#|#..#|#.#.|.#.#",
  R: "###.|#..#|#..#|###.|#.#.|#..#|#..#",
  S: ".###|#...|#...|.##.|...#|...#|###.",
  T: "#####|..#..|..#..|..#..|..#..|..#..|..#..",
  U: "#..#|#..#|#..#|#..#|#..#|#..#|.##.",
  V: "#...#|#...#|#...#|#...#|.#.#.|.#.#.|..#..",
  W: "#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#",
  X: "#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#",
  Y: "#...#|#...#|.#.#.|..#..|..#..|..#..|..#..",
  Z: "#####|....#|...#.|..#..|.#...|#....|#####",
};

export interface Letter {
  /** Voxels from the left of its line. */
  x: number;
  line: number;
  shape: Heights;
}

/** Set lines of text in voxel letters. Returns the letters and the widest line. */
export function setLetters(lines: string[], rise: number): { letters: Letter[]; width: number; rows: number } {
  const letters: Letter[] = [];
  let width = 0;
  lines.forEach((text, line) => {
    let x = 0;
    for (const ch of text.toUpperCase()) {
      const rows = GLYPHS[ch]?.split("|");
      if (!rows) {
        x += 3;
        continue;
      }
      const w = rows[0].length;
      letters.push({ x, line, shape: make(w, 7, (i, j) => (rows[j][i] === "#" ? rise : 0)) });
      x += w + 1;
    }
    width = Math.max(width, x - 1);
  });
  return { letters, width, rows: 7 };
}
