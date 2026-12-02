"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createEngine, type AtlasResolve, type Engine, type Hit, type Mode, type RGB, type Theme } from "./engine";
import { layoutAtlas, type AtlasData } from "./layout";
import "./atlas.css";

/**
 * A whole design file as one canvas you move yourself: every frame a small
 * tile, the tiles packed into clusters, the clusters joined by threads where
 * one led to the next. The idea is stackedlol/canvas
 * (github.com/stackedlol/canvas; no licence, so the idea only, no code).
 *
 * Three ways to move through the same picture, switched under it: Free (drag,
 * pinch, ⌘/Ctrl + scroll), Tour (one cluster at a time, swipe or arrows) and
 * Lens (the whole file still, a magnifier under the pointer). The tile under
 * the pointer swells and its neighbours give way; a click opens it in a
 * drawer. Every colour and the font come from the era's tokens; 1970 adds a
 * glow and dashed threads (atlas.css). The pictures are always shown as they
 * really are: no era tint, and no screen shader over them while the atlas is
 * in view.
 *
 * The canvas is drawn by engine.ts; this holds the words, the controls, the
 * drawer, and a plain list of the same clusters and tiles for the keyboard
 * and for screen readers.
 */

export interface AtlasChapter {
  id: string;
  label: string;
  /** Which groups the chapter lights. */
  groups: readonly string[];
  note: string;
}

interface Props {
  data: AtlasData;
  chapters: readonly AtlasChapter[];
  /** One line for the whole picture, shown when nothing is chosen. */
  summary: string;
  label: string;
  /** Where the atlas's files come from; plain URLs under `data.base` unless given. */
  resolve?: AtlasResolve;
}

/** 16 px line icons, drawn in the era's text colour. */
const ICON: Record<Mode | "full" | "unfull", string> = {
  // four ways out: move anywhere
  field: "M8 1.5v13M1.5 8h13M6 3.5l2-2 2 2M6 12.5l2 2 2-2M3.5 6l-2 2 2 2M12.5 6l2 2-2 2",
  // on to the next one
  tour: "M2 8h9M8 5l3 3-3 3M13.5 3v10",
  // a magnifier
  lens: "M6.75 11.5a4.75 4.75 0 1 0 0-9.5 4.75 4.75 0 0 0 0 9.5zM10.25 10.25 14 14",
  full: "M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4",
  unfull: "M6 2v4H2M14 6h-4V2M10 14v-4h4M2 10h4v4",
};
function Icon({ d }: { d: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

const MODES: { id: Mode; label: string }[] = [
  { id: "field", label: "Free: drag and zoom" },
  { id: "tour", label: "Tour: one cluster at a time" },
  { id: "lens", label: "Lens: look closer" },
];

/** Whole screen: the browser's own full screen where it has one for any element, else the top layer (an iPhone). */
type Full = "off" | "native" | "layer";

// Atlases on screen; while any is, the 1970 screen shader stays off the pictures (atlas.css).
let showing = 0;
function shown(on: boolean) {
  showing = Math.max(0, showing + (on ? 1 : -1));
  document.documentElement.toggleAttribute("data-atlas-view", showing > 0);
}

const WIDE = 640;
const largePath = (cluster: string, i: number) => `${cluster}/${String(i + 1).padStart(2, "0")}-lg.webp`;

function useReduced() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const s = () => setR(q.matches);
    s();
    q.addEventListener("change", s);
    return () => q.removeEventListener("change", s);
  }, []);
  return r;
}

let probe: CanvasRenderingContext2D | null = null;
function toRGB(css: string, fallback: RGB): RGB {
  if (!css) return fallback;
  // color-mix() computes to color(srgb r g b), which a canvas may not parse
  const srgb = css.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
  if (srgb) return [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255];
  probe ??= document.createElement("canvas").getContext("2d");
  if (!probe) return fallback;
  probe.fillStyle = "#010203";
  probe.fillStyle = css.trim();
  const v = probe.fillStyle;
  if (v === "#010203" && css.trim() !== "#010203") return fallback;
  if (v.startsWith("#")) return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)];
  const m = v.match(/[\d.]+/g);
  return m ? [Number(m[0]), Number(m[1]), Number(m[2])] : fallback;
}

function readTheme(el: HTMLElement): Theme {
  const s = getComputedStyle(el);
  const v = (n: string) => s.getPropertyValue(n).trim();
  // the stage's own ground: the era's page, or what the era's knob says
  const ground = toRGB(s.backgroundColor === "rgba(0, 0, 0, 0)" ? v("--bg-main") : s.backgroundColor, [242, 242, 238]);
  return {
    ground,
    ink: toRGB(v("--text-main"), [29, 29, 27]),
    muted: toRGB(v("--text-muted"), [138, 138, 132]),
    font: s.fontFamily || "system-ui",
    glow: Number(v("--at-glow")) || 0,
    dash: Number(v("--at-dash")) || 0,
  };
}

export function Atlas({ data, chapters, summary, label, resolve: given }: Props) {
  const resolve = useMemo<AtlasResolve>(() => given ?? ((p) => Promise.resolve(`${data.base}/${p}`)), [given, data.base]);
  const layout = useMemo(() => layoutAtlas(data), [data]);
  const byId = useMemo(() => new Map(data.clusters.map((c) => [c.id, c])), [data]);
  const total = useMemo(() => data.clusters.reduce((n, c) => n + c.tiles.length, 0), [data]);
  // the tour walks the chapters in order, and inside each, left to right
  const stops = useMemo(() => {
    const rank = (g: string) => {
      const i = chapters.findIndex((c) => c.groups.includes(g));
      return i < 0 ? 99 : i;
    };
    return [...layout.clusters].sort((a, b) => rank(a.data.group) - rank(b.data.group) || a.x - b.x).map((c) => c.data.id);
  }, [layout, chapters]);

  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const eng = useRef<Engine | null>(null);
  eng.current = engine;
  const reduced = useReduced();

  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [near, setNear] = useState(false);
  const [inView, setInView] = useState(false);
  const [chapter, setChapter] = useState("all");
  const [inside, setInside] = useState<string | null>(null);
  const [hover, setHover] = useState<Hit>({ cluster: null, tile: -1 });
  const [focus, setFocus] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ cluster: string; tile: number } | null>(null);
  const [zoomPct, setZoomPct] = useState(100);
  const [engaged, setEngaged] = useState(false);
  const [hint, setHint] = useState(false);
  const [stop, setStop] = useState(0);
  const [mac, setMac] = useState(false);
  const [mode, setMode] = useState<Mode>("field");
  const [full, setFull] = useState<Full>("off");
  const chose = useRef(false);
  const compact = !!size && size.w < WIDE;
  const foot = compact ? 128 : 56;

  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform)), []);

  // events from the canvas reach the latest state through a ref
  const handlers = useRef({ pick: (_h: Hit) => {}, step: (_d: 1 | -1 | 0) => {} });

  useEffect(() => {
    if (!canvas.current) return;
    let hintT = 0;
    const made = createEngine(canvas.current, layout, data, resolve, {
      pick: (h) => handlers.current.pick(h),
      hover: (h) => setHover((o) => (o.cluster === h.cluster && o.tile === h.tile ? o : h)),
      zoom: (r) => setZoomPct(Math.round(r * 100)),
      engage: () => setEngaged(true),
      hint: () => {
        setHint(true);
        window.clearTimeout(hintT);
        hintT = window.setTimeout(() => setHint(false), 1600);
      },
      step: (d) => handlers.current.step(d),
    }, "field");
    setEngine(made);
    return () => {
      window.clearTimeout(hintT);
      made.destroy();
      setEngine(null);
    };
  }, [layout, data, resolve]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth;
      const shape = layout.bounds.h / layout.bounds.w;
      const h = full !== "off" ? el.clientHeight : w >= WIDE ? Math.round(Math.min(720, Math.max(520, w * 0.62))) : Math.round(Math.min(w * 1.35, Math.max(w * 0.95, (w - 32) * shape + 150)));
      if (w < 40) return; // hidden or not laid out yet
      setSize((o) => (o && o.w === w && o.h === h ? o : { w, h }));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [layout, full]);

  // whole screen: in and out
  const enterFull = useCallback(() => {
    const el = root.current;
    if (!el) return;
    // no element full screen (an iPhone), or the browser said no: lift the atlas into the top layer, over the page and its transforms
    const layer = () => {
      if (typeof el.showPopover !== "function") return;
      el.setAttribute("popover", "manual");
      el.showPopover();
      document.documentElement.style.overflow = "hidden";
      setFull("layer");
    };
    if (document.fullscreenEnabled && el.requestFullscreen) {
      el.requestFullscreen({ navigationUI: "hide" }).then(() => setFull("native"), layer);
      return;
    }
    layer();
  }, []);
  const exitFull = useCallback(() => {
    const el = root.current;
    if (document.fullscreenElement) void document.exitFullscreen();
    if (el?.hasAttribute("popover")) {
      if (el.matches(":popover-open")) el.hidePopover();
      el.removeAttribute("popover");
      document.documentElement.style.overflow = "";
    }
    setFull("off");
  }, []);
  useEffect(() => {
    const sync = () => {
      if (!document.fullscreenElement && full === "native") setFull("off");
    };
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [full]);
  // in whole screen there is no page to scroll, so a touch moves the canvas at once; Escape leaves the top layer too
  useEffect(() => {
    if (full === "off") return;
    setEngaged(true);
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && full === "layer" && !dialog.current?.open) exitFull();
    };
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("keydown", esc);
      setEngaged(false);
    };
  }, [full, exitFull]);
  useEffect(() => exitFull, [exitFull]);

  useEffect(() => {
    if (size) engine?.resize(size.w, size.h, foot);
  }, [engine, size, foot]);

  // a phone starts on the tour, which needs no tap to take a swipe
  useEffect(() => {
    if (compact && !chose.current) setMode("tour");
  }, [compact]);

  // the era's look, again whenever the era changes
  useEffect(() => {
    const el = stage.current;
    if (!el || !engine) return;
    const sync = () => engine.theme(readTheme(el));
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["data-era", "data-era-surface", "class"] });
    return () => mo.disconnect();
  }, [engine]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const a = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "600px 0px" });
    const b = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.1 });
    a.observe(el);
    b.observe(el);
    return () => {
      a.disconnect();
      b.disconnect();
    };
  }, []);
  useEffect(() => {
    const s = () => engine?.running(inView && !document.hidden);
    s();
    document.addEventListener("visibilitychange", s);
    return () => document.removeEventListener("visibilitychange", s);
  }, [engine, inView]);
  useEffect(() => {
    engine?.reduce(reduced);
    engine?.moving(inView && !reduced);
  }, [engine, inView, reduced]);
  useEffect(() => {
    if (near) engine?.load();
  }, [engine, near]);
  useEffect(() => engine?.engage(engaged), [engine, engaged]);

  // a tap anywhere else hands the page its scroll back
  useEffect(() => {
    if (!engaged) return;
    const off = (e: PointerEvent) => {
      if (!stage.current?.contains(e.target as Node)) setEngaged(false);
    };
    document.addEventListener("pointerdown", off);
    return () => document.removeEventListener("pointerdown", off);
  }, [engaged]);

  const lit = useMemo(() => {
    if (inside) return new Set([inside]);
    if (hover.cluster && mode !== "lens") return new Set([hover.cluster]);
    const ch = chapters.find((c) => c.id === chapter);
    return ch ? new Set(data.clusters.filter((c) => ch.groups.includes(c.group)).map((c) => c.id)) : null;
  }, [inside, hover.cluster, chapter, chapters, data, mode]);

  useEffect(() => {
    engine?.view({ lit, focus, selected: picked });
  }, [engine, lit, focus, picked]);

  // now and then, at a distance, one cluster reshuffles
  useEffect(() => {
    if (!inView) return;
    shown(true);
    return () => shown(false);
  }, [inView]);

  useEffect(() => {
    if (!inView || reduced || inside || picked) return;
    let k = 0;
    const t = window.setInterval(() => eng.current?.reshuffle(data.clusters[(++k * 7) % data.clusters.length].id), 2600);
    return () => window.clearInterval(t);
  }, [inView, reduced, inside, picked, data]);

  const go = useCallback(
    (i: number) => {
      const n = (i + stops.length) % stops.length;
      setStop(n);
      setInside(stops[n]);
      eng.current?.frame([stops[n]]);
    },
    [stops],
  );

  // one engine, three ways to move it; each mode starts from its own view
  useEffect(() => {
    if (!engine || !size) return;
    engine.setMode(mode);
    setPicked(null);
    setEngaged(false);
    if (mode === "tour") {
      const at = inside ? Math.max(0, stops.indexOf(inside)) : stop;
      setStop(at);
      setInside(stops[at]);
      engine.frame([stops[at]]);
    } else if (mode === "field" && inside) engine.frame([inside]);
    else {
      setInside(null);
      engine.fit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on a mode change, and once the engine has a size
  }, [mode, engine, !!size]);

  const choose = (m: Mode) => {
    chose.current = true;
    setMode(m);
  };

  const enter = useCallback(
    (id: string) => {
      if (mode === "tour") return go(stops.indexOf(id));
      setInside(id);
      if (mode === "field") eng.current?.frame([id]);
      else eng.current?.lensOn(id);
    },
    [mode, go, stops],
  );
  const leave = useCallback(() => {
    setInside(null);
    setPicked(null);
    if (mode === "field") eng.current?.fit();
    if (mode === "lens") eng.current?.lensOn(null);
  }, [mode]);

  handlers.current.pick = (h) => {
    if (h.cluster && h.tile >= 0) {
      setPicked({ cluster: h.cluster, tile: h.tile });
      if (mode !== "tour") setInside((o) => (mode === "field" ? h.cluster : o));
      return;
    }
    if (h.cluster) {
      if (picked) setPicked(null);
      if (mode === "lens") return;
      if (h.cluster !== inside) enter(h.cluster);
      return;
    }
    if (picked) return setPicked(null);
  };
  handlers.current.step = (d) => {
    setPicked(null);
    if (d === 0) return go(stop);
    go(stop + d);
  };

  const pick = (id: string) => {
    setChapter(id);
    setPicked(null);
    const ch = chapters.find((c) => c.id === id);
    const ids = ch ? data.clusters.filter((c) => ch.groups.includes(c.group)).map((c) => c.id) : [];
    if (mode === "tour") {
      const first = stops.findIndex((s) => ids.includes(s));
      return go(first < 0 ? 0 : first);
    }
    setInside(null);
    if (mode === "field") {
      if (ids.length) eng.current?.frame(ids);
      else eng.current?.fit();
    }
  };

  const stepTile = useCallback(
    (d: number) =>
      setPicked((p) => {
        if (!p) return p;
        const n = byId.get(p.cluster)?.tiles.length ?? 1;
        return { ...p, tile: (p.tile + d + n) % n };
      }),
    [byId],
  );

  const onKey = (e: ReactKeyboardEvent) => {
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).closest(".cat-list")) return;
    const k = e.key;
    if (k === "Escape") {
      if (picked) setPicked(null);
      else if (inside && mode !== "tour") leave();
      else if (full !== "off") exitFull();
      else if (engaged) setEngaged(false);
      else return;
      e.preventDefault();
      return;
    }
    if (picked && (k === "ArrowRight" || k === "ArrowLeft")) {
      stepTile(k === "ArrowRight" ? 1 : -1);
      e.preventDefault();
      return;
    }
    if (mode === "tour" && (k === "ArrowRight" || k === "ArrowLeft")) {
      go(stop + (k === "ArrowRight" ? 1 : -1));
      e.preventDefault();
      return;
    }
    if (mode !== "field" || e.target !== e.currentTarget) return;
    const pan = 80;
    if (k === "+" || k === "=") eng.current?.zoomBy(1.4);
    else if (k === "-" || k === "_") eng.current?.zoomBy(1 / 1.4);
    else if (k === "0") leave();
    else if (k === "ArrowRight") eng.current?.panBy(pan, 0);
    else if (k === "ArrowLeft") eng.current?.panBy(-pan, 0);
    else if (k === "ArrowDown") eng.current?.panBy(0, pan);
    else if (k === "ArrowUp") eng.current?.panBy(0, -pan);
    else return;
    e.preventDefault();
  };

  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    setSrc(null);
    if (!picked) return;
    let live = true;
    resolve(largePath(picked.cluster, picked.tile)).then((u) => live && setSrc(u), () => {});
    return () => {
      live = false;
    };
  }, [picked, resolve]);

  const active = inside ? byId.get(inside) : null;
  const pc = picked ? byId.get(picked.cluster) : null;
  const pTile = pc && picked ? pc.tiles[picked.tile] : null;
  const chapterNow = chapters.find((c) => c.id === chapter);
  const hovered = hover.cluster ? byId.get(hover.cluster) : null;
  const touchy = mode !== "tour";

  return (
    <section ref={root} className="cat" data-mode={mode} data-full={full !== "off" || undefined} aria-label={label}>
      <div className="cat-chips" role="group" aria-label="Show a part of the file">
        <button type="button" className="cat-chip" aria-pressed={chapter === "all"} onClick={() => pick("all")}>
          Everything <span className="cat-chip__n">{total}</span>
        </button>
        {chapters.map((c) => (
          <button key={c.id} type="button" className="cat-chip" aria-pressed={chapter === c.id} onClick={() => pick(c.id)}>
            <span className="cat-chip__mark" style={{ "--mark": data.colors[c.groups[0]] } as CSSProperties} aria-hidden />
            {c.label}
          </button>
        ))}
      </div>

      <div
        ref={stage}
        className="cat-stage"
        data-compact={compact || undefined}
        data-engaged={engaged || undefined}
        data-touchy={touchy || undefined}
        style={full !== "off" ? undefined : { height: size?.h ?? 560 }}
        tabIndex={0}
        role="group"
        aria-roledescription="canvas"
        aria-label={mode === "field" ? "The atlas. Arrow keys move, plus and minus zoom, 0 fits the whole file." : mode === "tour" ? "The atlas, one cluster at a time. Left and right arrows move between clusters." : "The atlas. Point at it to look closer."}
        onKeyDown={onKey}
        onPointerLeave={() => setHover({ cluster: null, tile: -1 })}
      >
        <canvas ref={canvas} className="cat-canvas" aria-hidden />

        <ul className="cat-list" aria-label={active ? `${active.label}: its ${active.tiles.length} pieces` : "Clusters"}>
          {active
            ? active.tiles.map((_, i) => (
                <li key={i}>
                  <button type="button" onClick={() => setPicked({ cluster: active.id, tile: i })}>
                    {active.label}, {i + 1} of {active.tiles.length}
                  </button>
                </li>
              ))
            : null}
          {active && mode !== "tour" ? (
            <li>
              <button type="button" onClick={leave}>
                Back to all clusters
              </button>
            </li>
          ) : null}
          {!active || mode === "tour"
            ? stops.map((id) => {
                const c = byId.get(id)!;
                return (
                  <li key={id}>
                    <button type="button" onFocus={() => setFocus(id)} onBlur={() => setFocus(null)} onClick={() => enter(id)}>
                      {c.label}, {c.tiles.length} pieces. {c.note}
                    </button>
                  </li>
                );
              })
            : null}
        </ul>

        <div className="cat-cap" aria-live="polite">
          {active ? (
            <>
              <p className="cat-cap__title">
                {active.label} <span>{active.tiles.length}</span>
              </p>
              <p className="cat-cap__note">{active.note}</p>
            </>
          ) : hovered && !compact ? (
            <>
              <p className="cat-cap__title">
                {hovered.label} <span>{hovered.tiles.length}</span>
              </p>
              <p className="cat-cap__note">{hovered.note}</p>
            </>
          ) : chapterNow ? (
            <>
              <p className="cat-cap__title">{chapterNow.label}</p>
              <p className="cat-cap__note">{chapterNow.note}</p>
            </>
          ) : (
            <p className="cat-cap__note">{summary}</p>
          )}
        </div>

        <div className="cat-tools">
          <div className="cat-bar cat-modes" role="group" aria-label="How to move">
            {MODES.map((m) => (
              <button key={m.id} type="button" className="cat-btn" aria-pressed={mode === m.id} aria-label={m.label} data-tip={m.label} onClick={() => choose(m.id)}>
                <Icon d={ICON[m.id]} />
              </button>
            ))}
          </div>
          <span className="cat-spring" />
          {mode === "field" ? (
            <div className="cat-bar" role="group" aria-label="Zoom">
              {active ? (
                <button type="button" className="cat-btn cat-btn--text" onClick={leave}>
                  All
                </button>
              ) : null}
              <button type="button" className="cat-btn" aria-label="Zoom out" onClick={() => eng.current?.zoomBy(1 / 1.4)}>
                −
              </button>
              <button type="button" className="cat-btn cat-btn--pct" aria-label="Fit the whole file" onClick={leave}>
                {zoomPct}%
              </button>
              <button type="button" className="cat-btn" aria-label="Zoom in" onClick={() => eng.current?.zoomBy(1.4)}>
                +
              </button>
            </div>
          ) : mode === "tour" ? (
            <div className="cat-bar" role="group" aria-label="Clusters">
              <button type="button" className="cat-btn" aria-label="Previous cluster" onClick={() => go(stop - 1)}>
                ←
              </button>
              <span className="cat-count">
                {stop + 1}
                <span> / {stops.length}</span>
              </span>
              <button type="button" className="cat-btn" aria-label="Next cluster" onClick={() => go(stop + 1)}>
                →
              </button>
            </div>
          ) : null}
          {engaged && full === "off" ? (
            <button type="button" className="cat-btn cat-btn--text cat-done" onClick={() => setEngaged(false)}>
              Done
            </button>
          ) : null}
        </div>

        <button
          type="button"
          className="cat-btn cat-full"
          aria-label={full !== "off" ? "Leave full screen" : "Full screen"}
          data-tip={full !== "off" ? "Leave full screen" : "Full screen"}
          aria-pressed={full !== "off"}
          onClick={full !== "off" ? exitFull : enterFull}
        >
          <Icon d={ICON[full !== "off" ? "unfull" : "full"]} />
        </button>

        {touchy && !engaged ? (
          <p className="cat-touch" aria-hidden>
            Tap to explore
          </p>
        ) : null}
        <p className="cat-hint" data-on={hint || undefined} aria-hidden>
          {mac ? "⌘" : "Ctrl"} + scroll to zoom
        </p>

        {picked && pc && pTile ? (
          <aside className="cat-drawer" aria-label={`${pc.label}, ${picked.tile + 1} of ${pc.tiles.length}`}>
            <button type="button" className="cat-drawer__img" onClick={() => dialog.current?.showModal()} aria-label="See it full size">
              {/* eslint-disable-next-line @next/next/no-img-element -- a pre-sized local WebP */}
              {src ? <img key={src} src={src} alt={`${pc.label}: ${pc.note}`} width={pTile[0]} height={pTile[1]} /> : <span className="cat-wait" style={{ aspectRatio: `${pTile[0]} / ${pTile[1]}` }} />}
            </button>
            <div className="cat-drawer__row">
              <p className="cat-drawer__label">
                {pc.label} <span>
                  {picked.tile + 1} of {pc.tiles.length}
                </span>
              </p>
              <span className="cat-drawer__nav">
                <button type="button" className="cat-btn" aria-label="Previous" onClick={() => stepTile(-1)}>
                  ←
                </button>
                <button type="button" className="cat-btn" aria-label="Next" onClick={() => stepTile(1)}>
                  →
                </button>
                <button type="button" className="cat-btn cat-btn--text" onClick={() => setPicked(null)}>
                  Close
                </button>
              </span>
            </div>
          </aside>
        ) : null}
      </div>

      <dialog ref={dialog} className="cat-box" aria-label={pc ? `${pc.label}, full size` : "Picture"} onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}>
        {pc && pTile && src ? (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element -- a pre-sized local WebP */}
            <img src={src} alt={`${pc.label}: ${pc.note}`} width={pTile[0]} height={pTile[1]} />
            <figcaption>
              <span>
                {pc.label} · {picked!.tile + 1} of {pc.tiles.length}
              </span>
              <button type="button" className="cat-btn cat-btn--text" onClick={() => dialog.current?.close()}>
                Close
              </button>
            </figcaption>
          </figure>
        ) : null}
      </dialog>
    </section>
  );
}
