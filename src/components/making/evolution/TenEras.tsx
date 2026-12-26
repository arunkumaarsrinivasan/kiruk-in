"use client";

/**
 * One scribble and one sentence in ten eras, two ways. "Colours only" is what an
 * era was from 7 December 2025 (971a76b): the same page with other tokens.
 * "Its own page" is what it became on 23 May 2026 (a2f569b): a page built the
 * way people built them then. These ten are small models made for this figure,
 * not copies of the real home pages. Styles: ten-eras.css.
 */

import { useMemo, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { cells, fit, path, useScribble, type Line } from "./scribble";
import "./evolution.css";
import "./ten-eras.css";

const W = 320;
const H = 110;

function Pen({ lines, className, children, props }: { lines: Line[]; className?: string; children?: ReactNode; props?: React.SVGProps<SVGPathElement> }) {
  const d = useMemo(() => path(fit(lines, W, H, 9)), [lines]);
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {children}
      <path d={d} fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" {...props} />
    </svg>
  );
}

function Bits({ lines, cols, rows, round, className }: { lines: Line[]; cols: number; rows: number; round?: boolean; className?: string }) {
  const at = useMemo(() => cells(lines, cols, rows), [lines, cols, rows]);
  return (
    <svg className={className} viewBox={`0 0 ${cols} ${rows}`} shapeRendering={round ? undefined : "crispEdges"} aria-hidden="true">
      {at.map(([x, y]) => (round ? <circle key={`${x}-${y}`} cx={x + 0.5} cy={y + 0.5} r={0.3 + 0.18 * Math.sin(x * 0.7 + y)} /> : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />))}
    </svg>
  );
}

/** 1970: no graphics, only characters. */
function Typed({ lines }: { lines: Line[] }) {
  const rows = useMemo(() => {
    const grid = Array.from({ length: 11 }, () => Array<string>(52).fill(" "));
    for (const [x, y] of cells(lines, 52, 11)) grid[y][x] = "*";
    return grid.map((r) => r.join("").trimEnd()).join("\n");
  }, [lines]);
  return <pre aria-hidden="true">{rows}</pre>;
}

const SCENES: Record<string, (p: { text: string; lines: Line[]; open: boolean; setOpen: (v: boolean) => void }) => ReactNode> = {
  "1970": ({ text, lines }) => (
    <>
      <span>$ plot scribble</span>
      <Typed lines={lines} />
      <span>{text}</span>
      <span>
        $ <i className="te-caret" />
      </span>
    </>
  ),
  "1981": ({ text, lines }) => (
    <div className="te-win">
      <b className="te-title"><span>Scribble</span></b>
      <Bits lines={lines} cols={104} rows={34} />
      <p>{text}</p>
    </div>
  ),
  "1991": ({ text, lines, open, setOpen }) => (
    <>
      <b>Scribble</b>
      <p>
        {text} The drawing is in{" "}
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          a separate file
        </button>
        .
      </p>
      {open ? (
        <div className="te-win">
          <b className="te-title"><span>scribble.gif</span></b>
          <Pen lines={lines} props={{ strokeWidth: 2.5 }} />
        </div>
      ) : (
        <p>1 link on this page. Press it.</p>
      )}
    </>
  ),
  "1995": ({ text, lines }) => (
    <>
      <b>~*~ My Scribble ~*~</b>
      <Pen lines={lines} props={{ stroke: "url(#te-rainbow)", strokeWidth: 7 }}>
        <linearGradient id="te-rainbow" x1="0" x2="1">
          {["#ff0040", "#ff9a00", "#ffee00", "#00e84a", "#00b7ff", "#b14dff", "#ff4dd2"].map((c, i) => <stop key={c} offset={i / 6} stopColor={c} />)}
        </linearGradient>
      </Pen>
      <p>{text}</p>
      <hr />
      <span className="te-count" aria-hidden="true">{[..."000152"].map((d, i) => <i key={i}>{d}</i>)}</span>
    </>
  ),
  "1997": ({ text, lines }) => (
    <>
      <div className="te-menu">{["Home", "Scribble", "Links", "Mail"].map((l) => <span key={l} data-on={l === "Scribble" || undefined}>{l}</span>)}</div>
      <div className="te-main">
        <b>Scribble</b>
        <Pen lines={lines} props={{ strokeWidth: 4 }} />
        <p>{text}</p>
      </div>
    </>
  ),
  "2000": ({ text, lines }) => (
    <>
      <Pen lines={lines} props={{ stroke: "url(#te-four)", strokeWidth: 9 }}>
        <linearGradient id="te-four" x1="0" x2="1">
          {["#2a56c6", "#d8342a", "#eeb211", "#2a56c6", "#128a3e", "#d8342a"].flatMap((c, i) => [<stop key={`${c}${i}a`} offset={i / 6} stopColor={c} />, <stop key={`${c}${i}b`} offset={(i + 1) / 6} stopColor={c} />])}
        </linearGradient>
      </Pen>
      <span className="te-field">{text}</span>
      <span className="te-buttons"><i>Search</i><i>I like scribbles</i></span>
    </>
  ),
  "2003": ({ text, lines }) => (
    <div className="te-gel">
      <Pen lines={lines} props={{ stroke: "#fff", strokeWidth: 8 }} />
      <p>{text}</p>
    </div>
  ),
  "2009": ({ text, lines }) => (
    <>
      <span className="te-app"><Pen lines={lines} props={{ stroke: "#fff", strokeWidth: 13 }} /></span>
      <b>Scribble</b>
      <p>{text}</p>
    </>
  ),
  "2013": ({ text, lines }) => (
    <>
      <div className="te-flat"><Pen lines={lines} props={{ stroke: "#fff", strokeWidth: 9 }} /></div>
      <p>{text}</p>
    </>
  ),
  "2026": ({ text, lines }) => (
    <>
      <p className="te-ask">{text}</p>
      <Bits lines={lines} cols={84} rows={28} round />
      <span className="te-field">Ask about this scribble</span>
    </>
  ),
};

export function TenEras({ text, eras }: { text: string; eras: string }) {
  const list = eras.split(/\s+/);
  const [era, setEra] = useState(list[0]);
  const [own, setOwn] = useState(true);
  const [open, setOpen] = useState(false);
  const { lines } = useScribble();
  const Scene = SCENES[era];

  /** The whole row is one strip to run along: the year under the pointer is the year shown. */
  const run = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const k = Math.floor(((e.clientX - r.left) / r.width) * list.length);
    setEra(list[Math.min(list.length - 1, Math.max(0, k))]);
  };

  return (
    <div className="rf ev te" data-rr-skip>
      <div className="te-ways" role="radiogroup" aria-label="How an era is shown">
        {[
          { v: false, when: "December 2025", what: "colours only" },
          { v: true, when: "May 2026", what: "its own page" },
        ].map((w) => (
          <label key={w.when}>
            <input type="radio" name="te-way" checked={own === w.v} onChange={() => setOwn(w.v)} />
            <b>{w.when}</b>, {w.what}
          </label>
        ))}
      </div>

      <div className="te-page" data-era-surface={era} data-era={own ? era : undefined}>
        {own && Scene ? (
          Scene({ text, lines, open, setOpen })
        ) : (
          <div className="te-same">
            <Pen lines={lines} />
            <p>{text}</p>
          </div>
        )}
      </div>

      <div className="te-years" role="radiogroup" aria-label="Era" style={{ "--n": list.length } as CSSProperties} onPointerDown={run} onPointerMove={run}>
        {list.map((y) => (
          <label key={y}>
            <input type="radio" name="te-era" value={y} checked={era === y} onChange={() => setEra(y)} />
            <span>{y}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
