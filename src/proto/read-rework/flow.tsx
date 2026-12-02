"use client";

/**
 * PROTO read-rework, round 3: text that is set by hand, on every frame.
 *
 * Pretext (@chenglou/pretext, MIT) measures a paragraph once and then breaks
 * it into lines by arithmetic alone. So a line can be any width, each line a
 * different one, and the widths can change on every frame without the
 * browser laying anything out. That is what these figures are made of: the
 * words of a paragraph making room for a pupil that opens and closes, set
 * inside an eye opening that blinks, or laid out so the stops of a reading
 * eye can be placed on real letters.
 *
 * A figure is looked at, not read aloud. It plays itself when the lesson
 * reaches it, a word of the lesson can drive it (`["fig", id, command]` in
 * score.ts sends `rr:fig`), and it always answers the pointer by itself.
 * Every figure keeps an <svg> in its markup from the first render: the
 * lesson and narrate.py count blocks the same way, and a block with no words
 * and no picture is not counted.
 */

import { layoutNextLine, prepareWithSegments, type LayoutCursor, type PreparedTextWithSegments } from "@chenglou/pretext";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./flow.css";

type Seg = [number, number];
interface Line {
  x: number;
  y: number;
  text: string;
  width: number;
}

/** Sets a paragraph in as few rows as it needs, from `rows` up: a narrower figure gets taller, never cut. */
function fit(base: number, layOut: (rows: number) => { lines: Line[]; done: boolean }): { lines: Line[]; rows: number } {
  for (let rows = base; rows < base + 14; rows++) {
    const r = layOut(rows);
    if (r.done) return { lines: r.lines, rows };
  }
  return { lines: layOut(base + 14).lines, rows: base + 14 };
}

/** Sets a paragraph row by row. `segsAt` says where words may go on a row; a row can have no room, or two rooms. */
function flow(p: PreparedTextWithSegments, lh: number, rows: number, segsAt: (mid: number, row: number) => Seg[], centre = false, least = 44): Line[] & { done?: boolean } {
  const out: Line[] & { done?: boolean } = [];
  // pretext 0.0.3 (the version sketch-ink is written against): layoutNextLine(prepared, start, width)
  let cursor: LayoutCursor = { segmentIndex: 0, graphemeIndex: 0 };
  let started = false;
  for (let row = 0; row < rows; row++) {
    for (const [x0, x1] of segsAt(row * lh + lh / 2, row)) {
      if (x1 - x0 < least) continue;
      const line = layoutNextLine(p, cursor, x1 - x0);
      if (!line) {
        out.done = true;
        return out;
      }
      out.push({ x: centre ? x0 + (x1 - x0 - line.width) / 2 : x0, y: row * lh, text: line.text, width: line.width });
      cursor = line.end;
      started = true;
    }
  }
  out.done = started ? !layoutNextLine(p, cursor, 1e6) : false;
  return out;
}

interface Type {
  prepared: PreparedTextWithSegments;
  lh: number;
  w: number;
  measure: (s: string) => number;
}

/** The paragraph, measured in the face the era gives this element. Measured again when the width or the era changes. */
function useType(text: string) {
  const ref = useRef<HTMLDivElement>(null);
  const [type, setType] = useState<Type | null>(null);
  useEffect(() => {
    const el = ref.current;
    const ctx = document.createElement("canvas").getContext("2d");
    if (!el || !ctx) return;
    let live = true;
    const read = () => {
      // a figure the flow has hidden (the stage shows its twin) has no face to measure
      if (!live || !el.getClientRects().length) return;
      const cs = getComputedStyle(el);
      if (!cs.fontSize || !cs.fontFamily) return;
      const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const measure = (s: string) => {
        ctx.font = font;
        return ctx.measureText(s).width;
      };
      setType({ prepared: prepareWithSegments(text, font), lh: parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.55, w: el.clientWidth, measure });
    };
    const soon = () => void document.fonts.ready.then(read);
    soon();
    const ro = new ResizeObserver(soon);
    ro.observe(el);
    const surface = el.closest("[data-era-surface]");
    const mo = new MutationObserver(soon);
    if (surface) mo.observe(surface, { attributes: true, attributeFilter: ["data-era-surface"] });
    return () => {
      live = false;
      ro.disconnect();
      mo.disconnect();
    };
  }, [text]);
  return [ref, type] as const;
}

/** A lesson's word can drive a figure: fx.ts sends `rr:fig` with the figure's id and a command. */
function useFig(id: string, on: (cmd: string) => void) {
  const fn = useRef(on);
  fn.current = on;
  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; cmd: string }>).detail;
      if (d?.id === id) fn.current(d.cmd);
    };
    window.addEventListener("rr:fig", h);
    return () => window.removeEventListener("rr:fig", h);
  }, [id]);
}

/** A number that moves to its target over a set time, one frame at a time. */
function useTween(start: number) {
  const [v, setV] = useState(start);
  const cur = useRef(start);
  const raf = useRef(0);
  const to = useCallback((target: number, ms: number, done?: () => void) => {
    cancelAnimationFrame(raf.current);
    const from = cur.current;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = ms <= 0 ? 1 : Math.min(1, (now - t0) / ms);
      cur.current = from + (target - from) * (1 - (1 - k) ** 3);
      setV(cur.current);
      if (k < 1) raf.current = requestAnimationFrame(step);
      else done?.();
    };
    raf.current = requestAnimationFrame(step);
  }, []);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return [v, to] as const;
}

const Lines = ({ lines }: { lines: Line[] }) => (
  <>
    {lines.map((l, i) => (
      <span key={i} className="fl-line" style={{ transform: `translate(${l.x.toFixed(1)}px, ${l.y}px)` }}>
        {l.text}
      </span>
    ))}
  </>
);

/* ---------- the stops of a reading eye, and the window of one stop ---------- */

const READ_TEXT =
  "The eye does not see a line of text. It sees one small sharp patch, about as wide as a short word, and a soft ring around it. It carries that patch along the line in jumps, and the brain joins the stops into a sentence you believe you read in one smooth pass.";

interface Stop {
  line: number;
  ch: number;
  ms: number;
}

/**
 * `mode="stops"`: the eye's stops along real lines, at the speed of a reader
 * (about a quarter second a stop, seven to nine letters a jump, a long jump
 * back at the end of a line that lands short and is corrected).
 * `mode="window"`: what one stop gets: the centre sharp, three or four
 * letters to the left and about fourteen to the right still legible, the
 * rest a blur. The pointer is the stop in both.
 */
export function ReadingFig({ id, mode, text: given }: { id: string; mode: "stops" | "window"; text?: string }) {
  const text = given ?? READ_TEXT;
  const [ref, type] = useType(text);
  const lines = useMemo(() => (type ? flow(type.prepared, type.lh, 40, () => [[0, type.w]]) : []), [type]);
  const [fix, setFix] = useState<{ line: number; ch: number } | null>(mode === "window" ? { line: 0, ch: 9 } : null);
  const [trail, setTrail] = useState<{ line: number; ch: number }[]>([]);
  const timers = useRef<number[]>([]);
  const stopAll = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => stopAll, []);

  const xOf = (line: number, ch: number) => (type && lines[line] ? lines[line].x + type.measure(lines[line].text.slice(0, ch)) + type.measure(lines[line].text.slice(ch, ch + 1) || "n") / 2 : 0);

  const run = useCallback(
    (regress: boolean) => {
      stopAll();
      const seq: Stop[] = [];
      lines.forEach((l, i) => {
        const len = l.text.trimEnd().length;
        // the long jump back lands short of the left edge, then a small one corrects it
        if (i > 0) seq.push({ line: i, ch: Math.min(8, len - 1), ms: 150 });
        for (let ch = 3; ch < len - 1; ch += 8) {
          seq.push({ line: i, ch, ms: 240 });
          // about one jump in ten goes back
          if (regress && i === 0 && ch === 19) seq.push({ line: i, ch: 9, ms: 240 }, { line: i, ch: 19, ms: 200 });
        }
      });
      setTrail([]);
      let t = 200;
      seq.forEach((s) => {
        timers.current.push(
          window.setTimeout(() => {
            setFix({ line: s.line, ch: s.ch });
            if (mode === "stops") setTrail((tr) => [...tr.slice(-7), { line: s.line, ch: s.ch }]);
          }, t),
        );
        t += s.ms;
      });
    },
    [lines, mode],
  );

  useFig(id, (cmd) => run(cmd === "regress"));

  const onMove = (e: React.PointerEvent) => {
    if (!type || !lines.length) return;
    stopAll();
    const r = e.currentTarget.getBoundingClientRect();
    const line = Math.max(0, Math.min(lines.length - 1, Math.floor((e.clientY - r.top) / type.lh)));
    const x = e.clientX - r.left - lines[line].x;
    const s = lines[line].text;
    let ch = 0;
    while (ch < s.length - 1 && type.measure(s.slice(0, ch + 1)) < x) ch++;
    setFix({ line, ch });
    if (mode === "stops") setTrail((tr) => (tr.at(-1)?.line === line && Math.abs((tr.at(-1)?.ch ?? 0) - ch) < 6 ? tr : [...tr.slice(-7), { line, ch }]));
  };

  const lh = type?.lh ?? 28;
  return (
    <div className="fl" data-fig={id} data-kind={mode} data-rest={mode === "stops" ? 5200 : 4200}>
      <div ref={ref} className="fl-box" style={{ height: Math.max(3, lines.length) * lh }} onPointerMove={onMove}>
        {lines.map((l, i) => {
          const s = l.text;
          const here = mode === "window" && fix?.line === i ? fix.ch : -1;
          const cut = here < 0 ? [] : [Math.max(0, here - 4), Math.max(0, here - 3), Math.min(s.length, here + 4), Math.min(s.length, here + 15)];
          return (
            <span key={i} className="fl-line" style={{ transform: `translate(${l.x}px, ${l.y}px)` }}>
              {mode !== "window" ? (
                s
              ) : here < 0 ? (
                <span data-see="far">{s}</span>
              ) : (
                <>
                  <span data-see="far">{s.slice(0, cut[0])}</span>
                  <span data-see="near">{s.slice(cut[0], cut[1])}</span>
                  <span data-see="sharp">{s.slice(cut[1], cut[2])}</span>
                  <span data-see="near">{s.slice(cut[2], cut[3])}</span>
                  <span data-see="far">{s.slice(cut[3])}</span>
                </>
              )}
            </span>
          );
        })}
        <svg className="fl-over" aria-hidden="true">
          {mode === "stops"
            ? trail.map((t, i) => <circle key={`${i}-${t.line}-${t.ch}`} className="fl-stop" cx={xOf(t.line, t.ch)} cy={t.line * lh + lh / 2} r={5} opacity={0.25 + (0.6 * (i + 1)) / trail.length} />)
            : null}
          {fix && mode === "stops" ? <circle className="fl-gaze" cx={xOf(fix.line, fix.ch)} cy={fix.line * lh + lh / 2} r={lh * 0.52} /> : null}
        </svg>
      </div>
    </div>
  );
}

/* ---------- the pupil: the words make room for it ---------- */

const PUPIL_TEXT =
  "Light comes in through the pupil, the dark opening at the centre of the iris. Two muscles set its width. One closes it in bright light, within a fraction of a second. The other opens it in the dark, and takes its time. A wide pupil lets in more light but softens the edges of the picture, as a wide aperture does on a camera. A narrow one sharpens them. So a bright page is read through a small, sharp opening, and a dark page through a wide, soft one. Every screen you have looked at has been setting this for you, and you have never once felt it move.";

/** About 2 mm across in bright light, about 8 in the dark. The paragraph is set again around it on every frame. */
export function PupilFig({ id, text: given }: { id: string; text?: string }) {
  const text = given ?? PUPIL_TEXT;
  const [ref, type] = useType(text);
  // 0 dark (wide open) … 1 bright (closed down)
  const [light, to] = useTween(0);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const w = type?.w ?? 0;
  const lh = type?.lh ?? 28;
  const perMm = Math.max(9, Math.min(20, w / 22));
  const mm = 8 - 6 * light;
  const r = (mm * perMm) / 2;
  // tall enough for the widest pupil, so the paragraph does not change height as the light changes
  const rowsFor = useMemo(() => {
    if (!type) return 9;
    const R8 = (8 * perMm) / 2 + 14;
    return fit(9, (rows) => {
      const h = rows * lh;
      const lines = flow(type.prepared, lh, rows, (mid) => {
        const dy = Math.abs(mid - h / 2);
        if (dy >= R8) return [[0, w]];
        const half = Math.sqrt(R8 * R8 - dy * dy);
        return [
          [0, w / 2 - half],
          [w / 2 + half, w],
        ];
      });
      return { lines, done: Boolean(lines.done) };
    }).rows;
  }, [type, lh, w, perMm]);
  const rows = rowsFor;
  const h = rows * lh;
  const lines = useMemo(() => {
    if (!type) return [];
    const pad = r + 14;
    return flow(type.prepared, lh, rows, (mid) => {
      const dy = Math.abs(mid - h / 2);
      if (dy >= pad) return [[0, w]];
      const half = Math.sqrt(pad * pad - dy * dy);
      return [
        [0, w / 2 - half],
        [w / 2 + half, w],
      ];
    });
  }, [type, r, lh, h, w, rows]);

  useFig(id, (cmd) => {
    window.clearTimeout(timer.current);
    // it closes fast and reopens slowly
    if (cmd === "bright") to(1, 160);
    else if (cmd === "dark") to(0, 1900);
    else {
      to(1, 160);
      timer.current = window.setTimeout(() => to(0, 1900), 1500);
    }
  });

  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" && e.buttons === 0) return;
    const b = e.currentTarget.getBoundingClientRect();
    window.clearTimeout(timer.current);
    to(Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), 0);
  };

  return (
    <div className="fl" data-fig={id} data-kind="pupil" data-rest={4600}>
      <div ref={ref} className="fl-box fl-box--clip" style={{ height: h, ["--fl-light" as string]: light.toFixed(3) }} onPointerMove={onMove} onPointerDown={onMove}>
        <Lines lines={lines} />
        <svg className="fl-over" aria-hidden="true">
          <circle className="fl-pupil" cx={w / 2} cy={h / 2} r={Math.max(0, r)} />
        </svg>
      </div>
      <div className="fl-scale" aria-hidden="true">
        <span>dark room</span>
        <i style={{ transform: `scaleX(${light.toFixed(3)})` }} />
        <b>{mm.toFixed(1)} mm</b>
        <span>bright page</span>
      </div>
    </div>
  );
}

/* ---------- the lids: the paragraph set inside an eye opening ---------- */

const LIDS_TEXT =
  "A blink is the lid wiping the eye clean. It can take a third of a second from start to finish, and for part of that the eye sees nothing at all. The brain hides the gap. It holds the last picture across the dark, and when the lid lifts, the world is exactly where you left it.";

/** The paragraph lives between two lids. A blink closes them and the words have nowhere to be. */
export function LidsFig({ id, text: given }: { id: string; text?: string }) {
  const text = given ?? LIDS_TEXT;
  const [ref, type] = useType(text);
  const [open, to] = useTween(1);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const w = type?.w ?? 0;
  const lh = type?.lh ?? 28;
  const lidRows = useCallback(
    (rows: number, aOf: number) => {
      if (!type) return [] as Line[] & { done?: boolean };
      const h = rows * lh;
      const a = (aOf * h) / 2;
      if (a < lh * 0.6) return [] as Line[] & { done?: boolean };
      return flow(
        type.prepared,
        lh,
        rows,
        (mid) => {
          const dy = Math.abs(mid - h / 2) + lh * 0.45;
          if (dy >= a) return [];
          const half = Math.sqrt(1 - dy / a) * (w / 2) - 10;
          return [[w / 2 - half, w / 2 + half]];
        },
        true,
        // a row at the tip of the opening would hold one stranded word
        Math.min(220, w * 0.4),
      );
    },
    [type, lh, w],
  );
  // the eye opening is as tall as the paragraph needs when fully open
  const rows = useMemo(() => (type ? fit(9, (n) => {
    const lines = lidRows(n, 1);
    return { lines, done: Boolean(lines.done) };
  }).rows : 9), [type, lidRows]);
  const h = rows * lh;
  const a = (open * h) / 2;
  const lines = useMemo(() => lidRows(rows, open), [lidRows, rows, open]);

  const blink = useCallback(() => {
    window.clearTimeout(timer.current);
    to(0, 110, () => {
      timer.current = window.setTimeout(() => to(1, 260), 90);
    });
  }, [to]);
  useFig(id, blink);

  return (
    <div className="fl" data-fig={id} data-kind="lids" data-rest={3600}>
      <div ref={ref} className="fl-box" style={{ height: h }} onPointerDown={blink} role="button" tabIndex={0} aria-label="Blink" onKeyDown={(e) => (e.key === "Enter" || e.key === " " ? (e.preventDefault(), blink()) : undefined)}>
        <Lines lines={lines} />
        <svg className="fl-over" aria-hidden="true">
          <path className="fl-lid" d={`M 0 ${h / 2} Q ${w / 2} ${h / 2 - 2 * a} ${w} ${h / 2}`} />
          <path className="fl-lid" d={`M 0 ${h / 2} Q ${w / 2} ${h / 2 + 2 * a} ${w} ${h / 2}`} />
        </svg>
      </div>
    </div>
  );
}

/*
 * What a lesson's MDX can use, beside the making-of components (data.ts puts
 * them in the scope). Each takes its own paragraph: <Pupil text="…" />. The id
 * is what the score's ["fig", id, command] calls; one of each kind a page.
 */
type FigProps = { id?: string; text?: string };
export const Stops = ({ id = "stops", text }: FigProps) => <ReadingFig id={id} mode="stops" text={text} />;
export const Window = ({ id = "window", text }: FigProps) => <ReadingFig id={id} mode="window" text={text} />;
export const Pupil = ({ id = "pupil", text }: FigProps) => <PupilFig id={id} text={text} />;
export const Lids = ({ id = "lids", text }: FigProps) => <LidsFig id={id} text={text} />
