"use client";

/**
 * PROTO read-home · Ring. Axis: the index as one object. The page is a round
 * card file seen from above and nothing else: every page is a card standing
 * on edge, so each is a line, and a thicker line is a longer read.
 *
 * Point at a line and that card slides out of the stack and lies face-up in
 * the middle; the cards it is linked to rise with it. Roll the wheel to turn
 * through the file. Type, and the cards that do not match sink while the ones
 * that do are listed in the middle. Press a shelf's name on the rim and only
 * that shelf stands. There is no rail, no title and nothing under the ring.
 */

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { ReadCursor } from "@/components/read/ReadCursor";
import { facts, two } from "./shared";
import type { ProtoPage, ShelfId, VariantProps } from "./types";
import "./ring.css";

/** Empty slots left between shelves, and between kinds on one shelf. */
const SHELF_GAP = 1.6;
const KIND_GAP = 0.6;
/** The card that is out when the page opens, so the ring shows what it does. */
const START = "/making/loader-eye";
/** Matches listed in the middle while searching. */
const LISTED = 6;

// The drawing under the cards: 1000 units across, so 10 units = 1cqw of the ring.
export const C = 500;
const R_ARC = 463;
const pt = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(C + r * Math.sin(a)).toFixed(1)} ${(C - r * Math.cos(a)).toFixed(1)}`;
};
/** An arc from a0 to a1, degrees clockwise from the top; drawn backwards when its lettering must read upright. */
export const arc = (r: number, a0: number, a1: number, clockwise = true) =>
  `M${pt(r, clockwise ? a0 : a1)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} ${clockwise ? 1 : 0} ${pt(r, clockwise ? a1 : a0)}`;
/** The shorter way round between two bearings. */
const apart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

type Spot = { card: number } | { shelf: ShelfId } | null;

export function Ring({ shelves, pages }: VariantProps) {
  const router = useRouter();
  const n = pages.length;
  const [query, setQuery] = useState("");
  const [shelf, setShelf] = useState<ShelfId | "all">("all");
  const [sel, setSel] = useState(() => Math.max(0, pages.findIndex((p) => p.href === START)));
  /** How the card was chosen: a hand on the keys gets no slide. */
  const [via, setVia] = useState<"pointer" | "key">("pointer");
  const [hot, setHot] = useState<"card" | ShelfId | null>(null);
  const [press, setPress] = useState(false);
  const [width, setWidth] = useState(720);
  const ring = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  /** Where the pointer was when the wheel last turned the file: it must move off that spot to choose again. */
  const held = useRef<{ x: number; y: number } | null>(null);

  // Where each card stands: degrees clockwise from the top.
  const { angles, step, arcs } = useMemo(() => {
    const at: number[] = [];
    let slot = 0;
    pages.forEach((p, i) => {
      const prev = pages[i - 1];
      if (prev) slot += prev.shelf !== p.shelf ? SHELF_GAP : prev.kind !== p.kind ? KIND_GAP : 0;
      at.push(slot);
      slot += 1;
    });
    const step = 360 / (slot + SHELF_GAP);
    const angles = at.map((s) => (s + SHELF_GAP / 2 + 0.5) * step);
    const arcs = shelves.flatMap((s) => {
      const first = pages.findIndex((p) => p.shelf === s.id);
      const last = pages.map((p) => p.shelf).lastIndexOf(s.id);
      if (first < 0) return [];
      const a0 = angles[first] - step / 2;
      const a1 = angles[last] + step / 2;
      return [{ ...s, a0, a1, mid: (a0 + a1) / 2 }];
    });
    return { angles, step, arcs };
  }, [pages, shelves]);

  const match = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return pages.map(
      (p) => (shelf === "all" || p.shelf === shelf) && (!needle || `${p.title} ${p.summary ?? ""} ${p.kind} ${p.meta ?? ""}`.toLowerCase().includes(needle)),
    );
  }, [pages, query, shelf]);
  const found = useMemo(() => match.flatMap((m, i) => (m ? [i] : [])), [match]);
  /** The card that is out: the chosen one, or the first that still matches. */
  const on = match[sel] ? sel : (found[0] ?? -1);
  const page = on >= 0 ? pages[on] : undefined;
  const finding = query.trim().length > 0;
  const linked = useMemo(() => new Set(finding ? [] : (page?.links ?? [])), [page, finding]);

  const choose = (i: number, how: "pointer" | "key") => {
    if (i < 0 || i === sel) return;
    setVia(how);
    setSel(i);
  };

  const open = (p: ProtoPage | undefined, e?: { metaKey: boolean; ctrlKey: boolean }) => {
    if (!p?.href) return;
    if (e?.metaKey || e?.ctrlKey) window.open(p.href, "_blank", "noopener");
    else router.push(p.href);
  };

  /** One card on, among the cards that match. */
  const stepBy = (dir: 1 | -1, how: "pointer" | "key" = "key") => {
    if (found.length < 2) return;
    const at = found.indexOf(on);
    choose(found[(at + dir + found.length) % found.length], how);
  };
  const turn = useRef(stepBy);
  turn.current = stepBy;

  const clear = () => {
    setQuery("");
    setShelf("all");
  };

  /** What is under the pointer: a card by its bearing, a shelf's name on the rim, or nothing. */
  const read = (e: { clientX: number; clientY: number }): Spot => {
    const box = ring.current?.getBoundingClientRect();
    if (!box) return null;
    const dx = e.clientX - (box.left + box.width / 2);
    const dy = e.clientY - (box.top + box.height / 2);
    const reach = Math.hypot(dx, dy) / (box.width / 2);
    if (reach < 0.5 || reach > 1.03) return null;
    const deg = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
    if (reach > 0.9) {
      // a short shelf still has a name wide enough to press
      const near = arcs.map((a) => ({ id: a.id, d: Math.max(0, apart(a.mid, deg) - Math.max((a.a1 - a.a0) / 2, 9)) })).sort((a, b) => a.d - b.d)[0];
      return near && near.d < 2 ? { shelf: near.id } : null;
    }
    let best = -1;
    let gap = Infinity;
    for (const i of found) {
      const d = apart(angles[i], deg);
      if (d < gap) {
        gap = d;
        best = i;
      }
    }
    return best < 0 ? null : { card: best };
  };

  // The lettering on the rim keeps its size whatever the ring's.
  useEffect(() => {
    const el = ring.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth || 720));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The wheel turns through the file, one card a notch. The page has nothing else to scroll to.
  useEffect(() => {
    const el = ring.current;
    if (!el) return;
    let sum = 0;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      sum += e.deltaY;
      if (Math.abs(sum) < 40) return;
      held.current = { x: e.clientX, y: e.clientY };
      turn.current(sum > 0 ? 1 : -1, "pointer");
      sum = 0;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // Typing anywhere searches: a letter, or "/", goes to the field. Escape puts every card back.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") return clear();
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      if (e.key === "/") e.preventDefault();
      if (e.key === "/" || /^[a-z]$/i.test(e.key)) input.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  /** How far a card leans away from the one that is out: its neighbours part to let it through. */
  const lean = (i: number) => {
    if (on < 0) return 0;
    let d = i - on;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    const k = Math.abs(d);
    return Math.sign(d) * (k === 1 ? 1 : k === 2 ? 0.5 : k === 3 ? 0.22 : 0);
  };

  const keys = (e: ReactKeyboardEvent) => {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (dir) {
      // the ring has the keys: the harness must not also flip the variant
      e.preventDefault();
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      stepBy(dir as 1 | -1);
    } else if (e.key === "Enter") open(page, e);
    else if (e.key === "Home" && found.length) choose(found[0], "key");
    else if (e.key === "End" && found.length) choose(found[found.length - 1], "key");
  };

  const pictured = pages.filter((p) => p.image);
  const letter = (11.5 * 1000) / width;
  const bearing = on >= 0 ? (angles[on] * Math.PI) / 180 : 0;
  // the matches listed in the middle: a window of them around the one that is out
  const at = Math.max(0, found.indexOf(on));
  const from = Math.max(0, Math.min(at - 2, found.length - LISTED));
  const listed = found.slice(from, from + LISTED);

  return (
    <div className="read rh rh--ring">
      <ReadCursor />
      <h1 className="rh-vh">Read</h1>

      <div className="rh-stage">
        <div className="rh-find rh-find--corner" role="search">
          <label htmlFor="rh-rq">Find</label>
          <input
            ref={input}
            id="rh-rq"
            type="search"
            value={query}
            autoComplete="off"
            placeholder="type a word"
            onChange={(e) => {
              setVia("key");
              setQuery(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") open(page, e);
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                stepBy(e.key === "ArrowDown" ? 1 : -1);
              }
            }}
          />
        </div>

        <div
          ref={ring}
          className="rh-ring"
          tabIndex={0}
          role="group"
          aria-roledescription="card file"
          aria-label={`${n} pages. Arrow keys turn through the cards, Enter opens the one that is out. Type to search.`}
          data-hot={hot ? "" : undefined}
          data-key={via === "key" ? "" : undefined}
          onKeyDown={keys}
          onPointerMove={(e) => {
            if (e.pointerType === "touch") return;
            // after the wheel turned the file, the pointer has to move off its spot to choose again
            if (held.current && Math.hypot(e.clientX - held.current.x, e.clientY - held.current.y) < 14) return;
            held.current = null;
            const spot = read(e);
            setHot(!spot ? null : "card" in spot ? "card" : spot.shelf);
            if (spot && "card" in spot) choose(spot.card, "pointer");
          }}
          onPointerLeave={() => {
            setHot(null);
            setPress(false);
          }}
          onPointerDown={(e) => {
            const spot = read(e);
            if (e.pointerType === "mouse" && spot && "card" in spot) setPress(true);
          }}
          onPointerUp={() => setPress(false)}
          onClick={(e) => {
            const spot = read(e);
            if (!spot) return;
            if ("shelf" in spot) return setShelf(shelf === spot.shelf ? "all" : spot.shelf);
            // a finger has no hover: the first tap takes the card out, the middle opens it
            if ((e.nativeEvent as unknown as PointerEvent).pointerType !== "mouse" && spot.card !== on) return choose(spot.card, "pointer");
            if ((e.nativeEvent as unknown as PointerEvent).pointerType !== "mouse") return;
            open(pages[spot.card], e);
          }}
        >
          <svg viewBox="0 0 1000 1000" focusable="false" aria-hidden>
            {/* the spindle the cards stand around */}
            <circle className="rh-ring__hub" cx={C} cy={C} />
            {arcs.map((s) => {
              const half = Math.max((s.a1 - s.a0) / 2, 40);
              // on the lower half the lettering runs the other way round, so it is never upside down
              const upright = s.mid < 90 || s.mid > 270;
              return (
                <g key={s.id} className="rh-ring__shelf" data-on={(shelf === "all" ? page?.shelf : shelf) === s.id ? "" : undefined} data-only={shelf === s.id ? "" : undefined} data-hot={hot === s.id ? "" : undefined}>
                  <path d={arc(R_ARC, s.a0, s.a1)} />
                  <path className="rh-ring__rail" id={`rh-arc-${s.id}`} d={arc(upright ? R_ARC + 9 : R_ARC + 9 + letter * 0.78, s.mid - half, s.mid + half, upright)} />
                  <text fontSize={letter}>
                    <textPath href={`#rh-arc-${s.id}`} startOffset="50%" textAnchor="middle">
                      {s.title} {s.count}
                    </textPath>
                  </text>
                </g>
              );
            })}
          </svg>

          {pages.map((p, i) => (
            <span
              key={p.href ?? p.title}
              className="rh-card"
              aria-hidden
              data-on={i === on ? "" : undefined}
              data-off={match[i] ? undefined : ""}
              data-kin={page && p.shelf === page.shelf ? "" : undefined}
              data-link={p.href && linked.has(p.href) ? "" : undefined}
              style={
                {
                  "--a": angles[i].toFixed(2),
                  "--t": `${p.minutes ? (1.6 + Math.sqrt(p.minutes) * 1.5).toFixed(1) : 2}px`,
                  "--o": lean(i),
                  "--out": i === on ? (press ? 0.55 : 1) : p.href && linked.has(p.href) ? 0.4 : 0,
                } as CSSProperties
              }
            />
          ))}

          {/* the number on the tip of the card that is out */}
          {page ? (
            <span className="rh-tab" aria-hidden style={{ "--sx": Math.sin(bearing).toFixed(4), "--sy": (-Math.cos(bearing)).toFixed(4) } as CSSProperties}>
              {two(on + 1)}
            </span>
          ) : null}

          {/* the middle: the card that is out, face-up; or, while searching, the cards that match */}
          {finding ? (
            <div className="rh-hub rh-hub--find" onClick={(e) => e.stopPropagation()}>
              <p className="read-label rh-label" aria-hidden>
                {found.length} of {n}
              </p>
              {found.length ? (
                <ol>
                  {listed.map((i) => (
                    <li key={i}>
                      <button type="button" tabIndex={-1} data-on={i === on ? "" : undefined} onMouseEnter={() => choose(i, "pointer")} onClick={(e) => open(pages[i], e)}>
                        {pages[i].title}
                      </button>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="rh-sum">No card mentions “{query.trim()}”.</p>
              )}
              {found.length > LISTED ? <p className="rh-fact">{found.length - LISTED} more. Keep typing, or sweep the ring.</p> : null}
              {found.length === 0 ? (
                <button type="button" className="rh-hub__clear" onClick={clear}>
                  Show all {n}
                </button>
              ) : null}
            </div>
          ) : page ? (
            <Link className="rh-hub" href={page.href ?? "#"} tabIndex={-1} aria-hidden onClick={(e) => e.stopPropagation()}>
              <span className="rh-hub__face">
                {pictured.map((p) => (
                  <Image key={p.href} src={p.image as string} alt="" fill sizes="20rem" loading="eager" data-on={p === page ? "" : undefined} />
                ))}
                {page.image ? null : <span className="rh-hub__n">{page.stat?.value ?? two(on + 1)}</span>}
              </span>
              <span className="read-label rh-label">{page.stat && !page.image ? page.stat.label : `${two(on + 1)} / ${n} · ${page.kind}`}</span>
              <span className="rh-hub__title">{page.title}</span>
              {page.summary ? <span className="rh-sum">{page.summary}</span> : null}
              <span className="rh-fact">{facts(page, { kind: false }) || "A short page"}</span>
            </Link>
          ) : null}
        </div>

        {/* what a screen reader hears as the cards turn */}
        <p className="rh-vh" aria-live="polite">
          {page ? `${page.title}. ${page.kind}. ${page.summary ?? ""}` : `No card mentions ${query.trim()}.`}
        </p>

        {/* a finger has no hover and no wheel: it steps, and on a phone the card's name sits under the ring */}
        <div className="rh-under">
          <button type="button" aria-label="Previous card" onClick={() => stepBy(-1, "pointer")} disabled={found.length < 2}>
            ←
          </button>
          {page?.href ? (
            <Link className="rh-under__title" href={page.href}>
              {page.title}
            </Link>
          ) : (
            <span className="rh-under__title">{page?.title ?? "No card"}</span>
          )}
          <button type="button" aria-label="Next card" onClick={() => stepBy(1, "pointer")} disabled={found.length < 2}>
            →
          </button>
        </div>
      </div>
    </div>
  );
}
