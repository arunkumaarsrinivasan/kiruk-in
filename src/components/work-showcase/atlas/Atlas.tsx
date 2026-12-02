"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { layoutAtlas, permutation, type AtlasData, type PlacedCluster } from "./layout";
import "./atlas.css";

/**
 * A whole design file as one picture: every frame of it a small tile, the
 * tiles gathered into clusters, the clusters joined by thin lines where one
 * led to the next. It breathes and reshuffles a little while it is on
 * screen, and walks through its chapters, fading the rest to grey. Point at
 * a cluster to light it, click it to go in, click a tile to see it large.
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

const src = (base: string, cluster: string, i: number, large = false) => `${base}/${cluster}/${String(i + 1).padStart(2, "0")}${large ? "-lg" : ""}.webp`;

export function Atlas({ data, chapters, summary, label }: Props) {
  const layout = useMemo(() => layoutAtlas(data), [data]);
  const byId = useMemo(() => new Map(layout.clusters.map((c) => [c.data.id, c])), [layout]);
  const total = useMemo(() => data.clusters.reduce((n, c) => n + c.tiles.length, 0), [data]);

  const stage = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [seen, setSeen] = useState(false);
  const [inView, setInView] = useState(false);
  const reduced = useReducedMotion();

  const [chapter, setChapter] = useState("all");
  const [auto, setAuto] = useState(true);
  const [hover, setHover] = useState<string | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  const [box, setBox] = useState<Box>(null);
  const [seeds, setSeeds] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);

  // size the stage to its column
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth;
      // a phone gets the network's own shape plus room for the caption, not a tall empty box
      const shape = layout.bounds.h / layout.bounds.w;
      const h = w >= WIDE_MIN ? Math.round(Math.min(700, Math.max(520, w * 0.6))) : Math.round(Math.min(w * 1.32, Math.max(w * 0.9, (w - 36) * shape + 150)));
      setSize({ w, h });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [layout]);

  // load the tiles as the stage nears the screen; move only while it is on it
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const near = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { rootMargin: "600px 0px" });
    const on = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.2 });
    near.observe(el);
    on.observe(el);
    return () => {
      near.disconnect();
      on.disconnect();
    };
  }, []);

  const compact = !!size && size.w < WIDE_MIN;
  const moving = inView && !reduced;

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
      const c = layout.clusters[(k * 7) % layout.clusters.length];
      setSeeds((s) => ({ ...s, [c.data.id]: (s[c.data.id] ?? 0) + 1 }));
    }, 2600);
    return () => window.clearInterval(t);
  }, [moving, zoom, layout]);

  // the view: everything fitted, or one cluster filling most of the stage
  const view = useMemo(() => {
    if (!size) return { s: 1, tx: 0, ty: 0 };
    const b = layout.bounds;
    if (zoom) {
      const c = byId.get(zoom);
      if (c) {
        const w = c.box.w + 40;
        const h = c.box.h + 60;
        const s = Math.min((size.w * 0.78) / w, (size.h * (compact ? 0.58 : 0.66)) / h, 5);
        const cx = c.x + c.box.x + c.box.w / 2;
        const cy = c.y + c.box.y + c.box.h / 2;
        return { s, tx: size.w / 2 - cx * s, ty: size.h * (compact ? 0.42 : 0.45) - cy * s };
      }
    }
    const pad = compact ? 18 : 36;
    const s = Math.min((size.w - pad * 2) / b.w, (size.h - pad * 2 - (compact ? 64 : 40)) / b.h);
    return { s, tx: (size.w - b.w * s) / 2 - b.x * s, ty: pad + (compact ? 6 : 0) - b.y * s };
  }, [size, zoom, byId, layout, compact]);

  const lit = useMemo(() => {
    if (zoom) return new Set([zoom]);
    if (hover) return new Set([hover]);
    const ch = chapters.find((c) => c.id === chapter);
    if (!ch) return null;
    return new Set(data.clusters.filter((c) => ch.groups.includes(c.group)).map((c) => c.id));
  }, [zoom, hover, chapter, chapters, data]);

  const pick = (id: string) => {
    setAuto(false);
    setChapter(id);
    setZoom(null);
  };

  const open = useCallback((cluster: string, index: number) => {
    setBox({ cluster, index });
    dialog.current?.showModal();
  }, []);

  const step = useCallback(
    (d: number) =>
      setBox((b) => {
        if (!b) return b;
        const n = byId.get(b.cluster)?.data.tiles.length ?? 1;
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

  const active = zoom ? byId.get(zoom) : null;
  const chapterNow = chapters.find((c) => c.id === chapter);
  const boxCluster = box ? byId.get(box.cluster) : null;
  const boxTile = boxCluster && box ? boxCluster.data.tiles[box.index] : null;

  return (
    <section className="at" aria-label={label}>
      <div className="at-chips" role="group" aria-label="Show a part of the file">
        <button type="button" className="at-chip" aria-pressed={chapter === "all" && !zoom} onClick={() => pick("all")}>
          Everything <span className="at-chip__n">{total}</span>
        </button>
        {chapters.map((c) => (
          <button key={c.id} type="button" className="at-chip" aria-pressed={chapter === c.id && !zoom} onClick={() => pick(c.id)}>
            {c.label}
          </button>
        ))}
      </div>

      <div
        ref={stage}
        className="at-stage"
        data-compact={compact || undefined}
        data-moving={moving || undefined}
        data-zoomed={zoom ? "" : undefined}
        style={{ height: size?.h ?? 560 }}
        onPointerEnter={() => setBusy(true)}
        onPointerLeave={() => {
          setBusy(false);
          setHover(null);
        }}
      >
        {size ? (
          <div
            className="at-world"
            style={{ transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.s})`, "--inv": 1 / view.s } as CSSProperties}
          >
            <svg className="at-links" style={{ left: layout.bounds.x, top: layout.bounds.y }} width={layout.bounds.w} height={layout.bounds.h} viewBox={`${layout.bounds.x} ${layout.bounds.y} ${layout.bounds.w} ${layout.bounds.h}`} aria-hidden>
              {data.links.map(([a, b]) => {
                const A = byId.get(a);
                const B = byId.get(b);
                if (!A || !B) return null;
                const on = lit ? lit.has(a) && lit.has(b) : false;
                const near = lit ? lit.has(a) || lit.has(b) : true;
                return <line key={`${a}-${b}`} x1={A.x} y1={A.y} x2={B.x} y2={B.y} data-on={on || undefined} data-dim={!near || undefined} />;
              })}
            </svg>
            {layout.clusters.map((c, k) => (
              <Cluster
                key={c.data.id}
                c={c}
                k={k}
                base={data.base}
                seed={seeds[c.data.id] ?? 0}
                load={seen}
                dim={!!lit && !lit.has(c.data.id)}
                showLabel={!compact || !!zoom || (!!lit && lit.has(c.data.id))}
                zoomed={zoom === c.data.id}
                onHover={(on) => !compact && setHover(on ? c.data.id : null)}
                onEnter={() => {
                  setAuto(false);
                  setHover(null);
                  setZoom(c.data.id);
                }}
                onOpen={(i) => open(c.data.id, i)}
              />
            ))}
          </div>
        ) : null}

        <div className="at-cap" aria-live="polite">
          {active ? (
            <>
              <p className="at-cap__title">
                {active.data.label} <span>{active.data.tiles.length}</span>
              </p>
              <p className="at-cap__note">{active.data.note}</p>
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
        aria-label={boxCluster ? `${boxCluster.data.label}, ${box!.index + 1} of ${boxCluster.data.tiles.length}` : "Picture"}
        onClose={() => setBox(null)}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
      >
        {boxCluster && box && boxTile ? (
          <figure className="at-box__fig">
            {/* eslint-disable-next-line @next/next/no-img-element -- a pre-sized local WebP */}
            <img src={src(data.base, box.cluster, box.index, true)} alt={`${boxCluster.data.label}: ${boxCluster.data.note}`} width={boxTile[0]} height={boxTile[1]} />
            <figcaption>
              <span className="at-box__label">
                {boxCluster.data.label} · {box.index + 1} of {boxCluster.data.tiles.length}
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

function Cluster({
  c,
  k,
  base,
  seed,
  load,
  dim,
  showLabel,
  zoomed,
  onHover,
  onEnter,
  onOpen,
}: {
  c: PlacedCluster;
  k: number;
  base: string;
  seed: number;
  load: boolean;
  dim: boolean;
  showLabel: boolean;
  zoomed: boolean;
  onHover: (on: boolean) => void;
  onEnter: () => void;
  onOpen: (i: number) => void;
}) {
  const n = c.data.tiles.length;
  const order = useMemo(() => permutation(n, seed), [n, seed]);
  return (
    <div
      className="at-cluster"
      data-dim={dim || undefined}
      data-zoomed={zoomed || undefined}
      data-cell={c.data.cell}
      style={{ left: c.x, top: c.y, "--d": `${(k % 5) * -1.7}s`, "--t": `${9 + (k % 4) * 1.6}s` } as CSSProperties}
    >
      <div className="at-blob">
        {c.data.tiles.map((_, i) => {
          const slot = c.slots[order[i]];
          return (
            <button
              key={i}
              type="button"
              className="at-tile"
              tabIndex={zoomed ? 0 : -1}
              aria-hidden={!zoomed || undefined}
              aria-label={`${c.data.label}, ${i + 1} of ${n}`}
              onClick={() => zoomed && onOpen(i)}
              style={{ width: c.cw, height: c.ch, transform: `translate(${slot.x - c.cw / 2}px, ${slot.y - c.ch / 2}px)` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- hundreds of tiny local WebPs, sized by the cell */}
              {load ? <img src={src(base, c.data.id, i)} alt="" decoding="async" draggable={false} /> : null}
            </button>
          );
        })}
      </div>
      <span className="at-label" data-on={showLabel || undefined} style={{ left: c.box.x, top: c.box.y }} aria-hidden>
        {c.data.label} <b>{n}</b>
      </span>
      {zoomed ? null : (
        <button
          type="button"
          className="at-hit"
          style={{ left: c.box.x - 6, top: c.box.y - 6, width: c.box.w + 12, height: c.box.h + 12 }}
          aria-label={`${c.data.label}, ${n} pieces. ${c.data.note}`}
          onPointerEnter={() => onHover(true)}
          onPointerLeave={() => onHover(false)}
          onFocus={() => onHover(true)}
          onBlur={() => onHover(false)}
          onClick={onEnter}
        />
      )}
    </div>
  );
}
