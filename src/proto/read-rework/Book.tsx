"use client";

/**
 * Direction 3, Book: read Read in order.
 *
 * No rail and no margin. One column, centred, the same on a phone as on a
 * desk. Every page of Read has one number across all four shelves (the
 * wheel's order), and a running head above the column says which page,
 * which shelf and which section you are in, with a hairline for how far.
 * The running head opens the contents: all of Read, numbered, the page you
 * are on opened out into its sections, and a find field. A page ends on
 * the next one's opening, so the reader turns rather than goes back to a
 * list. [ and ] turn the page; C opens the contents.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Body, LinkedLists, PageHead, two, useSpy } from "./shared";
import type { VariantProps } from "./types";

export function Book({ doc, all, hrefOf }: VariantProps) {
  const ids = doc.sections.map((s) => s.id);
  const spy = useSpy(ids);
  const router = useRouter();
  const contents = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const total = all.length;
  const linkable = all.filter((p) => p.href);
  const i = linkable.findIndex((p) => p.href === doc.page.href);
  const prev = linkable[i - 1];
  const next = linkable[i + 1];
  const current = spy.active >= 0 ? doc.sections[spy.active] : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "c" || e.key === "C") {
        e.preventDefault();
        contents.current?.showModal();
      } else if (e.key === "]" && next) router.push(hrefOf(next) ?? "#");
      else if (e.key === "[" && prev) router.push(hrefOf(prev) ?? "#");
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [next, prev, hrefOf, router]);

  useEffect(() => {
    const d = contents.current;
    if (!d) return;
    const onClick = (e: MouseEvent) => {
      if (e.target === d || (e.target as HTMLElement).closest("a")) d.close();
    };
    d.addEventListener("click", onClick);
    return () => d.removeEventListener("click", onClick);
  }, []);

  const needle = q.trim().toLowerCase();
  const shelves = useMemo(() => {
    const m = new Map<string, typeof all>();
    for (const p of all) {
      if (needle && !`${p.title} ${p.summary ?? ""} ${p.kind}`.toLowerCase().includes(needle)) continue;
      m.set(p.shelfTitle, [...(m.get(p.shelfTitle) ?? []), p]);
    }
    return [...m.entries()];
  }, [all, needle]);

  return (
    <div className="bk">
      <div className="bk-head">
        <button type="button" className="bk-head__btn" onClick={() => contents.current?.showModal()} aria-haspopup="dialog">
          <span className="bk-head__n">
            {two(doc.page.n)}
            <span>/{total}</span>
          </span>
          <span className="bk-head__where">
            <span className="bk-head__shelf">{doc.page.shelfTitle}</span>
            <span className="bk-head__sec">{current ? current.text : doc.page.title}</span>
          </span>
          <span className="bk-head__open">Contents</span>
        </button>
        <span className="bk-head__bar" style={{ transform: `scaleX(${spy.page})` }} aria-hidden="true" />
      </div>

      <article className="bk-col">
        <PageHead doc={doc} numbered />
        <Body doc={doc} />
        <footer className="rr-end" data-rr-end>
          <LinkedLists doc={doc} hrefOf={hrefOf} />
          {next ? (
            <Link href={hrefOf(next) ?? "#"} className="bk-turn">
              <span className="rr-label">
                Turn to No. {two(next.n)} · {next.shelfTitle}
              </span>
              <span className="bk-turn__title">{next.title}</span>
              {next.summary ? <span className="bk-turn__sum">{next.summary}</span> : null}
              <span className="bk-turn__key">
                <kbd>]</kbd> next · <kbd>[</kbd> back · <kbd>C</kbd> contents
              </span>
            </Link>
          ) : null}
          {prev ? (
            <p className="bk-back">
              Back to <Link href={hrefOf(prev) ?? "#"}>No. {two(prev.n)}, {prev.title}</Link>
            </p>
          ) : null}
        </footer>
      </article>

      <dialog ref={contents} className="bk-contents" aria-label="Contents">
        <div className="bk-contents__in">
          <div className="bk-contents__top">
            <p className="rr-label">Read · {total} pages</p>
            <button type="button" className="bk-contents__close" onClick={() => contents.current?.close()}>
              Close
            </button>
          </div>
          <label className="bk-find">
            <span>Find</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="a word" autoComplete="off" />
          </label>
          {shelves.map(([title, pages]) => (
            <section key={title} className="bk-shelf">
              <h2 className="rr-label">{title}</h2>
              <ol>
                {pages.map((p) => {
                  const here = p.href === doc.page.href;
                  const to = hrefOf(p);
                  return (
                    <li key={p.n} data-here={here ? "" : undefined}>
                      <span className="bk-n">{two(p.n)}</span>
                      <span className="bk-t">
                        {to ? (
                          <Link href={to} aria-current={here ? "page" : undefined}>
                            {p.title}
                          </Link>
                        ) : (
                          p.title
                        )}
                        {here && doc.sections.length ? (
                          <ol className="bk-secs">
                            {doc.sections.map((s, k) => (
                              <li key={s.id} data-on={k === spy.active ? "" : undefined}>
                                <a href={`#${s.id}`}>
                                  <span className="bk-n">{two(k + 1)}</span>
                                  {s.text}
                                </a>
                              </li>
                            ))}
                          </ol>
                        ) : null}
                      </span>
                      {p.minutes ? <span className="bk-m">{p.minutes} min</span> : null}
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
          {shelves.length ? null : <p className="bk-none">Nothing on Read says “{q}”.</p>}
        </div>
      </dialog>
    </div>
  );
}
