"use client";

/**
 * Direction B, Bezel. The entries sit on a rotating bezel, a tape that runs
 * round the dial past the index at twelve o'clock. Turn it (drag the dial,
 * swipe sideways, the arrow keys, or the two crown buttons) and the entry at
 * the index takes focus: its picture fills the pupil and one watch hand
 * points from the pupil to each entry it is linked to, the hand's shape
 * telling the kind of link. Links to entries off the visible half wait at the
 * two ends of the flat edge as counts; press one to turn to it. The tape can
 * be any length, so a thousand entries cost no more than seventeen.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import type { PEdge, PNode, Rel } from "../model";
import { order, relSummary, relWord, type TrailMap } from "./data";
import { Baseline, Chrome, HiddenList, P, Pupil, RayLabel, clamp, f, geo, polarOf, useWidth, type GroupArc, type Tick } from "./kit";

const DEG = Math.PI / 180;
const LO = 183;
const HI = 357;

function hand(g: ReturnType<typeof geo>, th: number, r0: number, r1: number, rel: Rel, main = false) {
  const nx = -Math.sin(th);
  const ny = Math.cos(th);
  const at = (r: number, w: number): [number, number] => {
    const p = P(g, th, r);
    return [p[0] + nx * w, p[1] + ny * w];
  };
  const w0 = main ? 3.4 : 2.4;
  const w1 = main ? 1.6 : 1;
  const poly = (pts: [number, number][]) => `M${pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(" L")} Z`;
  switch (rel) {
    case "uses": {
      // leaf
      const m = r0 + (r1 - r0) * 0.55;
      const a = at(r0, 0);
      const b = at(r1, 0);
      const c1 = at(m, w0 * 1.8);
      const c2 = at(m, -w0 * 1.8);
      return { d: `M${f(a[0])} ${f(a[1])} Q${f(c1[0])} ${f(c1[1])} ${f(b[0])} ${f(b[1])} Q${f(c2[0])} ${f(c2[1])} ${f(a[0])} ${f(a[1])} Z`, fill: false };
    }
    case "obeys":
      // skeleton
      return { d: poly([at(r0, w0), at(r1, w1), at(r1, -w1), at(r0, -w0)]), fill: false };
    case "through": {
      // arrow
      const s = at(r0, 0.6);
      const s2 = at(r1 - 9, 0.6);
      const s3 = at(r1 - 9, -0.6);
      const s4 = at(r0, -0.6);
      return { d: `${poly([s, s2, s3, s4])} ${poly([at(r1 - 10, 3.6), at(r1, 0), at(r1 - 10, -3.6)])}`, fill: true };
    }
    case "cut": {
      // broken baton
      const m = r0 + (r1 - r0) * 0.58;
      return { d: `${poly([at(r0, w0), at(m - 5, w0 * 0.8), at(m - 5, -w0 * 0.8), at(r0, -w0)])} ${poly([at(m + 3, w0 * 0.7), at(r1, w1), at(r1, -w1), at(m + 3, -w0 * 0.7)])}`, fill: true };
    }
    default:
      // baton
      return { d: poly([at(r0, w0), at(r1, w1), at(r1, -w1), at(r0, -w0)]), fill: true };
  }
}

export function Bezel({ nodes, edges, here, era, trail }: { nodes: PNode[]; edges: PEdge[]; here?: string; era: string; trail: TrailMap }) {
  const [ref, W] = useWidth();
  const ord = useMemo(() => order(nodes), [nodes]);
  const N = ord.list.length;
  const start = here ? (ord.index.get(here) ?? 0) : 0;
  const [pos, setPos] = useState(start);
  const [hover, setHover] = useState<string | null>(null);
  const anim = useRef<number | null>(null);
  const drag = useRef<{ a: number; p: number; moved: boolean } | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const posRef = useRef(pos);
  posRef.current = pos;

  const degree = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of edges) {
      m.set(e.from, (m.get(e.from) ?? 0) + 1);
      m.set(e.to, (m.get(e.to) ?? 0) + 1);
    }
    return m;
  }, [edges]);

  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const turnTo = (target: number) => {
    const to = clamp(Math.round(target), 0, N - 1);
    if (anim.current) cancelAnimationFrame(anim.current);
    const from = posRef.current;
    if (reduce || Math.abs(to - from) < 0.001) {
      setPos(to);
      return;
    }
    const t0 = performance.now();
    const dur = clamp(180 + Math.abs(to - from) * 30, 200, 520);
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      setPos(from + (to - from) * e);
      if (k < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };
  useEffect(() => () => {
    if (anim.current) cancelAnimationFrame(anim.current);
  }, []);

  const g = W ? geo(W) : null;
  const s = clamp(166 / Math.max(N - 1, 1), g?.phone ? 9 : 6.5, 13);
  const thDeg = (i: number) => 270 + (i - pos) * s;
  const vis = (i: number) => {
    const d = thDeg(i);
    return d >= LO && d <= HI;
  };
  const atIndex = clamp(Math.round(pos), 0, N - 1);
  const focus = hover ?? ord.list[atIndex]?.slug ?? null;

  const links = useMemo(() => (focus ? edges.filter((e) => e.from === focus || e.to === focus) : []), [edges, focus]);
  const near = useMemo(() => new Set(links.map((e) => (e.from === focus ? e.to : e.from))), [links, focus]);

  if (!g) return <figure ref={ref} className="dl" style={{ minHeight: 480 }} />;

  const ticks: Tick[] = [];
  ord.list.forEach((n, i) => {
    if (!vis(i)) return;
    ticks.push({ slug: n.slug, th: thDeg(i) * DEG, kind: n.kind, degree: degree.get(n.slug) ?? 0, lit: near.has(n.slug), focus: n.slug === focus, groupStart: ord.groups.some((gr) => gr.from === i) });
  });
  const groups: GroupArc[] = ord.groups
    .map((gr) => ({ id: `bez-${gr.kind}`, label: `${gr.label} ${gr.to - gr.from + 1}`, a: clamp(thDeg(gr.from), LO, HI) * DEG, b: clamp(thDeg(gr.to), LO, HI) * DEG }))
    .filter((gr) => gr.b - gr.a > 1.5 * DEG);

  const fi = focus ? ord.index.get(focus)! : -1;
  const left = links.filter((e) => ord.index.get(e.from === focus ? e.to : e.from)! < fi && !vis(ord.index.get(e.from === focus ? e.to : e.from)!));
  const right = links.filter((e) => ord.index.get(e.from === focus ? e.to : e.from)! > fi && !vis(ord.index.get(e.from === focus ? e.to : e.from)!));
  const nearestHidden = (list: PEdge[], dir: -1 | 1) => {
    const idx = list.map((e) => ord.index.get(e.from === focus ? e.to : e.from)!);
    return dir < 0 ? Math.max(...idx) : Math.min(...idx);
  };

  const rH0 = g.rp + 20;
  const rH1 = g.rf - 8;
  const hands = links
    .map((e) => {
      const other = e.from === focus ? e.to : e.from;
      const i = ord.index.get(other)!;
      if (!vis(i)) return null;
      const th = thDeg(i) * DEG;
      const h = hand(g, th, rH0, rH1, e.rel);
      const inward = e.from === focus; // the signal comes from the source into the focus
      const a = P(g, th, inward ? rH1 : rH0);
      const b = P(g, th, inward ? rH0 : rH1);
      return { key: `${e.from}>${e.to}>${e.rel}`, h, rel: e.rel, line: `M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}` };
    })
    .filter(Boolean) as { key: string; h: { d: string; fill: boolean }; rel: Rel; line: string }[];
  const mainTh = fi >= 0 && vis(fi) ? thDeg(fi) * DEG : 270 * DEG;
  const main = hand(g, mainTh, rH0 - 6, g.r0 - 2, "from", true);

  const angleAt = (ev: { clientX: number; clientY: number }, el: HTMLElement) => {
    const box = el.getBoundingClientRect();
    return polarOf(g, ev.clientX - box.left, ev.clientY - box.top);
  };

  const marker = [P(g, 270 * DEG, g.r1 + 10), P(g, 268.4 * DEG, g.r1 + 18), P(g, 271.6 * DEG, g.r1 + 18)];
  const fn = focus ? nodes.find((n) => n.slug === focus) : undefined;
  const rel = fn && here && fn.slug !== here ? relWord(edges, here, fn.slug) : undefined;

  return (
    <figure ref={ref} className={`dl dl--bezel${g.phone ? " dl--phone" : ""} has-focus`}>
      <div
        className="dl-stage"
        style={{ height: g.H, touchAction: "pan-y" }}
        tabIndex={0}
        role="slider"
        aria-label="Turn the dial to choose an entry"
        aria-valuemin={1}
        aria-valuemax={N}
        aria-valuenow={atIndex + 1}
        aria-valuetext={ord.list[atIndex]?.title}
        onKeyDown={(ev) => {
          if (ev.target !== ev.currentTarget) return;
          if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") turnTo(posRef.current - 1);
          else if (ev.key === "ArrowRight" || ev.key === "ArrowUp") turnTo(posRef.current + 1);
          else if (ev.key === "Home") turnTo(0);
          else if (ev.key === "End") turnTo(N - 1);
          else return;
          ev.preventDefault();
        }}
        onWheel={(ev) => {
          const dx = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : ev.shiftKey ? ev.deltaY : 0;
          if (!dx) return;
          if (anim.current) cancelAnimationFrame(anim.current);
          setPos((p) => clamp(p + dx / 45, 0, N - 1));
          if (settle.current) clearTimeout(settle.current);
          settle.current = setTimeout(() => turnTo(posRef.current), 140);
        }}
        onPointerDown={(ev) => {
          if ((ev.target as HTMLElement).closest("a,button")) return;
          const { th, r } = angleAt(ev, ev.currentTarget);
          if (r < g.rp * 0.6) return;
          if (anim.current) cancelAnimationFrame(anim.current);
          drag.current = { a: th, p: posRef.current, moved: false };
          ev.currentTarget.setPointerCapture(ev.pointerId);
        }}
        onPointerMove={(ev) => {
          const { th, r } = angleAt(ev, ev.currentTarget);
          if (drag.current) {
            const d = ((th - drag.current.a) * 180) / Math.PI;
            if (Math.abs(d) > 1.5) drag.current.moved = true;
            setHover(null);
            setPos(clamp(drag.current.p - d / s, -0.4, N - 0.6));
            return;
          }
          if (ev.pointerType !== "mouse" || r < g.rp || r > g.RL + g.LBL || th < Math.PI) return;
          let best = -1;
          let bd = Infinity;
          for (let i = 0; i < N; i++) {
            if (!vis(i)) continue;
            const dd = Math.abs(thDeg(i) * DEG - th);
            if (dd < bd) {
              bd = dd;
              best = i;
            }
          }
          setHover(best >= 0 && best !== atIndex ? ord.list[best].slug : null);
        }}
        onPointerUp={(ev) => {
          const d = drag.current;
          drag.current = null;
          if (!d) return;
          if (!d.moved) {
            // a tap turns the tapped entry to the index
            const { th } = angleAt(ev, ev.currentTarget);
            turnTo(posRef.current + ((th * 180) / Math.PI - 270) / s);
          } else turnTo(posRef.current);
        }}
        onPointerLeave={(ev) => {
          if (ev.pointerType === "mouse" && !drag.current) setHover(null);
        }}
      >
        <svg className="dl-svg" width={g.W} height={g.H} viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden>
          <Chrome g={g} ticks={ticks} groups={groups} />
          <path d={`M${marker.map((p) => `${f(p[0])} ${f(p[1])}`).join(" L")} Z`} className="dl-index" />
          <g className="dl-hands">
            {hands.map((h) => (
              <g key={h.key} className={`dl-hand dl-rel--${h.rel}`}>
                <path d={h.h.d} className={h.h.fill ? "dl-hand__fill" : "dl-hand__line"} />
                <path d={h.line} pathLength={1} className="dl-pulse" />
              </g>
            ))}
            <path d={main.d} className="dl-hand__main" />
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
                  tag={near.has(n.slug) ? relWord(edges, focus!, n.slug) : undefined}
                  onPoint={(sl) => setHover(sl && sl !== ord.list[atIndex]?.slug ? sl : null)}
                />
              ) : null,
            )
          : null}
        <Baseline g={g} trail={trail} here={here}>
          <span className="dl-crown">
            <button type="button" className="dl-crown__btn" aria-label="Turn back one entry" onClick={() => turnTo(posRef.current - 1)} disabled={atIndex <= 0}>
              ‹
            </button>
            <span className="dl-crown__n">
              {String(atIndex + 1).padStart(2, "0")} / {String(N).padStart(2, "0")}
            </span>
            <button type="button" className="dl-crown__btn" aria-label="Turn forward one entry" onClick={() => turnTo(posRef.current + 1)} disabled={atIndex >= N - 1}>
              ›
            </button>
          </span>
        </Baseline>
        {left.length ? (
          <button type="button" className="dl-off dl-off--l" style={{ left: g.C[0] - g.r0 + 6, top: g.C[1] - 26 }} onClick={() => turnTo(nearestHidden(left, -1))}>
            ‹ {left.length} more {left.length === 1 ? "link" : "links"}
          </button>
        ) : null}
        {right.length ? (
          <button type="button" className="dl-off dl-off--r" style={{ left: g.C[0] + g.r0 - 6, top: g.C[1] - 26 }} onClick={() => turnTo(nearestHidden(right, 1))}>
            {right.length} more {right.length === 1 ? "link" : "links"} ›
          </button>
        ) : null}
      </div>
      {g.phone ? <HiddenList nodes={ord.list} /> : null}
    </figure>
  );
}
