"use client";

/**
 * The old site's own ideas, small enough to sit in a sentence. Each one is
 * ported from the commit named above it and keeps that commit's numbers.
 */

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { cells, fit, keep, path, useScribble, type Point } from "./scribble";
import "./evolution.css";

const local = (e: PointerEvent<Element>): Point => {
  const r = e.currentTarget.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
};

/**
 * components/three/scribble-animation.tsx, d73dc61 (3 June 2025): a line that
 * follows the pointer with no button held, 3px, #374151, at most 80 points a
 * line and the last 8 lines kept. It was three.js then; an SVG path draws the same line.
 * What is drawn here is kept for the figures further down (scribble.ts).
 */
const KEEP_POINTS = 80;
const KEEP_LINES = 8;

export function Board() {
  const [lines, setLines] = useState<Point[][]>([]);
  const last = useRef<Point | null>(null);

  const start = (e: PointerEvent<HTMLDivElement>) => {
    const at = local(e);
    last.current = at;
    setLines((all) => [...all, [at]].slice(-KEEP_LINES));
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const from = last.current;
    if (!from) return start(e);
    const to = local(e);
    const far = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (far < 3) return;
    last.current = to;
    setLines((all) => {
      const line = all.at(-1) ?? [];
      return [...all.slice(0, -1), [...line, to].slice(-KEEP_POINTS)];
    });
  };
  const stop = (e: PointerEvent<HTMLDivElement>) => {
    last.current = null;
    const w = e.currentTarget.clientWidth || 1;
    keep(lines.map((l) => l.map(([x, y]) => [x / w, y / w] as Point)));
  };

  return (
    <div className="rf ev ev-board" data-rr-skip onPointerEnter={start} onPointerMove={move} onPointerUp={(e) => e.pointerType !== "mouse" && stop(e)} onPointerLeave={stop} onPointerCancel={stop}>
      <svg aria-hidden="true">
        {lines.map((line, i) => (
          <polyline key={i} points={line.map((p) => p.join(",")).join(" ")} />
        ))}
      </svg>
      <span className="ev-board__name">
        <b>Kiruk</b>
        <span>Mad Scribbler from Tamil Nadu</span>
        <span><span lang="ta">கிறுக்</span> - One who thinks differently</span>
      </span>
      <span className="ev-board__word" data-at="design" lang="ta">வடிவமைப்பு</span>
      <span className="ev-board__word" data-at="both">Code + Design</span>
      <span className="ev-board__word" data-at="trek">Trekker</span>
      <span className="ev-board__word" data-at="life">Life Documenter</span>
      <span className="ev-board__word" data-at="imagine" lang="ta">கற்பனை</span>
      <span className="ev-board__hint" data-gone={lines.some((l) => l.length > 6) || undefined}>
        Move your mouse to scribble
      </span>
    </div>
  );
}

/**
 * components/ui/CustomCursor.tsx, 7a4b2ef (24 July 2025): for a while the mouse
 * pointer on every page was this eye. 40px, a pupil of 7 that sits 10 from the
 * middle and looks away from the centre of the page, and a 200ms blink on
 * press. An eye had been drawn six weeks earlier (7282ed0) but no page used it.
 */
const EYE = 40;
const OFFSET = 10;
const BLINK_MS = 200;

export function EyeMark({ angle, shut }: { angle: number | null; shut: boolean }) {
  const c = EYE / 2;
  const [px, py] = angle === null ? [c, c] : [c + Math.cos(angle) * OFFSET, c + Math.sin(angle) * OFFSET];
  return (
    <svg className="ev-eyemark" viewBox={`0 0 ${EYE} ${EYE}`} width={EYE} height={EYE} aria-hidden="true">
      <ellipse cx={c} cy={c} rx={c - 2} ry={c - 6} fill={shut ? "#22223b" : "#fff"} stroke="#22223b" strokeWidth={2.5} />
      {shut ? null : <circle cx={px} cy={py} r={7} fill="#22223b" />}
    </svg>
  );
}

export function EyeCursor() {
  const [at, setAt] = useState<{ x: number; y: number; angle: number | null }>({ x: 50, y: 50, angle: null });
  const [shut, setShut] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const [x, y] = local(e);
    setAt({ x: (x / r.width) * 100, y: (y / r.height) * 100, angle: Math.atan2(y - r.height / 2, x - r.width / 2) });
  };
  const blink = () => {
    setShut(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShut(false), BLINK_MS);
  };

  return (
    <div className="rf ev ev-cursor" data-rr-skip role="img" aria-label="The eye that was the site's mouse pointer in July 2025. It blinks when you press." onPointerMove={move} onPointerDown={(e) => { move(e); blink(); }}>
      <span style={{ left: `${at.x}%`, top: `${at.y}%` }}>
        <EyeMark angle={at.angle} shut={shut} />
      </span>
    </div>
  );
}

/**
 * components/layout/SketchDigitalSplitLayout.tsx, 430b992 (30 March 2026): the
 * same content twice, handwritten on one side of a torn edge and digital on
 * the other. The edge is that file's own three slow waves and one small one.
 * Then the split was fixed; here it follows the reader. The right half is in
 * 1970's colours, the era the site opened in. The scribble under the words is
 * the reader's own: a pencil line on paper, squares on the screen.
 */
const TEAR = Array.from({ length: 81 }, (_, i) => {
  const u = i / 80;
  const slow = Math.sin(u * Math.PI * 2.35 + 0.45) * 0.5 + Math.sin(u * Math.PI * 4.8 + 1.05) * 0.22 + Math.sin(u * Math.PI * 0.85 + 1.9) * 0.18;
  const notch = 0.28 + 0.72 * Math.sin(u * Math.PI * 6.5 + 0.25) ** 2;
  return [slow + Math.sin(u * Math.PI * 16 + 0.65) * 0.11 * notch, u * 100] as Point;
});
const TEAR_WIDTH = 1.05;

const COLS = 88;
const ROWS = 26;

export function Split({ title, text }: { title: string; text: string }) {
  const [split, setSplit] = useState(50);
  const [paper, screen, edge] = useMemo(() => {
    const pts = TEAR.map(([x, y]) => [split + x * TEAR_WIDTH, y] as Point);
    const css = pts.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`);
    return [
      `polygon(0% 0%, ${css.join(", ")}, 0% 100%)`,
      `polygon(100% 0%, ${css.join(", ")}, 100% 100%)`,
      pts.map((p) => p.map((v) => v.toFixed(2)).join(",")).join(" "),
    ];
  }, [split]);
  const { lines } = useScribble();
  const [pencil, bits] = useMemo(() => [path(fit(lines, COLS - 1, ROWS - 1)), cells(lines, COLS, ROWS)], [lines]);
  const to = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setSplit(Math.min(96, Math.max(4, ((e.clientX - r.left) / r.width) * 100)));
  };
  return (
    <div className="rf ev ev-split" data-rr-skip onPointerDown={to} onPointerMove={to}>
      <div className="ev-split__side" data-side="paper" style={{ clipPath: paper }}>
        <b>{title}</b>
        <span>{text}</span>
        <svg viewBox={`-0.5 -0.5 ${COLS} ${ROWS}`} aria-hidden="true">
          <path d={pencil} />
        </svg>
      </div>
      <div className="ev-split__side" data-side="screen" style={{ clipPath: screen }} aria-hidden="true">
        <b>{title}</b>
        <span>{text}</span>
        <svg viewBox={`0 0 ${COLS} ${ROWS}`} shapeRendering="crispEdges">
          {bits.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width={0.86} height={0.86} />)}
        </svg>
      </div>
      <svg className="ev-split__edge" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={edge} />
      </svg>
      <input type="range" min={4} max={96} value={Math.round(split)} onChange={(e) => setSplit(Number(e.target.value))} aria-label="Move the torn edge between handwriting and screen" />
    </div>
  );
}
