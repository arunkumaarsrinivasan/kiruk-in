"use client";

/**
 * PROTO read-home control panel: the numbers the variants would otherwise
 * guess. Each control writes a CSS variable on the harness root (no re-render
 * of the page), shows its value, and the set in view copies as one line.
 */

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

type View = "pages" | "ring" | "other";

interface Control {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  def: number;
  /** Written to CSS with the value. */
  unit: string;
  /** Shown beside the value when the CSS value itself is a bare number. */
  shown?: string;
  /** Left out: both views. */
  on?: View;
}

const CONTROLS: Control[] = [
  { id: "--rh-ring-max", label: "Ring size", min: 28, max: 64, step: 1, def: 52, unit: "rem", on: "ring" },
  { id: "--rh-card", label: "Card length", min: 5, max: 14, step: 0.5, def: 9, unit: "", shown: "%", on: "ring" },
  { id: "--rh-pull", label: "Pull out", min: 0, max: 9, step: 0.5, def: 4.5, unit: "", shown: "%", on: "ring" },
  { id: "--rh-fan", label: "Neighbours part", min: 0, max: 5, step: 0.2, def: 2.2, unit: "", shown: "°", on: "ring" },
  { id: "--rh-ms", label: "Slide", min: 0, max: 600, step: 10, def: 160, unit: "ms", on: "ring" },
  { id: "--rh-body", label: "Summary size", min: 0.875, max: 1.375, step: 0.0625, def: 1.0625, unit: "rem" },
  { id: "--rh-measure", label: "Measure", min: 40, max: 80, step: 1, def: 62, unit: "ch", on: "pages" },
  { id: "--rh-leading", label: "Leading", min: 1.3, max: 1.8, step: 0.05, def: 1.55, unit: "", on: "pages" },
  { id: "--rh-soft", label: "Summary strength", min: 50, max: 100, step: 2, def: 72, unit: "%" },
  { id: "--rh-row", label: "Row space", min: 0.4, max: 1.6, step: 0.05, def: 0.9, unit: "rem", on: "pages" },
  { id: "--rh-gap", label: "Section space", min: 2, max: 7, step: 0.25, def: 4.5, unit: "rem", on: "pages" },
  { id: "--rh-display", label: "Title scale", min: 0.7, max: 1.3, step: 0.05, def: 1, unit: "" },
  { id: "--rh-rail", label: "Rail width", min: 9, max: 16, step: 0.5, def: 12.5, unit: "rem", on: "pages" },
];

const SPEEDS = [1, 0.5, 0.25];
const DEFAULTS: Record<string, number> = Object.fromEntries(CONTROLS.map((c) => [c.id, c.def]));
const STORE = "proto-read-home-2";
const num = (v: number) => String(Number(v.toFixed(4)));
const css = (c: Control, v: number, speed: number) => `${num(c.id === "--rh-ms" ? v / speed : v)}${c.unit}`;
const show = (c: Control, v: number) => `${num(v)}${c.unit || c.shown || ""}`;

export function Panel({ root, idle, view, onImmerse }: { root: RefObject<HTMLDivElement | null>; idle: boolean; view: View; onImmerse: () => void }) {
  const [values, setValues] = useState(DEFAULTS);
  const [speed, setSpeed] = useState(1);
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);

  const apply = useCallback(
    (next: Record<string, number>, nextSpeed: number) => {
      const el = root.current;
      if (!el) return;
      for (const c of CONTROLS) el.style.setProperty(c.id, css(c, next[c.id] ?? c.def, nextSpeed));
    },
    [root],
  );

  // What was tuned last time comes back on reload.
  useEffect(() => {
    let saved: { values?: Record<string, number>; open?: boolean } = {};
    try {
      saved = JSON.parse(window.localStorage.getItem(STORE) ?? "{}");
    } catch {
      /* start from the defaults */
    }
    const next = { ...DEFAULTS, ...saved.values };
    setValues(next);
    // On a screen with no spare margin the panel would sit on the page: it starts as a pill there.
    if (saved.open === false || (saved.open === undefined && window.innerWidth < 1680)) setOpen(false);
    apply(next, 1);
    return () => window.clearTimeout(timer.current);
  }, [apply]);

  const save = (next: Record<string, number>, nextOpen: boolean) => {
    try {
      window.localStorage.setItem(STORE, JSON.stringify({ values: next, open: nextOpen }));
    } catch {
      /* private mode: the session still works */
    }
  };

  const set = (c: Control, v: number) => {
    const next = { ...values, [c.id]: v };
    root.current?.style.setProperty(c.id, css(c, v, speed));
    setValues(next);
    save(next, open);
  };

  const slow = (s: number) => {
    setSpeed(s);
    apply(values, s);
  };

  const reset = () => {
    setValues(DEFAULTS);
    setSpeed(1);
    apply(DEFAULTS, 1);
    save(DEFAULTS, open);
  };

  const toggle = () => {
    setOpen(!open);
    save(values, !open);
  };

  const shownNow = CONTROLS.filter((c) => !c.on || c.on === view);

  const copy = async () => {
    const line = shownNow.map((c) => `${c.label.toLowerCase()}: ${show(c, values[c.id])}`).join(" · ");
    try {
      await navigator.clipboard.writeText(line);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt("Copy the values", line);
    }
  };

  if (!open) {
    return (
      <aside className="proto-panel" data-closed aria-label="Prototype controls">
        <button type="button" className="proto-panel-btn proto-panel-btn--quiet" aria-expanded="false" onClick={toggle}>
          Tune
        </button>
        <button type="button" className="proto-panel-btn proto-panel-btn--quiet" title="Hide everything but the design (Shift+F). Escape brings it back." onClick={onImmerse}>
          Full
        </button>
      </aside>
    );
  }

  return (
    <aside className="proto-panel" aria-label="Prototype controls">
      <div className="proto-panel-head">
        <p className="proto-panel-title">Tune</p>
        <button type="button" className="proto-panel-btn proto-panel-btn--quiet" aria-expanded="true" onClick={toggle}>
          Hide
        </button>
      </div>
      {idle ? <p className="proto-panel-note">“Now” is the live page, untouched. Pick a direction to tune it.</p> : null}
      <ul className="proto-panel-list" aria-disabled={idle}>
        {shownNow.map((c) => (
          <li key={c.id} className="proto-panel-row">
            <label htmlFor={`pp${c.id}`}>{c.label}</label>
            <output htmlFor={`pp${c.id}`}>{show(c, values[c.id])}</output>
            <input
              id={`pp${c.id}`}
              type="range"
              min={c.min}
              max={c.max}
              step={c.step}
              value={values[c.id]}
              disabled={idle}
              onChange={(e) => set(c, Number(e.target.value))}
            />
          </li>
        ))}
      </ul>
      {view === "ring" ? (
        <div className="proto-panel-foot" role="group" aria-label="Motion speed">
          {SPEEDS.map((s) => (
            <button key={s} type="button" className={`proto-panel-btn${s === speed ? "" : " proto-panel-btn--quiet"}`} aria-pressed={s === speed} onClick={() => slow(s)}>
              {s}×
            </button>
          ))}
        </div>
      ) : null}
      <div className="proto-panel-foot">
        <button type="button" className="proto-panel-btn" title="Hide everything but the design (Shift+F). Escape brings it back." onClick={onImmerse}>
          Full screen
        </button>
      </div>
      <div className="proto-panel-foot">
        <button type="button" className="proto-panel-btn" onClick={copy} aria-live="polite">
          {copied ? "Copied ✓" : "Copy values"}
        </button>
        <button type="button" className="proto-panel-btn proto-panel-btn--quiet" onClick={reset}>
          Reset
        </button>
      </div>
    </aside>
  );
}
