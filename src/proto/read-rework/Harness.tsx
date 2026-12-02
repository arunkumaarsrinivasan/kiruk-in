"use client";

/**
 * PROTO read-rework harness. The picker is the emil-prototype spec, verbatim
 * (picker.css), portalled to <body> and set at the top, since the era ruler
 * owns the bottom of every page. One direction at a time, full size, inside
 * the real era surface, navbar and era ruler: switch eras with the ruler.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MAKING_FONT_VARS } from "@/components/making/fonts";
import { ReadCursor } from "@/components/read/ReadCursor";
import { ReadEraSurface } from "@/components/read/ReadEraSurface";
import type { RailGroup } from "@/components/read/ReadShell";
import { Book } from "./Book";
import { Globe } from "./Globe";
import { Now } from "./Now";
import { Rail } from "./Rail";
import { Rim } from "./Rim";
import type { ProtoDoc, ProtoPage } from "./types";
import "@/app/making/making.css";
import "@/components/read/read.css";
import "./picker.css";
import "./rr.css";

/**
 * Round 1 was the three directions; round 2 grew the one chosen, Rim, into the eye.
 * Round 3 put the lesson's three ways into one control grown out of the lower
 * lid (`?ctl=seam` for its other form). Round 4 (the default) is how a lesson
 * flows: Page, Steps or Stage.
 */
const ROUNDS: Record<number, string[]> = {
  1: ["Now", "Rail", "Rim", "Book"],
  2: ["Rim", "Globe", "Fixation", "Lesson"],
  3: ["Tab", "Seam"],
  4: ["Page", "Steps", "Stage"],
};

export function Harness({ initial, round, doc, all, rail }: { initial: number; round: number; doc: ProtoDoc; all: ProtoPage[]; rail: RailGroup[] }) {
  const NAMES = ROUNDS[round] ?? ROUNDS[4];
  const [ctl, setCtl] = useState<"tab" | "seam">("tab");
  useEffect(() => setCtl(new URLSearchParams(window.location.search).get("ctl") === "seam" ? "seam" : "tab"), []);
  const [current, setCurrent] = useState(() => Math.min(Math.max(initial - 1, 0), NAMES.length - 1));
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const highlight = useRef<HTMLSpanElement>(null);
  const name = NAMES[current];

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

  useEffect(() => {
    if (!mounted) return;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    return () => cancelAnimationFrame(id);
  }, [mounted]);

  const setActive = useCallback((i: number) => {
    if (i < 0 || i >= NAMES.length) return;
    setCurrent(i);
    const url = new URL(window.location.href);
    url.searchParams.set("v", String(i + 1));
    window.history.replaceState(null, "", url);
  }, [NAMES.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector("dialog[open]")) return;
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= NAMES.length) return setActive(num - 1);
      // the era ruler's own buttons step with the arrows; leave those to it
      if (t.tagName === "BUTTON" && !t.closest(".proto-picker")) return;
      if (e.key === "ArrowRight") setActive((current + 1) % NAMES.length);
      else if (e.key === "ArrowLeft") setActive((current - 1 + NAMES.length) % NAMES.length);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [current, setActive, NAMES.length]);

  /** A sample page opens inside the prototype, in the same direction; any other page at its real address. */
  const hrefOf = useCallback(
    (p: { href?: string; sample?: string }) => (p.sample ? `/proto/read-rework?p=${p.sample}&v=${current + 1}${round === 4 ? "" : `&round=${round}`}` : p.href),
    [current, round],
  );

  const props = { doc, all, hrefOf };
  const trail = [{ label: "Read", href: "/notebook" }, { label: doc.page.shelfTitle, href: `/notebook#${doc.page.shelf}` }, { label: doc.page.title }];

  return (
    <ReadEraSurface trail={trail} className={`era-blog-surface read-surface rr-surface ${MAKING_FONT_VARS}`}>
      {mounted
        ? createPortal(
            <nav className="proto-picker" aria-label="Prototype variants" data-position="top" data-ready={ready ? "" : undefined}>
              <span ref={highlight} className="proto-picker-highlight" aria-hidden="true" />
              {NAMES.map((label, i) => (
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
            </nav>,
            document.body,
          )
        : null}

      {/* keyed: a switch re-mounts the direction; nothing animates the swap */}
      <div key={name} data-rr={name.toLowerCase()}>
        {name === "Now" ? null : <ReadCursor />}
        {name === "Now" ? <Now {...props} rail={rail} /> : null}
        {name === "Rail" ? <Rail {...props} /> : null}
        {name === "Rim" ? <Rim {...props} /> : null}
        {name === "Book" ? <Book {...props} /> : null}
        {name === "Globe" ? <Globe {...props} mode="globe" /> : null}
        {name === "Fixation" ? <Globe {...props} mode="fixation" /> : null}
        {name === "Lesson" ? <Globe {...props} mode="lesson" /> : null}
        {name === "Tab" ? <Globe {...props} mode="lesson" island="tab" /> : null}
        {name === "Seam" ? <Globe {...props} mode="lesson" island="seam" /> : null}
        {name === "Page" ? <Globe {...props} mode="lesson" island={ctl} flow="page" /> : null}
        {name === "Steps" ? <Globe {...props} mode="lesson" island={ctl} flow="steps" /> : null}
        {name === "Stage" ? <Globe {...props} mode="lesson" island={ctl} flow="stage" /> : null}
      </div>
    </ReadEraSurface>
  );
}
