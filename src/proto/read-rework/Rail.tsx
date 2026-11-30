"use client";

/**
 * Direction 1, Rail: keep the rail, the column and the margin, and make each
 * one earn its width.
 *
 * - Rail: where you are (Read / shelf), then this page's sections as a
 *   reading line: the one you are in fills as you read it. The shelf's other
 *   pages fold under one toggle instead of a list that runs off the screen.
 * - Margin: the linkage, live. It shows the Read pages the section you are
 *   in links to; above the first heading, the page's own typed links.
 * - Phone: one line under the navbar says where you are and how far; it
 *   opens a sheet with the sections, the links and the shelf.
 */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Body, LinkedLists, PageHead, two, useSectionLinks, useSpy } from "./shared";
import type { ProtoPage, VariantProps } from "./types";

export function Rail({ doc, all, hrefOf }: VariantProps) {
  const ids = doc.sections.map((s) => s.id);
  const spy = useSpy(ids);
  const links = useSectionLinks(ids, all, doc.page.href);
  const shelf = all.filter((p) => p.shelf === doc.page.shelf && p.href);
  const here = links.get(spy.active) ?? [];
  const sheet = useRef<HTMLDialogElement>(null);
  const [shelfOpen, setShelfOpen] = useState(false);

  // a jump from the sheet closes it first, so the page can scroll under it
  useEffect(() => {
    const d = sheet.current;
    if (!d) return;
    const onClick = (e: MouseEvent) => {
      if (e.target === d) d.close();
      if ((e.target as HTMLElement).closest("a")) d.close();
    };
    d.addEventListener("click", onClick);
    return () => d.removeEventListener("click", onClick);
  }, []);

  const current = spy.active >= 0 ? doc.sections[spy.active] : undefined;
  const lineage = doc.linked.flatMap((g) => g.pages.map((p) => ({ ...p, label: g.label })));

  const Sections = (
    <ol className="rl-secs">
      {doc.sections.map((s, i) => (
        <li key={s.id} data-on={i === spy.active ? "" : undefined} data-done={i < spy.active ? "" : undefined}>
          <a href={`#${s.id}`} title={s.text}>
            <span className="rl-secs__n">{two(i + 1)}</span>
            <span className="rl-secs__t">{s.text}</span>
          </a>
          <span className="rl-secs__fill" style={{ transform: `scaleY(${i < spy.active ? 1 : i === spy.active ? spy.within : 0})` }} aria-hidden="true" />
        </li>
      ))}
    </ol>
  );

  const ShelfList = (
    <ul className="rl-shelf">
      {shelf.map((p) => (
        <li key={p.href}>
          <Link href={hrefOf(p) ?? "#"} aria-current={p.href === doc.page.href ? "page" : undefined}>
            {p.title}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="rl">
      {/* phone: where you are, in one line */}
      <button type="button" className="rl-here" onClick={() => sheet.current?.showModal()} aria-haspopup="dialog">
        <span className="rl-here__where">
          <span className="rr-label">{doc.page.shelfTitle}</span>
          <span className="rl-here__sec">{current ? `${two(spy.active + 1)} ${current.text}` : doc.page.title}</span>
        </span>
        <span className="rl-here__count">
          {doc.sections.length ? `${Math.max(spy.active + 1, 0)}/${doc.sections.length}` : "Contents"}
        </span>
        <span className="rl-here__bar" style={{ transform: `scaleX(${spy.page})` }} aria-hidden="true" />
      </button>

      <nav className="rl-rail" aria-label="Where you are">
        <p className="rl-crumb">
          <Link href="/notebook">Read</Link>
          <span aria-hidden="true"> / </span>
          <Link href={`/notebook#${doc.page.shelf}`}>{doc.page.shelfTitle}</Link>
        </p>
        <p className="rl-pagename">{doc.page.title}</p>
        {doc.sections.length ? Sections : null}
        <button type="button" className="rl-toggle" aria-expanded={shelfOpen} onClick={() => setShelfOpen((o) => !o)}>
          {shelfOpen ? "Hide" : "Show"} the other {shelf.length - 1} on {doc.page.shelfTitle}
        </button>
        {shelfOpen ? ShelfList : null}
      </nav>

      <article className="rl-col">
        <PageHead doc={doc} />
        <Body doc={doc} />
        <footer className="rr-end" data-rr-end>
          <LinkedLists doc={doc} hrefOf={hrefOf} />
          <PrevNext prev={doc.prev} next={doc.next} hrefOf={hrefOf} />
        </footer>
      </article>

      <aside className="rl-margin" aria-label="Linked from here">
        {spy.active >= 0 && here.length ? (
          <>
            <p className="rr-label">Linked from {two(spy.active + 1)}</p>
            <ul className="rl-notes">
              {here.map((p) => (
                <li key={p.href}>
                  <Link href={hrefOf(p) ?? "#"}>{p.title}</Link>
                  {p.summary ? <span>{p.summary}</span> : null}
                </li>
              ))}
            </ul>
          </>
        ) : lineage.length ? (
          <>
            <p className="rr-label">{spy.active >= 0 ? `Nothing linked from ${two(spy.active + 1)}. This page is linked to` : "This page is linked to"}</p>
            <ul className="rl-notes">
              {lineage.slice(0, 5).map((p) => (
                <li key={`${p.label}${p.href}`}>
                  <small>{p.label}</small>
                  <Link href={hrefOf({ href: p.href, sample: all.find((x) => x.href === p.href)?.sample }) ?? p.href}>{p.title}</Link>
                </li>
              ))}
            </ul>
          </>
        ) : doc.next ? (
          <>
            <p className="rr-label">Next on {doc.page.shelfTitle}</p>
            <ul className="rl-notes">
              <li>
                <Link href={hrefOf(doc.next) ?? "#"}>{doc.next.title}</Link>
                {doc.next.summary ? <span>{doc.next.summary}</span> : null}
              </li>
            </ul>
          </>
        ) : null}
      </aside>

      <dialog ref={sheet} className="rl-sheet" aria-label="Where you are">
        <div className="rl-sheet__in">
          <div className="rl-sheet__top">
            <p className="rl-crumb">
              <Link href="/notebook">Read</Link> / <Link href={`/notebook#${doc.page.shelf}`}>{doc.page.shelfTitle}</Link>
            </p>
            <button type="button" className="rl-sheet__close" onClick={() => sheet.current?.close()}>
              Close
            </button>
          </div>
          <p className="rl-pagename">{doc.page.title}</p>
          {doc.sections.length ? Sections : null}
          {here.length || lineage.length ? (
            <>
              <p className="rr-label rl-sheet__h">{here.length ? `Linked from ${two(spy.active + 1)}` : "Linked to"}</p>
              <ul className="rl-notes">
                {(here.length ? here : lineage.slice(0, 6)).map((p) => (
                  <li key={p.href}>
                    <Link href={hrefOf({ href: p.href, sample: all.find((x) => x.href === p.href)?.sample }) ?? (p.href as string)}>{p.title}</Link>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <p className="rr-label rl-sheet__h">On {doc.page.shelfTitle}</p>
          {ShelfList}
        </div>
      </dialog>
    </div>
  );
}

export function PrevNext({ prev, next, hrefOf }: { prev?: ProtoPage; next?: ProtoPage; hrefOf: VariantProps["hrefOf"] }) {
  if (!prev && !next) return null;
  return (
    <nav className="rr-pn" aria-label="Previous and next">
      {prev ? (
        <Link href={hrefOf(prev) ?? "#"} className="rr-pn__prev">
          <span className="rr-label">Previous</span>
          <span>{prev.title}</span>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link href={hrefOf(next) ?? "#"} className="rr-pn__next">
          <span className="rr-label">Next</span>
          <span>{next.title}</span>
        </Link>
      ) : null}
    </nav>
  );
}
