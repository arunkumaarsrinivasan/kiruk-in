"use client";

/**
 * Read's home (/notebook): every page on the site that is written to be read,
 * as one card file you turn. docs/READ_DIRECTORY_PLAN.md, and the project
 * skill .claude/skills/read-directory.
 *
 * Two distances of one object:
 *   Step in (the default): the wheel is far bigger than the screen; its rim
 *     passes a fixed mark at three o'clock and the names along it are an
 *     index you can read. One ring in from the pages is the main list: the
 *     shelves and their kinds, lettered along the circle. The card at the
 *     mark lies face-up beside it, round.
 *   Wheel: the whole file in view, drawn from the look saved in the wheel lab
 *     (/lab/wheel, ./look.json), with the same round card in its middle.
 *
 * Scrolling turns it at both distances, typing searches, and the distance is
 * the reader's choice and is remembered. Every page is a real link in the
 * markup, so the whole directory is there for a crawler and a keyboard.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ReadCursor } from "@/components/read/ReadCursor";
import type { WheelPage, WheelShelf } from "@/lib/content/read/wheel";
import "../read.css";
import look from "./look.json";
import { WheelArt, type WheelLook } from "./WheelArt";
import { Disc, InnerRing, type Geo } from "./WheelParts";
import "./wheel.css";

type WheelProps = { shelves: WheelShelf[]; pages: WheelPage[] };
const two = (n: number) => String(n).padStart(2, "0");

/** Scroll, in px, that turns the wheel by one card. */
const STEP = 96;
/** Room, in px, two names next to each other need at the rim. */
const LINE = 40;
const SHELF_GAP = 1.6;
const KIND_GAP = 0.6;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/**
 * The look saved in the wheel lab (/lab/wheel): the whole wheel is drawn from
 * it. Its middle is the round card, whatever the lab saved: the wheel keeps
 * round pictures and words set on circles at both distances.
 */
const LOOK: WheelLook = { ...(look.values as WheelLook), middle: "disc" };

/** Where the reader's distance (the whole wheel, or stepped in) is kept between visits. */
const DISTANCE_KEY = "kiruk-read-distance";

export function ReadWheel({ initialQuery = "", ...props }: WheelProps & { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  return <WheelView {...props} query={query} setQuery={setQuery} />;
}

function WheelView({ shelves, pages, query, setQuery }: WheelProps & { query: string; setQuery: (q: string) => void }) {
  const router = useRouter();
  const n = pages.length;
  const [at, setAt] = useState(0);
  /** Where the wheel is turned to, with the fraction between two cards: what the drawing follows. */
  const [turn, setTurn] = useState(0);
  const [peek, setPeek] = useState<number | null>(null);
  // stepped in by default: the rim, the names and the two rings; `?z=0` stands back to the whole wheel
  const [close, setClose] = useState(true);
  const [geo, setGeo] = useState<Geo | null>(null);
  const geoRef = useRef<Geo | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  /** How far in the reader stands: 0 the whole wheel, 1 only its rim. */
  const zoom = useRef({ z: 1, raf: 0 });

  // Each card's slot on the rim; the gaps between shelves and kinds are slots too.
  const { slots, total, heads } = useMemo(() => {
    const slots: number[] = [];
    const heads: { id: string; title: string; count: number; slot: number; first: number }[] = [];
    let slot = 0;
    pages.forEach((p, i) => {
      const prev = pages[i - 1];
      if (!prev || prev.shelf !== p.shelf) {
        if (prev) slot += SHELF_GAP;
        const s = shelves.find((x) => x.id === p.shelf);
        heads.push({ id: p.shelf, title: s?.title ?? p.shelf, count: s?.count ?? 0, slot: slot - 1.05, first: i });
      } else if (prev.kind !== p.kind) slot += KIND_GAP;
      slots.push(slot);
      slot += 1;
    });
    return { slots, heads, total: slot + SHELF_GAP };
  }, [pages, shelves]);

  const match = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return pages.map((p) => !needle || `${p.title} ${p.summary ?? ""} ${p.kind} ${p.meta ?? ""}`.toLowerCase().includes(needle));
  }, [pages, query]);
  const found = useMemo(() => match.flatMap((m, i) => (m ? [i] : [])), [match]);

  /**
   * Put the wheel where the zoom and the scroll say: its size, how far apart
   * the cards stand, which slot is at the mark, and how much of each name
   * shows (a name far round the wheel would be upside down, so it fades).
   * Written straight to the element; no React state per frame.
   */
  const place = useCallback(() => {
    const el = root.current;
    const view = el?.querySelector<HTMLElement>(".rw-view");
    if (!el || !view) return 0;
    const W = view.clientWidth;
    const H = view.clientHeight;
    const z = zoom.current.z;
    const narrow = W < 832;
    const R0 = narrow ? Math.min(0.4 * H, 0.4 * W) : Math.min(0.4 * H, 0.23 * W);
    const R1 = (narrow ? 0.96 : 1.08) * window.innerHeight;
    const R = R0 + (R1 - R0) * z;
    // one line of type between cards, and never more than a whole turn: small, the ring is closed; grown, it opens
    const pitch = Math.min(360 / total, (LINE / R) * 57.2958);
    const mx0 = W / 2 + R0;
    const mx1 = narrow ? 112 : 0.27 * W;
    el.style.setProperty("--R", `${R.toFixed(1)}px`);
    el.style.setProperty("--mx", `${(mx0 + (mx1 - mx0) * z).toFixed(1)}px`);
    el.style.setProperty("--pitch", pitch.toFixed(4));
    el.style.setProperty("--z", z.toFixed(3));
    // a phone's whole wheel has no room beside it for names
    el.toggleAttribute("data-tight", narrow && z < 0.6);
    // the inner ring is drawn in the wheel's own frame: it needs the size, read again only when the size changes
    const g = geoRef.current;
    if (!g || Math.abs(g.R - R) > 0.5 || g.narrow !== narrow) {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const next = { R, pitch, len: (parseFloat(getComputedStyle(el).getPropertyValue("--len")) || 5.5) * rem, narrow };
      geoRef.current = next;
      setGeo(next);
    }

    const f = clamp(window.scrollY / STEP, 0, n - 1);
    const i = Math.floor(f);
    const here = slots[i] + (slots[Math.min(n - 1, i + 1)] - slots[i]) * (f - i);
    el.style.setProperty("--at", here.toFixed(4));
    el.querySelectorAll<HTMLElement>(".rw-spoke").forEach((sp) => {
      const off = Math.abs((Number(sp.dataset.slot) - here) * pitch) % 360;
      const far = clamp(1 - ((off > 180 ? 360 - off : off) - 42) / 26, 0, 1);
      sp.style.setProperty("--far", far.toFixed(3));
      sp.toggleAttribute("data-far", far < 0.02);
    });
    return Math.round(f);
  }, [n, slots, total]);

  const go = useCallback(
    (i: number) => {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: clamp(i, 0, n - 1) * STEP, behavior: calm ? "auto" : "smooth" });
    },
    [n],
  );

  /** Step in or stand back. The wheel is already on screen and moving, so it eases in and out. */
  const stand = useCallback(
    (target: number) => {
      const zs = zoom.current;
      try {
        window.localStorage.setItem(DISTANCE_KEY, target > 0.5 ? "in" : "back");
      } catch {
        /* remembered for this visit only */
      }
      // on the way in the growing wheel takes over at once; on the way out the drawn one returns when it has settled
      if (target > 0.5) setClose(true);
      cancelAnimationFrame(zs.raf);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        zs.z = target;
        place();
        setClose(target > 0.5);
        return;
      }
      const from = zs.z;
      const t0 = performance.now();
      const run = (t: number) => {
        const k = Math.min(1, (t - t0) / 420);
        const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        zs.z = from + (target - from) * e;
        place();
        if (k < 1) zs.raf = requestAnimationFrame(run);
        else setClose(target > 0.5);
      };
      zs.raf = requestAnimationFrame(run);
    },
    [place],
  );

  // The scroll turns the wheel; a pinch (or Ctrl + wheel) steps in and out by hand.
  useEffect(() => {
    document.documentElement.classList.add("rw-snap");
    const zs = zoom.current;
    // stepped in unless the reader last stood back; `?z=` sets the distance by address
    const asked = new URLSearchParams(window.location.search).get("z");
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(DISTANCE_KEY);
    } catch {
      /* private mode: stepped in */
    }
    if (asked !== null || saved === "back") {
      zs.z = asked !== null ? clamp(Number(asked) || 0, 0, 1) : 0;
      setClose(zs.z > 0.5);
    }
    let raf = 0;
    const read = () => {
      raf = 0;
      const near = place();
      setAt((was) => (was === near ? was : near));
      setTurn(clamp(window.scrollY / STEP, 0, n - 1));
    };
    const tick = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      cancelAnimationFrame(zs.raf);
      zs.z = clamp(zs.z - e.deltaY * 0.004, 0, 1);
      setClose(zs.z > 0.5);
      tick();
    };
    read();
    window.addEventListener("scroll", tick, { passive: true });
    window.addEventListener("resize", tick);
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("scroll", tick);
      window.removeEventListener("resize", tick);
      window.removeEventListener("wheel", onWheel);
      cancelAnimationFrame(raf);
      cancelAnimationFrame(zs.raf);
      document.documentElement.classList.remove("rw-snap");
    };
  }, [place, n]);

  // A link to a shelf (/notebook#work, as every rail has) turns the wheel to its first page:
  // on arrival, and when the address's #shelf changes under the page.
  useEffect(() => {
    let moved = false;
    let timers: number[] = [];
    const mine = () => (moved = true);
    const toShelf = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const first = pages.findIndex((p) => p.shelf === id);
      if (first < 0) return;
      const top = first * STEP;
      moved = false;
      timers.forEach((t) => window.clearTimeout(t));
      // The router's own look for an element called #work comes up empty and puts the page back
      // at the top a moment after load, so the turn is put again a few times in the first second,
      // unless the reader has already moved the wheel themselves.
      const put = () => {
        if (!moved && Math.abs(window.scrollY - top) > STEP / 2) window.scrollTo({ top, behavior: "instant" });
      };
      timers = [0, 150, 400, 900].map((t) => window.setTimeout(() => requestAnimationFrame(put), t));
    };
    toShelf();
    window.addEventListener("hashchange", toShelf);
    window.addEventListener("wheel", mine, { passive: true });
    window.addEventListener("touchstart", mine, { passive: true });
    window.addEventListener("keydown", mine);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener("hashchange", toShelf);
      window.removeEventListener("wheel", mine);
      window.removeEventListener("touchstart", mine);
      window.removeEventListener("keydown", mine);
    };
  }, [pages]);

  // A search brings the first card that matches to the mark.
  useEffect(() => {
    if (query.trim() && found.length && !match[at]) go(found[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  /** One card on, among the cards that match. */
  const stepBy = (by: number) => {
    if (!found.length) return;
    const here = found.findIndex((i) => i >= at);
    const from = here < 0 ? found.length - 1 : found[here] === at ? here : by > 0 ? here - 1 : here;
    go(found[clamp(from + by, 0, found.length - 1)]);
  };

  // Typing anywhere searches; up and down turn one card; Enter opens the card at the mark.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const typing = t.tagName === "INPUT";
      if (e.key === "Escape") return setQuery("");
      const by = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : e.key === "PageDown" ? 5 : e.key === "PageUp" ? -5 : 0;
      if (by) {
        e.preventDefault();
        return stepBy(by);
      }
      if (e.key === "Enter" && t.tagName !== "A" && t.tagName !== "BUTTON" && pages[at]?.href) return router.push(pages[at].href as string);
      if (typing) return;
      if (e.key === "/") e.preventDefault();
      if (e.key === "/" || /^[a-z]$/i.test(e.key)) input.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const page = pages[at];
  const shelf = shelves.find((s) => s.id === page.shelf);
  const pictured = pages.filter((p) => p.image);
  const linked = new Set(query.trim() ? [] : (page.links ?? []));

  return (
    <div ref={root} className="read read-wheel" data-close={close ? "" : undefined} style={{ "--rw-track": `${(n - 1) * STEP}px` } as CSSProperties}>
      <ReadCursor />
      <h1 className="rw-vh">Read</h1>
      {/* what a screen reader hears as the wheel turns */}
      <p className="rw-vh" aria-live="polite">
        {page.title}. {page.kind}. {page.summary ?? ""}
      </p>
      <div className="rw-stops" aria-hidden>
        {pages.map((p, i) => (
          <i key={p.href ?? p.title} style={{ top: i * STEP }} />
        ))}
      </div>

      <div className="rw-stage">
        <div className="rw-view">
          <div className="rw-wheel">
            <span className="rw-rim" aria-hidden />
            {/* the main list, one layer in from the pages */}
            {geo && close ? <InnerRing geo={geo} pages={pages} shelves={shelves} slots={slots} match={match} finding={query.trim().length > 0} at={at} onGo={go} /> : null}
            {heads.map((h) => (
              <button key={h.id} type="button" className="rw-spoke rw-head read-label rw-label" data-slot={h.slot} style={{ "--slot": h.slot } as CSSProperties} onClick={() => go(h.first)}>
                {h.title} <span>{h.count}</span>
              </button>
            ))}
            {pages.map((p, i) => (
              <Link
                key={p.href ?? p.title}
                href={p.href ?? "#"}
                className="rw-spoke"
                data-slot={slots[i]}
                data-on={i === at ? "" : undefined}
                data-near={Math.abs(i - at) <= 9 ? "" : undefined}
                data-kin={p.shelf === page.shelf ? "" : undefined}
                data-off={match[i] ? undefined : ""}
                data-link={p.href && linked.has(p.href) ? "" : undefined}
                data-peek={i === peek && i !== at ? "" : undefined}
                aria-current={i === at ? "true" : undefined}
                tabIndex={match[i] ? undefined : -1}
                style={{ "--slot": slots[i], "--t": `${p.minutes ? (1.6 + Math.sqrt(p.minutes) * 1.5).toFixed(1) : 2}px` } as CSSProperties}
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse") setPeek(i);
                }}
                onPointerLeave={() => setPeek(null)}
                onFocus={() => go(i)}
                onClick={(e) => {
                  // a card away from the mark turns to the mark first; the one at the mark opens
                  if (i !== at || !p.href) {
                    e.preventDefault();
                    go(i);
                  }
                }}
              >
                <span className="rw-line" aria-hidden />
                <span className="rw-n" aria-hidden>
                  {two(i + 1)}
                </span>
                <span className="rw-name">{p.title}</span>
              </Link>
            ))}
          </div>
          <span className="rw-mark" aria-hidden />

          {/* standing back: the whole wheel, drawn from the look saved in the lab. It turns with the scroll and takes the pointer. */}
          <div className="rw-art" aria-hidden={close}>
            <WheelArt
              params={LOOK}
              shelves={shelves}
              pages={pages}
              live={{
                turn,
                show: peek ?? undefined,
                off: query.trim() ? match.map((ok) => !ok) : undefined,
                onPeek: setPeek,
                // a card away from the mark turns to the mark first; the one at the mark opens
                onPick: (i) => (i === at && pages[i].href ? router.push(pages[i].href as string) : go(i)),
                onOpen: (i) => pages[i].href && router.push(pages[i].href as string),
              }}
            />
          </div>

          <div className="rw-bar">
            <div className="rw-switch" role="group" aria-label="Distance">
              <button type="button" aria-pressed={!close} onClick={() => stand(0)}>
                Wheel
              </button>
              <button type="button" aria-pressed={close} onClick={() => stand(1)}>
                Step in
              </button>
            </div>
            <div className="rw-find" role="search">
              <label htmlFor="rw-q">Find</label>
              <input ref={input} id="rw-q" type="search" value={query} autoComplete="off" placeholder="type a word" onChange={(e) => setQuery(e.target.value)} />
            </div>
            {query.trim() ? (
              <span className="rw-fact" aria-live="polite">
                {found.length ? `${found.length} of ${n}` : `No card mentions “${query.trim()}”`}
              </span>
            ) : null}
          </div>
        </div>

        {/* the card at the mark, face-up and round. Press the disc to open it. */}
        <article className="rw-card rw-disc" inert={!close}>
          <h2 className="rw-vh">{page.title}</h2>
          <Link href={page.href ?? "#"} className="rw-disc__link" tabIndex={-1} aria-hidden>
            <Disc page={page} index={at} n={n} shelf={shelf} pictured={pictured} />
          </Link>
          {/* what it holds, and the way in: left-aligned under the disc */}
          <div className="rw-card__text">
            {page.summary ? <p className="rw-sum">{page.summary}</p> : null}
            {page.href ? (
              <Link href={page.href} className="rw-go rw-disc__open" aria-label={`Open ${page.title}`}>
                Open it →
              </Link>
            ) : (
              <span className="rw-fact">Not written yet</span>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
