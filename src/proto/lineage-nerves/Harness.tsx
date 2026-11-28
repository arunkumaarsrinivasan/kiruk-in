"use client";

/**
 * Throwaway (/proto/lineage-nerves): three ways to draw the making-of lineage
 * as an eye and its nerves, behind a picker, on the real reading surface with
 * real data. Pick the entry (or the hub) and the era at the top right.
 * Keys: 1–3 or ←/→ switch direction.
 */

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MAKING_FONT_VARS } from "@/components/making/fonts";
import { ReadEraSurface } from "@/components/read/ReadEraSurface";
import { ReadShell, type RailGroup } from "@/components/read/ReadShell";
import { layoutFundus } from "./fundus";
import { buildScope, type PEdge, type PNode, type Scope } from "./model";
import { NerveMap, type Drawing } from "./NerveMap";
import { layoutNeuron } from "./neuron";
import { layoutPathway } from "./pathway";
import "./nerves.css";

const VARIANTS: { name: string; layout: (s: Scope, w: number) => Drawing; caption: (hub: boolean) => string }[] = [
  {
    name: "Fundus",
    layout: layoutFundus,
    caption: (hub) =>
      hub
        ? "The retina seen through the pupil. Every entry sends a fibre into the optic disc, which is the site. Fibres run in their real bundles: interfaces from central vision, patterns above, principles below, sources from the nose side, dead ends cut short. Arcs between points are the links. Point at an entry to send its signal."
        : "The retina seen through the pupil. This entry is the optic disc. Each fibre brings in something it was made from, along the path real fibres take; vessels carry out to what it fed. Further out is older. Point at an entry to send its signal.",
  },
  {
    name: "Pathway",
    layout: layoutPathway,
    caption: (hub) =>
      hub
        ? "The visual pathway as four stations: light (sources, and what the iris stopped), retina and nerve (patterns), the LGN relay (principles) and the cortex, where the signal becomes a picture (interfaces). Point at an entry to send its signal."
        : "The eye in section. What this was made from is light in front of it, dated on the axis; each ray crosses at the lens and lands on the retina. Dead ends are light the iris stopped. What it fed lies past the brain's relay. Point at an entry to send its signal.",
  },
  {
    name: "Neuron",
    layout: layoutNeuron,
    caption: (hub) =>
      hub
        ? "A slice of retina drawn the way Cajal drew it. Photoreceptors take the light in, bipolar cells carry it, ganglion cells send it down the optic nerve, and horizontal cells run under them all. Point at an entry to send its signal."
        : "This entry is one nerve cell. What it was made from arrives on its dendrites, older inputs further out; dead ends are pruned branches. What it fed hangs off the axon. Point at an input to make the cell fire.",
  },
];

const ERAS = [
  { id: "1970", name: "1970" },
  { id: "2013", name: "2013" },
];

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
    if (er && ERAS.some((x) => x.id === er)) setEra(er);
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
      else if (t.closest(".nv")) return;
      else if (e.key === "ArrowRight") setV((x) => (x + 1) % VARIANTS.length);
      else if (e.key === "ArrowLeft") setV((x) => (x - 1 + VARIANTS.length) % VARIANTS.length);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const scope = useMemo(() => buildScope(nodes, edges, entry), [nodes, edges, entry]);
  const here = scope.here;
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
            <section className="mk-section mk-wide" aria-labelledby="nv-lineage-h">
              <h2 id="nv-lineage-h" className="mk-label">
                Lineage
              </h2>
              <NerveMap key={`${v}-${entry}`} scope={scope} layout={V.layout} caption={V.caption(scope.mode === "hub")} className={`nv--${V.name.toLowerCase()}`} />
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
        <span className="proto-controls__seg">
          {ERAS.map((x) => (
            <button key={x.id} type="button" data-active={era === x.id ? "" : undefined} aria-pressed={era === x.id} onClick={() => setEra(x.id)}>
              {x.name}
            </button>
          ))}
        </span>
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
