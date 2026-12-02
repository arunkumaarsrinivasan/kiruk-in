import type { Metadata } from "next";
import { ReadWheel } from "@/components/read/wheel/ReadWheel";
import { getReadDirectory } from "@/lib/content/read/directory";
import { getReadWheel } from "@/lib/content/read/wheel";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Read",
  description: "Everything by Arun Kumaar Sreenivasan (Kiruk) that is written to be read: essays, how this site was made, the work in words, and the skills he builds with.",
  alternates: { canonical: "/notebook" },
};

/**
 * Read's home: every page as one card file you turn (docs/READ_DIRECTORY_PLAN.md).
 * `?q=` arrives as the wheel's search; `#life`, `#work` and the rest turn it to that shelf.
 */
export default async function NotebookPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const all = getReadDirectory();
  const { shelves, pages } = getReadWheel();

  const notebookJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE_URL}/notebook#page`,
    url: `${SITE_URL}/notebook`,
    name: "Read — Kiruk Studio",
    description:
      "Everything by Arun Kumaar Sreenivasan (Kiruk), a design engineer in Bengaluru, that is written to be read: essays, how this site was made, the work in words, and the skills he builds with.",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    about: { "@id": `${SITE_URL}/#person` },
    hasPart: all.map((s) => ({ "@type": "CreativeWorkSeries", name: s.title, description: s.blurb, url: `${SITE_URL}/notebook#${s.id}` })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(notebookJsonLd) }} />
      <ReadWheel shelves={shelves} pages={pages} initialQuery={q.trim()} />
    </>
  );
}
