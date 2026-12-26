import type { Metadata } from "next";
import { ReadDial } from "@/components/read/dial/ReadDial";
import { getReadDirectory } from "@/lib/content/read/directory";
import { getReadWheel } from "@/lib/content/read/wheel";
import { SITE_URL } from "@/lib/site";
import { IndexText } from "@/components/seo/IndexText";

export const metadata: Metadata = {
  title: "Read",
  description: "Everything by Arun Kumaar Sreenivasan (Kiruk) that is written to be read: essays, how this site was made, the work in words, and the skills he builds with.",
  alternates: { canonical: "/notebook" },
};

/**
 * Read's home: every page as one card file you turn (docs/READ_DIRECTORY_PLAN.md).
 * `?q=` arrives as the wheel's search; `#life`, `#work` and the rest turn it to that shelf.
 * The dial reads both in the browser: asking for `searchParams` here would render the
 * page on every visit (2 s from cold) instead of serving it from the edge.
 */
export default function NotebookPage() {
  const all = getReadDirectory();
  const { shelves, pages } = getReadWheel();

  const notebookJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE_URL}/notebook#page`,
    url: `${SITE_URL}/notebook`,
    name: "Read — Arun Kumaar Sreenivasan",
    description:
      "Everything by Arun Kumaar Sreenivasan (Kiruk), a design engineer in Bengaluru, that is written to be read: essays, how this site was made, the work in words, and the skills he builds with.",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    about: { "@id": `${SITE_URL}/#person` },
    hasPart: all.map((s) => ({ "@type": "CreativeWorkSeries", name: s.title, description: s.blurb, url: `${SITE_URL}/notebook#${s.id}` })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(notebookJsonLd) }} />
      <IndexText
        heading="Everything to read, by Arun Kumaar Sreenivasan"
        intro="Essays, how this site was made, the work in words, and the skills it is built with. Each shelf below links to every page on it."
        sections={all.map((s) => ({
          title: s.title,
          blurb: s.blurb,
          href: s.href,
          pages: s.groups.flatMap((g) => g.pages),
        }))}
      />
      <ReadDial shelves={shelves} pages={pages} />
    </>
  );
}
