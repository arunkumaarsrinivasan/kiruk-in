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
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ReadCursor } from "@/components/read/ReadCursor";
import { DEG, P, TAU, clamp, f, useIntent, wrap, type Geo } from "@/components/making/lineage/parts";
import { lidBottom, navBottom } from "@/components/read/eye/util";
import type { WheelPage, WheelShelf } from "@/lib/content/read/wheel";
import "../read.css";
import "./read-dial.css";

type Props = { shelves: WheelShelf[]; pages: WheelPage[]; initialQuery?: string };
type ShelfId = WheelShelf["id"];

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
  const LBL = clamp(half * 0.36, 118, 190);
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

/** The era the page is drawn in, for the poster a page without a picture shows. */
function useEra() {
  const [era, setEra] = useState("1970");
  useEffect(() => {
    const read = () => setEra(document.querySelector("[data-era-surface]")?.getAttribute("data-era-surface") ?? document.body.dataset.era ?? "1970");
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["data-era-surface", "data-era"] });
    return () => mo.disconnect();
  }, []);
  return era;
}

export function ReadDial({ shelves, pages, initialQuery = "" }: Props) {
  const router = useRouter();
  const n = pages.length;
  const [query, setQuery] = useState(initialQuery);
  /** Where the dial is turned to, with the fraction between two pages. */
  const [k, setK] = useState(0);
  const at = clamp(Math.round(k), 0, n - 1);
  const input = useRef<HTMLInputElement>(null);
  const [cellRef, size] = useSize();
  const dims = useDims();
  const era = useEra();
  const { hover, point } = useIntent();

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
  const index = useMemo(() => new Map(pages.map((p, i) => [p.href ?? `#${i}`, i])), [pages]);
  const shelfRuns = useMemo(() => runs(pages, (p) => p.shelf, (p) => shelves.find((s) => s.id === p.shelf)?.title ?? p.shelf), [pages, shelves]);
  const kindRuns = useMemo(() => runs(pages, (p) => `${p.shelf}/${p.kind}`, (p) => p.kind), [pages]);

  const match = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return pages.map((p) => !needle || `${p.title} ${p.summary ?? ""} ${p.kind} ${p.meta ?? ""}`.toLowerCase().includes(needle));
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
      setK(clamp(window.scrollY / STEP, 0, n - 1));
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
  }, [n]);

  // A link to a shelf (/notebook#work, as every rail has) turns the dial to its first page. The router
  // puts the page back at the top a moment after load, so the turn is put again in the first second.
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
  const shelf = shelves.find((s) => s.id === page.shelf);
  const linked = useMemo(() => new Set(finding ? [] : (page.links ?? []).map((h) => index.get(h)).filter((i): i is number => i !== undefined)), [page, index, finding]);
  const peek = hover !== null && Number(hover) !== at ? Number(hover) : null;

  const g = size ? geoFor(size.w, size.h) : null;

  // The angle of a continuous index, between neighbouring pages; the dial turns so it stands at three o'clock.
  const angAt = (kk: number) => {
    const i = clamp(Math.floor(kk), 0, n - 1);
    const t = kk - i;
    const a = base[i];
    const b = i + 1 < n ? base[i + 1] : a;
    return a + (b - a) * t;
  };
  const rot = -angAt(k);
  const ths = base.map((t) => t + rot);
  const dist = (i: number) => Math.abs(wrap(ths[i]));

  const nearestAt = (x: number, y: number) => {
    if (!g) return 0;
    const th = Math.atan2(y - g.C[1], x - g.C[0]);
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

  const pictured = page.image;
  const kicker = [shelf?.title, page.kind !== shelf?.kind ? page.kind : null].filter(Boolean).join(" · ");

  /*
   * The globe, as on every page read inside the eye: one circle centred between the lids, its radius from
   * the width (the same rule as EyeRead), names set along its left and right rims. The dial sits inside it.
   * Narrower than 1120 px, as there, the rims give way: the index sits above and the card below.
   */
  const globe = dims && dims.w >= 1120 ? (() => {
    const H = dims.h - dims.nav - dims.lid;
    const cx = dims.w / 2;
    const cy = H / 2;
    const R = Math.max(360, Math.min(dims.w / 2 - 290, 620));
    const half = Math.max(150, Math.min(R - 28, H / 2 - 8));
    const reach = R * Math.asin(Math.min(0.98, (H / 2 - 12) / R));
    const room = Math.max(150, Math.min(360, cx - R - 48));
    return { H, cx, cy, R, half, reach, room };
  })() : null;
  // the reading line runs from the dial's three o'clock to the right rim's mark
  const lineEnd = globe ? globe.half + globe.R - 16 : g ? g.W : 0;

  let dial: React.ReactNode = null;
  if (g) {
    // Titles: the focus and its links first, then by nearness to the reading line; none may crowd another.
    const minGap = 19 / g.RL;
    const kept: number[] = [];
    const shown = new Set<number>();
    pages
      .map((p, i) => ({ i, pr: i === at ? 0 : linked.has(i) ? 1 : !match[i] ? 50 + dist(i) : 3 + dist(i) }))
      .sort((a, b) => a.pr - b.pr)
      .forEach(({ i }) => {
        if (kept.every((t) => Math.abs(wrap(t - ths[i])) >= minGap)) {
          kept.push(ths[i]);
          shown.add(i);
        }
      });
    const fadeOf = (i: number) => {
      if (i === at || linked.has(i)) return 1;
      if (!match[i]) return 0.12;
      return 0.2 + 0.8 * Math.pow(1 - dist(i) / Math.PI, 1.6);
    };

    // The focus's links: radially in from each end to a lane, then round the short way.
    const rIn = g.rp + 24;
    const rOut = g.rf - 10;
    const L = [...linked];
    const gap = L.length > 1 ? Math.min(14, (rOut - rIn) / (L.length - 1)) : 0;
    const paths = L.map((j, lane) => {
      const ta = ths[at];
      const tb = ta + wrap(ths[j] - ta);
      const r = rOut - lane * gap;
      const a0 = P(g, ta, g.rf - 6);
      const a1 = P(g, ta, r);
      const b1 = P(g, tb, r);
      const b0 = P(g, tb, g.rf - 6);
      return { j, peek: peek === j, a1, d: `M${f(a0[0])} ${f(a0[1])} L${f(a1[0])} ${f(a1[1])} A${f(r)} ${f(r)} 0 0 ${tb > ta ? 1 : 0} ${f(b1[0])} ${f(b1[1])} L${f(b0[0])} ${f(b0[1])}` };
    });

    const irisTicks: React.ReactNode[] = [];
    for (let d = 0; d < 360; d += g.phone ? 3 : 2) {
      const th = d * DEG;
      irisTicks.push(<path key={d} d={radial(g, th, g.rp + 6, g.rp + (d % 30 === 0 ? 18 : d % 10 === 0 ? 14 : 10))} className={d % 30 === 0 ? "rd-iris rd-iris--major" : "rd-iris"} />);
    }

    /** A bracket with its name lettered along it, upright: clockwise above the middle, anticlockwise below. */
    const bracket = (id: string, label: string, first: number, last: number, r: number, rName: number, lit: boolean, minDeg: number, cls: string) => {
      const a = ths[first] - 0.5 * DEG;
      const b = ths[first] + (ths[last] - ths[first]) + 0.5 * DEG;
      const mid = (a + b) / 2;
      const lower = Math.sin(mid) > 0.15;
      const bb = Math.max(b, a + minDeg * DEG);
      return (
        <g key={id}>
          <path d={arcPath(g, r, a, b)} className={`rd-bracket ${cls}${lit ? " is-lit" : ""}`} />
          <path id={id} d={lower ? arcPath(g, rName + 1, bb, a) : arcPath(g, rName - 8, a, bb)} fill="none" />
          <text className={`rd-group ${cls}${lit ? " is-lit" : ""}`}>
            <textPath href={`#${id}`} startOffset={lower ? "100%" : "0"} textAnchor={lower ? "end" : "start"}>
              {label}
            </textPath>
          </text>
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
          <path d={ring(g, g.rp + 3)} className="rd-crystal" />
          {irisTicks}
          {/* the main list on the outer bracket, its kinds on the inner one */}
          {!g.phone ? shelfRuns.map((r) => bracket(`rd-s-${r.key}`, `${r.label} ${finding ? `${match.slice(r.first, r.last + 1).filter(Boolean).length}/${r.last - r.first + 1}` : r.last - r.first + 1}`, r.first, r.last, g.r0 - 3, g.rText, r.key === page.shelf, 22, "rd-shelf")) : null}
          {!g.phone
            ? kindRuns
                .filter((r) => shelfRuns.find((s) => s.key === r.key.split("/")[0] && (s.first !== r.first || s.last !== r.last)))
                .map((r) => bracket(`rd-k-${r.key.replace(/[^a-z0-9]/gi, "-")}`, r.label, r.first, r.last, g.rKind + 7, g.rKind, at >= r.first && at <= r.last, 14, "rd-kind"))
            : null}
          {pages.map((p, i) => {
            const groupStart = i === 0 || pages[i - 1].shelf !== p.shelf;
            const cls = `rd-tick${linked.has(i) ? " is-lit" : ""}${i === at ? " is-focus" : ""}${!match[i] ? " is-off" : ""}`;
            return (
              <g key={p.href ?? i} className={cls}>
                <path d={radial(g, ths[i], groupStart ? g.r0 - 4 : g.r0, g.r1 + (groupStart ? 4 : 0))} className={groupStart ? "rd-tick__line rd-tick__line--major" : "rd-tick__line"} />
                <Mark shelf={p.shelf} p={P(g, ths[i], g.rf)} />
              </g>
            );
          })}
          <g className={peek !== null ? "rd-links is-peeking" : "rd-links"}>
            {paths.map((q) => (
              <g key={q.j} className={`rd-lit${q.peek ? " is-peek" : ""}`}>
                <path d={q.d} className="rd-link" markerEnd="url(#rd-arrow)" />
                <path d={q.d} pathLength={1} className="rd-pulse" />
                <circle cx={q.a1[0]} cy={q.a1[1]} r={2.2} className="rd-jewel" />
              </g>
            ))}
          </g>
          <path d={`M${f(pipA[0])} ${f(pipA[1])} L${f(pipB[0] + 6)} ${f(pipB[1])}`} className="rd-pip" />
          {/* the reading line, on to the card */}
          {!g.phone ? <path d={`M${f(g.C[0] + g.RL + g.LBL + 6)} ${f(g.C[1])} H${f(lineEnd)}`} className="rd-line" /> : null}
        </svg>

        <Link href={page.href ?? "#"} className="rd-pupil" style={{ left: g.C[0] - g.rp, top: g.C[1] - g.rp, width: g.rp * 2, height: g.rp * 2 }} aria-label={`Open ${page.title}`}>
          <span className="rd-pupil__img" style={{ backgroundImage: `url(${pictured ?? `/eye/posters/${era}-wide.avif`})` }} data-poster={pictured ? undefined : ""} aria-hidden />
          <span className="rd-pupil__text">
            <span className="rd-pupil__kick">{kicker}</span>
            <span className="rd-pupil__title">{page.title}</span>
            <span className="rd-pupil__sub">
              {two(at + 1)} / {n}
              {page.minutes ? ` · ${page.minutes} min` : ""}
            </span>
          </span>
        </Link>

        {!g.phone
          ? pages.map((p, i) => {
              const [x, y] = P(g, ths[i], g.RL + 2);
              const left = Math.cos(ths[i]) < -1e-6;
              const deg = (ths[i] * 180) / Math.PI;
              const hidden = !shown.has(i);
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
                    onFocus={() => go(i)}
                    onClick={(e) => {
                      // a page away from the reading line turns to it first; the one on the line opens
                      if (i !== at || !p.href) {
                        e.preventDefault();
                        go(i);
                      }
                    }}
                  >
                    <span className="rd-label__in">
                      <span className="rd-label__title">{p.title}</span>
                      <span className="rd-label__meta">{linked.has(i) ? "linked" : two(i + 1)}</span>
                    </span>
                  </Link>
                </div>
              );
            })
          : null}
      </div>
    );
  }

  /* ---------- the globe: rims left and right, the dial inside ---------- */
  let globeView: React.ReactNode = null;
  if (globe) {
    const { H, cx, cy, R, half, reach, room } = globe;
    const fade = (d: number) => f(Math.max(0, 0.22 + 0.78 * (1 - Math.abs(d) / reach)));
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
    const span = rows[rows.length - 1]?.s ?? 0;
    const hold = reach - 34;
    const markL = span <= 2 * hold ? span / 2 : clamp(rows[cur]?.s ?? 0, hold, span - hold);

    // Right rim: the page on the reading line, its title at the mark and the rest set on down the rim.
    const lines = (text: string, px: number, max: number) => Math.min(max, Math.max(1, Math.ceil((text.length * px * 0.6) / room)));
    const tH = lines(page.title, 24, 3) * 24 * 1.15;
    const right: { key: string; kind: string; s: number; node: React.ReactNode }[] = [];
    right.push({ key: "kick", kind: "kick", s: -tH / 2 - 16, node: <span className="rd-rim__kick">{two(at + 1)} / {n} · {kicker}</span> });
    right.push({ key: "title", kind: "title", s: 0, node: <h2 id="rd-card-title" className="rd-rim__title">{page.title}</h2> });
    let y = tH / 2 + 16;
    if (page.summary) {
      const h = lines(page.summary, 15, 5) * 15 * 1.5;
      right.push({ key: "sum", kind: "sum", s: y + h / 2, node: <p className="rd-rim__sum">{page.summary}</p> });
      y += h + 14;
    }
    const meta = [page.meta, page.minutes ? `${page.minutes} min read` : null].filter(Boolean).join(" · ");
    if (meta) {
      right.push({ key: "meta", kind: "meta", s: y + 9, node: <span className="rd-rim__meta">{meta}</span> });
      y += 18 + 14;
    }
    (page.sections ?? []).slice(0, 5).forEach((sec, i) => {
      right.push({ key: `sec-${i}`, kind: "sec", s: y + 12, node: <span className="rd-rim__sec"><span>{two(i + 1)}</span>{sec}</span> });
      y += 26;
    });
    right.push({
      key: "go",
      kind: "go",
      s: y + 22,
      node: page.href ? <Link href={page.href} className="rd-rim__go">Open it →</Link> : <span className="rd-fact">Not written yet</span>,
    });

    globeView = (
      <div className="rd-screen rd-screen--globe" style={{ height: H }}>
        <div className="rd-top">
          <div className="rd-find" role="search">
            <label htmlFor="rd-q">Find</label>
            <input ref={input} id="rd-q" type="search" value={query} autoComplete="off" placeholder="type a word" onChange={(e) => setQuery(e.target.value)} />
          </div>
          <p className="rd-fact" aria-live="polite">
            {finding ? (found.length ? `${found.length} of ${n} pages` : `No page mentions “${query.trim()}”`) : `${n} pages on ${shelves.length} shelves`}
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
                    <button type="button" onClick={() => go(r.first)}>
                      <span className="rd-rim__tick" aria-hidden />
                      <span className="rd-rim__name" style={{ maxWidth: room }}>
                        {r.shelf ? (
                          <svg className="rd-shelf-mark" width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                            <Mark shelf={r.shelf} p={[6, 6]} />
                          </svg>
                        ) : null}
                        {r.label}
                        <span className="rd-rim__n">{r.n}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <article className="rd-rim rd-rim--r" aria-labelledby="rd-card-title">
            <ol>
              {right.map((it) => (Math.abs(it.s) > reach ? null : (
                <li key={it.key} data-kind={it.kind} style={{ ...onRim("r", it.s, cx, cy, R), opacity: it.kind === "title" || it.kind === "kick" ? 1 : fade(it.s) }}>
                  <span className="rd-rim__tick" aria-hidden />
                  <div className="rd-rim__body" style={{ width: room }}>
                    {it.node}
                  </div>
                </li>
              )))}
            </ol>
          </article>
        </div>

        <div ref={cellRef} className="rd-cell rd-cell--globe" style={{ left: cx - half, top: cy - half, width: half * 2, height: half * 2 }}>
          {dial}
        </div>

        <p className="rd-hint rd-hint--globe">Scroll to turn · ↑ ↓ · type to find · Enter opens</p>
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
          <p className="rd-hint">Scroll to turn · ↑ ↓ · type to find · Enter opens</p>
        </nav>

        <div ref={cellRef} className="rd-cell">
          {dial}
        </div>

        {/* the page on the reading line */}
        <article className="rd-card" aria-labelledby="rd-card-title">
          <p className="rd-card__kick">
            <span>{two(at + 1)}</span> {kicker}
          </p>
          <h2 id="rd-card-title" className="rd-card__title">
            {page.title}
          </h2>
          {page.summary ? <p className="rd-card__sum">{page.summary}</p> : null}
          <p className="rd-card__meta">{[page.meta, page.minutes ? `${page.minutes} min read` : null].filter(Boolean).join(" · ")}</p>
          {page.sections && page.sections.length ? (
            <ol className="rd-card__toc" aria-label="Inside">
              {page.sections.slice(0, 5).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          ) : null}
          {page.href ? (
            <Link href={page.href} className="rd-card__go">
              Open it →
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
