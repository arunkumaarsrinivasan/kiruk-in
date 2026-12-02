import "server-only";
import { getMakingGraph } from "@/lib/content/making";
import { monthT, type PEdge, type PNode } from "../model";

/** Throwaway: the whole making graph in the shape the eyeball prototype reads. */
export function protoGraph(): { nodes: PNode[]; edges: PEdge[] } {
  const { nodes, edges } = getMakingGraph();
  return {
    nodes: nodes.map((n) => ({ slug: n.slug, href: n.href, title: n.title, kind: n.kind, kindLabel: n.kindLabel, made: n.made, tldr: n.tldr, image: n.image, t: monthT(n.made) })),
    edges,
  };
}
