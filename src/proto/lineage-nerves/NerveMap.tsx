"use client";

/**
 * Throwaway (/proto/lineage-nerves): the renderer the three directions share.
 * A direction lays out a Drawing for a width; this draws its fibres in SVG,
 * puts every entry on top as a real link, and runs the signal: pointing at or
 * focusing an entry lights every fibre it touches and sends a pulse along each
 * one in the direction its signal flows. With reduced motion the pulse is not
 * drawn and the lit fibres simply stay bright.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { PNode, Rel, Scope } from "./model";
import { RELS } from "./model";

export interface Wire {
  key: string;
  d: string;
  /** Signal source and target. */
  a: string;
  b: string;
  rel: Rel;
  /** main: to or from the entry; lateral: between two neighbours; own: a node's fibre into the disc (hub). */
  tier: "main" | "lateral" | "own";
  vessel?: boolean;
}
export interface Spot {
  slug: string;
  x: number;
  y: number;
  shape?: "dot" | "hollow" | "bar" | "bouton";
  num?: number;
  /** Angle of a bar mark, degrees. */
  angle?: number;
}
export interface Lbl {
  slug: string;
  node: PNode;
  x: number;
  y: number;
  w: number;
  align: "left" | "right" | "center";
  kicker?: string;
  here?: boolean;
  num?: number;
  /** Let the title run to two lines. */
  wrap?: boolean;
  /** Read out before the title by screen readers: how it relates. */
  sr: string;
}
export interface Head {
  x: number;
  y: number;
  text: string;
  align: "left" | "right" | "center";
  rel?: Rel;
  w?: number;
}
export interface Note {
  x: number;
  y: number;
  w: number;
  text: string;
  align: "left" | "right" | "center";
}
export interface Drawing {
  w: number;
  h: number;
  wires: Wire[];
  spots: Spot[];
  labels: Lbl[];
  heads?: Head[];
  notes?: Note[];
  /** Quiet lines that never light: leaders from a spot to its label, severed remnants. */
  leaders?: { key: string; d: string; slug?: string; cls?: string }[];
  /** The anatomy, drawn under the fibres. */
  under?: ReactNode;
  /** Parts that answer the signal (pupil, soma), drawn over the fibres. */
  over?: (s: Signal) => ReactNode;
}
export interface Signal {
  active: string | null;
  /** Where the active entry sits relative to the one the map belongs to. */
  dir: "up" | "down" | "here" | "hub" | null;
}

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.round(el.getBoundingClientRect().width)));
    ro.observe(el);
    setW(Math.round(el.getBoundingClientRect().width));
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export const DASH: Record<Rel, string | undefined> = {
  from: undefined,
  uses: "6 3",
  obeys: "1.4 3",
  through: "9 3 1.4 3",
  cut: undefined,
};

export function RelSample({ rel, w = 26 }: { rel: Rel; w?: number }) {
  return (
    <svg width={w} height="8" viewBox={`0 0 ${w} 8`} aria-hidden className="nv-sample">
      {rel === "cut" ? (
        <>
          <path d={`M0 4 H${w * 0.45}`} />
          <path d={`M${w * 0.45} 1 V7`} />
          <path d={`M${w * 0.62} 4 H${w}`} strokeDasharray="1 3" opacity={0.6} />
        </>
      ) : (
        <path d={`M0 4 H${w}`} strokeDasharray={DASH[rel]} />
      )}
    </svg>
  );
}

export function NerveMap({ scope, layout, caption, className }: {
  scope: Scope;
  layout: (scope: Scope, w: number) => Drawing;
  caption: ReactNode;
  className?: string;
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const drawing = useMemo(() => (w ? layout(scope, w) : null), [scope, w, layout]);
  const [active, setActive] = useState<string | null>(null);

  const near = useMemo(() => {
    if (!active || !drawing) return null;
    const s = new Set<string>([active]);
    const wires = new Set<string>();
    for (const x of drawing.wires) {
      if (x.a === active || x.b === active || (active === scope.here?.slug && x.tier === "main")) {
        wires.add(x.key);
        s.add(x.a);
        s.add(x.b);
      }
    }
    return { nodes: s, wires };
  }, [active, drawing, scope.here]);

  const dirOf = (slug: string | null): Signal["dir"] => {
    if (!slug) return null;
    if (scope.mode === "hub") return "hub";
    if (slug === scope.here?.slug) return "here";
    const g = scope.groups.find((g) => g.members.some((m) => m.slug === slug));
    return g ? (g.dir as "up" | "down") : null;
  };
  const sig: Signal = { active, dir: dirOf(active) };
  const activeNode = active ? scope.bySlug.get(active) : undefined;
  const activeGroup = active ? scope.groups.find((g) => g.members.some((m) => m.slug === active)) : undefined;

  return (
    <figure className={`nv ${className ?? ""}${active ? " is-active" : ""}`}>
      <div ref={ref} className="nv-stage" style={{ height: drawing?.h ?? 480 }}>
        {drawing ? (
          <>
            <svg className="nv-svg" width={drawing.w} height={drawing.h} viewBox={`0 0 ${drawing.w} ${drawing.h}`} aria-hidden>
              <g className="nv-under">{drawing.under}</g>
              <g className="nv-leaders">
                {drawing.leaders?.map((l) => (
                  <path key={l.key} d={l.d} className={`nv-leader ${l.cls ?? ""}${l.slug && near?.nodes.has(l.slug) ? " is-lit" : ""}`} />
                ))}
              </g>
              <g className="nv-wires">
                {drawing.wires.map((x) => {
                  const lit = near?.wires.has(x.key);
                  const cls = `nv-wire nv-wire--${x.tier} nv-rel--${x.rel}${x.vessel ? " nv-wire--vessel" : ""}${lit ? " is-lit" : ""}`;
                  return (
                    <g key={x.key} className={cls}>
                      {x.vessel ? <path d={x.d} className="nv-wire__tube" /> : null}
                      <path d={x.d} strokeDasharray={x.vessel ? undefined : DASH[x.rel]} className="nv-wire__line" />
                    </g>
                  );
                })}
              </g>
              <g className="nv-pulses">
                {drawing.wires
                  .filter((x) => near?.wires.has(x.key))
                  .map((x, i) => (
                    <path
                      key={`p-${x.key}-${active}`}
                      d={x.d}
                      pathLength={1}
                      className="nv-pulse"
                      style={{ animationDelay: `${x.tier === "lateral" ? 260 : (i % 4) * 40}ms` }}
                    />
                  ))}
              </g>
              <g className="nv-spots">
                {drawing.spots.map((s) => {
                  const lit = near?.nodes.has(s.slug);
                  const cls = `nv-spot nv-spot--${s.shape ?? "dot"}${lit ? " is-lit" : ""}`;
                  return (
                    <g key={`s-${s.slug}`} className={cls} transform={`translate(${s.x} ${s.y})`}>
                      {s.shape === "bar" ? (
                        <path d="M0 -5 V5" transform={`rotate(${s.angle ?? 0})`} />
                      ) : s.shape === "bouton" ? (
                        <circle r={4.5} />
                      ) : (
                        <circle r={s.shape === "hollow" ? 3.4 : 3} />
                      )}
                      {s.num ? (
                        <text x={6} y={-5} className="nv-num">
                          {s.num}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </g>
              <g className="nv-over">{drawing.over?.(sig)}</g>
            </svg>
            {drawing.heads?.map((h, i) => (
              <p
                key={`h-${i}`}
                className="nv-head"
                data-align={h.align}
                style={{ left: h.x, top: h.y, width: h.w }}
              >
                {h.rel ? <RelSample rel={h.rel} /> : null}
                <span>{h.text}</span>
              </p>
            ))}
            {drawing.notes?.map((n, i) => (
              <p key={`n-${i}`} className="nv-note" data-align={n.align} style={{ left: n.x, top: n.y, width: n.w }}>
                {n.text}
              </p>
            ))}
            {drawing.labels.map((l) => {
              const lit = near?.nodes.has(l.slug);
              const body = (
                <>
                  {l.here && l.node.image ? <span className="nv-label__img" style={{ backgroundImage: `url(${l.node.image})` }} aria-hidden /> : null}
                  <span className="nv-label__text">
                    {l.here ? <span className="nv-label__kick">You are here</span> : l.kicker ? <span className="nv-label__kick" aria-hidden>{l.kicker}</span> : null}
                    <span className="nv-label__title">
                      {l.num ? <span className="nv-label__num" aria-hidden>{l.num}</span> : null}
                      <span className="sr-only">{l.sr}</span>
                      {l.node.title}
                    </span>
                    <span className="nv-label__date">{l.node.made}</span>
                  </span>
                </>
              );
              const style = { left: l.x, top: l.y, width: l.w };
              const cls = `nv-label${l.wrap || l.here ? " nv-label--wrap" : ""}${l.here ? " nv-label--here" : ""}${lit ? " is-lit" : ""}${l.slug === active ? " is-active" : ""}`;
              const point = {
                onPointerEnter: () => setActive(l.slug),
                onPointerLeave: () => setActive((a) => (a === l.slug ? null : a)),
              };
              if (l.here) {
                return (
                  <div key={`l-${l.slug}`} className={cls} data-align={l.align} style={style} aria-current="page" {...point}>
                    {body}
                  </div>
                );
              }
              return (
                <a
                  key={`l-${l.slug}`}
                  href={l.node.href}
                  className={cls}
                  data-align={l.align}
                  style={style}
                  {...point}
                  onFocus={() => setActive(l.slug)}
                  onBlur={() => setActive((a) => (a === l.slug ? null : a))}
                >
                  {body}
                </a>
              );
            })}
          </>
        ) : null}
      </div>
      <div className="nv-readout" aria-live="polite">
        {activeNode ? (
          <>
            {activeNode.image ? <span className="nv-readout__img" style={{ backgroundImage: `url(${activeNode.image})` }} aria-hidden /> : null}
            <span className="nv-readout__text">
              <span className="nv-readout__kick">
                {activeGroup ? (scope.mode === "hub" ? activeNode.kindLabel : activeGroup.label) : "You are here"} · {activeNode.made}
              </span>
              <span className="nv-readout__title">{activeNode.title}</span>
              <span className="nv-readout__tldr">{activeNode.tldr}</span>
            </span>
          </>
        ) : (
          <span className="nv-readout__hint">{caption}</span>
        )}
      </div>
      <figcaption className="nv-legend">
        {(["from", "uses", "obeys", "through", "cut"] as Rel[])
          .filter((r) => drawing?.wires.some((x) => x.rel === r && x.tier !== "own") || scope.groups.some((g) => g.rel === r && g.dir !== "hub"))
          .map((r) => (
            <span key={r} className="nv-legend__item">
              <RelSample rel={r} />
              {RELS[r].out}
            </span>
          ))}
      </figcaption>
    </figure>
  );
}

/** Tiny anatomical label, the plate's own notation. */
export function Anat({ x, y, children, anchor = "start" }: { x: number; y: number; children: ReactNode; anchor?: "start" | "middle" | "end" }) {
  return (
    <text x={x} y={y} className="nv-anat" textAnchor={anchor}>
      {children}
    </text>
  );
}
