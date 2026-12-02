"use client";

/**
 * Throwaway (in-place prototype on /making): three ways to wear the lineage
 * as a whole eyeball. They share the dial (kit.tsx) and differ in how a link
 * is drawn and how you move through the entries.
 *
 * - Orbits: the dial stays still; every link runs down from its two entries
 *   to its own ring and along it, the short way round; rings are packed so no
 *   two links share a stretch. Fisheye round the pointer when crowded.
 * - Bezel: the ring of entries turns past an index at twelve; the entry there
 *   sends one watch hand per link, the hand's shape telling the kind of link.
 * - Fibres: the iris itself. Links are bundled strands that pass through each
 *   kind's hub near the pupil; pointing at an entry lifts its strands out of
 *   the bundle and the pupil opens by how many it has.
 */

import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { smooth } from "../model";
import type { PEdge, PNode, Rel } from "../model";
import { order, relSummary, relWord, type Ordered } from "../dial/data";
import { Chrome, DEG, HiddenList, P, Pupil, RayLabel, clamp, f, geo, polarOf, roomy, thOf, useBox, type Geo, type GroupArc, type Tick } from "./kit";

interface Props {
  nodes: PNode[];
  edges: PEdge[];
  here?: string;
  era: string;
}

function useCommon(nodes: PNode[], edges: PEdge[]) {
  const ord = useMemo(() => order(nodes), [nodes]);
  const degree = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of edges) {
      m.set(e.from, (m.get(e.from) ?? 0) + 1);
      m.set(e.to, (m.get(e.to) ?? 0) + 1);
    }
    return m;
  }, [edges]);
  return { ord, degree };
}

/** Even positions round the whole dial, with a gap between kinds. */
function spread(ord: Ordered) {
  const pos: number[] = [];
  let p = 0;
  ord.groups.forEach((gr, k) => {
    if (k) p += 1.6;
    for (let i = gr.from; i <= gr.to; i++) {
      pos.push(p);
      p += 1;
    }
  });
  const total = p + 1.6; // the gap after the last kind, before the first
  return { u: pos.map((x) => x / total), unit: 1 / total };
}

function fish(u: number, c: number, d: number) {
  let x = u - c;
  x -= Math.round(x); // -0.5..0.5, shortest way round
  const s = Math.sign(x);
  const t = Math.abs(x) / 0.5;
  return c + s * (((d + 1) * t) / (d * t + 1)) * 0.5;
}

function nearOf(edges: PEdge[], focus: string | null) {
  const s = new Set<string>();
  if (focus) for (const e of edges) if (e.from === focus || e.to === focus) s.add(e.from === focus ? e.to : e.from);
  return s;
}

function pupilWords(edges: PEdge[], fn: PNode | undefined, here?: string) {
  if (!fn) return { kicker: undefined, sub: undefined };
  const rel = here && fn.slug !== here ? relWord(edges, here, fn.slug) : undefined;
  return { kicker: [rel, fn.kindLabel, fn.made].filter(Boolean).join(" · "), sub: relSummary(edges, fn.slug) || "No links yet" };
}

function Frame({ g, children, svg, onMove, onLeave, stageProps }: {
  g: Geo;
  children: ReactNode;
  svg: ReactNode;
  onMove?: (x: number, y: number, touch: boolean) => void;
  onLeave?: (touch: boolean) => void;
  stageProps?: HTMLAttributes<HTMLDivElement>;
}) {
  return (
    <div
      className="eb-stage"
      style={{ height: g.H }}
      onPointerMove={(ev) => {
        const b = ev.currentTarget.getBoundingClientRect();
        onMove?.(ev.clientX - b.left, ev.clientY - b.top, ev.pointerType !== "mouse");
      }}
      onPointerLeave={(ev) => onLeave?.(ev.pointerType !== "mouse")}
      {...stageProps}
    >
      <svg className="eb-svg" width={g.W} height={g.H} viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden>
        {svg}
      </svg>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function Orbits({ nodes, edges, here, era }: Props) {
  const [ref, box] = useBox();
  const { ord, degree } = useCommon(nodes, edges);
  const N = ord.list.length;
  const [hover, setHover] = useState<string | null>(null);
  const [lens, setLens] = useState<number | null>(null);
  const base = useMemo(() => spread(ord), [ord]);

  // Lanes: each link takes the short way round; shortest first, from the outside in.
  const lanes = useMemo(() => {
    const items = edges
      .map((e, i) => {
        const a = base.u[ord.index.get(e.to)!];
        let d = base.u[ord.index.get(e.from)!] - a;
        d -= Math.round(d);
        const lo = d >= 0 ? a : a + d;
        return { i, lo, hi: lo + Math.abs(d) };
      })
      .sort((x, y) => x.hi - x.lo - (y.hi - y.lo));
    const taken: [number, number][][] = [];
    const lane: number[] = [];
    const pad = base.unit * 0.45;
    const hit = (l: number, h: number, lo: number, hi: number) => [-1, 0, 1].some((k) => lo < h + k + pad && l + k < hi + pad);
    for (const it of items) {
      let t = 0;
      for (; t < taken.length; t++) if (!taken[t].some(([l, h]) => hit(l, h, it.lo, it.hi))) break;
      if (t === taken.length) taken.push([]);
      taken[t].push([it.lo, it.hi]);
      lane[it.i] = t;
    }
    return { lane, T: taken.length };
  }, [edges, base, ord]);

  const g = box.w ? geo(box.w, box.h) : null;
  const dense = g ? (2 * Math.PI * g.RL) / Math.max(N, 1) < 26 : false;
  const u = useMemo(() => (dense && lens !== null && g && !g.phone ? base.u.map((x) => fish(x, lens, 3)) : base.u), [dense, lens, base, g]);
  const focus = hover ?? here ?? null;
  const near = useMemo(() => nearOf(edges, focus), [edges, focus]);
  if (!g) return <figure ref={ref} className="eb" style={{ minHeight: 560 }} />;

  const th = (i: number) => thOf(u[i]);
  const rIn = g.rp + 26;
  const rOut = g.rf - 8;
  const gap = Math.min(7, (rOut - rIn) / Math.max(lanes.T - 1, 1));
  const paths = edges.map((e, k) => {
    const ia = ord.index.get(e.to)!;
    const ib = ord.index.get(e.from)!;
    const ta = th(ia);
    let tb = th(ib);
    let d = tb - ta;
    d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    tb = ta + d;
    const r = rOut - lanes.lane[k] * gap;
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
      d: `M${f(a0[0])} ${f(a0[1])} L${f(a1[0])} ${f(a1[1])} A${f(r)} ${f(r)} 0 0 ${d > 0 ? 1 : 0} ${f(b1[0])} ${f(b1[1])} L${f(b0[0])} ${f(b0[1])}`,
    };
  });
  const ticks: Tick[] = ord.list.map((n, i) => ({ slug: n.slug, th: th(i), kind: n.kind, degree: degree.get(n.slug) ?? 0, lit: near.has(n.slug), focus: n.slug === focus, groupStart: ord.groups.some((gr) => gr.from === i) }));
  const groups: GroupArc[] = ord.groups.map((gr) => ({ id: `ebo-${gr.kind}`, label: `${gr.label} ${gr.to - gr.from + 1}`, a: th(gr.from), b: th(gr.to) }));
  const visible = roomy(
    g,
    ord.list.map((n, i) => ({ i, th: th(i), p: n.slug === focus ? 0 : n.slug === here ? 1 : near.has(n.slug) ? 2 : 3 + (lens !== null ? Math.abs(u[i] - lens) : i / N) })),
  );
  const fn = focus ? nodes.find((n) => n.slug === focus) : undefined;
  const w = pupilWords(edges, fn, here);

  return (
    <figure ref={ref} className={`eb${focus ? " has-focus" : ""}${g.phone ? " eb--phone" : ""}`}>
      <Frame
        g={g}
        onMove={(x, y) => {
          const { r, u: pu } = polarOf(g, x, y);
          if (r < g.rp || r > g.RL + g.LBL + 8) return;
          let best = 0;
          let bd = Infinity;
          for (let i = 0; i < N; i++) {
            let d = Math.abs(u[i] - pu);
            d = Math.min(d, 1 - d);
            if (d < bd) {
              bd = d;
              best = i;
            }
          }
          setHover(ord.list[best].slug);
          setLens(pu);
        }}
        onLeave={(touch) => {
          if (!touch) {
            setHover(null);
            setLens(null);
          }
        }}
        svg={
          <>
            <Chrome g={g} ticks={ticks} groups={groups} />
            <g>
              {paths.filter((p) => !p.lit).map((p) => (
                <path key={p.key} d={p.d} className="eb-link" />
              ))}
              {paths.filter((p) => p.lit).map((p) => (
                <g key={p.key} className={`eb-lit eb-rel--${p.e.rel}`}>
                  <path d={p.d} className="eb-link eb-link--lit" />
                  <path d={p.d} pathLength={1} className="eb-pulse" />
                  <circle cx={p.a1[0]} cy={p.a1[1]} r={2.2} className="eb-jewel" />
                  <circle cx={p.b1[0]} cy={p.b1[1]} r={2.2} className="eb-jewel" />
                </g>
              ))}
            </g>
          </>
        }
      >
        <Pupil g={g} node={fn} here={here} era={era} kicker={w.kicker} sub={w.sub} idleTitle="How this was made" idleSub={`${N} entries · ${edges.length} links`} />
        {!g.phone
          ? ord.list.map((n, i) => (
              <RayLabel
                key={n.slug}
                g={g}
                th={th(i)}
                node={n}
                here={n.slug === here}
                lit={near.has(n.slug)}
                focus={n.slug === focus}
                tag={focus && near.has(n.slug) ? relWord(edges, focus, n.slug) : undefined}
                hidden={!visible.has(i)}
                onPoint={(s) => {
                  setHover(s);
                  if (s) setLens(u[i]);
                }}
              />
            ))
          : null}
      </Frame>
      {g.phone ? <HiddenList nodes={ord.list} /> : null}
    </figure>
  );
}

/* ------------------------------------------------------------------ */

function hand(g: Geo, th: number, r0: number, r1: number, rel: Rel, main = false) {
  const nx = -Math.sin(th);
  const ny = Math.cos(th);
  const at = (r: number, w: number): [number, number] => {
    const p = P(g, th, r);
    return [p[0] + nx * w, p[1] + ny * w];
  };
  const w0 = main ? 3.6 : 2.4;
  const w1 = main ? 1.6 : 1;
  const poly = (pts: [number, number][]) => `M${pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(" L")} Z`;
  switch (rel) {
    case "uses": {
      const m = r0 + (r1 - r0) * 0.55;
      const a = at(r0, 0);
      const b = at(r1, 0);
      const c1 = at(m, w0 * 1.9);
      const c2 = at(m, -w0 * 1.9);
      return { d: `M${f(a[0])} ${f(a[1])} Q${f(c1[0])} ${f(c1[1])} ${f(b[0])} ${f(b[1])} Q${f(c2[0])} ${f(c2[1])} ${f(a[0])} ${f(a[1])} Z`, fill: false };
    }
    case "obeys":
      return { d: poly([at(r0, w0), at(r1, w1), at(r1, -w1), at(r0, -w0)]), fill: false };
    case "through":
      return { d: `${poly([at(r0, 0.6), at(r1 - 9, 0.6), at(r1 - 9, -0.6), at(r0, -0.6)])} ${poly([at(r1 - 10, 3.6), at(r1, 0), at(r1 - 10, -3.6)])}`, fill: true };
    case "cut": {
      const m = r0 + (r1 - r0) * 0.58;
      return { d: `${poly([at(r0, w0), at(m - 5, w0 * 0.8), at(m - 5, -w0 * 0.8), at(r0, -w0)])} ${poly([at(m + 3, w0 * 0.7), at(r1, w1), at(r1, -w1), at(m + 3, -w0 * 0.7)])}`, fill: true };
    }
    default:
      return { d: poly([at(r0, w0), at(r1, w1), at(r1, -w1), at(r0, -w0)]), fill: true };
  }
}

export function Bezel({ nodes, edges, here, era }: Props) {
  const [ref, box] = useBox();
  const { ord, degree } = useCommon(nodes, edges);
  const N = ord.list.length;
  const [pos, setPos] = useState(here ? (ord.index.get(here) ?? 0) : 0);
  const [hover, setHover] = useState<string | null>(null);
  const posRef = useRef(pos);
  posRef.current = pos;
  const anim = useRef<number | null>(null);
  const drag = useRef<{ a: number; p: number; moved: boolean } | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (anim.current) cancelAnimationFrame(anim.current);
  }, []);

  // A closed ring while every entry fits round the dial; a tape past the index when not.
  const s = clamp(360 / Math.max(N, 1), 7.5, 30);
  const ring = N * s <= 360 + 1e-6;
  const norm = (d: number) => (ring ? d - Math.round(d / N) * N : d);
  const clampPos = (p: number) => (ring ? p : clamp(p, 0, N - 1));
  const thDeg = (i: number) => -90 + norm(i - pos) * s;
  const vis = (i: number) => Math.abs(norm(i - pos) * s) <= 172;

  const turnTo = (target: number) => {
    if (anim.current) cancelAnimationFrame(anim.current);
    const from = posRef.current;
    let to = Math.round(target);
    if (!ring) to = clamp(to, 0, N - 1);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || Math.abs(to - from) < 0.001) {
      setPos(ring ? ((to % N) + N) % N : to);
      return;
    }
    const t0 = performance.now();
    const dur = clamp(200 + Math.abs(to - from) * 28, 220, 560);
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      setPos(from + (to - from) * e);
      if (k < 1) anim.current = requestAnimationFrame(step);
      else if (ring) setPos(((to % N) + N) % N);
    };
    anim.current = requestAnimationFrame(step);
  };

  const g = box.w ? geo(box.w, box.h) : null;
  const atIndex = ((Math.round(pos) % N) + N) % N;
  const focus = hover ?? ord.list[atIndex]?.slug ?? null;
  const links = useMemo(() => (focus ? edges.filter((e) => e.from === focus || e.to === focus) : []), [edges, focus]);
  const near = useMemo(() => nearOf(edges, focus), [edges, focus]);
  if (!g) return <figure ref={ref} className="eb" style={{ minHeight: 560 }} />;

  const ticks: Tick[] = [];
  ord.list.forEach((n, i) => {
    if (vis(i)) ticks.push({ slug: n.slug, th: thDeg(i) * DEG, kind: n.kind, degree: degree.get(n.slug) ?? 0, lit: near.has(n.slug), focus: n.slug === focus, groupStart: ord.groups.some((gr) => gr.from === i) });
  });
  const groups: GroupArc[] = [];
  for (const gr of ord.groups) {
    const idx = Array.from({ length: gr.to - gr.from + 1 }, (_, k) => gr.from + k).filter(vis);
    if (!idx.length) continue;
    const ths = idx.map((i) => thDeg(i));
    // a kind that wraps across the index is split at its biggest jump
    groups.push({ id: `ebb-${gr.kind}`, label: `${gr.label} ${gr.to - gr.from + 1}`, a: Math.min(...ths) * DEG, b: Math.max(...ths) * DEG });
  }
  const rH0 = g.rp + 22;
  const rH1 = g.rf - 8;
  const fi = focus ? ord.index.get(focus)! : -1;
  const hands = links
    .map((e) => {
      const other = e.from === focus ? e.to : e.from;
      const i = ord.index.get(other)!;
      if (!vis(i)) return null;
      const t = thDeg(i) * DEG;
      const inward = e.from === focus;
      const a = P(g, t, inward ? rH1 : rH0);
      const b = P(g, t, inward ? rH0 : rH1);
      return { key: `${e.from}>${e.to}>${e.rel}`, h: hand(g, t, rH0, rH1, e.rel), rel: e.rel, line: `M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}` };
    })
    .filter(Boolean) as { key: string; h: { d: string; fill: boolean }; rel: Rel; line: string }[];
  const hidden = links.filter((e) => !vis(ord.index.get(e.from === focus ? e.to : e.from)!));
  const main = hand(g, fi >= 0 && vis(fi) ? thDeg(fi) * DEG : -Math.PI / 2, rH0 - 8, g.r0 - 2, "from", true);
  const marker = [P(g, -90 * DEG, g.r1 + 8), P(g, -91.8 * DEG, g.r1 + 17), P(g, -88.2 * DEG, g.r1 + 17)];
  const fn = focus ? nodes.find((n) => n.slug === focus) : undefined;
  const w = pupilWords(edges, fn, here);
  const angleAt = (ev: { clientX: number; clientY: number }, el: HTMLElement) => {
    const b = el.getBoundingClientRect();
    return polarOf(g, ev.clientX - b.left, ev.clientY - b.top);
  };
  const unwrap = (a: number, ref0: number) => a - Math.round((a - ref0) / (2 * Math.PI)) * 2 * Math.PI;

  return (
    <figure ref={ref} className={`eb eb--bezel has-focus${g.phone ? " eb--phone" : ""}`}>
      <Frame
        g={g}
        stageProps={{
          tabIndex: 0,
          role: "slider",
          "aria-label": "Turn the dial to choose an entry",
          "aria-valuemin": 1,
          "aria-valuemax": N,
          "aria-valuenow": atIndex + 1,
          "aria-valuetext": ord.list[atIndex]?.title,
          style: { height: g.H, touchAction: "pan-y" },
          onKeyDown: (ev) => {
            if (ev.target !== ev.currentTarget) return;
            if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") turnTo(posRef.current - 1);
            else if (ev.key === "ArrowRight" || ev.key === "ArrowDown") turnTo(posRef.current + 1);
            else return;
            ev.preventDefault();
          },
          onWheel: (ev) => {
            const dx = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : ev.shiftKey ? ev.deltaY : 0;
            if (!dx) return;
            if (anim.current) cancelAnimationFrame(anim.current);
            setPos((p) => clampPos(p + dx / 45));
            if (settle.current) clearTimeout(settle.current);
            settle.current = setTimeout(() => turnTo(posRef.current), 140);
          },
          onPointerDown: (ev) => {
            if ((ev.target as HTMLElement).closest("a,button")) return;
            const { th, r } = angleAt(ev, ev.currentTarget);
            if (r < g.rp) return;
            if (anim.current) cancelAnimationFrame(anim.current);
            drag.current = { a: th, p: posRef.current, moved: false };
            ev.currentTarget.setPointerCapture(ev.pointerId);
          },
          onPointerMove: (ev) => {
            const { th, r } = angleAt(ev, ev.currentTarget);
            if (drag.current) {
              const d = (unwrap(th, drag.current.a) - drag.current.a) / DEG;
              if (Math.abs(d) > 1.5) drag.current.moved = true;
              setHover(null);
              setPos(clampPos(drag.current.p - d / s));
              return;
            }
            if (ev.pointerType !== "mouse" || r < g.rp || r > g.RL + g.LBL) return;
            let best = -1;
            let bd = Infinity;
            for (let i = 0; i < N; i++) {
              if (!vis(i)) continue;
              const d = Math.abs(unwrap(th, thDeg(i) * DEG) - thDeg(i) * DEG);
              if (d < bd) {
                bd = d;
                best = i;
              }
            }
            setHover(best >= 0 && best !== atIndex ? ord.list[best].slug : null);
          },
          onPointerUp: (ev) => {
            const d = drag.current;
            drag.current = null;
            if (!d) return;
            if (!d.moved) {
              const { th } = angleAt(ev, ev.currentTarget);
              turnTo(posRef.current + (unwrap(th, -Math.PI / 2) / DEG + 90) / s);
            } else turnTo(posRef.current);
          },
          onPointerLeave: (ev) => {
            if (ev.pointerType === "mouse" && !drag.current) setHover(null);
          },
        }}
        svg={
          <>
            <Chrome g={g} ticks={ticks} groups={groups} />
            <path d={`M${marker.map((p) => `${f(p[0])} ${f(p[1])}`).join(" L")} Z`} className="eb-index" />
            <g>
              {hands.map((h) => (
                <g key={h.key} className={`eb-hand eb-rel--${h.rel}`}>
                  <path d={h.h.d} className={h.h.fill ? "eb-hand__fill" : "eb-hand__line"} />
                  <path d={h.line} pathLength={1} className="eb-pulse" />
                </g>
              ))}
              <path d={main.d} className="eb-hand__main" />
            </g>
          </>
        }
      >
        <Pupil g={g} node={fn} here={here} era={era} kicker={w.kicker} sub={w.sub} idleTitle="How this was made" idleSub={`${N} entries`} />
        {!g.phone
          ? ord.list.map((n, i) =>
              vis(i) ? (
                <RayLabel
                  key={n.slug}
                  g={g}
                  th={thDeg(i) * DEG}
                  node={n}
                  here={n.slug === here}
                  lit={near.has(n.slug)}
                  focus={n.slug === focus}
                  tag={near.has(n.slug) && focus ? relWord(edges, focus, n.slug) : undefined}
                  onPoint={(sl) => setHover(sl && sl !== ord.list[atIndex]?.slug ? sl : null)}
                />
              ) : null,
            )
          : null}
        <span className="eb-crown" style={{ left: g.C[0], top: g.C[1] + g.rp + 34 }}>
          <button type="button" className="eb-crown__btn" aria-label="Turn back one entry" onClick={() => turnTo(posRef.current - 1)}>
            ‹
          </button>
          <span className="eb-crown__n">
            {String(atIndex + 1).padStart(2, "0")} / {String(N).padStart(2, "0")}
          </span>
          <button type="button" className="eb-crown__btn" aria-label="Turn forward one entry" onClick={() => turnTo(posRef.current + 1)}>
            ›
          </button>
        </span>
        {hidden.length ? (
          <button
            type="button"
            className="eb-off"
            style={{ left: g.C[0], top: g.C[1] + g.r0 - 20 }}
            onClick={() => {
              const idx = hidden.map((e) => ord.index.get(e.from === focus ? e.to : e.from)!);
              const nearest = idx.sort((a, b) => Math.abs(a - pos) - Math.abs(b - pos))[0];
              turnTo(nearest);
            }}
          >
            {hidden.length} more {hidden.length === 1 ? "link" : "links"} round the back
          </button>
        ) : null}
      </Frame>
      {g.phone ? <HiddenList nodes={ord.list} /> : null}
    </figure>
  );
}

/* ------------------------------------------------------------------ */

export function Fibres({ nodes, edges, here, era }: Props) {
  const [ref, box] = useBox();
  const { ord, degree } = useCommon(nodes, edges);
  const N = ord.list.length;
  const [hover, setHover] = useState<string | null>(null);
  const base = useMemo(() => spread(ord), [ord]);
  const g = box.w ? geo(box.w, box.h) : null;
  const focus = hover ?? here ?? null;
  const near = useMemo(() => nearOf(edges, focus), [edges, focus]);

  const built = useMemo(() => {
    if (!g) return null;
    const th = (i: number) => thOf(base.u[i]);
    const hubTh = new Map(ord.groups.map((gr) => [gr.kind, thOf((base.u[gr.from] + base.u[gr.to]) / 2)]));
    const rh = g.rp + 40;
    const rm = (g.rf + rh) / 2 + 10;
    const strands = edges.map((e) => {
      const ia = ord.index.get(e.to)!;
      const ib = ord.index.get(e.from)!;
      const A = ord.list[ia];
      const B = ord.list[ib];
      const ta = th(ia);
      const tb = th(ib);
      const out: string[] = [];
      for (const o of [-1, 0, 1]) {
        let pts: [number, number][];
        if (A.kind !== B.kind) {
          // every step the short way round, so no strand loops past twelve
          const wrap = (d: number) => ((((d + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
          const ha = ta + wrap(hubTh.get(A.kind)! - ta);
          const hb = ha + wrap(hubTh.get(B.kind)! - ha);
          const tbu = hb + wrap(tb - hb);
          pts = [P(g, ta, g.rf - 6), P(g, ta + (ha - ta) * 0.25, rm + o * 2), P(g, ha, rh + o * 2.4), P(g, (ha + hb) / 2, rh + 6 + Math.abs(hb - ha) * 6 + o * 2.4), P(g, hb, rh + o * 2.4), P(g, tbu + (hb - tbu) * 0.25, rm + o * 2), P(g, tbu, g.rf - 6)];
        } else {
          let d = tb - ta;
          d = ((((d + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
          pts = [P(g, ta, g.rf - 6), P(g, ta + d / 2, g.rf - 26 - Math.abs(d) * 30 + o * 2), P(g, tb, g.rf - 6)];
        }
        out.push(smooth(pts));
      }
      return { e, out, key: `${e.from}>${e.to}>${e.rel}` };
    });
    return { th, strands };
  }, [g?.W, g?.H, base, ord, edges]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!g || !built) return <figure ref={ref} className="eb" style={{ minHeight: 560 }} />;
  const { th, strands } = built;
  const ticks: Tick[] = ord.list.map((n, i) => ({ slug: n.slug, th: th(i), kind: n.kind, degree: degree.get(n.slug) ?? 0, lit: near.has(n.slug), focus: n.slug === focus, groupStart: ord.groups.some((gr) => gr.from === i) }));
  const groups: GroupArc[] = ord.groups.map((gr) => ({ id: `ebf-${gr.kind}`, label: `${gr.label} ${gr.to - gr.from + 1}`, a: th(gr.from), b: th(gr.to) }));
  const visible = roomy(g, ord.list.map((n, i) => ({ i, th: th(i), p: n.slug === focus ? 0 : n.slug === here ? 1 : near.has(n.slug) ? 2 : 3 + i / N })));
  const lit = focus ? edges.filter((e) => e.from === focus || e.to === focus).length : 0;
  const dil = focus ? clamp(0.94 + lit * 0.012, 0.94, 1.1) : 1;
  const fn = focus ? nodes.find((n) => n.slug === focus) : undefined;
  const w = pupilWords(edges, fn, here);

  return (
    <figure ref={ref} className={`eb eb--fibres${focus ? " has-focus" : ""}${g.phone ? " eb--phone" : ""}`}>
      <Frame
        g={g}
        onMove={(x, y) => {
          const { r, u: pu } = polarOf(g, x, y);
          if (r < g.rp || r > g.RL + g.LBL + 8) return;
          let best = 0;
          let bd = Infinity;
          for (let i = 0; i < N; i++) {
            let d = Math.abs(base.u[i] - pu);
            d = Math.min(d, 1 - d);
            if (d < bd) {
              bd = d;
              best = i;
            }
          }
          setHover(ord.list[best].slug);
        }}
        onLeave={(touch) => {
          if (!touch) setHover(null);
        }}
        svg={
          <>
            <Chrome g={g} ticks={ticks} groups={groups} irisLines />
            <g style={{ transform: `scale(${dil})`, transformOrigin: `${g.C[0]}px ${g.C[1]}px` }} className="eb-dilate">
              {strands.map((s) => {
                const on = Boolean(focus && (s.e.from === focus || s.e.to === focus));
                return (
                  <g key={s.key} className={`eb-strand${on ? " is-lit" : ""} eb-rel--${s.e.rel}`}>
                    {on ? (
                      <>
                        <path d={s.out[1]} className="eb-link eb-link--lit" />
                        <path d={s.out[1]} pathLength={1} className="eb-pulse" />
                      </>
                    ) : (
                      s.out.map((d, k) => <path key={k} d={d} className="eb-link eb-link--strand" />)
                    )}
                  </g>
                );
              })}
            </g>
          </>
        }
      >
        <Pupil g={g} node={fn} here={here} era={era} kicker={w.kicker} sub={w.sub} dil={dil} idleTitle="How this was made" idleSub={`${N} entries · ${edges.length} links`} />
        {!g.phone
          ? ord.list.map((n, i) => (
              <RayLabel
                key={n.slug}
                g={g}
                th={th(i)}
                node={n}
                here={n.slug === here}
                lit={near.has(n.slug)}
                focus={n.slug === focus}
                tag={focus && near.has(n.slug) ? relWord(edges, focus, n.slug) : undefined}
                hidden={!visible.has(i)}
                onPoint={setHover}
              />
            ))
          : null}
      </Frame>
      {g.phone ? <HiddenList nodes={ord.list} /> : null}
    </figure>
  );
}

