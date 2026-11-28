/**
 * Throwaway (/proto/lineage-nerves): layout pieces two or more directions use.
 */

import type { ReactNode } from "react";
import type { Drawing, Lbl, Spot, Wire } from "./NerveMap";
import { bez, clamp, f, type Kind, type PNode, type Scope } from "./model";

/** Split a cubic at t; returns the first part's control points and the split point. */
export function splitCubic(p0: number[], p1: number[], p2: number[], p3: number[], t: number) {
  const L = (a: number[], b: number[]) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const a = L(p0, p1), b = L(p1, p2), c = L(p2, p3);
  const d = L(a, b), e = L(b, c);
  const m = L(d, e);
  return { first: [p0, a, d, m], rest: [m, e, c, p3], at: m };
}

export const cubic = (p: number[][]) =>
  `M${f(p[0][0])} ${f(p[0][1])} C${f(p[1][0])} ${f(p[1][1])} ${f(p[2][0])} ${f(p[2][1])} ${f(p[3][0])} ${f(p[3][1])}`;

/** A cubic wire that, when cut, stops at a lesion and leaves its remainder as a severed trace. */
export function cubicWire(
  key: string,
  pts: number[][],
  base: Omit<Wire, "key" | "d">,
  out: { wires: Wire[]; spots: Spot[]; leaders: NonNullable<Drawing["leaders"]> },
  cutAt = 0.42,
) {
  if (base.rel !== "cut") {
    out.wires.push({ key, d: cubic(pts), ...base });
    return;
  }
  const s = splitCubic(pts[0], pts[1], pts[2], pts[3], cutAt);
  out.wires.push({ key, d: cubic(s.first), ...base });
  out.leaders.push({ key: `rest-${key}`, d: cubic(s.rest), slug: base.a, cls: "nv-severed" });
  const tan = [s.rest[1][0] - s.at[0], s.rest[1][1] - s.at[1]];
  out.spots.push({ slug: `${key}~lesion`, x: s.at[0], y: s.at[1], shape: "bar", angle: (Math.atan2(tan[1], tan[0]) * 180) / Math.PI });
}

export interface Section {
  title: string;
  kinds: Kind[];
}

/**
 * The phone form of a hub: sections stacked down the page, each entry a row,
 * and every edge an arc in the left gutter (an arc diagram), so all of them
 * stay readable at 375 px.
 */
export function listHub(
  scope: Scope,
  W: number,
  sections: Section[],
  glyph?: (kind: Kind, x: number, y: number, slug: string) => ReactNode,
): Drawing {
  const wires: Wire[] = [];
  const spots: Spot[] = [];
  const leaders: NonNullable<Drawing["leaders"]> = [];
  const labels: Lbl[] = [];
  const heads: NonNullable<Drawing["heads"]> = [];
  const pos = new Map<string, number>();
  const gx = glyph ? 44 : 30;
  let y = 14;
  const glyphs: ReactNode[] = [];
  for (const s of sections) {
    heads.push({ x: gx + 10, y, text: s.title, align: "left" });
    y += 30;
    for (const kind of s.kinds) {
      for (const m of scope.groups.find((g) => g.kind === kind)?.members ?? []) {
        pos.set(m.slug, y);
        labels.push({ slug: m.slug, node: m, x: gx + 10, y, w: W - gx - 14, align: "left", sr: `${m.kindLabel}: ` });
        if (glyph) glyphs.push(glyph(kind, gx, y, m.slug));
        else spots.push({ slug: m.slug, x: gx, y, shape: kind === "dead-end" ? "hollow" : "dot" });
        y += 40;
      }
    }
    y += 10;
  }
  const ax = glyph ? gx - 10 : gx - 5;
  const sorted = [...scope.edges].sort((a, b) => Math.abs(pos.get(a.from)! - pos.get(a.to)!) - Math.abs(pos.get(b.from)! - pos.get(b.to)!));
  for (const e of sorted) {
    const ya = pos.get(e.to);
    const yb = pos.get(e.from);
    if (ya === undefined || yb === undefined) continue;
    const bow = clamp(Math.abs(yb - ya) * 0.22, 8, ax - 3);
    cubicWire(
      `e-${e.from}-${e.to}-${e.rel}`,
      [[ax, ya], [ax - bow * 1.33, ya], [ax - bow * 1.33, yb], [ax, yb]],
      { a: e.to, b: e.from, rel: e.rel, tier: "lateral" },
      { wires, spots, leaders },
      0.5,
    );
  }
  return { w: W, h: y + 6, wires, spots, labels, heads, leaders, under: <>{glyphs}</> };
}
