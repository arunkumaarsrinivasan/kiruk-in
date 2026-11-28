"use client";

/**
 * PROTO nav-lids: the bridge to the real site.
 *
 * The harness shows the real site in a frame and draws each variant's lids
 * inside that frame's document. The site's own Navbar stays mounted there,
 * hidden, and is the way in: its links, its era buttons and its trail are read
 * and clicked, so a variant drives real routes and real era travel without a
 * line of production code changing.
 */

import { useEffect, useMemo, useState } from "react";
import { isNotebookPath } from "@/lib/paper-surface";

export type Win = Window & typeof globalThis;

export type SectionId = "home" | "work" | "read" | "contact";

export interface IndexSection {
  id: SectionId;
  label: string;
  href: string;
  note: string;
  pages: { label: string; href: string; meta?: string }[];
}

export interface EraInfo {
  id: string;
  name: string;
}

export interface SiteState {
  path: string;
  eraId: string;
  section: SectionId | null;
  up: { label: string; href?: string } | null;
  here: string | null;
  /** The real brand mark's right edge, so a trail can start after it. */
  brandRight: number;
  canAllEras: boolean;
}

export interface Site extends SiteState {
  win: Win;
  doc: Document;
  eras: EraInfo[];
  go: (href: string) => void;
  pickEra: (id: string) => void;
  openEras: () => void;
}

export const LINKS: { id: SectionId; label: string; href: string; title: string }[] = [
  { id: "home", label: "Home", href: "/", title: "Home — who Arun is, and the way in to everything" },
  { id: "work", label: "Work", href: "/work", title: "Work — selected projects" },
  { id: "read", label: "Read", href: "/notebook", title: "Read — notebook and essays" },
  { id: "contact", label: "Contact", href: "/contact", title: "Contact" },
];

export const PHASE: Record<string, string> = {
  "1970": "Pre-Web",
  "1981": "Pre-Web",
  "1991": "Web 1.0",
  "1995": "Web 1.0",
  "1997": "Web 1.0",
  "2000": "Web 2.0",
  "2003": "Web 2.0",
  "2009": "Mobile",
  "2013": "Mobile",
  "2026": "Now",
};

export const eraLabel = (name: string) => {
  const [, ...rest] = name.split(":");
  return rest.join(":").trim() || name;
};

const prettify = (seg: string) =>
  decodeURIComponent(seg)
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const SECTION_LABEL: Record<string, { label: string; href: string }> = {
  work: { label: "Work", href: "/work" },
  notebook: { label: "Read", href: "/notebook" },
};

function sectionOf(path: string): SectionId | null {
  if (path === "/") return "home";
  if (path === "/work" || path.startsWith("/work/")) return "work";
  if (isNotebookPath(path) || path === "/making" || path.startsWith("/making/")) return "read";
  if (path === "/contact") return "contact";
  return null;
}

function read(win: Win): SiteState {
  const doc = win.document;
  const header = doc.getElementById("site-header");
  const path = win.location.pathname;

  const pressed = header?.querySelector('.eye-year[aria-pressed="true"]')?.getAttribute("aria-label") ?? "";
  const eraId = pressed.split(" ")[0] || doc.body?.getAttribute("data-era") || "";

  // The trail the page published, as the hidden navbar shows it; the URL when it shows none.
  let up: SiteState["up"] = null;
  let here: string | null = null;
  const hereEl = header?.querySelector('span[aria-current="page"]');
  if (hereEl) {
    here = hereEl.textContent?.trim() || null;
    const wrap = hereEl.parentElement;
    const link = wrap?.querySelector("a.site-trail-link");
    if (link) up = { label: link.lastChild?.textContent?.trim() || "", href: link.getAttribute("href") ?? undefined };
    else {
      const first = wrap?.firstElementChild;
      if (first && first !== hereEl && !first.hasAttribute("aria-hidden")) up = { label: first.textContent?.trim() || "" };
    }
  } else {
    const segs = path.split("/").filter(Boolean);
    if (segs.length >= 2) {
      up = SECTION_LABEL[segs[0]] ?? { label: prettify(segs[0]), href: `/${segs[0]}` };
      here = prettify(segs[segs.length - 1]);
    }
  }

  const brand = header?.querySelector(".site-home-link")?.getBoundingClientRect();

  return {
    path,
    eraId,
    section: sectionOf(path),
    up,
    here,
    brandRight: brand ? Math.round(brand.right) : 0,
    canAllEras: !!header?.querySelector('button[aria-label^="All eras"]'),
  };
}

export function useSite(win: Win, eras: EraInfo[]): Site {
  const [state, setState] = useState<SiteState>(() => read(win));

  useEffect(() => {
    let prev = "";
    const tick = () => {
      let next: SiteState;
      try {
        next = read(win);
      } catch {
        return; // the frame is between documents
      }
      const key = JSON.stringify(next);
      if (key === prev) return;
      prev = key;
      setState(next);
    };
    tick();
    const id = win.setInterval(tick, 150);
    return () => win.clearInterval(id);
  }, [win]);

  const actions = useMemo(() => {
    const header = () => win.document.getElementById("site-header");
    return {
      go(href: string) {
        const router = (win as unknown as { next?: { router?: { push?: (h: string) => void } } }).next?.router;
        if (router?.push) return router.push(href);
        const a = win.document.querySelector<HTMLAnchorElement>(`a[href="${href}"]`);
        if (a) return a.click();
        win.location.assign(href);
      },
      pickEra(id: string) {
        const btn = [...(header()?.querySelectorAll<HTMLButtonElement>("button.eye-year") ?? [])].find((b) =>
          (b.getAttribute("aria-label") ?? "").startsWith(id),
        );
        btn?.click();
      },
      openEras() {
        header()?.querySelector<HTMLButtonElement>('button[aria-label^="All eras"]')?.click();
      },
    };
  }, [win]);

  return useMemo(() => ({ win, doc: win.document, eras, ...state, ...actions }), [win, eras, state, actions]);
}

/**
 * Where each era sits along a ruler, 0 to 1: halfway between even spacing and
 * true time on a wide lid, even on a narrow one where close years would touch.
 */
export function rulerStops(ids: string[], even = false): number[] {
  const n = ids.length;
  const years = ids.map(Number);
  const span = years[n - 1] - years[0];
  const real = !even && n > 1 && span > 0 && years.every((y) => Number.isFinite(y));
  return ids.map((_, i) => {
    const flat = n > 1 ? i / (n - 1) : 0.5;
    return real ? (flat + (years[i] - years[0]) / span) / 2 : flat;
  });
}

/** A tick for every year between the eras, the decades marked. */
export function yearTicks(ids: string[], stops: number[]) {
  const out: { at: number; decade: boolean; year: number }[] = [];
  for (let i = 0; i < ids.length - 1; i += 1) {
    const a = Number(ids[i]);
    const b = Number(ids[i + 1]);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    for (let y = a + 1; y < b; y += 1) out.push({ at: stops[i] + ((stops[i + 1] - stops[i]) * (y - a)) / (b - a), decade: y % 10 === 0, year: y });
  }
  return out;
}
