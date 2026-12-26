"use client";

/**
 * One scribble for the whole page. The reader makes it on the page of June 2025
 * (Board); the torn page and the ten eras below draw that same scribble. It is
 * kept in memory only and leaves with the page. Until the reader has drawn, a
 * plain loop stands in.
 */

import { useSyncExternalStore } from "react";

export type Point = [x: number, y: number];
export type Line = Point[];

const LOOP: Line[] = [
  Array.from({ length: 150 }, (_, i) => {
    const t = i / 149;
    const turn = t * Math.PI * 12 + 0.6;
    const swell = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 2;
    return [0.08 + 0.84 * t - 0.062 * swell * Math.sin(turn), 0.2 + 0.105 * swell * Math.cos(turn) + 0.025 * Math.sin(t * 7)] as Point;
  }),
];

let kept = LOOP;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

const box = (lines: Line[]) => {
  const xs = lines.flatMap((l) => l.map((p) => p[0]));
  const ys = lines.flatMap((l) => l.map((p) => p[1]));
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};

/** Keeps what was drawn, if it is a scribble and not just the pointer passing over on its way down the page. */
export function keep(lines: Line[]) {
  const drawn = lines.filter((l) => l.length > 5);
  if (drawn.reduce((n, l) => n + l.length, 0) < 40) return;
  const b = box(drawn);
  if (b.w < 0.12 || b.h < 0.04) return;
  kept = drawn;
  for (const fn of listeners) fn();
}

export function useScribble() {
  const lines = useSyncExternalStore(subscribe, () => kept, () => LOOP);
  return { lines, yours: lines !== LOOP };
}

/** The scribble moved and scaled to fill a box, in its own proportions. */
export function fit(lines: Line[], w: number, h: number, pad = 0): Line[] {
  const b = box(lines);
  const k = Math.min((w - pad * 2) / (b.w || 1), (h - pad * 2) / (b.h || 1));
  const ox = (w - b.w * k) / 2;
  const oy = (h - b.h * k) / 2;
  return lines.map((l) => l.map(([x, y]) => [ox + (x - b.x) * k, oy + (y - b.y) * k] as Point));
}

/** One SVG path through every line, rounded at each point the way a pen would. Two decimals, so server and browser agree. */
export function path(lines: Line[]) {
  const n = (v: number) => v.toFixed(2);
  return lines
    .map((l) => {
      const mid = l.slice(1).map((p, i) => `Q${n(l[i][0])} ${n(l[i][1])} ${n((l[i][0] + p[0]) / 2)} ${n((l[i][1] + p[1]) / 2)}`);
      return `M${n(l[0][0])} ${n(l[0][1])}${mid.join("")}`;
    })
    .join("");
}

/** The same scribble as squares on a grid: which cells the line passes through. */
export function cells(lines: Line[], cols: number, rows: number): Point[] {
  const on = new Set<number>();
  for (const l of fit(lines, cols - 1, rows - 1)) {
    for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]];
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) * 1.5));
      for (let s = 0; s <= steps; s++) on.add(Math.round(a[1] + ((b[1] - a[1]) * s) / steps) * cols + Math.round(a[0] + ((b[0] - a[0]) * s) / steps));
    }
  }
  return [...on].sort((a, b) => a - b).map((k) => [k % cols, Math.floor(k / cols)]);
}
