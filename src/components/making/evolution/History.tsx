"use client";

/**
 * The page's spine: every commit that made this site, on one line you can drag.
 * A stroke up is what a commit wrote, a stroke down is what it threw away, and
 * the picture above is the site as it stood that day, rebuilt from the commit
 * and photographed (shots.ts). Gaps are the weeks nothing was pushed.
 *
 * A mark under the line is a version there is a picture of; the picture above can
 * be dragged too. The last picture stays until the next one has loaded.
 *
 * The pointer picks the nearest stroke by where it is drawn (the quiet weeks
 * take room, so strokes are not evenly spaced). The arrow keys and a screen
 * reader work a real range input underneath. Nothing moves until the reader
 * moves it.
 */

import Image from "next/image";
import { useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import rows from "./commits.json";
import { SHOTS } from "./shots";
import "./evolution.css";

type Row = [hash: string, date: string, subject: string, added: number, removed: number];
const COMMITS = rows as unknown as Row[];

/** Weeks without a push longer than this are drawn as a gap. */
const QUIET_DAYS = 21;
const STEP = 6;
const GAP = 16;
const UP = 64;
const DOWN = 40;

const DAY = 86_400_000;
const time = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const long = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const n = new Intl.NumberFormat("en-GB");
/** Commits run from 1 line to 45,000: a square root keeps the small ones visible and the large ones honest. */
const MOST = Math.max(...COMMITS.map((c) => Math.max(c[3], c[4])));
const tall = (lines: number, room: number) => (lines ? Math.max(1.5, Math.sqrt(lines / MOST) * room) : 0);

const LINE = (() => {
  let x = STEP;
  const quiet: { x: number; days: number }[] = [];
  const at = COMMITS.map((c, i) => {
    if (i) {
      const days = Math.round((time(c[1]) - time(COMMITS[i - 1][1])) / DAY);
      if (days >= QUIET_DAYS) {
        quiet.push({ x: x + GAP / 2 + STEP / 2, days });
        x += GAP;
      }
      x += STEP;
    }
    return x;
  });
  return { at, quiet, w: x + STEP };
})();

const index = new Map(COMMITS.map((c, i) => [c[0], i]));
/** Each picture stands from its own commit until the next picture's. */
const PLACED = SHOTS.map((s) => ({ ...s, i: index.get(s.hash) ?? 0 })).sort((a, b) => a.i - b.i);
const shotAt = (i: number): (typeof PLACED)[number] => PLACED.filter((s) => s.i <= i).at(-1) ?? PLACED[0];

function nearest(e: ReactPointerEvent<HTMLElement>): number {
  const r = e.currentTarget.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * LINE.w;
  let best = 0;
  for (let k = 1; k < LINE.at.length; k++) if (Math.abs(LINE.at[k] - x) < Math.abs(LINE.at[best] - x)) best = k;
  return best;
}

export function History() {
  const [i, setI] = useState(PLACED[0]?.i ?? 0);
  const [, date, subject, added, removed] = COMMITS[i];
  const shot = shotAt(i);
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(new Set());
  const [last, setLast] = useState(shot);
  if (loaded.has(shot.hash) && last !== shot) setLast(shot);
  // the pictures either side are fetched ahead, so a drag rarely waits
  const near = useMemo(() => {
    const k = PLACED.indexOf(shot);
    const list = PLACED.slice(Math.max(0, k - 1), k + 2);
    return list.includes(last) ? list : [last, ...list];
  }, [shot, last]);

  const drag = {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      setI(nearest(e));
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.buttons) setI(nearest(e));
    },
  };

  return (
    <figure className="rf ev" data-rr-skip>
      <div className="mk-frame ev-pic" {...drag}>
        {near.map((s) => (
          <Image
            key={s.hash}
            src={s.src}
            alt={s === last ? s.alt : ""}
            aria-hidden={s !== last}
            data-on={s === last || undefined}
            draggable={false}
            onLoad={() => setLoaded((have) => new Set(have).add(s.hash))}
            width={1440}
            height={900}
            sizes="(min-width: 800px) 760px, 100vw"
          />
        ))}
      </div>

      <div className="ev-line" {...drag} onPointerMove={(e) => setI(nearest(e))}>
        <svg viewBox={`0 0 ${LINE.w} ${UP + DOWN + 2}`} preserveAspectRatio="none" aria-hidden="true">
          {COMMITS.map((c, k) => (
            <g key={c[0]} data-at={k === i ? "here" : k < i ? "before" : undefined}>
              <line x1={LINE.at[k]} x2={LINE.at[k]} y1={UP} y2={UP - tall(c[3], UP)} />
              <line className="ev-cut" x1={LINE.at[k]} x2={LINE.at[k]} y1={UP + 2} y2={UP + 2 + tall(c[4], DOWN)} />
            </g>
          ))}
        </svg>
        {PLACED.map((s) => (
          <i key={s.hash} data-on={s === shot || undefined} style={{ left: `${(LINE.at[s.i] / LINE.w) * 100}%` }} aria-hidden="true" />
        ))}
        <span className="ev-mark" style={{ left: `${(LINE.at[i] / LINE.w) * 100}%` }} aria-hidden="true" />
        <input
          type="range"
          min={0}
          max={COMMITS.length - 1}
          value={i}
          onChange={(e) => setI(Number(e.target.value))}
          aria-label="Move through every commit"
          aria-valuetext={`${long.format(time(date))}. ${subject}. ${shot.name}`}
        />
      </div>

      <div className="ev-read">
        <b>{shot.name}</b>
        <span className="ev-when">{long.format(time(date))}</span>
        <span className="ev-what">{subject}</span>
        <span className="ev-lines">
          {n.format(added)} lines in{removed ? `, ${n.format(removed)} thrown away` : ""}
        </span>
      </div>
    </figure>
  );
}
