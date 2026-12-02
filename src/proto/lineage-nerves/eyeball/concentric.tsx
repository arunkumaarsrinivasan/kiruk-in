"use client";

/**
 * Throwaway (in-place prototype on /making): Concentric, round 6.
 *
 * The dial holds at the centre of the page's eye while its section is read,
 * so the two circles are one eyeball: the rims at the edge, the dial as its
 * iris, the pupil showing the entry in focus.
 *
 * - Titles are set level, in two columns either side of the dial, each tied to
 *   its tick by a leader, the way an anatomical plate labels a figure. When
 *   there are more entries than the columns can hold, the columns keep this
 *   page and what it links to; every other entry stays a tick you can point at.
 * - Orbits are drawn for the entry in focus only, spread over all the room
 *   between the pupil and the marks, so they never pile up. With no focus
 *   (the hub, at rest) a small map shows every link faintly, a large one none.
 * - Threads to the rims are drawn only while the dial is held and you are
 *   pointing at something, from the title out to the same page's name on the
 *   rim on that side.
 * - Pointing settles after 60 ms and moves between entries at once; leaving
 *   keeps the focus for 280 ms so the trip to a rim name does not drop it.
 *   Arrow keys step through the titles; keyboard steps swap the pupil at once.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { lidBottom, navBottom } from "@/components/read/eye/util";
import type { PEdge, PNode } from "../model";
import { relax } from "../model";
import { order, relSummary, relWord } from "../dial/data";
import { Chrome, DEG, HiddenList, P, clamp, f, geo as phoneGeo, type Geo, type GroupArc, type Tick } from "./kit";

const TAU = Math.PI * 2;
const wrap = (d: number) => ((((d + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const ROW = 32;

interface View {
  vh: number;
  nav: number;
  lid: number;
  w: number;
}

function useView() {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [v, setV] = useState<View | null>(null);
  useEffect(() => {
    if (!el) return;
    const read = () => setV({ vh: window.innerHeight, nav: navBottom(), lid: lidBottom(), w: Math.round(el.getBoundingClientRect().width) });
    const ro = new ResizeObserver(read);
    ro.observe(el);
    window.addEventListener("resize", read);
    read();
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", read);
    };
  }, [el]);
  return [setEl, v] as const;
}

function geoFor(v: View): Geo & { col: number } {
  const band = v.vh - v.nav - v.lid;
  if (v.w < 640) {
    const pg = phoneGeo(v.w, band);
    return { ...pg, rp: pg.RL * 0.56, col: 0 };
  }
  const H = band - 12;
  // the titles must stay inside the page eye's own circle, clear of the rim names
  const Rg = Math.max(360, Math.min(window.innerWidth / 2 - 290, 620));
  const col = clamp(v.w * 0.2, 168, 214);
  const RL = Math.max(150, Math.min(v.w / 2 - col - 40, H / 2 - 18, Rg * 0.93 - col - 36));
  return { W: v.w, H, phone: false, C: [v.w / 2, H / 2], RL, LBL: col, r1: RL, r0: RL - 10, rText: RL - 12, rf: RL - 40, rp: clamp(RL * 0.43, 92, 170), col };
}

/** Pointing with intent: a short wait before the first focus, none between entries, a grace period on leaving. */
export function useIntent() {
  const [hover, setHover] = useState<string | null>(null);
  const [instant, setInstant] = useState(false);
  const enter = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leave = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cur = useRef<string | null>(null);
  const clear = () => {
    if (enter.current) clearTimeout(enter.current);
    if (leave.current) clearTimeout(leave.current);
    enter.current = leave.current = null;
  };
  const point = useCallback((slug: string | null, how: "pointer" | "key" = "pointer") => {
    if (how === "key") {
      clear();
      cur.current = slug;
      setInstant(true);
      setHover(slug);
      return;
    }
    setInstant(false);
    if (slug) {
      if (leave.current) clearTimeout(leave.current);
      leave.current = null;
      if (cur.current) {
        cur.current = slug;
        setHover(slug);
        return;
      }
      if (enter.current) clearTimeout(enter.current);
      enter.current = setTimeout(() => {
        cur.current = slug;
        setHover(slug);
      }, 60);
      return;
    }
    if (enter.current) clearTimeout(enter.current);
    enter.current = null;
    if (leave.current) return;
    leave.current = setTimeout(() => {
      leave.current = null;
      cur.current = null;
      setHover(null);
    }, 280);
  }, []);
  useEffect(() => clear, []);
  return { hover, instant, point };
}

export function ConcentricDial({ nodes, edges, here, era }: { nodes: PNode[]; edges: PEdge[]; here?: string; era: string }) {
  const [ref, view] = useView();
  const stage = useRef<HTMLDivElement>(null);
  const ord = useMemo(() => order(nodes), [nodes]);
  const N = ord.list.length;
  const { hover, instant, point } = useIntent();
  const [pinned, setPinned] = useState(false);
  const degree = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of edges) {
      m.set(e.from, (m.get(e.from) ?? 0) + 1);
      m.set(e.to, (m.get(e.to) ?? 0) + 1);
    }
    return m;
  }, [edges]);
  const g = useMemo(() => (view ? geoFor(view) : null), [view]);

  // Angles: the whole dial from twelve, clockwise, a gap between kinds.
  const ths = useMemo(() => {
    const pos: number[] = [];
    let p = 0;
    ord.groups.forEach((gr, k) => {
      if (k) p += 1.6;
      for (let i = gr.from; i <= gr.to; i++) {
        pos.push(p);
        p += 1;
      }
    });
    const total = p + 1.6;
    return pos.map((x) => -Math.PI / 2 + (x / total) * TAU);
  }, [ord]);

  const focus = hover ?? here ?? null;
  const focusEdges = useMemo(() => (focus ? edges.filter((e) => e.from === focus || e.to === focus) : []), [edges, focus]);
  const near = useMemo(() => new Set(focusEdges.map((e) => (e.from === focus ? e.to : e.from))), [focusEdges, focus]);

  // Is the dial held at the eye's centre right now?
  useEffect(() => {
    if (!view || !g || g.phone) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const r = stage.current?.getBoundingClientRect();
      const top = view.nav + (view.vh - view.nav - view.lid - g.H) / 2;
      setPinned(Boolean(r && Math.abs(r.top - top) < 1.5));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", on, { passive: true });
    return () => {
      window.removeEventListener("scroll", on);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [view, g]);

  // Rim names: light what is lit here; a name on the rims focuses the dial.
  const hrefOf = useMemo(() => new Map(nodes.map((n) => [n.href, n.slug])), [nodes]);
  const slugHref = useMemo(() => new Map(nodes.map((n) => [n.slug, n.href])), [nodes]);
  const rimCss = useMemo(() => {
    if (!pinned) return "";
    const hrefs = [...near, ...(focus ? [focus] : [])].map((s) => nodes.find((n) => n.slug === s)?.href).filter(Boolean) as string[];
    if (!hrefs.length) return "";
    const sel = (part: string) => hrefs.map((h) => `.gl-eye li:has(a[href="${h}"]) ${part}`).join(",");
    return `${sel(".gl-name")}{color:var(--accent-color)!important;opacity:1}${sel(".gl-tick")}{background:var(--accent-color);box-shadow:0 0 6px var(--accent-color)}`;
  }, [near, focus, nodes, pinned]);
  useEffect(() => {
    if (!pinned) return;
    const over = (ev: PointerEvent) => {
      const a = (ev.target as HTMLElement).closest?.(".gl-eye a");
      const s = a ? hrefOf.get(a.getAttribute("href") ?? "") : undefined;
      if (s) point(s);
    };
    const out = (ev: PointerEvent) => {
      if ((ev.target as HTMLElement).closest?.(".gl-eye a")) point(null);
    };
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerout", out);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", out);
    };
  }, [hrefOf, pinned, point]);

  if (!view || !g) return <figure ref={ref} className="eb" style={{ minHeight: 560 }} />;

  // Which titles get a place in the columns.
  const sideOf = (th: number) => (Math.cos(th) >= -1e-6 ? "r" : "l");
  const fits = (s: "l" | "r") => ord.list.filter((_, i) => sideOf(ths[i]) === s).length * ROW <= g.H - 16;
  const allFit = !g.phone && fits("l") && fits("r");
  const shown = new Set<number>();
  if (!g.phone) {
    ord.list.forEach((n, i) => {
      if (allFit || n.slug === focus || n.slug === here || near.has(n.slug)) shown.add(i);
    });
  }
  const cols: Record<"l" | "r", number[]> = { l: [], r: [] };
  [...shown].forEach((i) => cols[sideOf(ths[i])].push(i));
  const ly = new Map<number, number>();
  (["l", "r"] as const).forEach((s) => {
    const list = cols[s];
    const ys = relax(list.map((i) => P(g, ths[i], g.r1)[1]), ROW, 8, g.H - 8);
    list.forEach((i, k) => ly.set(i, ys[k]));
  });
  const colX = { r: g.C[0] + g.RL + 34, l: g.C[0] - g.RL - 34 };

  // Orbits: the focus's links, spread over all the room; or, with no focus on a small map, every link faintly.
  const drawn = focus ? focusEdges : N <= 40 ? edges : [];
  const lanes = (() => {
    const items = drawn
      .map((e, i) => {
        const a = ths[ord.index.get(e.to)!];
        const d = wrap(ths[ord.index.get(e.from)!] - a);
        const lo = d >= 0 ? a : a + d;
        return { i, lo, hi: lo + Math.abs(d) };
      })
      .sort((x, y) => x.hi - x.lo - (y.hi - y.lo));
    const taken: [number, number][][] = [];
    const lane: number[] = [];
    const pad = 1.5 * DEG;
    const hit = (l: number, h: number, lo: number, hi: number) => [-TAU, 0, TAU].some((k) => lo < h + k + pad && l + k < hi + pad);
    for (const it of items) {
      let t = 0;
      for (; t < taken.length; t++) if (!taken[t].some(([l, h]) => hit(l, h, it.lo, it.hi))) break;
      if (t === taken.length) taken.push([]);
      taken[t].push([it.lo, it.hi]);
      lane[it.i] = t;
    }
    return { lane, T: taken.length };
  })();
  const rOut = g.rf - 10;
  const rIn = g.rp + 26;
  const gap = lanes.T > 1 ? Math.min(focus ? 16 : 7, (rOut - rIn) / (lanes.T - 1)) : 0;
  const paths = drawn.map((e, k) => {
    const ta = ths[ord.index.get(e.to)!];
    const tb = ta + wrap(ths[ord.index.get(e.from)!] - ta);
    const r = rOut - lanes.lane[k] * gap;
    const a0 = P(g, ta, g.rf - 6);
    const a1 = P(g, ta, r);
    const b1 = P(g, tb, r);
    const b0 = P(g, tb, g.rf - 6);
    return {
      e,
      key: `${e.from}>${e.to}>${e.rel}`,
      a1,
      b1,
      d: `M${f(a0[0])} ${f(a0[1])} L${f(a1[0])} ${f(a1[1])} A${f(r)} ${f(r)} 0 0 ${tb > ta ? 1 : 0} ${f(b1[0])} ${f(b1[1])} L${f(b0[0])} ${f(b0[1])}`,
    };
  });

  const ticks: Tick[] = ord.list.map((n, i) => ({ slug: n.slug, th: ths[i], kind: n.kind, degree: degree.get(n.slug) ?? 0, lit: near.has(n.slug), focus: n.slug === focus, groupStart: ord.groups.some((gr) => gr.from === i) }));
  const groupArcs: GroupArc[] = ord.groups.map((gr) => ({ id: `ebc-${gr.kind}`, label: `${gr.label} ${gr.to - gr.from + 1}`, a: ths[gr.from], b: ths[gr.to] }));
  const fn = focus ? nodes.find((n) => n.slug === focus) : undefined;
  const rel = fn && here && fn.slug !== here ? relWord(edges, here, fn.slug) : undefined;

  const stepTo = (from: number, dir: 1 | -1) => {
    const order2 = [...shown].sort((a, b) => a - b);
    const k = order2.indexOf(from);
    const next = order2[(k + dir + order2.length) % order2.length];
    const el = stage.current?.querySelector<HTMLElement>(`[data-slug="${ord.list[next].slug}"]`);
    el?.focus();
    point(ord.list[next].slug, "key");
  };

  const band = view.vh - view.nav - view.lid;
  const pupilStyle: CSSProperties = { left: g.C[0] - g.rp, top: g.C[1] - g.rp, width: g.rp * 2, height: g.rp * 2 };
  const pupilImg = fn?.image ?? `/eye/posters/${era}-wide.avif`;

  const dial = (
    <div
      ref={stage}
      className="eb-stage ec-stage"
      style={{ height: g.H }}
      onPointerUp={(ev) => {
        // touch: a tap on the ring picks the nearest entry
        if (ev.pointerType === "mouse") return;
        const b = ev.currentTarget.getBoundingClientRect();
        const x = ev.clientX - b.left - g.C[0];
        const y = ev.clientY - b.top - g.C[1];
        if (Math.hypot(x, y) < g.rp) return;
        const th = Math.atan2(y, x);
        let bi = 0;
        let bd = Infinity;
        ths.forEach((t, i) => {
          const d = Math.abs(wrap(t - th));
          if (d < bd) {
            bd = d;
            bi = i;
          }
        });
        point(ord.list[bi].slug, "key");
      }}
      onPointerMove={(ev) => {
        if (ev.pointerType !== "mouse") return;
        const b = ev.currentTarget.getBoundingClientRect();
        const x = ev.clientX - b.left - g.C[0];
        const y = ev.clientY - b.top - g.C[1];
        const r = Math.hypot(x, y);
        if (r < g.rf - 18 || r > g.r1 + 18) return;
        const th = Math.atan2(y, x);
        let bi = 0;
        let bd = Infinity;
        ths.forEach((t, i) => {
          const d = Math.abs(wrap(t - th));
          if (d < bd) {
            bd = d;
            bi = i;
          }
        });
        point(ord.list[bi].slug);
      }}
      onPointerLeave={(ev) => {
        if (ev.pointerType === "mouse") point(null);
      }}
    >
      <svg className="eb-svg" width={g.W} height={g.H} viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden>
        <Chrome g={g} ticks={ticks} groups={groupArcs} />
        <g className={focus ? "ec-orbits ec-orbits--focus" : "ec-orbits"}>
          {paths.map((q) => (
            <g key={q.key} className={`eb-lit eb-rel--${q.e.rel}`}>
              <path d={q.d} className={focus ? "eb-link eb-link--lit" : "eb-link"} />
              {focus ? (
                <>
                  <path d={q.d} pathLength={1} className="eb-pulse" />
                  <circle cx={q.a1[0]} cy={q.a1[1]} r={2.2} className="eb-jewel" />
                  <circle cx={q.b1[0]} cy={q.b1[1]} r={2.2} className="eb-jewel" />
                </>
              ) : null}
            </g>
          ))}
        </g>
        {/* leaders from each placed title's tick out to its column */}
        <g>
          {[...shown].map((i) => {
            const s = sideOf(ths[i]);
            const a = P(g, ths[i], g.r1 + 3);
            const b = P(g, ths[i], g.r1 + 12);
            const y = ly.get(i)!;
            const x = colX[s] + (s === "r" ? -6 : 6);
            const slug = ord.list[i].slug;
            const lit = slug === focus || near.has(slug);
            return <path key={slug} d={`M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])} L${f(x)} ${f(y)}`} className={`ec-leader${lit ? " is-lit" : ""}`} />;
          })}
        </g>
      </svg>

      {(() => {
        const inner: ReactNode = (
          <span key={fn?.slug ?? "idle"} className={`ec-pupil__in${instant ? " is-instant" : ""}`}>
            <span className="eb-pupil__img" style={{ backgroundImage: `url(${pupilImg})` }} aria-hidden />
            <span className="eb-pupil__text">
              <span className="eb-pupil__kick">{fn ? [rel, fn.kindLabel, fn.made].filter(Boolean).join(" · ") : "The whole map"}</span>
              <span className="eb-pupil__title">{fn ? fn.title : "How this was made"}</span>
              <span className="eb-pupil__sub">{fn ? relSummary(edges, fn.slug) || "No links yet" : `${N} entries · ${edges.length} links · point at a tick`}</span>
            </span>
          </span>
        );
        return fn && fn.slug !== here ? (
          <a href={fn.href} className="eb-pupil ec-pupil" style={pupilStyle} aria-label={`Open ${fn.title}`}>
            {inner}
          </a>
        ) : (
          <div className="eb-pupil ec-pupil" style={pupilStyle} aria-current={fn ? "page" : undefined}>
            {inner}
          </div>
        );
      })()}

      {!g.phone
        ? ord.list.map((n, i) => {
            const placed = shown.has(i);
            const s = sideOf(ths[i]);
            const isHere = n.slug === here;
            const lit = near.has(n.slug);
            const tag = focus && lit ? relWord(edges, focus, n.slug) : undefined;
            const style: CSSProperties = placed
              ? { top: ly.get(i), ...(s === "r" ? { left: colX.r } : { right: g.W - colX.l }), maxWidth: g.col }
              : { top: P(g, ths[i], g.r1)[1], left: P(g, ths[i], g.r1)[0] };
            const cls = `ec-label ec-label--${s}${placed ? "" : " is-unplaced"}${isHere ? " is-here" : ""}${lit ? " is-lit" : ""}${n.slug === focus ? " is-focus" : ""}`;
            const body = (
              <>
                <span className="sr-only">{isHere ? "You are here: " : `${n.kindLabel}: `}</span>
                <span className="ec-label__title">{n.title}</span>
                <span className="ec-label__meta">{isHere ? "you are here" : (tag ?? n.made)}</span>
              </>
            );
            const handlers = {
              onPointerEnter: (ev: RPointerEvent) => ev.pointerType === "mouse" && point(n.slug),
              onPointerLeave: (ev: RPointerEvent) => ev.pointerType === "mouse" && point(null),
              onFocus: () => point(n.slug, "key"),
              onBlur: () => point(null),
              onKeyDown: (ev: KeyboardEvent) => {
                if (ev.key === "ArrowDown" || ev.key === "ArrowRight") stepTo(i, 1);
                else if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") stepTo(i, -1);
                else return;
                ev.preventDefault();
              },
            };
            return isHere ? (
              <div key={n.slug} data-slug={n.slug} className={cls} style={style} aria-current="page" tabIndex={0} {...handlers}>
                {body}
              </div>
            ) : (
              <a key={n.slug} data-slug={n.slug} href={n.href} className={cls} style={style} {...handlers}>
                {body}
              </a>
            );
          })
        : null}
    </div>
  );

  return (
    <figure ref={ref} className={`eb ec${focus ? " has-focus" : ""}${hover ? " is-pointing" : ""}${g.phone ? " eb--phone" : ""}`}>
      {rimCss ? <style>{rimCss}</style> : null}
      {g.phone ? (
        dial
      ) : (
        <div className="eb-pin" style={{ height: g.H + band * 0.6 }}>
          <div className="eb-pin__in" style={{ top: view.nav + (band - g.H) / 2 }}>
            {dial}
          </div>
        </div>
      )}
      {!g.phone && pinned && hover ? <Threads stage={stage} slugs={[hover, ...near]} hrefs={slugHref} /> : null}
      {g.phone ? <HiddenList nodes={ord.list} /> : null}
    </figure>
  );
}

/** From a title in its column to the same page's name on the rim on that side, if it is showing. */
function Threads({ stage, slugs, hrefs }: { stage: RefObject<HTMLDivElement | null>; slugs: string[]; hrefs: Map<string, string> }) {
  const [paths, setPaths] = useState<{ key: string; d: string; focus: boolean }[]>([]);
  const key = slugs.join("|");
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = 0;
      const root = stage.current;
      const eye = document.querySelector(".gl-eye");
      if (!root || !eye) return setPaths([]);
      const er = eye.getBoundingClientRect();
      const mid = er.left + er.width / 2;
      const out: { key: string; d: string; focus: boolean }[] = [];
      slugs.forEach((slug, k) => {
        const label = root.querySelector(`[data-slug="${slug}"]:not(.is-unplaced)`);
        const href = hrefs.get(slug);
        if (!label || !href) return;
        const lr = label.getBoundingClientRect();
        const right = lr.left > mid;
        const tick = [...document.querySelectorAll(".gl-eye li")].find((li) => li.querySelector("a")?.getAttribute("href") === href)?.querySelector(".gl-tick");
        if (!tick) return;
        const tr = tick.getBoundingClientRect();
        const tx = tr.left + tr.width / 2;
        if (tx > mid !== right) return; // only the rim on the title's own side
        const sx = right ? lr.right + 4 : lr.left - 4;
        const sy = lr.top + lr.height / 2;
        const ty = tr.top + tr.height / 2;
        const mx = (sx + tx) / 2;
        out.push({ key: slug, focus: k === 0, d: `M${f(sx)} ${f(sy)} C${f(mx)} ${f(sy)} ${f(mx)} ${f(ty)} ${f(tx)} ${f(ty)}` });
      });
      setPaths(out);
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    draw();
    const id = window.setInterval(on, 150);
    return () => {
      window.clearInterval(id);
      if (raf) cancelAnimationFrame(raf);
    };
    // slugs are compared by value through key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, stage, hrefs]);
  if (!paths.length) return null;
  return createPortal(
    <svg className="eb-threads ec-threads" aria-hidden>
      {paths.map((p) => (
        <path key={p.key} d={p.d} className={p.focus ? "eb-thread eb-thread--focus" : "eb-thread"} />
      ))}
    </svg>,
    document.body,
  );
}
