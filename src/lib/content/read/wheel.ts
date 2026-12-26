import "server-only";
import { cache } from "react";
import { readingTime } from "@/lib/content";
import { getLineageEdges, getMakingEntry, getMakingNode } from "@/lib/content/making";
import { getNotebookEntry } from "@/lib/content/notebook";
import { getPracticeEntry } from "@/lib/content/practice";
import { getSkill } from "@/lib/content/skills";
import { getWorkCases } from "@/lib/content/work";
import { getReadDirectory, type ReadShelf } from "./directory";
import { sectionsOf } from "./rail";

/**
 * The Read directory flattened for the wheel (src/components/read/wheel):
 * every page in shelf order, with its reading time, its section headings and
 * the pages it is linked to. Plain objects, safe to hand to a client
 * component. Built from the same directory as every rail, so it never drifts.
 */

export type ShelfId = ReadShelf["id"];

export interface WheelShelf {
  id: ShelfId;
  title: string;
  kind: string;
  blurb: string;
  note: string;
  href?: string;
  hrefLabel?: string;
  count: number;
}

export interface WheelPage {
  shelf: ShelfId;
  /** The group it sits in on its shelf: "Patterns", "Dead ends", "Web", or the shelf's own kind. */
  kind: string;
  title: string;
  href?: string;
  summary?: string;
  meta?: string;
  image?: string;
  stat?: { value: string; label: string };
  /** Reading time in minutes, where the page is a file with words in it. */
  minutes?: number;
  /** The page's own section headings, in order. */
  sections?: string[];
  /** Addresses of the pages this one is linked to. */
  links?: string[];
}

/** The words behind a page, where the page is a file, so every card can say how long it takes. */
function bodyOf(href: string): string | undefined {
  const [, root, a, b] = href.split("/");
  if (root === "notebook") return getNotebookEntry(a)?.body;
  if (root === "making") return getMakingEntry(a)?.body;
  if (root === "practice") return getPracticeEntry(a)?.body;
  if (root === "skills") return getSkill(a)?.body;
  if (root === "work" && b === "read") return getWorkCases().find((c) => c.frontmatter.project === a)?.body;
  return undefined;
}

/** The other making-of entries this one is wired to, by address. */
function linksOf(href: string): string[] {
  const [, root, slug] = href.split("/");
  if (root !== "making") return [];
  const others = new Set(getLineageEdges(slug).flatMap((e) => [e.from, e.to]).filter((s) => s !== slug));
  return [...others].map((s) => getMakingNode(s)?.href).filter((t): t is string => Boolean(t)).slice(0, 5);
}

/** Cached per request. Treat as read-only. */
export const getReadWheel = cache(function getReadWheel(): { shelves: WheelShelf[]; pages: WheelPage[] } {
  const all = getReadDirectory();

  const shelves: WheelShelf[] = all.map((s) => ({
    id: s.id,
    title: s.title,
    kind: s.kind,
    blurb: s.blurb,
    note: s.note,
    href: s.href,
    hrefLabel: s.hrefLabel,
    count: s.count,
  }));

  const pages: WheelPage[] = all.flatMap((s) =>
    s.groups.flatMap((g) =>
      g.pages.map((p): WheelPage => {
        const body = p.href ? bodyOf(p.href) : undefined;
        return {
          shelf: s.id,
          kind: g.label ?? s.kind,
          title: p.title,
          href: p.href,
          summary: p.summary,
          meta: p.meta,
          image: p.image,
          stat: p.stat,
          // rounded up, as the pages themselves say it
          minutes: body ? Math.max(1, Math.ceil(Number(readingTime(body).minutes.toFixed(2)))) : undefined,
          sections: body ? sectionsOf(body).slice(0, 6).map((x) => x.text) : [],
          links: p.href ? linksOf(p.href) : [],
        };
      }),
    ),
  );

  return { shelves, pages };
});
