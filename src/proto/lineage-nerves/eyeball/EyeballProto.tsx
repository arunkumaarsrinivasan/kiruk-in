"use client";

/**
 * Throwaway, mounted in place on /making (dev only; see the proto:lineage-eyeball
 * fence in src/app/making). Picks between today's card map and three ways for the
 * Orbits dial to sit in the page's eye. ?dial=1..4 and ?n=60|200 (scale test) stick in
 * the URL. Keys 1–4 switch.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { synth } from "../dial/data";
import type { PEdge, PNode } from "../model";
import { ConcentricDial } from "./concentric";
import { OrbitsDial } from "./orbits";
import "./eyeball.css";

const NAMES = ["Today", "Round 5", "Concentric"];
const SIZES = [0, 60, 200];

export function EyeballProto({ nodes, edges, here, today }: { nodes: PNode[]; edges: PEdge[]; here?: string; today: ReactNode }) {
  const [v, setV] = useState(2);
  const [size, setSize] = useState(0);
  const [era, setEra] = useState("1970");
  const [ready, setReady] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const d = parseInt(q.get("dial") ?? "3", 10);
    if (d >= 1 && d <= NAMES.length) setV(d - 1);
    const n = parseInt(q.get("n") ?? "0", 10);
    if (SIZES.includes(n)) setSize(n);
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const url = new URL(location.href);
    url.searchParams.set("dial", String(v + 1));
    if (size) url.searchParams.set("n", String(size));
    else url.searchParams.delete("n");
    history.replaceState(history.state, "", url);
  }, [v, size, ready]);
  useEffect(() => {
    const read = () => setEra(root.current?.closest("[data-era-surface]")?.getAttribute("data-era-surface") ?? document.body.dataset.era ?? "1970");
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["data-era-surface", "data-era"] });
    return () => mo.disconnect();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return;
      if (t.closest(".eb")) return;
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= NAMES.length) setV(num - 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const data = useMemo(() => synth(nodes, edges, size), [nodes, edges, size]);
  const p = { nodes: data.nodes, edges: data.edges, here, era };

  return (
    <div ref={root}>
      {v === 0 ? today : v === 1 ? <OrbitsDial key={`r5-${size}`} {...p} mode="concentric" /> : <ConcentricDial key={`c-${size}`} {...p} />}
      <Picker names={NAMES} current={v} onPick={setV} />
      <div className="proto-eb-controls" role="group" aria-label="Prototype data">
        <label>
          <span>Entries</span>
          <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
            {SIZES.map((x) => (
              <option key={x} value={x}>
                {x ? `${x} (test)` : `${nodes.length} (real)`}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

function Picker({ names, current, onPick }: { names: string[]; current: number; onPick: (i: number) => void }) {
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const [box, setBox] = useState({ w: 0, x: 0 });
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const move = () => {
      const el = items.current[current];
      if (el) setBox({ w: el.offsetWidth, x: el.offsetLeft });
    };
    move();
    window.addEventListener("resize", move);
    return () => window.removeEventListener("resize", move);
  }, [current]);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <nav className="proto-picker" data-position="top" aria-label="Prototype variants" data-ready={ready ? "" : undefined}>
      <span className="proto-picker-highlight" aria-hidden="true" style={{ width: box.w, transform: `translateX(${box.x}px)` }} />
      {names.map((n, i) => (
        <button
          key={n}
          ref={(el) => {
            items.current[i] = el;
          }}
          type="button"
          className="proto-picker-item"
          data-active={i === current ? "" : undefined}
          aria-current={i === current ? "true" : undefined}
          onClick={() => onPick(i)}
        >
          {n}
        </button>
      ))}
    </nav>
  );
}
