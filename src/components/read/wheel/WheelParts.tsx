"use client";

/**
 * The round parts of the Read wheel.
 *
 *  InnerRing  the main list: shelves, and the kinds inside them, lettered
 *             along a ring just inside the pages. It turns with the wheel,
 *             so each shelf always stands right under its own pages.
 *  Disc       the card in hand, face-up and round: its picture in a circle,
 *             its title lettered round the top, its place and length round
 *             the bottom, and a ring of ticks that is the whole file small.
 */

import { useEffect, useId, useLayoutEffect, useRef, type MouseEvent } from "react";
import type { WheelPage, WheelShelf } from "@/lib/content/read/wheel";

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;
const rad = (deg: number) => (deg * Math.PI) / 180;
const two = (n: number) => String(n).padStart(2, "0");

/* ---------- the main list, on the inner ring ---------- */

export interface Geo {
  R: number;
  pitch: number;
  /** A card's line, in px. */
  len: number;
  narrow: boolean;
}

interface Run {
  key: string;
  first: number;
  last: number;
}

/** Pages in a row that share a key: a shelf, or a kind on a shelf. */
function runs(pages: WheelPage[], key: (p: WheelPage) => string): Run[] {
  const out: Run[] = [];
  pages.forEach((p, i) => {
    const k = key(p);
    const last = out[out.length - 1];
    if (last && last.key === k) last.last = i;
    else out.push({ key: k, first: i, last: i });
  });
  return out;
}

export function InnerRing({ geo, pages, shelves, slots, match, finding, at, onGo }: {
  geo: Geo;
  pages: WheelPage[];
  shelves: WheelShelf[];
  slots: number[];
  match: boolean[];
  finding: boolean;
  at: number;
  onGo: (i: number) => void;
}) {
  const id = useId().replace(/:/g, "");
  const { R, pitch, len, narrow } = geo;
  // in the wheel's own frame: its centre at (R, R), degrees clockwise from three o'clock
  const P = (r: number, deg: number) => `${(R + r * Math.cos(rad(deg))).toFixed(1)} ${(R + r * Math.sin(rad(deg))).toFixed(1)}`;
  const arc = (r: number, a0: number, a1: number) => `M${P(r, a0)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${P(r, a1)}`;
  const rLine = R - len - (narrow ? 30 : 40);
  const rShelf = rLine - (narrow ? 14 : 20);
  const rKind = rLine - 42;
  const span = (r: Run) => [(slots[r.first] - 0.5) * pitch, (slots[r.last] + 0.5) * pitch] as const;
  /** Degrees a label needs at radius r, so a short shelf still has room for its name. */
  const room = (text: string, px: number, r: number) => ((text.length * px * 0.78) / r) * 57.2958;
  const here = pages[at];

  return (
    <svg className="rw-ring" viewBox={`0 0 ${2 * R} ${2 * R}`} aria-hidden focusable="false">
      {runs(pages, (p) => p.shelf).map((r) => {
        const s = shelves.find((x) => x.id === r.key);
        if (!s) return null;
        const [a0, a1] = span(r);
        const hits = match.slice(r.first, r.last + 1).filter(Boolean).length;
        const label = `${s.title} ${finding ? `${hits}/${s.count}` : s.count}`;
        const mid = (a0 + a1) / 2;
        const half = Math.max((a1 - a0) / 2, room(label, 13, rShelf) / 2 + 0.4);
        return (
          <g
            key={r.key}
            className="rw-ring__shelf"
            data-on={here?.shelf === r.key ? "" : undefined}
            data-none={finding && hits === 0 ? "" : undefined}
            onClick={(e: MouseEvent) => {
              e.stopPropagation();
              const first = match.findIndex((m, i) => m && i >= r.first && i <= r.last);
              onGo(first >= 0 ? first : r.first);
            }}
          >
            <path className="rw-ring__line" d={arc(rLine, a0, a1)} />
            {/* the line the name is lettered on is also what the pointer lands on */}
            <path className="rw-ring__hit" id={`${id}${r.key}`} d={arc(rShelf, mid - half, mid + half)} />
            <text className="rw-ring__shelf-name">
              <textPath href={`#${id}${r.key}`} startOffset="50%" textAnchor="middle">
                {label}
              </textPath>
            </text>
          </g>
        );
      })}

      {narrow
        ? null
        : runs(pages, (p) => `${p.shelf}|${p.kind}`).map((r, k) => {
            const kind = pages[r.first].kind;
            const [a0, a1] = span(r);
            const mid = (a0 + a1) / 2;
            const half = Math.max((a1 - a0) / 2, room(kind, 11, rKind) / 2 + 0.3);
            const hits = match.slice(r.first, r.last + 1).some(Boolean);
            return (
              <g
                key={r.key}
                className="rw-ring__kind"
                data-on={here && `${here.shelf}|${here.kind}` === r.key ? "" : undefined}
                data-none={finding && !hits ? "" : undefined}
                onClick={(e: MouseEvent) => {
                  e.stopPropagation();
                  onGo(r.first);
                }}
              >
                {/* where one kind gives way to the next: a short cut across the ring */}
                {k > 0 ? <path className="rw-ring__cut" d={`M${P(rLine - 6, a0)}L${P(rLine + 6, a0)}`} /> : null}
                <path className="rw-ring__hit" id={`${id}k${k}`} d={arc(rKind, mid - half, mid + half)} />
                <text className="rw-ring__kind-name">
                  <textPath href={`#${id}k${k}`} startOffset="50%" textAnchor="middle">
                    {kind}
                  </textPath>
                </text>
              </g>
            );
          })}
    </svg>
  );
}

/* ---------- the card in hand, round ---------- */

const C = 200;
const PLATE = 124;
const R_TITLE = 156;
const R_META = 172;
/** The title runs round the top from 185° to 355°: this long, at most. */
const TITLE_ARC = R_TITLE * rad(170);
const pt = (r: number, deg: number) => `${(C + r * Math.cos(rad(deg))).toFixed(1)} ${(C + r * Math.sin(rad(deg))).toFixed(1)}`;

export function Disc({ page, index, n, shelf, pictured }: { page: WheelPage; index: number; n: number; shelf?: WheelShelf; pictured: WheelPage[] }) {
  const id = useId().replace(/:/g, "");
  const title = useRef<SVGTextPathElement>(null);

  // a long title is drawn in to fit its arc; a short one keeps its own spacing
  useIso(() => {
    const t = title.current;
    if (!t) return;
    t.removeAttribute("textLength");
    t.removeAttribute("lengthAdjust");
    if (t.getComputedTextLength() > TITLE_ARC) {
      t.setAttribute("textLength", TITLE_ARC.toFixed(0));
      t.setAttribute("lengthAdjust", "spacingAndGlyphs");
    }
  }, [page.title]);

  const meta = [`${two(index + 1)} / ${n}`, page.kind !== shelf?.kind ? page.kind : shelf?.title, page.minutes ? `${page.minutes} min` : ""].filter(Boolean).join("  ·  ");

  return (
    <svg className="rw-disc__art" viewBox="0 0 400 400" aria-hidden focusable="false">
      <defs>
        <clipPath id={`${id}c`}>
          <circle cx={C} cy={C} r={PLATE} />
        </clipPath>
        {/* round the top, left to right */}
        <path id={`${id}t`} d={`M${pt(R_TITLE, 185)}A${R_TITLE} ${R_TITLE} 0 0 1 ${pt(R_TITLE, 355)}`} />
        {/* round the bottom, left to right, so it reads upright */}
        <path id={`${id}b`} d={`M${pt(R_META, 162)}A${R_META} ${R_META} 0 0 0 ${pt(R_META, 18)}`} />
      </defs>

      {/* the whole file, small: one tick a card from the top, this one long and in the accent */}
      {Array.from({ length: n }, (_, i) => {
        const a = 270 + (360 * i) / n;
        const on = i === index;
        return <path key={i} className="rw-disc__tick" data-on={on ? "" : undefined} d={`M${pt(on ? 180 : 186, a)}L${pt(196, a)}`} />;
      })}

      <circle className="rw-disc__plate" cx={C} cy={C} r={PLATE} />
      {pictured.map((p) => (
        <image
          key={p.href}
          href={p.image}
          x={C - PLATE}
          y={C - PLATE}
          width={PLATE * 2}
          height={PLATE * 2}
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${id}c)`}
          opacity={p === page ? 1 : 0}
        />
      ))}
      {page.image ? null : (
        <>
          <text className="rw-disc__n" x={C} y={page.stat ? C - 14 : C} textAnchor="middle" dominantBaseline="central">
            {page.stat?.value ?? two(index + 1)}
          </text>
          {page.stat ? (
            <text className="rw-disc__sub" x={C} y={C + 46} textAnchor="middle">
              {page.stat.label}
            </text>
          ) : null}
        </>
      )}
      <circle className="rw-disc__edge" cx={C} cy={C} r={PLATE} />

      <text className="rw-disc__title">
        <textPath ref={title} href={`#${id}t`} startOffset="50%" textAnchor="middle">
          {page.title}
        </textPath>
      </text>
      <text className="rw-disc__meta">
        <textPath href={`#${id}b`} startOffset="50%" textAnchor="middle">
          {meta}
        </textPath>
      </text>
    </svg>
  );
}
