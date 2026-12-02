/**
 * The lineage dial's reading of the making graph, safe for the client: every
 * entry by kind and date, and how two entries relate in words. The labels are
 * copies of the server module's (lib/content/making), which can't be imported
 * here; the types come from there.
 */

import type { Kind, MakingEdge, MakingNode, Rel } from "@/lib/content/making";

export const RELS: Record<Rel, { out: string; back: string }> = {
  from: { out: "Came from", back: "Led to" },
  uses: { out: "Built with", back: "Used by" },
  obeys: { out: "Obeys", back: "Holds for" },
  through: { out: "Seen through", back: "A way of seeing" },
  cut: { out: "Thrown away to get here", back: "Cut for" },
};
const KIND_ORDER: Kind[] = ["interface", "pattern", "principle", "source", "dead-end"];
const KIND_PLURAL: Record<Kind, string> = {
  interface: "Interfaces",
  pattern: "Patterns",
  principle: "Principles",
  source: "Sources",
  "dead-end": "Dead ends",
};

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Months into the year from a printed date ("4 May 2026" is about 4.1), or null when it names no month. */
function monthT(made: string): number | null {
  const m = made.toLowerCase().match(/(?:(\d{1,2})\s+(?:to\s+\d{1,2}\s+)?)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/);
  if (!m) return null;
  return MONTHS.indexOf(m[2]) + ((m[1] ? Number(m[1]) : 15) - 1) / 31;
}

export interface KindRun {
  kind: Kind;
  label: string;
  from: number;
  to: number;
}
export interface Ordered {
  list: MakingNode[];
  groups: KindRun[];
  index: Map<string, number>;
}

/** Every entry by kind, oldest first inside a kind. */
export function order(nodes: MakingNode[]): Ordered {
  const t = new Map(nodes.map((n) => [n.slug, monthT(n.made) ?? -1]));
  const byT = (a: MakingNode, b: MakingNode) => t.get(a.slug)! - t.get(b.slug)! || a.title.localeCompare(b.title);
  const list: MakingNode[] = [];
  const groups: KindRun[] = [];
  for (const kind of KIND_ORDER) {
    const ms = nodes.filter((n) => n.kind === kind).sort(byT);
    if (!ms.length) continue;
    groups.push({ kind, label: KIND_PLURAL[kind], from: list.length, to: list.length + ms.length - 1 });
    list.push(...ms);
  }
  return { list, groups, index: new Map(list.map((n, i) => [n.slug, i])) };
}

/** How `other` relates to `focus`, in the focus entry's words. */
export function relWord(edges: MakingEdge[], focus: string, other: string): string | undefined {
  const e = edges.find((x) => (x.from === focus && x.to === other) || (x.to === focus && x.from === other));
  if (!e) return undefined;
  return e.from === focus ? RELS[e.rel].out : RELS[e.rel].back;
}

/** Counts of the focus entry's links, by relation, as one short line. */
export function relSummary(edges: MakingEdge[], focus: string): string {
  const counts = new Map<string, number>();
  for (const e of edges) {
    if (e.from === focus) counts.set(RELS[e.rel].out, (counts.get(RELS[e.rel].out) ?? 0) + 1);
    else if (e.to === focus) counts.set(RELS[e.rel].back, (counts.get(RELS[e.rel].back) ?? 0) + 1);
  }
  return [...counts].map(([k, n]) => `${k} ${n}`).join(" · ");
}
