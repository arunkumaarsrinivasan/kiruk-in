"use client";

/**
 * Read, round 3c: the lesson's one control, grown out of the
 * lower lid. It sits on the lid's thin middle and keeps its floor on the
 * lid's live line (read from the navbar's own path), so it moves when the lid
 * widens for reading. When the lids blink it stays down and goes under them
 * for that moment, instead of riding the lid up the screen.
 *
 *   tab   a small notch the lid pushes up. Its outline is the progress: it
 *         lights from the left shoulder, over the top, to the right one, as
 *         the page is read (the rims show progress the same way: the part of
 *         the eye's edge already read is lit).
 *   seam  no shape: lettered on the lid, and the lid line under it lights.
 *
 * The three ways: Read (an article, nothing moves), Scroll (no sound; the
 * page acts as each dotted phrase passes) and Listen (voice, lit word and
 * effects together). When the page does something, its phrase rises out of
 * the control for a moment, above it, so the control never changes size.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import "./island.css";

export type How = "read" | "scroll" | "listen";
export type Flow = "page" | "steps";

const FLOWS: { id: Flow; label: string; says: string }[] = [
  { id: "page", label: "Page", says: "One column, all of it in focus." },
  { id: "steps", label: "Steps", says: "One section in focus; the rest of the page softens around it." },
];

const MODES: { id: How; label: string; says: string }[] = [
  { id: "read", label: "Read", says: "An article. Dotted words open." },
  { id: "scroll", label: "Scroll", says: "No sound. The page acts as you pass each dotted phrase." },
  { id: "listen", label: "Listen", says: "A voice reads. The page moves with it." },
];
const SPEEDS = [0.8, 1, 1.2, 1.5];
const two = (n: number) => String(n).padStart(2, "0");

export interface IslandProps {
  variant: "tab" | "seam";
  how: How;
  setHow: (h: How) => void;
  flow: Flow;
  setFlow: (f: Flow) => void;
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
  /** Something to offer the reader as they arrive, above the control, until they start to read. */
  offer?: { label: string; run: () => void } | null;
}

const SEEN = "rr-seen";
/** Scrolled further than this, the reader has begun. */
const BEGIN = 140;

/**
 * Keeps an element's floor on the lower lid's line where it is thinnest, as
 * the lid rests, opens for reading and comes back. The line's path is looked
 * up afresh on every change (the navbar may draw a new one) and its middle
 * point read straight from the path data: the lid is two curves that meet at
 * the centre. A height well past the lid's resting depth is a blink: the
 * element holds where it was and is marked shut.
 */
function useOnLid(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    let watched: Element | null = null;
    const mo = new MutationObserver(() => soon());
    const line = () => document.querySelector<SVGPathElement>("#site-header .eye-lids path:nth-of-type(4)");
    const rest = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--eye-lid-bottom-mid")) || 30;
    const read = () => {
      raf = 0;
      const path = line();
      const svg = path?.ownerSVGElement;
      if (!path || !svg) return;
      // the header can be drawn anew: watch whichever lids are there now
      const head = svg.closest("#site-header");
      if (head && head !== watched) {
        mo.disconnect();
        mo.observe(head, { subtree: true, attributes: true, attributeFilter: ["d"] });
        watched = head;
      }
      const m = (path.getAttribute("d") ?? "").match(/Q\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([-\d.]+)[\s,]+([-\d.]+)/);
      const h = svg.viewBox.baseVal?.height || svg.clientHeight;
      if (!m || !h) return;
      const lid = h - parseFloat(m[2]);
      // the lid never rests deeper than its resting depth: past that it is closing over the control
      const shut = lid > rest() + 8;
      el.toggleAttribute("data-shut", shut);
      if (!shut) el.style.setProperty("--isl-lid", `${Math.max(0, lid).toFixed(1)}px`);
    };
    function soon() {
      if (!raf) raf = requestAnimationFrame(read);
    }
    read();
    // until the lids exist, look again when the page changes
    const boot = new MutationObserver(() => {
      if (!watched) soon();
      else boot.disconnect();
    });
    boot.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", soon);
    window.addEventListener("scroll", soon, { passive: true });
    return () => {
      mo.disconnect();
      boot.disconnect();
      window.removeEventListener("resize", soon);
      window.removeEventListener("scroll", soon);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [ref]);
}

/** The tab's own outline as one path, shoulder to shoulder, measured from the box it is drawn around. */
function useOutline(ref: React.RefObject<HTMLElement | null>, on: boolean) {
  const [d, setD] = useState<{ path: string; w: number; h: number; r: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !on) return setD(null);
    const draw = () => {
      const W = el.offsetWidth;
      const H = el.offsetHeight;
      const r = parseFloat(getComputedStyle(el).getPropertyValue("--isl-r")) || 9;
      // drawn in a box one shoulder wider on each side; the floor is the lid line at y = H
      const L = r + 1.5; // the left wall's centre line
      const R = W + r + 0.5; // the right wall's
      const k = (n: number) => n.toFixed(2);
      setD({
        w: W + 2 * (r + 1),
        h: H,
        r,
        path: [
          `M 0 ${k(H - 0.5)}`,
          `A ${k(r + 1.5)} ${k(r + 1.5)} 0 0 0 ${k(L)} ${k(H - r - 1)}`,
          `L ${k(L)} ${k(r + 0.5)}`,
          `A ${k(r)} ${k(r)} 0 0 1 ${k(L + r)} 0.5`,
          `L ${k(R - r)} 0.5`,
          `A ${k(r)} ${k(r)} 0 0 1 ${k(R)} ${k(r + 0.5)}`,
          `L ${k(R)} ${k(H - r - 1)}`,
          `A ${k(r + 1.5)} ${k(r + 1.5)} 0 0 0 ${k(W + 2 * (r + 1))} ${k(H - 0.5)}`,
        ].join(" "),
      });
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, on]);
  return d;
}

export function Island(p: IslandProps) {
  const [open, setOpen] = useState(false);
  const [whisper, setWhisper] = useState<{ n: number; on: string } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useOnLid(root);
  const outline = useOutline(root, p.variant === "tab");

  // A first visit says in one line, above the control, that there are three ways; opened, the control covered the
  // page's first words. The line goes when the reader begins, and does not come back.
  const [fresh, setFresh] = useState(false);
  const [begun, setBegun] = useState(false);
  useEffect(() => {
    try {
      setFresh(!window.localStorage.getItem("rr-how") && !window.localStorage.getItem(SEEN));
    } catch {
      /* no storage: say nothing */
    }
    const from = window.scrollY;
    if (from > BEGIN) return setBegun(true);
    const on = () => {
      if (window.scrollY <= BEGIN) return;
      setBegun(true);
      try {
        window.localStorage.setItem(SEEN, "1");
      } catch {
        /* no storage */
      }
      window.removeEventListener("scroll", on);
    };
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const offer = begun || open ? null : (p.offer ?? (fresh ? { label: "Three ways to read this", run: () => setOpen(true) } : null));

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

  // what the page just did rises out of the control for a moment
  const lastN = p.last?.n;
  useEffect(() => {
    if (!p.last || p.how === "read" || open) return;
    setWhisper(p.last);
    const t = window.setTimeout(() => setWhisper(null), 1800);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastN]);

  const done = Math.max(0, Math.min(1, p.how === "listen" && p.total && p.playing ? (p.index + 1) / p.total : p.progress));
  const count = p.total ? `${two(Math.min(p.index + 1, p.total))}/${two(p.total)}` : "";
  const mode = MODES.find((m) => m.id === p.how)!;
  const tail = p.how === "read" ? `${Math.round(p.progress * 100)}%` : p.how === "listen" && p.playing && p.speed !== 1 ? `${count} · ${p.speed}×` : count;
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
      {outline ? (
        <svg className="isl__trace" width={outline.w} height={outline.h} viewBox={`0 0 ${outline.w} ${outline.h}`} style={{ left: -(outline.r + 1) }} aria-hidden="true">
          <path d={outline.path} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - done} />
        </svg>
      ) : null}
      {p.variant === "seam" ? <i className="isl__seam" style={{ ["--done" as string]: done.toFixed(3) }} aria-hidden="true" /> : null}

      {whisper ? (
        <span className="isl__whisper" key={whisper.n} aria-hidden="true">
          {whisper.on}
        </span>
      ) : null}

      {offer ? (
        <button type="button" className="isl__offer" onClick={offer.run}>
          {offer.label}
        </button>
      ) : null}

      <div className="isl__more" id="isl-more" inert={!open}>
        <div className="isl__inner">
          <span className="isl__modes" role="radiogroup" aria-label="Way of reading">
            {MODES.map((m) => (
              <button key={m.id} type="button" role="radio" aria-checked={p.how === m.id} title={m.says} onClick={() => p.setHow(m.id)}>
                {m.label}
              </button>
            ))}
          </span>
          <span className="isl__modes isl__flows" role="radiogroup" aria-label="Flow">
            {FLOWS.map((f) => (
              <button key={f.id} type="button" role="radio" aria-checked={p.flow === f.id} title={f.says} onClick={() => p.setFlow(f.id)}>
                {f.label}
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
          {p.variant === "tab" ? (
            <p className="isl__says">
              {mode.says}
              {p.how === "listen" ? (p.voice ? ` Voice: ${p.voice}, generated.` : " Your browser's own voice.") : ""}
            </p>
          ) : null}
        </div>
      </div>

      <div className="isl__row">
        <button type="button" className="isl__go" aria-label={act.name} title={p.how === "listen" ? `${act.name} (Space)` : act.name} onClick={act.run}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            {glyph}
          </svg>
        </button>
        <button type="button" className="isl__label" aria-expanded={open} aria-controls="isl-more" aria-label={`${mode.label}, ${tail}. Ways to read`} onClick={() => setOpen((o) => !o)}>
          <span className="isl__mode">{mode.label}</span>
          {tail ? <span className="isl__count">{tail}</span> : null}
        </button>
      </div>
    </div>
  );
}
