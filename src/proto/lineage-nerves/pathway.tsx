/**
 * Direction 2, Pathway: the eye in section, looking at what it was made from.
 * Each source of the entry is a point of light in front of the eye; its ray
 * passes the pupil, crosses at the lens and lands upside down on the retina,
 * and its fibre runs round to the optic disc. Dead ends are light the iris
 * stopped. What the entry fed sits past the brain's relay: the signal runs
 * down the optic nerve, through the chiasm and the LGN (one layer per kind of
 * link) and out along the optic radiation to the cortex. The field in front
 * of the eye is a time axis: a dot marks when each source was made. Light
 * from a pointed entry makes the pupil close.
 *
 * On the hub the pathway is four stations: light (sources, and what the iris
 * stopped), retina and nerve (patterns), LGN (principles, the relay that
 * decides what passes) and cortex (interfaces, where it becomes a picture).
 */

import type { ReactNode } from "react";
import { Anat, type Drawing, type Lbl, type Spot, type Wire } from "./NerveMap";
import { clamp, f, lerp, MONTH_SHORT, smooth, type Group, type Kind, type Rel, type Scope } from "./model";
import { cubicWire, listHub } from "./shared";

const LAYER: Record<Rel, number> = { from: 0, uses: 2, through: 3, obeys: 4, cut: 5 };

interface Stack {
  rows: Map<string, number>;
  heads: { g: Group; y: number }[];
  h: number;
}
function stack(groups: Group[], y0: number, rowH: number, headH: number): Stack {
  const rows = new Map<string, number>();
  const heads: Stack["heads"] = [];
  let y = y0;
  for (const g of groups) {
    heads.push({ g, y: y + headH / 2 - 2 });
    y += headH;
    for (const m of g.members) {
      rows.set(m.slug, y + rowH / 2);
      y += rowH;
    }
    y += 8;
  }
  return { rows, heads, h: y - y0 };
}

interface Eye {
  E: [number, number];
  re: number;
  N: [number, number];
  xi: number;
  pr: number;
  rr: number;
  disc: [number, number];
  thD: number;
}

function makeEye(E: [number, number], re: number, thD: number): Eye {
  const rr = re - 5;
  return {
    E,
    re,
    N: [E[0] - re * 0.58, E[1]],
    xi: E[0] - re * 0.78,
    pr: re * 0.2,
    rr,
    thD,
    disc: [E[0] + rr * Math.cos(thD), E[1] + rr * Math.sin(thD)],
  };
}

/** Where a ray from A through the nodal point lands on the retina. */
function land(eye: Eye, A: [number, number]): [number, number] {
  const dx = eye.N[0] - A[0];
  const dy = eye.N[1] - A[1];
  const dl = Math.hypot(dx, dy);
  const d = [dx / dl, dy / dl];
  const o = [eye.N[0] - eye.E[0], eye.N[1] - eye.E[1]];
  const od = o[0] * d[0] + o[1] * d[1];
  const t = -od + Math.sqrt(od * od - (o[0] * o[0] + o[1] * o[1]) + eye.rr * eye.rr);
  return [eye.N[0] + d[0] * t, eye.N[1] + d[1] * t];
}

/** Along the retina from a landing point to the disc. */
function toDisc(eye: Eye, R: [number, number]): string {
  const th = Math.atan2(R[1] - eye.E[1], R[0] - eye.E[0]);
  const sweep = eye.thD > th ? 1 : 0;
  return ` A${f(eye.rr)} ${f(eye.rr)} 0 0 ${sweep} ${f(eye.disc[0])} ${f(eye.disc[1])}`;
}

function eyeUnder(eye: Eye, labels: boolean, fs: number): ReactNode {
  const { E, re, xi, rr } = eye;
  const jt: [number, number] = [E[0] - 0.78 * re, E[1] - 0.63 * re];
  const jb: [number, number] = [E[0] - 0.78 * re, E[1] + 0.63 * re];
  const ret = (a: number) => [E[0] + rr * Math.cos(a), E[1] + rr * Math.sin(a)];
  const r0 = ret(-118 * (Math.PI / 180));
  const r1 = ret(118 * (Math.PI / 180));
  return (
    <g className="nv-eye">
      <path d={`M${f(jt[0])} ${f(jt[1])} A${re} ${re} 0 1 1 ${f(jb[0])} ${f(jb[1])}`} className="nv-sclera" />
      <path d={`M${f(jt[0])} ${f(jt[1])} Q${f(E[0] - 1.42 * re)} ${E[1]} ${f(jb[0])} ${f(jb[1])}`} className="nv-cornea" />
      <path d={`M${f(r0[0])} ${f(r0[1])} A${f(rr)} ${f(rr)} 0 1 1 ${f(r1[0])} ${f(r1[1])}`} className="nv-retina" />
      <ellipse cx={E[0] - re * 0.6} cy={E[1]} rx={re * 0.14} ry={re * 0.38} className="nv-lens" />
      <circle cx={eye.disc[0]} cy={eye.disc[1]} r={3} className="nv-disc-dot" />
      {labels ? (
        <g style={{ fontSize: fs }}>
          <Anat x={E[0] - 1.12 * re} y={E[1] - 0.7 * re - 6} anchor="middle">cornea</Anat>
          <Anat x={xi} y={E[1] + 0.63 * re + 14} anchor="middle">iris</Anat>
          <Anat x={E[0] + re * 0.45} y={E[1] - re - 6} anchor="middle">retina</Anat>
          <Anat x={eye.disc[0] + 8} y={eye.disc[1] + 16} anchor="start">optic disc</Anat>
        </g>
      ) : null}
    </g>
  );
}

function iris(eye: Eye, shut: boolean): ReactNode {
  const { E, re, xi, pr } = eye;
  const outer = 0.63 * re;
  const len = outer - pr;
  const k = (outer - pr * 0.55) / len;
  return (
    <g className={`nv-iris${shut ? " is-shut" : ""}`} style={{ ["--k" as string]: k }}>
      <rect x={xi - 1.5} y={E[1] - outer} width={3} height={len} style={{ transformOrigin: `${xi}px ${E[1] - outer}px` }} />
      <rect x={xi - 1.5} y={E[1] + pr} width={3} height={len} style={{ transformOrigin: `${xi}px ${E[1] + outer}px` }} />
    </g>
  );
}

export function layoutPathway(scope: Scope, W: number): Drawing {
  if (scope.mode === "hub") return W < 760 ? hubNarrow(scope, W) : hubWide(scope, W);
  return W < 760 ? entryNarrow(scope, W) : entryWide(scope, W);
}

function entryWide(scope: Scope, W: number): Drawing {
  const here = scope.here!;
  const up = scope.groups.filter((g) => g.dir === "up");
  const down = scope.groups.filter((g) => g.dir === "down");
  const colW = clamp(W * 0.22, 190, 236);
  const top = 118;
  const L = stack(up, 0, 36, 28);
  const R = stack(down, 0, 36, 28);
  const stackH = Math.max(L.h, R.h, 340);
  const Ey = top + stackH / 2;
  const ly0 = Ey - L.h / 2;
  const ry0 = Ey - R.h / 2;
  const re = clamp(stackH * 0.16, 58, 86);
  const inner = W - 2 * colW;
  const eye = makeEye([colW + inner * 0.6, Ey], re, 16 * (Math.PI / 180));
  const cortexX = W - colW - 14;
  const C: [number, number] = [eye.E[0] + re + clamp(inner * 0.1, 44, 80), Ey + 12];
  const G: [number, number] = [cortexX - clamp(inner * 0.14, 56, 110), Ey + 2];
  const fx0 = colW + 26;
  const fx1 = eye.E[0] - re * 1.12 - 16;
  const tx = (t: number) => lerp(fx0, fx1, clamp((t - 4) / 7, 0, 1));
  const axisY = top + stackH + 30;

  const wires: Wire[] = [];
  const spots: Spot[] = [];
  const leaders: NonNullable<Drawing["leaders"]> = [];
  const labels: Lbl[] = [];
  const heads: NonNullable<Drawing["heads"]> = [];
  const pt = new Map<string, [number, number]>();

  for (const h of L.heads) heads.push({ x: colW - 10, y: ly0 + h.y, text: h.g.label, align: "right", rel: h.g.rel, w: colW - 16 });
  for (const h of R.heads) heads.push({ x: W - colW + 10, y: ry0 + h.y, text: h.g.label, align: "left", rel: h.g.rel, w: colW - 16 });

  for (const g of up) {
    for (const m of g.members) {
      const y = ly0 + L.rows.get(m.slug)!;
      labels.push({ slug: m.slug, node: m, x: colW - 10, y, w: colW - 16, align: "right", sr: `${g.label}: ` });
      const A: [number, number] = [colW - 3, y];
      if (g.rel === "cut") {
        const outer = 0.63 * re;
        const ty = Ey + (y < Ey ? -1 : 1) * (eye.pr + (outer - eye.pr) * 0.55);
        const T: [number, number] = [eye.xi - 2, ty];
        wires.push({ key: `m-${m.slug}`, d: `M${f(A[0])} ${f(A[1])} L${f(T[0])} ${f(T[1])}`, a: m.slug, b: here.slug, rel: "cut", tier: "main" });
        spots.push({ slug: `${m.slug}~stop`, x: T[0], y: T[1], shape: "bar", angle: (Math.atan2(T[1] - A[1], T[0] - A[0]) * 180) / Math.PI + 90 });
        if (m.t !== null) {
          const x = tx(m.t);
          const s = (x - A[0]) / (T[0] - A[0]);
          const p: [number, number] = [x, lerp(A[1], T[1], s)];
          pt.set(m.slug, p);
          spots.push({ slug: m.slug, x: p[0], y: p[1], shape: "hollow" });
        } else pt.set(m.slug, [fx0, y]);
        continue;
      }
      const Rl = land(eye, A);
      wires.push({
        key: `m-${m.slug}`,
        d: `M${f(A[0])} ${f(A[1])} L${f(eye.N[0])} ${f(eye.N[1])} L${f(Rl[0])} ${f(Rl[1])}${toDisc(eye, Rl)}`,
        a: m.slug,
        b: here.slug,
        rel: g.rel,
        tier: "main",
      });
      if (m.t !== null) {
        const x = tx(m.t);
        const s = (x - A[0]) / (eye.N[0] - A[0]);
        const p: [number, number] = [x, lerp(A[1], eye.N[1], s)];
        pt.set(m.slug, p);
        spots.push({ slug: m.slug, x: p[0], y: p[1] });
      } else pt.set(m.slug, [fx0, lerp(A[1], eye.N[1], (fx0 - A[0]) / (eye.N[0] - A[0]))]);
    }
  }

  // Out along the pathway.
  const nerveIn: [number, number][] = [eye.disc, [eye.E[0] + re + 14, eye.disc[1] + 4], C, [C[0] + (G[0] - C[0]) * 0.55, Ey - 2]];
  for (const g of down) {
    const k = LAYER[g.rel];
    const lp: [number, number] = [G[0] - 4 + k * 2, G[1] + 14 - (8 + k * 4)];
    for (const m of g.members) {
      const y = ry0 + R.rows.get(m.slug)!;
      labels.push({ slug: m.slug, node: m, x: W - colW + 10, y, w: colW - 16, align: "left", sr: `${g.label}: ` });
      const B: [number, number] = [W - colW + 2, y];
      const meyer = y > Ey + 40;
      const c1 = meyer ? [G[0] - 40, G[1] + 90] : [lp[0] + 50, lp[1]];
      const d = smooth([...nerveIn, lp]) + ` C${f(c1[0])} ${f(c1[1])} ${f(B[0] - 60)} ${f(B[1])} ${f(B[0])} ${f(B[1])}`;
      wires.push({ key: `m-${m.slug}`, d, a: here.slug, b: m.slug, rel: g.rel, tier: "main" });
      spots.push({ slug: m.slug, x: B[0], y: B[1], shape: g.rel === "cut" ? "hollow" : "dot" });
      pt.set(m.slug, B);
    }
  }

  // Links between neighbours.
  const upSet = new Set(up.flatMap((g) => g.members.map((m) => m.slug)));
  for (const e of scope.edges) {
    if (e.from === here.slug || e.to === here.slug) continue;
    const a = pt.get(e.to);
    const b = pt.get(e.from);
    if (!a || !b) continue;
    const bothUp = upSet.has(e.to) && upSet.has(e.from);
    const bothDown = !upSet.has(e.to) && !upSet.has(e.from);
    let p: number[][];
    if (bothUp || bothDown) {
      const bow = -clamp(Math.abs(b[1] - a[1]) * 0.22, 12, 36);
      p = [a, [a[0] + bow, a[1]], [b[0] + bow, b[1]], b];
    } else {
      const yTop = top - 22;
      p = [a, [a[0], yTop], [b[0], yTop], b];
    }
    cubicWire(`l-${e.from}-${e.to}-${e.rel}`, p, { a: e.to, b: e.from, rel: e.rel, tier: "lateral" }, { wires, spots, leaders }, 0.5);
  }

  labels.unshift({ slug: here.slug, node: here, x: eye.E[0], y: eye.E[1] - re - 58, w: 260, align: "center", here: true, sr: "" });
  leaders.push({ key: "ld-here", d: `M${eye.E[0]} ${eye.E[1] - re - 28} L${eye.E[0]} ${eye.E[1] - re - 4}`, cls: "nv-leader--here" });

  const notes: NonNullable<Drawing["notes"]> = [];
  if (!down.length) notes.push({ x: W - colW + 10, y: Ey, w: colW - 16, text: "Nothing is built on this yet.", align: "left" });

  const fs = 9;
  const under = (
    <>
      {/* the time axis in front of the eye */}
      <path d={`M${fx0} ${axisY} H${fx1}`} className="nv-axis" />
      {[4, 5, 6, 7, 8, 9, 10].map((m) => (
        <g key={m}>
          <path d={`M${f(tx(m))} ${axisY - 3} V${axisY + 3}`} className="nv-axis" />
          <path d={`M${f(tx(m))} ${top - 6} V${axisY - 6}`} className="nv-grid" />
          <text x={tx(m)} y={axisY + 15} className="nv-anat" textAnchor="middle" style={{ fontSize: fs }}>
            {MONTH_SHORT[m]}
          </text>
        </g>
      ))}
      <text x={fx0} y={axisY + 30} className="nv-anat" style={{ fontSize: fs }}>
        made, 2026 · nearer the eye is newer
      </text>
      {eyeUnder(eye, true, fs)}
      {/* nerve, chiasm, tract */}
      <path d={smooth([eye.disc, [eye.E[0] + re + 14, eye.disc[1] + 4], C])} className="nv-nerve" />
      <path d={`M${C[0] - 22} ${C[1] - 16} L${C[0] + 22} ${C[1] + 16} M${C[0] - 22} ${C[1] + 16} L${C[0] + 22} ${C[1] - 16}`} className="nv-chiasm" />
      <path d={`M${C[0] - 22} ${C[1] + 16} Q${C[0] - 50} ${C[1] + 40} ${C[0] - 80} ${C[1] + 54}`} className="nv-other" />
      <path d={smooth([C, [C[0] + (G[0] - C[0]) * 0.55, Ey - 2], [G[0], G[1] - 8]])} className="nv-nerve" />
      {[0, 1, 2, 3, 4, 5].map((k) => {
        const r = 8 + k * 4;
        const a0 = (200 * Math.PI) / 180;
        const a1 = (340 * Math.PI) / 180;
        const cy = G[1] + 14;
        return (
          <path
            key={k}
            d={`M${f(G[0] + r * Math.cos(a0))} ${f(cy + r * Math.sin(a0))} A${r} ${r} 0 0 1 ${f(G[0] + r * Math.cos(a1))} ${f(cy + r * Math.sin(a1))}`}
            className="nv-lgn"
          />
        );
      })}
      {/* the optic radiation, and Meyer's loop under it */}
      {[-0.42, -0.2, 0, 0.2, 0.42].map((v, i) => (
        <path
          key={i}
          d={`M${G[0] + 18} ${G[1] - 4} C${G[0] + 60} ${G[1] + v * 40} ${cortexX - 60} ${Ey + v * stackH * 0.9} ${cortexX} ${Ey + v * stackH * 0.9}`}
          className="nv-radiation"
        />
      ))}
      <path d={`M${G[0] + 6} ${G[1] + 20} C${G[0] - 40} ${G[1] + 90} ${cortexX - 80} ${Ey + stackH * 0.45} ${cortexX} ${Ey + stackH * 0.45}`} className="nv-radiation" />
      <path d={gyri(cortexX, top + 4, top + stackH - 4)} className="nv-cortex" />
      <g style={{ fontSize: fs }}>
        <Anat x={(eye.disc[0] + C[0]) / 2} y={Ey + 40} anchor="middle">optic nerve</Anat>
        <Anat x={C[0]} y={C[1] - 22} anchor="middle">chiasm</Anat>
        <Anat x={C[0] - 84} y={C[1] + 70} anchor="end">other eye</Anat>
        <Anat x={(C[0] + G[0]) / 2 + 6} y={Ey - 14} anchor="middle">optic tract</Anat>
        <Anat x={G[0]} y={G[1] + 46} anchor="middle">LGN, layers 1–6</Anat>
        <Anat x={(G[0] + cortexX) / 2} y={top + stackH + 14} anchor="middle">optic radiation · Meyer&apos;s loop</Anat>
        <Anat x={cortexX} y={top - 6} anchor="middle">visual cortex</Anat>
      </g>
    </>
  );

  return {
    w: W,
    h: axisY + 40,
    wires,
    spots,
    labels,
    heads,
    notes,
    leaders,
    under,
    over: (s) => iris(eye, Boolean(s.active) && s.dir !== "down"),
  };
}

function gyri(x: number, y0: number, y1: number): string {
  const pts: [number, number][] = [];
  const n = Math.max(6, Math.round((y1 - y0) / 34));
  for (let i = 0; i <= n; i++) pts.push([x + (i % 2 ? 7 : -7), lerp(y0, y1, i / n)]);
  return smooth(pts);
}

/** Phone: labels down the left, the eye at the right looking at them, the pathway turning down the page. */
function entryNarrow(scope: Scope, W: number): Drawing {
  const here = scope.here!;
  const up = scope.groups.filter((g) => g.dir === "up");
  const down = scope.groups.filter((g) => g.dir === "down");
  const colW = Math.round(W * 0.56);
  const top = 92;
  const L = stack(up, top, 50, 28);
  const re = 30;
  const Ey = top + Math.max(L.h, 140) / 2;
  const eye = makeEye([W - 40, Ey], re, 80 * (Math.PI / 180));
  const wires: Wire[] = [];
  const spots: Spot[] = [];
  const leaders: NonNullable<Drawing["leaders"]> = [];
  const labels: Lbl[] = [];
  const heads: NonNullable<Drawing["heads"]> = [];
  const pt = new Map<string, [number, number]>();
  const gx = 22;

  labels.push({ slug: here.slug, node: here, x: 8, y: 40, w: W - 16, align: "left", here: true, sr: "" });
  for (const h of L.heads) heads.push({ x: gx, y: h.y, text: h.g.label, align: "left", rel: h.g.rel, w: colW - gx });
  for (const g of up) {
    for (const m of g.members) {
      const y = L.rows.get(m.slug)!;
      labels.push({ slug: m.slug, node: m, x: gx, y, w: colW - gx - 4, align: "left", sr: `${g.label}: `, wrap: true });
      pt.set(m.slug, [gx - 4, y]);
      const A: [number, number] = [colW + 2, y];
      spots.push({ slug: m.slug, x: A[0], y: A[1], shape: g.rel === "cut" ? "hollow" : "dot" });
      if (g.rel === "cut") {
        const ty = Ey + (y < Ey ? -1 : 1) * (eye.pr + (0.63 * re - eye.pr) * 0.55);
        wires.push({ key: `m-${m.slug}`, d: `M${f(A[0])} ${f(A[1])} L${f(eye.xi - 2)} ${f(ty)}`, a: m.slug, b: here.slug, rel: "cut", tier: "main" });
        spots.push({ slug: `${m.slug}~stop`, x: eye.xi - 2, y: ty, shape: "bar", angle: 90 + (Math.atan2(ty - A[1], eye.xi - A[0]) * 180) / Math.PI });
        continue;
      }
      const Rl = land(eye, A);
      wires.push({ key: `m-${m.slug}`, d: `M${f(A[0])} ${f(A[1])} L${f(eye.N[0])} ${f(eye.N[1])} L${f(Rl[0])} ${f(Rl[1])}${toDisc(eye, Rl)}`, a: m.slug, b: here.slug, rel: g.rel, tier: "main" });
    }
  }

  const C: [number, number] = [W - 34, top + Math.max(L.h, 140) + 40];
  const G: [number, number] = [W - 34, C[1] + 56];
  const R = stack(down, G[1] + 40, 40, 28);
  for (const h of R.heads) heads.push({ x: gx, y: h.y, text: h.g.label, align: "left", rel: h.g.rel, w: W - 90 });
  const nerve: [number, number][] = [eye.disc, [eye.disc[0], eye.disc[1] + 30], [W - 30, C[1] - 20], C, [W - 34, C[1] + 26]];
  for (const g of down) {
    const k = LAYER[g.rel];
    const lp: [number, number] = [G[0] - 10 + k * 4, G[1]];
    for (const m of g.members) {
      const y = R.rows.get(m.slug)!;
      labels.push({ slug: m.slug, node: m, x: gx, y, w: W - 100, align: "left", sr: `${g.label}: ` });
      const B: [number, number] = [W - 78, y];
      wires.push({ key: `m-${m.slug}`, d: smooth([...nerve, lp]) + ` C${f(lp[0])} ${f(lp[1] + 30)} ${f(B[0] + 30)} ${f(B[1])} ${f(B[0])} ${f(B[1])}`, a: here.slug, b: m.slug, rel: g.rel, tier: "main" });
      spots.push({ slug: m.slug, x: B[0], y: B[1] });
      pt.set(m.slug, [gx - 4, y]);
    }
  }
  const notes: NonNullable<Drawing["notes"]> = [];
  let H = G[1] + 40 + R.h;
  if (!down.length) {
    notes.push({ x: gx, y: G[1] + 50, w: W - 90, text: "Nothing is built on this yet.", align: "left" });
    H = G[1] + 80;
  }

  for (const e of scope.edges) {
    if (e.from === here.slug || e.to === here.slug) continue;
    const a = pt.get(e.to);
    const b = pt.get(e.from);
    if (!a || !b) continue;
    const bow = clamp(Math.abs(b[1] - a[1]) * 0.2, 6, 14);
    cubicWire(`l-${e.from}-${e.to}-${e.rel}`, [a, [a[0] - bow * 1.3, a[1]], [b[0] - bow * 1.3, b[1]], b], { a: e.to, b: e.from, rel: e.rel, tier: "lateral" }, { wires, spots, leaders }, 0.5);
  }

  const under = (
    <>
      {eyeUnder(eye, false, 8)}
      <path d={smooth(nerve)} className="nv-nerve" />
      <path d={`M${C[0] - 14} ${C[1] - 10} L${C[0] + 14} ${C[1] + 10} M${C[0] - 14} ${C[1] + 10} L${C[0] + 14} ${C[1] - 10}`} className="nv-chiasm" />
      {[0, 1, 2, 3, 4, 5].map((k) => (
        <path key={k} d={`M${G[0] - 12 - k * 2} ${G[1] - 2 + k * 3} Q${G[0]} ${G[1] - 12 + k * 3} ${G[0] + 12 + k * 2} ${G[1] - 2 + k * 3}`} className="nv-lgn" />
      ))}
      <g style={{ fontSize: 8 }}>
        <Anat x={W - 44} y={Ey - re - 8} anchor="middle">eye</Anat>
        <Anat x={C[0] - 20} y={C[1] + 4} anchor="end">chiasm</Anat>
        <Anat x={G[0] - 20} y={G[1] + 4} anchor="end">LGN</Anat>
      </g>
    </>
  );
  return { w: W, h: H, wires, spots, labels, heads, notes, leaders, under, over: (s) => iris(eye, Boolean(s.active) && s.dir !== "down") };
}

const STATIONS: { title: string; kinds: Kind[] }[] = [
  { title: "Light · sources, dead ends", kinds: ["source", "dead-end"] },
  { title: "Retina, nerve · patterns", kinds: ["pattern"] },
  { title: "LGN · principles", kinds: ["principle"] },
  { title: "Cortex · interfaces", kinds: ["interface"] },
];

function hubWide(scope: Scope, W: number): Drawing {
  const wires: Wire[] = [];
  const spots: Spot[] = [];
  const leaders: NonNullable<Drawing["leaders"]> = [];
  const labels: Lbl[] = [];
  const heads: NonNullable<Drawing["heads"]> = [];
  const colStep = (W - 16) / 4;
  const lw = colStep - 50;
  const y0 = 150;
  const pos = new Map<string, { col: number; y: number }>();
  let maxY = y0;
  STATIONS.forEach((st, col) => {
    const x = 8 + col * colStep;
    heads.push({ x: x + 14, y: 118, text: st.title, align: "left", w: colStep - 20 });
    let y = y0;
    for (const kind of st.kinds) {
      const g = scope.groups.find((g) => g.kind === kind);
      if (!g) continue;
      if (st.kinds.length > 1) {
        heads.push({ x: x + 14, y, text: g.label, align: "left", w: lw });
        y += 26;
      }
      for (const m of g.members) {
        y += 20;
        pos.set(m.slug, { col, y });
        labels.push({ slug: m.slug, node: m, x: x + 14, y, w: lw, align: "left", sr: `${m.kindLabel}: ` });
        spots.push({ slug: m.slug, x: x + 6, y, shape: kind === "dead-end" ? "hollow" : "dot" });
        y += 20;
      }
      y += 10;
    }
    maxY = Math.max(maxY, y);
  });
  const xin = (c: number) => 8 + c * colStep + 6;
  const xout = (c: number) => 8 + c * colStep + 14 + lw + 2;
  let loop = 0;
  for (const e of scope.edges) {
    const a = pos.get(e.to)!;
    const b = pos.get(e.from)!;
    const A: [number, number] = [xout(a.col), a.y];
    const B: [number, number] = [xin(b.col), b.y];
    let p: number[][];
    if (b.col > a.col) p = [A, [A[0] + 46, A[1]], [B[0] - 46, B[1]], B];
    else {
      const yTop = y0 - 8 - (loop++ % 5) * 5;
      p = [A, [A[0] + 50, yTop], [B[0] - 50, yTop], B];
    }
    cubicWire(`e-${e.from}-${e.to}-${e.rel}`, p, { a: e.to, b: e.from, rel: e.rel, tier: "lateral" }, { wires, spots, leaders }, 0.4);
  }

  // A small pathway across the top, one station over each column.
  const cy = 52;
  const eye = makeEye([8 + colStep - 10, cy], 26, 16 * (Math.PI / 180));
  const lgnX = 8 + 2 * colStep + 20;
  const ctxX = 8 + 3 * colStep + 30;
  const under = (
    <>
      {eyeUnder(eye, false, 8)}
      <path d={smooth([eye.disc, [eye.E[0] + 40, cy + 6], [8 + 2 * colStep - 50, cy + 4], [lgnX - 10, cy]])} className="nv-nerve" />
      <path d={`M${8 + 2 * colStep - 70} ${cy - 10} l24 18 M${8 + 2 * colStep - 70} ${cy + 8} l24 -18`} className="nv-chiasm" />
      {[0, 1, 2, 3, 4, 5].map((k) => (
        <path key={k} d={`M${lgnX - 8 - k * 2} ${cy + 6 - k * 3} Q${lgnX} ${cy - 4 - k * 3} ${lgnX + 8 + k * 2} ${cy + 6 - k * 3}`} className="nv-lgn" />
      ))}
      {[-14, -5, 5, 14].map((v, i) => (
        <path key={i} d={`M${lgnX + 12} ${cy - 6} C${lgnX + 60} ${cy + v} ${ctxX - 50} ${cy + v * 2} ${ctxX} ${cy + v * 2}`} className="nv-radiation" />
      ))}
      <path d={gyri(ctxX + 4, cy - 34, cy + 34)} className="nv-cortex" />
      {[0, 1, 2, 3].map((c) => (
        <path key={c} d={`M${8 + c * colStep + 14} 96 V104`} className="nv-axis" />
      ))}
      <g style={{ fontSize: 8.5 }}>
        <Anat x={8 + 14} y={cy + 4} anchor="start">light</Anat>
        <Anat x={eye.E[0]} y={cy + 40} anchor="middle">eye</Anat>
        <Anat x={8 + 2 * colStep - 58} y={cy + 26} anchor="middle">chiasm</Anat>
        <Anat x={lgnX} y={cy + 22} anchor="middle">LGN</Anat>
        <Anat x={ctxX - 10} y={cy + 46} anchor="end">visual cortex</Anat>
      </g>
      {[-12, -4, 4, 12].map((v, i) => (
        <path key={`r${i}`} d={`M22 ${cy + v * 2.2} L${eye.N[0]} ${eye.N[1]}`} className="nv-ray" />
      ))}
    </>
  );
  return { w: W, h: maxY + 10, wires, spots, labels, heads, leaders, under, over: (s) => iris(eye, Boolean(s.active)) };
}

function hubNarrow(scope: Scope, W: number): Drawing {
  return listHub(scope, W, STATIONS);
}

