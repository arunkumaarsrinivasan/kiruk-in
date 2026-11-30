"use client";

/**
 * Throwaway (/proto/lineage-nerves): the making-of lineage as a half watch
 * dial, round 3. Four ways to wear it behind a picker (round 2 kept as the
 * baseline), on the real reading surface with real data. Top right: the map
 * (an entry or the hub), the era, and how many entries (the scale test adds
 * made-up ones). Keys: 1–4 switch direction.
 */

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MAKING_FONT_VARS } from "@/components/making/fonts";
import { ReadEraSurface } from "@/components/read/ReadEraSurface";
import { ReadShell, type RailGroup } from "@/components/read/ReadShell";
import { Bezel } from "./dial/Bezel";
import { synth, type TrailMap } from "./dial/data";
import { Orbits } from "./dial/Orbits";
import { Registers } from "./dial/Registers";
import { IrisMap } from "./Iris";
import type { PEdge, PNode } from "./model";
import "./iris.css";
import "./dial/dial.css";

interface DialProps {
  nodes: PNode[];
  edges: PEdge[];
  here?: string;
  era: string;
  trail: TrailMap;
}
const VARIANTS: { name: string; render: (p: DialProps) => ReactNode }[] = [
  {
    name: "Round 2",
    render: (p) => <IrisMap nodes={p.nodes} edges={p.edges} here={p.here} order="kind" caption="Point at an entry, or tab to it, to send its links through the pupil." />,
  },
  { name: "Orbits", render: (p) => <Orbits {...p} /> },
  { name: "Bezel", render: (p) => <Bezel {...p} /> },
  { name: "Registers", render: (p) => <Registers {...p} /> },
];

const ERAS = ["1970", "1981", "1991", "1995", "1997", "2000", "2003", "2009", "2013", "2026"];
const SIZES = [0, 60, 200];

export function Harness({ nodes, edges, rail, trail }: { nodes: PNode[]; edges: PEdge[]; rail: RailGroup[]; trail: TrailMap }) {
  const [v, setV] = useState(1);
  const [entry, setEntry] = useState("loader-eye");
  const [era, setEra] = useState("1970");
  const [size, setSize] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const vi = (parseInt(q.get("v") ?? "2", 10) || 2) - 1;
    if (vi >= 0 && vi < VARIANTS.length) setV(vi);
    const e = q.get("e");
    if (e && (e === "hub" || nodes.some((n) => n.slug === e))) setEntry(e);
    const er = q.get("era");
    if (er && ERAS.includes(er)) setEra(er);
    const n = parseInt(q.get("n") ?? "0", 10);
    if (SIZES.includes(n)) setSize(n);
    setReady(true);
  }, [nodes]);

  useEffect(() => {
    if (!ready) return;
    const url = new URL(location.href);
    url.searchParams.set("v", String(v + 1));
    url.searchParams.set("e", entry);
    url.searchParams.set("era", era);
    if (size) url.searchParams.set("n", String(size));
    else url.searchParams.delete("n");
    history.replaceState(null, "", url);
  }, [v, entry, era, size, ready]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (t.closest(".dl, .ir")) return;
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= VARIANTS.length) setV(num - 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const data = useMemo(() => synth(nodes, edges, size), [nodes, edges, size]);
  const here = useMemo(() => nodes.find((n) => n.slug === entry), [nodes, entry]);
  const V = VARIANTS[v];
  const navTrail = here
    ? [{ label: "Read", href: "/notebook" }, { label: "Making", href: "/making" }, { label: here.title }]
    : [{ label: "Read", href: "/notebook" }, { label: "Making" }];

  return (
    <>
      <ReadEraSurface era={era} trail={navTrail} className={`era-blog-surface read-surface ${MAKING_FONT_VARS}`}>
        <ReadShell rail={rail}>
          <article className="read-article" data-blueprint="making-entry">
            <header className="mb-10">
              <p className="mk-label mk-crumb mb-3">
                <Link href="/notebook">Read</Link> / <Link href="/making">Making</Link>
                {here ? ` / ${here.kindLabel}` : null}
              </p>
              <h1 className="era-blog-title mb-4 text-4xl leading-[1.08] md:text-6xl" style={{ color: "var(--text-main)", fontFamily: "var(--font-heading)" }}>
                {here ? here.title : "How this was made"}
              </h1>
              <p className="era-lede border-l pl-4 text-lg leading-relaxed text-pretty md:text-xl" style={{ borderColor: "var(--text-main)", color: "var(--text-muted)" }}>
                {here
                  ? here.tldr
                  : "This site opens on one eye, seen through ten eras of screens. Every part has its own page, and every page ends in a map of what it came from, what it is built with, what it obeys and what was thrown away to reach it."}
              </p>
            </header>
            <section className="mk-section mk-wide" aria-labelledby="dl-lineage-h">
              <h2 id="dl-lineage-h" className="mk-label">
                Lineage
              </h2>
              <div key={`${v}-${entry}-${size}`}>{V.render({ nodes: data.nodes, edges: data.edges, here: here?.slug, era, trail })}</div>
            </section>
          </article>
        </ReadShell>
      </ReadEraSurface>

      <div className="proto-controls" role="group" aria-label="Prototype data">
        <label>
          <span>Map</span>
          <select value={entry} onChange={(e) => setEntry(e.target.value)}>
            <option value="hub">Hub (every entry)</option>
            {nodes.map((n) => (
              <option key={n.slug} value={n.slug}>
                {n.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Era</span>
          <select value={era} onChange={(e) => setEra(e.target.value)}>
            {ERAS.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Entries</span>
          <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
            {SIZES.map((x) => (
              <option key={x} value={x}>
                {x ? `${x} (test)` : `${nodes.length} (real)`}
              </option>
            ))}
          </select>
        </label>
      </div>

      <Picker names={VARIANTS.map((x) => x.name)} current={v} onPick={setV} />
    </>
  );
}

function Picker({ names, current, onPick }: { names: string[]; current: number; onPick: (i: number) => void }) {
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const [box, setBox] = useState({ w: 0, x: 0 });
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const move = () => {
      const el = items.current[current];
      if (el) setBox({ w: el.offsetWidth, x: el.offsetLeft });
    };
    move();
    window.addEventListener("resize", move);
    return () => window.removeEventListener("resize", move);
  }, [current]);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <nav className="proto-picker" aria-label="Prototype variants" data-ready={ready ? "" : undefined}>
      <span className="proto-picker-highlight" aria-hidden="true" style={{ width: box.w, transform: `translateX(${box.x}px)` }} />
      {names.map((n, i) => (
        <button
          key={n}
          ref={(el) => {
            items.current[i] = el;
          }}
          type="button"
          className="proto-picker-item"
          data-active={i === current ? "" : undefined}
          aria-current={i === current ? "true" : undefined}
          onClick={() => onPick(i)}
        >
          {n}
        </button>
      ))}
    </nav>
  );
}
