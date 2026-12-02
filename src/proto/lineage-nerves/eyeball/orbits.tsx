"use client";

/**
 * Throwaway (in-place prototype on /making): Orbits, joined to the page's eye.
 *
 * A Read page is read inside one eyeball: two rims at its edge, Read's pages
 * on the left, this page's sections and the pages it links to on the right.
 * The lineage dial is the iris of that same eye. Every link runs from its two
 * entries down to its own orbit and along it, the short way round, on a lane
 * no other link shares. The entry in focus (this page, or what you point at)
 * lights its orbits, fills the pupil, and sends a thread out to its name on
 * the rims, which light too; pointing at a name on the rims focuses the dial.
 *
 * Three ways to sit in the eye:
 * - contained: the dial in the column, scrolling with the page;
 * - concentric: the dial holds at the centre of the page's eye while you read
 *   through it, one eyeball inside the other;
 * - globe: the lineage takes the eye's own geometry, two arcs just inside the
 *   rims, titles facing in, orbits round the top and bottom, the pupil at the
 *   eye's centre.
 */

import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { createPortal } from "react-dom";
import { lidBottom, navBottom } from "@/components/read/eye/util";
import type { PEdge, PNode } from "../model";
import { order, relSummary, relWord } from "../dial/data";
import { Chrome, DEG, HiddenList, P, Pupil, RayLabel, clamp, f, geo, polarOf, roomy, type Geo, type GroupArc, type Tick } from "./kit";

export type Mode = "contained" | "concentric" | "globe";

const TAU = Math.PI * 2;
const wrap = (d: number) => ((((d + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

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
      setV({ vw: document.documentElement.clientWidth, vh: window.innerHeight, nav: navBottom(), lid: lidBottom(), w: Math.round(r.width), left: r.left });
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
  return [setEl, v] as const;
}

/** The page eye's own circle, as EyeRead draws it. */
function globeR(vw: number) {
  return Math.max(360, Math.min(vw / 2 - 290, 620));
}

interface Layout {
  g: Geo;
  /** Base angle of every entry (no fisheye), in list order. */
  base: number[];
  /** Angle for a position 0..1 along the list, after any fisheye. */
  at: (u: number) => number;
  inward: boolean;
  lane: { rIn: number; rOut: number };
  width: number;
  left: number;
}

function layoutFor(mode: Mode, v: View, n: number, groups: { from: number; to: number }[]): Layout {
  const band = v.vh - v.nav - v.lid;
  // positions along the list, with a gap between kinds
  const pos: number[] = [];
  let p = 0;
  groups.forEach((gr, k) => {
    if (k) p += 1.6;
    for (let i = gr.from; i <= gr.to; i++) {
      pos.push(p);
      p += 1;
    }
  });
  const phone = v.w < 640;
  if (mode !== "globe" || phone || v.vw < 1100) {
    const g = geo(v.w, band - 16);
    const total = p + 1.6;
    const at = (u: number) => -Math.PI / 2 + u * TAU;
    return { g, base: pos.map((x) => at(x / total)), at, inward: false, lane: { rIn: g.rp + 26, rOut: g.rf - 8 }, width: v.w, left: 0 };
  }
  // globe: the whole window, centred where the page's eye is
  const Rg = globeR(v.vw);
  const W = v.vw;
  const H = band;
  const C: [number, number] = [W / 2, H / 2];
  const span = Math.min(42, (Math.asin(Math.min(0.96, (H / 2 - 30) / (Rg - 40))) * 180) / Math.PI) * DEG;
  // split the kinds between the two arcs, as evenly as the kinds allow
  let split = groups.length;
  let best = Infinity;
  for (let k = 1; k < groups.length; k++) {
    const d = Math.abs(groups[k].from - n / 2);
    if (d < best) {
      best = d;
      split = k;
    }
  }
  const cut = groups[split]?.from ?? n;
  const leftCount = cut;
  const rightCount = n - cut;
  const g: Geo = {
    W,
    H,
    phone: false,
    C,
    RL: Rg - 56,
    LBL: 190,
    r1: Rg - 14,
    r0: Rg - 24,
    rText: Rg - 14,
    rf: Rg - 44,
    rp: clamp(Rg * 0.22, 96, 150),
  };
  const at = (u: number) => {
    // u along the list: left arc top to bottom, then right arc top to bottom
    const k = u * n;
    if (k < leftCount) {
      const t = leftCount <= 1 ? 0.5 : k / (leftCount - 1);
      return Math.PI + span - t * 2 * span;
    }
    const t = rightCount <= 1 ? 0.5 : (k - leftCount) / (rightCount - 1);
    return -span + t * 2 * span;
  };
  const base = Array.from({ length: n }, (_, i) => at(i / n));
  return { g, base, at, inward: true, lane: { rIn: g.rp + 26, rOut: g.RL - g.LBL - 14 }, width: W, left: -v.left };
}

function fishLin(u: number, c: number, d: number) {
  const x = u - c;
  const D = x < 0 ? c : 1 - c;
  if (D <= 0) return u;
  const t = Math.abs(x) / D;
  return c + Math.sign(x) * (((d + 1) * t) / (d * t + 1)) * D;
}
function fishWrap(u: number, c: number, d: number) {
  let x = u - c;
  x -= Math.round(x);
  const t = Math.abs(x) / 0.5;
  return c + Math.sign(x) * (((d + 1) * t) / (d * t + 1)) * 0.5;
}

export function OrbitsDial({ nodes, edges, here, era, mode }: { nodes: PNode[]; edges: PEdge[]; here?: string; era: string; mode: Mode }) {
  const [ref, view] = useView();
  const stage = useRef<HTMLDivElement>(null);
  const ord = useMemo(() => order(nodes), [nodes]);
  const N = ord.list.length;
  const [hover, setHover] = useState<string | null>(null);
  const [lens, setLens] = useState<number | null>(null);
  const degree = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of edges) {
      m.set(e.from, (m.get(e.from) ?? 0) + 1);
      m.set(e.to, (m.get(e.to) ?? 0) + 1);
    }
    return m;
  }, [edges]);
  const L = useMemo(() => (view ? layoutFor(mode, view, N, ord.groups) : null), [view, mode, N, ord.groups]);

  // Lanes: by base angle, each link the short way round, shortest first, outside in.
  const lanes = useMemo(() => {
    if (!L) return { lane: [] as number[], T: 0 };
    const items = edges
      .map((e, i) => {
        const a = L.base[ord.index.get(e.to)!];
        const d = wrap(L.base[ord.index.get(e.from)!] - a);
        const lo = d >= 0 ? a : a + d;
        return { i, lo, hi: lo + Math.abs(d) };
      })
      .sort((x, y) => x.hi - x.lo - (y.hi - y.lo));
    const taken: [number, number][][] = [];
    const lane: number[] = [];
    const pad = 1.2 * DEG;
    const hit = (l: number, h: number, lo: number, hi: number) => [-TAU, 0, TAU].some((k) => lo < h + k + pad && l + k < hi + pad);
    for (const it of items) {
      let t = 0;
      for (; t < taken.length; t++) if (!taken[t].some(([l, h]) => hit(l, h, it.lo, it.hi))) break;
      if (t === taken.length) taken.push([]);
      taken[t].push([it.lo, it.hi]);
      lane[it.i] = t;
    }
    return { lane, T: taken.length };
  }, [edges, L, ord]);

  const focus = hover ?? here ?? null;
  const near = useMemo(() => {
    const s = new Set<string>();
    if (focus) for (const e of edges) if (e.from === focus || e.to === focus) s.add(e.from === focus ? e.to : e.from);
    return s;
  }, [edges, focus]);

  // The rims: light the names of what is lit here (a style rule, since the rims redraw all the time),
  // and let a name on the rims focus the dial.
  const hrefOf = useMemo(() => new Map(nodes.map((n) => [n.href, n.slug])), [nodes]);
  const rimCss = useMemo(() => {
    const hrefs = [...near, ...(focus ? [focus] : [])].map((s) => nodes.find((n) => n.slug === s)?.href).filter(Boolean) as string[];
    if (!hrefs.length) return "";
    const sel = (part: string) => hrefs.map((h) => `.gl-eye li:has(a[href="${h}"]) ${part}`).join(",");
    return `${sel(".gl-name")}{color:var(--accent-color)!important;opacity:1}${sel(".gl-tick")}{background:var(--accent-color);box-shadow:0 0 6px var(--accent-color)}`;
  }, [near, focus, nodes]);
  useEffect(() => {
    const over = (ev: PointerEvent) => {
      const a = (ev.target as HTMLElement).closest?.(".gl-eye a");
      const s = a ? hrefOf.get(a.getAttribute("href") ?? "") : undefined;
      if (!s) return;
      const r = stage.current?.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > window.innerHeight) return;
      setHover(s);
    };
    const out = (ev: PointerEvent) => {
      if ((ev.target as HTMLElement).closest?.(".gl-eye a")) setHover(null);
    };
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerout", out);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", out);
    };
  }, [hrefOf]);

  if (!view || !L) return <figure ref={ref} className="eb" style={{ minHeight: 560 }} />;
  const { g } = L;
  const dense = (2 * Math.PI * g.RL) / Math.max(N, 1) < 26 || (L.inward && N > 26);
  const uOfI = (i: number) => i / N;
  const angle = (i: number) => {
    if (!(dense && lens !== null && !g.phone)) return L.base[i];
    return L.inward ? L.at(fishLin(uOfI(i), lens, 3)) : L.at(fishWrap(uOfI(i) + 0.5 / N, lens, 3) - 0.5 / N);
  };
  const ths = ord.list.map((_, i) => angle(i));

  const gap = Math.min(7, (L.lane.rOut - L.lane.rIn) / Math.max(lanes.T - 1, 1));
  const paths = edges.map((e, k) => {
    const ia = ord.index.get(e.to)!;
    const ib = ord.index.get(e.from)!;
    const ta = ths[ia];
    const tb = ta + wrap(ths[ib] - ta);
    const r = L.lane.rOut - lanes.lane[k] * gap;
    const a0 = P(g, ta, g.rf - 6);
    const a1 = P(g, ta, r);
    const b1 = P(g, tb, r);
    const b0 = P(g, tb, g.rf - 6);
    return {
      e,
      key: `${e.from}>${e.to}>${e.rel}`,
      lit: Boolean(focus && (e.from === focus || e.to === focus)),
      a1,
      b1,
      d: `M${f(a0[0])} ${f(a0[1])} L${f(a1[0])} ${f(a1[1])} A${f(r)} ${f(r)} 0 ${Math.abs(tb - ta) > Math.PI ? 1 : 0} ${tb > ta ? 1 : 0} ${f(b1[0])} ${f(b1[1])} L${f(b0[0])} ${f(b0[1])}`,
    };
  });
  const ticks: Tick[] = ord.list.map((n, i) => ({ slug: n.slug, th: ths[i], kind: n.kind, degree: degree.get(n.slug) ?? 0, lit: near.has(n.slug), focus: n.slug === focus, groupStart: ord.groups.some((gr) => gr.from === i) }));
  const groupArcs: GroupArc[] = ord.groups.map((gr) => {
    const a = ths[gr.from];
    const b = a + wrap(ths[gr.to] - a);
    return { id: `ebr-${mode}-${gr.kind}`, label: `${gr.label} ${gr.to - gr.from + 1}`, a: Math.min(a, b), b: Math.max(a, b) };
  });
  const visible = roomy(
    g,
    ord.list.map((n, i) => ({ i, th: ths[i], p: n.slug === focus ? 0 : n.slug === here ? 1 : near.has(n.slug) ? 2 : 3 + (lens !== null ? Math.abs(uOfI(i) - lens) : i / N) })),
    L.inward ? 20 : 22,
  );
  const fn = focus ? nodes.find((n) => n.slug === focus) : undefined;
  const rel = fn && here && fn.slug !== here ? relWord(edges, here, fn.slug) : undefined;

  const pin = mode !== "contained" && !g.phone;
  const band = view.vh - view.nav - view.lid;
  const stageStyle: CSSProperties = { height: g.H, width: L.width, marginLeft: L.left };
  const inner = (
    <div
      ref={stage}
      className={`eb-stage${L.inward ? " eb-stage--globe" : ""}`}
      style={stageStyle}
      onPointerMove={(ev) => {
        const b = ev.currentTarget.getBoundingClientRect();
        const { th, r } = polarOf(g, ev.clientX - b.left, ev.clientY - b.top);
        if (r < g.rp) return;
        if (L.inward ? r < L.lane.rIn || r > g.r1 + 6 : r > g.RL + g.LBL + 8) return;
        let bi = 0;
        let bd = Infinity;
        for (let i = 0; i < N; i++) {
          const d = Math.abs(wrap(ths[i] - th));
          if (d < bd) {
            bd = d;
            bi = i;
          }
        }
        if (L.inward && bd > 14 * DEG) return;
        setHover(ord.list[bi].slug);
        setLens(uOfI(bi));
      }}
      onPointerLeave={(ev) => {
        if (ev.pointerType === "mouse") {
          setHover(null);
          setLens(null);
        }
      }}
    >
      <svg className="eb-svg" width={g.W} height={g.H} viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden>
        <Chrome g={g} ticks={ticks} groups={L.inward ? [] : groupArcs} />
        <g>
          {paths.filter((q) => !q.lit).map((q) => (
            <path key={q.key} d={q.d} className="eb-link" />
          ))}
          {paths.filter((q) => q.lit).map((q) => (
            <g key={q.key} className={`eb-lit eb-rel--${q.e.rel}`}>
              <path d={q.d} className="eb-link eb-link--lit" />
              <path d={q.d} pathLength={1} className="eb-pulse" />
              <circle cx={q.a1[0]} cy={q.a1[1]} r={2.2} className="eb-jewel" />
              <circle cx={q.b1[0]} cy={q.b1[1]} r={2.2} className="eb-jewel" />
            </g>
          ))}
        </g>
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
              inward={L.inward}
              here={n.slug === here}
              lit={near.has(n.slug)}
              focus={n.slug === focus}
              tag={focus && near.has(n.slug) ? relWord(edges, focus, n.slug) : undefined}
              hidden={!visible.has(i)}
              onPoint={(s) => {
                setHover(s);
                if (s) setLens(uOfI(i));
              }}
            />
          ))
        : null}
    </div>
  );

  return (
    <figure ref={ref} className={`eb eb--orbits eb--${mode}${focus ? " has-focus" : ""}${g.phone ? " eb--phone" : ""}`}>
      {pin ? (
        <div className="eb-pin" style={{ height: g.H + band * 0.9 }}>
          <div className="eb-pin__in" style={{ top: view.nav + (band - g.H) / 2 }}>
            {inner}
          </div>
        </div>
      ) : (
        inner
      )}
      {rimCss ? <style>{rimCss}</style> : null}
      {!g.phone ? <Threads stage={stage} g={g} ths={ths} ord={ord.list} lit={focus ? [focus, ...near] : []} /> : <HiddenList nodes={ord.list} />}
    </figure>
  );
}

/**
 * Threads from the dial to the rims: for every lit entry whose name is on a
 * rim right now, a thin curve from its tick on the dial out to its tick on the
 * rim. Drawn in a fixed layer and redrawn while the page moves.
 */
export function Threads({ stage, g, ths, ord, lit }: { stage: RefObject<HTMLDivElement | null>; g: Geo; ths: number[]; ord: PNode[]; lit: string[] }) {
  const [paths, setPaths] = useState<{ key: string; d: string; here: boolean }[]>([]);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const key = lit.join("|");
  useEffect(() => {
    if (!lit.length) {
      setPaths([]);
      return;
    }
    let raf = 0;
    const draw = () => {
      raf = 0;
      const box = stage.current?.getBoundingClientRect();
      const eye = document.querySelector(".gl-eye");
      if (!box || !eye) return setPaths([]);
      const out: { key: string; d: string; here: boolean }[] = [];
      lit.forEach((slug, k) => {
        const i = ord.findIndex((n) => n.slug === slug);
        if (i < 0) return;
        const href = ord[i].href;
        const tick = [...document.querySelectorAll(".gl-eye li")].find((li) => li.querySelector("a")?.getAttribute("href") === href)?.querySelector(".gl-tick");
        if (!tick) return;
        const tr = tick.getBoundingClientRect();
        const end: [number, number] = [tr.left + tr.width / 2, tr.top + tr.height / 2];
        // round a channel just outside the track to the side that faces the name, then out to it
        const ox = box.left + g.C[0];
        const oy = box.top + g.C[1];
        const rc = g.r1 + 5;
        const ta = ths[i];
        const te = ta + wrap(Math.atan2(end[1] - oy, end[0] - ox) - ta);
        const a = [ox + rc * Math.cos(ta), oy + rc * Math.sin(ta)];
        const b = [ox + rc * Math.cos(te), oy + rc * Math.sin(te)];
        const c = [ox + (rc + 40) * Math.cos(te), oy + (rc + 40) * Math.sin(te)];
        const d = `M${f(a[0])} ${f(a[1])} A${f(rc)} ${f(rc)} 0 ${Math.abs(te - ta) > Math.PI ? 1 : 0} ${te > ta ? 1 : 0} ${f(b[0])} ${f(b[1])} Q${f(c[0])} ${f(c[1])} ${f(end[0])} ${f(end[1])}`;
        out.push({ key: slug, here: k === 0, d });
      });
      setPaths(out);
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    draw();
    const id = window.setInterval(on, 120); // the rims turn on their own as the page is read
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      if (raf) cancelAnimationFrame(raf);
    };
    // lit is compared by value through key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, g, ths, ord, stage]);
  if (!mounted || !paths.length) return null;
  return createPortal(
    <svg className="eb-threads" aria-hidden>
      {paths.map((p) => (
        <path key={p.key} d={p.d} className={p.here ? "eb-thread eb-thread--focus" : "eb-thread"} />
      ))}
    </svg>,
    document.body,
  );
}
