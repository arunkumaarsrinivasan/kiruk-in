"use client";

/**
 * PROTO nav-lids control panel: the numbers each variant would otherwise
 * guess. A control writes straight into the variant's `tune` (read every
 * frame it draws), so nothing on the page re-renders; the value is shown, and
 * the set copies as one line.
 */

import { useEffect, useRef, useState } from "react";
import type { Tune } from "./kit";

export type VariantKey = "lash" | "gaze" | "pull";

interface Control {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  def: number;
  unit?: string;
}

export const CONTROLS: Record<VariantKey, Control[]> = {
  lash: [
    { key: "depth", label: "Upper lid depth", min: 50, max: 84, step: 1, def: 60, unit: "px" },
    { key: "weight", label: "Lash weight", min: 0, max: 8, step: 0.25, def: 3.5, unit: "px" },
    { key: "spring", label: "Lash spring", min: 80, max: 600, step: 10, def: 280 },
    { key: "reach", label: "Ruler wakes from", min: 40, max: 260, step: 5, def: 110, unit: "px" },
  ],
  gaze: [
    { key: "amp", label: "Swell depth", min: 0, max: 36, step: 1, def: 16, unit: "px" },
    { key: "width", label: "Swell width", min: 60, max: 360, step: 5, def: 150, unit: "px" },
    { key: "mag", label: "Magnify", min: 0, max: 0.7, step: 0.02, def: 0.3, unit: "×" },
    { key: "follow", label: "Lids follow the gaze", min: 0, max: 12, step: 0.5, def: 4, unit: "px" },
    { key: "soft", label: "Soft edge", min: 0, max: 1, step: 0.05, def: 0.7 },
  ],
  pull: [
    { key: "room", label: "Room under the index", min: 12, max: 96, step: 2, def: 36, unit: "px" },
    { key: "k", label: "Stiffness", min: 100, max: 700, step: 10, def: 320 },
    { key: "c", label: "Damping", min: 12, max: 60, step: 1, def: 32 },
    { key: "band", label: "Rubber band", min: 0, max: 0.6, step: 0.02, def: 0.28 },
  ],
};

const SPEEDS = [1, 0.5, 0.25];
const STORE = "proto-nav-lids";
const num = (v: number) => String(Number(v.toFixed(3)));

export const freshTunes = (): Record<VariantKey, Tune> => {
  const make = (k: VariantKey): Tune => ({ speed: 1, v: Object.fromEntries(CONTROLS[k].map((c) => [c.key, c.def])) });
  return { lash: make("lash"), gaze: make("gaze"), pull: make("pull") };
};

export function Panel({ variant, tunes }: { variant: VariantKey | null; tunes: Record<VariantKey, Tune> }) {
  const [, redraw] = useState(0);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);

  // What was tuned last time comes back on reload.
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORE) ?? "{}") as Partial<Record<VariantKey, Record<string, number>>>;
      for (const k of Object.keys(CONTROLS) as VariantKey[]) {
        for (const c of CONTROLS[k]) {
          const v = saved[k]?.[c.key];
          if (typeof v === "number" && v >= c.min && v <= c.max) tunes[k].v[c.key] = v;
        }
        tunes[k].changed?.();
      }
      redraw((n) => n + 1);
    } catch {
      /* start from the defaults */
    }
    return () => window.clearTimeout(timer.current);
  }, [tunes]);

  const save = () => {
    try {
      window.localStorage.setItem(STORE, JSON.stringify(Object.fromEntries((Object.keys(CONTROLS) as VariantKey[]).map((k) => [k, tunes[k].v]))));
    } catch {
      /* private mode: the session still works */
    }
  };

  if (!open) {
    return (
      <aside className="proto-panel" data-closed aria-label="Prototype controls">
        <button type="button" className="proto-panel-btn proto-panel-btn--quiet" aria-expanded="false" onClick={() => setOpen(true)}>
          Tune
        </button>
      </aside>
    );
  }

  const tune = variant ? tunes[variant] : null;
  const controls = variant ? CONTROLS[variant] : [];

  const set = (c: Control, v: number) => {
    if (!tune) return;
    tune.v[c.key] = v;
    tune.changed?.();
    redraw((n) => n + 1);
    save();
  };
  const slow = (s: number) => {
    for (const k of Object.keys(tunes) as VariantKey[]) tunes[k].speed = s;
    redraw((n) => n + 1);
  };
  const reset = () => {
    if (!tune) return;
    for (const c of controls) tune.v[c.key] = c.def;
    tune.changed?.();
    redraw((n) => n + 1);
    save();
  };
  const copy = async () => {
    if (!tune) return;
    const line = controls.map((c) => `${c.label.toLowerCase()}: ${num(tune.v[c.key])}${c.unit ?? ""}`).join(" · ");
    try {
      await navigator.clipboard.writeText(line);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt("Copy the values", line);
    }
  };

  const speed = tunes.lash.speed;

  return (
    <aside className="proto-panel" aria-label="Prototype controls">
      <div className="proto-panel-head">
        <p className="proto-panel-title">Tune</p>
        <button type="button" className="proto-panel-btn proto-panel-btn--quiet" aria-expanded="true" onClick={() => setOpen(false)}>
          Hide
        </button>
      </div>
      {tune ? (
        <ul className="proto-panel-list">
          {controls.map((c) => (
            <li key={c.key} className="proto-panel-row">
              <label htmlFor={`nl-${c.key}`}>{c.label}</label>
              <output htmlFor={`nl-${c.key}`}>
                {num(tune.v[c.key])}
                {c.unit ?? ""}
              </output>
              <input id={`nl-${c.key}`} type="range" min={c.min} max={c.max} step={c.step} value={tune.v[c.key]} onChange={(e) => set(c, Number(e.target.value))} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="proto-panel-note">“Now” is the live navbar, untouched. Pick a direction to tune it.</p>
      )}
      <div className="proto-panel-foot" role="group" aria-label="Motion speed">
        {SPEEDS.map((s) => (
          <button key={s} type="button" className={`proto-panel-btn${s === speed ? "" : " proto-panel-btn--quiet"}`} aria-pressed={s === speed} disabled={!tune} onClick={() => slow(s)}>
            {s}×
          </button>
        ))}
      </div>
      {tune ? (
        <div className="proto-panel-foot">
          <button type="button" className="proto-panel-btn" onClick={copy} aria-live="polite">
            {copied ? "Copied ✓" : "Copy values"}
          </button>
          <button type="button" className="proto-panel-btn proto-panel-btn--quiet" onClick={reset}>
            Reset
          </button>
        </div>
      ) : null}
    </aside>
  );
}
