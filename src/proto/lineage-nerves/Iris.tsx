"use client";

/**
 * Throwaway (/proto/lineage-nerves): the lineage as a pupil.
 *
 * Half a dial. The pupil sits on the cut edge. Every entry has a slot on the
 * arc: a mark for its kind, a bar of hairlines (one per link, so busier
 * entries read denser), and its title set along its ray. Links between
 * entries run inside the dial, bundled towards the pupil. The entry in focus
 * (the page you are on, or whatever you point at) sends every one of its
 * links through the pupil as a fan of strands; the pupil opens wider the more
 * links it carries, and a pulse runs along each link the way it was made
 * (from the source towards what was made from it). Reduced motion: no pulse,
 * the lit links simply stay bright.
 */

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { KIND_ORDER, KIND_PLURAL, MONTH_SHORT, RELS, clamp, f, relax, smooth, type Kind, type PEdge, type PNode, type Rel } from "./model";

export type Order = "kind" | "time";

const DEG = Math.PI / 180;

const DASH: Record<Rel, string | undefined> = {
  from: undefined,
  uses: "5 3",
  obeys: "1.2 2.6",
  through: "8 3 1.2 3",
  cut: "2 5",
};

function useWidth() {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!el) return;
    const read = () => setW(Math.round(el.getBoundingClientRect().width));
    const ro = new ResizeObserver(read);
    ro.observe(el);
    read();
    return () => ro.disconnect();
  }, [el]);
  return [setEl, w] as const;
}

interface Slot {
  node: PNode;
  th: number;
  degree: number;
  group: string;
}
interface Geo {
  W: number;
  H: number;
  phone: boolean;
  C: [number, number];
  R: number;
  rp: number;
  rf: number;
  rScale: number;
  ky: number;
  th0: number;
  th1: number;
  P: (th: number, r: number) => [number, number];
}

/** Slots round the arc: by kind (with a gap between kinds) or by when each was made. */
function slotsFor(nodes: PNode[], edges: PEdge[], order: Order): { list: Omit<Slot, "th">[]; pos: number[]; total: number; groups: { label: string; a: number; b: number }[] } {
  const deg = new Map<string, number>();
  for (const e of edges) {
    deg.set(e.from, (deg.get(e.from) ?? 0) + 1);
    deg.set(e.to, (deg.get(e.to) ?? 0) + 1);
  }
  const byT = (a: PNode, b: PNode) => (a.t ?? -1) - (b.t ?? -1) || a.title.localeCompare(b.title);
  const list: Omit<Slot, "th">[] = [];
  const pos: number[] = [];
  const groups: { label: string; a: number; b: number }[] = [];
  let p = 0;
  if (order === "kind") {
    for (const kind of KIND_ORDER) {
      const ms = nodes.filter((n) => n.kind === kind).sort(byT);
      if (!ms.length) continue;
      if (list.length) p += 1.3;
      const a = p;
      for (const m of ms) {
        list.push({ node: m, degree: deg.get(m.slug) ?? 0, group: kind });
        pos.push(p);
        p += 1;
      }
      groups.push({ label: KIND_PLURAL[kind], a, b: p - 1 });
    }
  } else {
    const ms = [...nodes].sort(byT);
    let month = -99;
    let a = 0;
    for (const m of ms) {
      const mo = m.t === null ? -1 : Math.floor(m.t);
      if (mo !== month) {
        if (list.length) {
          groups.push({ label: month < 0 ? "Undated" : `${MONTH_SHORT[month]} 2026`, a, b: p - 1 });
          p += 0.7;
        }
        month = mo;
        a = p;
      }
      list.push({ node: m, degree: deg.get(m.slug) ?? 0, group: String(mo) });
      pos.push(p);
      p += 1;
    }
    groups.push({ label: month < 0 ? "Undated" : `${MONTH_SHORT[month]} 2026`, a, b: p - 1 });
  }
  return { list, pos, total: p - 1, groups };
}

function geometry(W: number, rowsH: number): Geo {
  const phone = W < 640;
  if (!phone) {
    const L = clamp(W * 0.18, 130, 186);
    const R = Math.min(W / 2 - L - 14, 330);
    const H = Math.round(R + L + 64);
    const C: [number, number] = [W / 2, H - 30];
    const th0 = 186 * DEG;
    const th1 = 354 * DEG;
    return {
      W, H, phone, C, R, ky: 1, th0, th1,
      rp: R * 0.1,
      rf: R * 0.6,
      rScale: R * 0.9,
      P: (th, r) => [C[0] + r * Math.cos(th), C[1] + r * Math.sin(th)],
    };
  }
  // Phone: the dial turns on its side and stretches down the page, titles in a column.
  const XL = Math.round(W * 0.44);
  const R = XL - 22;
  const ky = clamp(rowsH / 2 / (R * 0.86), 1, 3.2);
  const H = Math.round(rowsH + 70);
  const C: [number, number] = [0, H / 2];
  const th0 = -84 * DEG;
  const th1 = 84 * DEG;
  return {
    W, H, phone, C, R, ky, th0, th1,
    rp: R * 0.14,
    rf: R * 0.58,
    rScale: R * 0.92,
    P: (th, r) => [C[0] + r * Math.cos(th), C[1] + r * ky * Math.sin(th)],
  };
}

/** Phone rows: a title of one or two lines over its date. */
function phoneRowH(title: string, w: number) {
  const lines = Math.min(2, Math.max(1, Math.ceil((title.length * 7.6) / (w - 10))));
  return 12 + lines * 16 + 13;
}

/** Deterministic wobble for the iris hairlines. */
const noise = (i: number) => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

export function IrisMap({ nodes, edges, here, order, caption }: {
  nodes: PNode[];
  edges: PEdge[];
  here?: string;
  order: Order;
  caption: string;
}) {
  const [ref, W] = useWidth();
  const [active, setActive] = useState<string | null>(null);
  const bySlug = useMemo(() => new Map(nodes.map((n) => [n.slug, n])), [nodes]);

  const built = useMemo(() => {
    if (!W) return null;
    const s = slotsFor(nodes, edges, order);
    const lw = W - Math.round(W * 0.44) - 6;
    const sizes = s.list.map((x) => phoneRowH(x.node.title, lw));
    const g = geometry(W, sizes.reduce((a, b) => a + b, 0));
    const th = (p: number) => g.th0 + (s.total ? p / s.total : 0.5) * (g.th1 - g.th0);
    const slots: Slot[] = s.list.map((x, i) => ({ ...x, th: th(s.pos[i]) }));
    const at = new Map(slots.map((x) => [x.node.slug, x]));
    const groupTh = new Map<string, number>();
    for (const grp of s.groups) {
      const mid = th((grp.a + grp.b) / 2);
      for (const x of slots) if (th(grp.a) <= x.th + 1e-6 && x.th <= th(grp.b) + 1e-6) groupTh.set(x.group, mid);
    }
    return { g, slots, at, sizes, lw, groups: s.groups.map((grp) => ({ ...grp, ta: th(grp.a), tb: th(grp.b) })), groupTh };
  }, [W, nodes, edges, order]);

  const focus = active ?? here ?? null;
  const focusEdges = useMemo(() => (focus ? edges.filter((e) => e.from === focus || e.to === focus) : []), [edges, focus]);
  const near = useMemo(() => new Set(focusEdges.flatMap((e) => [e.from, e.to])), [focusEdges]);

  const bundles = useMemo(() => {
    if (!built) return [];
    const { g, at, groupTh } = built;
    return edges.map((e) => {
      const A = at.get(e.to)!;
      const B = at.get(e.from)!;
      const pa = g.P(A.th, g.rf - 4);
      const pb = g.P(B.th, g.rf - 4);
      const strands: string[] = [];
      for (const o of [-1, 0, 1]) {
        let pts: [number, number][];
        if (order === "kind" && A.group !== B.group) {
          const ha = groupTh.get(A.group)!;
          const hb = groupTh.get(B.group)!;
          const rh = g.rf * 0.42 + o * 2.2;
          pts = [pa, g.P(A.th + (ha - A.th) * 0.3, g.rf * 0.72), g.P(ha, rh), g.P(hb, rh), g.P(B.th + (hb - B.th) * 0.3, g.rf * 0.72), pb];
        } else if (order === "kind") {
          const mid = (A.th + B.th) / 2;
          pts = [pa, g.P(mid, g.rf * 0.66 + o * 2), pb];
        } else {
          const rh = g.rf * 0.36 + o * 2.2;
          pts = [pa, g.P(A.th, g.rf * 0.7), g.P(A.th + (B.th - A.th) * 0.35, rh), g.P(A.th + (B.th - A.th) * 0.65, rh), g.P(B.th, g.rf * 0.7), pb];
        }
        strands.push(smooth(pts));
      }
      return { e, strands };
    });
  }, [built, edges, order]);

  if (!built) return <figure ref={ref} className="ir" style={{ minHeight: 420 }} />;
  const { g, slots, at, groups, sizes, lw } = built;
  const focusSlot = focus ? at.get(focus) : undefined;
  const dil = focusSlot ? clamp(0.8 + 0.06 * focusEdges.length, 0.8, 1.45) : 1;

  /** One link of the focused entry, routed through the pupil, as a fan of strands. */
  const spokes = focusSlot
    ? focusEdges.map((e) => {
        const other = at.get(e.from === focus ? e.to : e.from)!;
        // Signal runs from the source (e.to) to what was made from it (e.from).
        const src = e.to === focus ? focusSlot : other;
        const dst = e.to === focus ? other : focusSlot;
        const rpe = g.rp * dil;
        const strands: string[] = [];
        for (const o of [-2, -1, 0, 1, 2]) {
          const a = g.P(src.th, g.rf - 4);
          const b = g.P(dst.th, g.rf - 4);
          const pa = g.P(src.th + o * 2.4 * DEG, rpe + 2);
          const pb = g.P(dst.th + o * 2.4 * DEG, rpe + 2);
          strands.push(`M${f(a[0])} ${f(a[1])} L${f(pa[0])} ${f(pa[1])} L${f(g.C[0])} ${f(g.C[1])} L${f(pb[0])} ${f(pb[1])} L${f(b[0])} ${f(b[1])}`);
        }
        return { e, strands, mine: e.from === focus ? "out" : "back" };
      })
    : [];

  // The iris: hairlines round the pupil, a little uneven.
  const iris: ReactNode[] = [];
  const steps = g.phone ? 110 : 240;
  for (let i = 0; i <= steps; i++) {
    const t = g.th0 + (i / steps) * (g.th1 - g.th0);
    const len = g.rf * (0.08 + 0.42 * Math.pow(noise(i) * noise(i + 7) * noise(i + 3), 0.55));
    const a = g.P(t, g.rp * 1.35);
    const b = g.P(t, g.rp * 1.35 + len);
    iris.push(<path key={i} d={`M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}`} className="ir-hair" />);
  }

  // Labels.
  const lab: { slot: Slot; style: CSSProperties; side: "l" | "r"; width?: number }[] = [];
  const leaders: ReactNode[] = [];
  if (!g.phone) {
    for (const s of slots) {
      const [x, y] = g.P(s.th, g.R + 6);
      const deg = (s.th * 180) / Math.PI;
      const left = Math.cos(s.th) < -1e-6;
      lab.push({ slot: s, side: left ? "l" : "r", style: { left: x, top: y, transform: `rotate(${left ? deg + 180 : deg}deg)` } });
    }
  } else {
    const XL = g.R + 22;
    const ys = relax(slots.map((s) => g.P(s.th, g.rScale)[1]), sizes, 4, g.H - 4);
    slots.forEach((s, i) => {
      const a = g.P(s.th, g.rScale + 2);
      leaders.push(<path key={s.node.slug} d={`M${f(a[0])} ${f(a[1])} C${f(XL - 14)} ${f(a[1])} ${f(XL - 14)} ${f(ys[i])} ${f(XL - 4)} ${f(ys[i])}`} className={`ir-leader${near.has(s.node.slug) ? " is-lit" : ""}`} />);
      lab.push({ slot: s, side: "r", style: { left: XL, top: ys[i] }, width: lw });
    });
  }

  const point = (slug: string) => ({
    onPointerEnter: () => setActive(slug),
    onPointerLeave: () => setActive((a) => (a === slug ? null : a)),
  });

  const scaleArc = (r: number, a: number, b: number) => {
    const p = g.P(a, r);
    const q = g.P(b, r);
    if (g.ky === 1) return `M${f(p[0])} ${f(p[1])} A${f(r)} ${f(r)} 0 0 1 ${f(q[0])} ${f(q[1])}`;
    return `M${f(p[0])} ${f(p[1])} A${f(r)} ${f(r * g.ky)} 0 0 1 ${f(q[0])} ${f(q[1])}`;
  };
  const cut = g.phone ? `M0 0 H${g.W} V${g.H} H0 Z` : `M0 0 H${g.W} V${g.C[1] + 1} H0 Z`;
  const focusNode = focus ? bySlug.get(focus) : undefined;

  return (
    <figure ref={ref} className={`ir${focus ? " has-focus" : ""}${active ? " is-pointing" : ""}${g.phone ? " ir--phone" : ""}`}>
      <div className="ir-stage" style={{ height: g.H }}>
        <svg className="ir-svg" width={g.W} height={g.H} viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden>
          <defs>
            <clipPath id={`ir-cut-${order}`}>
              <path d={cut} />
            </clipPath>
            <pattern id="ir-halftone" width="5" height="5" patternUnits="userSpaceOnUse">
              <circle cx="2.5" cy="2.5" r="1.6" className="ir-halftone-dot" />
            </pattern>
          </defs>
          <g clipPath={`url(#ir-cut-${order})`}>
            {/* scale: the outer ring with a tick per entry and a longer one at each group's edge */}
            <path d={scaleArc(g.rScale, g.th0 - 2 * DEG, g.th1 + 2 * DEG)} className="ir-scale" />
            <path d={scaleArc(g.rf, g.th0 - 2 * DEG, g.th1 + 2 * DEG)} className="ir-ring" />
            {groups.map((grp, i) => {
              const a = g.P(grp.ta - 1.2 * DEG, g.rScale - 7);
              const b = g.P(grp.ta - 1.2 * DEG, g.rScale + 7);
              const c = g.P(grp.tb + 1.2 * DEG, g.rScale - 7);
              const d = g.P(grp.tb + 1.2 * DEG, g.rScale + 7);
              const id = `ir-g-${order}-${i}`;
              return (
                <g key={id}>
                  <path d={`M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])} M${f(c[0])} ${f(c[1])} L${f(d[0])} ${f(d[1])}`} className="ir-tick ir-tick--group" />
                  <path id={id} d={scaleArc(g.rScale + 6, grp.ta - 1.2 * DEG, Math.max(grp.tb + 1.2 * DEG, grp.ta + 14 * DEG))} fill="none" />
                  <text className="ir-group">
                    <textPath href={`#${id}`}>{grp.label}</textPath>
                  </text>
                </g>
              );
            })}
            {iris}
            {/* every link, bundled, at rest */}
            <g className="ir-bundles">
              {bundles.map(({ e, strands }) => {
                const lit = near.has(e.from) && near.has(e.to) && (e.from === focus || e.to === focus);
                return (
                  <g key={`${e.from}-${e.to}-${e.rel}`} className={`ir-bundle${lit ? " is-hidden" : ""}`}>
                    {strands.map((d, i) => (
                      <path key={i} d={d} strokeDasharray={i === 1 ? DASH[e.rel] : undefined} />
                    ))}
                  </g>
                );
              })}
            </g>
            {/* the focused entry's links, through the pupil */}
            <g className={`ir-spokes${active ? " is-active" : ""}`}>
              {spokes.map(({ e, strands }) => (
                <g key={`s-${e.from}-${e.to}-${e.rel}-${focus}`} className={`ir-spoke ir-rel--${e.rel}`}>
                  {strands.map((d, i) => (
                    <path key={i} d={d} className={i === 2 ? "ir-spoke__core" : "ir-spoke__strand"} strokeDasharray={i === 2 ? DASH[e.rel] : undefined} />
                  ))}
                  <path d={strands[2]} pathLength={1} className="ir-pulse" />
                </g>
              ))}
            </g>
            {/* bars: one hairline per link */}
            {slots.map((s) => {
              const lit = near.has(s.node.slug);
              const len = 8 + s.degree * (g.phone ? 4 : 5.5);
              const hairs: ReactNode[] = [];
              for (let k = 0; k < s.degree; k++) {
                const t = s.th + (k - (s.degree - 1) / 2) * (g.phone ? 0.5 : 0.42) * DEG;
                const a = g.P(t, g.rf + 6);
                const b = g.P(t, g.rf + 6 + len - (k % 2) * 3);
                hairs.push(<path key={k} d={`M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}`} />);
              }
              const m = g.P(s.th, g.rf);
              const tick0 = g.P(s.th, g.rScale - 3);
              const tick1 = g.P(s.th, g.rScale + 3);
              const hit0 = g.P(s.th, g.rf - 10);
              const hit1 = g.P(s.th, g.rScale + 8);
              return (
                <g key={s.node.slug} className={`ir-slot ir-kind--${s.node.kind}${lit ? " is-lit" : ""}${s.node.slug === focus ? " is-focus" : ""}${s.node.slug === here ? " is-here" : ""}`}>
                  <g className="ir-bar">{hairs}</g>
                  <path d={`M${f(tick0[0])} ${f(tick0[1])} L${f(tick1[0])} ${f(tick1[1])}`} className="ir-tick" />
                  <Mark kind={s.node.kind} x={m[0]} y={m[1]} />
                  <path d={`M${f(hit0[0])} ${f(hit0[1])} L${f(hit1[0])} ${f(hit1[1])}`} className="ir-hit" {...point(s.node.slug)} />
                </g>
              );
            })}
            {leaders}
            <g className="ir-pupil-g" style={{ transform: `scale(${dil})`, transformOrigin: `${g.C[0]}px ${g.C[1]}px` }}>
              <circle cx={g.C[0]} cy={g.C[1]} r={g.rp + 3} className="ir-pupil-ring" />
              <circle cx={g.C[0]} cy={g.C[1]} r={g.rp} className="ir-pupil" />
            </g>
          </g>
          {!g.phone ? <path d={`M${f(g.C[0] - g.rScale - 10)} ${f(g.C[1])} H${f(g.C[0] + g.rScale + 10)}`} className="ir-base" /> : <path d={`M0.5 8 V${g.H - 8}`} className="ir-base" />}
        </svg>
        {lab.map(({ slot, style, side, width }) => {
          const n = slot.node;
          const isHere = n.slug === here;
          const lit = near.has(n.slug);
          const cls = `ir-label ir-label--${side}${isHere ? " is-here" : ""}${lit ? " is-lit" : ""}${n.slug === focus ? " is-focus" : ""}`;
          const body = (
            <span className="ir-label__in">
              <span className="sr-only">{isHere ? "You are here: " : `${n.kindLabel}: `}</span>
              <span className="ir-label__title">{n.title}</span>
              <span className="ir-label__date">{isHere ? "you are here" : n.made}</span>
            </span>
          );
          return (
            <div key={n.slug} className="ir-label-at" style={style}>
              {isHere ? (
                <div className={cls} style={{ width }} aria-current="page" {...point(n.slug)}>
                  {body}
                </div>
              ) : (
                <a
                  href={n.href}
                  className={cls}
                  style={{ width }}
                  {...point(n.slug)}
                  onFocus={() => setActive(n.slug)}
                  onBlur={() => setActive((a) => (a === n.slug ? null : a))}
                >
                  {body}
                </a>
              )}
            </div>
          );
        })}
      </div>
      <Readout node={focusNode} edges={focusEdges} bySlug={bySlug} caption={caption} total={{ n: nodes.length, e: edges.length }} />
      <figcaption className="ir-legend">
        {(["from", "uses", "obeys", "through", "cut"] as Rel[]).map((r) => (
          <span key={r} className="ir-legend__item">
            <svg width="26" height="8" aria-hidden>
              <path d="M0 4 H26" strokeDasharray={DASH[r]} />
            </svg>
            {RELS[r].out}
          </span>
        ))}
        <span className="ir-legend__sep" aria-hidden />
        {KIND_ORDER.map((k) => (
          <span key={k} className="ir-legend__item">
            <svg width="12" height="12" viewBox="-6 -6 12 12" aria-hidden className={`ir-kind--${k}`}>
              <Mark kind={k} x={0} y={0} />
            </svg>
            {KIND_PLURAL[k]}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

function Mark({ kind, x, y }: { kind: Kind; x: number; y: number }) {
  switch (kind) {
    case "interface":
      return <circle cx={x} cy={y} r={3.6} className="ir-mark ir-mark--fill" />;
    case "pattern":
      return <rect x={x - 3} y={y - 3} width={6} height={6} className="ir-mark ir-mark--fill" />;
    case "principle":
      return <circle cx={x} cy={y} r={3.4} className="ir-mark ir-mark--ring" />;
    case "source":
      return <path d={`M${x} ${y - 4.2} L${x + 4.2} ${y} L${x} ${y + 4.2} L${x - 4.2} ${y} Z`} className="ir-mark ir-mark--fill" />;
    default:
      return <path d={`M${x - 3} ${y - 3} L${x + 3} ${y + 3} M${x + 3} ${y - 3} L${x - 3} ${y + 3}`} className="ir-mark ir-mark--cross" />;
  }
}

function Readout({ node, edges, bySlug, caption, total }: {
  node?: PNode;
  edges: PEdge[];
  bySlug: Map<string, PNode>;
  caption: string;
  total: { n: number; e: number };
}) {
  if (!node) {
    return (
      <div className="ir-readout">
        <p className="ir-readout__hint">
          {total.n} entries, {total.e} links. {caption}
        </p>
      </div>
    );
  }
  const rows: { label: string; list: PNode[] }[] = [];
  for (const rel of ["from", "uses", "obeys", "through", "cut"] as Rel[]) {
    const out = edges.filter((e) => e.from === node.slug && e.rel === rel).map((e) => bySlug.get(e.to)!);
    if (out.length) rows.push({ label: RELS[rel].out, list: out });
  }
  for (const rel of ["from", "uses", "obeys", "through", "cut"] as Rel[]) {
    const back = edges.filter((e) => e.to === node.slug && e.rel === rel).map((e) => bySlug.get(e.from)!);
    if (back.length) rows.push({ label: RELS[rel].back, list: back });
  }
  return (
    <div className="ir-readout" aria-live="polite">
      {node.image ? <span className="ir-readout__img" style={{ backgroundImage: `url(${node.image})` }} aria-hidden /> : null}
      <div className="ir-readout__text">
        <p className="ir-readout__kick">
          {node.kindLabel} · {node.made} · {edges.length} {edges.length === 1 ? "link" : "links"}
        </p>
        <p className="ir-readout__title">{node.title}</p>
        <p className="ir-readout__tldr">{node.tldr}</p>
        {rows.length ? (
          <dl className="ir-readout__rows">
            {rows.map((r) => (
              <div key={r.label}>
                <dt>{r.label}</dt>
                <dd>{r.list.map((n) => n.title).join(", ")}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </div>
  );
}
