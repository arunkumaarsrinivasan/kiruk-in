/**
 * Direction 1, Fundus: the retina seen face-on through the pupil, the way an
 * ophthalmoscope sees it. The entry is the optic disc. Everything it was made
 * from is a point on the retina whose nerve fibre runs into the disc along the
 * real paths fibres take (Jansonius et al. 2009): "came from" in the
 * papillomacular bundle straight from central vision, "built with" in the
 * superior arcuate bundle, "obeys" in the inferior one, "seen through" in the
 * nasal fibres, dead ends as fibres cut by a lesion. What the entry fed leaves
 * the disc as vessels. Older entries sit further out. Lit light makes the
 * pupil close a little.
 */

import type { ReactNode } from "react";
import { Anat, type Drawing, type Lbl, type Spot, type Wire } from "./NerveMap";
import { ageOf, clamp, f, labelH, lerp, relax, smooth, type Group, type PNode, type Rel, type Scope } from "./model";

const DEG = Math.PI / 180;
const RDEG = 40; // field of view radius, degrees of visual angle
const VC: [number, number] = [7.5, 1]; // view centre between fovea and disc

/** A fibre from the disc outwards, in degrees with the fovea at 0,0 and up positive. */
function fibre(phi0: number, rMax: number): [number, number][] {
  const a = Math.abs(phi0);
  let b: number;
  let c: number;
  if (a >= 60) {
    if (phi0 >= 0) {
      b = Math.exp(-1.9 + 3.9 * Math.tanh(-(phi0 - 121) / 14));
      c = 1.9 + 1.4 * Math.tanh((phi0 - 121) / 14);
    } else {
      b = -Math.exp(0.7 + 1.5 * Math.tanh(-(-phi0 - 90) / 25));
      c = 1.0 + 0.5 * Math.tanh((-phi0 - 90) / 25);
    }
  } else {
    // nasal fibres run nearly straight, bowing slowly away from the horizontal
    b = 0.012 * phi0;
    c = 1;
  }
  const pts: [number, number][] = [];
  for (let r = 2.4; r <= rMax; r += 0.35) {
    const phi = phi0 + (r > 4 ? b * Math.pow(r - 4, c) : 0);
    const x = 15 + r * Math.cos(phi * DEG);
    const y = 2 + r * Math.sin(phi * DEG);
    if (a >= 60 && x < 0 && (phi0 >= 0 ? y < 0 : y > 0)) break; // the raphe
    if (Math.hypot(x, y) < 1.4) break; // the fovea
    if (Math.hypot(x - VC[0], y - VC[1]) > RDEG - 0.8) break;
    pts.push([x, y]);
  }
  return pts;
}

interface Slot {
  phi0: number;
  r: number;
}

function slots(rel: Rel | "nasal", list: PNode[], extraR = 0): Slot[] {
  const age = ageOf(list);
  const n = list.length;
  return list.map((m, i) => {
    const g = age.get(m.slug) ?? 0.5;
    const t = n === 1 ? 0.5 : i / (n - 1);
    switch (rel) {
      case "from":
        return { phi0: [172, -172, 164, -164, 156, -156, 148, -148][i % 8], r: 7.5 + g * 5 };
      case "uses":
        return { phi0: lerp(108, 146, t), r: 15 + g * 17 };
      case "obeys":
        return { phi0: lerp(-108, -146, t), r: 15 + g * 17 };
      case "cut":
        return { phi0: [80, -80, 70, -70, 88, -88][i % 6], r: 20 + g * 8 };
      default:
        return { phi0: 0, r: 14 + g * 12 + extraR };
    }
  });
}

export function layoutFundus(scope: Scope, W: number): Drawing {
  const first = fundusAt(scope, W, 20);
  if (W < 760 || first.need <= first.d.h) return first.d;
  return fundusAt(scope, W, 20 + (first.need - first.d.h) / 2).d;
}

function fundusAt(scope: Scope, W: number, topWide: number): { d: Drawing; need: number } {
  const narrow = W < 760;
  const colW = narrow ? 0 : clamp((W - 500) / 2, 200, 250);
  const D = narrow ? W - 8 : Math.min(W - 2 * colW, 620);
  const top = narrow ? 84 : topWide;
  let need = 0;
  const cx = W / 2;
  const cy = top + D / 2;
  const s = D / 2 / RDEG;
  const P = ([x, y]: [number, number]): [number, number] => [cx + (x - VC[0]) * s, cy - (y - VC[1]) * s];
  const disc = P([15, 2]);
  const fovea = P([0, 0]);

  const wires: Wire[] = [];
  const spots: Spot[] = [];
  const leaders: NonNullable<Drawing["leaders"]> = [];
  const loci = new Map<string, [number, number]>();
  const relOf = new Map<string, Rel>();
  const kickerOf = new Map<string, string>();

  // Which slots each group takes. The nasal sector is shared, in order.
  const nasal: { g: Group; m: PNode }[] = [];
  const placed: { g: Group; m: PNode; slot: Slot }[] = [];
  for (const g of scope.groups) {
    const key: Rel | "nasal" =
      g.dir === "down" ? "nasal" : g.dir === "hub" ? (g.rel === "through" ? "nasal" : g.rel) : g.rel === "through" ? "nasal" : g.rel;
    if (key === "nasal") {
      for (const m of g.members) nasal.push({ g, m });
      continue;
    }
    slots(key, g.members).forEach((slot, i) => placed.push({ g, m: g.members[i], slot }));
  }
  const nasalAge = ageOf(nasal.map((x) => x.m));
  nasal.forEach((x, j) => {
    const t = nasal.length === 1 ? 0.5 : j / (nasal.length - 1);
    const g = nasalAge.get(x.m.slug) ?? 0.5;
    placed.push({ g: x.g, m: x.m, slot: { phi0: lerp(42, -42, t), r: (x.g.dir === "down" ? 18 : 13) + g * 12 } });
  });

  let num = 0;
  for (const { g, m, slot } of placed) {
    const pts = fibre(slot.phi0, slot.r).map(P);
    const locus = pts[pts.length - 1];
    loci.set(m.slug, locus);
    relOf.set(m.slug, g.rel);
    kickerOf.set(m.slug, g.dir === "hub" ? m.kindLabel : g.label);
    num++;
    const n = narrow ? num : undefined;
    const vessel = g.dir === "down";
    const cut = g.rel === "cut";
    if (vessel) {
      // supply leaves the disc
      wires.push({ key: `m-${m.slug}`, d: smooth(thin(pts)), a: scope.here?.slug ?? "disc", b: m.slug, rel: g.rel, tier: "main", vessel: true });
      spots.push({ slug: m.slug, x: locus[0], y: locus[1], num: n });
      continue;
    }
    const inward = thin([...pts].reverse());
    if (cut) {
      const k = Math.max(2, Math.round(inward.length * 0.45));
      const lesion = inward[k];
      wires.push({ key: `m-${m.slug}`, d: smooth(inward.slice(0, k + 1)), a: m.slug, b: scope.here?.slug ?? "disc", rel: "cut", tier: scope.mode === "hub" ? "own" : "main" });
      leaders.push({ key: `rest-${m.slug}`, d: smooth(inward.slice(k + 1)), slug: m.slug, cls: "nv-severed" });
      const prev = inward[k - 1];
      spots.push({ slug: `${m.slug}~lesion`, x: lesion[0], y: lesion[1], shape: "bar", angle: (Math.atan2(lesion[1] - prev[1], lesion[0] - prev[0]) * 180) / Math.PI });
      spots.push({ slug: m.slug, x: locus[0], y: locus[1], shape: "hollow", num: n });
    } else {
      wires.push({ key: `m-${m.slug}`, d: smooth(inward), a: m.slug, b: scope.here?.slug ?? "disc", rel: g.rel, tier: scope.mode === "hub" ? "own" : "main" });
      spots.push({ slug: m.slug, x: locus[0], y: locus[1], num: n });
    }
  }

  // Edges between neighbours: lateral connections across the retina.
  for (const e of scope.edges) {
    if (scope.here && (e.from === scope.here.slug || e.to === scope.here.slug)) continue;
    const a = loci.get(e.to);
    const b = loci.get(e.from);
    if (!a || !b) continue;
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    const dx = mx - cx;
    const dy = my - cy;
    const dl = Math.hypot(dx, dy) || 1;
    const bow = clamp(Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.28, 14, 60);
    const c: [number, number] = [mx + (dx / dl) * bow, my + (dy / dl) * bow];
    wires.push({
      key: `l-${e.from}-${e.to}-${e.rel}`,
      d: `M${f(a[0])} ${f(a[1])} Q${f(c[0])} ${f(c[1])} ${f(b[0])} ${f(b[1])}`,
      a: e.to,
      b: e.from,
      rel: e.rel,
      tier: "lateral",
    });
  }

  // Labels.
  const labels: Lbl[] = [];
  const heads: Drawing["heads"] = [];
  let H: number;
  const srOf = (m: PNode) => `${kickerOf.get(m.slug)}: `;
  if (!narrow) {
    const lw = colW - 18;
    // Split the labels evenly between the two margins, by how far left each point lies.
    const byX = [...placed].sort((a, b) => loci.get(a.m.slug)![0] - loci.get(b.m.slug)![0]);
    const nLeft = Math.ceil((placed.length + (scope.here ? 1 : 0)) / 2);
    const leftSet = new Set(byX.slice(0, nLeft).map((p) => p.m.slug));
    const left = placed.filter(({ m }) => leftSet.has(m.slug));
    const right = placed.filter(({ m }) => !leftSet.has(m.slug));
    const Htot = 2 * top + D;
    const sz = (m: PNode) => labelH(m.title, lw, true) + 4;
    need = Math.max(left.reduce((n, p) => n + sz(p.m), 0), right.reduce((n, p) => n + sz(p.m), 0) + (scope.here ? 90 : 0)) + 24;
    const ly = relax(left.map(({ m }) => loci.get(m.slug)![1]), left.map(({ m }) => sz(m)), 8, Htot - 8);
    const hereWant = scope.here ? [top + 34] : [];
    const hereSize = scope.here ? [labelH(scope.here.title, lw - 80, true) + 16] : [];
    const ry = relax(
      [...hereWant, ...right.map(({ m }) => loci.get(m.slug)![1])],
      [...hereSize, ...right.map(({ m }) => sz(m))],
      8,
      Htot - 8,
    );
    left.forEach(({ m }, i) => {
      labels.push({ slug: m.slug, node: m, x: colW - 10, y: ly[i], w: colW - 18, align: "right", kicker: kickerOf.get(m.slug), sr: srOf(m), wrap: true });
      const p = loci.get(m.slug)!;
      leaders.push({ key: `ld-${m.slug}`, d: `M${f(p[0] - 5)} ${f(p[1])} L${f(colW - 4)} ${f(ly[i])}`, slug: m.slug });
    });
    if (scope.here) {
      labels.push({ slug: scope.here.slug, node: scope.here, x: W - colW + 10, y: ry[0], w: colW - 18, align: "left", here: true, sr: "" });
      leaders.push({ key: "ld-here", d: `M${f(disc[0] + 10)} ${f(disc[1] - 6)} L${f(W - colW + 4)} ${f(ry[0])}`, cls: "nv-leader--here" });
    }
    const off = scope.here ? 1 : 0;
    right.forEach(({ m }, i) => {
      labels.push({ slug: m.slug, node: m, x: W - colW + 10, y: ry[i + off], w: colW - 18, align: "left", kicker: kickerOf.get(m.slug), sr: srOf(m), wrap: true });
      const p = loci.get(m.slug)!;
      leaders.push({ key: `ld-${m.slug}`, d: `M${f(p[0] + 5)} ${f(p[1])} L${f(W - colW + 4)} ${f(ry[i + off])}`, slug: m.slug });
    });
    H = Htot;
  } else {
    if (scope.here) labels.push({ slug: scope.here.slug, node: scope.here, x: 8, y: 38, w: W - 16, align: "left", here: true, sr: "" });
    let y = top + D + 24;
    let k = 0;
    for (const g of scope.groups) {
      heads.push({ x: 8, y, text: g.label, align: "left", rel: g.rel });
      y += 30;
      for (const m of g.members) {
        k = placed.findIndex((p) => p.m.slug === m.slug) + 1;
        labels.push({ slug: m.slug, node: m, x: 8, y, w: W - 16, align: "left", num: k, sr: srOf(m) });
        y += 42;
      }
      y += 6;
    }
    H = y + 4;
  }

  const under = fundusUnder({ cx, cy, D, s, P, disc, fovea, narrow, hub: scope.mode === "hub" });
  const over = (sig: { active: string | null; dir: string | null }) => {
    const shut = sig.active && sig.dir !== "down";
    return (
      <g className={`nv-aperture${shut ? " is-shut" : ""}`} style={{ transformOrigin: `${cx}px ${cy}px` }}>
        <circle cx={cx} cy={cy} r={D / 2 + 2} className="nv-aperture__edge" />
      </g>
    );
  };

  return { d: { w: W, h: H, wires, spots, labels, heads, leaders, under, over }, need };
}

function thin(pts: [number, number][]): [number, number][] {
  return pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1);
}

function fundusUnder({ cx, cy, D, s, P, disc, fovea, narrow, hub }: {
  cx: number;
  cy: number;
  D: number;
  s: number;
  P: (p: [number, number]) => [number, number];
  disc: [number, number];
  fovea: [number, number];
  narrow: boolean;
  hub: boolean;
}): ReactNode {
  // The nerve fibre layer: the flow field every fibre follows, at the quietest weight.
  const field: string[] = [];
  for (let phi0 = -176; phi0 <= 176; phi0 += narrow ? 9 : 6) {
    if (Math.abs(phi0) < 4) continue;
    const pts = fibre(phi0, RDEG * 2).map(P);
    if (pts.length > 3) field.push(smooth(thin(pts)));
  }
  const fs = narrow ? 8 : 9;
  return (
    <>
      <circle cx={cx} cy={cy} r={D / 2} className="nv-fundus" />
      {field.map((d, i) => (
        <path key={i} d={d} className="nv-rnfl" />
      ))}
      <circle cx={fovea[0]} cy={fovea[1]} r={5 * s} className="nv-macula" />
      <circle cx={fovea[0]} cy={fovea[1]} r={1.2 * s} className="nv-fovea" />
      <path d={`M${fovea[0] - 6 * s} ${fovea[1]} L${cx - D / 2 + 10} ${fovea[1]}`} className="nv-raphe" />
      <circle cx={disc[0]} cy={disc[1]} r={2.6 * s} className="nv-disc" />
      <circle cx={disc[0]} cy={disc[1]} r={1.1 * s} className="nv-cup" />
      <g style={{ fontSize: fs }}>
        <Anat x={fovea[0]} y={fovea[1] + 1.2 * s + 12} anchor="middle">fovea</Anat>
        <Anat x={disc[0]} y={disc[1] + 2.6 * s + 12} anchor="middle">{hub ? "optic disc · the site" : "optic disc"}</Anat>
        <Anat x={cx - D / 2 + 14} y={fovea[1] - 5} anchor="start">raphe</Anat>
        {!narrow ? (
          <>
            <Anat x={P([4, 16])[0]} y={P([4, 16])[1]} anchor="middle">superior arcuate</Anat>
            <Anat x={P([4, -14])[0]} y={P([4, -14])[1]} anchor="middle">inferior arcuate</Anat>
            <Anat x={P([8, 3.2])[0]} y={P([8, 3.2])[1]} anchor="middle">papillomacular</Anat>
            <Anat x={P([30, 7])[0]} y={P([30, 7])[1]} anchor="middle">nasal</Anat>
          </>
        ) : null}
      </g>
    </>
  );
}
