"use client";

/**
 * Direction C, Registers. A chronograph: each kind of entry is a small
 * register (sub-dial) with one tick per entry and its count in the middle.
 * Links between kinds run between registers as one strand per pair, as thick
 * as the number of links in it, all bending towards the pupil. Open a kind
 * (press its register, or pick it on the flat edge) and its entries spread
 * round the main dial with their titles, while the other kinds stay
 * registers; every link from an open entry runs to the exact tick of the
 * entry it reaches. Point at any tick, in a register or on the dial, and that
 * entry takes the pupil and its links light. Scale is handled by the
 * hierarchy: the dial only ever spreads one kind at a time.
 */

import { useMemo, useState, type ReactNode } from "react";
import { KIND_PLURAL, type Kind, type PEdge, type PNode } from "../model";
import { order, relSummary, relWord, type TrailMap } from "./data";
import { Baseline, Chrome, HiddenList, Mark, P, Pupil, RayLabel, clamp, f, geo, polarOf, thOf, useWidth, type GroupArc, type Tick } from "./kit";

const DEG = Math.PI / 180;

export function Registers({ nodes, edges, here, era, trail }: { nodes: PNode[]; edges: PEdge[]; here?: string; era: string; trail: TrailMap }) {
  const [ref, W] = useWidth();
  const ord = useMemo(() => order(nodes), [nodes]);
  const bySlug = useMemo(() => new Map(nodes.map((n) => [n.slug, n])), [nodes]);
  const hereKind = here ? bySlug.get(here)?.kind : undefined;
  const [open, setOpen] = useState<Kind | null>(hereKind ?? null);
  const [hover, setHover] = useState<string | null>(null);
  const [hoverGroup, setHoverGroup] = useState<Kind | null>(null);

  const degree = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of edges) {
      m.set(e.from, (m.get(e.from) ?? 0) + 1);
      m.set(e.to, (m.get(e.to) ?? 0) + 1);
    }
    return m;
  }, [edges]);

  const focus = hover ?? here ?? null;
  const near = useMemo(() => {
    const s = new Set<string>();
    if (focus) for (const e of edges) if (e.from === focus || e.to === focus) s.add(e.from === focus ? e.to : e.from);
    return s;
  }, [edges, focus]);

  const g = W ? geo(W) : null;
  if (!g) return <figure ref={ref} className="dl" style={{ minHeight: 480 }} />;

  const openGroup = open ? ord.groups.find((gr) => gr.kind === open) : undefined;
  const subs = ord.groups.filter((gr) => gr.kind !== open);
  const members = openGroup ? ord.list.slice(openGroup.from, openGroup.to + 1) : [];

  // Main arc: the open kind's entries.
  const mTh = new Map<string, number>();
  members.forEach((m, i) => mTh.set(m.slug, thOf(g, members.length === 1 ? 0.5 : i / (members.length - 1))));

  // Registers on an inner arc.
  const rs = open ? g.rp + (g.rf - g.rp) * 0.47 : g.rp + (g.rf - g.rp) * 0.55;
  const span = (Math.PI - 2 * g.A0) * rs * 0.8;
  const rr = clamp(Math.min((g.rf - g.rp) * (open ? 0.24 : 0.36), span / subs.length / 2 - 8), 18, 74);
  const subAt = new Map<Kind, { c: [number, number]; th: number }>();
  subs.forEach((gr, k) => {
    const th = thOf(g, 0.1 + (0.8 * (k + 0.5)) / subs.length);
    subAt.set(gr.kind, { c: P(g, th, rs), th });
  });
  const tickAngle = (j: number, n: number) => (135 + (n === 1 ? 135 : (j / (n - 1)) * 270)) * DEG;
  const tickPos = new Map<string, [number, number]>();
  for (const gr of subs) {
    const { c } = subAt.get(gr.kind)!;
    const n = gr.to - gr.from + 1;
    for (let i = gr.from; i <= gr.to; i++) {
      const a = tickAngle(i - gr.from, n);
      tickPos.set(ord.list[i].slug, [c[0] + (rr - 5) * Math.cos(a), c[1] + (rr - 5) * Math.sin(a)]);
    }
  }
  const posOf = (slug: string): [number, number] => {
    const t = mTh.get(slug);
    if (t !== undefined) return P(g, t, g.rf - 5);
    return tickPos.get(slug)!;
  };
  const kindOf = (slug: string) => bySlug.get(slug)!.kind;

  // Links.
  const precise: { key: string; d: string; e: PEdge; lit: boolean }[] = [];
  const ribbons = new Map<string, { a: Kind; b: Kind; n: number; lit: boolean }>();
  // Lanes for links inside the open kind.
  const inner = edges.filter((e) => mTh.has(e.from) && mTh.has(e.to));
  const laneOf = new Map<PEdge, number>();
  {
    const taken: [number, number][][] = [];
    [...inner]
      .sort((x, y) => Math.abs(mTh.get(x.from)! - mTh.get(x.to)!) - Math.abs(mTh.get(y.from)! - mTh.get(y.to)!))
      .forEach((e) => {
        const lo = Math.min(mTh.get(e.from)!, mTh.get(e.to)!);
        const hi = Math.max(mTh.get(e.from)!, mTh.get(e.to)!);
        let t = 0;
        for (; t < taken.length; t++) if (!taken[t].some(([l, h]) => lo < h + 0.02 && l < hi + 0.02)) break;
        if (t === taken.length) taken.push([]);
        taken[t].push([lo, hi]);
        laneOf.set(e, t);
      });
  }
  for (const e of edges) {
    const lit = Boolean(focus && (e.from === focus || e.to === focus));
    const key = `${e.from}>${e.to}>${e.rel}`;
    const inA = mTh.has(e.to);
    const inB = mTh.has(e.from);
    if (inA && inB) {
      const ta = mTh.get(e.to)!;
      const tb = mTh.get(e.from)!;
      const r = g.rf - 12 - (laneOf.get(e) ?? 0) * 6;
      const a0 = P(g, ta, g.rf - 5);
      const a1 = P(g, ta, r);
      const b1 = P(g, tb, r);
      const b0 = P(g, tb, g.rf - 5);
      precise.push({ key, e, lit, d: `M${f(a0[0])} ${f(a0[1])} L${f(a1[0])} ${f(a1[1])} A${f(r)} ${f(r)} 0 0 ${tb > ta ? 1 : 0} ${f(b1[0])} ${f(b1[1])} L${f(b0[0])} ${f(b0[1])}` });
    } else if (inA || inB || lit) {
      const a = posOf(e.to);
      const b = posOf(e.from);
      const c: [number, number] = [g.C[0] + (a[0] + b[0] - 2 * g.C[0]) * 0.18, g.C[1] - g.rp * 1.1];
      precise.push({ key, e, lit, d: `M${f(a[0])} ${f(a[1])} Q${f(c[0])} ${f(c[1])} ${f(b[0])} ${f(b[1])}` });
      if (!inA && !inB) addRibbon(e, lit);
    } else addRibbon(e, false);
  }
  function addRibbon(e: PEdge, lit: boolean) {
    const ka = kindOf(e.to);
    const kb = kindOf(e.from);
    if (ka === kb) return;
    const id = [ka, kb].sort().join("|");
    const r = ribbons.get(id) ?? { a: ka, b: kb, n: 0, lit: false };
    r.n++;
    r.lit = r.lit || lit || hoverGroup === ka || hoverGroup === kb;
    ribbons.set(id, r);
  }
  const ribbonPaths = [...ribbons.entries()].map(([id, r]) => {
    const A = subAt.get(r.a)!;
    const B = subAt.get(r.b)!;
    const pa = P(g, A.th, rs - rr);
    const pb = P(g, B.th, rs - rr);
    const c = P(g, (A.th + B.th) / 2, g.rp + 24);
    return { id, d: `M${f(pa[0])} ${f(pa[1])} Q${f(c[0])} ${f(c[1])} ${f(pb[0])} ${f(pb[1])}`, w: 1 + Math.log2(1 + r.n) * 1.8, n: r.n, lit: r.lit };
  });

  const ticks: Tick[] = members.map((m) => ({ slug: m.slug, th: mTh.get(m.slug)!, kind: m.kind, degree: degree.get(m.slug) ?? 0, lit: near.has(m.slug), focus: m.slug === focus }));
  const groupsArc: GroupArc[] = openGroup ? [{ id: `reg-${openGroup.kind}`, label: `${openGroup.label} ${members.length}`, a: thOf(g, 0), b: thOf(g, 1) }] : [];

  // Titles on the main arc: skip ones without room.
  const visible = new Set<string>();
  {
    const kept: number[] = [];
    const sorted = [...members].sort((a, b) => Number(b.slug === focus || near.has(b.slug)) - Number(a.slug === focus || near.has(a.slug)));
    for (const m of sorted) {
      const t = mTh.get(m.slug)!;
      if (kept.every((k) => Math.abs(k - t) * g.RL >= 23)) {
        kept.push(t);
        visible.add(m.slug);
      }
    }
  }

  const pick = (x: number, y: number) => {
    for (const gr of subs) {
      const { c } = subAt.get(gr.kind)!;
      const d = Math.hypot(x - c[0], y - c[1]);
      if (d <= rr + 8) {
        let a = Math.atan2(y - c[1], x - c[0]);
        if (a < 90 * DEG) a += 2 * Math.PI;
        const n = gr.to - gr.from + 1;
        const j = n === 1 ? 0 : clamp(Math.round(((a / DEG - 135) / 270) * (n - 1)), 0, n - 1);
        return { slug: ord.list[gr.from + j].slug, group: gr.kind };
      }
    }
    const { th, r } = polarOf(g, x, y);
    if (!members.length || r < g.rf - 30 || r > g.RL + g.LBL || th < Math.PI) return null;
    let best = members[0].slug;
    let bd = Infinity;
    for (const m of members) {
      const d = Math.abs(mTh.get(m.slug)! - th);
      if (d < bd) {
        bd = d;
        best = m.slug;
      }
    }
    return { slug: best, group: open };
  };

  const fn = focus ? bySlug.get(focus) : undefined;
  const rel = fn && here && fn.slug !== here ? relWord(edges, here, fn.slug) : undefined;
  const regs: ReactNode[] = subs.map((gr) => {
    const { c } = subAt.get(gr.kind)!;
    const n = gr.to - gr.from + 1;
    const fIn = fn && fn.kind === gr.kind && !mTh.has(fn.slug) ? ord.index.get(fn.slug)! - gr.from : -1;
    const handA = fIn >= 0 ? tickAngle(fIn, n) : null;
    return (
      <g key={gr.kind} className={`dl-reg${hoverGroup === gr.kind ? " is-hover" : ""}`}>
        <circle cx={c[0]} cy={c[1]} r={rr} className="dl-reg__face" />
        <path d={regArc(c, rr - 2)} className="dl-reg__track" />
        {Array.from({ length: n }, (_, j) => {
          const a = tickAngle(j, n);
          const s = ord.list[gr.from + j].slug;
          const lit = near.has(s) || s === focus;
          return (
            <path
              key={s}
              d={`M${f(c[0] + (rr - 2) * Math.cos(a))} ${f(c[1] + (rr - 2) * Math.sin(a))} L${f(c[0] + (rr - (lit ? 11 : 7)) * Math.cos(a))} ${f(c[1] + (rr - (lit ? 11 : 7)) * Math.sin(a))}`}
              className={`dl-reg__tick${lit ? " is-lit" : ""}`}
            />
          );
        })}
        {handA !== null ? <path d={`M${f(c[0])} ${f(c[1])} L${f(c[0] + (rr - 12) * Math.cos(handA))} ${f(c[1] + (rr - 12) * Math.sin(handA))}`} className="dl-reg__hand" /> : null}
        <circle cx={c[0]} cy={c[1]} r={2.2} className="dl-reg__pin" />
        <text x={c[0]} y={c[1] + rr * 0.42} className="dl-reg__n" textAnchor="middle">
          {n}
        </text>
        <Mark kind={gr.kind} p={[c[0], c[1] - rr * 0.38]} size={0.9} />
      </g>
    );
  });

  return (
    <figure ref={ref} className={`dl dl--reg${focus ? " has-focus" : ""}${g.phone ? " dl--phone" : ""}`}>
      <div
        className="dl-stage"
        style={{ height: g.H }}
        onPointerMove={(ev) => {
          const box = ev.currentTarget.getBoundingClientRect();
          const hit = pick(ev.clientX - box.left, ev.clientY - box.top);
          if (hit) {
            setHover(hit.slug);
            setHoverGroup(hit.group && hit.group !== open ? hit.group : null);
          } else if (ev.pointerType === "mouse") setHoverGroup(null);
        }}
        onPointerLeave={(ev) => {
          if (ev.pointerType === "mouse") {
            setHover(null);
            setHoverGroup(null);
          }
        }}
      >
        <svg className="dl-svg" width={g.W} height={g.H} viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden>
          <Chrome g={g} ticks={ticks} groups={groupsArc} />
          <g className="dl-ribbons">
            {ribbonPaths.map((r) => (
              <path key={r.id} d={r.d} strokeWidth={r.w} className={`dl-ribbon${r.lit ? " is-lit" : ""}`} />
            ))}
          </g>
          <g className="dl-links">
            {precise.filter((p) => !p.lit).map((p) => (
              <path key={p.key} d={p.d} className={`dl-link dl-rel--${p.e.rel}`} />
            ))}
            {precise.filter((p) => p.lit).map((p) => (
              <g key={p.key} className={`dl-link-lit dl-rel--${p.e.rel}`}>
                <path d={p.d} className="dl-link dl-link--lit" />
                <path d={p.d} pathLength={1} className="dl-pulse" />
              </g>
            ))}
          </g>
          {regs}
          <path d={`M0 ${g.C[1]} H${g.W}`} className="dl-edge" />
        </svg>
        {subs.map((gr) => {
          const { c } = subAt.get(gr.kind)!;
          return (
            <button
              key={gr.kind}
              type="button"
              className="dl-reg__btn"
              style={{ left: c[0] - rr, top: c[1] - rr, width: rr * 2, height: rr * 2 }}
              aria-label={`Open ${KIND_PLURAL[gr.kind]}, ${gr.to - gr.from + 1} entries`}
              onClick={() => {
                setOpen(gr.kind);
                setHoverGroup(null);
              }}
            />
          );
        })}
        <Pupil
          g={g}
          node={fn}
          here={here}
          era={era}
          kicker={fn ? [rel, fn.kindLabel, fn.made].filter(Boolean).join(" · ") : undefined}
          sub={fn ? relSummary(edges, fn.slug) || "No links yet" : undefined}
          fallbackTitle="How this was made"
          fallbackSub={`${nodes.length} entries · ${edges.length} links`}
        />
        {!g.phone
          ? members.map((m) => (
              <RayLabel
                key={m.slug}
                g={g}
                th={mTh.get(m.slug)!}
                node={m}
                here={m.slug === here}
                lit={near.has(m.slug)}
                focus={m.slug === focus}
                tag={focus && near.has(m.slug) ? relWord(edges, focus, m.slug) : undefined}
                hidden={!visible.has(m.slug)}
                onPoint={setHover}
              />
            ))
          : null}
        {!g.phone && !open
          ? subs.map((gr) => {
              const { th } = subAt.get(gr.kind)!;
              const [x, y] = P(g, th, g.RL + 2);
              const left = Math.cos(th) < -1e-6;
              const deg = (th * 180) / Math.PI;
              return (
                <div key={gr.kind} className="dl-label-at" style={{ left: x, top: y, transform: `rotate(${left ? deg + 180 : deg}deg)` }}>
                  <button type="button" className={`dl-label dl-label--${left ? "l" : "r"} dl-label--btn`} onClick={() => setOpen(gr.kind)} onPointerEnter={() => setHoverGroup(gr.kind)} onPointerLeave={() => setHoverGroup(null)}>
                    <span className="dl-label__in">
                      <span className="dl-label__title">{gr.label}</span>
                      <span className="dl-label__meta">{gr.to - gr.from + 1} entries · open</span>
                    </span>
                  </button>
                </div>
              );
            })
          : null}
        <Baseline g={g} trail={trail} here={here}>
          <span className="dl-seg" role="group" aria-label="Which kind is spread on the dial">
            <button type="button" aria-pressed={!open} onClick={() => setOpen(null)}>
              All
            </button>
            {ord.groups.map((gr) => (
              <button key={gr.kind} type="button" aria-pressed={open === gr.kind} onClick={() => setOpen(gr.kind)} title={gr.label}>
                <svg width="10" height="10" viewBox="-5 -5 10 10" aria-hidden>
                  <Mark kind={gr.kind} p={[0, 0]} size={0.9} />
                </svg>
                <span className="dl-seg__n">{gr.to - gr.from + 1}</span>
              </button>
            ))}
          </span>
        </Baseline>
      </div>
      {g.phone ? <HiddenList nodes={ord.list} /> : null}
    </figure>
  );
}

function regArc(c: [number, number], r: number) {
  const a = 135 * DEG;
  const b = 405 * DEG;
  const p = [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
  const q = [c[0] + r * Math.cos(b), c[1] + r * Math.sin(b)];
  return `M${f(p[0])} ${f(p[1])} A${f(r)} ${f(r)} 0 1 1 ${f(q[0])} ${f(q[1])}`;
}

