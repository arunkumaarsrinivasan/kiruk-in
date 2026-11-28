"use client";

/**
 * PROTO read-home · Dial. Axis: scale. The card file is far bigger than the
 * screen: only its right-hand rim is in view, so the cards pass a fixed mark
 * like the numbers on a great dial. Each card's name is written out along
 * its own line, which makes the rim an index you can read: about twenty
 * names at a time, the one at the mark level and pulled out, the rest
 * turning away above and below.
 *
 * Scrolling turns it. The card at the mark lies face-up across the rest of
 * the screen, set large: picture, name, what it says, what is inside it.
 */

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ReadCursor } from "@/components/read/ReadCursor";
import { facts, two } from "./shared";
import type { VariantProps } from "./types";
import "./dial.css";

/** Scroll, in px, that turns the dial by one card. */
const STEP = 96;
/** Degrees between two cards. On a wheel this size that is about one line of type. */
const PITCH = 2.5;
const SHELF_GAP = 2.4;
const KIND_GAP = 0.7;

export function Dial({ shelves, pages }: VariantProps) {
  const router = useRouter();
  const n = pages.length;
  const [at, setAt] = useState(0);
  const wheel = useRef<HTMLDivElement>(null);

  // Where each card stands: degrees clockwise from the mark.
  const { angles, heads } = useMemo(() => {
    const angles: number[] = [];
    const heads: { id: string; title: string; count: number; a: number; first: number }[] = [];
    let slot = 0;
    pages.forEach((p, i) => {
      const prev = pages[i - 1];
      if (!prev || prev.shelf !== p.shelf) {
        if (prev) slot += SHELF_GAP;
        const s = shelves.find((x) => x.id === p.shelf);
        heads.push({ id: p.shelf, title: s?.title ?? p.shelf, count: s?.count ?? 0, a: (slot - 1.25) * PITCH, first: i });
      } else if (prev.kind !== p.kind) slot += KIND_GAP;
      angles.push(slot * PITCH);
      slot += 1;
    });
    return { angles, heads };
  }, [pages, shelves]);

  // The scroll turns the dial; the nearest card to the mark is the one in hand.
  useEffect(() => {
    document.documentElement.classList.add("dl-snap");
    let raf = 0;
    const read = () => {
      raf = 0;
      const f = Math.max(0, Math.min(n - 1, window.scrollY / STEP));
      const i = Math.floor(f);
      const turn = angles[i] + (angles[Math.min(n - 1, i + 1)] - angles[i]) * (f - i);
      wheel.current?.style.setProperty("--turn", (-turn).toFixed(3));
      const near = Math.round(f);
      setAt((was) => (was === near ? was : near));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove("dl-snap");
    };
  }, [angles, n]);

  const go = (i: number) => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: Math.max(0, Math.min(n - 1, i)) * STEP, behavior: calm ? "auto" : "smooth" });
  };

  // Up and down turn one card; Enter opens the card at the mark.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      const by = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : e.key === "PageDown" ? 5 : e.key === "PageUp" ? -5 : 0;
      if (by) {
        e.preventDefault();
        go(at + by);
      } else if (e.key === "Home") go(0);
      else if (e.key === "End") go(n - 1);
      else if (e.key === "Enter" && t.tagName !== "A" && t.tagName !== "BUTTON" && pages[at]?.href) router.push(pages[at].href as string);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const page = pages[at];
  const shelf = shelves.find((s) => s.id === page.shelf);
  const pictured = pages.filter((p) => p.image);

  return (
    <div className="read rh dl" style={{ "--dl-track": `${(n - 1) * STEP}px` } as CSSProperties}>
      <ReadCursor />
      <h1 className="rh-vh">Read</h1>
      {/* one stop a card, so the dial comes to rest on a card */}
      <div className="dl-stops" aria-hidden>
        {pages.map((p, i) => (
          <i key={p.href ?? p.title} style={{ top: i * STEP }} />
        ))}
      </div>

      <div className="dl-stage">
        <div className="dl-view">
          <div ref={wheel} className="dl-wheel">
            <span className="dl-rim" aria-hidden />
            {heads.map((h) => (
              <button key={h.id} type="button" className="dl-spoke dl-head read-label rh-label" style={{ "--a": h.a.toFixed(2) } as CSSProperties} onClick={() => go(h.first)}>
                {h.title} <span>{h.count}</span>
              </button>
            ))}
            {pages.map((p, i) => (
              <Link
                key={p.href ?? p.title}
                href={p.href ?? "#"}
                className="dl-spoke"
                data-on={i === at ? "" : undefined}
                data-near={Math.abs(i - at) <= 9 ? "" : undefined}
                aria-current={i === at ? "true" : undefined}
                style={{ "--a": angles[i].toFixed(2), "--t": `${p.minutes ? (1.6 + Math.sqrt(p.minutes) * 1.5).toFixed(1) : 2}px` } as CSSProperties}
                onFocus={() => go(i)}
                onClick={(e) => {
                  // a card away from the mark comes to the mark first; the one at the mark opens
                  if (i !== at || !p.href) {
                    e.preventDefault();
                    go(i);
                  }
                }}
              >
                <span className="dl-line" aria-hidden />
                <span className="dl-n" aria-hidden>
                  {two(i + 1)}
                </span>
                <span className="dl-name">{p.title}</span>
              </Link>
            ))}
          </div>
          <span className="dl-mark" aria-hidden />
        </div>

        {/* the card at the mark, face-up */}
        <article className="dl-card" aria-live="polite">
          <p className="read-label rh-label">
            {two(at + 1)} / {n} · {shelf?.title}
            {page.kind !== shelf?.kind ? ` · ${page.kind}` : ""}
          </p>
          <div className="dl-face" data-plain={page.image ? undefined : ""}>
            {pictured.map((p) => (
              <Image key={p.href} src={p.image as string} alt="" fill sizes="(min-width: 52rem) 34rem, 100vw" loading="eager" data-on={p === page ? "" : undefined} />
            ))}
            {page.image ? null : (
              <span className="dl-face__n">
                {page.stat?.value ?? two(at + 1)}
                {page.stat ? <small className="rh-fact">{page.stat.label}</small> : null}
              </span>
            )}
          </div>
          <h2 className="dl-title">{page.href ? <Link href={page.href}>{page.title}</Link> : page.title}</h2>
          {page.summary ? <p className="rh-sum">{page.summary}</p> : null}
          {page.sections?.length ? (
            <ol className="dl-inside rh-fact">
              {page.sections.map((s, i) => (
                <li key={s}>
                  <b>{two(i + 1)}</b> {s}
                </li>
              ))}
            </ol>
          ) : null}
          <p className="rh-fact dl-foot">
            <span>{facts(page, { kind: false }) || "A short page"}</span>
            {page.href ? (
              <Link href={page.href} className="rh-go">
                Open it →
              </Link>
            ) : (
              <span>Not written yet</span>
            )}
          </p>
        </article>
      </div>
    </div>
  );
}
