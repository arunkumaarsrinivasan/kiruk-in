"use client";

/**
 * PROTO nav-lids harness. The real site runs in a frame, so every variant is
 * judged over real pages, real routes and real era travel; the variant in view
 * is drawn inside that frame's document, standing in for the site's own navbar
 * (hidden there, and driven from here; see site.ts). "Now" shows that navbar
 * untouched. The picker is the emil-prototype spec, verbatim (picker.css).
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDesignEra } from "@/contexts/DesignEraContext";
import { CSS, HIDE_CSS } from "./css";
import { Gaze } from "./Gaze";
import { Lash } from "./Lash";
import { freshTunes, Panel, type VariantKey } from "./Panel";
import { Pull } from "./Pull";
import { useSite, type EraInfo, type IndexSection, type Win } from "./site";
import type { Tune } from "./kit";
import "./picker.css";

const NAMES = ["Now", "Lash", "Gaze", "Pull"];
const KEYS: (VariantKey | null)[] = [null, "lash", "gaze", "pull"];

interface Frame {
  win: Win;
  mount: HTMLElement;
  n: number;
}

export function Harness({ initial, start, index }: { initial: number; start: string; index: IndexSection[] }) {
  const [current, setCurrent] = useState(() => Math.min(Math.max(initial - 1, 0), NAMES.length - 1));
  const [nonce, setNonce] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  const [frame, setFrame] = useState<Frame | null>(null);
  const iframe = useRef<HTMLIFrameElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const highlight = useRef<HTMLSpanElement>(null);
  const tunes = useRef<Record<VariantKey, Tune>>(null);
  if (!tunes.current) tunes.current = freshTunes();

  const { eras: allEras } = useDesignEra();
  const eras = useMemo<EraInfo[]>(() => allEras.map((e) => ({ id: String(e.id), name: e.name })), [allEras]);

  const moveHighlight = useCallback(() => {
    const el = items.current[current];
    const hl = highlight.current;
    if (!el || !hl) return;
    hl.style.width = `${el.offsetWidth}px`;
    hl.style.transform = `translateX(${el.offsetLeft}px)`;
  }, [current]);

  useEffect(() => setMounted(true), []);

  useLayoutEffect(() => {
    moveHighlight();
    window.addEventListener("resize", moveHighlight);
    return () => window.removeEventListener("resize", moveHighlight);
  }, [moveHighlight, mounted]);

  // The highlight slides only after first paint, so load does not animate.
  useEffect(() => {
    if (!mounted) return;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    return () => cancelAnimationFrame(id);
  }, [mounted]);

  // The frame is the page; this route's own page must not scroll under it.
  useEffect(() => {
    const root = document.documentElement.style;
    const before = { overflow: root.overflow, gutter: root.scrollbarGutter };
    root.overflow = "hidden";
    root.scrollbarGutter = "auto";
    return () => {
      root.overflow = before.overflow;
      root.scrollbarGutter = before.gutter;
    };
  }, []);

  const setActive = useCallback((i: number) => {
    if (i < 0 || i >= NAMES.length) return;
    setCurrent(i);
    const url = new URL(window.location.href);
    url.searchParams.set("v", String(i + 1));
    window.history.replaceState(null, "", url);
  }, []);

  /** `inFrame`: the key was pressed in the site, where the arrows belong to the page. */
  const onKey = useCallback(
    (e: KeyboardEvent, inFrame = false) => {
      const t = e.target as HTMLElement | null;
      if (!t || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= NAMES.length) return setActive(num - 1);
      if (inFrame) return;
      if (e.key === "ArrowRight") setActive((current + 1) % NAMES.length);
      else if (e.key === "ArrowLeft") setActive((current - 1 + NAMES.length) % NAMES.length);
      else if (e.key === "r" || e.key === "R") setNonce((n) => n + 1);
    },
    [current, setActive],
  );

  useEffect(() => {
    const fn = (e: KeyboardEvent) => onKey(e);
    document.addEventListener("keydown", fn);
    return () => document.removeEventListener("keydown", fn);
  }, [onKey]);

  // Each document the frame loads gets a place for the variant, once the site in it has come alive.
  const waiting = useRef(0);
  const attach = useCallback(() => {
    window.clearTimeout(waiting.current);
    const win = iframe.current?.contentWindow as Win | null | undefined;
    if (!win) return;
    let tries = 0;
    const wait = () => {
      let live = false;
      try {
        // hydrated, not just parsed: React has claimed the navbar (nothing may touch it before that)
        const header = win.document.getElementById("site-header");
        const next = (win as unknown as { next?: { router?: unknown } }).next;
        live = !!next?.router && !!header && Object.keys(header).some((k) => k.startsWith("__reactFiber"));
      } catch {
        return;
      }
      if (!live && tries < 200) {
        tries += 1;
        waiting.current = window.setTimeout(wait, 100);
        return;
      }
      const doc = win.document;
      doc.getElementById("nl-mount")?.remove();
      const mount = doc.createElement("div");
      mount.id = "nl-mount";
      doc.body.appendChild(mount);
      win.addEventListener("pagehide", () => setFrame(null), { once: true });
      setFrame({ win, mount, n: Date.now() });
    };
    wait();
  }, []);
  useEffect(() => () => window.clearTimeout(waiting.current), []);

  const onPath = useCallback((path: string) => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("p") === path) return;
    url.searchParams.set("p", path);
    window.history.replaceState(null, "", url);
  }, []);

  if (!mounted) return null;

  return createPortal(
    <>
      <div className="nl-stage">
        <iframe ref={iframe} src={start} title="The site, under the lids in view" onLoad={attach} />
      </div>

      {/* top: the era ruler owns the bottom centre under every variant */}
      <nav className="proto-picker" aria-label="Prototype variants" data-position="top" data-ready={ready ? "" : undefined}>
        <span ref={highlight} className="proto-picker-highlight" aria-hidden="true" />
        {NAMES.map((name, i) => (
          <button
            key={name}
            ref={(el) => {
              items.current[i] = el;
            }}
            type="button"
            className="proto-picker-item"
            data-active={i === current ? "" : undefined}
            aria-current={i === current ? "true" : undefined}
            onClick={() => setActive(i)}
          >
            {name}
          </button>
        ))}
      </nav>
      <Panel variant={KEYS[current]} tunes={tunes.current} />

      {frame ? <Live key={frame.n} frame={frame} current={current} nonce={nonce} index={index} eras={eras} tunes={tunes.current} onPath={onPath} onKey={onKey} /> : null}
    </>,
    document.body,
  );
}

/** One loaded document of the site: the bridge to it, and the variant drawn into it. */
function Live({
  frame,
  current,
  nonce,
  index,
  eras,
  tunes,
  onPath,
  onKey,
}: {
  frame: Frame;
  current: number;
  nonce: number;
  index: IndexSection[];
  eras: EraInfo[];
  tunes: Record<VariantKey, Tune>;
  onPath: (path: string) => void;
  onKey: (e: KeyboardEvent, inFrame?: boolean) => void;
}) {
  const site = useSite(frame.win, eras);

  useEffect(() => onPath(site.path), [onPath, site.path]);

  // The number keys switch variants from inside the site too.
  useEffect(() => {
    const doc = frame.win.document;
    const fn = (e: KeyboardEvent) => onKey(e, true);
    doc.addEventListener("keydown", fn);
    return () => doc.removeEventListener("keydown", fn);
  }, [frame, onKey]);

  // A variant stands in for the site's navbar; "Now" gives it back.
  useLayoutEffect(() => {
    const doc = frame.win.document;
    if (current === 0) return;
    const style = doc.createElement("style");
    style.id = "nl-hide";
    style.textContent = HIDE_CSS;
    doc.head.appendChild(style);
    return () => style.remove();
  }, [frame, current]);

  const key = KEYS[current];
  if (!key) return null;
  const tune = tunes[key];
  return createPortal(
    <>
      <style>{CSS}</style>
      {key === "lash" ? <Lash key={`l${nonce}`} site={site} tune={tune} /> : null}
      {key === "gaze" ? <Gaze key={`g${nonce}`} site={site} tune={tune} /> : null}
      {key === "pull" ? <Pull key={`p${nonce}`} site={site} tune={tune} index={index} /> : null}
    </>,
    frame.mount,
  );
}
