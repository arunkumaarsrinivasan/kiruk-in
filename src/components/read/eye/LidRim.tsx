"use client";

/**
 * Read, the eye, on phones and narrow windows: there is no room for a rim at
 * each side, so the rim is the upper lid itself. Its ticks hang from the lid's
 * own line, as the years stand on the lower lid's, and move with it when the
 * lid opens for reading. There is no bar: the page fades out under the lid.
 *
 *   drag      turns the rim. Let go on a section and the page goes there; let
 *             go on another page and its name waits for a press.
 *   point     names the tick under the pointer.
 *   press     a tick goes to it, the same way.
 */

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { two, type Spy } from "./util";
import type { EyePage } from "./EyeRead";

interface Item {
  key: string;
  label: string;
  href: string;
  kind: "page" | "here" | "sec";
  s: number;
  n?: number;
}

const STEP = 60;
const SEC_STEP = 50;
/** How far the ticks reach to each side: all the way on a phone, and short of the logo and the menu where those sit on the lid too. */
const reach = (w: number) => (w < 640 ? 300 : w * 0.17);
/** Further than this and a press was a drag. */
const SLOP = 6;

/** The lid as two half parabolas (Navbar.tsx): its depth at each corner and in the middle. */
interface Lid {
  l: number;
  r: number;
  mid: number;
  w: number;
}

/** Calls back with the upper lid's live line. While the lids blink it says nothing, and the rim goes under them. */
function useUpperLid(on: (lid: Lid) => void) {
  const cb = useRef(on);
  cb.current = on;
  useEffect(() => {
    let raf = 0;
    let watched: Element | null = null;
    const mo = new MutationObserver(() => soon());
    const read = () => {
      raf = 0;
      const path = document.querySelector<SVGPathElement>("#site-header .eye-lids path:nth-of-type(3)");
      const head = path?.closest("#site-header");
      if (!path || !head) return;
      if (head !== watched) {
        mo.disconnect();
        mo.observe(head, { subtree: true, attributes: true, attributeFilter: ["d"] });
        watched = head;
      }
      // M0 l Q . . w/2 mid Q . . w r
      const p = (path.getAttribute("d") ?? "").match(/-?\d+(?:\.\d+)?/g)?.map(Number);
      if (!p || p.length < 10) return;
      const lid = { l: p[1], mid: p[5], w: p[8], r: p[9] };
      const rest = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--eye-mid")) || 12;
      if (lid.mid > rest + 10) return;
      cb.current(lid);
    };
    function soon() {
      if (!raf) raf = requestAnimationFrame(read);
    }
    read();
    const boot = new MutationObserver(() => (watched ? boot.disconnect() : soon()));
    boot.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", soon);
    return () => {
      mo.disconnect();
      boot.disconnect();
      window.removeEventListener("resize", soon);
      cancelAnimationFrame(raf);
    };
  }, []);
}

export function LidRim({ pages, here, sections, spy }: { pages: EyePage[]; here: string; sections: { id: string; text: string }[]; spy: Spy }) {
  const items = useMemo(() => {
    const out: Item[] = [];
    let s = 0;
    let shelf = "";
    for (const p of pages) {
      if (shelf && p.shelf !== shelf) s += STEP * 0.6;
      shelf = p.shelf;
      const isHere = p.href === here;
      out.push({ key: `p${p.n}`, label: p.title, href: p.href, kind: isHere ? "here" : "page", s });
      s += isHere && sections.length ? SEC_STEP : STEP;
      if (!isHere) continue;
      sections.forEach((sec, i) => {
        out.push({ key: `s${sec.id}`, label: sec.text, href: `#${sec.id}`, kind: "sec", s, n: i + 1 });
        s += SEC_STEP;
      });
      if (sections.length) s += STEP - SEC_STEP;
    }
    return out;
  }, [pages, here, sections]);

  const hereAt = items.findIndex((it) => it.kind === "here");
  const at = spy.active >= 0 ? hereAt + 1 + spy.active : hereAt;
  const a = items[at]?.s ?? 0;
  const b = items[at + 1]?.s ?? a + STEP;
  const read = a + (b - a) * (spy.active >= 0 ? spy.within : 0);

  /** Where the reader has turned the rim to, or null while it follows the page. */
  const [turned, setTurned] = useState<number | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const mark = turned ?? read;
  const ends: [number, number] = [items[0]?.s ?? 0, items.at(-1)?.s ?? 0];

  /** The page is on its way to a section the reader let go on: the rim holds until it arrives. */
  const travelling = useRef(0);
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null);
  useEffect(() => {
    const back = () => {
      if (drag.current) return;
      window.clearTimeout(travelling.current);
      travelling.current = window.setTimeout(() => setTurned(null), 140);
    };
    window.addEventListener("scroll", back, { passive: true });
    return () => {
      window.removeEventListener("scroll", back);
      window.clearTimeout(travelling.current);
    };
  }, []);

  // everything that hangs from the lid is seated on its line, here and whenever the lid moves
  const root = useRef<HTMLElement>(null);
  const lid = useRef<Lid | null>(null);
  const seat = () => {
    const el = root.current;
    const L = lid.current;
    if (!el || !L) return;
    const half = L.w / 2;
    const depth = (x: number) => L.mid + ((x < 0 ? L.l : L.r) - L.mid) * (x / half) ** 2;
    for (const li of el.querySelectorAll<HTMLElement>("[data-x]")) {
      const x = Number(li.dataset.x);
      const slope = (2 * ((x < 0 ? L.l : L.r) - L.mid) * x) / half ** 2;
      li.style.transform = `translate(${(half + x).toFixed(1)}px, ${depth(x).toFixed(1)}px) rotate(${Math.atan(slope).toFixed(4)}rad)`;
    }
    el.style.setProperty("--lid-mid", `${L.mid.toFixed(1)}px`);
    const line = `M-40 ${L.l}Q${half / 2} ${L.mid} ${half} ${L.mid}Q${half * 1.5} ${L.mid} ${L.w + 40} ${L.r}`;
    el.querySelector(".lr-veil path")?.setAttribute("d", line);
  };
  useUpperLid((next) => {
    lid.current = next;
    seat();
  });
  useLayoutEffect(seat);

  const span = reach(window.innerWidth);
  const shown = items.filter((it) => Math.abs(it.s - mark) <= span);
  const near = (s: number) => items.reduce((best, it) => (Math.abs(it.s - s) < Math.abs(best.s - s) ? it : best), items[0]);
  // following the page, the name is the section being read: past its middle the next one's tick is nearer the mark
  const named = items.find((it) => it.key === over) ?? (turned === null ? items[at] : near(mark));

  const goTo = (it: Item) => {
    setTurned(it.s);
    if (it.kind === "page") return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const to = it.kind === "here" ? null : document.getElementById(it.href.slice(1));
    if (to) to.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    else window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
    // already there: nothing will scroll, so nothing else would let the rim go
    window.clearTimeout(travelling.current);
    travelling.current = window.setTimeout(() => setTurned(null), 900);
  };
  const under = (e: React.PointerEvent) => near(mark + e.clientX - window.innerWidth / 2);

  if (!items.length) return null;
  const reading = named.kind === "here" || (named.kind === "sec" && named.n === spy.active + 1);
  const fill = named.kind === "here" ? spy.page : spy.within;
  const name = (
    <>
      {named.kind === "sec" ? <span className="lr-n">{two(named.n ?? 0)}</span> : null}
      <span className={reading && turned === null ? "gl-fill" : undefined} style={{ ["--fill" as string]: `${Math.round(fill * 100)}%` }}>
        {named.label}
      </span>
    </>
  );

  return (
    <nav className="lr" aria-label="This page and the ones beside it" ref={root}>
      <svg className="lr-veil" aria-hidden="true">
        <path />
      </svg>
      <div
        className="lr-grip"
        data-turning={turned !== null && drag.current?.moved ? "" : undefined}
        onPointerDown={(e) => {
          if (e.button) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, from: mark, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) {
            if (e.pointerType === "mouse") setOver(under(e).key);
            return;
          }
          const dx = e.clientX - d.x;
          if (!d.moved && Math.abs(dx) < SLOP) return;
          d.moved = true;
          setOver(null);
          const want = d.from - dx;
          // past either end it gives a third
          const end = Math.min(ends[1], Math.max(ends[0], want));
          setTurned(end + (want - end) / 3);
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (!d) return;
          goTo(d.moved ? near(turned ?? mark) : under(e));
        }}
        onPointerCancel={() => {
          drag.current = null;
          setTurned(null);
        }}
        onPointerLeave={() => setOver(null)}
      >
        <ol>
          {shown.map((it) => {
            const x = it.s - mark;
            return (
              <li key={it.key} data-x={x.toFixed(1)} data-kind={it.kind} data-on={it === named ? "" : undefined} data-done={it.kind === "sec" && (it.n ?? 0) <= spy.active ? "" : undefined} style={{ opacity: Math.max(0, 1 - (Math.abs(x) / span) ** 2) }}>
                <i aria-hidden="true" />
              </li>
            );
          })}
        </ol>
      </div>
      <p className="lr-name">{named.href.startsWith("#") ? <a href={named.href}>{name}</a> : <Link href={named.href}>{name}</Link>}</p>
    </nav>
  );
}
