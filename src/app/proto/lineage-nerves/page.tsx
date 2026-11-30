import type { Metadata } from "next";
import "@/app/making/making.css";
import { getMakingGraph, getTrail } from "@/lib/content/making";
import { readRail } from "@/lib/content/read/rail";
import type { TrailMap } from "@/proto/lineage-nerves/dial/data";
import { Harness } from "@/proto/lineage-nerves/Harness";
import { monthT } from "@/proto/lineage-nerves/model";

export const metadata: Metadata = {
  title: "Proto · lineage dial",
  robots: { index: false, follow: false },
};

/** Throwaway: the /making lineage as a half watch dial, several directions, on real data. */
export default function ProtoLineageNervesPage() {
  const { nodes, edges } = getMakingGraph();
  const link = (n?: { href: string; title: string; kindLabel: string }) => (n ? { href: n.href, title: n.title, kindLabel: n.kindLabel } : undefined);
  const trail: TrailMap = Object.fromEntries(
    nodes.map((n) => {
      const t = getTrail(n.slug);
      return [n.slug, { prev: link(t.prev), next: link(t.next) }];
    }),
  );
  return (
    <Harness
      nodes={nodes.map((n) => ({ slug: n.slug, href: n.href, title: n.title, kind: n.kind, kindLabel: n.kindLabel, made: n.made, tldr: n.tldr, image: n.image, t: monthT(n.made) }))}
      edges={edges}
      rail={readRail({ shelf: "making", href: "/making" })}
      trail={trail}
    />
  );
}
