import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { shareImage, shareMedia } from "@/lib/link-previews/share-image";
import { getNotebookEntries, getNotebookEntry, getNotebookNeighbors } from "@/lib/content/notebook";
import { renderMdx, readingTime } from "@/lib/content";
import { mdxComponents } from "@/components/blog/MdxComponents";
import { NotebookArticle, NotebookReaderBody, NotebookViewProvider } from "@/components/notebook";
import { buildAgentMarkdown, parseNotebookView } from "@/lib/notebook";
import { resolveRelated } from "@/lib/content/related";
import { SITE_URL } from "@/lib/site";
import { PERSON_ID } from "@/lib/identity";
import { JsonLd } from "@/components/seo/DocPage";
import { ReadShell } from "@/components/read/ReadShell";
import { EyeRead } from "@/components/read/eye/EyeRead";
import { getEyePages, nextOnShelf } from "@/components/read/eye/EyeSurface";
import "@/components/read/read.css";
import { readRail, sectionsOf } from "@/lib/content/read/rail";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams(): Array<{ slug: string }> {
  return getNotebookEntries().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getNotebookEntry(slug);
  if (!post) return { title: "Notebook" };
  const { title, excerpt, date } = post.summary;
  const url = `/notebook/${slug}`;
  return {
    // the notebook layout's plain title drops the root template, so the name goes on here
    title: { absolute: `${title} — Arun Kumaar Sreenivasan` },
    description: excerpt,
    alternates: {
      canonical: url,
      types: {
        "text/markdown": `${url}/agent.md`,
      },
    },
    openGraph: {
      type: "article",
      title,
      description: excerpt,
      url,
      publishedTime: date,
      ...shareMedia(url),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: excerpt,
      images: [shareImage(url)],
    },
  };
}

export default async function NotebookArticlePage({ params }: PageProps) {
  const { slug } = await params;
  const post = getNotebookEntry(slug);
  if (!post) notFound();

  const { summary } = post;
  const readStats = readingTime(post.body);
  const content = await renderMdx(post.body, mdxComponents as never);
  const notebookFm = post.frontmatter as unknown as Record<string, unknown>;
  const notebookView = parseNotebookView(notebookFm);
  const { prev, next } = getNotebookNeighbors(slug);
  const related = resolveRelated(post.frontmatter.related);
  const tags = [...summary.domain, ...summary.tags.filter((tag) => !summary.domain.includes(tag))];
  const wide = notebookView.layout === "spread" || notebookView.fit;
  const substackUrl =
    "substack" in post.frontmatter ? post.frontmatter.substack : undefined;
  const agentMarkdown = buildAgentMarkdown({
    title: summary.title,
    excerpt: summary.excerpt,
    date: summary.date,
    slug: summary.slug,
    body: post.body,
    siteUrl: SITE_URL,
    substackUrl,
  });

  const article = (
    <NotebookArticle
      summary={summary}
      minutes={readStats.text}
      wide={wide}
      prev={prev}
      next={next}
      related={related}
      tags={tags}
      agentMarkdown={agentMarkdown}
      substackUrl={substackUrl}
    >
      <NotebookViewProvider view={notebookView}>
        <NotebookReaderBody frontmatter={notebookFm} eye={!wide}>
          {content}
        </NotebookReaderBody>
      </NotebookViewProvider>
    </NotebookArticle>
  );

  // a spread or fit-to-height essay is laid out as pages side by side: it keeps the rail
  if (wide) return <ReadShell rail={readRail({ shelf: "life", href: `/notebook/${slug}`, sections: sectionsOf(post.body) })}>{article}</ReadShell>;

  // every other essay is read inside the eye, the essay's own head, body and foot kept as they are
  const here = `/notebook/${slug}`;
  const pages = getEyePages();
  const url = `${SITE_URL}/notebook/${slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    url,
    mainEntityOfPage: url,
    headline: summary.title,
    description: summary.excerpt,
    inLanguage: "en",
    author: { "@id": PERSON_ID },
    publisher: { "@id": PERSON_ID },
    ...(summary.date ? { datePublished: summary.date, dateModified: summary.date } : {}),
    image: new URL(shareImage(`/notebook/${slug}`).url, SITE_URL).href,
    wordCount: readStats.words,
    keywords: tags.join(", "),
    isPartOf: { "@type": "Blog", "@id": `${SITE_URL}/notebook#blog`, name: "Notebook", url: `${SITE_URL}/notebook` },
  };

  return (
    <EyeRead pageKey={`notebook-${slug}`} here={here} title={summary.title} pages={pages} sections={sectionsOf(post.body)} linked={[]} next={nextOnShelf(pages, here)} bare>
      <JsonLd data={[jsonLd]} />
      {article}
    </EyeRead>
  );
}
