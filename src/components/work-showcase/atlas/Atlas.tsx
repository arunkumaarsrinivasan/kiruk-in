"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { createEngine, plainResolve, type AtlasResolve, type Engine } from "./engine";
import { layoutAtlas, type AtlasData } from "./layout";
import "./atlas.css";

/**
 * A whole design file as one picture: every frame of it a small tile, the
 * tiles gathered into clusters, the clusters joined by thin lines where one
 * led to the next. It drifts and reshuffles a little while it is on screen,
 * and walks through its chapters, fading the rest to grey. Point at a
 * cluster to light it, click it to go in, click a tile to see it large.
 *
 * The picture is one canvas (engine.ts). This component holds what is
 * chosen, the words around the canvas, and a plain list of the same
 * clusters and tiles for the keyboard and for screen readers.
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

type Box = { index: number; cluster: string } | null;

const WIDE_MIN = 640;

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(q.matches);
    sync();
    q.addEventListener("change", sync);
    return () => q.removeEventListener("change", sync);
  }, []);
  return reduced;
}

const largePath = (cluster: string, i: number) => `${cluster}/${String(i + 1).padStart(2, "0")}-lg.webp`;

export function Atlas({ data, chapters, summary, label, resolve: given }: Props) {
  const resolve = useMemo(() => given ?? plainResolve(data.base), [given, data.base]);
  const layout = useMemo(() => layoutAtlas(data), [data]);
  const byId = useMemo(() => new Map(data.clusters.map((c) => [c.id, c])), [data]);
  const total = useMemo(() => data.clusters.reduce((n, c) => n + c.tiles.length, 0), [data]);

  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // the engine is state, so every effect below re-applies itself to a new one
  const [engine, setEngine] = useState<Engine | null>(null);
  const engineRef = useRef<Engine | null>(null);
  engineRef.current = engine;
  const [near, setNear] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [inView, setInView] = useState(false);
  const reduced = useReducedMotion();

  const [chapter, setChapter] = useState("all");
  const [auto, setAuto] = useState(true);
  const [hover, setHover] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  const [box, setBox] = useState<Box>(null);
  const [busy, setBusy] = useState(false);

  const compact = !!size && size.w < WIDE_MIN;
  const moving = inView && !reduced;

  // the engine lives as long as the canvas does
  useEffect(() => {
    if (!canvas.current) return;
    const made = createEngine(canvas.current, layout, data, resolve);
    setEngine(made);
    return () => {
      made.destroy();
      setEngine(null);
    };
  }, [layout, data, resolve]);

  // size the stage to its column
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth;
      // a phone gets the network's own shape plus room for the caption, not a tall empty box
      const shape = layout.bounds.h / layout.bounds.w;
      const h = w >= WIDE_MIN ? Math.round(Math.min(700, Math.max(520, w * 0.6))) : Math.round(Math.min(w * 1.32, Math.max(w * 0.9, (w - 36) * shape + 118)));
      setSize((old) => (old && old.w === w && old.h === h ? old : { w, h }));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [layout]);

  useEffect(() => {
    if (size) engine?.resize(size.w, size.h);
  }, [engine, size]);

  // fetch the sprite as the stage nears the screen; draw only while it is on it
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const approach = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "600px 0px" });
    const on = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.15 });
    approach.observe(el);
    on.observe(el);
    return () => {
      approach.disconnect();
      on.disconnect();
    };
  }, []);

  useEffect(() => {
    const sync = () => engine?.running(inView && !document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [engine, inView]);

  useEffect(() => {
    engine?.moving(moving);
  }, [engine, moving]);

  useEffect(() => {
    if (near) engine?.load();
  }, [engine, near]);

  const lit = useMemo(() => {
    if (zoom) return new Set([zoom]);
    if (hover) return new Set([hover]);
    if (focus) return new Set([focus]);
    const ch = chapters.find((c) => c.id === chapter);
    if (!ch) return null;
    return new Set(data.clusters.filter((c) => ch.groups.includes(c.group)).map((c) => c.id));
  }, [zoom, hover, focus, chapter, chapters, data]);

  useEffect(() => {
    engine?.view({ zoom, lit, focus, compact });
    if (zoom) engine?.loadSheet(zoom);
  }, [engine, zoom, lit, focus, compact]);

  // walk the chapters on its own until someone takes over
  useEffect(() => {
    if (!moving || !auto || zoom || busy) return;
    const order = ["all", ...chapters.map((c) => c.id)];
    const t = window.setInterval(() => setChapter((c) => order[(order.indexOf(c) + 1) % order.length]), 4200);
    return () => window.clearInterval(t);
  }, [moving, auto, zoom, busy, chapters]);

  // now and then one cluster reshuffles its tiles
  useEffect(() => {
    if (!moving || zoom) return;
    let k = 0;
    const t = window.setInterval(() => {
      k += 1;
      engineRef.current?.reshuffle(data.clusters[(k * 7) % data.clusters.length].id);
    }, 2400);
    return () => window.clearInterval(t);
  }, [moving, zoom, data]);

  const pick = (id: string) => {
    setAuto(false);
    setChapter(id);
    setZoom(null);
  };

  const enter = useCallback((id: string) => {
    setAuto(false);
    setHover(null);
    setZoom(id);
  }, []);

  const open = useCallback((cluster: string, index: number) => {
    setBox({ cluster, index });
    dialog.current?.showModal();
  }, []);

  const step = useCallback(
    (d: number) =>
      setBox((b) => {
        if (!b) return b;
        const n = byId.get(b.cluster)?.tiles.length ?? 1;
        return { ...b, index: (b.index + d + n) % n };
      }),
    [byId],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (box) {
        if (e.key === "ArrowRight") step(1);
        if (e.key === "ArrowLeft") step(-1);
        return;
      }
      if (e.key === "Escape" && zoom) setZoom(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [box, zoom, step]);

  const at = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return engineRef.current?.hit(e.clientX - r.left, e.clientY - r.top) ?? { cluster: null, tile: -1 };
  };

  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "touch") return;
    const h = at(e);
    const el = e.currentTarget;
    if (zoom) {
      engineRef.current?.hoverTile(h.cluster === zoom ? h.tile : -1);
      el.style.cursor = h.cluster === zoom && h.tile >= 0 ? "zoom-in" : h.cluster && h.cluster !== zoom ? "pointer" : "zoom-out";
      return;
    }
    el.style.cursor = h.cluster ? "zoom-in" : "default";
    engineRef.current?.hoverCluster(h.cluster);
    if (h.cluster) engineRef.current?.loadSheet(h.cluster);
    setHover((old) => (old === h.cluster ? old : h.cluster));
  };

  const onClick = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const h = at(e);
    if (zoom && h.cluster === zoom) {
      if (h.tile >= 0) open(zoom, h.tile);
      return;
    }
    engineRef.current?.hoverTile(-1);
    if (h.cluster) enter(h.cluster);
    else if (zoom) setZoom(null);
  };

  const active = zoom ? byId.get(zoom) : null;
  const chapterNow = chapters.find((c) => c.id === chapter);
  const boxCluster = box ? byId.get(box.cluster) : null;
  const boxTile = boxCluster && box ? boxCluster.tiles[box.index] : null;
  const [boxSrc, setBoxSrc] = useState<string | null>(null);
  useEffect(() => {
    setBoxSrc(null);
    if (!box) return;
    let live = true;
    resolve(largePath(box.cluster, box.index)).then((url) => live && setBoxSrc(url), () => {});
    return () => {
      live = false;
    };
  }, [box, resolve]);

  return (
    <section className="at" aria-label={label}>
      <div className="at-chips" role="group" aria-label="Show a part of the file">
        <button type="button" className="at-chip" aria-pressed={chapter === "all" && !zoom} onClick={() => pick("all")}>
          Everything <span className="at-chip__n">{total}</span>
        </button>
        {chapters.map((c) => (
          <button key={c.id} type="button" className="at-chip" aria-pressed={chapter === c.id && !zoom} onClick={() => pick(c.id)}>
            <span className="at-chip__mark" style={{ "--mark": data.colors[c.groups[0]] } as CSSProperties} aria-hidden />
            {c.label}
          </button>
        ))}
      </div>

      <div
        ref={stage}
        className="at-stage"
        data-compact={compact || undefined}
        style={{ height: size?.h ?? 560 }}
        onPointerEnter={() => setBusy(true)}
        onPointerLeave={() => {
          setBusy(false);
          setHover(null);
          engineRef.current?.hoverCluster(null);
          engineRef.current?.hoverTile(-1);
        }}
      >
        <canvas ref={canvas} className="at-canvas" aria-hidden onPointerMove={onMove} onClick={onClick} />

        {/* the same graph as a list, for the keyboard and for screen readers */}
        <ul className="at-list" aria-label={zoom && active ? `${active.label}: its ${active.tiles.length} pieces` : "Clusters"}>
          {zoom && active
            ? active.tiles.map((_, i) => (
                <li key={i}>
                  <button type="button" onFocus={() => engineRef.current?.hoverTile(i)} onBlur={() => engineRef.current?.hoverTile(-1)} onClick={() => open(zoom, i)}>
                    {active.label}, {i + 1} of {active.tiles.length}
                  </button>
                </li>
              ))
            : data.clusters.map((c) => (
                <li key={c.id}>
                  <button type="button" onFocus={() => setFocus(c.id)} onBlur={() => setFocus(null)} onClick={() => enter(c.id)}>
                    {c.label}, {c.tiles.length} pieces. {c.note}
                  </button>
                </li>
              ))}
        </ul>

        <div className="at-cap" aria-live="polite">
          {active ? (
            <>
              <p className="at-cap__title">
                {active.label} <span>{active.tiles.length}</span>
              </p>
              <p className="at-cap__note">{active.note}</p>
              <button type="button" className="at-back" onClick={() => setZoom(null)}>
                ← All clusters
              </button>
            </>
          ) : chapterNow ? (
            <>
              <p className="at-cap__title">{chapterNow.label}</p>
              <p className="at-cap__note">{chapterNow.note}</p>
            </>
          ) : (
            <p className="at-cap__note">{summary}</p>
          )}
        </div>
      </div>

      <dialog
        ref={dialog}
        className="at-box"
        aria-label={boxCluster ? `${boxCluster.label}, ${box!.index + 1} of ${boxCluster.tiles.length}` : "Picture"}
        onClose={() => setBox(null)}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
      >
        {boxCluster && box && boxTile ? (
          <figure className="at-box__fig">
            {/* eslint-disable-next-line @next/next/no-img-element -- a pre-sized local WebP */}
            {boxSrc ? <img key={`${box.cluster}-${box.index}`} src={boxSrc} alt={`${boxCluster.label}: ${boxCluster.note}`} width={boxTile[0]} height={boxTile[1]} /> : <span className="at-box__wait" style={{ aspectRatio: `${boxTile[0]} / ${boxTile[1]}`, width: boxTile[0] }} />}
            <figcaption>
              <span className="at-box__label">
                {boxCluster.label} · {box.index + 1} of {boxCluster.tiles.length}
              </span>
              <span className="at-box__nav">
                <button type="button" onClick={() => step(-1)} aria-label="Previous">
                  ←
                </button>
                <button type="button" onClick={() => step(1)} aria-label="Next">
                  →
                </button>
                <button type="button" onClick={() => dialog.current?.close()}>
                  Close
                </button>
              </span>
            </figcaption>
          </figure>
        ) : null}
      </dialog>
    </section>
  );
}
