/**
 * Throwaway (/proto/lineage-nerves): the making-of graph reshaped for the
 * nerve maps. Client-safe copies of the server module's labels, a date
 * parser, and the scope a map draws (one entry and its neighbours, or the hub).
 */

export type Rel = "from" | "uses" | "obeys" | "through" | "cut";
export type Kind = "interface" | "pattern" | "principle" | "dead-end" | "source";

export const REL_ORDER: Rel[] = ["from", "uses", "obeys", "through", "cut"];
export const RELS: Record<Rel, { out: string; back: string }> = {
  from: { out: "Came from", back: "Led to" },
  uses: { out: "Built with", back: "Used by" },
  obeys: { out: "Obeys", back: "Holds for" },
  through: { out: "Seen through", back: "A way of seeing" },
  cut: { out: "Thrown away to get here", back: "Cut for" },
};
export const KIND_ORDER: Kind[] = ["interface", "pattern", "principle", "source", "dead-end"];
export const KIND_PLURAL: Record<Kind, string> = {
  interface: "Interfaces",
  pattern: "Patterns",
  principle: "Principles",
  source: "Sources",
  "dead-end": "Dead ends",
};
/** The edge style a kind's own fibre wears on the hub. */
export const KIND_REL: Record<Kind, Rel> = {
  interface: "from",
  pattern: "uses",
  principle: "obeys",
  source: "through",
  "dead-end": "cut",
};

export interface PNode {
  slug: string;
  href: string;
  title: string;
  kind: Kind;
  kindLabel: string;
  made: string;
  tldr: string;
  image?: string;
  /** Months since 1 Jan 2026 (May 2026 = 4.5), or null when undated. */
  t: number | null;
}
export interface PEdge {
  from: string;
  to: string;
  rel: Rel;
}

export interface Group {
  id: string;
  label: string;
  rel: Rel;
  /** up: feeds the entry; down: fed by it; hub: a kind on the hub. */
  dir: "up" | "down" | "hub";
  kind?: Kind;
  members: PNode[];
}

export interface Scope {
  mode: "entry" | "hub";
  here?: PNode;
  groups: Group[];
  /** Every edge between nodes on the map. Signal runs from `to` to `from`. */
  edges: PEdge[];
  bySlug: Map<string, PNode>;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export function monthT(made: string): number | null {
  const m = made.toLowerCase().match(/(?:(\d{1,2})\s+(?:to\s+\d{1,2}\s+)?)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/);
  if (!m) return null;
  const month = MONTHS.indexOf(m[2]);
  const day = m[1] ? Number(m[1]) : 15;
  return month + (day - 1) / 31;
}

export function buildScope(nodes: PNode[], edges: PEdge[], slug: string): Scope {
  const bySlug = new Map(nodes.map((n) => [n.slug, n]));
  if (slug === "hub" || !bySlug.has(slug)) {
    const groups: Group[] = KIND_ORDER.map((kind) => ({
      id: kind,
      label: KIND_PLURAL[kind],
      rel: KIND_REL[kind],
      dir: "hub" as const,
      kind,
      members: nodes.filter((n) => n.kind === kind).sort(byTime),
    })).filter((g) => g.members.length);
    return { mode: "hub", groups, edges, bySlug };
  }
  const here = bySlug.get(slug)!;
  const groups: Group[] = [];
  const seen = new Set<string>([slug]);
  const take = (list: string[]) => {
    const out: PNode[] = [];
    for (const s of list) {
      if (seen.has(s)) continue;
      seen.add(s);
      out.push(bySlug.get(s)!);
    }
    return out.sort(byTime);
  };
  for (const rel of REL_ORDER) {
    const members = take(edges.filter((e) => e.from === slug && e.rel === rel).map((e) => e.to));
    if (members.length) groups.push({ id: `up-${rel}`, label: RELS[rel].out, rel, dir: "up", members });
  }
  for (const rel of REL_ORDER) {
    const members = take(edges.filter((e) => e.to === slug && e.rel === rel).map((e) => e.from));
    if (members.length) groups.push({ id: `down-${rel}`, label: RELS[rel].back, rel, dir: "down", members });
  }
  return { mode: "entry", here, groups, edges: edges.filter((e) => seen.has(e.from) && seen.has(e.to)), bySlug };
}

/** Oldest first; undated sorts as oldest. */
function byTime(a: PNode, b: PNode) {
  return (a.t ?? -1) - (b.t ?? -1) || a.title.localeCompare(b.title);
}

/** 0 = newest member of the list, 1 = oldest. */
export function ageOf(list: PNode[]): Map<string, number> {
  const ts = list.map((n) => n.t ?? -1);
  const lo = Math.min(...ts);
  const hi = Math.max(...ts);
  return new Map(list.map((n) => [n.slug, hi === lo ? 0.5 : (hi - (n.t ?? -1)) / (hi - lo)]));
}

/**
 * Spread wanted positions so neighbours sit at least `gap` apart, keeping
 * their order, inside [lo, hi]. Returns positions in the input order.
 */
export function relax(wants: number[], gap: number | number[], lo: number, hi: number): number[] {
  const order = wants.map((w, i) => ({ w, i })).sort((a, b) => a.w - b.w);
  const size = (k: number) => (typeof gap === "number" ? gap : gap[order[k].i]);
  const between = (k: number) => (size(k - 1) + size(k)) / 2;
  const pos = order.map((o) => o.w);
  for (let k = 0; k < pos.length; k++) pos[k] = Math.max(pos[k], k ? pos[k - 1] + between(k) : lo + size(0) / 2);
  const over = pos.length ? pos[pos.length - 1] + size(pos.length - 1) / 2 - hi : 0;
  if (over > 0) {
    pos[pos.length - 1] -= over;
    for (let k = pos.length - 2; k >= 0; k--) pos[k] = Math.min(pos[k], pos[k + 1] - between(k + 1));
  }
  const out: number[] = [];
  order.forEach((o, k) => (out[o.i] = pos[k]));
  return out;
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A smooth path through points (Catmull-Rom as cubic Béziers). */
export function smooth(pts: [number, number][]): string {
  if (pts.length < 2) return "";
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

export const f = (v: number) => Math.round(v * 10) / 10;

/** Point at t on a cubic Bézier. */
export function bez(p0: number[], p1: number[], p2: number[], p3: number[], t: number): [number, number] {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
}

export const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** About how tall a label is: optional kicker, a title of one or two lines, the date. */
export function labelH(title: string, w: number, kicker = false, char = 7.8): number {
  const lines = Math.min(2, Math.max(1, Math.ceil((title.length * char) / Math.max(40, w - 12))));
  return 10 + (kicker ? 14 : 0) + lines * 17 + 15;
}
