"use client";

/**
 * Direction A, Orbits. The dial stays still. Every link runs down from its
 * two entries to its own orbit and along it, like the rings of a dial: short
 * links on the outer orbits, long ones further in, and no two links ever share
 * a stretch of orbit, so nothing crosses on the same line. Point anywhere on
 * the dial and the nearest entry takes focus: its orbits light, its picture
 * fills the pupil. When there are too many entries for every title to fit,
 * the arc magnifies round the pointer (a fisheye) and only the titles with
 * room are written; every title stays in the tab order and shows on focus.
 */

import { useMemo, useState } from "react";
import type { PEdge, PNode } from "../model";
import { order, relSummary, relWord, type TrailMap } from "./data";
import { Baseline, Chrome, HiddenList, P, Pupil, RayLabel, clamp, f, geo, polarOf, thOf, uOf, useWidth, type GroupArc, type Tick } from "./kit";

function fish(x: number, c: number, d: number) {
  if (x < c) {
    const D = c;
    if (D <= 0) return x;
    const t = (c - x) / D;
    return c - ((d + 1) * t) / (d * t + 1) * D;
  }
  const D = 1 - c;
  if (D <= 0) return x;
  const t = (x - c) / D;
  return c + ((d + 1) * t) / (d * t + 1) * D;
}

export function Orbits({ nodes, edges, here, era, trail }: { nodes: PNode[]; edges: PEdge[]; here?: string; era: string; trail: TrailMap }) {
  const [ref, W] = useWidth();
  const [hover, setHover] = useState<string | null>(null);
  const [lens, setLens] = useState<number | null>(null);
  const ord = useMemo(() => order(nodes), [nodes]);
  const N = ord.list.length;

  const base = useMemo(() => {
    const pos: number[] = [];
    let p = 0;
    ord.groups.forEach((gr, k) => {
      if (k) p += 1.6;
      for (let i = gr.from; i <= gr.to; i++) {
        pos.push(p);
        p += 1;
      }
    });
    const total = Math.max(1, p - 1);
    return { u: pos.map((x) => x / total), unit: 1 / total };
  }, [ord]);

  const degree = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of edges) {
      m.set(e.from, (m.get(e.from) ?? 0) + 1);
      m.set(e.to, (m.get(e.to) ?? 0) + 1);
    }
    return m;
  }, [edges]);

  // Orbit lanes, packed from the outside in: shortest links first, no overlap on a lane.
  const lanes = useMemo(() => {
    const items = edges
      .map((e, i) => {
        const a = base.u[ord.index.get(e.to)!];
        const b = base.u[ord.index.get(e.from)!];
        return { i, lo: Math.min(a, b), hi: Math.max(a, b) };
      })
      .sort((x, y) => x.hi - x.lo - (y.hi - y.lo));
    const taken: [number, number][][] = [];
    const lane: number[] = [];
    const pad = base.unit * 0.45;
    for (const it of items) {
      let t = 0;
      for (; t < taken.length; t++) if (!taken[t].some(([l, h]) => it.lo < h + pad && l < it.hi + pad)) break;
      if (t === taken.length) taken.push([]);
      taken[t].push([it.lo, it.hi]);
      lane[it.i] = t;
    }
    return { lane, T: taken.length };
  }, [edges, base, ord]);

  const g = W ? geo(W) : null;
  const dense = g ? ((Math.PI - 2 * g.A0) * g.RL) / Math.max(N, 1) < 24 : false;
  const u = useMemo(() => (dense && lens !== null && g && !g.phone ? base.u.map((x) => fish(x, lens, 3.2)) : base.u), [dense, lens, base, g]);

  const focus = hover ?? here ?? null;
  const near = useMemo(() => {
    const s = new Set<string>();
    if (focus) for (const e of edges) if (e.from === focus || e.to === focus) s.add(e.from === focus ? e.to : e.from);
    return s;
  }, [edges, focus]);

  if (!g) return <figure ref={ref} className="dl" style={{ minHeight: 480 }} />;
  const th = (i: number) => thOf(g, u[i]);

  // Which titles have room: the focus, here and lit ones first, then the rest by closeness to the pointer.
  const visible = new Set<number>();
  if (!g.phone) {
    const minGap = 23 / g.RL;
    const pri = ord.list.map((n, i) => ({
      i,
      p: n.slug === focus ? 0 : n.slug === here ? 1 : near.has(n.slug) ? 2 : 3 + (lens !== null ? Math.abs(u[i] - lens) : i / N),
    }));
    pri.sort((a, b) => a.p - b.p);
    const kept: number[] = [];
    for (const { i } of pri) {
      const t = th(i);
      if (kept.every((k) => Math.abs(k - t) >= minGap)) {
        kept.push(t);
        visible.add(i);
      }
    }
  }

  const rIn = g.rp + 26;
  const rOut = g.rf - 9;
  const gap = Math.min(8, (rOut - rIn) / Math.max(lanes.T - 1, 1));
  const paths = edges.map((e, k) => {
    const ia = ord.index.get(e.to)!;
    const ib = ord.index.get(e.from)!;
    const ta = th(ia);
    const tb = th(ib);
    const r = rOut - lanes.lane[k] * gap;
    const a0 = P(g, ta, g.rf - 5);
    const a1 = P(g, ta, r);
    const b1 = P(g, tb, r);
    const b0 = P(g, tb, g.rf - 5);
    const d = `M${f(a0[0])} ${f(a0[1])} L${f(a1[0])} ${f(a1[1])} A${f(r)} ${f(r)} 0 0 ${tb > ta ? 1 : 0} ${f(b1[0])} ${f(b1[1])} L${f(b0[0])} ${f(b0[1])}`;
    const lit = Boolean(focus && (e.from === focus || e.to === focus));
    return { e, d, lit, a1, b1, key: `${e.from}>${e.to}>${e.rel}` };
  });

  const ticks: Tick[] = ord.list.map((n, i) => ({
    slug: n.slug,
    th: th(i),
    kind: n.kind,
    degree: degree.get(n.slug) ?? 0,
    lit: near.has(n.slug),
    focus: n.slug === focus,
    groupStart: ord.groups.some((gr) => gr.from === i),
  }));
  const groups: GroupArc[] = ord.groups.map((gr) => ({ id: `orb-${gr.kind}`, label: `${gr.label} ${gr.to - gr.from + 1}`, a: th(gr.from), b: th(gr.to) }));

  const pick = (x: number, y: number) => {
    const { th: t, r } = polarOf(g, x, y);
    if (r < g.rp || r > g.RL + g.LBL + 8 || t < Math.PI || t > 2 * Math.PI) return null;
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < N; i++) {
      const d = Math.abs(th(i) - t);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return { slug: ord.list[best].slug, u: uOf(g, t) };
  };

  const fn = focus ? nodes.find((n) => n.slug === focus) : undefined;
  const rel = fn && here && fn.slug !== here ? relWord(edges, here, fn.slug) : undefined;

  return (
    <figure ref={ref} className={`dl${focus ? " has-focus" : ""}${g.phone ? " dl--phone" : ""}`}>
      <div
        className="dl-stage"
        style={{ height: g.H }}
        onPointerMove={(ev) => {
          const box = ev.currentTarget.getBoundingClientRect();
          const hit = pick(ev.clientX - box.left, ev.clientY - box.top);
          if (hit) {
            setHover(hit.slug);
            setLens(clamp(hit.u, 0, 1));
          }
        }}
        onPointerLeave={(ev) => {
          if (ev.pointerType === "mouse") {
            setHover(null);
            setLens(null);
          }
        }}
      >
        <svg className="dl-svg" width={g.W} height={g.H} viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden>
          <Chrome g={g} ticks={ticks} groups={groups} />
          <g className="dl-links">
            {paths.filter((p) => !p.lit).map((p) => (
              <path key={p.key} d={p.d} className={`dl-link dl-rel--${p.e.rel}`} />
            ))}
            {paths.filter((p) => p.lit).map((p) => (
              <g key={p.key} className={`dl-link-lit dl-rel--${p.e.rel}`}>
                <path d={p.d} className="dl-link dl-link--lit" />
                <path d={p.d} pathLength={1} className="dl-pulse" />
                <circle cx={p.a1[0]} cy={p.a1[1]} r={2.2} className="dl-jewel" />
                <circle cx={p.b1[0]} cy={p.b1[1]} r={2.2} className="dl-jewel" />
              </g>
            ))}
          </g>
          <path d={`M0 ${g.C[1]} H${g.W}`} className="dl-edge" />
        </svg>
        <Pupil
          g={g}
          node={fn}
          here={here}
          era={era}
          kicker={fn ? [rel, fn.kindLabel, fn.made].filter(Boolean).join(" · ") : undefined}
          sub={fn ? relSummary(edges, fn.slug) || "No links yet" : undefined}
          fallbackTitle="How this was made"
          fallbackSub={`${N} entries · ${edges.length} links`}
        />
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
        <Baseline g={g} trail={trail} here={here} />
      </div>
      {g.phone ? <HiddenList nodes={ord.list} /> : null}
    </figure>
  );
}
