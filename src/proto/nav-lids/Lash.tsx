"use client";

/**
 * PROTO nav-lids · Lash. The quiet one: the lid is a line, and the line's
 * weight is where you are.
 *
 * Only the upper lid works. Its lash line swells under the page you are on and
 * leans to the link you point at. The lower lid keeps still and says when: one
 * year named at rest, the rest of the ruler when you come to it. While you
 * read, the lower lid's line is how far down the page you are.
 */

import { useEffect, useRef, useState } from "react";
import { bandPath, down, edgePath, fillPath, fitLid, gauss, mixLid, parab, PHONE, Spring, up, useLids, useMedia, type Lid, type Tune } from "./kit";
import { AllEras, Caption, Trail } from "./parts";
import { eraLabel, LINKS, rulerStops, yearTicks, type Site } from "./site";

const WIDE: { top: Lid; bottom: Lid } = { top: { edge: 30, mid: 3 }, bottom: { edge: 20, mid: 3 } };
const BOTTOM: Lid = { edge: 46, mid: 28 };

export function Lash({ site, tune }: { site: Site; tune: Tune }) {
  const root = useRef<HTMLDivElement>(null);
  const years = useRef<HTMLDivElement>(null);
  const P = useRef<Record<string, SVGPathElement | null>>({});
  const set = (k: string) => (el: SVGPathElement | null) => {
    P.current[k] = el;
  };
  const [hoverId, setHoverId] = useState<string | null>(null);
  const big = useMedia(site.win, "(min-width: 900px)");

  const st = useRef({
    mark: new Spring(0, 280, 28, 0.05),
    sig: new Spring(30, 280, 30, 0.05),
    amp: new Spring(0, 240, 30),
    reveal: new Spring(0, 210, 28),
    hover: null as string | null,
    focusLow: false,
    placed: false,
  }).current;

  const rest = (w: number) => ({ top: fitLid({ edge: tune.v.depth, mid: 6 }, PHONE.top, w), bottom: fitLid(BOTTOM, PHONE.bottom, w) });

  const core = useLids(root, {
    site,
    tune,
    rest,
    shape(c) {
      const k = c.wide.x;
      const r = st.reveal.x * (1 - k);
      const now = rest(c.w);
      const b = mixLid(now.bottom, WIDE.bottom, k);
      // the lower lid comes up a little to show its ruler
      return { top: parab(mixLid(now.top, WIDE.top, k), c.w), bottom: parab({ edge: b.edge + 6 * r, mid: b.mid + 8 * r }, c.w) };
    },
    step(c, dt) {
      const want = st.hover ?? site.section;
      const r = want ? c.riders.find((x) => x.el.dataset.link === want) : undefined;
      if (r) {
        if (!st.placed) {
          st.mark.jump(r.cx);
          st.sig.jump(r.wd * 0.42);
          st.placed = true;
        }
        st.mark.k = tune.v.spring;
        st.mark.c = 2 * Math.sqrt(tune.v.spring) * 0.82;
        st.mark.set(r.cx);
        st.sig.set(r.wd * 0.42);
        st.amp.set(1);
      } else st.amp.set(0);
      // a touch screen has no pointer to come near with, so its ruler is always named
      st.reveal.set(!c.fine || st.focusLow || (c.inside && c.py > c.h - tune.v.reach) ? 1 : 0);
      const all = [st.mark, st.sig, st.amp, st.reveal];
      if (c.reduce) for (const s of all) s.jump(s.to);
      let moving = false;
      for (const s of all) if (s.step(dt)) moving = true;
      return moving;
    },
    paint(c, top, bottom) {
      const { w, h } = c;
      const p = P.current;
      const toUp = up(h);
      const k = c.wide.x;
      p.tf?.setAttribute("d", fillPath(top, w, down, 0));
      p.bf?.setAttribute("d", fillPath(bottom, w, toUp, h));
      p.tl?.setAttribute("d", edgePath(top, w, down));
      p.bl?.setAttribute("d", edgePath(bottom, w, toUp));
      const amp = st.amp.x * (1 - k) * tune.v.weight;
      const s = Math.max(st.sig.x, 8);
      const mx = st.mark.x;
      p.mark?.setAttribute("d", amp > 0.05 ? bandPath(top, w, down, (x) => amp * gauss(x - mx, s), -1, mx - 2.4 * s, mx + 2.4 * s) : "");
      // reading: the lower lid's line fills as the page goes by
      p.prog?.setAttribute("d", k > 0.02 && c.progress > 0.002 ? edgePath(bottom, w, toUp, 0, c.progress * w) : "");
      if (p.prog) p.prog.style.opacity = k.toFixed(3);
      years.current?.style.setProperty("--nl-reveal", st.reveal.x.toFixed(3));
    },
    rideKey: `${site.up?.label ?? ""}/${site.here ?? ""}|${big}|${site.eraId}|${site.eras.length}|${site.brandRight}`,
  });

  useEffect(() => core.kick());

  const lean = (id: string | null) => {
    st.hover = id;
    core.kick();
  };

  const ids = site.eras.map((e) => e.id);
  const stops = rulerStops(ids, !big);
  const ticks = big ? yearTicks(ids, stops) : [];
  const shown = site.eras.find((e) => e.id === (hoverId ?? site.eraId));
  const inset = big ? "20%" : "22px";

  return (
    <div
      ref={root}
      className="nl nl-lash site-chrome"
      data-wide="0"
      onFocusCapture={() => core.setWide(false)}
      onPointerDownCapture={core.press}
      onClickCapture={core.click}
    >
      <svg className="nl-lids" aria-hidden>
        <path ref={set("tf")} className="nl-fill" />
        <path ref={set("bf")} className="nl-fill" />
        <path ref={set("tl")} className="nl-line" />
        <path ref={set("mark")} className="nl-accent" />
        <path ref={set("bl")} className="nl-line nl-line--low" />
        <path ref={set("prog")} className="nl-prog" />
      </svg>

      <div className="nl-row nl-trailrow" data-side="top">
        <Trail site={site} />
      </div>

      <nav className="nl-row" data-side="top" aria-label="Primary" style={{ right: big ? 20 : 8 }}>
        {LINKS.map((l) => (
          <a
            key={l.id}
            data-ride
            data-gap="8"
            data-go
            data-link={l.id}
            href={l.href}
            title={l.title}
            aria-current={site.section === l.id ? "page" : undefined}
            className="nl-link nl-fade"
            onPointerEnter={(e) => e.pointerType !== "touch" && lean(l.id)}
            onPointerLeave={() => lean(null)}
            onPointerDown={() => {
              // the lash thickens under a press, then the blink carries on from it
              st.amp.v = 9;
              core.kick();
            }}
            onFocus={() => lean(l.id)}
            onBlur={() => lean(null)}
          >
            <span className="nl-in">{l.label}</span>
          </a>
        ))}
      </nav>

      <div
        ref={years}
        className="nl-row nl-years nl-fade"
        data-side="bottom"
        role="group"
        aria-label="Design era"
        style={{ left: inset, right: inset }}
        onPointerLeave={() => setHoverId(null)}
        onFocusCapture={() => {
          st.focusLow = true;
          core.kick();
        }}
        onBlurCapture={() => {
          st.focusLow = false;
          core.kick();
        }}
      >
        {ticks.map((t) => (
          <span
            key={t.year}
            data-ride
            data-anchor="center"
            data-gap="2"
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
              data-gap="4"
              type="button"
              aria-pressed={active}
              aria-label={`${era.id} — ${eraLabel(era.name)}`}
              className="nl-year"
              style={{ left: `${stops[i] * 100}%` }}
              onClick={() => !active && site.pickEra(era.id)}
              onPointerEnter={() => setHoverId(era.id)}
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
