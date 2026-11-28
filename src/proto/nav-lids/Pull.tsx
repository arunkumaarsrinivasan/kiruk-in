"use client";

/**
 * PROTO nav-lids · Pull. The physical one: the lids come down in your hand.
 *
 * Take a lid anywhere and pull. The upper lid lowers over the page with the
 * whole site written on it (every section and what is in it); the lower lid
 * rises with every era by name. Let go and it settles open or shut by where
 * and how fast it was going. A click on the lid, or its button, does the same
 * without the pull. Choose a page and the lid simply finishes closing: the
 * blink opens on it.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { down, edgePath, fillPath, fitLid, lerp, mixLid, parab, PHONE, sample, smooth, Spring, up, useLids, useMedia, type Lid, type Tune } from "./kit";
import { Chevron, Trail } from "./parts";
import { eraLabel, LINKS, PHASE, type IndexSection, type Site } from "./site";

const REST: { top: Lid; bottom: Lid } = { top: { edge: 64, mid: 12 }, bottom: { edge: 58, mid: 30 } };
const WIDE: { top: Lid; bottom: Lid } = { top: { edge: 34, mid: 4 }, bottom: { edge: 24, mid: 4 } };
/** Where each panel starts, from its own screen edge. */
const INDEX_TOP = 82;
const ERAS_BOTTOM = 72;

type Which = "t" | "b";

export function Pull({ site, tune, index }: { site: Site; tune: Tune; index: IndexSection[] }) {
  const root = useRef<HTMLDivElement>(null);
  const indexRef = useRef<HTMLDivElement>(null);
  const erasRef = useRef<HTMLDivElement>(null);
  const gripT = useRef<HTMLSpanElement>(null);
  const gripB = useRef<HTMLSpanElement>(null);
  const lids = useRef<SVGGElement>(null);
  const P = useRef<Record<string, SVGPathElement | null>>({});
  const set = (k: string) => (el: SVGPathElement | null) => {
    P.current[k] = el;
  };
  const [openT, setOpenT] = useState(false);
  const [openB, setOpenB] = useState(false);
  const big = useMedia(site.win, "(min-width: 900px)");

  const st = useRef({
    pt: new Spring(0, 320, 32),
    pb: new Spring(0, 320, 32),
    hIndex: 220,
    hEras: 110,
    midT: 0,
    midB: 0,
    drag: null as null | { lid: Which; id: number; y0: number; p0: number; moved: boolean; lastY: number; lastT: number; vy: number },
    restYs: [] as number[],
    restYsB: [] as number[],
    shade: "",
  }).current;

  /** How deep each lid comes: enough for what is written on it, and a little room. */
  const deep = (h: number) => ({
    t: Math.min(INDEX_TOP + st.hIndex + tune.v.room, h - 150),
    b: Math.min(ERAS_BOTTOM + st.hEras + tune.v.room * 0.7, h * 0.62),
  });

  const rest = (w: number) => ({ top: fitLid(REST.top, PHONE.top, w), bottom: fitLid(REST.bottom, PHONE.bottom, w) });

  const core = useLids(root, {
    site,
    tune,
    rest,
    shape(c) {
      const k = c.wide.x;
      const d = deep(c.h);
      const now = rest(c.w);
      const restT = mixLid(now.top, WIDE.top, k);
      const restB = mixLid(now.bottom, WIDE.bottom, k);
      const t = st.pt.x * (1 - k);
      const b = st.pb.x * (1 - k);
      // pulled past its rest the other way, a lid thins but never leaves the screen
      const lidT = { edge: Math.max(10, lerp(restT.edge, d.t + 40, t)), mid: Math.max(2, lerp(restT.mid, d.t, t)) };
      const lidB = { edge: Math.max(10, lerp(restB.edge, d.b + 28, b)), mid: Math.max(2, lerp(restB.mid, d.b, b)) };
      st.midT = lidT.mid;
      st.midB = lidB.mid;
      // the nav row stays where it rests; only the lid's edge travels
      return { top: parab(lidT, c.w), bottom: parab(lidB, c.w), rideTop: parab(restT, c.w), rideBottom: parab(restB, c.w) };
    },
    step(c, dt) {
      let moving = false;
      for (const s of [st.pt, st.pb]) {
        s.k = tune.v.k;
        s.c = tune.v.c;
        if (c.reduce) s.jump(s.to);
        if (st.drag && (st.drag.lid === "t" ? st.pt : st.pb) === s) continue;
        if (s.step(dt)) moving = true;
      }
      return moving;
    },
    paint(c, top, bottom) {
      const { w, h } = c;
      const p = P.current;
      const toUp = up(h);
      const k = c.wide.x;
      const t = Math.max(0, st.pt.x) * (1 - k);
      const b = Math.max(0, st.pb.x) * (1 - k);
      p.tf?.setAttribute("d", fillPath(top, w, down, 0));
      p.bf?.setAttribute("d", fillPath(bottom, w, toUp, h));
      p.tl?.setAttribute("d", edgePath(top, w, down));
      p.bl?.setAttribute("d", edgePath(bottom, w, toUp));
      // the lower a lid, the more shadow it throws on the page
      const shade = (0.14 + 0.2 * smooth(Math.max(t, b))).toFixed(2);
      if (shade !== st.shade) {
        st.shade = shade;
        lids.current?.style.setProperty("--nl-shade", shade);
      }

      // the fold: where the lid's edge rests, kept as a line once the lid has left it
      const now = rest(w);
      const k2 = mixLid(now.top, WIDE.top, k);
      const k3 = mixLid(now.bottom, WIDE.bottom, k);
      if (p.ct) {
        p.ct.style.opacity = smooth(t * 2.5).toFixed(3);
        if (t > 0.01) p.ct.setAttribute("d", edgePath(sample(parab(k2, w), w, st.restYs), w, down));
      }
      if (p.cb) {
        p.cb.style.opacity = smooth(b * 2.5).toFixed(3);
        if (b > 0.01) p.cb.setAttribute("d", edgePath(sample(parab(k3, w), w, st.restYsB), w, toUp));
      }

      if (gripT.current) {
        gripT.current.style.transform = `translateY(${(st.midT - 9).toFixed(1)}px)`;
        gripT.current.style.opacity = (1 - k).toFixed(2);
      }
      if (gripB.current) {
        gripB.current.style.transform = `translateY(${(9 - st.midB).toFixed(1)}px)`;
        gripB.current.style.opacity = (1 - k).toFixed(2);
      }

      // each panel shows only as far as its lid has come over it
      const ix = indexRef.current;
      if (ix) {
        const over = INDEX_TOP + st.hIndex - (st.midT - 14);
        ix.style.opacity = smooth((t - 0.15) / 0.6).toFixed(3);
        ix.style.visibility = t > 0.02 ? "visible" : "hidden";
        ix.style.clipPath = over > 0 ? `inset(0 0 ${over.toFixed(1)}px 0)` : "none";
      }
      const er = erasRef.current;
      if (er) {
        const over = ERAS_BOTTOM + st.hEras - (st.midB - 12);
        er.style.opacity = smooth((b - 0.15) / 0.6).toFixed(3);
        er.style.visibility = b > 0.02 ? "visible" : "hidden";
        er.style.clipPath = over > 0 ? `inset(${over.toFixed(1)}px 0 0 0)` : "none";
      }
    },
    onShut() {
      // the blink opens on the new page with both lids back at rest
      st.pt.jump(0);
      st.pb.jump(0);
      setOpenT(false);
      setOpenB(false);
    },
    rideKey: `${site.up?.label ?? ""}/${site.here ?? ""}|${big}|${site.eraId}|${site.brandRight}`,
  });

  useEffect(() => core.kick());

  const open = (lid: Which, on: boolean) => {
    (lid === "t" ? st.pt : st.pb).set(on ? 1 : 0);
    if (on) {
      (lid === "t" ? st.pb : st.pt).set(0);
      core.setWide(false);
    }
    if (lid === "t") {
      setOpenT(on);
      if (on) setOpenB(false);
    } else {
      setOpenB(on);
      if (on) setOpenT(false);
    }
    core.kick();
  };
  const openRef = useRef(open);
  openRef.current = open;

  // What is written on each lid sets how far it comes down.
  useLayoutEffect(() => {
    const measure = () => {
      if (indexRef.current) st.hIndex = indexRef.current.offsetHeight;
      if (erasRef.current) st.hEras = erasRef.current.offsetHeight;
      core.kick();
    };
    measure();
    const ro = new site.win.ResizeObserver(measure);
    if (indexRef.current) ro.observe(indexRef.current);
    if (erasRef.current) ro.observe(erasRef.current);
    return () => ro.disconnect();
  }, [core, site.win, st]);

  // A press on the page, Escape, or scrolling on lets the lids go back.
  useEffect(() => {
    const { doc, win } = site;
    const shut = () => {
      if (st.pt.to > 0) openRef.current("t", false);
      if (st.pb.to > 0) openRef.current("b", false);
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (t && !root.current?.contains(t)) shut();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || (st.pt.to === 0 && st.pb.to === 0)) return;
      // focus goes back to the button of the lid that was open
      const lid = st.pt.to > 0 ? "t" : "b";
      if (root.current?.contains(doc.activeElement)) root.current.querySelector<HTMLElement>(`[data-toggle="${lid}"]`)?.focus();
      shut();
    };
    let lastY = win.scrollY;
    const onScroll = () => {
      if (win.scrollY - lastY > 6) shut();
      lastY = win.scrollY;
    };
    doc.addEventListener("pointerdown", onDown, true);
    doc.addEventListener("keydown", onKey);
    win.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      doc.removeEventListener("pointerdown", onDown, true);
      doc.removeEventListener("keydown", onKey);
      win.removeEventListener("scroll", onScroll);
    };
  }, [site, st]);

  /* ── the pull itself ─────────────────────────────────────────────────────── */

  const range = (lid: Which) => {
    const d = deep(core.h);
    const now = rest(core.w);
    return Math.max(lid === "t" ? d.t - now.top.mid : d.b - now.bottom.mid, 1);
  };
  const onDown = (lid: Which) => (e: React.PointerEvent<SVGPathElement>) => {
    if (e.button !== 0) return;
    const s = lid === "t" ? st.pt : st.pb;
    st.drag = { lid, id: e.pointerId, y0: e.clientY, p0: s.x, moved: false, lastY: e.clientY, lastT: e.timeStamp, vy: 0 };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* a pointer that is already gone: the pull simply ends where the lid is */
    }
  };
  const onMove = (e: React.PointerEvent<SVGPathElement>) => {
    const d = st.drag;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y0;
    if (!d.moved && Math.abs(dy) < 4) return;
    if (!d.moved) {
      d.moved = true;
      if (root.current) root.current.dataset.drag = "1";
      core.setWide(false);
    }
    const dt = Math.max(e.timeStamp - d.lastT, 1) / 1000;
    d.vy = lerp(d.vy, (e.clientY - d.lastY) / dt, 0.5);
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    let p = d.p0 + (d.lid === "t" ? dy : -dy) / range(d.lid);
    // past either end the lid still follows, but stiffly
    const band = tune.v.band;
    p = p > 1 ? 1 + (p - 1) * band : p < 0 ? p * band : p;
    (d.lid === "t" ? st.pt : st.pb).jump(p);
    core.kick();
  };
  const onUp = (e: React.PointerEvent<SVGPathElement>) => {
    const d = st.drag;
    if (!d || d.id !== e.pointerId) return;
    st.drag = null;
    if (root.current) delete root.current.dataset.drag;
    const s = d.lid === "t" ? st.pt : st.pb;
    if (!d.moved) {
      if (e.type === "pointerup") open(d.lid, s.to === 0);
      return;
    }
    // let go: it settles by how fast it was going, or else by which end is nearer
    const v = (d.lid === "t" ? d.vy : -d.vy) / range(d.lid);
    const on = Math.abs(v) > 0.9 ? v > 0 : s.x > 0.5;
    s.v = Math.max(-8, Math.min(8, v));
    open(d.lid, on);
  };
  const pull = (lid: Which) => ({ onPointerDown: onDown(lid), onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onUp });

  const curIdx = Math.max(0, site.eras.findIndex((e) => e.id === site.eraId));
  const era = site.eras[curIdx];
  const prev = site.eras[curIdx - 1];
  const next = site.eras[curIdx + 1];

  return (
    <div
      ref={root}
      className="nl nl-pull site-chrome"
      data-wide="0"
      onFocusCapture={() => core.setWide(false)}
      onPointerDownCapture={core.press}
      onClickCapture={core.click}
    >
      <svg className="nl-lids" aria-hidden>
        <g ref={lids} className="nl-shadowed">
          <path ref={set("tf")} className="nl-fill" {...pull("t")} />
          <path ref={set("bf")} className="nl-fill" {...pull("b")} />
        </g>
        <path ref={set("ct")} className="nl-crease" />
        <path ref={set("cb")} className="nl-crease" />
        <path ref={set("tl")} className="nl-line" style={{ strokeWidth: 1.5 }} />
        <path ref={set("bl")} className="nl-line nl-line--low" />
      </svg>
      <span ref={gripT} aria-hidden className="nl-grip" data-side="top" />
      <span ref={gripB} aria-hidden className="nl-grip" data-side="bottom" />

      <div className="nl-row nl-trailrow" data-side="top">
        <Trail site={site} />
      </div>

      <nav className="nl-row" data-side="top" aria-label="Primary" style={{ right: big ? 20 : 8, gap: 2 }}>
        {LINKS.map((l) => (
          <a
            key={l.id}
            data-ride
            data-gap="8"
            data-go
            href={l.href}
            title={l.title}
            aria-current={site.section === l.id ? "page" : undefined}
            className="nl-link nl-fade"
          >
            <span className="nl-in">{l.label}</span>
          </a>
        ))}
        <button
          data-ride
          data-gap="8"
          data-toggle="t"
          type="button"
          aria-expanded={openT}
          aria-controls="nl-index"
          aria-label={openT ? "Close the index" : "Open the index: every page of the site"}
          className="nl-toggle nl-fade"
          style={{ marginLeft: 6 }}
          onClick={() => open("t", !openT)}
        >
          {big ? "Index" : null}
          <Chevron />
        </button>
      </nav>

      {/* written on the upper lid: the whole site */}
      <div id="nl-index" ref={indexRef} className="nl-panel nl-index" inert={!openT}>
        {index.map((sec) => (
          <div key={sec.id} className="nl-col">
            <a data-go href={sec.href} className="nl-col-title" aria-current={site.path === sec.href ? "page" : undefined}>
              {sec.label}
            </a>
            <p className="nl-col-note">{sec.note}</p>
            {sec.pages.length ? (
              <ul>
                {sec.pages.map((pg) => (
                  <li key={pg.href + pg.label}>
                    <a data-go href={pg.href} aria-current={site.path === pg.href ? "page" : undefined} title={pg.label}>
                      <span>{pg.label}</span>
                      {pg.meta ? <i>{pg.meta}</i> : null}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ))}
      </div>

      {/* written on the lower lid: every era, by name */}
      <div id="nl-eras" ref={erasRef} className="nl-panel nl-eras" inert={!openB}>
        <div className="nl-eras-grid" role="group" aria-label="Design era">
          {site.eras.map((e) => (
            <button
              key={e.id}
              type="button"
              aria-pressed={e.id === site.eraId}
              className="nl-era"
              onClick={() => {
                open("b", false);
                if (e.id !== site.eraId) site.pickEra(e.id);
              }}
            >
              <b>{e.id}</b>
              <span>{eraLabel(e.name)}</span>
              <i>{PHASE[e.id]}</i>
            </button>
          ))}
        </div>
        {site.canAllEras ? (
          <div className="nl-eras-foot">
            <button
              type="button"
              className="nl-more"
              onClick={() => {
                open("b", false);
                site.openEras();
              }}
            >
              How each era draws the eye <span aria-hidden>→</span>
            </button>
          </div>
        ) : null}
      </div>

      <div className="nl-row nl-fade" data-side="bottom" role="group" aria-label="Design era" style={{ right: big ? 20 : 8, gap: 8 }}>
        <button
          data-ride="upright"
          data-gap="12"
          data-toggle="b"
          type="button"
          aria-expanded={openB}
          aria-controls="nl-eras"
          aria-label={`${era?.id} ${era ? eraLabel(era.name) : ""}: ${openB ? "close the eras" : "open every era"}`}
          className="nl-toggle"
          onClick={() => open("b", !openB)}
        >
          <b>{era?.id}</b>
          <span className="nl-toggle-name">{era ? eraLabel(era.name) : ""}</span>
          <Chevron up />
        </button>
        <button
          data-ride="upright"
          data-gap="8"
          type="button"
          disabled={!prev}
          aria-label={prev ? `Previous era: ${prev.id} ${eraLabel(prev.name)}` : "No previous era"}
          className="nl-round"
          onClick={() => prev && site.pickEra(prev.id)}
        >
          <span aria-hidden>‹</span>
        </button>
        <button
          data-ride="upright"
          data-gap="8"
          type="button"
          disabled={!next}
          aria-label={next ? `Next era: ${next.id} ${eraLabel(next.name)}` : "No next era"}
          className="nl-round"
          onClick={() => next && site.pickEra(next.id)}
        >
          <span aria-hidden>›</span>
        </button>
      </div>
    </div>
  );
}
