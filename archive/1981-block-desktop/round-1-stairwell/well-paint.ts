/**
 * What is printed on the stair: title bars, names, the ruler round the rim.
 *
 * It is drawn flat, once, as one sheet over the whole plan. The shader lays
 * the sheet over the solids from straight above, so the print goes wherever
 * its tread goes. Three inks share the sheet, one to a colour channel:
 *
 *   red    always there
 *   green  only on the landing being pointed at
 *   blue   only on the landings that are not
 *
 * The shader turns all three into the same blue ink.
 */

import { CARDS, RECORDS, SUBJECT } from "../../terminal/home/home-model";
import type { Landing, Plan } from "./well-layout";

export interface Fonts {
  /** The screen's own face, for names and title bars. */
  chrome: string;
  /** The printed face, for reading. */
  doc: string;
}

const ALWAYS = "#f00";
const POINTED = "#0f0";
const REST = "#00f";
const CLEAR = "#000";

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** The sheet's own size, in texture pixels to a cell. */
export const sheetScale = (plan: Plan, dpr: number) => Math.min(plan.ppc * dpr, 4096 / plan.cols, 4096 / plan.rows);

/** Record numbers, dot by dot: the pixel face's own 5 reads as an S. */
const DIGITS = [
  [14, 17, 19, 21, 25, 17, 14],
  [4, 12, 4, 4, 4, 4, 14],
  [14, 17, 1, 6, 8, 16, 31],
  [30, 1, 1, 14, 1, 1, 30],
  [2, 6, 10, 18, 31, 2, 2],
  [31, 16, 30, 1, 1, 17, 14],
  [6, 8, 16, 30, 17, 17, 14],
  [31, 1, 2, 4, 8, 8, 8],
];

export function paintSheet(canvas: HTMLCanvasElement, plan: Plan, dpr: number, fonts: Fonts): void {
  const k = sheetScale(plan, dpr);
  /** One CSS pixel, on the sheet; on a tablet held upright the print grows with the voxels. */
  const px = (k / plan.ppc) * (plan.portrait ? Math.max(1, plan.ppc / 15) : 1);
  canvas.width = Math.round(plan.cols * k);
  canvas.height = Math.round(plan.rows * k);
  const c = canvas.getContext("2d");
  if (!c) return;
  c.fillStyle = CLEAR;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.textBaseline = "alphabetic";

  const add = (style: string) => {
    c.globalCompositeOperation = "lighter";
    c.fillStyle = style;
    c.strokeStyle = style;
  };
  const wipe = () => {
    c.globalCompositeOperation = "source-over";
    c.fillStyle = CLEAR;
  };
  /** Type sizes are in screen pixels: a landing further down is printed larger to match. */
  const near = (land: Landing) => (plan.far + land.drop) / plan.far;
  const chrome = (size: number, weight = 500) => `${weight} ${size * px}px ${fonts.chrome}`;
  const doc = (size: number, style = "") => `${style} 400 ${size * px}px ${fonts.doc}`;

  const wrap = (text: string, width: number): string[] => {
    const lines: string[] = [];
    let line = "";
    for (const word of text.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && c.measureText(next).width > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  };

  /** A title bar: solid ink where the pointer is, a 1-bit gradient where it is not. */
  const bar = (r: { x: number; y: number; w: number }, h: number, text: string, size: number) => {
    c.font = chrome(size, 600);
    /** The gradient begins where the words end. */
    const dotted = /^[0-7]+$/.test(text) ? Math.max(1, Math.round((size * px * 0.78) / 7)) : 0;
    const solid = (dotted ? text.length * 6 * dotted : c.measureText(text).width) + 1.3 * k;
    const x = Math.round(r.x * k);
    const y = Math.round(r.y * k);
    const w = Math.round(r.w * k);
    const hh = Math.round(h * k);
    const dot = Math.max(1, Math.round(2 * px));
    add(POINTED);
    c.fillRect(x, y, w, hh);
    add(REST);
    for (let j = 0; j * dot < hh; j += 1)
      for (let i = 0; i * dot < w; i += 1) {
        const t = 1.04 - (i * dot - solid) / Math.max(1, w * 0.96 - solid);
        if (t > (BAYER[(j % 4) * 4 + (i % 4)] + 0.5) / 16) c.fillRect(x + i * dot, y + j * dot, dot, Math.min(dot, hh - j * dot));
      }
    add(ALWAYS);
    c.fillRect(x, y + hh, w, Math.max(1, Math.round(px)));
    wipe();
    const base = y + hh / 2 + size * px * 0.34;
    const pad = 0.62 * k;
    if (dotted) {
      const top = Math.round(y + (hh - 7 * dotted) / 2);
      [...text].forEach((d, n) =>
        DIGITS[Number(d)].forEach((bits, r) => {
          for (let b = 0; b < 5; b += 1)
            if (bits & (16 >> b)) c.fillRect(Math.round(x + pad) + (n * 6 + b) * dotted, top + r * dotted, dotted, dotted);
        }),
      );
    } else c.fillText(text, x + pad, base);
    return { x, y, w, h: hh };
  };

  /** The small square at the end of a title bar. */
  const box = (x: number, y: number, s: number, sign: "open" | "none") => {
    wipe();
    c.fillRect(x, y, s, s);
    add(ALWAYS);
    const t = Math.max(1, Math.round(1.2 * px));
    c.fillRect(x, y, s, t);
    c.fillRect(x, y + s - t, s, t);
    c.fillRect(x, y, t, s);
    c.fillRect(x + s - t, y, t, s);
    if (sign === "open") {
      const q = Math.round(s * 0.34);
      c.fillRect(x + q, y + q, s - 2 * q, s - 2 * q);
    }
  };

  /* ── the name ── */
  const name = plan.landings[0];
  const small = plan.portrait;
  const barH = small ? 1.35 : 1.55;
  bar(name, barH, SUBJECT.preTitle, small ? 10.5 : 12.5);
  {
    add(ALWAYS);
    const keysTop = plan.keys[0].y;
    const size = small ? 12.5 : 15.5;
    c.font = doc(size);
    const lines = wrap(SUBJECT.role, (name.w - 2.4) * k);
    if (!small) lines.push(SUBJECT.place);
    const lh = size * 1.32 * px;
    const y = keysTop * k - 0.75 * k - (lines.length - 1) * lh;
    lines.forEach((l, i) => c.fillText(l, (name.x + 1.2) * k, y + i * lh));
  }
  for (const key of plan.keys) {
    add(ALWAYS);
    let size = small ? 11.5 : 14;
    c.font = chrome(size);
    const room = (key.w - 0.5) * k;
    const wide = c.measureText(key.label).width;
    if (wide > room) {
      size *= room / wide;
      c.font = chrome(size);
    }
    const w = c.measureText(key.label).width;
    c.fillText(key.label, (key.x + key.w / 2) * k - w / 2, (key.y + key.h / 2) * k + size * px * 0.34);
  }

  /* ── the records ── */
  for (const land of plan.landings) {
    const rec = RECORDS.find((r) => r.id === land.id);
    if (!rec) continue;
    const z = near(land);
    const h = (small ? 1.3 : 1.5) * z;
    const b = bar(land, h, rec.no, (small ? 11 : 13) * z);
    if (!small) {
      const s = Math.round(b.h * 0.56);
      box(b.x + b.w - s - Math.round((b.h - s) / 2), b.y + Math.round((b.h - s) / 2), s, "open");
    }

    // clear of the shadow the left wall throws
    const inset = land.x < 2 ? (small ? 1.35 : 2.4) : small ? 0.55 : 1.5;
    const left = (land.x + inset) * k;
    add(ALWAYS);
    const size = (small ? 13.5 : 32) * z;
    c.font = chrome(size, 600);
    const room = small ? (land.w - 0.9) * k : (land.fig.x - land.fig.size / 2 - land.x - inset - 1.4) * k;
    const label = wrap(rec.label, room);
    let y = (land.y + h) * k + size * px * (small ? 1.05 : 1.12);
    for (const l of label) {
      c.fillText(l, left, y);
      y += size * px * 1.02;
    }
    if (small) continue;

    // what it holds, at rest; a few lines of it, under the pointer
    const body = 15.5 * z;
    const lh = body * 1.34 * px;
    y += body * 0.36 * px;
    const foot = (land.y + land.h - 0.8) * k;
    const lay = (lines: string[]) =>
      lines.forEach((l, i) => {
        if (y + i * lh < foot) c.fillText(l, left, y + i * lh);
      });
    add(REST);
    c.font = doc(body);
    lay(wrap(rec.sub, room));
    add(POINTED);
    const most = Math.max(1, Math.floor((foot - y) / lh) + 1);
    const lines = rec.preview.flatMap((p) => wrap(p, room));
    if (lines.length > most) {
      lines.length = most;
      lines[most - 1] = `${lines[most - 1].replace(/[\s.,·]+$/, "")} …`;
    }
    lay(lines);
  }

  /* ── the floor ── */
  {
    const door = plan.landings[plan.landings.length - 1];
    const z = near(door);
    add(ALWAYS);
    const size = Math.min((small ? 17 : 40) * z, (door.h * plan.ppc * 0.62));
    c.font = chrome(size, 600);
    const w = c.measureText("Work").width;
    const note = `${CARDS.length} projects`;
    const cx = (door.x + door.w / 2) * k;
    const cy = (door.y + door.h / 2) * k;
    c.fillText("Work", cx - w / 2, cy + size * px * (small ? 0.16 : 0.12));
    const n = Math.min((small ? 9.5 : 14) * z, door.h * plan.ppc * 0.24);
    c.font = doc(n);
    c.fillText(note, cx - c.measureText(note).width / 2, cy + size * px * 0.12 + n * px * 1.35);
  }

  /* ── the ruler: a tick for every voxel, a longer one for every fifth ── */
  add(ALWAYS);
  const hair = Math.max(1, Math.round(px));
  const last = plan.rows - plan.rim.bottom;
  for (let i = 1; i < plan.cols; i += 1) {
    const len = (i % 10 === 0 ? 0.9 : i % 5 === 0 ? 0.6 : 0.28) * k;
    const x = Math.round(i * k);
    c.fillRect(x, Math.round(plan.rim.top * k - len), hair, Math.round(len));
    c.fillRect(x, Math.round(last * k), hair, Math.round(len));
  }
}
