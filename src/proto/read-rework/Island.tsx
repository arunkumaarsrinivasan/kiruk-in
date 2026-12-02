"use client";

/**
 * PROTO read-rework, round 3: the lesson's one control. A pill that sits in
 * the thin middle of a lid (below by default, above as the other variant) and
 * opens into the three ways of reading a page:
 *
 *   Read    an article. Nothing moves.
 *   Scroll  no sound. The page acts as each phrase passes the reading line.
 *   Listen  a voice reads; the lit word and the page move with it.
 *
 * Closed, it shows where the reader is and the one thing to press. It names
 * each effect as it happens, so what the page just did has a word.
 */

import { useEffect, useRef, useState } from "react";
import "./island.css";

export type How = "read" | "scroll" | "listen";

const MODES: { id: How; label: string; says: string }[] = [
  { id: "read", label: "Read", says: "An article. Nothing moves." },
  { id: "scroll", label: "Scroll", says: "No sound. The page acts as you scroll past each dotted phrase." },
  { id: "listen", label: "Listen", says: "A voice reads. The lit word and the page move with it." },
];
const SPEEDS = [0.8, 1, 1.2, 1.5];
const two = (n: number) => String(n).padStart(2, "0");

export interface IslandProps {
  at: "bottom" | "top";
  how: How;
  setHow: (h: How) => void;
  playing: boolean;
  onPlay: () => void;
  onStep: (d: 1 | -1) => void;
  index: number;
  total: number;
  /** The section being read, or the page's title above the first one. */
  title: string;
  n: number;
  /** 0…1 through the page. */
  progress: number;
  speed: number;
  setSpeed: (n: number) => void;
  /** The generated voice's name, or null when this page has no take (the browser's own speech stands in). */
  voice: string | null;
  last: { n: number; on: string } | null;
}

export function Island(p: IslandProps) {
  const [open, setOpen] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  // a first visit opens it once, so the three ways are seen; the first scroll closes it
  useEffect(() => {
    let seen = true;
    try {
      seen = Boolean(window.localStorage.getItem("rr-how"));
    } catch {
      /* no storage: stay closed */
    }
    if (seen) return;
    setOpen(true);
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, { passive: true, once: true });
    return () => window.removeEventListener("scroll", close);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // what the page just did, named for a moment
  const lastN = p.last?.n;
  useEffect(() => {
    if (!p.last || p.how === "read") return;
    setFlash(p.last.on);
    const t = window.setTimeout(() => setFlash(null), 1700);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastN]);

  const ring = p.how === "listen" && p.total ? (p.index + (p.playing ? 1 : 0)) / p.total : p.progress;
  const C = 2 * Math.PI * 17;
  const sub = flash
    ? flash
    : p.how === "listen"
      ? p.playing
        ? `${two(Math.min(p.index + 1, p.total))} of ${p.total} · ${p.speed}×`
        : "Press to listen"
      : p.how === "scroll"
        ? "Scroll, or step to the next block"
        : `${Math.round(p.progress * 100)}% read`;
  const main =
    p.how === "listen"
      ? { label: p.playing ? "Pause" : "Listen", act: p.onPlay }
      : p.how === "scroll"
        ? { label: "Next block", act: () => p.onStep(1) }
        : { label: open ? "Close" : "Ways to read this page", act: () => setOpen((o) => !o) };

  return (
    <div ref={root} className="isl" data-at={p.at} data-how={p.how} data-open={open ? "" : undefined} data-playing={p.playing ? "" : undefined} role="group" aria-label="How to read this page">
      <div className="isl__row">
        <button type="button" className="isl__main" aria-label={main.label} title={p.how === "listen" ? `${main.label} (Space)` : main.label} onClick={main.act}>
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <circle className="isl__track" cx="20" cy="20" r="17" />
            <circle className="isl__ring" cx="20" cy="20" r="17" strokeDasharray={C} strokeDashoffset={C * (1 - Math.max(0, Math.min(1, ring)))} />
            {p.how === "listen" ? (
              p.playing ? (
                <path className="isl__glyph" d="M15 13h3.6v14H15zM21.4 13H25v14h-3.6z" />
              ) : (
                <path className="isl__glyph" d="M16 12.5v15l12-7.5z" />
              )
            ) : p.how === "scroll" ? (
              <path className="isl__glyph isl__glyph--line" d="M20 12v15M14.5 21.5 20 27l5.5-5.5" />
            ) : (
              <path className="isl__glyph isl__glyph--line" d="M13 15h14M13 20h14M13 25h9" />
            )}
          </svg>
        </button>

        <button type="button" className="isl__title" aria-expanded={open} aria-controls="isl-more" onClick={() => setOpen((o) => !o)}>
          <span className="isl__name">
            {p.n ? <b>{two(p.n)}</b> : null}
            {p.title}
          </span>
          <span className="isl__sub" key={flash ?? "s"} data-flash={flash ? "" : undefined} aria-live="off">
            {sub}
          </span>
        </button>

        {p.how !== "read" ? (
          <span className="isl__steps">
            <button type="button" aria-label="Previous block" onClick={() => p.onStep(-1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 18V7M7 12l5-5 5 5" />
              </svg>
            </button>
            <button type="button" aria-label="Next block" onClick={() => p.onStep(1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 6v11M7 12l5 5 5-5" />
              </svg>
            </button>
          </span>
        ) : null}
        <span className="isl__how" aria-hidden="true">
          {MODES.find((m) => m.id === p.how)?.label}
        </span>
      </div>

      <div className="isl__more" id="isl-more" inert={!open}>
        <div className="isl__inner">
          <div className="isl__modes" role="radiogroup" aria-label="Way of reading">
            {MODES.map((m) => (
              <button key={m.id} type="button" role="radio" aria-checked={p.how === m.id} onClick={() => p.setHow(m.id)}>
                {m.label}
              </button>
            ))}
          </div>
          <p className="isl__says">{MODES.find((m) => m.id === p.how)?.says}</p>
          {p.how === "listen" ? (
            <div className="isl__line">
              <span>Speed</span>
              <span className="isl__speeds" role="radiogroup" aria-label="Speed">
                {SPEEDS.map((s) => (
                  <button key={s} type="button" role="radio" aria-checked={p.speed === s} onClick={() => p.setSpeed(s)}>
                    {s}×
                  </button>
                ))}
              </span>
            </div>
          ) : null}
          {p.how === "listen" ? <p className="isl__note">{p.voice ? `Voice: ${p.voice}. Generated on a laptop, not recorded.` : "No recorded voice for this page: your browser's own speech reads it."}</p> : null}
        </div>
      </div>
    </div>
  );
}
