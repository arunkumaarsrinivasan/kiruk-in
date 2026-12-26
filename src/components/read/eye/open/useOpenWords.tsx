"use client";

/**
 * The pointer is the gaze (skill read-lesson). Finds the phrases that open
 * (opens.ts, and in Read mode the lesson's own cues), marks them, and starts
 * and ends what they do (acts.ts).
 *
 * - At rest a phrase carries a faint dotted trace (a lesson's cues carry none).
 *   Within a hand's width of the pointer it comes up to full strength, as things
 *   do on their way into the middle of the eye; pictures behind it are fetched then.
 * - It opens after a short rest, not on the way past, and shuts a moment after
 *   the pointer leaves. Scrolling never opens one.
 * - Touch: a tap opens, a tap elsewhere shuts. Keyboard: one stop at the head
 *   of the page, then the arrow keys. Both sweep along the phrase by themselves.
 * - A link to another Read page shows that page's picture where the rims have
 *   no room for its note.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import * as fx from "../fx";
import { SCORES } from "../scores";
import { SPOKEN, midLine, wordsOf } from "../util";
import { MOVING, along, light, lineAt, onScroll, start, sweep, warm, type Running, type Spot } from "./acts";
import { OPENS } from "./opens";
import "./open.css";

/** How long the pointer rests on a phrase before it opens, and stays open after it leaves (ms). */
const REST = 80;
const LINGER = 110;
/** How near the pointer brings a phrase's mark up (px). */
const NEAR = 170;

/* This build's CSS parser rejects ::highlight(), so these rules are written in a <style>, as EyeRead's are. */
export const OPEN_CSS =
  "::highlight(ow-live){text-decoration:underline dotted;text-decoration-color:color-mix(in oklch,var(--rr-accent,currentColor) 45%,transparent);text-decoration-thickness:1.5px;text-underline-offset:0.3em}" +
  "::highlight(ow-near){text-decoration:underline dotted;text-decoration-color:var(--rr-accent,currentColor);text-decoration-thickness:2px;text-underline-offset:0.3em}" +
  "::highlight(ow-hot){color:var(--rr-accent,currentColor);text-decoration:underline;text-decoration-color:var(--rr-accent,currentColor);text-decoration-thickness:2px;text-underline-offset:0.3em}" +
  "::highlight(ow-thread){color:var(--rr-accent,currentColor)}" +
  "::highlight(ow-gone){color:transparent;text-shadow:none;text-decoration-color:transparent}";

export interface LinkCard {
  title: string;
  image?: string;
}

interface Opened {
  spot: Spot;
  run: Running;
  /** Opened without a pointer: it is swept by hand until it is shut. */
  auto?: number;
}

export function useOpenWords({ pageKey, layout, how, playing, cards }: { pageKey: string; layout: string; how: string; playing: boolean; cards: Record<string, LinkCard> }) {
  const spots = useRef<Spot[]>([]);
  const open = useRef<Opened | null>(null);
  const [count, setCount] = useState(0);
  const [said, setSaid] = useState("");
  const at = useRef(-1);
  const quiet = useRef(playing);
  quiet.current = playing;

  const shut = useCallback(() => {
    const o = open.current;
    if (!o) return;
    open.current = null;
    window.clearInterval(o.auto);
    o.run.end();
    light("ow-hot", []);
    document.querySelector("[data-rr]")?.removeAttribute("data-ow-open");
  }, []);

  const begin = useCallback(
    (spot: Spot, x: number, y: number, byHand = false) => {
      shut();
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      light("ow-hot", [spot.range], 2);
      document.querySelector("[data-rr]")?.setAttribute("data-ow-open", spot.open.do);
      const o: Opened = { spot, run: start({ spot, x, y, calm }) };
      open.current = o;
      if (byHand && !calm) {
        // no pointer to run along the words: go there and back, slowly
        const t0 = performance.now();
        o.auto = window.setInterval(() => {
          const k = ((performance.now() - t0) / 5200) % 2;
          const t = k < 1 ? k : 2 - k;
          const total = spot.boxes.reduce((n, b) => n + b.width, 0);
          let left = t * total;
          const b = spot.boxes.find((c) => (left <= c.width ? true : ((left -= c.width), false))) ?? spot.boxes[0];
          o.run.move?.(b.left + left, b.top - window.scrollY + b.height / 2);
        }, 40);
      }
    },
    [shut],
  );

  useEffect(() => {
    const body = document.querySelector<HTMLElement>("[data-rr-body]");
    const root = body?.querySelector<HTMLElement>(":scope > div");
    if (!body || !root) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const blocks = Array.from(root.children).filter((b) => (b.textContent ?? "").trim() || b.querySelector("img,svg")) as HTMLElement[];
    const lines = OPENS[pageKey] ?? [];

    /* ---------- which phrases ---------- */

    const mine = fx.place(lines.map((l) => ({ on: l.on, do: "" })), blocks, wordsOf, SPOKEN);
    const list: Spot[] = [];
    const make = (p: fx.Placed, o: Spot["open"], cue?: fx.Placed) => {
      // a link keeps its own meaning; a heading's link is only its address, and it may open
      if (p.linked && !p.range.startContainer.parentElement?.closest("[data-heading-anchor]")) return;
      if (calm && MOVING.has(o.do)) return;
      list.push({ on: p.cue.on, open: o, block: blocks[p.block], words: wordsOf(blocks[p.block]), first: p.first, last: p.last, range: p.range, boxes: [], cue });
    };
    // place() drops a phrase it cannot find: pair the rest by their words, in order
    let from = 0;
    for (const p of mine) {
      const i = lines.findIndex((l, k) => k >= from && l.on === p.cue.on);
      from = i + 1;
      make(p, lines[i].open);
    }
    if (how === "read") {
      // the lesson's own cues answer the pointer too, except where a phrase already opens, and except the
      // one that resets the page in another era's type: its own words would move out from under the pointer
      for (const p of fx.place(SCORES[pageKey] ?? [], blocks, wordsOf, SPOKEN)) {
        const loud = /"?(swap|warm|calm|gazeoff|unbloom|untwin)"?/.test(JSON.stringify(p.cue.do));
        const taken = mine.some((m) => m.block === p.block && m.first <= p.last && p.first <= m.last);
        if (!loud && !taken) make(p, { do: "fx", calls: [] }, p);
      }
    }
    spots.current = list.sort((a, b) => a.range.compareBoundaryPoints(Range.START_TO_START, b.range));
    setCount(list.length);
    at.current = -1;

    const measure = () => {
      for (const s of spots.current)
        s.boxes = Array.from(s.range.getClientRects())
          .filter((r) => r.width > 1)
          .map((r) => ({ left: r.left + window.scrollX, top: r.top + window.scrollY, width: r.width, height: r.height }));
    };
    measure();
    // a lesson has some fifty cues: marked at rest they would be the whole page, so they wait for the pointer to come near
    light("ow-live", list.filter((s) => !s.cue).map((s) => s.range), -1);

    /* ---------- the pointer ---------- */

    let x = 0;
    let y = 0;
    let target: Element | null = null;
    let raf = 0;
    let rest = 0;
    let leave = 0;
    let wait: Spot | null = null;
    let near = "";

    const gap = (s: Spot) =>
      s.boxes.reduce((m, b) => {
        const t = b.top - window.scrollY;
        const dx = Math.max(b.left - x, 0, x - b.left - b.width);
        const dy = Math.max(t - y, 0, y - t - b.height);
        return Math.min(m, Math.hypot(dx, dy));
      }, Infinity);

    const bringUp = () => {
      const l = list.filter((s) => s !== open.current?.spot && gap(s) < NEAR);
      const key = l.map((s) => list.indexOf(s)).join();
      if (key === near) return;
      near = key;
      light("ow-near", l.map((s) => s.range), 1);
      l.forEach((s) => warm(s.open));
    };

    /** A link in the text to another Read page, as a phrase that opens its picture. */
    const links = new Map<Element, Spot | null>();
    const linkAt = (t: Element | null): Spot | null => {
      const a = t?.closest<HTMLAnchorElement>("a[href^='/']");
      if (!a || !root.contains(a) || a.closest(".rn-body, figure, table")) return null;
      if (!links.has(a)) {
        const card = cards[a.getAttribute("href") ?? ""];
        const block = blocks.find((b) => b.contains(a));
        const words = block ? wordsOf(block) : [];
        const own = words.map((w, i) => (a.contains(w.node) ? i : -1)).filter((i) => i >= 0);
        let s: Spot | null = null;
        if (card?.image && block && own.length) {
          const range = new Range();
          range.setStart(words[own[0]].node, words[own[0]].start);
          range.setEnd(words[own[own.length - 1]].node, words[own[own.length - 1]].end);
          s = { on: card.title, open: { do: "print", frames: [{ src: `/_next/image?url=${encodeURIComponent(card.image)}&w=640&q=75`, cap: card.title }], w: 340 }, block, words, first: own[0], last: own[own.length - 1], range, boxes: [] };
        }
        links.set(a, s);
      }
      const s = links.get(a) ?? null;
      // where the rims have room, the link's note is already beside the line
      if (!s || document.querySelector<HTMLElement>("[data-rr]")?.dataset.rnFit === "beside") return null;
      s.boxes = Array.from(s.range.getClientRects()).map((r) => ({ left: r.left, top: r.top + window.scrollY, width: r.width, height: r.height }));
      return s;
    };

    const look = (moved: boolean) => {
      raf = 0;
      if (quiet.current || document.querySelector("dialog[open]")) return shut();
      const o = open.current;
      const inside = Boolean(target && body.contains(target));
      const s = inside ? (list.find((k) => gap(k) <= 3) ?? linkAt(target)) : null;
      body.toggleAttribute("data-ow-over", Boolean(s));
      bringUp();
      if (o && !o.auto && (s === o.spot || o.run.holds?.(x, y))) {
        window.clearTimeout(leave);
        window.clearTimeout(rest);
        leave = 0;
        wait = null;
        o.run.move?.(x, y);
        return;
      }
      if (s && moved) {
        if (wait === s) return;
        wait = s;
        window.clearTimeout(rest);
        rest = window.setTimeout(() => {
          if (wait !== s) return;
          wait = null;
          window.clearTimeout(leave);
          leave = 0;
          begin(s, x, y);
          bringUp();
        }, REST);
      } else if (!s) {
        wait = null;
        window.clearTimeout(rest);
      }
      if (o && !o.auto && !leave)
        leave = window.setTimeout(() => {
          leave = 0;
          shut();
          bringUp();
        }, LINGER);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.buttons) return;
      x = e.clientX;
      y = e.clientY;
      target = e.target as Element | null;
      if (open.current?.auto) shut();
      if (!raf) raf = requestAnimationFrame(() => look(true));
    };
    const onScrolled = () => {
      onScroll();
      const o = open.current;
      if (!o) return;
      // opened by a tap or a key, no pointer holds it: it goes when its words leave the view
      if (o.auto) {
        const seen = o.spot.boxes.some((b) => b.top - window.scrollY + b.height > 0 && b.top - window.scrollY < window.innerHeight);
        if (!seen) shut();
        return;
      }
      target = document.elementFromPoint(x, y);
      if (!raf) raf = requestAnimationFrame(() => look(false));
    };
    const onOut = () => {
      target = null;
      x = y = -9999;
      if (!raf) raf = requestAnimationFrame(() => look(false));
    };
    // a finger has no hover: a tap opens, the next one anywhere shuts
    // (the press says what is pointing: not every browser's click does)
    let hand = "mouse";
    const onPress = (e: PointerEvent) => (hand = e.pointerType);
    const onTap = (e: MouseEvent) => {
      if (hand === "mouse" || quiet.current || how !== "read") return;
      const was = open.current?.spot;
      if (was) shut();
      // a heading is a link to itself, and that can wait; any other link goes where it says
      const link = (e.target as Element | null)?.closest("a, [data-fig], .rn-ref");
      if (link && !link.matches("[data-heading-anchor]")) return;
      x = e.clientX;
      y = e.clientY;
      const s = list.reduce<Spot | null>((b, k) => (gap(k) <= 8 && (!b || gap(k) < gap(b)) ? k : b), null);
      if (s && link) e.preventDefault();
      if (s && s !== was) begin(s, x, y, true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") shut();
    };

    const surface = body.closest("[data-era-surface]");
    const again = () => {
      if (!open.current) measure();
    };
    const ro = new ResizeObserver(again);
    ro.observe(body);
    const mo = surface ? new MutationObserver(() => window.setTimeout(again, 60)) : null;
    if (surface) mo?.observe(surface, { attributes: true, attributeFilter: ["data-era-surface"] });
    void document.fonts?.ready.then(again);

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScrolled, { passive: true });
    document.documentElement.addEventListener("pointerleave", onOut);
    body.addEventListener("pointerdown", onPress, { passive: true });
    body.addEventListener("click", onTap);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScrolled);
      document.documentElement.removeEventListener("pointerleave", onOut);
      body.removeEventListener("pointerdown", onPress);
      body.removeEventListener("click", onTap);
      document.removeEventListener("keydown", onKey);
      ro.disconnect();
      mo?.disconnect();
      cancelAnimationFrame(raf);
      window.clearTimeout(rest);
      window.clearTimeout(leave);
      body.removeAttribute("data-ow-over");
      shut();
      sweep();
    };
  }, [pageKey, layout, how, cards, begin, shut]);

  // the voice has the page while it reads
  useEffect(() => {
    if (playing) shut();
  }, [playing, shut]);

  /** One phrase on, or back, for the keyboard: brought to the reading line and opened there. */
  const step = useCallback(
    (by: number) => {
      const list = spots.current;
      if (!list.length) return;
      at.current = (at.current + by + list.length) % list.length;
      const s = list[at.current];
      shut();
      const b = s.boxes[0];
      if (!b) return;
      window.scrollTo({ top: b.top - midLine(), behavior: "instant" });
      requestAnimationFrame(() => {
        begin(s, b.left + 4, b.top - window.scrollY + b.height / 2, true);
        setSaid(`${s.on}. ${at.current + 1} of ${list.length}.`);
      });
    },
    [begin, shut],
  );

  return { count, step, shut, said };
}

/** The keyboard's way in: one stop, seen only when it has the focus. */
export function OpenKeys({ count, step, shut, said }: ReturnType<typeof useOpenWords>) {
  if (!count) return null;
  return (
    <>
      <button
        type="button"
        className="ow-keys"
        onClick={() => step(1)}
        onBlur={shut}
        onKeyDown={(e) => {
          const by = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
          if (!by) return;
          e.preventDefault();
          step(by);
        }}
      >
        {count} words open on this page. Use the arrow keys, Escape shuts.
      </button>
      <span className="ow-said" aria-live="polite">
        {said}
      </span>
    </>
  );
}

export { along, lineAt };
