"use client";

/**
 * PROTO read-home harness. The picker is the emil-prototype spec, verbatim
 * (picker.css); it is portalled to <body> so no era skin reaches it. One
 * variant at a time, full size, inside the real era surface and navbar.
 *
 * Round 2 (the default) is the ring and its two extremes; round 1
 * (`?round=1`) is the first set of page directions. `F` hides every piece of
 * chrome and goes full screen, so the variant is the only thing on the glass.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Dial } from "./Dial";
import { Drum } from "./Drum";
import { FrontPage } from "./FrontPage";
import { Index } from "./Index";
import { Paths } from "./Paths";
import { Panel } from "./Panel";
import { Ring } from "./Ring";
import type { VariantProps } from "./types";
import { Wheel } from "./Wheel";
import "./picker.css";

const ROUNDS: Record<number, string[]> = {
  1: ["Now", "Front page", "Index", "Paths", "Ring"],
  2: ["Wheel", "Ring", "Dial", "Drum"],
};

export function Harness({ initial, round, clean, baseline, shelves, pages }: VariantProps & { initial: number; round: number; clean: boolean; baseline: ReactNode }) {
  const names = ROUNDS[round] ?? ROUNDS[2];
  const [current, setCurrent] = useState(() => Math.min(Math.max(initial - 1, 0), names.length - 1));
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  const [immerse, setImmerse] = useState(clean);
  const root = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const highlight = useRef<HTMLSpanElement>(null);
  const name = names[current];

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
  }, [moveHighlight, mounted, immerse]);

  // The highlight slides only after first paint, so load does not animate.
  useEffect(() => {
    if (!mounted) return;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    return () => cancelAnimationFrame(id);
  }, [mounted]);

  const setActive = useCallback(
    (i: number) => {
      if (i < 0 || i >= names.length) return;
      setCurrent(i);
      const url = new URL(window.location.href);
      url.searchParams.set("v", String(i + 1));
      window.history.replaceState(null, "", url);
      // the variants share no layout, so a kept scroll position would mean nothing
      window.scrollTo(0, 0);
    },
    [names.length],
  );

  /** Chrome off, and the whole screen where the browser allows it. Must be called from a key or a click. */
  const dive = useCallback((next: boolean) => {
    setImmerse(next);
    if (next) document.documentElement.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("proto-immerse", immerse);
    return () => document.documentElement.classList.remove("proto-immerse");
  }, [immerse]);

  // Leaving full screen with the browser's own Escape brings the chrome back.
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setImmerse(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "F" && e.shiftKey) return dive(!immerse);
      if (e.key === "Escape" && immerse) return dive(false);
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= names.length) return setActive(num - 1);
      // the era ruler's own buttons step with the arrows; leave those to it
      if (t.tagName === "BUTTON" && !t.closest(".proto-picker")) return;
      if (e.key === "ArrowRight") setActive((current + 1) % names.length);
      else if (e.key === "ArrowLeft") setActive((current - 1 + names.length) % names.length);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [current, setActive, names.length, immerse, dive]);

  const data = { shelves, pages };

  return (
    <div ref={root} data-rh-root>
      {mounted
        ? createPortal(
            <>
              {/* top: the era ruler owns the bottom centre of every page */}
              <nav className="proto-picker" aria-label="Prototype variants" data-position="top" data-ready={ready ? "" : undefined}>
                <span ref={highlight} className="proto-picker-highlight" aria-hidden="true" />
                {names.map((label, i) => (
                  <button
                    key={label}
                    ref={(el) => {
                      items.current[i] = el;
                    }}
                    type="button"
                    className="proto-picker-item"
                    data-active={i === current ? "" : undefined}
                    aria-current={i === current ? "true" : undefined}
                    onClick={() => setActive(i)}
                  >
                    {label}
                  </button>
                ))}
              </nav>
              <Panel root={root} idle={name === "Now"} view={name === "Ring" ? "ring" : round === 1 ? "pages" : "other"} onImmerse={() => dive(true)} />
            </>,
            document.body,
          )
        : null}

      {/* keyed: a switch re-mounts the variant; nothing animates the swap */}
      <div key={name}>
        {name === "Now" ? baseline : null}
        {name === "Front page" ? <FrontPage {...data} /> : null}
        {name === "Index" ? <Index {...data} /> : null}
        {name === "Paths" ? <Paths {...data} /> : null}
        {name === "Ring" ? <Ring {...data} /> : null}
        {name === "Dial" ? <Dial {...data} /> : null}
        {name === "Drum" ? <Drum {...data} /> : null}
        {name === "Wheel" ? <Wheel {...data} /> : null}
      </div>
    </div>
  );
}
