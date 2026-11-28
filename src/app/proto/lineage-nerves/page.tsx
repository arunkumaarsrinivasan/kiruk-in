import type { Metadata } from "next";
import "@/app/making/making.css";
import { getMakingGraph } from "@/lib/content/making";
import { readRail } from "@/lib/content/read/rail";
import { Harness } from "@/proto/lineage-nerves/Harness";
import { monthT } from "@/proto/lineage-nerves/model";

export const metadata: Metadata = {
  title: "Proto · lineage as nerves",
  robots: { index: false, follow: false },
};

/** Throwaway: three nerve-map directions for the /making lineage, on real data. */
export default function ProtoLineageNervesPage() {
  const { nodes, edges } = getMakingGraph();
  return (
    <Harness
      nodes={nodes.map((n) => ({ slug: n.slug, href: n.href, title: n.title, kind: n.kind, kindLabel: n.kindLabel, made: n.made, tldr: n.tldr, image: n.image, t: monthT(n.made) }))}
      edges={edges}
      rail={readRail({ shelf: "making", href: "/making" })}
    />
  );
}
