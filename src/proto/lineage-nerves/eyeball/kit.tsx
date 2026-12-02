"use client";

/**
 * Throwaway (in-place prototype on /making): the lineage as a whole eyeball.
 * The parts every direction shares: a round iris dial sized to what is seen
 * between the lids, a railroad track with one tick per entry, kind names
 * printed round the track, a mark per kind, one hairline per link, an iris
 * ring, and a round pupil that holds the focused entry's picture and words.
 *
 * Radial bands, outside in: titles · track · kind names · link hairlines ·
 * kind marks (rf) · links · iris ring · pupil.
 */

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { Kind, PNode } from "../model";

export interface Geo {
  W: number;
  H: number;
  phone: boolean;
  C: [number, number];
  RL: number;
  LBL: number;
  r1: number;
  r0: number;
  rText: number;
  rf: number;
  rp: number;
}

const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const f = (v: number) => Math.round(v * 10) / 10;

export function useBox() {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    if (!el) return;
    const read = () => {
      const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--simple-game-nav-bottom")) || 72;
      const lid = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--eye-lid-bottom")) || 56;
      setBox({ w: Math.round(el.getBoundingClientRect().width), h: Math.round(window.innerHeight - nav - lid - 24) });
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
  return [setEl, box] as const;
}

export function geo(W: number, Hvis: number): Geo {
  const phone = W < 640;
  if (phone) {
    const RL = W / 2 - 6;
    return { W, H: W, phone, C: [W / 2, W / 2], RL, LBL: 0, r1: RL - 2, r0: RL - 12, rText: RL - 12, rf: RL - 24, rp: RL * 0.47 };
  }
  const half = Math.min(W, clamp(Hvis, 560, 1000)) / 2;
  const LBL = clamp(half * 0.4, 130, 196);
  const RL = half - LBL - 4;
  return { W, H: half * 2, phone, C: [W / 2, half], RL, LBL, r1: RL - 4, r0: RL - 14, rText: RL - 16, rf: RL - 46, rp: clamp(RL * 0.42, 80, 180) };
}

export const P = (g: Geo, th: number, r: number): [number, number] => [g.C[0] + r * Math.cos(th), g.C[1] + r * Math.sin(th)];
/** u in [0, 1) round the dial, starting at twelve o'clock, clockwise. */
export const thOf = (u: number) => -Math.PI / 2 + u * TAU;
export function polarOf(g: Geo, x: number, y: number) {
  let th = Math.atan2(y - g.C[1], x - g.C[0]);
  if (th < -Math.PI / 2) th += TAU;
  return { th, r: Math.hypot(x - g.C[0], y - g.C[1]), u: (th + Math.PI / 2) / TAU };
}

/** Arc from angle a to b (b may be below a), the short way unless `long`. */
export function arc(g: Geo, r: number, a: number, b: number) {
  const p = P(g, a, r);
  const q = P(g, b, r);
  return `M${f(p[0])} ${f(p[1])} A${f(r)} ${f(r)} 0 ${Math.abs(b - a) > Math.PI ? 1 : 0} ${b > a ? 1 : 0} ${f(q[0])} ${f(q[1])}`;
}
export function radial(g: Geo, th: number, r0: number, r1: number) {
  const a = P(g, th, r0);
  const b = P(g, th, r1);
  return `M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}`;
}
const circle = (g: Geo, r: number) => `M${f(g.C[0] - r)} ${f(g.C[1])} a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0 a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`;

export interface Tick {
  slug: string;
  th: number;
  kind: Kind;
  degree: number;
  lit?: boolean;
  focus?: boolean;
  groupStart?: boolean;
}
export interface GroupArc {
  id: string;
  label: string;
  a: number;
  b: number;
}

export function Chrome({ g, ticks, groups, irisLines = false, bars = true, litGroup }: { g: Geo; ticks: Tick[]; groups: GroupArc[]; irisLines?: boolean; bars?: boolean; litGroup?: string }) {
  const ring: ReactNode[] = [];
  const step = g.phone ? 3 : 2;
  for (let d = 0; d < 360; d += step) {
    const th = d * DEG;
    ring.push(<path key={d} d={radial(g, th, g.rp + 6, g.rp + (d % 30 === 0 ? 18 : d % 10 === 0 ? 14 : 10))} className={d % 30 === 0 ? "eb-iris eb-iris--major" : "eb-iris"} />);
  }
  const fibres: ReactNode[] = [];
  if (irisLines) {
    for (let d = 0; d < 360; d += 1.25) {
      const n = Math.abs(Math.sin(d * 12.9898) * 43758.5453) % 1;
      const th = d * DEG;
      fibres.push(<path key={d} d={radial(g, th + (n - 0.5) * 0.6 * DEG, g.rp + 20, g.rp + 20 + (g.rf - g.rp - 30) * (0.25 + 0.75 * n * n))} className="eb-fibre" />);
    }
  }
  const hair = Math.max(4, g.rf - 6 - (g.rText - 12) > 0 ? g.rText - 12 - (g.rf + 6) : 4);
  return (
    <g className="eb-chrome">
      <path d={circle(g, g.r1)} className="eb-track" />
      <path d={circle(g, g.r0)} className="eb-track" />
      <path d={circle(g, g.rp + 3)} className="eb-crystal" />
      {fibres}
      {ring}
      {!g.phone
        ? groups.map((gr) => {
            const mid = (gr.a + gr.b) / 2;
            const lower = Math.sin(mid) > 0.15;
            const a = gr.a - 0.6 * DEG;
            const b = Math.max(gr.b + 0.6 * DEG, gr.a + 24 * DEG);
            return (
              <g key={gr.id}>
                <path d={arc(g, g.r0 - 3, gr.a - 0.6 * DEG, gr.b + 0.6 * DEG)} className={`eb-bracket${gr.id === litGroup ? " is-lit" : ""}`} />
                {/* names read upright: clockwise above the middle, anticlockwise below it */}
                <path id={gr.id} d={lower ? arc(g, g.rText + 1, b, a) : arc(g, g.rText - 8, a, b)} fill="none" />
                <text className={`eb-group${gr.id === litGroup ? " is-lit" : ""}`}>
                  <textPath href={`#${gr.id}`} startOffset={lower ? "100%" : "0"} textAnchor={lower ? "end" : "start"}>
                    {gr.label}
                  </textPath>
                </text>
              </g>
            );
          })
        : null}
      {ticks.map((t) => (
        <g key={t.slug} className={`eb-tick${t.lit ? " is-lit" : ""}${t.focus ? " is-focus" : ""}`}>
          <path d={radial(g, t.th, t.groupStart ? g.r0 - 4 : g.r0, g.r1 + (t.groupStart ? 4 : 0))} className={t.groupStart ? "eb-tick__line eb-tick__line--major" : "eb-tick__line"} />
          {bars && t.degree
            ? Array.from({ length: t.degree }, (_, k) => {
                const th = t.th + (k - (t.degree - 1) / 2) * (g.phone ? 0.6 : 0.36) * DEG;
                return <path key={k} d={radial(g, th, g.rf + 6, g.rf + 6 + Math.min(hair, 2 + t.degree * 1.2) - (k % 2) * 1.5)} className="eb-bar" />;
              })
            : null}
          <Mark kind={t.kind} p={P(g, t.th, g.rf)} />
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
      return <circle cx={x} cy={y} r={3.4 * s} className="eb-mark eb-mark--fill" />;
    case "pattern":
      return <rect x={x - 2.9 * s} y={y - 2.9 * s} width={5.8 * s} height={5.8 * s} className="eb-mark eb-mark--fill" />;
    case "principle":
      return <circle cx={x} cy={y} r={3.2 * s} className="eb-mark eb-mark--ring" />;
    case "source":
      return <path d={`M${x} ${y - 4 * s} L${x + 4 * s} ${y} L${x} ${y + 4 * s} L${x - 4 * s} ${y} Z`} className="eb-mark eb-mark--fill" />;
    default:
      return <path d={`M${x - 2.8 * s} ${y - 2.8 * s} L${x + 2.8 * s} ${y + 2.8 * s} M${x + 2.8 * s} ${y - 2.8 * s} L${x - 2.8 * s} ${y + 2.8 * s}`} className="eb-mark eb-mark--cross" />;
  }
}

/** The pupil: round, the focused entry's picture, its kind, date, title and links. A link when it is not this page. */
export function Pupil({ g, node, kicker, sub, here, era, dil = 1, idleTitle, idleSub }: {
  g: Geo;
  node?: PNode;
  kicker?: string;
  sub?: string;
  here?: string;
  era: string;
  dil?: number;
  idleTitle: string;
  idleSub: string;
}) {
  const style: CSSProperties = { left: g.C[0] - g.rp, top: g.C[1] - g.rp, width: g.rp * 2, height: g.rp * 2, transform: `scale(${dil})` };
  const img = node?.image ?? `/eye/posters/${era}-wide.avif`;
  const body = (
    <>
      <span className="eb-pupil__img" style={{ backgroundImage: `url(${img})` }} aria-hidden />
      <span className="eb-pupil__text">
        <span className="eb-pupil__kick">{node ? kicker : "The whole map"}</span>
        <span className="eb-pupil__title">{node ? node.title : idleTitle}</span>
        <span className="eb-pupil__sub">{node ? sub : idleSub}</span>
      </span>
    </>
  );
  if (node && node.slug !== here) {
    return (
      <a href={node.href} className="eb-pupil" style={style} aria-label={`Open ${node.title}`}>
        {body}
      </a>
    );
  }
  return (
    <div className="eb-pupil" style={style} aria-current={node ? "page" : undefined}>
      {body}
    </div>
  );
}

/** A title set along its ray; a real link. Hidden titles stay in the tab order and show when focused. */
export function RayLabel({ g, th, node, here, lit, focus, tag, hidden, inward, fade, onPoint }: {
  g: Geo;
  th: number;
  /** Opacity for distance from a reading line, 0..1. */
  fade?: number;
  /** Titles run in towards the pupil instead of out from the dial. */
  inward?: boolean;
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
  const side = inward ? (left ? "r" : "l") : left ? "l" : "r";
  const cls = `eb-label eb-label--${side}${here ? " is-here" : ""}${lit ? " is-lit" : ""}${focus ? " is-focus" : ""}${hidden ? " is-hidden" : ""}`;
  const body = (
    <span className="eb-label__in">
      <span className="sr-only">{here ? "You are here: " : `${node.kindLabel}: `}</span>
      <span className="eb-label__title">{node.title}</span>
      <span className="eb-label__meta">{here ? "you are here" : tag ?? node.made}</span>
    </span>
  );
  const point = { onPointerEnter: () => onPoint(node.slug), onPointerLeave: () => onPoint(null) };
  return (
    <div className="eb-label-at" style={{ left: x, top: y, transform: `rotate(${left ? deg + 180 : deg}deg)`, opacity: fade }}>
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

/** Which titles have room: priority order first, then any that do not crowd a kept one. */
export function roomy(g: Geo, items: { i: number; th: number; p: number }[], px = 22) {
  const keep = new Set<number>();
  if (g.phone) return keep;
  const gap = px / g.RL;
  const kept: number[] = [];
  for (const it of [...items].sort((a, b) => a.p - b.p)) {
    if (kept.every((k) => {
      const d = Math.abs(((k - it.th + Math.PI * 3) % TAU) - Math.PI);
      return d >= gap;
    })) {
      kept.push(it.th);
      keep.add(it.i);
    }
  }
  return keep;
}
