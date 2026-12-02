"use client";

/**
 * The parts of the lineage dial: its size, the furniture (track, ticks, kind
 * names, iris ring), a mark per kind, the pupil and the titles on their rays.
 *
 * Radial bands, outside in: titles · track · kind names · kind marks (rf) ·
 * links · iris ring · pupil.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Kind, MakingNode } from "@/lib/content/making";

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

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const f = (v: number) => Math.round(v * 10) / 10;
/** The shortest signed turn, in −π..π. */
export const wrap = (d: number) => ((((d + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

/** Sizes the dial to its column and to the height seen between the lids (Hvis). A phone gets a dial as wide as the screen, without titles. */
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

/** Arc from angle a to b (b may be below a), the short way. */
function arc(g: Geo, r: number, a: number, b: number) {
  const p = P(g, a, r);
  const q = P(g, b, r);
  return `M${f(p[0])} ${f(p[1])} A${f(r)} ${f(r)} 0 ${Math.abs(b - a) > Math.PI ? 1 : 0} ${b > a ? 1 : 0} ${f(q[0])} ${f(q[1])}`;
}
function radial(g: Geo, th: number, r0: number, r1: number) {
  const a = P(g, th, r0);
  const b = P(g, th, r1);
  return `M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}`;
}
const circle = (g: Geo, r: number) => `M${f(g.C[0] - r)} ${f(g.C[1])} a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0 a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`;

export interface Tick {
  slug: string;
  th: number;
  kind: Kind;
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

/** Track, one tick and mark per entry, kind names on their brackets, and the iris ring. */
export function Chrome({ g, ticks, groups, litGroup }: { g: Geo; ticks: Tick[]; groups: GroupArc[]; litGroup?: string }) {
  const ring: ReactNode[] = [];
  const step = g.phone ? 3 : 2;
  for (let d = 0; d < 360; d += step) {
    const th = d * DEG;
    ring.push(<path key={d} d={radial(g, th, g.rp + 6, g.rp + (d % 30 === 0 ? 18 : d % 10 === 0 ? 14 : 10))} className={d % 30 === 0 ? "ld-iris ld-iris--major" : "ld-iris"} />);
  }
  return (
    <g>
      <path d={circle(g, g.r1)} className="ld-track" />
      <path d={circle(g, g.r0)} className="ld-track" />
      <path d={circle(g, g.rp + 3)} className="ld-crystal" />
      {ring}
      {!g.phone
        ? groups.map((gr) => {
            const mid = (gr.a + gr.b) / 2;
            const lower = Math.sin(mid) > 0.15;
            const a = gr.a - 0.6 * DEG;
            const b = Math.max(gr.b + 0.6 * DEG, gr.a + 24 * DEG);
            const lit = gr.id === litGroup ? " is-lit" : "";
            return (
              <g key={gr.id}>
                <path d={arc(g, g.r0 - 3, gr.a - 0.6 * DEG, gr.b + 0.6 * DEG)} className={`ld-bracket${lit}`} />
                {/* names read upright: clockwise above the middle, anticlockwise below it */}
                <path id={gr.id} d={lower ? arc(g, g.rText + 1, b, a) : arc(g, g.rText - 8, a, b)} fill="none" />
                <text className={`ld-group${lit}`}>
                  <textPath href={`#${gr.id}`} startOffset={lower ? "100%" : "0"} textAnchor={lower ? "end" : "start"}>
                    {gr.label}
                  </textPath>
                </text>
              </g>
            );
          })
        : null}
      {ticks.map((t) => (
        <g key={t.slug} className={`ld-tick${t.lit ? " is-lit" : ""}${t.focus ? " is-focus" : ""}`}>
          <path d={radial(g, t.th, t.groupStart ? g.r0 - 4 : g.r0, g.r1 + (t.groupStart ? 4 : 0))} className={t.groupStart ? "ld-tick__line ld-tick__line--major" : "ld-tick__line"} />
          <Mark kind={t.kind} p={P(g, t.th, g.rf)} />
        </g>
      ))}
    </g>
  );
}

function Mark({ kind, p }: { kind: Kind; p: [number, number] }) {
  const [x, y] = p;
  switch (kind) {
    case "interface":
      return <circle cx={x} cy={y} r={3.4} className="ld-mark ld-mark--fill" />;
    case "pattern":
      return <rect x={x - 2.9} y={y - 2.9} width={5.8} height={5.8} className="ld-mark ld-mark--fill" />;
    case "principle":
      return <circle cx={x} cy={y} r={3.2} className="ld-mark ld-mark--ring" />;
    case "source":
      return <path d={`M${x} ${y - 4} L${x + 4} ${y} L${x} ${y + 4} L${x - 4} ${y} Z`} className="ld-mark ld-mark--fill" />;
    default:
      return <path d={`M${x - 2.8} ${y - 2.8} L${x + 2.8} ${y + 2.8} M${x + 2.8} ${y - 2.8} L${x - 2.8} ${y + 2.8}`} className="ld-mark ld-mark--cross" />;
  }
}

/** The pupil: round, the focused entry's picture, its kind, date, title and links. A link when it is not this page. */
export function Pupil({ g, node, kicker, sub, here, era, idleTitle, idleSub }: {
  g: Geo;
  node?: MakingNode;
  kicker?: string;
  sub?: string;
  here?: string;
  era: string;
  idleTitle: string;
  idleSub: string;
}) {
  const style = { left: g.C[0] - g.rp, top: g.C[1] - g.rp, width: g.rp * 2, height: g.rp * 2 };
  const img = node?.image ?? `/eye/posters/${era}-wide.avif`;
  const body = (
    <>
      <span className="ld-pupil__img" style={{ backgroundImage: `url(${img})` }} aria-hidden />
      <span className="ld-pupil__text">
        <span className="ld-pupil__kick">{node ? kicker : "The whole map"}</span>
        <span className="ld-pupil__title">{node ? node.title : idleTitle}</span>
        <span className="ld-pupil__sub">{node ? sub : idleSub}</span>
      </span>
    </>
  );
  if (node && node.slug !== here) {
    return (
      <a href={node.href} className="ld-pupil" style={style} aria-label={`Open ${node.title}`}>
        {body}
      </a>
    );
  }
  return (
    <div className="ld-pupil" style={style} aria-current={node ? "page" : undefined}>
      {body}
    </div>
  );
}

/** A title set along its ray; a real link. Hidden titles stay in the tab order and show when focused. */
export function RayLabel({ g, th, node, here, lit, focus, tag, hidden, fade, onPoint }: {
  g: Geo;
  th: number;
  node: MakingNode;
  here?: boolean;
  lit?: boolean;
  focus?: boolean;
  tag?: string;
  hidden?: boolean;
  /** Opacity for distance from the reading line, 0..1. */
  fade?: number;
  onPoint: (slug: string | null) => void;
}) {
  const [x, y] = P(g, th, g.RL + 2);
  const deg = (th * 180) / Math.PI;
  const left = Math.cos(th) < -1e-6;
  const cls = `ld-label ld-label--${left ? "l" : "r"}${here ? " is-here" : ""}${lit ? " is-lit" : ""}${focus ? " is-focus" : ""}${hidden ? " is-hidden" : ""}`;
  const body = (
    <span className="ld-label__in">
      <span className="sr-only">{here ? "You are here: " : `${node.kindLabel}: `}</span>
      <span className="ld-label__title">{node.title}</span>
      <span className="ld-label__meta">{here ? "you are here" : tag ?? node.made}</span>
    </span>
  );
  const point = { onPointerEnter: () => onPoint(node.slug), onPointerLeave: () => onPoint(null) };
  return (
    <div className="ld-label-at" style={{ left: x, top: y, transform: `rotate(${left ? deg + 180 : deg}deg)`, opacity: fade }}>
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

/** On a phone the titles are not drawn; every entry is still a link for screen readers. */
export function HiddenList({ nodes }: { nodes: MakingNode[] }) {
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

/**
 * Pointing with intent: the first title waits 60 ms, so a pointer crossing the
 * dial does not flash every connection; moving between titles is instant; and
 * leaving waits 280 ms, so the trip across a gap does not drop the trace.
 */
export function useIntent() {
  const [hover, setHover] = useState<string | null>(null);
  const enter = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leave = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cur = useRef<string | null>(null);
  const point = useCallback((slug: string | null) => {
    if (slug) {
      if (leave.current) clearTimeout(leave.current);
      leave.current = null;
      if (cur.current) {
        cur.current = slug;
        setHover(slug);
        return;
      }
      if (enter.current) clearTimeout(enter.current);
      enter.current = setTimeout(() => {
        cur.current = slug;
        setHover(slug);
      }, 60);
      return;
    }
    if (enter.current) clearTimeout(enter.current);
    enter.current = null;
    if (leave.current) return;
    leave.current = setTimeout(() => {
      leave.current = null;
      cur.current = null;
      setHover(null);
    }, 280);
  }, []);
  useEffect(
    () => () => {
      if (enter.current) clearTimeout(enter.current);
      if (leave.current) clearTimeout(leave.current);
    },
    [],
  );
  return { hover, point };
}
