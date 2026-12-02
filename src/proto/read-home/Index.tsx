"use client";

/**
 * PROTO read-home · Index. Axis: completeness. Every page is one line on one
 * list; typing narrows it as you type, the rail filters by shelf, and the
 * margin shows the page under the pointer before you open it.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Hit, Pic, Shell, count, facts } from "./shared";
import type { ProtoPage, ShelfId, VariantProps } from "./types";

const keyOf = (p: ProtoPage) => p.href ?? p.title;

export function Index({ shelves, pages }: VariantProps) {
  const [query, setQuery] = useState("");
  const [shelf, setShelf] = useState<ShelfId | "all">("all");
  const [on, setOn] = useState<string>(() => (pages[0] ? keyOf(pages[0]) : ""));
  const input = useRef<HTMLInputElement>(null);
  const total = pages.length;

  const found = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return pages.filter(
      (p) =>
        (shelf === "all" || p.shelf === shelf) &&
        (!needle || `${p.title} ${p.summary ?? ""} ${p.kind} ${p.meta ?? ""}`.toLowerCase().includes(needle)),
    );
  }, [pages, query, shelf]);

  // "/" goes to the search from anywhere on the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      e.preventDefault();
      input.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const peek = found.find((p) => keyOf(p) === on) ?? found[0];
  const clear = () => {
    setQuery("");
    setShelf("all");
    input.current?.focus();
  };

  return (
    <Shell
      variant="index"
      rail={
        <div className="read-rail__group" role="group" aria-label="Show">
          <p className="read-label read-rail__title rh-label">Show</p>
          <ul>
            <li>
              <button type="button" aria-pressed={shelf === "all"} onClick={() => setShelf("all")}>
                <span>Everything</span>
                <span className="read-rail__n">{total}</span>
              </button>
            </li>
            {shelves.map((s) => (
              <li key={s.id}>
                <button type="button" aria-pressed={shelf === s.id} onClick={() => setShelf(s.id)}>
                  <span>{s.title}</span>
                  <span className="read-rail__n">{s.count}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      }
    >
      <header className="rh-ix-head">
        <h1 className="rh-ix-title">Read</h1>
        <div className="rh-find" role="search">
          <label htmlFor="rh-q">Find</label>
          <input
            ref={input}
            id="rh-q"
            type="search"
            value={query}
            autoComplete="off"
            placeholder="blink, Spera, grid"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
            }}
          />
          <kbd aria-hidden>/</kbd>
        </div>
      </header>
      <p className="rh-fact rh-ix-count" aria-live="polite">
        {found.length === total ? `${count(total)}, one line each` : `${found.length} of ${total} pages`}
        {query.trim() ? ` for “${query.trim()}”` : ""}
      </p>

      {found.length === 0 ? (
        <div className="rh-empty">
          <p className="rh-sum">
            No page mentions “{query.trim()}”{shelf === "all" ? "" : ` on ${shelves.find((s) => s.id === shelf)?.title}`}. Try a shorter word.
          </p>
          <button type="button" className="rh-go rh-clear" onClick={clear}>
            Show all {total} pages
          </button>
        </div>
      ) : (
        <div className="rh-ix">
          <div>
            {shelves.map((s) => {
              const own = found.filter((p) => p.shelf === s.id);
              if (!own.length) return null;
              return (
                <section key={s.id} className="rh-ix-group" aria-labelledby={s.id}>
                  <h2 id={s.id} className="read-label rh-label rh-ix-group__title">
                    {s.title} <span>{own.length}</span>
                  </h2>
                  <ol className="rh-rows">
                    {own.map((p) => {
                      const key = keyOf(p);
                      return (
                        <li
                          key={key}
                          className="rh-ix-row"
                          data-on={peek && keyOf(peek) === key ? "" : undefined}
                          onMouseEnter={() => setOn(key)}
                          onFocus={() => setOn(key)}
                        >
                          <h3 className="read-row__title rh-row__title">
                            <Hit page={p} />
                          </h3>
                          {/* one line here; the whole of it is in the margin and on the page */}
                          <p className="rh-sum rh-ix-row__sum" title={p.summary}>
                            {p.summary}
                          </p>
                          <span className="rh-fact rh-ix-row__fact">
                            {p.kind !== s.kind ? p.kind : ""}
                            {p.kind !== s.kind && p.minutes ? " · " : ""}
                            {p.minutes ? `${p.minutes} min` : ""}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              );
            })}
          </div>

          {/* a look before the click; the row is the link, so this stays out of the tab order */}
          {peek ? (
            <aside className="rh-peek" aria-hidden>
              {peek.image ? <Pic src={peek.image} sizes="18rem" ratio="3 / 2" /> : null}
              {peek.stat ? (
                <p className="rh-peek__stat">
                  <span className="read-stat__value">{peek.stat.value}</span>
                  <span className="rh-fact">{peek.stat.label}</span>
                </p>
              ) : null}
              <p className="read-label rh-label">{peek.kind}</p>
              <p className="rh-peek__title">{peek.title}</p>
              {peek.summary ? <p className="rh-sum">{peek.summary}</p> : null}
              <p className="rh-fact">{facts(peek, { kind: false })}</p>
            </aside>
          ) : null}
        </div>
      )}
    </Shell>
  );
}
