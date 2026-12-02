"use client";

/**
 * PROTO read-rework, round 3b: the lesson's one control, grown out of the
 * lower lid. It sits on the lid's thin middle and follows the lid as it
 * moves (the navbar draws the lid; this reads the live line and keeps its
 * floor on it), so it is part of the eye, not a card laid over the page.
 *
 *   tab   a small notch the lid pushes up, its outline the lid's own line.
 *         Opens upward into the three ways and the speed.
 *   seam  no shape at all: the control is lettered along the lid, like the
 *         ruler of time below it. Opens along the lid.
 *
 * The three ways: Read (an article, nothing moves), Scroll (no sound; the
 * page acts as each dotted phrase passes) and Listen (voice, lit word and
 * effects together). The label fills from left to right as the page is
 * read, and names each effect for a moment as it happens.
 */

import { useEffect, useRef, useState } from "react";
import "./island.css";

export type How = "read" | "scroll" | "listen";

const MODES: { id: How; label: string; says: string }[] = [
  { id: "read", label: "Read", says: "An article. Nothing moves." },
  { id: "scroll", label: "Scroll", says: "No sound. The page acts as you pass each dotted phrase." },
  { id: "listen", label: "Listen", says: "A voice reads. The page moves with it." },
];
const SPEEDS = [0.8, 1, 1.2, 1.5];
const two = (n: number) => String(n).padStart(2, "0");

export interface IslandProps {
  variant: "tab" | "seam";
  how: How;
  setHow: (h: How) => void;
  playing: boolean;
  onPlay: () => void;
  onStep: (d: 1 | -1) => void;
  index: number;
  total: number;
  /** 0…1 through the page. */
  progress: number;
  speed: number;
  setSpeed: (n: number) => void;
  /** The generated voice's name, or null when this page has no take (the browser's own speech stands in). */
  voice: string | null;
  last: { n: number; on: string } | null;
}

/** Keeps an element's floor on the lower lid's line where it is thinnest, as the lid opens, closes and blinks. */
function useOnLid(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    const line = document.querySelector<SVGPathElement>("#site-header .eye-lids path:nth-of-type(4)");
    const svg = line?.ownerSVGElement;
    if (!el || !line || !svg) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      try {
        // the lower lid's line is lowest where the lid is thinnest, in the middle: its bottom is the floor
        const b = line.getBBox();
        const h = svg.viewBox.baseVal?.height || svg.clientHeight;
        if (h && b.width) el.style.setProperty("--isl-lid", `${Math.max(0, h - (b.y + b.height)).toFixed(1)}px`);
      } catch {
        /* not drawn yet */
      }
    };
    const soon = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    const mo = new MutationObserver(soon);
    mo.observe(line, { attributes: true, attributeFilter: ["d"] });
    window.addEventListener("resize", soon);
    window.addEventListener("scroll", soon, { passive: true });
    return () => {
      mo.disconnect();
      window.removeEventListener("resize", soon);
      window.removeEventListener("scroll", soon);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [ref]);
}

export function Island(p: IslandProps) {
  const [open, setOpen] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useOnLid(root);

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
    const t = window.setTimeout(() => setFlash(null), 1600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastN]);

  const fill = p.how === "listen" && p.total && p.playing ? (p.index + 1) / p.total : p.progress;
  const count = p.total ? `${two(Math.min(p.index + 1, p.total))}/${two(p.total)}` : "";
  const label = p.how === "listen" ? (p.playing ? `${count} · ${p.speed}×` : "Listen") : p.how === "scroll" ? `Scroll · ${count}` : `Read · ${Math.round(p.progress * 100)}%`;
  const act = p.how === "listen" ? { name: p.playing ? "Pause" : "Listen", run: p.onPlay } : p.how === "scroll" ? { name: "Next block", run: () => p.onStep(1) } : { name: "Ways to read", run: () => setOpen((o) => !o) };

  const glyph =
    p.how === "listen" ? (
      p.playing ? (
        <path d="M4.5 3.5h2.4v9H4.5zM9.1 3.5h2.4v9H9.1z" />
      ) : (
        <path d="M5 3.2v9.6L12.6 8z" />
      )
    ) : p.how === "scroll" ? (
      <path className="isl__stroke" d="M8 3v9.5M4.2 9 8 12.8 11.8 9" />
    ) : (
      <path className="isl__stroke" d="M3.5 5h9M3.5 8h9M3.5 11h6" />
    );

  return (
    <div
      ref={root}
      className="isl"
      data-variant={p.variant}
      data-how={p.how}
      data-open={open ? "" : undefined}
      data-playing={p.playing ? "" : undefined}
      role="group"
      aria-label="How to read this page"
    >
      <div className="isl__more" id="isl-more" inert={!open}>
        <div className="isl__inner">
          <span className="isl__modes" role="radiogroup" aria-label="Way of reading">
            {MODES.map((m) => (
              <button key={m.id} type="button" role="radio" aria-checked={p.how === m.id} title={m.says} onClick={() => p.setHow(m.id)}>
                {m.label}
              </button>
            ))}
          </span>
          {p.how === "listen" ? (
            <span className="isl__speeds" role="radiogroup" aria-label="Speed">
              {SPEEDS.map((s) => (
                <button key={s} type="button" role="radio" aria-checked={p.speed === s} onClick={() => p.setSpeed(s)}>
                  {s}×
                </button>
              ))}
            </span>
          ) : null}
          {p.variant === "tab" ? <p className="isl__says">{MODES.find((m) => m.id === p.how)?.says}{p.how === "listen" ? (p.voice ? ` Voice: ${p.voice}, generated.` : " Your browser's own voice.") : ""}</p> : null}
        </div>
      </div>

      <div className="isl__row">
        <button type="button" className="isl__go" aria-label={act.name} title={p.how === "listen" ? `${act.name} (Space)` : act.name} onClick={act.run}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            {glyph}
          </svg>
        </button>
        <button type="button" className="isl__label" aria-expanded={open} aria-controls="isl-more" onClick={() => setOpen((o) => !o)}>
          <span className="isl__text" data-flash={flash ? "" : undefined} key={flash ?? "label"} style={{ ["--fill" as string]: `${(fill * 100).toFixed(1)}%` }}>
            {flash ?? label}
          </span>
          <svg className="isl__caret" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M2 6.5 5 3.5l3 3" />
          </svg>
        </button>
      </div>
    </div>
  );
}
