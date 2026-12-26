"use client";

/**
 * Read's home (/notebook) as one concentric dial, drawn the way the making-of
 * lineage dial is (components/making/lineage): every page round one dial,
 * titles on their rays, a track with a tick per page, the shelves and their
 * kinds lettered on brackets inside it, a mark per page, an iris ring and a
 * round pupil holding the page in focus. The page at three o'clock is in
 * focus; a dashed reading line runs from it to its card on the right.
 *
 * The whole screen is used: the index (Find, shelves and their kinds) on the
 * left, the dial in the middle, the focused page's card on the right. On a
 * narrow screen the index folds into Find above and the card sits below.
 *
 * The scroll turns the dial (one page per STEP px, snapping), as the old wheel
 * did, so a keyboard, a #shelf address and `?q=` all keep working. Every page
 * is a real link in the markup.
 *
 * The pointer is the gaze. The pupil turns to the page pointed at and takes its
 * picture, the right rim (or the card) reads it out, and its links are drawn, all
 * without turning the dial; so running round the ring leafs through Read. A
 * shelf's name on the left rim lights its pages. The pointer gone, the eye comes
 * back to the page on the reading line. A mouse, having seen the page, opens it
 * with one click on its title; a finger turns to it first.
 *
 * React draws the dial standing at a page; between two pages the drawn dial is
 * turned as one piece (`settle`), so a scroll redraws it once a page, not once a
 * frame. It opens at the page read last, and each page says how far it was read.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ReadCursor } from "@/components/read/ReadCursor";
import { DEG, P, TAU, clamp, f, useIntent, wrap, type Geo } from "@/components/making/lineage/parts";
import { lidBottom, navBottom, useEra } from "@/components/read/eye/util";
import { getPlaces, isBegun, isRead, lastPlace, type Place } from "@/components/read/place";
import type { WheelPage, WheelShelf } from "@/lib/content/read/wheel";
import "../read.css";
import "./read-dial.css";

type Props = { shelves: WheelShelf[]; pages: WheelPage[] };
type ShelfId = WheelShelf["id"];

/** A page's picture at the pupil's size. */
const small = (src: string) => (src.startsWith("/") && !src.endsWith(".svg") ? `/_next/image?url=${encodeURIComponent(src)}&w=640&q=75` : src);
const fetched = new Set<string>();
const fetchPicture = (src?: string) => {
  if (!src || fetched.has(src)) return;
  fetched.add(src);
  const im = new Image();
  im.src = small(src);
};

const two = (n: number) => String(n).padStart(2, "0");
/** Scroll, in px, that turns the dial by one page. */
const STEP = 96;
const SHELF_GAP = 1.6;
const KIND_GAP = 0.6;

/** The dial's radii for a square cell of side `side`; the same bands as the lineage dial, plus a ring for kinds. */
interface ReadGeo extends Geo {
  rKind: number;
}
function geoFor(W: number, H: number): ReadGeo {
  const half = Math.max(140, Math.min(W, H) / 2);
  const phone = W < 560;
  const C: [number, number] = [W / 2, H / 2];
  if (phone) {
    const RL = half - 6;
    return { W, H, phone, C, RL, LBL: 0, r1: RL - 2, r0: RL - 12, rText: RL - 14, rKind: RL - 30, rf: RL - 42, rp: RL * 0.44 };
  }
  const LBL = clamp(half * 0.4, 118, 200);
  const RL = half - LBL - 4;
  return { W, H, phone, C, RL, LBL, r1: RL - 4, r0: RL - 14, rText: RL - 16, rKind: RL - 34, rf: RL - 50, rp: clamp(RL * 0.42, 64, 170) };
}

const arcPath = (g: Geo, r: number, a: number, b: number) => {
  const p = P(g, a, r);
  const q = P(g, b, r);
  return `M${f(p[0])} ${f(p[1])} A${f(r)} ${f(r)} 0 ${Math.abs(b - a) > Math.PI ? 1 : 0} ${b > a ? 1 : 0} ${f(q[0])} ${f(q[1])}`;
};
const radial = (g: Geo, th: number, r0: number, r1: number) => {
  const a = P(g, th, r0);
  const b = P(g, th, r1);
  return `M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}`;
};
const ring = (g: Geo, r: number) => `M${f(g.C[0] - r)} ${f(g.C[1])} a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0 a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`;

/** A mark per shelf, like the lineage dial's mark per kind. */
function Mark({ shelf, p }: { shelf: ShelfId; p: [number, number] }) {
  const [x, y] = p;
  switch (shelf) {
    case "life":
      return <circle cx={x} cy={y} r={3.4} className="rd-mark rd-mark--fill" />;
    case "making":
      return <rect x={x - 2.9} y={y - 2.9} width={5.8} height={5.8} className="rd-mark rd-mark--fill" />;
    case "work":
      return <path d={`M${x} ${y - 4} L${x + 4} ${y} L${x} ${y + 4} L${x - 4} ${y} Z`} className="rd-mark rd-mark--fill" />;
    default:
      return <circle cx={x} cy={y} r={3.2} className="rd-mark rd-mark--ring" />;
  }
}

interface Run {
  key: string;
  label: string;
  first: number;
  last: number;
}
function runs(pages: WheelPage[], key: (p: WheelPage) => string, label: (p: WheelPage) => string): Run[] {
  const out: Run[] = [];
  pages.forEach((p, i) => {
    const k = key(p);
    const last = out[out.length - 1];
    if (last && last.key === k) last.last = i;
    else out.push({ key: k, label: label(p), first: i, last: i });
  });
  return out;
}

/** The size of an element, kept current. */
function useSize() {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: Math.round(el.clientWidth), h: Math.round(el.clientHeight) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, size] as const;
}

/** The window and the lids, as Read inside the eye reads them (components/read/eye/EyeRead.tsx). */
function useDims() {
  const [d, setD] = useState<{ w: number; h: number; nav: number; lid: number } | null>(null);
  useEffect(() => {
    const read = () => setD({ w: window.innerWidth, h: window.innerHeight, nav: navBottom(), lid: lidBottom() || 52 });
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  return d;
}

/** Where a name on a rim stands: s along the rim from the mark (px), on the left or the right half of the globe. */
function onRim(side: "l" | "r", s: number, cx: number, cy: number, R: number): CSSProperties {
  const th = s / R;
  const x = side === "l" ? cx - R * Math.cos(th) : cx + R * Math.cos(th);
  const y = cy + R * Math.sin(th);
  const deg = ((side === "l" ? -th : th) * 180) / Math.PI;
  return { transform: `translate(${f(x)}px, ${f(y)}px) rotate(${f(deg)}deg)` };
}

/** What opening a page does, in words: starts it, carries on from the section the reader stopped in, or reads it again. */
function opening(p: WheelPage, place?: Place): { href: string; label: string; fact: string } | null {
  if (!p.href) return null;
  const whole = p.minutes ? `${p.minutes} min read` : "";
  if (place && isBegun(place))
    return {
      href: place.sec ? `${p.href}#${place.sec}` : p.href,
      label: place.name ? `Carry on from “${place.name}”` : "Carry on",
      fact: p.minutes ? `${Math.max(1, Math.ceil(p.minutes * (1 - place.at)))} of ${p.minutes} min left` : "",
    };
  return { href: p.href, label: isRead(place) ? "Read it again" : "Open it", fact: whole };
}

/** A summary's first sentence, and the rest of it. */
function sentences(text: string): [string, string] {
  const m = /^.+?[.!?](?=\s+[A-Z“"0-9])/.exec(text);
  return m ? [m[0], text.slice(m[0].length)] : [text, ""];
}

/** Whether a page answers a search; an empty search is answered by every page. */
const mentions = (p: WheelPage, needle: string) => !needle || `${p.title} ${p.summary ?? ""} ${p.kind} ${p.meta ?? ""}`.toLowerCase().includes(needle);

export function ReadDial({ shelves, pages }: Props) {
  const router = useRouter();
  const n = pages.length;
  const [query, setQuery] = useState("");
  /** The page on the reading line: the one the dial is drawn standing at. */
  const [at, setAt] = useState(0);
  /** Where the scroll has turned the dial to, with the fraction between two pages. */
  const turned = useRef(0);
  /** How far from the drawn page the dial is turned right now, in radians, and what turns with it. */
  const drawnAt = useRef(0);
  const residue = useRef(0);
  const spunMarks = useRef<SVGGElement>(null);
  const spunTitles = useRef<HTMLDivElement>(null);
  const [places, setPlaces] = useState<Record<string, Place>>({});
  const input = useRef<HTMLInputElement>(null);
  const [cellRef, size] = useSize();
  const dims = useDims();
  const era = useEra();
  const { hover, point: intent } = useIntent();
  const pointedFrom = useRef(0);
  const point = (key: string | null) => {
    if (key !== null) {
      pointedFrom.current = at;
      const i = Number(key);
      for (const j of [i, i - 1, i + 1, i - 2, i + 2]) fetchPicture(pages[j]?.image);
    }
    intent(key);
  };
  /** The run of pages whose name on the left rim is pointed at. */
  const [run, setRun] = useState<readonly [number, number] | null>(null);
  const inRun = (i: number) => run !== null && i >= run[0] && i <= run[1];

  // Each page's slot; the gaps between shelves and kinds are slots too. Angles from twelve, clockwise.
  const { slots, total } = useMemo(() => {
    const slots: number[] = [];
    let s = 0;
    pages.forEach((p, i) => {
      const prev = pages[i - 1];
      if (prev && prev.shelf !== p.shelf) s += SHELF_GAP;
      else if (prev && prev.kind !== p.kind) s += KIND_GAP;
      slots.push(s);
      s += 1;
    });
    return { slots, total: s + SHELF_GAP };
  }, [pages]);
  const base = useMemo(() => slots.map((s) => -Math.PI / 2 + (s / total) * TAU), [slots, total]);
  // The angle of a continuous index, between neighbouring pages; the dial turns so it stands at three o'clock.
  const angAt = useCallback(
    (kk: number) => {
      const i = clamp(Math.floor(kk), 0, n - 1);
      return base[i] + ((i + 1 < n ? base[i + 1] : base[i]) - base[i]) * (kk - i);
    },
    [base, n],
  );
  /** Turns the drawn dial, as one piece, from the page it was drawn at to where the scroll is. */
  const settle = useCallback(() => {
    residue.current = base[drawnAt.current] - angAt(turned.current);
    const t = Math.abs(residue.current) > 1e-4 ? `rotate(${residue.current.toFixed(5)}rad)` : "";
    if (spunMarks.current) spunMarks.current.style.transform = t;
    if (spunTitles.current) spunTitles.current.style.transform = t;
  }, [angAt, base]);
  // a new drawing stands at its own page: what was left over is taken off before it is seen
  useLayoutEffect(() => {
    drawnAt.current = at;
    settle();
  });
  const index = useMemo(() => new Map(pages.map((p, i) => [p.href ?? `#${i}`, i])), [pages]);
  const shelfRuns = useMemo(() => runs(pages, (p) => p.shelf, (p) => shelves.find((s) => s.id === p.shelf)?.title ?? p.shelf), [pages, shelves]);
  const kindRuns = useMemo(() => runs(pages, (p) => `${p.shelf}/${p.kind}`, (p) => p.kind), [pages]);

  const match = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return pages.map((p) => mentions(p, needle));
  }, [pages, query]);
  const found = useMemo(() => match.flatMap((m, i) => (m ? [i] : [])), [match]);
  const finding = query.trim().length > 0;

  const go = useCallback(
    (i: number) => {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: clamp(i, 0, n - 1) * STEP, behavior: calm ? "auto" : "smooth" });
    },
    [n],
  );

  // The scroll turns the dial.
  useEffect(() => {
    document.documentElement.classList.add("rd-snap");
    let raf = 0;
    const read = () => {
      raf = 0;
      turned.current = clamp(window.scrollY / STEP, 0, n - 1);
      settle();
      startTransition(() => setAt(Math.round(turned.current)));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", on, { passive: true });
    return () => {
      window.removeEventListener("scroll", on);
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove("rd-snap");
    };
  }, [n, settle]);

  // A link to a shelf (/notebook#work, as every rail has) turns the dial to its first page, a search (?q=) to
  // the first page that matches; with neither it opens at the page read last. The router puts the page back at the top a moment after load,
  // so the turn is put again in the first second.
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("q")?.trim() ?? "";
    if (asked) setQuery(asked);
    let moved = false;
    let timers: number[] = [];
    const mine = () => (moved = true);
    const toShelf = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const shelfAt = pages.findIndex((p) => p.shelf === id);
      const kept = getPlaces();
      const last = lastPlace(kept);
      // coming back with the browser's own Back leaves the dial where it was
      const first =
        shelfAt >= 0 ? shelfAt : id || window.scrollY > STEP / 2 ? -1 : asked ? pages.findIndex((p) => mentions(p, asked.toLowerCase())) : pages.findIndex((p) => p.href === last);
      setPlaces(kept);
      if (first < 0) return;
      const top = first * STEP;
      moved = false;
      timers.forEach((t) => window.clearTimeout(t));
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

  // A search brings the first page that matches to the reading line.
  useEffect(() => {
    if (finding && found.length && !match[at]) go(found[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  /** One page on, among the pages that match. */
  const stepBy = (by: number) => {
    if (!found.length) return;
    const here = found.findIndex((i) => i >= at);
    const from = here < 0 ? found.length - 1 : found[here] === at ? here : by > 0 ? here - 1 : here;
    go(found[clamp(from + by, 0, found.length - 1)]);
  };

  // Typing anywhere searches; up and down turn one page; Enter opens the page in focus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const typing = t.tagName === "INPUT";
      if (e.key === "Escape") return setQuery("");
      const by = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : e.key === "PageDown" ? 5 : e.key === "PageUp" ? -5 : 0;
      if (by && !(typing && (e.key === "ArrowLeft" || e.key === "ArrowRight"))) {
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
  // pointed at, and the dial has not been turned from under the pointer since
  const peek = hover !== null && Number(hover) !== at && pointedFrom.current === at ? Number(hover) : null;
  // the page being looked at: the pointer's, else the one on the reading line
  const viewAt = peek ?? at;
  const view = pages[viewAt];
  const shelf = shelves.find((s) => s.id === view.shelf);
  const linksOf = useCallback((p: WheelPage) => new Set(finding ? [] : (p.links ?? []).map((h) => index.get(h)).filter((i): i is number => i !== undefined)), [index, finding]);
  // which titles have room is settled by the page on the reading line alone: pointing must not move them about
  const linkedAt = useMemo(() => linksOf(page), [linksOf, page]);
  const linked = useMemo(() => linksOf(view), [linksOf, view]);

  const g = size ? geoFor(size.w, size.h) : null;

  // where every page stands with the page on the reading line at three o'clock
  const ths = base.map((t) => t - base[at]);
  const dist = (i: number) => Math.abs(wrap(ths[i]));

  const nearestAt = (x: number, y: number) => {
    if (!g) return 0;
    // the pointer is on the dial as it is turned now; the angles are of the dial as drawn
    const th = Math.atan2(y - g.C[1], x - g.C[0]) - residue.current;
    let bi = 0;
    let bd = Infinity;
    ths.forEach((t, i) => {
      const d = Math.abs(wrap(t - th));
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    return bi;
  };

  const pictured = view.image;
  const kicker = [shelf?.title, view.kind !== shelf?.kind ? view.kind : null].filter(Boolean).join(" · ");
  const place = view.href ? places[view.href] : undefined;
  const act = opening(view, place);
  const facts = [act?.fact, view.meta].filter(Boolean).join(" · ");

  /*
   * The globe, as on every page read inside the eye: one circle centred between the lids, its radius from
   * the width (the same rule as EyeRead), names set along its left and right rims. The dial sits inside it.
   * Narrower than 1200 px there is no room beside the right rim for the page's words: the index and the card
   * stand beside the dial, and from 1100 px above and below it.
   */
  const globe = dims && dims.w >= 1200 ? (() => {
    const H = dims.h - dims.nav - dims.lid;
    const cx = dims.w / 2;
    const cy = H / 2;
    const R = Math.max(360, Math.min(dims.w / 2 - 290, 620));
    const half = Math.max(150, Math.min(R - 28, H / 2 - 8));
    const reach = R * Math.asin(Math.min(0.98, (H / 2 - 12) / R));
    // from the rim to the window's edge along a name's own slant, which is longer the further round it stands
    const room = (s: number) => Math.max(150, Math.min(360, (cx - R * Math.cos(s / R) - 48) / Math.cos(s / R)));
    // the text on the right starts clear of the rim's fine ticks
    const clear = R + 26;
    return { H, cx, cy, R, half, reach, room, clear };
  })() : null;
  // the reading line runs from the dial's three o'clock to the right rim's mark
  const lineEnd = globe ? globe.half + globe.R - 16 : g ? g.W : 0;

  // The page's words fill what height there is: a summary too long gives its first sentence, and only the
  // sections that fit whole are listed. What the page is and how to open it come first, so they always fit.
  const side = useRef<HTMLElement>(null);
  const [faces, setFaces] = useState(0);
  useEffect(() => {
    void document.fonts?.ready.then(() => setFaces(1));
  }, []);
  const tall = globe ? `${globe.H}|${globe.R}|${globe.cx}` : "";
  useLayoutEffect(() => {
    const el = side.current;
    if (!el) return;
    el.removeAttribute("data-short");
    const floor = el.getBoundingClientRect().bottom;
    const over = (x: Element | null) => Boolean(x && x.getBoundingClientRect().bottom > floor);
    if (over(el.querySelector(".rd-side__sum"))) el.setAttribute("data-short", "");
    let out = false;
    el.querySelectorAll<HTMLElement>(".rd-side__in li").forEach((li) => {
      li.hidden = false;
      out = out || over(li);
      li.hidden = out;
    });
  }, [viewAt, tall, era, faces, places]);

  let dial: React.ReactNode = null;
  if (g) {
    // Titles: the focus and its links first, then by nearness to the reading line; none may crowd another.
    const minGap = 19 / g.RL;
    const kept: number[] = [];
    const shown = new Set<number>();
    pages
      .map((p, i) => ({ i, pr: i === at ? 0 : inRun(i) ? 0.5 : linkedAt.has(i) ? 1 : !match[i] ? 50 + dist(i) : 3 + dist(i) }))
      .sort((a, b) => a.pr - b.pr)
      .forEach(({ i }) => {
        if (kept.every((t) => Math.abs(wrap(t - ths[i])) >= minGap)) {
          kept.push(ths[i]);
          shown.add(i);
        }
      });
    const fadeOf = (i: number) => {
      if (run) return inRun(i) ? 1 : 0.12;
      if (i === at || i === peek || linked.has(i)) return 1;
      if (!match[i]) return 0.12;
      return 0.55 + 0.45 * Math.pow(1 - dist(i) / Math.PI, 1.6);
    };

    // The focus's links: radially in from each end to a lane, then round the short way.
    const rIn = g.rp + 24;
    const rOut = g.rf - 10;
    const L = [...linked];
    const gap = L.length > 1 ? Math.min(14, (rOut - rIn) / (L.length - 1)) : 0;
    const paths = L.map((j, lane) => {
      const ta = ths[viewAt];
      const tb = ta + wrap(ths[j] - ta);
      const r = rOut - lane * gap;
      const a0 = P(g, ta, g.rf - 6);
      const a1 = P(g, ta, r);
      const b1 = P(g, tb, r);
      const b0 = P(g, tb, g.rf - 6);
      return { j, a1, d: `M${f(a0[0])} ${f(a0[1])} L${f(a1[0])} ${f(a1[1])} A${f(r)} ${f(r)} 0 0 ${tb > ta ? 1 : 0} ${f(b1[0])} ${f(b1[1])} L${f(b0[0])} ${f(b0[1])}` };
    });

    // the pupil and its iris turn to the page pointed at, as far as an eye would
    const look = peek === null ? [0, 0] : [Math.cos(ths[peek]) * g.rp * 0.1, Math.sin(ths[peek]) * g.rp * 0.1];
    const gaze: CSSProperties = { transform: `translate(${f(look[0])}px, ${f(look[1])}px)` };

    const irisTicks: React.ReactNode[] = [];
    for (let d = 0; d < 360; d += g.phone ? 3 : 2) {
      const th = d * DEG;
      irisTicks.push(<path key={d} d={radial(g, th, g.rp + 6, g.rp + (d % 30 === 0 ? 18 : d % 10 === 0 ? 14 : 10))} className={d % 30 === 0 ? "rd-iris rd-iris--major" : "rd-iris"} />);
    }

    /**
     * A bracket with its name lettered along it, upright: clockwise above the middle, anticlockwise below. The
     * first of `names` that its own arc holds is lettered, up to where the next run starts; none, if none fits.
     */
    const bracket = (id: string, names: string[], first: number, last: number, r: number, rName: number, lit: boolean, em: number, cls: string) => {
      const a = ths[first] - 0.5 * DEG;
      const b = ths[last] + 0.5 * DEG;
      const end = (last + 1 < n ? ths[last + 1] : ths[0] + TAU) - 1.2 * DEG;
      const label = names.find((t) => t.length * em <= (end - a) * rName);
      const lower = Math.sin((a + b) / 2) > 0.15;
      return (
        <g key={id}>
          <path d={arcPath(g, r, a, b)} className={`rd-bracket ${cls}${lit ? " is-lit" : ""}`} />
          {label ? (
            <>
              <path id={id} d={lower ? arcPath(g, rName + 1, end, a) : arcPath(g, rName - 8, a, end)} fill="none" />
              <text className={`rd-group ${cls}${lit ? " is-lit" : ""}`}>
                <textPath href={`#${id}`} startOffset={lower ? "100%" : "0"} textAnchor={lower ? "end" : "start"}>
                  {label}
                </textPath>
              </text>
            </>
          ) : null}
        </g>
      );
    };

    const pipA = P(g, 0, g.r1 + 4);
    const pipB = P(g, 0, g.r1 + 16);

    dial = (
      <div
        className="rd-stage"
        style={{ width: g.W, height: g.H }}
        onPointerMove={(ev) => {
          if (ev.pointerType !== "mouse") return;
          const b = ev.currentTarget.getBoundingClientRect();
          const x = ev.clientX - b.left;
          const y = ev.clientY - b.top;
          const r = Math.hypot(x - g.C[0], y - g.C[1]);
          if (r < g.rf - 18 || r > g.r1 + 14) return;
          point(String(nearestAt(x, y)));
        }}
        onPointerLeave={(ev) => {
          if (ev.pointerType === "mouse") point(null);
        }}
        onClick={(ev) => {
          if ((ev.target as HTMLElement).closest("a")) return;
          const b = ev.currentTarget.getBoundingClientRect();
          const x = ev.clientX - b.left;
          const y = ev.clientY - b.top;
          const r = Math.hypot(x - g.C[0], y - g.C[1]);
          if (r < g.rp + 10 || r > g.r1 + 20) return;
          go(nearestAt(x, y));
        }}
      >
        <svg className="rd-svg" width={g.W} height={g.H} viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden>
          <defs>
            <marker id="rd-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
              <path d="M0 0 L8 4 L0 8 Z" className="rd-arrow" />
            </marker>
          </defs>
          <path d={ring(g, g.r1)} className="rd-track" />
          <path d={ring(g, g.r0)} className="rd-track" />
          <g className="rd-gaze" style={gaze}>
            <path d={ring(g, g.rp + 3)} className="rd-crystal" />
            {irisTicks}
          </g>
          {/* everything that turns: drawn at the page on the reading line, turned the rest of the way by `settle` */}
          <g ref={spunMarks} style={{ transformOrigin: `${f(g.C[0])}px ${f(g.C[1])}px` }}>
          {peek !== null ? <path d={radial(g, ths[peek], g.rp + 24, g.r1 + 4)} className="rd-sight" /> : null}
          {/* the main list on the outer bracket, its kinds on the inner one */}
          {!g.phone ? shelfRuns.map((r) => bracket(`rd-s-${r.key}`, [`${r.label} ${finding ? `${match.slice(r.first, r.last + 1).filter(Boolean).length}/${r.last - r.first + 1}` : r.last - r.first + 1}`, r.label], r.first, r.last, g.r0 - 3, g.rText, r.key === view.shelf, 9.2, "rd-shelf")) : null}
          {!g.phone
            ? kindRuns
                .filter((r) => shelfRuns.find((s) => s.key === r.key.split("/")[0] && (s.first !== r.first || s.last !== r.last)))
                .map((r) => bracket(`rd-k-${r.key.replace(/[^a-z0-9]/gi, "-")}`, [r.label], r.first, r.last, g.rKind + 7, g.rKind, viewAt >= r.first && viewAt <= r.last, 7.6, "rd-kind"))
            : null}
          {pages.map((p, i) => {
            const groupStart = i === 0 || pages[i - 1].shelf !== p.shelf;
            const cls = `rd-tick${linked.has(i) || inRun(i) ? " is-lit" : ""}${i === at || i === peek ? " is-focus" : ""}${!match[i] || (run && !inRun(i)) ? " is-off" : ""}`;
            return (
              <g key={p.href ?? i} className={cls}>
                <path d={radial(g, ths[i], groupStart ? g.r0 - 4 : g.r0, g.r1 + (groupStart ? 4 : 0))} className={groupStart ? "rd-tick__line rd-tick__line--major" : "rd-tick__line"} />
                <Mark shelf={p.shelf} p={P(g, ths[i], g.rf)} />
              </g>
            );
          })}
          <g className="rd-links">
            {paths.map((q) => (
              <g key={`${viewAt}-${q.j}`} className="rd-lit">
                <path d={q.d} className="rd-link" markerEnd="url(#rd-arrow)" />
                <path d={q.d} pathLength={1} className="rd-pulse" />
                <circle cx={q.a1[0]} cy={q.a1[1]} r={2.2} className="rd-jewel" />
              </g>
            ))}
          </g>
          </g>
          <path d={`M${f(pipA[0])} ${f(pipA[1])} L${f(pipB[0] + 6)} ${f(pipB[1])}`} className="rd-pip" />
          {/* the reading line, on to the card */}
          {!g.phone ? <path d={`M${f(g.C[0] + (globe ? g.RL + 16 : g.RL + g.LBL + 6))} ${f(g.C[1])} H${f(lineEnd)}`} className="rd-line" /> : null}
        </svg>

        <Link
          href={view.href ?? "#"}
          className="rd-pupil rd-gaze"
          style={{ left: g.C[0] - g.rp, top: g.C[1] - g.rp, width: g.rp * 2, height: g.rp * 2, ...gaze }}
          aria-label={`Open ${view.title}`}
          onPointerEnter={() => {
            if (peek !== null) point(String(peek));
          }}
          onPointerLeave={() => point(null)}
        >
          {/* a new picture is a new element: it comes in over the ground the last one leaves */}
          <span key={pictured ?? era} className="rd-pupil__img" style={{ backgroundImage: `url(${pictured ? small(pictured) : `/eye/posters/${era}-wide.avif`})` }} data-poster={pictured ? undefined : ""} aria-hidden />
        </Link>

        {!g.phone ? (
          <div ref={spunTitles} className="rd-titles" style={{ transformOrigin: `${f(g.C[0])}px ${f(g.C[1])}px` }}>
          {pages.map((p, i) => {
              const [x, y] = P(g, ths[i], g.RL + 2);
              const left = Math.cos(ths[i]) < -1e-6;
              const deg = (ths[i] * 180) / Math.PI;
              // the page on the line is named beside the globe, at the other end of the line
              const hidden = !shown.has(i) || (Boolean(globe) && i === at);
              const been = p.href ? places[p.href] : undefined;
              // a linked page is lit and has a line drawn to it, so only a screen reader is told in words
              const says = isRead(been) ? "read" : isBegun(been) ? `${Math.round((been?.at ?? 0) * 100)}% read` : null;
              const cls = `rd-label rd-label--${left ? "l" : "r"}${linked.has(i) ? " is-lit" : ""}${i === at || i === peek ? " is-focus" : ""}${hidden ? " is-hidden" : ""}`;
              return (
                <div key={p.href ?? i} className="rd-label-at" style={{ left: x, top: y, transform: `rotate(${left ? deg + 180 : deg}deg)`, opacity: hidden ? undefined : fadeOf(i) }}>
                  <Link
                    href={p.href ?? "#"}
                    className={cls}
                    style={{ maxWidth: g.LBL - 4 }}
                    tabIndex={match[i] ? undefined : -1}
                    aria-current={i === at ? "true" : undefined}
                    onPointerEnter={() => point(String(i))}
                    onPointerLeave={() => point(null)}
                    onFocus={(e) => {
                      // from the keyboard only: turning on a mouse's press would take the title from under it
                      if (e.currentTarget.matches(":focus-visible")) go(i);
                    }}
                    onClick={(e) => {
                      // a page away from the reading line turns to it first; the one on the line opens, and so does
                      // the one a mouse is pointing at, which is already being shown
                      const seen = i === at || (i === peek && (e.nativeEvent as PointerEvent).pointerType === "mouse");
                      if (!seen || !p.href) {
                        e.preventDefault();
                        go(i);
                      }
                    }}
                  >
                    <span className="rd-label__in">
                      <span className="rd-label__title">{p.title}</span>
                      {linked.has(i) ? <span className="sr-only">, linked</span> : null}
                      {says ? <span className="rd-label__meta">{says}</span> : null}
                    </span>
                  </Link>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  }

  /* ---------- the globe: rims left and right, the dial inside ---------- */
  let globeView: React.ReactNode = null;
  if (globe) {
    const { H, cx, cy, R, half, reach, room, clear } = globe;
    const fade = (d: number) => f(Math.max(0, 0.6 + 0.4 * (1 - Math.abs(d) / reach)));
    const hits = (a: number, b: number) => match.slice(a, b + 1).filter(Boolean).length;

    // Left rim: the main list and its sublist, shelves and the kinds inside them. The mark stands at the reader's.
    const rows: { key: string; label: string; n: string; first: number; last: number; shelf?: ShelfId; s: number }[] = [];
    let s = 0;
    shelfRuns.forEach((r, ri) => {
      if (ri) s += 58;
      rows.push({ key: r.key, label: r.label, n: finding ? `${hits(r.first, r.last)}/${r.last - r.first + 1}` : String(r.last - r.first + 1), first: r.first, last: r.last, shelf: r.key as ShelfId, s });
      const kinds = kindRuns.filter((kr) => kr.key.startsWith(`${r.key}/`));
      if (kinds.length > 1)
        kinds.forEach((kr, ki) => {
          s += ki ? 28 : 36;
          rows.push({ key: kr.key, label: kr.label, n: finding ? String(hits(kr.first, kr.last)) : String(kr.last - kr.first + 1), first: kr.first, last: kr.last, s });
        });
    });
    let cur = 0;
    rows.forEach((r, i) => {
      if (at >= r.first && at <= r.last) cur = i;
    });
    // The whole list stays in view, still, when the rim can hold it; a longer one slides only as far as it must.
    // On a low window it closes up a little first: past about 35 degrees a name lies too steep to read.
    const long = rows[rows.length - 1]?.s ?? 0;
    const hold = Math.min(reach - 34, R * 0.62);
    const close = clamp((2 * hold) / Math.max(1, long), 0.8, 1);
    rows.forEach((r) => (r.s *= close));
    const span = long * close;
    const markL = span <= 2 * hold ? span / 2 : clamp(rows[cur]?.s ?? 0, hold, span - hold);

    // Beside the right rim, the page being looked at. Its words are level, and each line starts where the globe
    // ends: the title's first line stands at the mark, what to do next under it, then what the page says.
    const line = room(0) < 250 ? 26 : 28;
    const [first, rest] = sentences(view.summary ?? "");

    globeView = (
      <div className="rd-screen rd-screen--globe" style={{ height: H }}>
        <div className="rd-top">
          <div className="rd-find" role="search">
            <label htmlFor="rd-q">Find</label>
            <input ref={input} id="rd-q" type="search" value={query} autoComplete="off" placeholder="type a word" onChange={(e) => setQuery(e.target.value)} />
          </div>
          <p className="rd-fact" aria-live="polite">
            {finding ? (found.length ? `${found.length} of ${n} pages` : `No page mentions “${query.trim()}”`) : null}
          </p>
        </div>

        <div className="rd-rims">
          <svg className="rd-globe" width={dims!.w} height={H} aria-hidden>
            <circle cx={f(cx)} cy={f(cy)} r={f(R)} className="rd-globe__rim" />
            <circle cx={f(cx)} cy={f(cy)} r={f(R + 9)} className="rd-globe__fine" />
          </svg>
          <span className="rd-globe__mark" style={{ left: f(cx + R - 14), top: f(cy) }} aria-hidden />

          <nav className="rd-rim rd-rim--l" aria-label="Shelves">
            <ol>
              {rows.map((r, i) => {
                const d = r.s - markL;
                if (Math.abs(d) > reach) return null;
                const on = i === cur || (r.shelf && r.key === page.shelf);
                return (
                  <li key={r.key} data-kind={r.shelf ? "shelf" : "kind"} data-on={on ? "" : undefined} data-off={finding && r.n.startsWith("0") ? "" : undefined} style={{ ...onRim("l", d, cx, cy, R), opacity: fade(d) }}>
                    <button type="button" onClick={() => go(r.first)} onPointerEnter={(e) => e.pointerType === "mouse" && setRun([r.first, r.last])} onPointerLeave={() => setRun(null)}>
                      <span className="rd-rim__tick" aria-hidden />
                      <span className="rd-rim__name" style={{ maxWidth: room(d) }}>
                        {r.shelf ? (
                          <svg className="rd-shelf-mark" width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                            <Mark shelf={r.shelf} p={[6, 6]} />
                          </svg>
                        ) : null}
                        <span className="rd-rim__label">{r.label}</span>
                        <span className="rd-rim__n">{r.n}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

        </div>

        <p className="rd-side__kick" style={{ left: f(cx + clear), bottom: f(H - cy + line / 2 + 8) }}>
          {two(viewAt + 1)} of {n} · {kicker}
        </p>
        <article ref={side} className="rd-side" aria-labelledby="rd-card-title" style={{ left: f(cx), top: f(cy - line / 2), height: f(H - cy + line / 2 - 28) }}>
          <i className="rd-side__globe" aria-hidden style={{ width: f(clear), shapeOutside: `circle(${f(clear)}px at 0 ${line / 2}px)` }} />
          <h2 id="rd-card-title" className="rd-side__title" style={{ fontSize: line - 5, lineHeight: `${line}px` }}>
            {view.title}
          </h2>
          <p className="rd-side__go">
            {act ? (
              <Link href={act.href}>
                {act.label} <span aria-hidden>→</span>
              </Link>
            ) : (
              "Not written yet"
            )}
          </p>
          {facts ? <p className="rd-side__fact">{facts}</p> : null}
          {view.summary ? (
            <p className="rd-side__sum">
              {first}
              <span className="rd-side__rest">{rest}</span>
            </p>
          ) : null}
          {view.sections?.length ? (
            <ol className="rd-side__in" aria-label="Inside">
              {view.sections.slice(0, 6).map((sec, i) => (
                <li key={i}>
                  <span>{two(i + 1)}</span> {sec}
                </li>
              ))}
            </ol>
          ) : null}
        </article>

        <div ref={cellRef} className="rd-cell rd-cell--globe" style={{ left: cx - half, top: cy - half, width: half * 2, height: half * 2 }}>
          {dial}
        </div>

        <p className="rd-hint rd-hint--globe">Scroll or ↑ ↓ to turn it. Type to find.</p>
      </div>
    );
  }

  return (
    <div className="read read-dial" data-globe={globe ? "" : undefined} style={{ "--rd-track": `${(n - 1) * STEP}px` } as CSSProperties}>
      <ReadCursor />
      <h1 className="rd-vh">Read</h1>
      <p className="rd-vh" aria-live="polite">
        {page.title}. {page.kind}. {page.summary ?? ""}
      </p>
      <div className="rd-stops" aria-hidden>
        {pages.map((p, i) => (
          <i key={p.href ?? i} style={{ top: i * STEP }} />
        ))}
      </div>

      {globeView ?? (
      <div className="rd-screen">
        {/* the index: Find, then the main list and its sublist */}
        <nav className="rd-index" aria-label="Shelves">
          <div className="rd-find" role="search">
            <label htmlFor="rd-q">Find</label>
            <input ref={input} id="rd-q" type="search" value={query} autoComplete="off" placeholder="type a word" onChange={(e) => setQuery(e.target.value)} />
          </div>
          <p className="rd-fact" aria-live="polite">
            {finding ? (found.length ? `${found.length} of ${n} pages` : `No page mentions “${query.trim()}”`) : `${n} pages on ${shelves.length} shelves`}
          </p>
          <ol className="rd-shelves">
            {shelfRuns.map((r) => {
              const kinds = kindRuns.filter((kr) => kr.key.startsWith(`${r.key}/`));
              const on = r.key === page.shelf;
              const hits = match.slice(r.first, r.last + 1).filter(Boolean).length;
              return (
                <li key={r.key} data-on={on ? "" : undefined} data-off={finding && !hits ? "" : undefined}>
                  <button type="button" className="rd-shelf-btn" onClick={() => go(r.first)}>
                    <svg className="rd-shelf-mark" width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                      <Mark shelf={r.key as ShelfId} p={[6, 6]} />
                    </svg>
                    <span className="rd-shelf-name">{r.label}</span>
                    <span className="rd-shelf-n">{finding ? `${hits}/${r.last - r.first + 1}` : r.last - r.first + 1}</span>
                  </button>
                  {kinds.length > 1 ? (
                    <ul className="rd-kinds">
                      {kinds.map((kr) => (
                        <li key={kr.key} data-on={at >= kr.first && at <= kr.last ? "" : undefined}>
                          <button type="button" onClick={() => go(kr.first)}>
                            {kr.label} <span>{kr.last - kr.first + 1}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ol>
          <p className="rd-hint">Scroll or ↑ ↓ to turn it. Type to find.</p>
        </nav>

        <div ref={cellRef} className="rd-cell">
          {dial}
        </div>

        {/* the page being looked at */}
        <article className="rd-card" aria-labelledby="rd-card-title">
          <p className="rd-card__kick">
            <span>{two(viewAt + 1)}</span> {kicker}
          </p>
          <h2 id="rd-card-title" className="rd-card__title">
            {view.title}
          </h2>
          {view.summary ? <p className="rd-card__sum">{view.summary}</p> : null}
          <p className="rd-card__meta">{facts}</p>
          {view.sections && view.sections.length ? (
            <ol className="rd-card__toc" aria-label="Inside">
              {view.sections.slice(0, 5).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          ) : null}
          {act ? (
            <Link href={act.href} className="rd-card__go">
              {act.label} <span aria-hidden>→</span>
            </Link>
          ) : (
            <span className="rd-fact">Not written yet</span>
          )}
        </article>
      </div>
      )}
    </div>
  );
}
