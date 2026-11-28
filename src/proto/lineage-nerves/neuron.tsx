/**
 * Direction 3, Neuron: the entry is one retinal ganglion cell, the neuron
 * whose axon becomes the optic nerve. What it was made from arrives on its
 * dendrites, one branch per kind of link, older inputs further out on the
 * branch. Dead ends are pruned branches: cut, with the remnant left in place.
 * What it fed hangs off the axon's terminals; an entry nothing builds on yet
 * ends in a growth cone. Pointing at an input sends a potential down its
 * dendrite to the cell body, which fires, and the spike jumps node to node
 * down the myelinated axon.
 *
 * On the hub the map is a slice of retina drawn the way Cajal drew it:
 * photoreceptors (sources) take the light in, bipolar cells (patterns) carry
 * it, ganglion cells (interfaces) send it out down the optic nerve, and
 * horizontal cells (principles) run sideways under them all, shaping
 * everything they touch.
 */

import type { ReactNode } from "react";
import { Anat, type Drawing, type Lbl, type Signal, type Spot, type Wire } from "./NerveMap";
import { ageOf, clamp, f, relax, type Group, type Kind, type PNode, type Scope } from "./model";
import { cubic, cubicWire, listHub } from "./shared";

const RAD = Math.PI / 180;

export function layoutNeuron(scope: Scope, W: number): Drawing {
  if (scope.mode === "hub") return W < 760 ? listHub(scope, W, HUB_SECTIONS, glyph) : hubWide(scope, W);
  return W < 760 ? entryNarrow(scope, W) : entryWide(scope, W);
}

function stackRows(groups: Group[], y0: number, rowH: number, headH: number) {
  const rows = new Map<string, number>();
  const heads: { g: Group; y: number }[] = [];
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

function myelin(x0: number, x1: number, y: number, vertical = false) {
  const segs: [number, number][] = [];
  const nodes: number[] = [];
  const seg = vertical ? 26 : 36;
  const gap = 7;
  for (let x = x0; x + seg <= x1; x += seg + gap) {
    segs.push([x, x + seg]);
    nodes.push(x + seg + gap / 2);
  }
  nodes.pop();
  return {
    segs: segs.map(([a, b], i) =>
      vertical ? (
        <rect key={i} x={y - 4.5} y={a} width={9} height={b - a} rx={4.5} className="nv-myelin" />
      ) : (
        <rect key={i} x={a} y={y - 4.5} width={b - a} height={9} rx={4.5} className="nv-myelin" />
      ),
    ),
    nodes,
  };
}

function fire(sig: Signal, soma: [number, number], rs: number, nodes: [number, number][]): ReactNode {
  const on = Boolean(sig.active);
  const inbound = sig.dir === "up" || sig.dir === "here";
  const somaDelay = inbound ? 900 : 0;
  return (
    <>
      <circle cx={soma[0]} cy={soma[1]} r={rs} className={`nv-soma${on ? " is-firing" : ""}`} style={{ ["--d" as string]: `${somaDelay}ms` }} />
      <circle cx={soma[0] + rs * 0.15} cy={soma[1] - rs * 0.1} r={rs * 0.38} className="nv-nucleus" />
      {nodes.map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={2.2}
          className={`nv-node${on ? " is-firing" : ""}`}
          style={{ ["--d" as string]: `${somaDelay + 60 + i * 55}ms` }}
        />
      ))}
    </>
  );
}

function entryWide(scope: Scope, W: number): Drawing {
  const here = scope.here!;
  const up = scope.groups.filter((g) => g.dir === "up");
  const down = scope.groups.filter((g) => g.dir === "down");
  const upAll = up.flatMap((g) => g.members);
  const RL = 236; // the ring the labels sit on
  const H = Math.max(2 * RL + 110, upAll.length * 38 + 80);
  const S: [number, number] = [clamp(W * 0.5, 470, W - 300), H / 2];
  const rs = 18;
  const age = ageOf(upAll);
  const wires: Wire[] = [];
  const spots: Spot[] = [];
  const leaders: NonNullable<Drawing["leaders"]> = [];
  const labels: Lbl[] = [];
  const heads: NonNullable<Drawing["heads"]> = [];
  const pt = new Map<string, [number, number]>();
  const trunks: ReactNode[] = [];

  // Angles round the left of the cell, groups in order from the top.
  const slots = upAll.length + Math.max(0, up.length - 1) * 0.8;
  const step = slots > 1 ? (252 - 108) / (slots - 1) : 0;
  let k = 0;
  const lab: { m: PNode; g: Group; p: [number, number] }[] = [];
  for (const g of up) {
    const th0 = 252 - k * step;
    const ths = g.members.map((_, i) => (upAll.length === 1 ? 180 : 252 - (k + i) * step));
    k += g.members.length + 0.8;
    const thg = ((th0 + ths[ths.length - 1]) / 2) * RAD;
    const dg = [Math.cos(thg), Math.sin(thg)];
    const base: [number, number] = [S[0] + rs * dg[0], S[1] + rs * dg[1]];
    const B: [number, number] = [S[0] + 58 * dg[0], S[1] + 58 * dg[1]];
    trunks.push(<path key={g.id} d={`M${f(base[0])} ${f(base[1])} L${f(B[0])} ${f(B[1])}`} className={`nv-trunk${g.rel === "cut" ? " nv-trunk--cut" : ""}`} />);
    g.members.forEach((m, i) => {
      const th = ths[i] * RAD;
      const rho = 118 + (age.get(m.slug) ?? 0.5) * 92;
      const P: [number, number] = [S[0] + rho * Math.cos(th), S[1] + rho * Math.sin(th)];
      const dist = Math.hypot(P[0] - B[0], P[1] - B[1]);
      const c1 = [P[0] - Math.cos(th) * dist * 0.35, P[1] - Math.sin(th) * dist * 0.35];
      const c2 = [B[0] + dg[0] * dist * 0.4, B[1] + dg[1] * dist * 0.4];
      const pts = [P, c1, c2, B];
      if (g.rel === "cut") {
        cubicWire(`m-${m.slug}`, pts, { a: m.slug, b: here.slug, rel: "cut", tier: "main" }, { wires, spots, leaders }, 0.45);
        spots.push({ slug: m.slug, x: P[0], y: P[1], shape: "hollow" });
      } else {
        wires.push({ key: `m-${m.slug}`, d: `${cubic(pts)} L${f(base[0])} ${f(base[1])}`, a: m.slug, b: here.slug, rel: g.rel, tier: "main" });
        spots.push({ slug: m.slug, x: P[0], y: P[1], shape: "bouton" });
        // a few spines along the branch
        for (const t of [0.3, 0.55, 0.78]) {
          const u = 1 - t;
          const x = u * u * u * P[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * B[0];
          const y = u * u * u * P[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * B[1];
          trunks.push(<path key={`sp-${m.slug}-${t}`} d={`M${f(x)} ${f(y)} l${f(-4 * Math.sin(th))} ${f(4 * Math.cos(th))}`} className="nv-spine" />);
        }
      }
      pt.set(m.slug, P);
      lab.push({ m, g, p: P });
    });
  }
  // Labels on a ring outside the arbor, spread down it, each tied to its bouton.
  const firstOf = new Set(up.map((g) => g.members[0]?.slug));
  const ys = relax(
    lab.map((l) => S[1] + (RL * (l.p[1] - S[1])) / Math.hypot(l.p[0] - S[0], l.p[1] - S[1])),
    lab.map((l) => (firstOf.has(l.m.slug) ? 50 : 36)),
    S[1] - RL - 10,
    S[1] + RL + 10,
  );
  lab.forEach((l, i) => {
    const dy = clamp(ys[i] - S[1], -RL + 4, RL - 4);
    const x = S[0] - Math.sqrt(RL * RL - dy * dy) - 6;
    const kick = firstOf.has(l.m.slug) ? l.g.label : undefined;
    labels.push({ slug: l.m.slug, node: l.m, x, y: ys[i], w: Math.min(210, x - 4), align: "right", kicker: kick, sr: `${l.g.label}: ` });
    leaders.push({ key: `ld-${l.m.slug}`, d: `M${f(l.p[0] - 5)} ${f(l.p[1])} L${f(x + 3)} ${f(ys[i] + (kick ? 7 : 0))}`, slug: l.m.slug });
  });

  // Axon.
  const xEnd = W - 236;
  const M = myelin(S[0] + 52, xEnd - 10, S[1]);
  const nodes: [number, number][] = M.nodes.map((x) => [x, S[1]]);
  const R = stackRows(down, 0, 40, 28);
  const ry0 = S[1] - R.h / 2;
  for (const h of R.heads) heads.push({ x: W - 200, y: ry0 + h.y, text: h.g.label, align: "left", rel: h.g.rel, w: 190 });
  for (const g of down) {
    for (const m of g.members) {
      const y = ry0 + R.rows.get(m.slug)!;
      const P: [number, number] = [W - 210, y];
      labels.push({ slug: m.slug, node: m, x: W - 200, y, w: 192, align: "left", sr: `${g.label}: ` });
      wires.push({
        key: `m-${m.slug}`,
        d: `M${S[0] + rs} ${S[1]} L${xEnd} ${S[1]} C${xEnd + 50} ${S[1]} ${P[0] - 50} ${y} ${P[0]} ${y}`,
        a: here.slug,
        b: m.slug,
        rel: g.rel,
        tier: "main",
      });
      spots.push({ slug: m.slug, x: P[0], y, shape: "bouton" });
      pt.set(m.slug, P);
    }
  }
  const notes: NonNullable<Drawing["notes"]> = [];
  if (!down.length) notes.push({ x: xEnd + 34, y: S[1], w: W - xEnd - 40, text: "Still growing. Nothing is built on this yet.", align: "left" });

  for (const e of scope.edges) {
    if (e.from === here.slug || e.to === here.slug) continue;
    const a = pt.get(e.to);
    const b = pt.get(e.from);
    if (!a || !b) continue;
    const mx = (a[0] + b[0]) / 2 - S[0];
    const my = (a[1] + b[1]) / 2 - S[1];
    const ml = Math.hypot(mx, my) || 1;
    const bow = clamp(Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.45, 18, 70);
    const o = [(mx / ml) * bow, (my / ml) * bow];
    cubicWire(`l-${e.from}-${e.to}-${e.rel}`, [a, [a[0] + o[0], a[1] + o[1]], [b[0] + o[0], b[1] + o[1]], b], { a: e.to, b: e.from, rel: e.rel, tier: "lateral" }, { wires, spots, leaders }, 0.5);
  }

  labels.unshift({ slug: here.slug, node: here, x: S[0] + 30, y: S[1] - 70, w: 250, align: "left", here: true, sr: "" });
  leaders.push({ key: "ld-here", d: `M${S[0] + 34} ${S[1] - 44} L${S[0] + rs * 0.7} ${S[1] - rs * 0.7}`, cls: "nv-leader--here" });

  const under = (
    <>
      {trunks}
      <path d={`M${S[0] + rs - 2} ${S[1] - 6} L${S[0] + 50} ${S[1] - 2} L${S[0] + 50} ${S[1] + 2} L${S[0] + rs - 2} ${S[1] + 6} Z`} className="nv-hillock" />
      <path d={`M${S[0] + 48} ${S[1]} L${xEnd} ${S[1]}`} className="nv-axon" />
      {M.segs}
      {!down.length ? growthCone(xEnd, S[1]) : null}
      <g style={{ fontSize: 9 }}>
        <Anat x={S[0] - 40} y={20} anchor="middle">dendrites</Anat>
        <Anat x={S[0]} y={S[1] + rs + 16} anchor="middle">cell body</Anat>
        <Anat x={S[0] + 56} y={S[1] + 22} anchor="start">axon hillock</Anat>
        <Anat x={(S[0] + xEnd) / 2} y={S[1] + 22} anchor="middle">myelin · nodes of Ranvier</Anat>
        <Anat x={xEnd} y={S[1] + 40} anchor="middle">{down.length ? "axon terminals" : "growth cone"}</Anat>
        {up.some((g) => g.rel === "cut") ? <Anat x={S[0] - 60} y={H - 10} anchor="middle">pruned branches</Anat> : null}
      </g>
    </>
  );
  return { w: W, h: H, wires, spots, labels, heads, notes, leaders, under, over: (s) => fire(s, S, rs, nodes) };
}

function growthCone(x: number, y: number) {
  return (
    <g className="nv-cone">
      <path d={`M${x - 6} ${y} Q${x + 4} ${y - 10} ${x + 12} ${y - 6} Q${x + 8} ${y} ${x + 12} ${y + 6} Q${x + 4} ${y + 10} ${x - 6} ${y} Z`} />
      {[-14, -7, 0, 7, 14].map((v) => (
        <path key={v} d={`M${x + 10} ${y + v * 0.4} l${12 + Math.abs(v) * 0.3} ${v}`} />
      ))}
    </g>
  );
}

function entryNarrow(scope: Scope, W: number): Drawing {
  const here = scope.here!;
  const up = scope.groups.filter((g) => g.dir === "up");
  const down = scope.groups.filter((g) => g.dir === "down");
  const tx = 40;
  const bx = 62;
  const lx = 74;
  const wires: Wire[] = [];
  const spots: Spot[] = [];
  const leaders: NonNullable<Drawing["leaders"]> = [];
  const labels: Lbl[] = [];
  const heads: NonNullable<Drawing["heads"]> = [];
  const pt = new Map<string, [number, number]>();
  const U = stackRows(up, 8, 40, 28);
  const somaY = 8 + U.h + 34;
  const rs = 13;
  for (const h of U.heads) heads.push({ x: lx, y: h.y, text: h.g.label, align: "left", rel: h.g.rel, w: W - lx - 8 });
  const firstY = U.rows.size ? Math.min(...U.rows.values()) : somaY;
  for (const g of up) {
    for (const m of g.members) {
      const y = U.rows.get(m.slug)!;
      labels.push({ slug: m.slug, node: m, x: lx, y, w: W - lx - 8, align: "left", sr: `${g.label}: ` });
      const pts = [[bx, y], [tx + 6, y], [tx, y + 4], [tx, y + 18]];
      if (g.rel === "cut") {
        cubicWire(`m-${m.slug}`, pts, { a: m.slug, b: here.slug, rel: "cut", tier: "main" }, { wires, spots, leaders }, 0.45);
        spots.push({ slug: m.slug, x: bx, y, shape: "hollow" });
      } else {
        wires.push({ key: `m-${m.slug}`, d: `${cubic(pts)} L${tx} ${somaY - rs}`, a: m.slug, b: here.slug, rel: g.rel, tier: "main" });
        spots.push({ slug: m.slug, x: bx, y, shape: "bouton" });
      }
      pt.set(m.slug, [bx, y]);
    }
  }
  labels.push({ slug: here.slug, node: here, x: lx, y: somaY, w: W - lx - 8, align: "left", here: true, sr: "" });
  const a0 = somaY + rs + 10;
  const aEnd = a0 + 3 * 33;
  const M = myelin(a0, aEnd, tx, true);
  const nodes: [number, number][] = M.nodes.map((y) => [tx, y]);
  const D = stackRows(down, aEnd + 16, 40, 28);
  for (const h of D.heads) heads.push({ x: lx, y: h.y, text: h.g.label, align: "left", rel: h.g.rel, w: W - lx - 8 });
  for (const g of down) {
    for (const m of g.members) {
      const y = D.rows.get(m.slug)!;
      labels.push({ slug: m.slug, node: m, x: lx, y, w: W - lx - 8, align: "left", sr: `${g.label}: ` });
      wires.push({ key: `m-${m.slug}`, d: `M${tx} ${somaY + rs} L${tx} ${aEnd} C${tx} ${y - 6} ${tx + 6} ${y} ${bx} ${y}`, a: here.slug, b: m.slug, rel: g.rel, tier: "main" });
      spots.push({ slug: m.slug, x: bx, y, shape: "bouton" });
      pt.set(m.slug, [bx, y]);
    }
  }
  const notes: NonNullable<Drawing["notes"]> = [];
  let H = aEnd + 16 + D.h;
  if (!down.length) {
    notes.push({ x: lx, y: aEnd + 14, w: W - lx - 8, text: "Still growing. Nothing is built on this yet.", align: "left" });
    H = aEnd + 44;
  }
  for (const e of scope.edges) {
    if (e.from === here.slug || e.to === here.slug) continue;
    const a = pt.get(e.to);
    const b = pt.get(e.from);
    if (!a || !b) continue;
    const bow = clamp(Math.abs(b[1] - a[1]) * 0.25, 16, 46);
    cubicWire(`l-${e.from}-${e.to}-${e.rel}`, [a, [a[0] - bow * 1.3, a[1]], [b[0] - bow * 1.3, b[1]], b], { a: e.to, b: e.from, rel: e.rel, tier: "lateral" }, { wires, spots, leaders }, 0.5);
  }
  const under = (
    <>
      <path d={`M${tx} ${firstY} V${somaY - rs}`} className="nv-trunk" />
      <path d={`M${tx} ${somaY + rs} V${aEnd}`} className="nv-axon" />
      {M.segs}
      {!down.length ? <g transform={`rotate(90 ${tx} ${aEnd})`}>{growthCone(tx, aEnd)}</g> : null}
    </>
  );
  return { w: W, h: H, wires, spots, labels, heads, notes, leaders, under, over: (s) => fire(s, [tx, somaY], rs, nodes) };
}

const HUB_SECTIONS: { title: string; kinds: Kind[] }[] = [
  { title: "Photoreceptors · sources", kinds: ["source"] },
  { title: "Pruned · dead ends", kinds: ["dead-end"] },
  { title: "Bipolar cells · patterns", kinds: ["pattern"] },
  { title: "Horizontal cells · principles", kinds: ["principle"] },
  { title: "Ganglion cells · interfaces", kinds: ["interface"] },
];

/** A cell drawn small, the way Cajal drew each type. */
function glyph(kind: Kind, x: number, y: number, slug: string): ReactNode {
  switch (kind) {
    case "source":
      return (
        <g key={slug} className="nv-glyph">
          <rect x={x - 15} y={y - 2.5} width={10} height={5} rx={2.5} />
          <circle cx={x - 1} cy={y} r={2.6} />
          <path d={`M${x + 2} ${y} h6`} />
        </g>
      );
    case "dead-end":
      return (
        <g key={slug} className="nv-glyph nv-glyph--dead">
          <rect x={x - 15} y={y - 2.5} width={10} height={5} rx={2.5} />
          <circle cx={x - 1} cy={y} r={2.6} />
          <path d={`M${x + 2} ${y} h2 M${x + 6} ${y} h2`} />
        </g>
      );
    case "pattern":
      return (
        <g key={slug} className="nv-glyph">
          <path d={`M${x - 14} ${y - 3} l5 3 l-5 3 M${x - 9} ${y} h5`} />
          <ellipse cx={x - 1} cy={y} rx={3.4} ry={2.4} />
          <path d={`M${x + 2.4} ${y} h6`} />
        </g>
      );
    case "principle":
      return (
        <g key={slug} className="nv-glyph">
          <path d={`M${x - 16} ${y + 2} q4 -4 8 -2 M${x + 8} ${y + 2} q-4 -4 -8 -2`} />
          <ellipse cx={x} cy={y} rx={5} ry={2.2} />
        </g>
      );
    default:
      return (
        <g key={slug} className="nv-glyph">
          <path d={`M${x - 14} ${y - 5} L${x - 4} ${y} M${x - 14} ${y + 5} L${x - 4} ${y} M${x - 15} ${y} H${x - 4}`} />
          <circle cx={x} cy={y} r={3.8} />
          <path d={`M${x + 4} ${y} h8`} />
        </g>
      );
  }
}

function hubWide(scope: Scope, W: number): Drawing {
  const wires: Wire[] = [];
  const spots: Spot[] = [];
  const leaders: NonNullable<Drawing["leaders"]> = [];
  const labels: Lbl[] = [];
  const heads: NonNullable<Drawing["heads"]> = [];
  const glyphs: ReactNode[] = [];
  const cols: { x: number; kinds: Kind[]; title: string }[] = [
    { x: 34, kinds: ["source", "dead-end"], title: "Photoreceptors · sources" },
    { x: W * 0.34, kinds: ["pattern"], title: "Bipolar cells · patterns" },
    { x: W * 0.64, kinds: ["interface"], title: "Ganglion cells · interfaces" },
  ];
  const lw = W * 0.3 - 70;
  const pos = new Map<string, { x: number; y: number; kind: Kind; col: number }>();
  let maxY = 0;
  cols.forEach((c, ci) => {
    heads.push({ x: c.x - 16, y: 18, text: c.title, align: "left", w: lw + 20 });
    let y = 60;
    for (const kind of c.kinds) {
      const g = scope.groups.find((g) => g.kind === kind);
      if (!g) continue;
      if (c.kinds.length > 1 && kind === "dead-end") {
        y += 8;
        heads.push({ x: c.x - 16, y, text: "Pruned · dead ends", align: "left", w: lw });
        y += 30;
      }
      for (const m of g.members) {
        pos.set(m.slug, { x: c.x, y, kind, col: ci });
        glyphs.push(glyph(kind, c.x, y, m.slug));
        spots.push({ slug: m.slug, x: c.x - 1, y, shape: kind === "dead-end" ? "hollow" : "dot" });
        labels.push({ slug: m.slug, node: m, x: c.x + 16, y, w: lw, align: "left", sr: `${m.kindLabel}: ` });
        y += 44;
      }
    }
    maxY = Math.max(maxY, y);
  });
  // Horizontal cells: a band under everything.
  const prin = scope.groups.find((g) => g.kind === "principle")?.members ?? [];
  const bandY = maxY + 70;
  heads.push({ x: 18, y: bandY - 40, text: "Horizontal cells · principles", align: "left", w: 300 });
  prin.forEach((m, i) => {
    const x = 34 + i * ((W - 60) / Math.max(prin.length, 1));
    pos.set(m.slug, { x, y: bandY, kind: "principle", col: -1 });
    glyphs.push(glyph("principle", x, bandY, m.slug));
    spots.push({ slug: m.slug, x, y: bandY, shape: "dot" });
    labels.push({ slug: m.slug, node: m, x: x + 16, y: bandY, w: (W - 60) / Math.max(prin.length, 1) - 30, align: "left", sr: `${m.kindLabel}: ` });
  });
  const H = bandY + 40;

  // Optic nerve: every ganglion cell's axon leaves to the right.
  const nerveY = 60 + (maxY - 60) / 2 - 20;
  const gang = [...pos.entries()].filter(([, p]) => p.kind === "interface");
  for (const [slug, p] of gang) {
    glyphs.push(<path key={`ax-${slug}`} d={`M${p.x + lw + 18} ${p.y} C${W - 50} ${p.y} ${W - 60} ${nerveY} ${W - 8} ${nerveY}`} className="nv-axon nv-axon--thin" />);
  }

  const outX = (p: { x: number }) => p.x + 16 + lw + 2;
  let loop = 0;
  for (const e of scope.edges) {
    const a = pos.get(e.to)!;
    const b = pos.get(e.from)!;
    let p: number[][];
    if (a.kind === "principle") {
      const A = [a.x, a.y - 6];
      const B = [b.x - 18, b.y];
      p = [A, [A[0], A[1] - 60], [B[0] - 40, B[1]], B];
    } else if (b.kind === "principle") {
      const A = [outX(a), a.y];
      const B = [b.x, b.y - 6];
      p = [A, [A[0] + 40, A[1]], [B[0], B[1] - 70], B];
    } else if (b.col > a.col) {
      const A = [outX(a), a.y];
      const B = [b.x - 18, b.y];
      p = [A, [A[0] + 46, A[1]], [B[0] - 46, B[1]], B];
    } else {
      const A = [outX(a), a.y];
      const B = [b.x - 18, b.y];
      const yTop = 36 - (loop++ % 4) * 4;
      p = [A, [A[0] + 50, yTop], [B[0] - 50, yTop], B];
    }
    cubicWire(`e-${e.from}-${e.to}-${e.rel}`, p, { a: e.to, b: e.from, rel: e.rel, tier: "lateral" }, { wires, spots, leaders }, 0.4);
  }

  const under = (
    <>
      {glyphs}
      <path d={`M${W - 120} ${nerveY} H${W - 8}`} className="nv-nerve" />
      <g style={{ fontSize: 9 }}>
        <Anat x={W - 10} y={nerveY - 10} anchor="end">optic nerve →</Anat>
        <Anat x={10} y={H - 8} anchor="start">light enters from the left</Anat>
      </g>
    </>
  );
  return { w: W, h: H, wires, spots, labels, heads, leaders, under };
}
