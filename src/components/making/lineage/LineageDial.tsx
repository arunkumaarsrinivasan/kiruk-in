"use client";

/**
 * The lineage dial: every making-of entry round one dial, at the end of each
 * making page, held at the centre of the page's eye (components/read/eye).
 *
 * The page's eye has a reading line, halfway between the lids, where both rims
 * carry their mark. The dial is read the same way. Scrolled to the end of the
 * page, the dial is held, and further scrolling turns it; the entry at three
 * o'clock is in focus. Its title lies level, its picture fills the pupil, its
 * links are drawn with arrowheads at the entry that was made from the other,
 * and the page's rims turn to it and light the pages it links to
 * (`eye:rim-focus`). Titles fade with distance from the line, which also keeps
 * a large map readable.
 *
 * Turning chooses the focus (scroll at the end, a click on the ring, or the
 * arrow keys). Pointing at a title only traces its one connection.
 * docs/MAKING_OF_PLAN.md ("The lineage dial (shipped 2026-12-03)") has the reasons and the rejects.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { lidBottom, navBottom } from "@/components/read/eye/util";
import type { MakingEdge, MakingNode } from "@/lib/content/making";
import { order, relSummary, relWord } from "./order";
import { Chrome, DEG, HiddenList, P, Pupil, RayLabel, TAU, clamp, f, geo, useIntent, wrap, type GroupArc, type Tick } from "./parts";
import "./lineage-dial.css";

interface View {
  vw: number;
  vh: number;
  nav: number;
  lid: number;
  w: number;
  left: number;
}

function useView() {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [v, setV] = useState<View | null>(null);
  useEffect(() => {
    if (!el) return;
    const read = () => {
      const r = el.getBoundingClientRect();
      setV({ vw: window.innerWidth, vh: window.innerHeight, nav: navBottom(), lid: lidBottom(), w: Math.round(r.width), left: r.left });
    };
    const ro = new ResizeObserver(read);
    ro.observe(el);
    window.addEventListener("resize", read);
    read();
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", read);
    };
  }, [el]);
  return [setEl, v, el] as const;
}

/** The era the dial is drawn in: its surface's, which can change while the page is open. */
function useEra(el: HTMLElement | null) {
  const [era, setEra] = useState("1970");
  useEffect(() => {
    if (!el) return;
    const read = () => setEra(el.closest("[data-era-surface]")?.getAttribute("data-era-surface") ?? document.body.dataset.era ?? "1970");
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["data-era-surface", "data-era"] });
    return () => mo.disconnect();
  }, [el]);
  return era;
}

export function LineageDial({ nodes, edges, here }: { nodes: MakingNode[]; edges: MakingEdge[]; here?: string }) {
  const [ref, view, figEl] = useView();
  const era = useEra(figEl);
  const stage = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const ord = useMemo(() => order(nodes), [nodes]);
  const N = ord.list.length;
  const { hover, point } = useIntent();
  const k0 = here ? (ord.index.get(here) ?? 0) : 0;
  const [k, setK] = useState(k0); // continuous index at the reading line
  const [rot, setRot] = useState(0);
  const [pinned, setPinned] = useState(false);
  /** The page is read inside the eye, with rims to answer the dial (the hub is not). Read when held: the eye mounts after the dial. */
  const [eye, setEye] = useState(false);
  const rotRef = useRef(0);

  // Base angles, from twelve, clockwise, a gap between kinds.
  const base = useMemo(() => {
    const pos: number[] = [];
    let p = 0;
    ord.groups.forEach((gr, i) => {
      if (i) p += 1.6;
      for (let j = gr.from; j <= gr.to; j++) {
        pos.push(p);
        p += 1;
      }
    });
    const total = p + 1.6;
    return pos.map((x) => -Math.PI / 2 + (x / total) * TAU);
  }, [ord]);
  /** The angle of a continuous index, between neighbouring entries. */
  const angAt = (kk: number) => {
    const n = ((kk % N) + N) % N;
    const i = Math.floor(n);
    const t = n - i;
    const a = base[i];
    const b = a + wrap(base[(i + 1) % N] - a);
    return a + (b - a) * t;
  };

  const band = view ? view.vh - view.nav - view.lid : 0;
  const g = useMemo(() => (view ? geo(view.w, band - 16) : null), [view, band]);
  const pinTop = view && g ? view.nav + (band - g.H) / 2 : 0;
  const [fit, setFit] = useState({ spacer: 0, extra: 0 });
  const fitRef = useRef(fit);
  fitRef.current = fit;
  const [turned, setTurned] = useState(false);
  const kRef = useRef(k0);
  kRef.current = k;
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endRef = useRef(false);

  // The dial is the last thing on the page: leave just enough room below it
  // that, scrolled to the end, it sits at the centre of the page's eye.
  useEffect(() => {
    if (!g || g.phone) return;
    const fit = () => {
      const fig = pinRef.current;
      if (!fig) return;
      const r = fig.getBoundingClientRect();
      const docH = document.documentElement.scrollHeight;
      const { spacer, extra } = fitRef.current;
      // where the dial's box would sit at the very end of the page, with no spacer and no shift
      const boxTop = r.top + window.scrollY - extra;
      const endTop = boxTop - (docH - spacer - window.innerHeight);
      const need = Math.round(pinTop - endTop);
      // a short page gets room below; a page with deep bottom padding lets the dial drop into it
      setFit({ spacer: Math.max(0, -need), extra: Math.max(0, need) });
    };
    const id = window.setTimeout(fit, 60);
    window.addEventListener("resize", fit);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("resize", fit);
    };
  }, [g, pinTop]);

  // At the end of the page the dial is held; there, scrolling turns it.
  useEffect(() => {
    if (!g || g.phone) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const sr = stage.current?.getBoundingClientRect();
      const end = Boolean(sr && Math.abs(sr.top - pinTop) < 3 && window.scrollY >= max - 3);
      endRef.current = end;
      setPinned(end);
      if (end) setEye(Boolean(document.querySelector(".gl-eye")));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    const wheel = (ev: WheelEvent) => {
      if (!endRef.current || ev.ctrlKey) return;
      const dy = ev.deltaMode === 1 ? ev.deltaY * 32 : ev.deltaY;
      // turning back past this page hands the scroll back to the page
      if (dy < 0 && kRef.current <= k0 + 0.01) return;
      ev.preventDefault();
      const next = clamp(kRef.current + dy / 70, k0, k0 + N - 1);
      setK(next);
      setTurned(true);
      if (settle.current) clearTimeout(settle.current);
      settle.current = setTimeout(() => setK((v) => Math.round(v)), 160);
    };
    read();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    window.addEventListener("wheel", wheel, { passive: false });
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      window.removeEventListener("wheel", wheel);
      if (raf) cancelAnimationFrame(raf);
      if (settle.current) clearTimeout(settle.current);
    };
  }, [g, pinTop, N, k0]);

  // The dial follows k with a short glide; reduced motion steps from entry to entry.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = -(reduce ? angAt(Math.round(k)) : angAt(k));
    let raf = 0;
    const tick = () => {
      const cur = rotRef.current;
      const d = wrap(target - cur);
      const next = Math.abs(d) < 0.0005 || reduce ? cur + d : cur + d * 0.22;
      rotRef.current = next;
      setRot(next);
      if (Math.abs(target - next) > 0.0005 && !reduce) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // angAt depends on base only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, base]);

  const lineIdx = ((Math.round(k) % N) + N) % N;
  // Turning chooses the focus; pointing only traces (peeks at) one connection.
  const focus = ord.list[lineIdx]?.slug ?? null;
  const peek = hover && hover !== focus ? hover : null;
  const near = useMemo(() => {
    const s = new Set<string>();
    if (focus) for (const e of edges) if (e.from === focus || e.to === focus) s.add(e.from === focus ? e.to : e.from);
    return s;
  }, [edges, focus]);

  // While the dial is held, the rims light the focus and the pages it links to.
  const rimCss = useMemo(() => {
    if (!pinned) return "";
    const hrefs = [...near, ...(focus ? [focus] : [])].map((s) => nodes.find((n) => n.slug === s)?.href).filter(Boolean) as string[];
    if (!hrefs.length) return "";
    const sel = (part: string) => hrefs.map((h) => `.gl-eye li:has(a[href="${h}"]) ${part}`).join(",");
    return `${sel(".gl-name")}{color:var(--accent-color)!important;opacity:1}${sel(".gl-tick")}{background:var(--accent-color);box-shadow:0 0 6px var(--accent-color)}`;
  }, [near, focus, nodes, pinned]);

  // ...and turn to the entry on the reading line.
  const heldFocus = pinned ? focus : null;
  useEffect(() => {
    const href = heldFocus ? nodes.find((n) => n.slug === heldFocus)?.href : null;
    window.dispatchEvent(new CustomEvent("eye:rim-focus", { detail: { href: href ?? null } }));
  }, [heldFocus, nodes]);
  useEffect(() => () => void window.dispatchEvent(new CustomEvent("eye:rim-focus", { detail: { href: null } })), []);

  if (!view || !g || !N) return <figure ref={ref} className="ld" style={{ minHeight: 560 }} />;

  const ths = base.map((t) => t + rot);
  const dist = (i: number) => Math.abs(wrap(ths[i]));

  // Only the focus's links are drawn: radially in from each end to a lane, then round the short way.
  const drawn = edges.filter((e) => e.from === focus || e.to === focus);
  const lanes = (() => {
    const items = drawn
      .map((e, i) => {
        const a = base[ord.index.get(e.to)!];
        const d = wrap(base[ord.index.get(e.from)!] - a);
        const lo = d >= 0 ? a : a + d;
        return { i, lo, hi: lo + Math.abs(d) };
      })
      .sort((x, y) => x.hi - x.lo - (y.hi - y.lo));
    const taken: [number, number][][] = [];
    const lane: number[] = [];
    const pad = 1.4 * DEG;
    const hit = (l: number, h: number, lo: number, hi: number) => [-TAU, 0, TAU].some((m) => lo < h + m + pad && l + m < hi + pad);
    for (const it of items) {
      let t = 0;
      for (; t < taken.length; t++) if (!taken[t].some(([l, h]) => hit(l, h, it.lo, it.hi))) break;
      if (t === taken.length) taken.push([]);
      taken[t].push([it.lo, it.hi]);
      lane[it.i] = t;
    }
    return { lane, T: taken.length };
  })();
  const rIn = g.rp + 26;
  const rOut = g.rf - 8;
  const gap = lanes.T > 1 ? Math.min(16, (rOut - rIn) / (lanes.T - 1)) : 0;
  const paths = drawn.map((e, j) => {
    const ta = ths[ord.index.get(e.to)!];
    const tb = ta + wrap(ths[ord.index.get(e.from)!] - ta);
    const r = rOut - lanes.lane[j] * gap;
    const a0 = P(g, ta, g.rf - 6);
    const a1 = P(g, ta, r);
    const b1 = P(g, tb, r);
    const b0 = P(g, tb, g.rf - 6);
    return {
      e,
      key: `${e.from}>${e.to}>${e.rel}`,
      peek: Boolean(peek && (e.from === peek || e.to === peek)),
      a1,
      d: `M${f(a0[0])} ${f(a0[1])} L${f(a1[0])} ${f(a1[1])} A${f(r)} ${f(r)} 0 0 ${tb > ta ? 1 : 0} ${f(b1[0])} ${f(b1[1])} L${f(b0[0])} ${f(b0[1])}`,
    };
  });

  const ticks: Tick[] = ord.list.map((n, i) => ({ slug: n.slug, th: ths[i], kind: n.kind, lit: near.has(n.slug), focus: n.slug === focus, groupStart: ord.groups.some((gr) => gr.from === i) }));
  const groupArcs: GroupArc[] = ord.groups.map((gr) => {
    const a = ths[gr.from];
    const b = a + wrap(ths[gr.to] - a);
    return { id: `ld-${gr.kind}`, label: `${gr.label} ${gr.to - gr.from + 1}`, a: Math.min(a, b), b: Math.max(a, b) };
  });

  // Titles: the focus, here and the lit ones first, then by nearness to the line; none may crowd another.
  const minGap = 21 / g.RL;
  const kept: number[] = [];
  const shown = new Set<number>();
  [...ord.list.keys()]
    .map((i) => ({ i, p: ord.list[i].slug === focus ? 0 : ord.list[i].slug === here ? 1 : near.has(ord.list[i].slug) ? 2 : 3 + dist(i) }))
    .sort((a, b) => a.p - b.p)
    .forEach(({ i }) => {
      if (kept.every((t) => Math.abs(wrap(t - ths[i])) >= minGap)) {
        kept.push(ths[i]);
        shown.add(i);
      }
    });
  const fadeOf = (i: number) => {
    const s = ord.list[i].slug;
    if (s === focus || near.has(s)) return 1;
    return 0.18 + 0.82 * Math.pow(1 - dist(i) / Math.PI, 1.7);
  };

  const fn = focus ? nodes.find((n) => n.slug === focus) : undefined;
  const focusGroup = fn ? `ld-${fn.kind}` : undefined;
  const hereIdx = here ? ord.index.get(here) : undefined;
  const hereTh = hereIdx !== undefined ? ths[hereIdx] : null;
  const rel = fn && here && fn.slug !== here ? relWord(edges, here, fn.slug) : undefined;

  /** Turn an entry to the reading line; from anywhere else on the page, go to the end first. */
  const turnTo = (i: number) => {
    let target = i;
    while (target < k0) target += N;
    while (target > k0 + N - 1) target -= N;
    setK(target);
    setTurned(true);
    if (!g.phone && !endRef.current) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: reduce ? "auto" : "smooth" });
    }
  };
  const nearestAt = (x: number, y: number) => {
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

  // The reading line: a pip at three o'clock, and a dashed line on to the right rim's mark.
  const Rg = Math.max(360, Math.min(view.vw / 2 - 290, 620));
  const rimX = view.vw / 2 + Rg - 30 - view.left;
  const pipA = P(g, 0, g.r1 + 4);
  const pipB = P(g, 0, g.r1 + 16);
  const hereTri = hereTh !== null ? [P(g, hereTh, g.r1 + 5), P(g, hereTh + 1.6 * DEG, g.r1 + 15), P(g, hereTh - 1.6 * DEG, g.r1 + 15)] : null;

  const dial = (
    <div
      ref={stage}
      className="ld-stage"
      style={{ height: g.H }}
      tabIndex={0}
      role="slider"
      aria-label="The lineage dial. Scroll at the end of the page, or use the arrow keys, to turn it"
      aria-valuemin={1}
      aria-valuemax={N}
      aria-valuenow={lineIdx + 1}
      aria-valuetext={ord.list[lineIdx]?.title}
      onKeyDown={(ev) => {
        if (ev.target !== ev.currentTarget) return;
        if (ev.key === "ArrowDown" || ev.key === "ArrowRight") turnTo(lineIdx + 1);
        else if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") turnTo(lineIdx - 1);
        else return;
        ev.preventDefault();
      }}
      onPointerMove={(ev) => {
        if (ev.pointerType !== "mouse") return;
        const b = ev.currentTarget.getBoundingClientRect();
        const x = ev.clientX - b.left;
        const y = ev.clientY - b.top;
        const r = Math.hypot(x - g.C[0], y - g.C[1]);
        if (r < g.rf - 18 || r > g.r1 + 14) return;
        point(ord.list[nearestAt(x, y)].slug);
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
        turnTo(nearestAt(x, y));
      }}
    >
      <svg className="ld-svg" width={g.W} height={g.H} viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden>
        <defs>
          {/* where a link leads: the arrow points at the entry that was made from the other */}
          <marker id="ld-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
            <path d="M0 0 L8 4 L0 8 Z" className="ld-arrow" />
          </marker>
        </defs>
        <Chrome g={g} ticks={ticks} groups={groupArcs} litGroup={focusGroup} />
        {hereTri ? <path d={`M${hereTri.map(([x, y]) => `${f(x)} ${f(y)}`).join(" L")} Z`} className="ld-here" /> : null}
        <g className={peek ? "ld-links is-peeking" : "ld-links"}>
          {paths.map((q) => (
            <g key={q.key} className={`ld-lit ld-rel--${q.e.rel}${q.peek ? " is-peek" : ""}`}>
              <path d={q.d} className="ld-link" markerEnd="url(#ld-arrow)" />
              <path d={q.d} pathLength={1} className="ld-pulse" />
              <circle cx={q.a1[0]} cy={q.a1[1]} r={2.2} className="ld-jewel" />
            </g>
          ))}
        </g>
        <path d={`M${f(pipA[0])} ${f(pipA[1])} L${f(pipB[0] + 6)} ${f(pipB[1])}`} className="ld-pip" />
        {pinned && eye ? <path d={`M${f(g.C[0] + g.RL + g.LBL + 8)} ${f(g.C[1])} H${f(rimX)}`} className="ld-line" /> : null}
        {pinned && !turned ? (
          <text x={f(g.C[0] + g.r1 + 22)} y={f(g.C[1] + 18)} className="ld-cue">
            scroll to turn
          </text>
        ) : null}
      </svg>
      <Pupil
        g={g}
        node={fn}
        here={here}
        era={era}
        kicker={fn ? [rel, fn.kindLabel, fn.made].filter(Boolean).join(" · ") : undefined}
        sub={fn ? relSummary(edges, fn.slug) || "No links yet" : undefined}
        idleTitle="How this was made"
        idleSub={`${N} entries · ${edges.length} links`}
      />
      {!g.phone
        ? ord.list.map((n, i) => (
            <RayLabel
              key={n.slug}
              g={g}
              th={ths[i]}
              node={n}
              here={n.slug === here}
              lit={near.has(n.slug)}
              focus={n.slug === focus || n.slug === peek}
              tag={focus && near.has(n.slug) ? relWord(edges, focus, n.slug) : undefined}
              hidden={!shown.has(i)}
              fade={shown.has(i) ? fadeOf(i) : undefined}
              onPoint={point}
            />
          ))
        : null}
    </div>
  );

  return (
    <figure ref={ref} className={`ld${focus ? " has-focus" : ""}${g.phone ? " ld--phone" : ""}`}>
      {rimCss ? <style>{rimCss}</style> : null}
      {g.phone ? (
        dial
      ) : (
        <div ref={pinRef} className="ld-pin" style={{ height: g.H, marginBottom: fit.spacer, transform: fit.extra ? `translateY(${fit.extra}px)` : undefined }}>
          {dial}
        </div>
      )}
      {g.phone ? <HiddenList nodes={ord.list} /> : null}
    </figure>
  );
}
