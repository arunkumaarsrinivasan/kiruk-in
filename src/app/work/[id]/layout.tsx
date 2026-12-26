import type { Metadata } from "next";
import type { ReactNode } from "react";
import { portfolioData } from "@/data/portfolio-data";
import { SHARE_IMAGE } from "@/lib/site";
import { getProjectCoverLabel } from "@/data/project-media";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const project = portfolioData.projects.find((p) => p.id === id);
  if (!project) return { title: "Project not found" };
  // The nested work layout drops the root title template, so the name is set here.
  const title = `${getProjectCoverLabel(project.id, project.title)}: case study — Arun Kumaar Sreenivasan`;
  return {
    title: { absolute: title },
    description: project.description,
    alternates: {
      canonical: `/work/${project.id}`,
      // the same page as plain Markdown, for readers and engines the desktop cannot serve
      types: { "text/markdown": `/work/${project.id}/agent.md` },
    },
    openGraph: { images: [SHARE_IMAGE], title, description: project.description, url: `/work/${project.id}` },
  };
}

export default function WorkIdLayout({ children }: { children: ReactNode }) {
  return children;
}
