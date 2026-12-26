import Link from "next/link";
import { notFound } from "next/navigation";
import { portfolioData } from "@/data/portfolio-data";
import { getProjectCoverLabel } from "@/data/project-media";
import { getWorkCaseDigests } from "@/lib/content/work/digest";
import { buildWorkMarkdown, workMarkdownPath } from "@/lib/content/work/markdown";
import { markdownToMdxText } from "@/lib/content/read/escape";
import { renderMdx } from "@/lib/content";
import { JsonLd } from "@/components/seo/DocPage";
import { PERSON_ID } from "@/lib/identity";
import { SITE_URL } from "@/lib/site";
import { WorkDesktop } from "../components/WorkDesktop";
import { NavTrailSet } from "@/components/layout/NavTrail";

export function generateStaticParams() {
  return portfolioData.projects.map((p) => ({ id: p.id }));
}

export default async function WorkProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = portfolioData.projects.find((p) => p.id === id);
  if (!project) notFound();

  const name = getProjectCoverLabel(project.id, project.title);
  const url = `${SITE_URL}/work/${project.id}`;

  // The desktop draws the case client-side, so the server HTML would hold no
  // words. The same Markdown served at /work/<id>/agent.md goes underneath,
  // visually hidden, for search and answer engines and screen readers.
  const markdown = buildWorkMarkdown(id);
  const words = markdown
    ? await renderMdx(markdownToMdxText(markdown.replace(/^---\n[\s\S]*?\n---\n+/, "").replace(/^# .*\n+/, "")), {})
    : null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    "@id": `${url}#work`,
    url,
    name,
    headline: `${name}: case study`,
    description: project.description,
    inLanguage: "en",
    creator: { "@id": PERSON_ID },
    author: { "@id": PERSON_ID },
    dateCreated: project.timeline.startDate,
    keywords: [...project.tags, ...project.technologies].join(", "),
    encoding: { "@type": "MediaObject", encodingFormat: "text/markdown", contentUrl: `${SITE_URL}${workMarkdownPath(project.id)}` },
    isPartOf: { "@id": `${SITE_URL}/work#page` },
  };

  return (
    <div
      className="relative z-10 min-h-dvh"
      style={{
        backgroundColor: "var(--bg-main)",
        color: "var(--text-main)",
        paddingTop: "var(--simple-game-nav-bottom, 4.5rem)",
      }}
    >
      <JsonLd data={[jsonLd]} />
      <NavTrailSet items={[{ label: "Work", href: "/work" }, { label: name }]} />
      {words ? (
        <article className="sr-only" aria-label={`${name}, in words`}>
          <h2>
            {name}: case study by Arun Kumaar Sreenivasan
          </h2>
          <p>{project.description}</p>
          {words}
          <p>
            <a href={`/work/${project.id}/read`}>Read this case as a page</a> ·{" "}
            <a href={workMarkdownPath(project.id)}>Markdown</a> · <Link href="/work" prefetch={false}>All work</Link> ·{" "}
            <Link href="/hire" prefetch={false}>Hire Arun</Link>
          </p>
        </article>
      ) : null}
      <WorkDesktop title={name} focusId={project.id} cases={getWorkCaseDigests()} />
    </div>
  );
}
