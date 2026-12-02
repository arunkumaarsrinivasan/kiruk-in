"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createEngine, type AtlasResolve, type Engine } from "@/components/work-showcase/atlas/engine";
import { layoutAtlas, type AtlasData } from "@/components/work-showcase/atlas/layout";

/**
 * An atlas drawn as a still-life: the same engine as the explorable atlas,
 * drifting on its own, with nothing to click. The locked vault shows its
 * blank frames this way; the review page shows the real screens this way.
 */
export function CanvasFrame({ data, resolve }: { data: AtlasData; resolve: AtlasResolve }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const layout = useMemo(() => layoutAtlas(data), [data]);

  useEffect(() => {
    if (!canvas.current) return;
    const made = createEngine(canvas.current, layout, data, resolve);
    setEngine(made);
    return () => {
      made.destroy();
      setEngine(null);
    };
  }, [layout, data, resolve]);

  useEffect(() => {
    const el = box.current;
    if (!engine || !el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    const sync = () => {
      engine.running(inView && !document.hidden);
      engine.moving(inView && !reduced.matches);
    };
    const fit = () => engine.resize(el.clientWidth, el.clientHeight);
    fit();
    engine.view({ zoom: null, lit: null, focus: null, compact: el.clientWidth < 340 });
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    const seen = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      if (inView) engine.load();
      sync();
    });
    seen.observe(el);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    return () => {
      ro.disconnect();
      seen.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
    };
  }, [engine]);

  return (
    <div ref={box} className="vx-canvas">
      <canvas ref={canvas} aria-hidden />
    </div>
  );
}
