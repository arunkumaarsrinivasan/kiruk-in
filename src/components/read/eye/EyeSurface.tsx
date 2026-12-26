/**
 * A Read page read from inside the eye (EyeRead), in the visitor's era unless
 * the page belongs to one. The server half: it gathers the directory for the
 * left rim (and the next page on the shelf, when the page does not say) and
 * hands everything to the client component. Since 2026-12-02 every Read page
 * is read this way, and since 2026-12-03 the work cases (/work/<id>/read) too.
 */

import type { ReactNode } from "react";
import type { NavTrailItem } from "@/components/layout/NavTrail";
import { MAKING_FONT_VARS } from "@/components/making/fonts";
import { ReadEraSurface } from "@/components/read/ReadEraSurface";
import { getReadWheel } from "@/lib/content/read/wheel";
import { EyeRead, type EyeLinked, type EyeNext, type EyePage } from "./EyeRead";
import "@/components/read/read.css";

/** Every page of Read in the wheel's order, for the left rim. */
export function getEyePages(): EyePage[] {
  const { shelves, pages } = getReadWheel();
  const shelfTitle = Object.fromEntries(shelves.map((s) => [s.id, s.title]));
  return pages
    .filter((p) => p.href)
    .map((p, i) => ({ n: i + 1, shelf: p.shelf, shelfTitle: shelfTitle[p.shelf] ?? p.shelf, title: p.title, href: p.href as string, image: p.image }));
}

/** What is said of a page where the one before it ends. */
function introduce(pages: EyePage[], href: string): EyeNext | undefined {
  const page = pages.find((p) => p.href === href);
  if (!page) return undefined;
  const card = getReadWheel().pages.find((p) => p.href === href);
  return { title: page.title, href, image: page.image, shelf: page.shelfTitle, summary: card?.summary, minutes: card?.minutes };
}

/** The page after this one: on its own shelf, else the first of the next shelf, and round again. No page is a dead end. */
export function nextOnShelf(pages: EyePage[], here: string): EyeNext | undefined {
  const at = pages.findIndex((p) => p.href === here);
  const after = at >= 0 ? (pages[at + 1] ?? pages[0]) : undefined;
  return after && after.href !== here ? introduce(pages, after.href) : undefined;
}

export function EyeSurface({ era, trail, pageKey, here, title, sections, linked = [], next, head, end, bodyClass, children }: {
  era?: string;
  trail: NavTrailItem[];
  pageKey: string;
  here: string;
  title: string;
  sections: { id: string; text: string }[];
  linked?: EyeLinked[];
  next?: EyeNext;
  head: ReactNode;
  end?: ReactNode;
  bodyClass?: string;
  children: ReactNode;
}) {
  const all = getEyePages();
  return (
    <ReadEraSurface era={era} trail={trail} className={`era-blog-surface read-surface rr-surface ${MAKING_FONT_VARS}`}>
      <EyeRead pageKey={pageKey} here={here} title={title} pages={all} sections={sections} linked={linked} next={next ? { ...introduce(all, next.href), ...next } : nextOnShelf(all, here)} head={head} end={end} bodyClass={bodyClass}>
        {children}
      </EyeRead>
    </ReadEraSurface>
  );
}
