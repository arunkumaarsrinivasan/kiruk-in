"use client";

/**
 * Open words (skill read-lesson, "Read: the pointer is the gaze"): what a
 * phrase becomes while the pointer rests on it. A page is plain at rest; a few
 * of its own words, looked at, turn into the thing they name and turn back when
 * the eye leaves.
 *
 * Three materials, and no others:
 * - the words themselves (they repeat, walk, drift, float, pile into a mountain);
 * - real evidence (this site's own pictures: posters, captured pages, the photo);
 * - what an eye does (its lids part to show a picture, its light changes).
 *
 * The phrase is also a control: where the pointer is along it (0…1) scrubs what
 * is shown, so "1970 to 2026" is a slider made of its own words.
 *
 * Everything is drawn in one fixed overlay that takes no pointer events. The
 * page's DOM is never edited (the lesson holds ranges in it): words that act
 * are copies laid over the originals, which are only made transparent.
 */

import * as fx from "../fx";
import { RIMS_FROM, lidBottom, navBottom, wordsOf, type Word } from "../util";

/* ---------- what a phrase can open ---------- */

export interface Frame {
  src: string;
  cap?: string;
  /** One part of the picture: its centre in % across and down, and how many times closer. */
  at?: [number, number, number];
  /** The picture's own shape, width over height. 16/9 (the posters) when left out. */
  size?: number;
}

export type Open =
  /** A print that parts from the word like lids and hangs from the pointer. Several frames: the phrase scrubs them. */
  | { do: "print"; frames: Frame[]; by?: "cut" | "fade" | "slide" | "blink"; round?: boolean; w?: number; shape?: number }
  /** The whole eye, lid to lid. One a page at most. */
  | { do: "wall"; frames: Frame[] }
  /** The page's own light. `mood` takes its hue from where the pointer is. */
  | { do: "lamp"; kind: "warm" | "cool" | "dim" | "mood" | "night" }
  /** The words again, and again, down the page. */
  | { do: "copies"; of: "block" | "phrase" }
  /** Every combination of a few lists, one at a time. */
  | { do: "roll"; slots: string[][]; one: string }
  | { do: "walk"; gait: "heavy" | "light" }
  /** The closer you look, the less you see. */
  | { do: "unsee" }
  /** A line of words that goes round the eyeball and gets nowhere; the pointer's speed drives it. */
  | { do: "orbit"; text: string }
  | { do: "lost" }
  | { do: "water" }
  | { do: "strings" }
  /** The phrase as each era would set it, all ten at once. */
  | { do: "eras" }
  | { do: "mountain" }
  /** Lines from the phrase to other words near it. */
  | { do: "thread"; to: string[] }
  /** A duration, waited out for real. */
  | { do: "clock"; seconds: number }
  | { do: "frost" }
  | { do: "grain" }
  | { do: "breathe" }
  /** A picture redrawn in characters. */
  | { do: "ascii"; src: string; cap: string }
  /** The lesson's own effects (fx.ts). */
  | { do: "fx"; calls: fx.FxCall[] };

/** Acts that are nothing but movement: a reader who asks for less motion does not get them. */
export const MOVING = new Set<Open["do"]>(["walk", "orbit", "lost", "water", "breathe", "grain", "mountain"]);

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}
/** A phrase on the page. Its boxes are kept in page coordinates, so scrolling does not move them. */
export interface Spot {
  on: string;
  open: Open;
  block: HTMLElement;
  words: Word[];
  first: number;
  last: number;
  range: Range;
  boxes: Box[];
  /** From the page's score: run as the lesson runs it. */
  cue?: fx.Placed;
}
export interface Ctx {
  spot: Spot;
  x: number;
  y: number;
  calm: boolean;
}
export interface Running {
  move?: (x: number, y: number) => void;
  /** Somewhere besides the phrase that keeps it open (the strings can be played). */
  holds?: (x: number, y: number) => boolean;
  end: () => void;
}

export const ERAS = ["1970", "1981", "1991", "1995", "1997", "2000", "2003", "2009", "2013", "2026"];

/* ---------- the overlay ---------- */

const OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const host = () => document.querySelector<HTMLElement>("[data-rr]") ?? document.body;
const page = () => document.querySelector<HTMLElement>("[data-rr-body]");
/** Where light is laid: the element that paints the page's ground. Inside the eye's own layer a blend has nothing under it to blend with. */
const ground = () => page()?.closest<HTMLElement>("[data-era-surface]") ?? document.body;

function stage(): HTMLElement {
  let el = document.querySelector<HTMLElement>(".ow");
  if (!el) {
    el = document.createElement("div");
    el.className = "ow";
    el.setAttribute("aria-hidden", "true");
    host().appendChild(el);
  }
  return el;
}
function add<T extends HTMLElement = HTMLElement>(cls: string, into: Element = stage(), tag = "div"): T {
  const el = document.createElement(tag) as T;
  el.className = cls;
  into.appendChild(el);
  return el;
}
/** A layer that belongs to the page's text: it moves with the scroll. */
function pageLayer(cls: string): HTMLElement {
  const el = add(`${cls} ow-page`);
  el.dataset.y = String(window.scrollY);
  return el;
}
export function onScroll() {
  document.querySelectorAll<HTMLElement>(".ow-page").forEach((el) => {
    el.style.transform = `translateY(${Number(el.dataset.y) - window.scrollY}px)`;
  });
}

/** The space between the lids, in the window. */
const band = () => {
  const top = navBottom();
  const bottom = window.innerHeight - lidBottom();
  return { top, bottom, h: bottom - top };
};
/** The eyeball, by the same rule as EyeRead; a narrow window gets the circle that fits it. */
const globe = () => {
  const b = band();
  const w = window.innerWidth;
  const R = w >= RIMS_FROM ? Math.max(360, Math.min(w / 2 - 290, 620)) : Math.min(w, b.h) / 2;
  return { cx: w / 2, cy: b.top + b.h / 2, R };
};

/** The line of the phrase the pointer is on, in the window. */
export function lineAt(spot: Spot, y: number): Box {
  const lines = spot.boxes.map((b) => ({ ...b, top: b.top - window.scrollY }));
  return lines.reduce((best, b) => (Math.abs(b.top + b.height / 2 - y) < Math.abs(best.top + best.height / 2 - y) ? b : best), lines[0]);
}
/** How far along the phrase the pointer is, 0…1, over all its lines. */
export function along(spot: Spot, x: number, y: number): number {
  const at = lineAt(spot, y);
  const total = spot.boxes.reduce((n, b) => n + b.width, 0) || 1;
  let before = 0;
  for (const b of spot.boxes) {
    if (b.left === at.left && b.top - window.scrollY === at.top) break;
    before += b.width;
  }
  return clamp((before + clamp(x - at.left, 0, at.width)) / total, 0, 0.9999);
}

/* ---------- the page behind ---------- */

const held = new Map<string, number>();
/** Sets a mark on an element for as long as anyone holds it. */
function hold(el: Element | null, name: string, value = ""): () => void {
  if (!el) return () => undefined;
  const key = `${name}:${ids(el)}`;
  held.set(key, (held.get(key) ?? 0) + 1);
  el.setAttribute(name, value);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    const n = (held.get(key) ?? 1) - 1;
    held.set(key, n);
    if (n <= 0) {
      held.delete(key);
      el.removeAttribute(name);
    }
  };
}
const idOf = new WeakMap<Element, number>();
let idNext = 0;
const ids = (el: Element) => {
  if (!idOf.has(el)) idOf.set(el, ++idNext);
  return idOf.get(el);
};
/** Everything but this block steps back. */
function recede(block: Element, how: "soft" | "hard"): () => void {
  const a = hold(page(), "data-ow-back", how);
  const b = hold(block, "data-ow-keep");
  return () => {
    a();
    b();
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const registry = () => (typeof CSS !== "undefined" ? ((CSS as any).highlights as Map<string, unknown> | undefined) : undefined);
export function light(name: string, ranges: Range[], priority = 0) {
  const reg = registry();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const H = (globalThis as any).Highlight;
  if (!reg || !H) return;
  if (!ranges.length) return void reg.delete(name);
  const h = new H(...ranges);
  h.priority = priority;
  reg.set(name, h);
}

/* ---------- words that act: copies laid exactly over the originals ---------- */

interface Actor {
  el: HTMLElement;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  k: number;
}
function cast(words: Word[], into: HTMLElement, first = 0): Actor[] {
  const styles = new Map<Element, CSSStyleDeclaration>();
  const range = new Range();
  const read = words.map((w, i) => {
    range.setStart(w.node, w.start);
    range.setEnd(w.node, w.end);
    const r = range.getClientRects()[0] ?? range.getBoundingClientRect();
    const p = w.node.parentElement as Element;
    if (!styles.has(p)) styles.set(p, getComputedStyle(p));
    return { w, r, cs: styles.get(p) as CSSStyleDeclaration, k: first + i };
  });
  return read.map(({ w, r, cs, k }) => {
    const el = document.createElement("span");
    el.className = "ow-word";
    el.textContent = w.text;
    Object.assign(el.style, {
      font: cs.font,
      letterSpacing: cs.letterSpacing,
      fontFeatureSettings: cs.fontFeatureSettings,
      color: cs.color,
      textShadow: cs.textShadow,
      lineHeight: `${r.height}px`,
      transform: `translate(${r.left}px, ${r.top}px)`,
    });
    into.appendChild(el);
    return { el, text: w.text, x: r.left, y: r.top, w: r.width, h: r.height, k };
  });
}
const phraseWords = (s: Spot) => s.words.slice(s.first, s.last + 1);
const put = (a: Actor, dx: number, dy: number, turn = 0) => {
  a.el.style.transform = `translate(${a.x + dx}px, ${a.y + dy}px)${turn ? ` rotate(${turn}deg)` : ""}`;
};
const lineHeight = (el: Element) => parseFloat(getComputedStyle(el).lineHeight) || 28;

/** A frame loop that stops itself when told to. */
function loop(fn: (now: number, dt: number) => boolean | void): () => void {
  let raf = 0;
  let last = performance.now();
  const tick = (now: number) => {
    const dt = Math.min(40, now - last) / 1000;
    last = now;
    if (fn(now, dt) !== false) raf = requestAnimationFrame(tick);
    else raf = 0;
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

/* ---------- lids: how anything pictured opens and shuts ---------- */

/** A w×h picture seen between two lids, open from 0 (a slit) to 1 (all of it). */
function lids(w: number, h: number, open: number): string {
  const y = h / 2;
  const c = y - y * 1.0 * Math.min(1, open * open); // the corners part last, as an eye's do
  const m = y - h * 1.5 * open;
  return `path("M ${-w * 0.02} ${c.toFixed(1)} Q ${w / 2} ${m.toFixed(1)} ${w * 1.02} ${c.toFixed(1)} L ${w * 1.02} ${(h - c).toFixed(1)} Q ${w / 2} ${(h - m).toFixed(1)} ${-w * 0.02} ${(h - c).toFixed(1)} Z")`;
}
function openLids(el: HTMLElement, w: number, h: number, ms: number) {
  el.animate([{ clipPath: lids(w, h, 0) }, { clipPath: lids(w, h, 0.45), offset: 0.42 }, { clipPath: lids(w, h, 1) }], { duration: ms, easing: "cubic-bezier(0.3, 0, 0.2, 1)" });
}
function shutLids(el: HTMLElement, w: number, h: number, ms: number, then: () => void) {
  const a = el.animate([{ clipPath: lids(w, h, 1) }, { clipPath: lids(w, h, 0.4), offset: 0.6 }, { clipPath: lids(w, h, 0) }], { duration: ms, easing: "ease-in", fill: "forwards" });
  a.onfinish = then;
  a.oncancel = then;
}

/** Lets the pictures behind a phrase arrive before they are asked for (the pointer is near). */
const wanted = new Set<string>();
export function warm(o: Open) {
  const srcs = o.do === "print" || o.do === "wall" ? o.frames.map((f) => f.src) : o.do === "ascii" ? [o.src] : [];
  for (const s of srcs) {
    if (wanted.has(s)) continue;
    wanted.add(s);
    const im = new Image();
    im.src = s;
  }
}

/* ---------- the acts ---------- */

function print(ctx: Ctx, o: Extract<Open, { do: "print" }>, draw?: (pic: HTMLElement, w: number, h: number) => string): Running {
  const { spot, calm } = ctx;
  const b = band();
  const one = o.frames[0];
  const shape = o.round ? 1 : (o.shape ?? (one?.at ? 16 / 9 : (one?.size ?? 16 / 9)));
  const w = Math.min(o.w ?? (o.round ? 240 : 400), window.innerWidth - 32);
  const picW = w - 12;
  const picH = Math.min(Math.round(picW / shape), Math.round(b.h * 0.62));

  const el = add(`ow-print${o.round ? " ow-print--round" : ""}`);
  const lid = add("ow-print__lid", el);
  const mat = add("ow-print__mat", lid);
  const pic = add("ow-print__pic", mat);
  el.style.width = `${w}px`;
  pic.style.height = `${picH}px`;
  const cap = add("ow-print__cap", o.round ? el : mat, "p");

  const imgs = o.frames.map((fr) => {
    const im = add<HTMLImageElement>("ow-print__img", pic, "img");
    im.alt = "";
    im.decoding = "async";
    im.src = fr.src;
    if (fr.at) {
      const [x, y, z] = fr.at;
      const iw = picW * z;
      const ih = iw / (fr.size ?? 16 / 9);
      Object.assign(im.style, { width: `${iw}px`, height: `${ih}px`, left: `${picW / 2 - (x / 100) * iw}px`, top: `${picH / 2 - (y / 100) * ih}px` });
    } else Object.assign(im.style, { width: "100%", height: "100%", left: "0", top: "0", objectFit: "cover", objectPosition: "50% 0" });
    return im;
  });
  const shutter = o.by === "blink" ? document.createElementNS("http://www.w3.org/2000/svg", "svg") : null;
  const lidPath = shutter ? document.createElementNS("http://www.w3.org/2000/svg", "path") : null;
  if (shutter && lidPath) {
    shutter.setAttribute("class", "ow-print__shutter");
    shutter.setAttribute("viewBox", `0 0 ${picW} ${picH}`);
    lidPath.setAttribute("fill-rule", "evenodd");
    shutter.appendChild(lidPath);
    pic.appendChild(shutter);
  }
  if (draw) cap.textContent = draw(pic, picW, picH);

  let shown = -1;
  const show = (t: number) => {
    const n = imgs.length;
    if (!n) return;
    if (o.by && n > 1) {
      // two pictures and one way of getting from the first to the second, by hand
      const e = clamp((t - 0.12) / 0.76, 0, 1);
      const [a, z] = imgs;
      if (o.by === "fade") z.style.opacity = String(e);
      if (o.by === "slide") {
        a.style.translate = `${-e * 100}% 0`;
        z.style.translate = `${100 - e * 100}% 0`;
      }
      if (o.by === "blink") {
        z.style.opacity = e >= 0.5 ? "1" : "0";
        const k = Math.abs(2 * e - 1);
        const m = picH / 2;
        const x0 = picW * 0.7 * k;
        const amp = picH * 2.6 * k;
        lidPath?.setAttribute("d", `M0 0H${picW}V${picH}H0Z M${-x0} ${m} Q${picW / 2} ${m - amp} ${picW + x0} ${m} Q${picW / 2} ${m + amp} ${-x0} ${m}Z`);
      }
      const at = e < 0.5 ? 0 : 1;
      const text = (e > 0.02 && e < 0.98 ? one.cap : undefined) ?? o.frames[at].cap;
      if (text !== undefined) cap.textContent = text;
      return;
    }
    const at = Math.floor(t * n);
    if (at === shown) return;
    shown = at;
    imgs.forEach((im, i) => im.toggleAttribute("data-on", i === at));
    if (o.frames[at].cap !== undefined) cap.textContent = o.frames[at].cap ?? "";
  };
  if (o.by) imgs.forEach((im) => im.setAttribute("data-on", ""));
  show(along(spot, ctx.x, ctx.y));

  // it hangs from the word, above it if there is room, and swings with the hand
  const H = el.offsetHeight;
  const line = lineAt(spot, ctx.y);
  const above = line.top - H - 14 > b.top + 4 || line.top - b.top > b.bottom - line.top - line.height;
  const top = above ? Math.max(b.top + 4, line.top - H - 14) : Math.min(b.bottom - H - 4, line.top + line.height + 14);
  el.style.top = `${top}px`;
  el.style.transformOrigin = above ? "50% 100%" : "50% 0";
  const lim = (x: number) => clamp(x, w / 2 + 16, window.innerWidth - w / 2 - 16);
  let tx = lim(ctx.x);
  let x = tx;
  let vx = 0;
  let stop: () => void = () => undefined;
  let going = false;
  const place = () => (el.style.transform = `translateX(${(x - w / 2).toFixed(1)}px) rotate(${(clamp(vx * 0.008, -7, 7) * (above ? 1 : -1)).toFixed(2)}deg)`);
  const swing = () => {
    if (going || calm) {
      if (calm) {
        x = tx;
        place();
      }
      return;
    }
    going = true;
    stop = loop((_n, dt) => {
      vx += ((tx - x) * 150 - vx * 17) * dt;
      x += vx * dt;
      place();
      if (Math.abs(vx) < 2 && Math.abs(tx - x) < 0.4) {
        x = tx;
        vx = 0;
        place();
        going = false;
        return false;
      }
    });
  };
  place();
  const lw = lid.offsetWidth;
  const lh = lid.offsetHeight;
  if (calm) el.animate([{ opacity: 0 }, { opacity: 1 }], 160);
  else openLids(lid, lw, lh, 300);

  return {
    move(mx, my) {
      tx = lim(mx);
      show(along(spot, mx, my));
      swing();
    },
    end() {
      stop();
      cap.style.opacity = o.round ? "0" : "";
      if (calm) el.remove();
      else shutLids(lid, lw, lh, 150, () => el.remove());
    },
  };
}

function wall(ctx: Ctx, o: Extract<Open, { do: "wall" }>): Running {
  const { spot, calm } = ctx;
  const w = window.innerWidth;
  // it runs on behind both lids (the navbar and the ruler lie over it), so their own curves are its edges
  const h = window.innerHeight;
  const el = add("ow-wall");
  const imgs = o.frames.map((fr) => {
    const im = add<HTMLImageElement>("ow-wall__img", el, "img");
    im.alt = "";
    im.decoding = "async";
    im.src = fr.src;
    return im;
  });
  // the year, set in its own era's face
  const year = add("ow-wall__year", el, "span");
  year.style.bottom = `${lidBottom() + 40}px`;
  // the phrase stays where it is, lit, over the picture: it is what the hand is on
  const lift = pageLayer("ow-lift");
  cast(phraseWords(spot), lift);
  let shown = -1;
  const show = (t: number) => {
    const at = Math.floor(t * imgs.length);
    if (at === shown) return;
    shown = at;
    imgs.forEach((im, i) => im.toggleAttribute("data-on", i === at));
    const cap = o.frames[at].cap ?? "";
    year.setAttribute("data-era-surface", cap);
    year.textContent = cap;
  };
  show(along(spot, ctx.x, ctx.y));
  if (calm) el.animate([{ opacity: 0 }, { opacity: 1 }], 200);
  else openLids(el, w, h, 420);
  return {
    move: (x, y) => show(along(spot, x, y)),
    end() {
      lift.remove();
      if (calm) el.remove();
      else shutLids(el, w, h, 200, () => el.remove());
    },
  };
}

/* the lamp is one lamp: a new light turns it, it is not swapped for another */
let lampOff = 0;
const LAMP: Record<string, [string, string, number]> = {
  warm: ["#ffb163", "#ff8a2a", 0.3],
  cool: ["#8fc0ff", "#3f8cff", 0.32],
  dim: ["#57504a", "#000000", 0],
};
function lamp(ctx: Ctx, o: Extract<Open, { do: "lamp" }>): Running {
  window.clearTimeout(lampOff);
  const one = (cls: string) => document.querySelector<HTMLElement>(`.${cls}`) ?? add(cls, ground());
  const shade = one("ow-lamp");
  const glow = one("ow-glow");
  const night = one("ow-night");
  const at = (x: number, y: number) => {
    for (const el of [glow, night]) {
      el.style.setProperty("--ow-x", `${x}px`);
      el.style.setProperty("--ow-y", `${y}px`);
    }
    if (o.kind === "mood") {
      const h = Math.round(along(ctx.spot, x, y) * 330);
      shade.style.backgroundColor = `oklch(0.84 0.15 ${h})`;
      glow.style.color = `oklch(0.68 0.2 ${h})`;
      glow.style.setProperty("--ow-a", "0.42");
    }
  };
  if (o.kind !== "mood" && o.kind !== "night") {
    const [c, g, a] = LAMP[o.kind];
    shade.style.backgroundColor = c;
    glow.style.color = g;
    glow.style.setProperty("--ow-a", String(a));
  }
  at(ctx.x, ctx.y);
  void shade.offsetWidth;
  shade.toggleAttribute("data-on", o.kind !== "night");
  glow.toggleAttribute("data-on", o.kind !== "night");
  night.toggleAttribute("data-on", o.kind === "night");
  return {
    move: at,
    end() {
      const all = [shade, glow, night];
      // a moment's grace, so going from "warm" to "cool" turns the light instead of switching it off between them
      lampOff = window.setTimeout(() => {
        all.forEach((e) => e.removeAttribute("data-on"));
        lampOff = window.setTimeout(() => all.forEach((e) => e.remove()), 420);
      }, 90);
    },
  };
}

function copies(ctx: Ctx, o: Extract<Open, { do: "copies" }>): Running {
  const { spot } = ctx;
  const back = recede(spot.block, "hard");
  const layer = pageLayer("ow-copies");
  const src = add("ow-copy", layer);
  const words = o.of === "block" ? spot.words : phraseWords(spot);
  const actors = cast(words, src);
  const lh = lineHeight(spot.block);
  const top = Math.min(...actors.map((a) => a.y));
  const bottom = Math.max(...actors.map((a) => a.y + a.h));
  const step = o.of === "block" ? Math.ceil((bottom - top) / lh) * lh : lh * Math.max(1, Math.round((bottom - top) / lh));
  src.style.visibility = "hidden";
  // a phrase in the middle of its paragraph repeats over the lines under it: they step back too
  const undo = o.of === "phrase" ? hold(spot.block, "data-ow-faint") : () => undefined;
  if (o.of === "phrase") src.style.visibility = "";
  let k = 0;
  const more = () => {
    k++;
    if (top + step * k > band().bottom) return window.clearInterval(timer);
    const c = src.cloneNode(true) as HTMLElement;
    c.style.visibility = "";
    c.style.transform = `translateY(${step * k}px)`;
    // the same thing, a little less of it each time
    c.style.opacity = String(o.of === "phrase" ? 0.8 ** k : Math.max(0.25, 1 - k * 0.07));
    layer.appendChild(c);
  };
  const timer = window.setInterval(more, 110);
  more();
  return {
    end() {
      window.clearInterval(timer);
      layer.remove();
      undo();
      back();
    },
  };
}

function roll(ctx: Ctx, o: Extract<Open, { do: "roll" }>): Running {
  const { spot, calm } = ctx;
  const line = lineAt(spot, ctx.y);
  const cs = getComputedStyle(spot.words[spot.first].node.parentElement as Element);
  const el = pageLayer("ow-roll");
  el.style.font = cs.font;
  const row = add("ow-roll__row", el);
  const cells = o.slots.map(() => add("ow-roll__cell", row, "span"));
  const count = add("ow-roll__n", row, "span");
  const total = o.slots.reduce((n, s) => n * s.length, 1);
  row.style.top = `${line.top - lineHeight(spot.block)}px`;
  row.style.lineHeight = `${line.height + 6}px`;
  const was: number[] = [];
  const show = (t: number) => {
    let n = Math.floor(t * total);
    count.textContent = `${o.one} ${n + 1} of ${total}`;
    // odometer order, last list fastest, so every step changes something
    const at = o.slots.map(() => 0);
    for (let i = o.slots.length - 1; i >= 0; i--) {
      at[i] = n % o.slots[i].length;
      n = Math.floor(n / o.slots[i].length);
    }
    cells.forEach((c, i) => {
      if (was[i] === at[i]) return;
      was[i] = at[i];
      const word = document.createElement("b");
      word.textContent = o.slots[i][at[i]];
      c.replaceChildren(word);
      if (!calm) word.animate([{ transform: "translateY(70%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 130, easing: OUT });
    });
    // it stays inside the window however long the words are
    row.style.left = `${clamp(line.left - 8, 12, Math.max(12, window.innerWidth - row.offsetWidth - 12))}px`;
  };
  show(along(spot, ctx.x, ctx.y));
  return { move: (x, y) => show(along(spot, x, y)), end: () => el.remove() };
}

function walk(ctx: Ctx, o: Extract<Open, { do: "walk" }>): Running {
  const { spot } = ctx;
  const layer = pageLayer("ow-cast");
  const actors = cast(spot.words, layer);
  const back = hold(spot.block, "data-ow-gone");
  const heavy = o.gait === "heavy";
  const lift = heavy ? 11 : 6;
  const ms = heavy ? 980 : 430;
  actors.forEach((a, i) => {
    const at = (dx: number, dy: number, r: number) => `translate(${a.x + dx}px, ${a.y + dy}px) rotate(${r}deg)`;
    const lean = heavy ? 3.5 : 1.5;
    // a boot is picked up slowly and put down hard; a sneaker hardly touches
    a.el.animate(
      heavy
        ? [
            { transform: at(0, 0, 0), easing: "cubic-bezier(0.4, 0, 0.6, 1)" },
            { transform: at(3, -lift, -lean), offset: 0.52, easing: "cubic-bezier(0.7, 0, 1, 0.6)" },
            { transform: at(5, 2, lean * 0.4), offset: 0.66, easing: "ease-out" },
            { transform: at(0, 0, 0) },
          ]
        : [
            { transform: at(0, 0, 0), easing: "cubic-bezier(0.2, 0, 0.4, 1)" },
            { transform: at(2, -lift, lean), offset: 0.45, easing: "cubic-bezier(0.6, 0, 0.8, 1)" },
            { transform: at(0, 0, 0) },
          ],
      { duration: ms, iterations: Infinity, delay: (i % 2 ? ms / 2 : 0) + (a.x / window.innerWidth) * ms * 0.8 },
    );
  });
  return {
    end() {
      layer.remove();
      back();
    },
  };
}

function unsee(ctx: Ctx): Running {
  const { spot } = ctx;
  const layer = pageLayer("ow-cast");
  const actors = cast(phraseWords(spot), layer);
  light("ow-gone", [spot.range], 5);
  const look = (x: number) => {
    for (const a of actors) {
      const d = Math.abs(x - (a.x + a.w / 2)) / 110;
      a.el.style.filter = `blur(${(9 * Math.max(0.12, 1 - d * d * 0.5)).toFixed(1)}px)`;
    }
  };
  actors.forEach((a) => (a.el.style.transition = "filter 180ms ease-out"));
  void layer.offsetWidth;
  look(ctx.x);
  return {
    move: look,
    end() {
      layer.remove();
      light("ow-gone", []);
    },
  };
}

let uid = 0;
function orbit(ctx: Ctx, o: Extract<Open, { do: "orbit" }>): Running {
  const { spot } = ctx;
  const back = recede(spot.block, "hard");
  const { cx, cy, R } = globe();
  const b = band();
  // the whole ring is seen: where the band is lower than the eyeball it takes the band's height
  const r = Math.min(R, b.h / 2) - 22;
  const id = `ow-orbit-${++uid}`;
  const el = add("ow-orbit");
  el.innerHTML = `<svg width="${window.innerWidth}" height="${window.innerHeight}"><defs><path id="${id}" d="M ${cx - r} ${cy} a ${r} ${r} 0 1 1 ${2 * r} 0 a ${r} ${r} 0 1 1 ${-2 * r} 0"/></defs><g><text><textPath href="#${id}"></textPath></text></g></svg>`;
  const g = el.querySelector("g") as SVGGElement;
  const text = el.querySelector("text") as SVGTextElement;
  const tp = el.querySelector("textPath") as SVGTextPathElement;
  const round = 2 * Math.PI * r;
  tp.textContent = o.text;
  const one = text.getComputedTextLength() || round;
  const times = Math.max(1, Math.round(round / one));
  tp.textContent = o.text.repeat(times);
  // set to close on itself, so the loop has no seam to find
  tp.setAttribute("textLength", String(round - 1));
  let angle = 0;
  let speed = 14;
  let px = ctx.x;
  let py = ctx.y;
  const stop = loop((_n, dt) => {
    speed += (14 - speed) * Math.min(1, dt * 1.4);
    angle = (angle + speed * dt) % 360;
    g.setAttribute("transform", `rotate(${angle.toFixed(2)} ${cx} ${cy})`);
  });
  return {
    move(x, y) {
      // run faster, arrive nowhere sooner
      speed = Math.min(170, speed + Math.hypot(x - px, y - py) * 0.9);
      px = x;
      py = y;
    },
    end() {
      stop();
      el.remove();
      back();
    },
  };
}

/** The blocks of words in sight around this one. */
function around(block: HTMLElement, before: number, after: number): HTMLElement[] {
  const b = band();
  const kids = Array.from(block.parentElement?.children ?? []) as HTMLElement[];
  const at = kids.indexOf(block);
  return kids.slice(Math.max(0, at - before), at + after + 1).filter((k) => {
    const r = k.getBoundingClientRect();
    return k === block || (/^(P|UL|OL|H2|H3|BLOCKQUOTE)$/.test(k.tagName) && r.bottom > b.top && r.top < b.bottom);
  });
}

function lost(ctx: Ctx): Running {
  const { spot } = ctx;
  const layer = pageLayer("ow-cast");
  const blocks = around(spot.block, 2, 3);
  const backs = blocks.map((k) => hold(k, "data-ow-gone"));
  const moving: { a: Actor; anim: Animation }[] = [];
  for (const k of blocks) {
    const words = k === spot.block ? spot.words : wordsOf(k);
    cast(words, layer).forEach((a) => {
      // the phrase holds still: it is the only thing left to steer by
      if (k === spot.block && a.k >= spot.first && a.k <= spot.last) return void a.el.setAttribute("data-lit", "");
      const way = Math.random() * Math.PI * 2;
      const far = 50 + Math.random() * 190;
      const to = `translate(${a.x + Math.cos(way) * far * 1.5}px, ${a.y + Math.sin(way) * far}px) rotate(${(Math.random() - 0.5) * 70}deg)`;
      const anim = a.el.animate([{ transform: a.el.style.transform }, { transform: to, opacity: 0.55 }], { duration: 3800 + Math.random() * 2600, easing: "cubic-bezier(0.16, 0.7, 0.3, 1)", fill: "forwards", delay: Math.random() * 160 });
      moving.push({ a, anim });
    });
  }
  return {
    end() {
      // and home again, quicker than they left
      let left = moving.length;
      const done = () => {
        if (--left > 0) return;
        layer.remove();
        backs.forEach((f) => f());
      };
      if (!left) return done();
      moving.forEach(({ a, anim }) => {
        const now = getComputedStyle(a.el);
        const from = { transform: now.transform, opacity: now.opacity };
        const home = a.el.animate([from, { transform: `translate(${a.x}px, ${a.y}px)`, opacity: 1 }], { duration: 420, easing: OUT, fill: "forwards" });
        anim.cancel();
        home.onfinish = done;
      });
    },
  };
}

function water(ctx: Ctx): Running {
  const { spot } = ctx;
  const layer = pageLayer("ow-cast");
  const blocks = around(spot.block, 1, 1);
  const actors = blocks.flatMap((k) => cast(k === spot.block ? spot.words : wordsOf(k), layer));
  const backs = blocks.map((k) => hold(k, "data-ow-gone"));
  const t0 = performance.now();
  const drops: { x: number; y: number; t: number; a: number }[] = [{ x: ctx.x, y: ctx.y, t: t0, a: 1.5 }];
  let px = ctx.x;
  let py = ctx.y;
  const y0 = window.scrollY;
  const stop = loop((now) => {
    const rise = Math.min(1, (now - t0) / 700);
    while (drops.length && now - drops[0].t > 2600) drops.shift();
    for (const a of actors) {
      const x = a.x + a.w / 2;
      const y = a.y + a.h / 2;
      // a slow swell under everything, and a ring from each place the pointer touched
      let dy = Math.sin(now / 760 + x / 120 + y / 70) * 3.2 * rise;
      let dx = Math.cos(now / 980 + y / 90) * 1.6 * rise;
      for (const d of drops) {
        const age = (now - d.t) / 1000;
        const vx = x - d.x;
        const vy = y - d.y;
        const far = Math.hypot(vx, vy) || 1;
        const off = (far - age * 270) / 46;
        if (Math.abs(off) > 3) continue;
        const amp = 15 * d.a * Math.exp(-off * off) * Math.exp(-age * 1.35);
        dy += (vy / far) * amp - amp * 0.35;
        dx += (vx / far) * amp;
      }
      put(a, dx, dy, dx * 0.35);
    }
  });
  return {
    move(x, y) {
      if (Math.hypot(x - px, y - py) < 26) return;
      px = x;
      py = y;
      drops.push({ x, y: y + window.scrollY - y0, t: performance.now(), a: 0.8 });
      if (drops.length > 9) drops.shift();
    },
    end() {
      stop();
      actors.forEach((a) => {
        a.el.style.transition = `transform 260ms ${OUT}`;
        put(a, 0, 0);
      });
      window.setTimeout(() => {
        layer.remove();
        backs.forEach((f) => f());
      }, 260);
    },
  };
}

/* a ukulele's four strings, top to bottom as they lie: G C E A, in the usual high-G tuning */
const UKE: [string, number][] = [
  ["G", 392],
  ["C", 261.63],
  ["E", 329.63],
  ["A", 440],
];
let audio: AudioContext | null = null;
const tones = new Map<number, AudioBuffer>();
/** One plucked string (Karplus and Strong, 1983): a burst of noise going round a loop the length of the note. */
function pluck(hz: number, force: number) {
  // the browser plays nothing until the visitor has clicked or typed somewhere: until then the strings are only seen
  if (!navigator.userActivation?.hasBeenActive) return;
  audio ??= new AudioContext();
  void audio.resume();
  let buf = tones.get(hz);
  if (!buf) {
    const sr = audio.sampleRate;
    const n = Math.round(sr / hz);
    buf = audio.createBuffer(1, Math.floor(sr * 1.6), sr);
    const out = buf.getChannelData(0);
    const ring = Float32Array.from({ length: n }, () => Math.random() * 2 - 1);
    // nylon is soft: take the edge off the burst first
    for (let p = 0; p < 2; p++) for (let i = 1; i < n; i++) ring[i] = (ring[i] + ring[i - 1]) / 2;
    for (let i = 0; i < out.length; i++) {
      const k = i % n;
      out[i] = ring[k];
      ring[k] = 0.496 * (ring[k] + ring[(k + 1) % n]);
    }
    tones.set(hz, buf);
  }
  const src = audio.createBufferSource();
  const vol = audio.createGain();
  src.buffer = buf;
  vol.gain.value = 0.1 + 0.16 * force;
  src.connect(vol).connect(audio.destination);
  src.start();
}
function strings(ctx: Ctx): Running {
  const { spot, calm } = ctx;
  const back = recede(spot.block, "hard");
  const undo = hold(spot.block, "data-ow-faint");
  const line = lineAt(spot, ctx.y);
  const yc = line.top + line.height / 2;
  const { cx, cy, R } = globe();
  const gap = 24;
  const layer = pageLayer("ow-strings");
  const lift = pageLayer("ow-lift ow-lift--text");
  cast(phraseWords(spot), lift);
  const ys = UKE.map((_, i) => yc + (i - 1.5) * gap);
  // each runs from edge to edge of the eyeball
  const spans = ys.map((y) => {
    const half = Math.sqrt(Math.max(0, R * R - (y - cy) ** 2)) - 6;
    return [Math.max(8, cx - half), Math.min(window.innerWidth - 8, cx + half)];
  });
  layer.innerHTML = `<svg width="${window.innerWidth}" height="${window.innerHeight}">${ys.map((y, i) => `<path data-s="${i}" d="M${spans[i][0]} ${y}H${spans[i][1]}"/><text x="${spans[i][0] + 10}" y="${y - 5}">${UKE[i][0]}</text>`).join("")}</svg>`;
  const paths = Array.from(layer.querySelectorAll("path"));
  const names = Array.from(layer.querySelectorAll("text"));
  const hit = ys.map(() => ({ t: -1e9, a: 0, x: 0 }));
  let stop: () => void = () => undefined;
  let going = false;
  const ringing = () => {
    if (going) return;
    going = true;
    stop = loop((now) => {
      let alive = false;
      hit.forEach((s, i) => {
        const age = (now - s.t) / 1000;
        const amp = s.a * Math.exp(-age * 3.1);
        const [x0, x1] = spans[i];
        if (amp < 0.25) {
          paths[i].setAttribute("d", `M${x0} ${ys[i]}H${x1}`);
          paths[i].removeAttribute("data-on");
          names[i].removeAttribute("data-on");
          return;
        }
        alive = true;
        const y = ys[i] + amp * 2 * Math.cos(age * 2 * Math.PI * (15 + i * 2));
        // the bend starts under the finger and settles into the middle
        const x = s.x + ((x0 + x1) / 2 - s.x) * Math.min(1, age * 2.4);
        paths[i].setAttribute("d", `M${x0} ${ys[i]}Q${x.toFixed(1)} ${y.toFixed(1)} ${x1} ${ys[i]}`);
      });
      if (!alive) going = false;
      return alive;
    });
  };
  let py = ctx.y;
  let pt = performance.now();
  const play = (i: number, x: number, force: number) => {
    hit[i] = { t: performance.now(), a: calm ? 0 : 5 + 13 * force, x };
    paths[i].setAttribute("data-on", "");
    names[i].setAttribute("data-on", "");
    pluck(UKE[i][1], force);
    ringing();
  };
  // it is strummed once as it comes, so it is clear what it is
  const timers = UKE.map((_, i) => window.setTimeout(() => play(i, ctx.x, 0.35), 40 + i * 55));
  return {
    move(x, y) {
      const now = performance.now();
      const force = clamp(Math.abs(y - py) / Math.max(8, now - pt) / 1.6, 0.15, 1);
      ys.forEach((s, i) => {
        if ((py < s && y >= s) || (py > s && y <= s)) play(i, x, force);
      });
      py = y;
      pt = now;
    },
    holds: (x, y) => Math.abs(y - yc) < gap * 2.6 && x > cx - R && x < cx + R,
    end() {
      timers.forEach((t) => window.clearTimeout(t));
      stop();
      layer.remove();
      lift.remove();
      undo();
      back();
    },
  };
}

function eras(ctx: Ctx): Running {
  const { spot, calm } = ctx;
  const back = recede(spot.block, "hard");
  const undo = hold(spot.block, "data-ow-faint");
  const line = lineAt(spot, ctx.y);
  const size = parseFloat(getComputedStyle(spot.block).fontSize);
  const text = phraseWords(spot).map((w) => w.text).join(" ");
  const layer = pageLayer("ow-eras");
  const rowH = Math.round(size * 2.15);
  const b = band();
  const total = rowH * ERAS.length;
  // the row under the pointer is the phrase's own line; the rest stand above and below it, inside the lids
  const top = clamp(line.top + line.height / 2 - rowH * 4.5, b.top + 6, Math.max(b.top + 6, b.bottom - total - 6));
  const rows = ERAS.map((era, i) => {
    const el = add("ow-eras__row", layer, "span");
    el.setAttribute("data-era-surface", era);
    el.textContent = text;
    Object.assign(el.style, { left: `${line.left - size * 0.6}px`, top: `${top + i * rowH}px`, height: `${rowH}px`, fontSize: `${size}px` });
    const from = line.top + line.height / 2 - (top + i * rowH + rowH / 2);
    if (!calm) el.animate([{ transform: `translateY(${from}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 340, delay: Math.abs(from) * 0.22, easing: OUT, fill: "backwards" });
    return el;
  });
  const near = (y: number) => rows.forEach((r, i) => r.toggleAttribute("data-on", Math.abs(top + (i + 0.5) * rowH - y) <= rowH / 2));
  near(ctx.y);
  return {
    move: (_x, y) => near(y),
    // the pile can be run through with the pointer
    holds: (x, y) => y > top && y < top + total && x > line.left - 30 && x < line.left + line.width + 60,
    end() {
      layer.remove();
      undo();
      back();
    },
  };
}

function mountain(ctx: Ctx): Running {
  const { spot } = ctx;
  const back = recede(spot.block, "hard");
  const gone = hold(spot.block, "data-ow-gone");
  const layer = pageLayer("ow-cast");
  const actors = cast(spot.words, layer);
  const lh = lineHeight(spot.block) * 0.94;
  const box = spot.block.getBoundingClientRect();
  const space = parseFloat(getComputedStyle(spot.block).fontSize) * 0.42;
  const widest = Math.min(box.width, window.innerWidth - 40);

  // a comma after a link is its own run of text: it stays on the word it was set against
  const tight = actors.map((a, i) => i > 0 && Math.abs(actors[i - 1].y - a.y) < 2 && a.x - (actors[i - 1].x + actors[i - 1].w) < 2);
  // the paragraph set again, one word at the summit and each line a little wider than the one above
  const rows = (step: number) => {
    const out: Actor[][] = [[]];
    let used = 0;
    actors.forEach((a, i) => {
      const limit = 30 + (out.length - 1) * step;
      const gap = used && !tight[i] ? space : 0;
      if (used && !tight[i] && used + gap + a.w > limit) {
        out.push([]);
        used = 0;
      }
      out[out.length - 1].push(a);
      used += used ? gap + a.w : a.w;
    });
    return out;
  };
  let step = 96;
  let set = rows(step);
  while (step > 26 && 30 + (set.length - 1) * step > widest) set = rows((step -= 4));
  const b = band();
  const H = set.length * lh;
  const base = clamp(box.bottom, Math.min(b.bottom - 8, b.top + H + 14), b.bottom - 8);
  const mid = box.left + box.width / 2;
  set.forEach((row, i) => {
    const gapBefore = (a: Actor, at: number) => (at && !tight[actors.indexOf(a)] ? space : 0);
    const w = row.reduce((n, a, at) => n + a.w + gapBefore(a, at), 0);
    // the summit stands a little left of the middle, so one side is steeper
    let x = mid - w / 2 - (1 - i / Math.max(1, set.length - 1)) * widest * 0.07;
    const y = base - (set.length - i) * lh;
    row.forEach((a, at) => {
      x += gapBefore(a, at);
      a.el.animate([{ transform: a.el.style.transform }, { transform: `translate(${x}px, ${y}px)` }], { duration: 720, delay: (set.length - i) * 26, easing: "cubic-bezier(0.4, 0, 0.1, 1)", fill: "both" });
      x += a.w;
    });
  });
  return {
    end() {
      actors.forEach((a) => {
        const from = getComputedStyle(a.el).transform;
        a.el.getAnimations().forEach((n) => n.cancel());
        a.el.animate([{ transform: from }, { transform: `translate(${a.x}px, ${a.y}px)` }], { duration: 260, easing: OUT, fill: "forwards" });
      });
      back();
      window.setTimeout(() => {
        layer.remove();
        gone();
      }, 260);
    },
  };
}

function thread(ctx: Ctx, o: Extract<Open, { do: "thread" }>): Running {
  const { spot, calm } = ctx;
  const back = recede(spot.block, "soft");
  const want = new Set(o.to);
  const found = around(spot.block, 1, 2).flatMap((k) => {
    const seen = k === spot.block ? spot.words : wordsOf(k);
    return seen
      .filter((w, i) => want.has(w.text.toLowerCase().replace(/[^\p{L}\p{N}-]+/gu, "")) && !(k === spot.block && i >= spot.first && i <= spot.last))
      .map((w) => {
        const r = new Range();
        r.setStart(w.node, w.start);
        r.setEnd(w.node, w.end - (w.text.match(/[^\p{L}\p{N}]+$/u)?.[0].length ?? 0));
        return r;
      });
  });
  light("ow-thread", found, 4);
  const from = lineAt(spot, ctx.y);
  const x0 = from.left + from.width / 2;
  const y0 = from.top + from.height / 2;
  const layer = pageLayer("ow-thread");
  const ends = found.map((r) => r.getBoundingClientRect());
  layer.innerHTML = `<svg width="${window.innerWidth}" height="${window.innerHeight}">${ends
    .map((r, i) => {
      const x = r.left + r.width / 2;
      const up = r.top + r.height / 2 < y0;
      const y = up ? r.bottom : r.top;
      const s = up ? from.top : from.top + from.height;
      const sag = (y - s) * 0.5;
      return `<path pathLength="1" style="animation-delay:${calm ? 0 : i * 45}ms" d="M${x0} ${s}C${x0} ${s + sag} ${x} ${y - sag} ${x} ${y}"/><circle cx="${x}" cy="${y}" r="2.5"/>`;
    })
    .join("")}</svg>`;
  return {
    end() {
      light("ow-thread", []);
      layer.remove();
      back();
    },
  };
}

function clock(ctx: Ctx, o: Extract<Open, { do: "clock" }>): Running {
  const { spot } = ctx;
  const back = recede(spot.block, "soft");
  const waiting = hold(host(), "data-ow-wait");
  const layer = pageLayer("ow-cast");
  const actors = cast(phraseWords(spot), layer);
  light("ow-gone", [spot.range], 5);
  const a = actors.find((n) => /\d/.test(n.text));
  actors.forEach((n) => n.el.setAttribute("data-lit", ""));
  const [num] = a?.text.match(/[\d.]*\d/) ?? [""];
  const places = num.split(".")[1]?.length ?? 0;
  const t0 = performance.now();
  const stop = loop((now) => {
    const t = Math.min(1, (now - t0) / 1000 / o.seconds);
    if (a) a.el.textContent = a.text.replace(num, (Number(num) * t).toFixed(places));
    if (t < 1) return true;
    // that is how long it was: the page is given back
    waiting();
    back();
    return false;
  });
  return {
    end() {
      stop();
      waiting();
      back();
      layer.remove();
      light("ow-gone", []);
    },
  };
}

function marked(el: Element | null, name: string): Running {
  return { end: hold(el, name) };
}

function grain(): Running {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 256;
  const g = tile.getContext("2d") as CanvasRenderingContext2D;
  const im = g.createImageData(256, 256);
  for (let i = 0; i < im.data.length; i += 4) {
    im.data[i] = im.data[i + 1] = im.data[i + 2] = Math.random() * 255;
    im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const el = add("ow-grain", ground());
  el.style.backgroundImage = `url(${tile.toDataURL()})`;
  // twelve times a second, as the sentence says
  const timer = window.setInterval(() => {
    el.style.backgroundPosition = `${Math.random() * 256}px ${Math.random() * 256}px`;
  }, 1000 / 12);
  return {
    end() {
      window.clearInterval(timer);
      el.remove();
    },
  };
}

function ascii(ctx: Ctx, o: Extract<Open, { do: "ascii" }>): Running {
  return print(ctx, { do: "print", frames: [], w: 520 }, (pic, w, h) => {
    const cols = 104;
    const pre = add("ow-ascii", pic, "pre");
    const size = w / cols / 0.6;
    pre.style.fontSize = `${size}px`;
    pre.style.lineHeight = `${size}px`;
    const rows = Math.floor(h / size);
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas");
      c.width = cols;
      c.height = rows;
      const g = c.getContext("2d", { willReadFrequently: true });
      if (!g) return;
      g.drawImage(im, 0, 0, cols, rows);
      const px = g.getImageData(0, 0, cols, rows).data;
      const ramp = " .:-=+*#%@";
      let out = "";
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) out += ramp[Math.min(9, Math.floor((px[(y * cols + x) * 4 + 1] / 256) * 13))];
        out += "\n";
      }
      pre.textContent = out;
    };
    im.src = o.src;
    return o.cap;
  });
}

/** A line of the page's score, set off by looking: it lasts as long as the look. */
function cue(ctx: Ctx, calls: fx.FxCall[], placed?: fx.Placed): Running {
  const { spot } = ctx;
  const focus = hold(spot.block, "data-rr-focus");
  const p = placed ?? { cue: { on: spot.on, do: calls }, block: 0, first: spot.first, last: spot.last, range: spot.range, linked: false };
  fx.clear();
  fx.run(p, spot.block, spot.words);
  const off = JSON.stringify(p.cue.do).includes("tubeoff");
  return {
    end() {
      fx.clear();
      focus();
      // a tube that was switched off warms up again
      if (off) fx.run({ ...p, cue: { on: spot.on, do: "warm" } }, spot.block, spot.words);
    },
  };
}

export function start(ctx: Ctx): Running {
  const o = ctx.spot.open;
  if (ctx.spot.cue) return cue(ctx, [], ctx.spot.cue);
  switch (o.do) {
    case "print": return print(ctx, o);
    case "wall": return wall(ctx, o);
    case "lamp": return lamp(ctx, o);
    case "copies": return copies(ctx, o);
    case "roll": return roll(ctx, o);
    case "walk": return walk(ctx, o);
    case "unsee": return unsee(ctx);
    case "orbit": return orbit(ctx, o);
    case "lost": return lost(ctx);
    case "water": return water(ctx);
    case "strings": return strings(ctx);
    case "eras": return eras(ctx);
    case "mountain": return mountain(ctx);
    case "thread": return thread(ctx, o);
    case "clock": return clock(ctx, o);
    case "frost": return marked(page(), "data-ow-frost");
    case "breathe": return marked(page(), "data-ow-breathe");
    case "grain": return grain();
    case "ascii": return ascii(ctx, o);
    case "fx": return cue(ctx, o.calls);
  }
}

/** Leaves nothing behind: the page is being left. */
export function sweep() {
  document.querySelectorAll(".ow, .ow-lamp, .ow-glow, .ow-night, .ow-grain").forEach((el) => el.remove());
  for (const n of ["ow-live", "ow-near", "ow-hot", "ow-gone", "ow-thread"]) light(n, []);
}
