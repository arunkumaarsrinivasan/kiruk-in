"use client";

/**
 * LAB wheel: a generator for the wheel's look. The drawing is a pure
 * function of the config (mode, pinned knobs, seed). Click the wheel for a
 * new variation, move a knob to pin a decision, save to keep one.
 *
 * A knob you have not touched is rolled by the seed, inside bounds that were
 * tested not to break the drawing. Touch it and it is pinned: it stays where
 * you put it through every new variation until you unpin it.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { WheelPage as ProtoPage, WheelShelf as ProtoShelf } from "@/lib/content/read/wheel";
import "@/components/read/read.css";
import "@/proto/read-home/picker.css";
import { KNOBS, MODES, START, resolve, type Knob, type LabConfig } from "./config";
import { freshSeed } from "./prng";
import { WheelArt } from "@/components/read/wheel/WheelArt";
import "./lab.css";

const RAIL = "lab-wheel-saved";
const hex = (seed: number) => seed.toString(16).padStart(8, "0");
const shown = (k: Knob, v: number | string | boolean) =>
  typeof v === "number" ? `${Number(v.toFixed(3))}${k.unit ?? ""}` : typeof v === "boolean" ? (v ? "on" : "off") : v;

export function WheelLab({ shelves, pages }: { shelves: ProtoShelf[]; pages: ProtoPage[] }) {
  const [config, setConfig] = useState<LabConfig>(START);
  const [past, setPast] = useState<LabConfig[]>([]);
  const [saved, setSaved] = useState<LabConfig[]>([]);
  const [note, setNote] = useState("");
  const timer = useRef(0);

  const params = useMemo(() => resolve(config), [config]);

  // The saved ones come back on reload; the last keeper written to the project leads the rail.
  useEffect(() => {
    let rail: LabConfig[] = [];
    try {
      rail = JSON.parse(window.localStorage.getItem(RAIL) ?? "[]");
    } catch {
      /* an empty rail */
    }
    setSaved(rail);
    return () => window.clearTimeout(timer.current);
  }, []);

  const say = (text: string) => {
    setNote(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNote(""), 4000);
  };

  const apply = useCallback(
    (next: LabConfig) => {
      setPast((p) => [...p.slice(-30), config]);
      setConfig(next);
    },
    [config],
  );

  /** A new variation: a new seed. Pinned knobs stay; the rest are rolled again. */
  const roll = useCallback(() => apply({ ...config, seed: freshSeed() }), [apply, config]);

  const back = useCallback(() => {
    setPast((p) => {
      if (!p.length) return p;
      setConfig(p[p.length - 1]);
      return p.slice(0, -1);
    });
  }, []);

  const pin = (k: Knob, v: number | string | boolean) => setConfig((c) => ({ ...c, pins: { ...c.pins, [k.id]: v } }));
  const unpin = (k: Knob) =>
    setConfig((c) => {
      const pins = { ...c.pins };
      delete pins[k.id];
      return { ...c, pins };
    });

  const keep = useCallback(async () => {
    // the whole config: what was chosen (mode, pins, seed) and every value it resolved to
    const full = { ...config, values: params };
    const text = JSON.stringify(full, null, 2);
    const rail = [config, ...saved.filter((s) => JSON.stringify(s) !== JSON.stringify(config))].slice(0, 24);
    setSaved(rail);
    try {
      window.localStorage.setItem(RAIL, JSON.stringify(rail));
    } catch {
      /* the rail lives for this visit only */
    }
    let where = "";
    try {
      const res = await fetch("/lab/wheel/save", { method: "POST", headers: { "content-type": "application/json" }, body: text });
      if (res.ok) where = ((await res.json()) as { path: string }).path;
    } catch {
      /* no dev server: the clipboard still has it */
    }
    try {
      await navigator.clipboard.writeText(text);
      say(where ? `Saved to ${where} and copied` : "Copied the config");
    } catch {
      say(where ? `Saved to ${where}` : "Could not save or copy");
    }
  }, [config, params, saved]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === " ") {
        e.preventDefault();
        roll();
      } else if (e.key === "s" || e.key === "S") keep();
      else if (e.key === "Backspace") back();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [roll, keep, back]);

  const groups = [...new Set(KNOBS.map((k) => k.group))];
  const inMode = (k: Knob) => !k.modes || k.modes.includes(config.mode);

  return (
    <div className="read wlab" data-own-cursor>
      <h1 className="wlab-vh">Wheel lab</h1>

      {/* the drawing, at real size. Clicking it asks for another. */}
      <button type="button" className="wlab-canvas" aria-label="New variation" onClick={roll}>
        <WheelArt params={params} shelves={shelves} pages={pages} />
      </button>

      <div className="wlab-top">
        <div className="wlab-modes" role="tablist" aria-label="Mode">
          {MODES.map((m) => (
            <button key={m.id} type="button" role="tab" aria-selected={m.id === config.mode} title={m.note} className="proto-panel-btn" data-on={m.id === config.mode ? "" : undefined} onClick={() => apply({ ...config, mode: m.id })}>
              {m.label}
            </button>
          ))}
        </div>
        <p className="wlab-seed">
          seed <b>{hex(config.seed)}</b> · {Object.keys(config.pins).length} pinned
        </p>
      </div>

      <aside className="proto-panel wlab-panel" aria-label="Knobs">
        {groups.map((g) => (
          <section key={g}>
            <p className="proto-panel-title">{g}</p>
            <ul className="proto-panel-list">
              {KNOBS.filter((k) => k.group === g).map((k) => {
                const value = params[k.id];
                const pinned = k.id in config.pins;
                return (
                  // every row is always here; a knob that does nothing in this mode is only dimmed
                  <li key={k.id} className="proto-panel-row wlab-row" data-idle={inMode(k) ? undefined : ""}>
                    <label htmlFor={`wk-${k.id}`}>{k.label}</label>
                    <output htmlFor={`wk-${k.id}`}>
                      {shown(k, value)}
                      <button type="button" className="wlab-pin" aria-pressed={pinned} aria-label={pinned ? `Unpin ${k.label}` : `Pin ${k.label}`} title={pinned ? "Pinned. Press to let the seed roll it again." : "Rolled by the seed. Press to pin it here."} onClick={() => (pinned ? unpin(k) : pin(k, value))} />
                    </output>
                    {k.kind === "range" ? (
                      <input id={`wk-${k.id}`} type="range" min={k.min} max={k.max} step={k.step} value={value as number} onChange={(e) => pin(k, Number(e.target.value))} />
                    ) : k.kind === "select" ? (
                      <select id={`wk-${k.id}`} value={value as string} onChange={(e) => pin(k, e.target.value)}>
                        {k.options?.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input id={`wk-${k.id}`} type="checkbox" checked={value as boolean} onChange={(e) => pin(k, e.target.checked)} />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <div className="proto-panel-foot">
          <button type="button" className="proto-panel-btn" onClick={() => setConfig((c) => ({ ...c, pins: {} }))}>
            Unpin all
          </button>
        </div>
      </aside>

      <div className="wlab-bar">
        <button type="button" className="proto-panel-btn" data-on onClick={roll} title="Space, or click the wheel">
          New one
        </button>
        <button type="button" className="proto-panel-btn" onClick={back} disabled={!past.length} title="Backspace">
          Back
        </button>
        <button type="button" className="proto-panel-btn" onClick={keep} title="S">
          Save
        </button>
        <span className="wlab-note" aria-live="polite">
          {note}
        </span>
        <ul className="wlab-rail" aria-label="Saved">
          {saved.map((s) => (
            <li key={`${s.mode}-${s.seed}-${Object.keys(s.pins).length}`}>
              <button type="button" className="proto-panel-btn proto-panel-btn--quiet" title={`${s.mode}, ${Object.keys(s.pins).length} pinned`} onClick={() => apply(s)}>
                {hex(s.seed).slice(0, 4)}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
