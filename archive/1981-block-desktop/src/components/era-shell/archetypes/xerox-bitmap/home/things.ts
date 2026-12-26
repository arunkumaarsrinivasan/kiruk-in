/**
 * The things on the desk: the icons of the Star's own screen, built as solids.
 * Star had documents, folders, record files, baskets, printers, a calculator, a
 * directory and a file drawer; each of the site's places is the one that does
 * its job. Where a thing has parts that can be counted (drawers, tabs, piles),
 * the count is the real one.
 */

import { CARDS, SORTS, TIMELINE } from "../../terminal/home/home-model";
import { type Build, MAT } from "./blocks";

/** Print on the front of a thing, in blocks from its lower left. */
export interface Print {
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The face it lies on, in blocks from the back. */
  z: number;
  size: number;
  /** Light letters, for dark ground. */
  light?: boolean;
  draw?: "envelope" | "in" | "out";
}

export interface Thing {
  w: number;
  h: number;
  d: number;
  make: (b: Build) => void;
  print: Print[];
}

const { paper, light, gray, dark, ink, lines, screen, keys, drawer } = MAT;

/** A sheet with its corner turned down, as every Star document has. */
function sheet(b: Build, x: number, y: number, z: number, w: number, h: number, d: number) {
  b.box(x, y, z, w, h, d, paper);
  b.cut(x + w - 2, y + h - 2, z, 2, 2, d);
  b.box(x + w - 2, y + h - 2, z, 1, 1, d, gray);
  b.box(x + w - 2, y + h - 1, z, 1, 1, d, paper, { slope: "-x" });
  b.box(x + w - 1, y + h - 2, z, 1, 1, d, paper, { slope: "-x" });
}

/** A tray on a box, open at the top, its front lip let down in the middle. */
function basket(b: Build, w: number, d: number) {
  b.box(0, 0, 0, w, 3, d, paper);
  b.box(0, 3, 0, w, 3, d, light);
  b.cut(1, 4, 1, w - 2, 2, d - 2);
  b.cut(2, 4, d - 1, w - 4, 2, 1);
  b.box(2, 4, d - 1, 1, 1, 1, light, { slope: "-x" });
  b.box(w - 3, 4, d - 1, 1, 1, 1, light, { slope: "+x" });
}

const kinds = SORTS[0].groups.map((g) => CARDS.filter((c) => c.kind === g).length).filter(Boolean);
const years = Math.min(8, TIMELINE.length);
const drawersAcross = Math.ceil(CARDS.length / 2);
const cabinet = drawersAcross * 3 + 1;

export const THINGS: Record<string, Thing> = {
  /* a document */
  why: {
    w: 8,
    h: 9,
    d: 2,
    make: (b) => {
      sheet(b, 0, 0, 0, 8, 9, 2);
      b.box(1, 1, 1, 6, 2, 1, lines);
    },
    print: [{ text: "Why Kiruk", x: 0.7, y: 3.4, w: 6.6, h: 3.9, z: 2, size: 1.75 }],
  },
  /* the in-basket, which on a Star carries its owner's name */
  about: {
    w: 10,
    h: 8,
    d: 7,
    make: (b) => {
      basket(b, 10, 7);
      b.box(2, 4, 2, 6, 4, 1, paper);
      b.box(1, 4, 4, 6, 3, 1, lines);
    },
    print: [
      { text: "About", x: 0.6, y: 0.4, w: 6.6, h: 2.3, z: 7, size: 1.9 },
      { text: "", x: 7.4, y: 0.6, w: 1.9, h: 1.9, z: 7, size: 1, draw: "in" },
    ],
  },
  /* a folder, four quarters marked on its front */
  empathy: {
    w: 9,
    h: 8,
    d: 3,
    make: (b) => {
      b.box(0, 0, 0, 9, 7, 1, light);
      b.box(1, 7, 0, 3, 1, 1, light);
      b.box(0, 7, 0, 1, 1, 1, light, { slope: "+x" });
      b.box(4, 7, 0, 1, 1, 1, light, { slope: "-x" });
      b.box(1, 0, 1, 7, 7, 1, paper);
      b.box(0, 0, 2, 9, 6, 1, paper);
      b.box(6, 1, 2, 1, 1, 1, dark);
      b.box(7, 1, 2, 1, 1, 1, light);
      b.box(6, 2, 2, 1, 1, 1, gray);
      b.box(7, 2, 2, 1, 1, 1, ink);
    },
    print: [{ text: "Empathy map", x: 0.6, y: 2, w: 7.9, h: 3.7, z: 3, size: 1.6 }],
  },
  /* a record file: one card, and one tab, for each year of the journey */
  journey: {
    w: 9,
    h: 8,
    d: years,
    make: (b) => {
      for (let i = 0; i < years; i++) {
        const z = years - 1 - i;
        b.box(0, 0, z, 9, 6, 1, i % 2 ? light : paper);
        b.box(Math.round((i * 8) / Math.max(1, years - 1)), 6, z, 1, 2, 1, i === years - 1 ? ink : i % 2 ? gray : paper);
      }
    },
    print: [{ text: "Journey map", x: 0.6, y: 1.7, w: 7.9, h: 3.9, z: years, size: 1.7 }],
  },
  /* a calculator */
  impact: {
    w: 9,
    h: 10,
    d: 3,
    make: (b) => {
      b.box(0, 0, 0, 9, 10, 2, light);
      b.box(1, 7, 1, 7, 2, 1, ink);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) b.box(1 + c * 2, 1 + r * 2, 2, 1, 1, 1, c === 3 ? dark : paper);
    },
    print: [{ text: "Impact", x: 1.4, y: 7.05, w: 6.4, h: 1.9, z: 2, size: 1.8, light: true }],
  },
  /* cards in piles: a pile to a kind, a card to a project */
  sort: {
    w: 10,
    h: 3 + Math.ceil(Math.max(...kinds)),
    d: 6,
    make: (b) => {
      b.box(0, 0, 0, 10, 3, 6, paper);
      const step = 10 / kinds.length;
      kinds.forEach((n, i) => {
        const wide = Math.max(1, Math.floor(step) - (step >= 3 ? 1 : 0));
        for (let k = 0; k < n; k++) b.box(Math.round(i * step), 3 + k, 1 + (k % 2), wide, 1, 3, k % 2 ? gray : paper);
      });
    },
    print: [{ text: "Card sort", x: 0.6, y: 0.4, w: 8.9, h: 2.3, z: 6, size: 1.9 }],
  },
  /* the mouse: two buttons, and its cord */
  test: {
    w: 8,
    h: 4,
    d: 7,
    make: (b) => {
      b.box(0, 0, 0, 8, 3, 7, paper);
      b.box(0, 3, 0, 1, 1, 6, light, { slope: "+x" });
      b.box(7, 3, 0, 1, 1, 6, light, { slope: "-x" });
      b.box(1, 3, 0, 6, 1, 3, light);
      b.box(1, 3, 3, 3, 1, 3, dark);
      b.box(4, 3, 3, 3, 1, 3, paper);
      b.box(4, 0, -1, 1, 1, 1, ink, { tall: 0.5 });
      b.box(-2, 0, -2, 7, 1, 1, ink, { tall: 0.5 });
    },
    print: [{ text: "Usability test", x: 0.4, y: 0.12, w: 7.4, h: 2.8, z: 7, size: 1.4 }],
  },
  /* the file drawers: one to a project, the newest standing open */
  work: {
    w: cabinet,
    h: 10,
    d: 9,
    make: (b) => {
      b.box(0, 0, 0, cabinet, 10, 6, light);
      b.box(0, 7, 6, cabinet, 3, 1, paper);
      b.box(0, 0, 6, cabinet, 1, 1, light);
      for (let i = 0; i < CARDS.length; i++) {
        const c = i % drawersAcross;
        const r = 1 - Math.floor(i / drawersAcross);
        const x = 1 + c * 3;
        const y = 1 + r * 3;
        if (i === 0) {
          // pulled out, its papers showing
          b.box(x, y, 6, 2, 2, 3, drawer);
          b.cut(x, y + 1, 6, 2, 1, 2);
          b.box(x, y + 1, 6, 1, 1, 1, paper);
          b.box(x + 1, y + 1, 7, 1, 1, 1, lines);
        } else b.box(x, y, 6, 2, 2, 1, drawer);
      }
    },
    print: [
      { text: "Work", x: 0.8, y: 7.1, w: 9, h: 2.8, z: 7, size: 3 },
      { text: `${CARDS.length} projects`, x: cabinet - 9, y: 7.3, w: 8.6, h: 2.2, z: 7, size: 1.6 },
    ],
  },
  /* a ruled book on rings */
  notebook: {
    w: 8,
    h: 9,
    d: 3,
    make: (b) => {
      b.box(0, 0, 0, 8, 9, 2, paper);
      b.box(1, 1, 1, 7, 3, 1, lines);
      b.box(0, 0, 0, 1, 9, 2, dark);
      for (const y of [1, 3, 5, 7]) b.box(0, y, 2, 1, 1, 1, paper);
    },
    print: [{ text: "Notebook", x: 1.3, y: 5, w: 6.5, h: 3.2, z: 2, size: 1.6 }],
  },
  /* the out-basket, a letter in it */
  contact: {
    w: 10,
    h: 9,
    d: 7,
    make: (b) => {
      basket(b, 10, 7);
      b.box(1, 4, 3, 8, 5, 1, paper);
    },
    print: [
      { text: "Contact", x: 0.6, y: 0.4, w: 6.8, h: 2.3, z: 7, size: 1.9 },
      { text: "", x: 7.6, y: 0.6, w: 1.9, h: 1.9, z: 7, size: 1, draw: "out" },
      { text: "", x: 1, y: 4, w: 8, h: 5, z: 4, size: 1, draw: "envelope" },
    ],
  },
  /* a printer, its sheet half out */
  progress: {
    w: 10,
    h: 10,
    d: 7,
    make: (b) => {
      b.box(0, 0, 0, 10, 4, 7, paper);
      b.box(1, 3, 2, 8, 1, 3, dark);
      sheet(b, 2, 4, 3, 6, 6, 1);
      b.box(3, 5, 3, 4, 3, 1, lines);
      b.box(8, 4, 5, 1, 1, 1, dark, { tall: 0.5 });
    },
    print: [{ text: "Progress", x: 0.6, y: 0.8, w: 8.9, h: 2.4, z: 7, size: 1.9 }],
  },
  /* the 8010 itself */
  era: {
    w: 11,
    h: 10,
    d: 9,
    make: (b) => {
      b.box(1, 0, 0, 9, 2, 5, gray);
      b.box(4, 2, 1, 3, 1, 3, dark);
      b.box(0, 3, 0, 11, 7, 5, light);
      b.cut(1, 4, 4, 9, 5, 1);
      b.box(1, 4, 3, 9, 5, 1, screen);
      b.box(0, 0, 6, 9, 1, 3, keys);
      b.box(10, 0, 7, 1, 1, 2, paper, { tall: 0.6 });
    },
    print: [{ text: "This era", x: 1.7, y: 4.8, w: 7.6, h: 3.2, z: 4, size: 1.6, light: true }],
  },
  /* the directory: everything else on the network */
  eras: {
    w: 10,
    h: 10,
    d: 3,
    make: (b) => {
      b.box(0, 0, 0, 10, 10, 2, paper);
      const small = [dark, gray, ink, gray, dark, light] as const;
      for (let i = 0; i < 6; i++) {
        const x = 1 + (i % 3) * 3;
        const y = i < 3 ? 7 : 4;
        b.box(x, y, 2, 2, 1, 1, small[i]);
        b.box(x + (i % 2), y + 1, 2, 1, 1, 1, small[i]);
      }
    },
    print: [{ text: "Travel eras", x: 0.6, y: 0.5, w: 9, h: 2.8, z: 2, size: 1.7 }],
  },
};

/* ── the name, a letter to a stand ── */

const WIDE: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  E: [31, 16, 16, 30, 16, 16, 31],
  I: [31, 4, 4, 4, 4, 4, 31],
  K: [17, 17, 18, 28, 18, 17, 17],
  M: [17, 27, 31, 21, 17, 17, 17],
  N: [17, 25, 29, 23, 19, 17, 17],
  R: [30, 17, 17, 30, 18, 17, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 27, 10, 4],
};
const NARROW: Record<string, number[]> = {
  A: [2, 5, 7, 5, 5],
  E: [7, 4, 6, 4, 7],
  I: [7, 2, 2, 2, 7],
  K: [5, 5, 6, 5, 5],
  M: [5, 7, 7, 5, 5],
  N: [6, 5, 5, 5, 5],
  R: [6, 5, 6, 5, 5],
  S: [3, 4, 2, 1, 6],
  U: [5, 5, 5, 5, 7],
  V: [5, 5, 5, 5, 2],
};

/** How tall the letters stand. */
export const nameHeight = (narrow: boolean) => (narrow ? 5 : 7);
export const nameWidth = (text: string, narrow: boolean) => text.length * (narrow ? 4 : 6) - 1;

export function setName(b: Build, text: string, narrow: boolean, m: (typeof MAT)[keyof typeof MAT]) {
  const face = narrow ? NARROW : WIDE;
  const wide = narrow ? 3 : 5;
  [...text.toUpperCase()].forEach((ch, i) => {
    face[ch]?.forEach((row, r) => {
      for (let c = 0; c < wide; c++) if (row & (1 << (wide - 1 - c))) b.box(i * (wide + 1) + c, nameHeight(narrow) - 1 - r, 0, 1, 1, narrow ? 1 : 2, m);
    });
  });
}
