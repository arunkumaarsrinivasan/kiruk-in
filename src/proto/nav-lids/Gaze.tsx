"use client";

/**
 * PROTO nav-lids · Gaze. The lively one: the lids are soft, and they answer
 * where you look.
 *
 * Both lids follow the pointer a little, as lids follow a gaze. Come near one
 * and it swells toward you, the way a closed lid shows the eye moving under
 * it; whatever rides the swell comes up in size and brightness, and a glint
 * runs along the lid's wet edge with you. On the lower lid the nearest year is
 * always the one in hand: a click anywhere on the lid travels to it. A press
 * dimples the lid where it lands, and the blink closes from there.
 */

import { useEffect, useRef, useState } from "react";
import { clamp, down, edgePath, fillPath, fitLid, gauss, mixLid, parab, PHONE, smooth, Spring, up, useLids, useMedia, type Lid, type Tune } from "./kit";
import { AllEras, Caption, Trail } from "./parts";
import { eraLabel, LINKS, rulerStops, yearTicks, type Site } from "./site";

const REST: { top: Lid; bottom: Lid } = { top: { edge: 72, mid: 12 }, bottom: { edge: 60, mid: 30 } };
const WIDE: { top: Lid; bottom: Lid } = { top: { edge: 34, mid: 4 }, bottom: { edge: 24, mid: 4 } };
/** How far the lids rest open while the pointer is away from them, and from how far they notice it. */
const RELAX = { top: 8, bottom: 6 };
const REACH = 130;
/** The soft edge: three strokes of the lid's own colour, wider and fainter. */
const FEATHER = [
  { width: 5, alpha: 0.5 },
  { width: 13, alpha: 0.26 },
  { width: 26, alpha: 0.12 },
];

export function Gaze({ site, tune }: { site: Site; tune: Tune }) {
  const root = useRef<HTMLDivElement>(null);
  const P = useRef<Record<string, SVGElement | null>>({});
  const set = (k: string) => (el: SVGElement | null) => {
    P.current[k] = el;
  };
  const [hoverId, setHoverId] = useState<string | null>(null);
  const big = useMedia(site.win, "(min-width: 900px)");

  const st = useRef({
    bx: new Spring(0, 420, 38, 0.05),
    aT: new Spring(0, 230, 27),
    aB: new Spring(0, 230, 27),
    fy: new Spring(0, 90, 19),
    near: null as string | null,
    focus: null as { side: "top" | "bottom"; cx: number } | null,
  }).current;

  const rest = (w: number) => ({ top: fitLid(REST.top, PHONE.top, w), bottom: fitLid(REST.bottom, PHONE.bottom, w) });

  const core = useLids(root, {
    site,
    tune,
    rest,
    shape(c) {
      const k = c.wide.x;
      const open = 1 - k;
      const now = rest(c.w);
      const t = parab(mixLid(now.top, WIDE.top, k), c.w);
      const b = parab(mixLid(now.bottom, WIDE.bottom, k), c.w);
      const { amp, width, follow } = tune.v;
      const bx = st.bx.x;
      const aT = st.aT.x * open;
      const aB = st.aB.x * open;
      // looking down lowers both lids, looking up lifts both
      const f = follow * st.fy.x * open;
      return {
        top: (x) => Math.max(2, t(x) - RELAX.top * (open - aT) + f + amp * aT * gauss(x - bx, width)),
        bottom: (x) => Math.max(2, b(x) - RELAX.bottom * (open - aB) - f + amp * aB * gauss(x - bx, width)),
      };
    },
    step(c, dt) {
      const { w, h } = c;
      const live = c.fine && c.inside && !c.reduce;
      let aT = 0;
      let aB = 0;
      if (st.focus) {
        // a key has no travel to it: the swell is simply there, under what is focused
        st.bx.jump(st.focus.cx);
        if (st.focus.side === "top") aT = 1;
        else aB = 1;
      } else if (live) {
        st.bx.set(c.px);
        const now = rest(w);
        aT = smooth(1 - (c.py - parab(now.top, w)(c.px)) / REACH);
        aB = smooth(1 - (h - parab(now.bottom, w)(c.px) - c.py) / REACH);
      }
      st.aT.set(aT);
      st.aB.set(aB);
      st.fy.set(live && !st.focus ? clamp((c.py / h - 0.5) * 2, -1, 1) : 0);
      if (c.reduce) for (const s of [st.aT, st.aB, st.fy]) s.jump(s.to);

      let moving = false;
      for (const s of [st.bx, st.aT, st.aB, st.fy]) if (s.step(dt)) moving = true;

      // what rides the swell comes up with it; the nearest year on the lower lid is the one in hand
      const open = 1 - c.wide.x;
      let near: string | null = null;
      let best = Infinity;
      for (const r of c.riders) {
        const g = (r.side === "top" ? st.aT.x : st.aB.x) * open * gauss(r.cx - st.bx.x, tune.v.width * 0.62);
        if (r.kind === "tick") {
          r.sy = 1 + 2.4 * g;
          continue;
        }
        if (r.kind === "year" && live && aB > 0.35) {
          const d = Math.abs(r.cx - c.px);
          if (d < best) {
            best = d;
            near = r.el.dataset.era ?? null;
          }
        }
        if (Math.abs(g - r.g) < 0.004) continue;
        r.g = g;
        if (r.inner) r.inner.style.transform = g > 0.004 ? `scale(${(1 + tune.v.mag * g).toFixed(3)})` : "";
        r.el.style.setProperty("--g", g.toFixed(3));
      }
      if (near !== st.near) {
        st.near = near;
        setHoverId(near);
      }
      return moving;
    },
    paint(c, top, bottom) {
      const { w, h } = c;
      const p = P.current;
      const toUp = up(h);
      const open = 1 - c.wide.x;
      p.tf?.setAttribute("d", fillPath(top, w, down, 0));
      p.bf?.setAttribute("d", fillPath(bottom, w, toUp, h));
      const dT = edgePath(top, w, down);
      const dB = edgePath(bottom, w, toUp);
      FEATHER.forEach((s, i) => {
        for (const [key, d] of [
          [`ft${i}`, dT],
          [`fb${i}`, dB],
        ] as const) {
          const el = p[key];
          if (!el) continue;
          el.setAttribute("d", d);
          el.style.strokeOpacity = (s.alpha * tune.v.soft).toFixed(3);
        }
      });
      p.tl?.setAttribute("d", dT);
      p.bl?.setAttribute("d", dB);
      // the glint: a short run of light on the lid's edge, under the pointer
      const bx = st.bx.x;
      const run = tune.v.width * 0.9;
      for (const [key, grad, a, ys, y] of [
        ["gt", "gradT", st.aT.x, top, down],
        ["gb", "gradB", st.aB.x, bottom, toUp],
      ] as const) {
        const el = p[key];
        if (!el) continue;
        const on = a * open;
        el.style.opacity = on.toFixed(3);
        if (on < 0.01) continue;
        el.setAttribute("d", edgePath(ys, w, y, bx - run, bx + run));
        p[grad]?.setAttribute("x1", (bx - run).toFixed(1));
        p[grad]?.setAttribute("x2", (bx + run).toFixed(1));
      }
      const fill = p.bf as SVGPathElement | null;
      if (fill) fill.style.cursor = st.near && st.near !== site.eraId ? "pointer" : "";
    },
    rideKey: `${site.up?.label ?? ""}/${site.here ?? ""}|${big}|${site.eraId}|${site.eras.length}|${site.brandRight}`,
  });

  useEffect(() => core.kick());

  const ids = site.eras.map((e) => e.id);
  const stops = rulerStops(ids, !big);
  const ticks = big ? yearTicks(ids, stops) : [];
  const shown = site.eras.find((e) => e.id === (hoverId ?? site.eraId));
  const inset = big ? "20%" : "22px";

  return (
    <div
      ref={root}
      className="nl nl-gaze site-chrome"
      data-wide="0"
      onFocusCapture={(e) => {
        core.setWide(false);
        // only a key brings the swell to what is focused; a click already has the pointer there
        const t = e.target as HTMLElement;
        const r = t.matches?.(":focus-visible") ? core.riders.find((x) => x.el === t || x.el.contains(t)) : undefined;
        st.focus = r ? { side: r.side, cx: r.cx } : null;
        core.kick();
      }}
      onBlurCapture={() => {
        st.focus = null;
        core.kick();
      }}
      onPointerDownCapture={core.press}
      onClickCapture={core.click}
    >
      <svg className="nl-lids" aria-hidden>
        <defs>
          {(["gradT", "gradB"] as const).map((id) => (
            <linearGradient key={id} ref={set(id)} id={`nl-${id}`} gradientUnits="userSpaceOnUse" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" style={{ stopColor: "var(--accent-color)", stopOpacity: 0 }} />
              <stop offset="0.5" style={{ stopColor: "var(--accent-color)", stopOpacity: 1 }} />
              <stop offset="1" style={{ stopColor: "var(--accent-color)", stopOpacity: 0 }} />
            </linearGradient>
          ))}
        </defs>
        {FEATHER.map((s, i) => (
          <path key={`t${i}`} ref={set(`ft${i}`)} className="nl-feather" strokeWidth={s.width * 2} />
        ))}
        {FEATHER.map((s, i) => (
          <path key={`b${i}`} ref={set(`fb${i}`)} className="nl-feather" strokeWidth={s.width * 2} />
        ))}
        <path ref={set("tf")} className="nl-fill" />
        <path
          ref={set("bf")}
          className="nl-fill"
          onClick={() => {
            if (st.near && st.near !== site.eraId) site.pickEra(st.near);
          }}
        />
        <path ref={set("tl")} className="nl-line" style={{ strokeOpacity: 0.7 }} />
        <path ref={set("bl")} className="nl-line nl-line--low" />
        <path ref={set("gt")} className="nl-glint" stroke="url(#nl-gradT)" />
        <path ref={set("gb")} className="nl-glint" stroke="url(#nl-gradB)" />
      </svg>

      <div className="nl-row nl-trailrow" data-side="top">
        <Trail site={site} />
      </div>

      <nav className="nl-row" data-side="top" aria-label="Primary" style={{ right: big ? 20 : 8 }}>
        {LINKS.map((l) => (
          <a
            key={l.id}
            data-ride
            data-gap="7"
            data-go
            href={l.href}
            title={l.title}
            aria-current={site.section === l.id ? "page" : undefined}
            className="nl-link nl-fade"
          >
            <span className="nl-in">{l.label}</span>
          </a>
        ))}
      </nav>

      <div className="nl-row nl-years nl-fade" data-side="bottom" role="group" aria-label="Design era" style={{ left: inset, right: inset }}>
        {ticks.map((t) => (
          <span
            key={t.year}
            data-ride
            data-anchor="center"
            data-gap="2"
            data-kind="tick"
            aria-hidden
            className="nl-tick"
            style={{ left: `${t.at * 100}%`, height: t.decade ? 7 : 4, background: `color-mix(in srgb, var(--nav-text) ${t.decade ? 46 : 26}%, transparent)` }}
          />
        ))}
        {site.eras.map((era, i) => {
          const active = era.id === site.eraId;
          return (
            <button
              key={era.id}
              data-ride
              data-anchor="center"
              data-gap="7"
              data-kind="year"
              data-era={era.id}
              type="button"
              aria-pressed={active}
              aria-label={`${era.id} — ${eraLabel(era.name)}`}
              className="nl-year"
              style={{ left: `${stops[i] * 100}%` }}
              onClick={() => !active && site.pickEra(era.id)}
              onFocus={() => setHoverId(era.id)}
              onBlur={() => setHoverId(null)}
            >
              <span className="nl-in">{active ? era.id : `’${era.id.slice(2)}`}</span>
            </button>
          );
        })}
      </div>

      <div className="nl-row nl-caprow nl-fade" data-side="bottom" aria-live="polite" style={{ left: 20 }}>
        <Caption era={shown} travel={!!hoverId && hoverId !== site.eraId} max="max(calc(20vw - 44px), 120px)" />
      </div>

      <div className="nl-row nl-fade" data-side="bottom" style={{ right: 20 }}>
        <AllEras site={site} />
      </div>
    </div>
  );
}
