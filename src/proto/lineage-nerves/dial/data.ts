/**
 * Throwaway (/proto/lineage-nerves): ordering, trail and a scale test for the
 * dial. The scale test adds made-up entries and links after the real ones so
 * the dial can be judged at 60 and 200 entries; their links go nowhere.
 */

import { KIND_ORDER, KIND_PLURAL, RELS, type Kind, type PEdge, type PNode, type Rel } from "../model";

export interface TrailLink {
  href: string;
  title: string;
  kindLabel: string;
}
export type TrailMap = Record<string, { prev?: TrailLink; next?: TrailLink }>;

export interface Group {
  kind: Kind;
  label: string;
  from: number;
  to: number;
}
export interface Ordered {
  list: PNode[];
  groups: Group[];
  index: Map<string, number>;
}

/** Every entry by kind, oldest first inside a kind. */
export function order(nodes: PNode[]): Ordered {
  const byT = (a: PNode, b: PNode) => (a.t ?? -1) - (b.t ?? -1) || a.title.localeCompare(b.title);
  const list: PNode[] = [];
  const groups: Group[] = [];
  for (const kind of KIND_ORDER) {
    const ms = nodes.filter((n) => n.kind === kind).sort(byT);
    if (!ms.length) continue;
    groups.push({ kind, label: KIND_PLURAL[kind], from: list.length, to: list.length + ms.length - 1 });
    list.push(...ms);
  }
  return { list, groups, index: new Map(list.map((n, i) => [n.slug, i])) };
}

/** How `other` relates to `focus`, in the focus entry's words. */
export function relWord(edges: PEdge[], focus: string, other: string): string | undefined {
  const e = edges.find((x) => (x.from === focus && x.to === other) || (x.to === focus && x.from === other));
  if (!e) return undefined;
  return e.from === focus ? RELS[e.rel].out : RELS[e.rel].back;
}

/** Counts of the focus entry's links, by relation, as one short line. */
export function relSummary(edges: PEdge[], focus: string): string {
  const counts = new Map<string, number>();
  for (const e of edges) {
    if (e.from === focus) counts.set(RELS[e.rel].out, (counts.get(RELS[e.rel].out) ?? 0) + 1);
    else if (e.to === focus) counts.set(RELS[e.rel].back, (counts.get(RELS[e.rel].back) ?? 0) + 1);
  }
  return [...counts].map(([k, n]) => `${k} ${n}`).join(" · ");
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const A = ["Lid", "Iris", "Cornea", "Blink", "Phosphor", "Grid", "Halftone", "Worker", "Shader", "Page", "Gaze", "Brow", "Lash", "Pupil", "Tube", "Dither", "Scanline", "Caruncle", "Sclera", "Tear film"];
const B = ["timing", "study", "round 3", "second pass", "rule", "notes", "cut", "budget", "measure", "test", "sketch", "rejects", "in a worker", "on phones"];
const LONG = [
  "Why the 1997 hover state lost to the 2000 typed words",
  "What the 2009 finger taught the 2013 component kit",
  "Measuring a blink against a sixty-frame budget on a cheap laptop",
  "The three ways a cornea can reflect a page and the one we kept",
];
const KINDS: Kind[] = ["interface", "pattern", "pattern", "principle", "source", "source", "dead-end", "dead-end"];
const REL_FOR: Record<Kind, Rel> = { interface: "from", pattern: "uses", principle: "obeys", source: "from", "dead-end": "cut" };
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function synth(nodes: PNode[], edges: PEdge[], total: number): { nodes: PNode[]; edges: PEdge[] } {
  if (total <= nodes.length) return { nodes, edges };
  const r = rng(7);
  const out = [...nodes];
  const outE = [...edges];
  for (let i = nodes.length; i < total; i++) {
    const kind = KINDS[Math.floor(r() * KINDS.length)];
    const t = r() * 10.9;
    const day = 1 + Math.floor((t % 1) * 28);
    const title = r() < 0.08 ? LONG[Math.floor(r() * LONG.length)] : `${A[Math.floor(r() * A.length)]} ${B[Math.floor(r() * B.length)]}`;
    const slug = `test-${i}`;
    out.push({
      slug,
      href: `#${slug}`,
      title,
      kind,
      kindLabel: { interface: "Interface", pattern: "Pattern", principle: "Principle", source: "Source", "dead-end": "Dead end" }[kind],
      made: `${day} ${MONTH[Math.floor(t)]} 2026`,
      tldr: "Test entry for the scale check. It is not real content.",
      t,
    });
    const k = 1 + Math.floor(r() * 3);
    for (let j = 0; j < k; j++) {
      // Earlier entries get linked more: a few become hubs, as they would.
      const to = out[Math.floor(Math.pow(r(), 1.8) * i)];
      if (!to || to.slug === slug || outE.some((e) => e.from === slug && e.to === to.slug)) continue;
      outE.push({ from: slug, to: to.slug, rel: REL_FOR[to.kind] });
    }
  }
  return { nodes: out, edges: outE };
}
