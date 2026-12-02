"use client";

/**
 * PROTO read-rework: the pieces every direction shares. One page head (the
 * audit found four), the body in one column, the scroll position read as
 * "which section, how far through it", and the Read pages each section
 * links to, found in the rendered page itself.
 */

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import type { ProtoDoc, ProtoPage } from "./types";

export const two = (n: number) => String(n).padStart(2, "0");

/** The navbar's bottom edge, read from the live page, so sticky parts sit under it. */
export function navBottom(): number {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--simple-game-nav-bottom");
  return parseFloat(v) || 72;
}

/** The lower lid's top edge, as a height from the bottom of the window. */
export function lidBottom(): number {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--eye-lid-bottom");
  return parseFloat(v) || 0;
}

/** The reading line of the globe directions: halfway between the lids, where both rims carry their mark. */
export const midLine = () => {
  const nav = navBottom();
  return nav + (window.innerHeight - nav - lidBottom()) / 2;
};

export interface Spy {
  /** Index of the section being read, or -1 above the first. */
  active: number;
  /** 0…1 through the active section. */
  within: number;
  /** 0…1 through the whole page. */
  page: number;
}

/** Which section the reader is in: the last heading that has passed a line a third of the way down. */
export function useSpy(ids: string[], lineAt?: () => number): Spy {
  const [spy, setSpy] = useState<Spy>({ active: -1, within: 0, page: 0 });
  const key = ids.join("|");
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const line = lineAt ? lineAt() : navBottom() + window.innerHeight * 0.25;
      const tops = ids.map((id) => document.getElementById(id)?.getBoundingClientRect().top ?? Infinity);
      let active = -1;
      tops.forEach((t, i) => {
        if (t <= line) active = i;
      });
      const end = document.querySelector("[data-rr-end]")?.getBoundingClientRect().top ?? window.innerHeight;
      const from = active >= 0 ? tops[active] : line;
      const to = active >= 0 && active + 1 < tops.length ? tops[active + 1] : end;
      const within = to > from ? Math.min(1, Math.max(0, (line - from) / (to - from))) : 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const page = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      setSpy((s) => (s.active === active && Math.abs(s.within - within) < 0.01 && Math.abs(s.page - page) < 0.005 ? s : { active, within, page }));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      if (raf) cancelAnimationFrame(raf);
    };
    // ids are compared by value through `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return spy;
}

const READ_ROOTS = /^\/(notebook\/[^/#?]+|making\/[^/#?]+|practice\/[^/#?]+|skills\/[^/#?]+|work\/[^/#?]+\/read)/;

/**
 * For each section, the other Read pages its text links to, in the order
 * they appear. Read from the rendered page, so it is exactly what the reader
 * sees. Index -1 is the text above the first heading.
 */
export function useSectionLinks(ids: string[], all: ProtoPage[], self?: string): Map<number, ProtoPage[]> {
  const [map, setMap] = useState<Map<number, ProtoPage[]>>(new Map());
  const key = ids.join("|");
  useEffect(() => {
    const byHref = new Map(all.filter((p) => p.href).map((p) => [p.href as string, p]));
    const heads = ids.map((id) => document.getElementById(id));
    const out = new Map<number, ProtoPage[]>();
    document.querySelectorAll<HTMLAnchorElement>("[data-rr-body] a[href]").forEach((a) => {
      const path = a.getAttribute("href")?.split("#")[0] ?? "";
      const m = path.match(READ_ROOTS);
      const page = m ? byHref.get(`/${m[1]}`) : undefined;
      if (!page || page.href === self) return;
      let at = -1;
      heads.forEach((h, i) => {
        if (h && h.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING) at = i;
      });
      const list = out.get(at) ?? [];
      if (!list.includes(page)) list.push(page);
      out.set(at, list);
    });
    setMap(out);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, self]);
  return map;
}

/** One head for every kind of page: where it sits, its name, what it says, its facts. */
export function PageHead({ doc, before, numbered }: { doc: ProtoDoc; before?: ReactNode; numbered?: boolean }) {
  const { page } = doc;
  const facts = [page.minutes ? `${page.minutes} min` : "", ...doc.facts, doc.sections.length ? `${doc.sections.length} sections` : ""].filter(Boolean);
  return (
    <header className="rr-head">
      {before}
      <p className="rr-kicker">
        {numbered ? <span className="rr-kicker__n">No. {two(page.n)}</span> : null}
        <span>{page.shelfTitle}</span>
        {page.kind !== page.shelfTitle && page.kind !== "Essays" ? <span>{page.kind}</span> : null}
      </p>
      <h1 className={`rr-title${page.shelf === "skills" ? " rr-title--code" : ""}`}>{page.title}</h1>
      {doc.lede ? <p className="rr-lede">{doc.lede}</p> : null}
      {facts.length ? (
        <ul className="rr-facts">
          {facts.map((f) => (
            <li key={f}>{f.includes("/") && f.endsWith(".md") ? <code>{f}</code> : f}</li>
          ))}
        </ul>
      ) : null}
    </header>
  );
}

/** The page's own words, in the reading column. */
export function Body({ doc }: { doc: ProtoDoc }) {
  return (
    <div className="read-article rr-body" data-rr-body>
      <div className={doc.page.shelf === "skills" ? "read-skill" : undefined}>{doc.body}</div>
    </div>
  );
}

/** The typed links a page ends on (the making-of lineage), as plain grouped lists. */
export function LinkedLists({ doc, hrefOf }: { doc: ProtoDoc; hrefOf: (p: { href?: string; sample?: string }) => string | undefined }) {
  if (!doc.linked.length) return null;
  return (
    <div className="rr-linked">
      {doc.linked.map((g) => (
        <div key={g.label} className="rr-linked__group">
          <p className="rr-label">{g.label}</p>
          <ul>
            {g.pages.map((p) => (
              <li key={p.href}>
                <Link href={hrefOf({ href: p.href, sample: sampleOf(p.href) }) ?? p.href}>{p.title}</Link>
                {p.summary ? <span>{p.summary}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Kept in step with data.ts SAMPLES (client side cannot import server-only data). */
export const SAMPLE_HREFS: Record<string, string> = {
  essay: "/notebook/variation-keeps-me-alive",
  eye: "/making/loader-eye",
  phosphor: "/making/1970-phosphor",
  calm: "/making/calm",
  work: "/practice/how-i-work",
  skill: "/skills/eye-ideation",
  reads: "/proto/read-rework?p=reads",
  loader: "/proto/read-rework?p=loader",
};
export const sampleOf = (href?: string) => Object.entries(SAMPLE_HREFS).find(([, h]) => h === href)?.[0];
