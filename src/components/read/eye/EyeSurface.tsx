/**
 * A Read page read from inside the eye (EyeRead), in the visitor's era unless
 * the page belongs to one. The server half: it gathers the directory for the
 * left rim and hands everything to the client component. Pages move onto it
 * a few at a time (EYE_PAGES); the rest keep ReadSurface and its rail.
 */

import type { ReactNode } from "react";
import type { NavTrailItem } from "@/components/layout/NavTrail";
import { MAKING_FONT_VARS } from "@/components/making/fonts";
import { ReadEraSurface } from "@/components/read/ReadEraSurface";
import { getReadWheel } from "@/lib/content/read/wheel";
import { EyeRead, type EyeLinked } from "./EyeRead";
import "@/components/read/read.css";

/** The making-of entries read inside the eye so far (Arun, 2026-12-02: making first, three at a time). */
export const EYE_PAGES = new Set(["loader-eye", "inside-the-loader-eye", "page-is-the-light", "blink-cut"]);

export function EyeSurface({ era, trail, pageKey, here, title, sections, linked, next, head, end, children }: {
  era?: string;
  trail: NavTrailItem[];
  pageKey: string;
  here: string;
  title: string;
  sections: { id: string; text: string }[];
  linked: EyeLinked[];
  next?: { title: string; href: string };
  head: ReactNode;
  end?: ReactNode;
  children: ReactNode;
}) {
  const { shelves, pages } = getReadWheel();
  const shelfTitle = Object.fromEntries(shelves.map((s) => [s.id, s.title]));
  const all = pages
    .filter((p) => p.href)
    .map((p, i) => ({ n: i + 1, shelf: p.shelf, shelfTitle: shelfTitle[p.shelf] ?? p.shelf, title: p.title, href: p.href as string }));
  return (
    <ReadEraSurface era={era} trail={trail} className={`era-blog-surface read-surface rr-surface ${MAKING_FONT_VARS}`}>
      <EyeRead pageKey={pageKey} here={here} title={title} pages={all} sections={sections} linked={linked} next={next} head={head} end={end}>
        {children}
      </EyeRead>
    </ReadEraSurface>
  );
}
