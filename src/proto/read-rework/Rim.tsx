"use client";

/**
 * Direction 2, Rim: the wheel comes with you.
 *
 * The Read home is a card file turned past a mark. Here the same file stays
 * at the page's left edge as a slice of that rim: every page of Read in the
 * wheel's order, the shelves lettered inside it, and the page you are on
 * opened out into its sections. Reading turns the rim, so the mark always
 * points at the section you are in; the next page comes up to the mark as
 * you reach the end. Wheel over the rim to look along it without scrolling.
 * The rail is replaced: the rim is the rail, bent onto the wheel.
 *
 * Phone: the rim lies along the top under the navbar's lid, a shallow arc
 * with the mark at its centre; drag it sideways to look along it.
 * The page head is the wheel's round card: the picture in a circle, its
 * tick ring the page's sections.
 */

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Body, LinkedLists, PageHead, two, useSpy } from "./shared";
import { PrevNext } from "./Rail";
import type { ProtoDoc, VariantProps } from "./types";

/** Two decimals: the server and the browser must print the same numbers. */
const r2 = (v: number) => Math.round(v * 100) / 100;
const deg = (th: number) => r2((th * 180) / Math.PI);

interface Item {
  key: string;
  label: string;
  href?: string;
  kind: "page" | "here" | "sec";
  shelf: string;
  shelfTitle: string;
  /** Its distance along the rim, in px. */
  s: number;
  n?: number;
}

function buildItems(doc: ProtoDoc, all: VariantProps["all"], hrefOf: VariantProps["hrefOf"], step: number, secStep: number): Item[] {
  const out: Item[] = [];
  let s = 0;
  let lastShelf = "";
  for (const p of all) {
    if (p.shelf !== lastShelf && lastShelf) s += step * 0.6; // a gap between shelves
    lastShelf = p.shelf;
    const here = p.href === doc.page.href;
    out.push({ key: `p${p.n}`, label: p.title, href: hrefOf(p), kind: here ? "here" : "page", shelf: p.shelf, shelfTitle: p.shelfTitle, s, n: p.n });
    s += here && doc.sections.length ? secStep : step;
    if (here) {
      doc.sections.forEach((sec, i) => {
        out.push({ key: `s${sec.id}`, label: sec.text, href: `#${sec.id}`, kind: "sec", shelf: p.shelf, shelfTitle: p.shelfTitle, s, n: i + 1 });
        s += secStep;
      });
      if (doc.sections.length) s += step - secStep;
    }
  }
  return out;
}

function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(max-width: 60rem)");
    const sync = () => setNarrow(q.matches);
    sync();
    q.addEventListener("change", sync);
    return () => q.removeEventListener("change", sync);
  }, []);
  return narrow;
}

export function Rim({ doc, all, hrefOf }: VariantProps) {
  const ids = doc.sections.map((s) => s.id);
  const spy = useSpy(ids);
  const narrow = useNarrow();
  const step = narrow ? 64 : 46;
  const secStep = narrow ? 52 : 30;
  const items = useMemo(() => buildItems(doc, all, hrefOf, step, secStep), [doc, all, hrefOf, step, secStep]);
  const [browse, setBrowse] = useState(0);
  const drag = useRef<{ x: number; b: number } | null>(null);

  // where the mark sits along the rim: the section being read, eased toward the next one
  const hereAt = items.findIndex((it) => it.kind === "here");
  const at = spy.active >= 0 ? hereAt + 1 + spy.active : hereAt;
  const a = items[at]?.s ?? 0;
  const b = items[at + 1]?.s ?? a + step;
  const mark = a + (b - a) * (spy.active >= 0 ? spy.within : 0) + browse;

  // reading again brings the rim home
  useEffect(() => {
    const back = () => setBrowse(0);
    window.addEventListener("scroll", back, { passive: true });
    return () => window.removeEventListener("scroll", back);
  }, []);

  const R = narrow ? 760 : 900;
  const X = 150; // where the rim crosses the mark, px from the left edge
  const span = narrow ? 260 : 560;

  const onWheel = (e: React.WheelEvent) => {
    setBrowse((v) => Math.max(-mark + browse, Math.min(items[items.length - 1].s - mark + browse, v + e.deltaY * 0.5)));
  };
  const onDown = (e: React.PointerEvent) => {
    if (!narrow) return;
    drag.current = { x: e.clientX, b: browse };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setBrowse(drag.current.b - (e.clientX - drag.current.x));
  };
  const onUp = () => {
    drag.current = null;
  };

  // the item nearest the mark, for the phone's one label
  const nearest = items.reduce((best, it) => (Math.abs(it.s - mark) < Math.abs(best.s - mark) ? it : best), items[0]);

  // shelves lettered along the inside of the rim, at the middle of their pages
  const shelves = useMemo(() => {
    const m = new Map<string, { title: string; from: number; to: number }>();
    for (const it of items) {
      const e = m.get(it.shelf);
      if (e) e.to = it.s;
      else m.set(it.shelf, { title: it.shelfTitle, from: it.s, to: it.s });
    }
    return [...m.entries()].map(([id, v]) => ({ id, ...v }));
  }, [items]);

  return (
    <div className="rm" data-narrow={narrow ? "" : undefined}>
      <nav
        className="rm-rim"
        aria-label="Read, as the wheel"
        onWheel={narrow ? undefined : onWheel}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onMouseLeave={() => setBrowse(0)}
      >
        <svg className="rm-arc" aria-hidden="true">
          {narrow ? (
            <>
              <circle cx="50%" cy={R + 26} r={R} />
              <circle className="rm-arc__fine" cx="50%" cy={R + 26} r={R + 8} />
            </>
          ) : (
            <>
              <circle cx={X - R} cy="50%" r={R} />
              <circle className="rm-arc__fine" cx={X - R} cy="50%" r={R - 10} />
            </>
          )}
        </svg>
        <span className="rm-mark" aria-hidden="true" />
        {shelves.map((sh) => {
          const mid = (sh.from + sh.to) / 2 - mark;
          if (Math.abs(mid) > span * 1.4 || narrow) return null;
          const th = mid / R;
          return (
            <span
              key={sh.id}
              className="rm-shelf"
              style={{ transform: `translate(${r2(X - R + R * Math.cos(th) - 34)}px, ${r2(R * Math.sin(th))}px) rotate(${r2(deg(th) - 90)}deg)` }}
            >
              {sh.title}
            </span>
          );
        })}
        <ol className="rm-items">
          {items.map((it) => {
            const d = it.s - mark;
            if (Math.abs(d) > span) return null;
            const th = d / R;
            const fade = Math.max(0, 1 - Math.abs(d) / span);
            const near = Math.abs(d) < (it.kind === "sec" ? secStep / 2 : step / 2);
            const style = narrow
              ? { transform: `translate(${r2(R * Math.sin(th))}px, ${r2(R - R * Math.cos(th))}px) rotate(${deg(th)}deg)`, opacity: r2(fade) }
              : { transform: `translate(${r2(X - R + R * Math.cos(th))}px, ${r2(R * Math.sin(th))}px) rotate(${deg(th)}deg)`, opacity: r2(0.25 + 0.75 * fade) };
            const content = (
              <>
                <span className="rm-tick" aria-hidden="true" />
                <span className="rm-name" title={it.label}>
                  {it.kind === "sec" ? <span className="rm-n">{two(it.n ?? 0)}</span> : null}
                  {it.label}
                </span>
              </>
            );
            return (
              <li key={it.key} className="rm-item" data-kind={it.kind} data-near={near ? "" : undefined} style={style}>
                {it.href ? (
                  it.kind === "sec" ? (
                    <a href={it.href} aria-current={near ? "location" : undefined} tabIndex={narrow ? -1 : undefined}>
                      {content}
                    </a>
                  ) : (
                    <Link href={it.href} aria-current={it.kind === "here" ? "page" : undefined} tabIndex={narrow ? -1 : undefined}>
                      {content}
                    </Link>
                  )
                ) : (
                  <span>{content}</span>
                )}
              </li>
            );
          })}
        </ol>
        {narrow ? (
          <p className="rm-now" aria-live="polite">
            {nearest.href ? (
              nearest.kind === "sec" ? (
                <a href={nearest.href}>
                  <span className="rm-n">{two(nearest.n ?? 0)}</span> {nearest.label}
                </a>
              ) : (
                <Link href={nearest.href}>{nearest.label}</Link>
              )
            ) : (
              nearest.label
            )}
            <small>{nearest.kind === "sec" ? doc.page.title : nearest.shelfTitle}</small>
          </p>
        ) : null}
      </nav>

      <article className="rm-col">
        <PageHead doc={doc} before={<Disc doc={doc} active={spy.active} within={spy.within} />} />
        <Body doc={doc} />
        <footer className="rr-end" data-rr-end>
          <LinkedLists doc={doc} hrefOf={hrefOf} />
          <PrevNext prev={doc.prev} next={doc.next} hrefOf={hrefOf} />
        </footer>
      </article>
    </div>
  );
}

/** The wheel's round card: the page's picture in a circle (or its number), its sections as a tick ring. */
function Disc({ doc, active, within }: { doc: ProtoDoc; active: number; within: number }) {
  const n = doc.sections.length;
  const ticks = Math.max(n, 1);
  return (
    <div className="rm-disc" aria-hidden="true">
      <svg viewBox="0 0 120 120">
        {Array.from({ length: 48 }, (_, i) => {
          const t = (i / 48) * Math.PI * 2 - Math.PI / 2;
          return <line key={i} className="rm-disc__fine" x1={r2(60 + 56 * Math.cos(t))} y1={r2(60 + 56 * Math.sin(t))} x2={r2(60 + 58.5 * Math.cos(t))} y2={r2(60 + 58.5 * Math.sin(t))} />;
        })}
        {Array.from({ length: ticks }, (_, i) => {
          const t = (i / ticks) * Math.PI * 2 - Math.PI / 2;
          const on = n ? i < active || (i === active && within > 0) : false;
          return (
            <line key={`s${i}`} className={on ? "rm-disc__on" : "rm-disc__sec"} x1={r2(60 + 50 * Math.cos(t))} y1={r2(60 + 50 * Math.sin(t))} x2={r2(60 + 58.5 * Math.cos(t))} y2={r2(60 + 58.5 * Math.sin(t))} />
          );
        })}
      </svg>
      {doc.page.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={doc.page.image} alt="" />
      ) : (
        <span className="rm-disc__n">{two(doc.page.n)}</span>
      )}
    </div>
  );
}
