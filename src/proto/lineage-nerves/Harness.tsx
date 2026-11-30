"use client";

/**
 * Throwaway (/proto/lineage-nerves): the making-of lineage as a pupil dial,
 * on the real reading surface with real data. Pick the entry (or the hub) and
 * the era at the top right. Keys: 1–2 or ←/→ switch how the arc is ordered.
 */

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MAKING_FONT_VARS } from "@/components/making/fonts";
import { ReadEraSurface } from "@/components/read/ReadEraSurface";
import { ReadShell, type RailGroup } from "@/components/read/ReadShell";
import { IrisMap, type Order } from "./Iris";
import type { PEdge, PNode } from "./model";
import "./iris.css";

const VARIANTS: { name: string; order: Order }[] = [
  { name: "By kind", order: "kind" },
  { name: "By time", order: "time" },
];

const ERAS = ["1970", "1981", "1991", "1995", "1997", "2000", "2003", "2009", "2013", "2026"];
const CAPTION = "Point at an entry, or tab to it, to send its links through the pupil.";

export function Harness({ nodes, edges, rail }: { nodes: PNode[]; edges: PEdge[]; rail: RailGroup[] }) {
  const [v, setV] = useState(0);
  const [entry, setEntry] = useState("loader-eye");
  const [era, setEra] = useState("1970");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const vi = (parseInt(q.get("v") ?? "1", 10) || 1) - 1;
    if (vi >= 0 && vi < VARIANTS.length) setV(vi);
    const e = q.get("e");
    if (e && (e === "hub" || nodes.some((n) => n.slug === e))) setEntry(e);
    const er = q.get("era");
    if (er && ERAS.includes(er)) setEra(er);
    setReady(true);
  }, [nodes]);

  useEffect(() => {
    if (!ready) return;
    const url = new URL(location.href);
    url.searchParams.set("v", String(v + 1));
    url.searchParams.set("e", entry);
    url.searchParams.set("era", era);
    history.replaceState(null, "", url);
  }, [v, entry, era, ready]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= VARIANTS.length) setV(num - 1);
      else if (t.closest(".ir")) return;
      else if (e.key === "ArrowRight") setV((x) => (x + 1) % VARIANTS.length);
      else if (e.key === "ArrowLeft") setV((x) => (x - 1 + VARIANTS.length) % VARIANTS.length);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const here = useMemo(() => nodes.find((n) => n.slug === entry), [nodes, entry]);
  const V = VARIANTS[v];
  const trail = here ? [{ label: "Read", href: "/notebook" }, { label: "Making", href: "/making" }, { label: here.title }] : [{ label: "Read", href: "/notebook" }, { label: "Making" }];

  return (
    <>
      <ReadEraSurface era={era} trail={trail} className={`era-blog-surface read-surface ${MAKING_FONT_VARS}`}>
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
            <section className="mk-section mk-wide" aria-labelledby="ir-lineage-h">
              <h2 id="ir-lineage-h" className="mk-label">
                Lineage
              </h2>
              <IrisMap key={`${v}-${entry}`} nodes={nodes} edges={edges} here={here?.slug} order={V.order} caption={CAPTION} />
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
      </div>

      <Picker names={VARIANTS.map((x) => x.name)} current={v} onPick={setV} />
    </>
  );
}

function Picker({ names, current, onPick }: { names: string[]; current: number; onPick: (i: number) => void }) {
  const nav = useRef<HTMLElement>(null);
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
    <nav ref={nav} className="proto-picker" aria-label="Prototype variants" data-ready={ready ? "" : undefined}>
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
