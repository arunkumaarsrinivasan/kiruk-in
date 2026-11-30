"use client";

/**
 * Throwaway (/proto/lineage-nerves): the parts every dial shares. A half
 * watch dial sitting on the bottom edge of the page: a railroad track with one
 * tick per entry, printed group names, applied marks for each kind, an iris
 * ring round the pupil, and the pupil itself, which holds the picture and the
 * words for the entry in focus. The page's previous / next trail sits on the
 * flat edge, so nothing hangs below the dial.
 */

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { Kind, PNode } from "../model";
import type { TrailMap } from "./data";

export interface Geo {
  W: number;
  H: number;
  phone: boolean;
  C: [number, number];
  /** Where titles start. */
  RL: number;
  /** Room for titles past RL. */
  LBL: number;
  /** Railroad track, outer and inner line. */
  r1: number;
  r0: number;
  /** Anchor ring: where links end. */
  rf: number;
  /** Pupil. */
  rp: number;
  A0: number;
}

const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const f = (v: number) => Math.round(v * 10) / 10;

export function useWidth() {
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

export function geo(W: number): Geo {
  const phone = W < 640;
  if (phone) {
    const RL = W / 2 - 8;
    const base = 62;
    const Cy = RL + 14;
    return { W, H: Cy + base, phone, C: [W / 2, Cy], RL, LBL: 0, r1: RL - 2, r0: RL - 12, rf: RL - 24, rp: RL * 0.5, A0: 5 * DEG };
  }
  const LBL = clamp(W * 0.17, 140, 196);
  const RL = W / 2 - LBL - 6;
  const base = 52;
  const Cy = RL + LBL + 10;
  return { W, H: Cy + base, phone, C: [W / 2, Cy], RL, LBL, r1: RL - 6, r0: RL - 18, rf: RL - 34, rp: clamp(RL * 0.47, 96, 180), A0: 3.5 * DEG };
}

export const P = (g: Geo, th: number, r: number): [number, number] => [g.C[0] + r * Math.cos(th), g.C[1] + r * Math.sin(th)];
export const thOf = (g: Geo, u: number) => Math.PI + g.A0 + u * (Math.PI - 2 * g.A0);
export const uOf = (g: Geo, th: number) => (th - Math.PI - g.A0) / (Math.PI - 2 * g.A0);

/** Angle (in the upper half, π..2π) and radius of a point. */
export function polarOf(g: Geo, x: number, y: number) {
  let th = Math.atan2(y - g.C[1], x - g.C[0]);
  if (th < 0) th += 2 * Math.PI;
  return { th, r: Math.hypot(x - g.C[0], y - g.C[1]) };
}

export function arc(g: Geo, r: number, a: number, b: number) {
  const p = P(g, a, r);
  const q = P(g, b, r);
  const large = Math.abs(b - a) > Math.PI ? 1 : 0;
  return `M${f(p[0])} ${f(p[1])} A${f(r)} ${f(r)} 0 ${large} ${b > a ? 1 : 0} ${f(q[0])} ${f(q[1])}`;
}

export function radial(g: Geo, th: number, r0: number, r1: number) {
  const a = P(g, th, r0);
  const b = P(g, th, r1);
  return `M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}`;
}

export interface Tick {
  slug: string;
  th: number;
  kind: Kind;
  degree: number;
  lit?: boolean;
  focus?: boolean;
  here?: boolean;
  groupStart?: boolean;
}
export interface GroupArc {
  id: string;
  label: string;
  a: number;
  b: number;
}

/** The dial's furniture: track, ticks, printed group names, kind marks, degree hairlines, iris ring. */
export function Chrome({ g, ticks, groups, bars = true, marks = true }: { g: Geo; ticks: Tick[]; groups: GroupArc[]; bars?: boolean; marks?: boolean }) {
  const a = Math.PI + g.A0 * 0.4;
  const b = 2 * Math.PI - g.A0 * 0.4;
  const iris: ReactNode[] = [];
  for (let d = 182; d <= 358; d += g.phone ? 3 : 2) {
    const th = d * DEG;
    iris.push(<path key={d} d={radial(g, th, g.rp + 7, g.rp + (d % 10 === 0 ? 17 : 12))} className={d % 10 === 0 ? "dl-iris dl-iris--major" : "dl-iris"} />);
  }
  return (
    <g className="dl-chrome">
      <path d={arc(g, g.r1, a, b)} className="dl-track" />
      <path d={arc(g, g.r0, a, b)} className="dl-track" />
      <path d={arc(g, g.rp + 3, a, b)} className="dl-crystal" />
      {iris}
      {groups.map((gr) => (
        <g key={gr.id}>
          <path d={arc(g, g.r0 - 7, gr.a - 0.5 * DEG, gr.b + 0.5 * DEG)} className="dl-bracket" />
          <path d={`${radial(g, gr.a - 0.5 * DEG, g.r0 - 7, g.r0 - 3)} ${radial(g, gr.b + 0.5 * DEG, g.r0 - 7, g.r0 - 3)}`} className="dl-bracket" />
          {!g.phone || gr.b - gr.a > 18 * DEG ? (
            <>
              <path id={gr.id} d={arc(g, g.r0 - 12, gr.a - 2 * DEG, Math.max(gr.b + 2 * DEG, gr.a + 30 * DEG))} fill="none" />
              <text className="dl-group">
                <textPath href={`#${gr.id}`} startOffset="0">
                  {gr.label}
                </textPath>
              </text>
            </>
          ) : null}
        </g>
      ))}
      {ticks.map((t) => (
        <g key={t.slug} className={`dl-tick${t.lit ? " is-lit" : ""}${t.focus ? " is-focus" : ""}`}>
          <path d={radial(g, t.th, t.groupStart ? g.r0 - 3 : g.r0, g.r1 + (t.groupStart ? 3 : 0))} className={t.groupStart ? "dl-tick__line dl-tick__line--major" : "dl-tick__line"} />
          {bars && t.degree
            ? Array.from({ length: t.degree }, (_, k) => {
                const th = t.th + (k - (t.degree - 1) / 2) * 0.32 * DEG;
                return <path key={k} d={radial(g, th, g.rf + 6, g.rf + 6 + Math.min(g.r0 - g.rf - 16, 3 + t.degree * 1.4) - (k % 2) * 1.5)} className="dl-bar" />;
              })
            : null}
          {marks ? <Mark kind={t.kind} p={P(g, t.th, g.rf)} /> : null}
        </g>
      ))}
    </g>
  );
}

export function Mark({ kind, p, size = 1 }: { kind: Kind; p: [number, number]; size?: number }) {
  const [x, y] = p;
  const s = size;
  switch (kind) {
    case "interface":
      return <circle cx={x} cy={y} r={3.4 * s} className="dl-mark dl-mark--fill" />;
    case "pattern":
      return <rect x={x - 2.9 * s} y={y - 2.9 * s} width={5.8 * s} height={5.8 * s} className="dl-mark dl-mark--fill" />;
    case "principle":
      return <circle cx={x} cy={y} r={3.2 * s} className="dl-mark dl-mark--ring" />;
    case "source":
      return <path d={`M${x} ${y - 4 * s} L${x + 4 * s} ${y} L${x} ${y + 4 * s} L${x - 4 * s} ${y} Z`} className="dl-mark dl-mark--fill" />;
    default:
      return <path d={`M${x - 2.8 * s} ${y - 2.8 * s} L${x + 2.8 * s} ${y + 2.8 * s} M${x + 2.8 * s} ${y - 2.8 * s} L${x - 2.8 * s} ${y + 2.8 * s}`} className="dl-mark dl-mark--cross" />;
  }
}

/** The pupil: the focused entry's picture and words, half shown on the flat edge. */
export function Pupil({ g, node, kicker, sub, here, era, dil = 1, fallbackTitle, fallbackSub }: {
  g: Geo;
  node?: PNode;
  kicker?: string;
  sub?: string;
  here?: string;
  era: string;
  dil?: number;
  fallbackTitle: string;
  fallbackSub: string;
}) {
  const style: CSSProperties = {
    left: g.C[0] - g.rp,
    top: g.C[1] - g.rp,
    width: g.rp * 2,
    height: g.rp,
    transform: `scale(${dil})`,
  };
  const img = node?.image ?? `/eye/posters/${era}-wide.avif`;
  const body = (
    <>
      <span className="dl-pupil__img" style={{ backgroundImage: `url(${img})` }} aria-hidden />
      <span className="dl-pupil__text">
        <span className="dl-pupil__kick">{node ? kicker : "The whole map"}</span>
        <span className="dl-pupil__title">{node ? node.title : fallbackTitle}</span>
        <span className="dl-pupil__sub">{node ? sub : fallbackSub}</span>
      </span>
    </>
  );
  if (node && node.slug !== here) {
    return (
      <a href={node.href} className="dl-pupil" style={style} aria-label={`Open ${node.title}`}>
        {body}
      </a>
    );
  }
  return (
    <div className="dl-pupil" style={style} aria-current={node ? "page" : undefined}>
      {body}
    </div>
  );
}

/** The flat edge: the previous / next trail, and anything a dial needs there. */
export function Baseline({ g, trail, here, children }: { g: Geo; trail: TrailMap; here?: string; children?: ReactNode }) {
  const t = here ? trail[here] : undefined;
  return (
    <div className="dl-base" style={{ top: g.C[1], height: g.H - g.C[1] }}>
      <span className="dl-base__side">
        {t?.prev ? (
          <a href={t.prev.href} className="dl-push">
            <span className="dl-push__dir">‹ Previous · {t.prev.kindLabel}</span>
            <span className="dl-push__title">{t.prev.title}</span>
          </a>
        ) : !here ? (
          <a href="/notebook" className="dl-push">
            <span className="dl-push__dir">‹ Read</span>
            <span className="dl-push__title">Notebook</span>
          </a>
        ) : null}
      </span>
      <span className="dl-base__mid">{children}</span>
      <span className="dl-base__side dl-base__side--r">
        {t?.next ? (
          <a href={t.next.href} className="dl-push dl-push--r">
            <span className="dl-push__dir">Next · {t.next.kindLabel} ›</span>
            <span className="dl-push__title">{t.next.title}</span>
          </a>
        ) : !here ? (
          <a href="/making/loader-eye" className="dl-push dl-push--r">
            <span className="dl-push__dir">Start ›</span>
            <span className="dl-push__title">The loader eye</span>
          </a>
        ) : null}
      </span>
    </div>
  );
}

/** A title set along its ray. A real link; hidden titles stay in the tab order and show when focused. */
export function RayLabel({ g, th, node, here, lit, focus, tag, hidden, onPoint }: {
  g: Geo;
  th: number;
  node: PNode;
  here?: boolean;
  lit?: boolean;
  focus?: boolean;
  tag?: string;
  hidden?: boolean;
  onPoint: (slug: string | null) => void;
}) {
  const [x, y] = P(g, th, g.RL + 2);
  const deg = (th * 180) / Math.PI;
  const left = Math.cos(th) < -1e-6;
  const cls = `dl-label dl-label--${left ? "l" : "r"}${here ? " is-here" : ""}${lit ? " is-lit" : ""}${focus ? " is-focus" : ""}${hidden ? " is-hidden" : ""}`;
  const body = (
    <span className="dl-label__in">
      <span className="sr-only">{here ? "You are here: " : `${node.kindLabel}: `}</span>
      <span className="dl-label__title">{node.title}</span>
      <span className="dl-label__meta">{here ? "you are here" : tag ? tag : node.made}</span>
    </span>
  );
  const point = {
    onPointerEnter: () => onPoint(node.slug),
    onPointerLeave: () => onPoint(null),
  };
  return (
    <div className="dl-label-at" style={{ left: x, top: y, transform: `rotate(${left ? deg + 180 : deg}deg)`, maxWidth: g.LBL }}>
      {here ? (
        <div className={cls} style={{ maxWidth: g.LBL - 4 }} aria-current="page" {...point}>
          {body}
        </div>
      ) : (
        <a href={node.href} className={cls} style={{ maxWidth: g.LBL - 4 }} {...point} onFocus={() => onPoint(node.slug)} onBlur={() => onPoint(null)}>
          {body}
        </a>
      )}
    </div>
  );
}

/** Phone and screen readers: every entry as a plain list of links (visually hidden on the dial). */
export function HiddenList({ nodes }: { nodes: PNode[] }) {
  return (
    <ul className="sr-only">
      {nodes.map((n) => (
        <li key={n.slug}>
          <a href={n.href}>
            {n.kindLabel}: {n.title}, {n.made}
          </a>
        </li>
      ))}
    </ul>
  );
}
