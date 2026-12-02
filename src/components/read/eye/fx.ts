"use client";

/**
 * Read, the lesson (docs/READ_EYE_PLAN.md, skill read-lesson): what a spoken
 * word does to the page. The reference's contract, `on("word")`, on our own material.
 *
 * - A cue is a phrase of the page's own text and an effect. It fires when the
 *   voice reaches the phrase's last word. A phrase that is not in the text is
 *   reported, as the reference fails its build on one.
 * - The effects are the eye's own behaviour, done to the page the reader is
 *   inside: it blinks, its pupil closes on a bright page, its gaze jumps, the
 *   picture switches off like its tube. No eye is drawn.
 * - A figure that is looked at (not read) plays itself: a timeline lights one
 *   step at a time, a pair shows one side then the other.
 * - The cue phrases stay live after the voice has passed: a click replays one.
 *
 * Everything here is DOM attributes and one overlay, so the shared figure
 * components are untouched. Styles: fx.css.
 */

import { lidBottom, midLine, navBottom } from "./util";

export type FxCall = string | [string, ...unknown[]];
export interface Cue {
  /** Words of the page, in order. The effect fires on the last one. */
  on: string;
  /** One effect by name, or a list of calls: "blink", or [["aperture", 0.3, 110], "light"]. */
  do: string | FxCall[];
}
export interface FxWord {
  node: Text;
  start: number;
  end: number;
  text: string;
}
export interface Placed {
  cue: Cue;
  block: number;
  first: number;
  last: number;
  range: Range;
  /** The phrase runs into a link: the voice still sets it off, but a click there belongs to the link. */
  linked: boolean;
}
interface Ctx {
  block: Element;
  words: FxWord[];
  at: number;
}

const ERAS = ["1970", "1981", "1991", "1995", "1997", "2000", "2003", "2009", "2013", "2026"];
/** One millimetre on the page's own grid, in CSS pixels (a macro view, as the page's grid study is). */
const MM = 12;

/* ---------- placing the cues in the text ---------- */

const norm = (w: string) => w.toLowerCase().replace(/[’‘]/g, "'").replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");

/** Finds each cue in the page, in reading order: a cue is looked for after the one before it. */
export function place(cues: Cue[], blocks: Element[], wordsOf: (b: Element) => FxWord[], spoken: RegExp): Placed[] {
  const lines = blocks.map((b) => (spoken.test(b.tagName) ? wordsOf(b) : []));
  const out: Placed[] = [];
  let b0 = 0;
  let w0 = 0;
  for (const cue of cues) {
    const want = cue.on.split(/\s+/).map(norm).filter(Boolean);
    let found = false;
    for (let b = b0; b < lines.length && !found; b++) {
      const words = lines[b];
      for (let w = b === b0 ? w0 : 0; w + want.length <= words.length; w++) {
        if (!want.every((t, k) => norm(words[w + k].text) === t)) continue;
        const last = w + want.length - 1;
        const range = new Range();
        // the mark sits under the words, not under the comma after them
        range.setStart(words[w].node, words[w].start + (words[w].text.match(/^[^\p{L}\p{N}]+/u)?.[0].length ?? 0));
        range.setEnd(words[last].node, words[last].end - (words[last].text.match(/[^\p{L}\p{N}]+$/u)?.[0].length ?? 0));
        const linked = [words[w], words[last]].some((x) => Boolean(x.node.parentElement?.closest("a")));
        out.push({ cue, block: b, first: w, last, range, linked });
        b0 = b;
        w0 = last + 1;
        found = true;
        break;
      }
    }
    if (!found && process.env.NODE_ENV !== "production") console.warn(`[read lesson] cue not in the text: "${cue.on}"`);
  }
  return out;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const registry = () => (typeof CSS !== "undefined" ? ((CSS as any).highlights as Map<string, unknown> | undefined) : undefined);

/** Marks the cue phrases in the text (a dotted line under them), or clears the marks. */
export function markLive(placed: Placed[] | null) {
  const reg = registry();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const H = (globalThis as any).Highlight;
  if (!reg || !H) return;
  const mine = placed?.filter((p) => !p.linked) ?? [];
  if (!mine.length) return void reg.delete("rr-live");
  const h = new H(...mine.map((p) => p.range));
  h.priority = -1;
  reg.set("rr-live", h);
}

/** The cue under a point of the window, if any. */
export function hit(x: number, y: number, placed: Placed[]): Placed | undefined {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const doc = document as any;
  let node: Node | null = null;
  let offset = 0;
  if (doc.caretPositionFromPoint) {
    const p = doc.caretPositionFromPoint(x, y);
    node = p?.offsetNode ?? null;
    offset = p?.offset ?? 0;
  } else if (doc.caretRangeFromPoint) {
    const r: Range | null = doc.caretRangeFromPoint(x, y);
    node = r?.startContainer ?? null;
    offset = r?.startOffset ?? 0;
  }
  if (!node) return undefined;
  return placed.find((p) => {
    if (p.linked || !p.range.isPointInRange(node as Node, offset)) return false;
    // the caret snaps to the nearest text: only count a point that is on the phrase
    return Array.from(p.range.getClientRects()).some((r) => x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 2 && y <= r.bottom + 2);
  });
}

/* ---------- the stage: one overlay, and what is set on the page ---------- */

let timers: number[] = [];
let undos: (() => void)[] = [];
let frames: number[] = [];

const body = () => document.querySelector<HTMLElement>("[data-rr-body]");
const surface = () => document.querySelector<HTMLElement>(".rr-surface");

function stage(): HTMLElement {
  let el = document.querySelector<HTMLElement>(".fx-stage");
  if (!el) {
    el = document.createElement("div");
    el.className = "fx-stage";
    el.setAttribute("aria-hidden", "true");
    (document.querySelector("[data-rr]") ?? document.body).appendChild(el);
  }
  el.style.setProperty("--fx-y", `${Math.round(midLine())}px`);
  return el;
}

function layer(cls: string): HTMLElement {
  const st = stage();
  let el = st.querySelector<HTMLElement>(`:scope > .${cls}`);
  if (!el) {
    el = document.createElement("div");
    el.className = cls;
    st.appendChild(el);
  }
  return el;
}
/** A layer that changes what is behind it. Set here, not in fx.css: this build's CSS step drops the unprefixed property. */
function behind(cls: string, filter: string) {
  const el = layer(cls);
  el.style.setProperty("backdrop-filter", filter);
  el.style.setProperty("-webkit-backdrop-filter", filter);
}
const drop = (cls: string) => document.querySelector(`.fx-stage > .${cls}`)?.remove();

const later = (fn: () => void, ms: number) => {
  timers.push(window.setTimeout(fn, ms));
};

/** Sets a mark on an element, for a while or until the block ends. */
function flag(el: Element | null, name: string, ms?: number) {
  if (!el) return;
  const attr = `data-fx-${name}`;
  el.setAttribute(attr, "");
  const off = () => el.removeAttribute(attr);
  undos.push(off);
  if (ms) later(off, ms);
}
const unflag = (el: Element | null, name: string) => el?.removeAttribute(`data-fx-${name}`);

/** Ends everything in flight: called when the voice moves to another block, pauses, or the page calms. */
export function clear() {
  timers.forEach((t) => window.clearTimeout(t));
  frames.forEach((f) => cancelAnimationFrame(f));
  timers = [];
  frames = [];
  const list = undos;
  undos = [];
  list.forEach((u) => u());
  document.querySelector(".fx-stage")?.replaceChildren();
  apR = 0;
}

const blink = () => window.dispatchEvent(new Event("kiruk:blink"));

/* ---------- the pupil: how much of the page the eye lets in ---------- */

let apR = 0;
/** The pupil is on the word being read: its centre goes where the lit word is, in jumps, as the eye does. */
export function follow(w?: FxWord) {
  const el = document.querySelector<HTMLElement>(".fx-stage > .fx-aperture");
  if (!el || !w) return;
  const range = new Range();
  range.setStart(w.node, w.start);
  range.setEnd(w.node, w.end);
  const r = range.getBoundingClientRect();
  el.style.setProperty("--fx-ax", `${Math.round(r.left + r.width / 2)}px`);
  el.style.setProperty("--fx-ay", `${Math.round(r.top + r.height / 2)}px`);
}

function aperture(to: number, ms = 600, at?: FxWord) {
  const el = layer("fx-aperture");
  if (!apR) follow(at);
  const full = Math.hypot(window.innerWidth, window.innerHeight) / 2 + 120;
  const band = window.innerHeight - navBottom() - lidBottom();
  const target = to >= 1 ? full : Math.max(150, to * band * 0.6);
  const from = apR || full;
  const t0 = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / Math.max(1, ms));
    const e = 1 - (1 - k) ** 3;
    apR = from + (target - from) * e;
    el.style.setProperty("--fx-ap", `${apR.toFixed(1)}px`);
    if (k < 1) frames.push(requestAnimationFrame(step));
    else if (to >= 1) {
      el.remove();
      apR = 0;
    }
  };
  frames.push(requestAnimationFrame(step));
}

/** Is this era's page dark? Read from the surface's own background. */
function pageIsDark(): boolean {
  const s = surface();
  const m = s ? getComputedStyle(s).backgroundColor.match(/[\d.]+/g) : null;
  if (!m || m.length < 3) return true;
  const [r, g, b] = m.map(Number);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}

/* ---------- the gaze: where the eye is, shown only while the page talks about it ---------- */

function gazeAt(ctx: Ctx, k: number, dx = 0, dy = 0) {
  const w = ctx.words[Math.max(0, Math.min(ctx.words.length - 1, k))];
  if (!w) return;
  const range = new Range();
  range.setStart(w.node, w.start);
  range.setEnd(w.node, w.end);
  const r = range.getBoundingClientRect();
  const el = layer("fx-gaze");
  el.style.transform = `translate(${Math.round(r.left + r.width / 2 + dx)}px, ${Math.round(r.top + r.height / 2 + dy)}px)`;
}

/* ---------- figures that are looked at: they play themselves ---------- */

interface Look {
  sel: string;
  groups?: (el: Element) => Element[][];
  each?: number;
  /** Only the current one is lit (a strip, a pair); otherwise they stay lit as they come. */
  one?: boolean;
  /** No steps: one mark on the figure for this long. */
  mark?: [string, number];
  /** A figure with a life of its own (flow.tsx): it is told to play, and says how long it takes. */
  fig?: boolean;
}
const each = (sel: string) => (el: Element) => Array.from(el.querySelectorAll(sel)).map((x) => [x]);
const LOOKS: Look[] = [
  { sel: "[data-fig]", fig: true },
  { sel: ".mk-eras", groups: each(":scope > figure"), each: 300, one: true },
  { sel: "figure.mdx-figure", groups: each("ol[role=list] > li"), each: 720 },
  { sel: ".mk-gens", groups: each(".mk-gen"), each: 720 },
  { sel: ".mk-pair", groups: each(":scope > figure"), each: 1400, one: true },
  { sel: "table", groups: each("tbody tr"), each: 900 },
  { sel: ".mk-spec", groups: (el) => Array.from(el.children).map((row) => Array.from(row.children)), each: 460 },
  { sel: "pre", mark: ["reveal", 3200] },
];

function steps(host: Element, groups: Element[][], ms: number, one?: boolean, from = 0): number {
  const all = groups.flat();
  flag(host, "on");
  all.forEach((x) => {
    x.setAttribute("data-fx-item", "");
    x.setAttribute("data-fx-dim", "");
  });
  undos.push(() => all.forEach((x) => ["item", "dim", "now"].forEach((n) => x.removeAttribute(`data-fx-${n}`))));
  groups.forEach((g, k) =>
    later(() => {
      all.forEach((x) => {
        x.removeAttribute("data-fx-now");
        if (one) x.setAttribute("data-fx-dim", "");
      });
      g.forEach((x) => {
        x.removeAttribute("data-fx-dim");
        x.setAttribute("data-fx-now", "");
      });
    }, from + k * ms),
  );
  const end = from + groups.length * ms + 300;
  later(() => all.forEach((x) => ["dim", "now"].forEach((n) => x.removeAttribute(`data-fx-${n}`))), end);
  return end + 500;
}

/** Plays the figure in a block that is looked at. Returns how long the eye should rest on it (0: nothing to play). */
export function look(block: Element): number {
  for (const l of LOOKS) {
    const host = block.matches(l.sel) ? block : block.querySelector(l.sel);
    if (!host) continue;
    if (l.fig) {
      const el = host as HTMLElement;
      window.dispatchEvent(new CustomEvent("rr:fig", { detail: { id: el.dataset.fig, cmd: "play" } }));
      return Number(el.dataset.rest) || 4000;
    }
    if (l.mark) {
      flag(host, l.mark[0], l.mark[1]);
      return l.mark[1] + 400;
    }
    const groups = l.groups?.(host) ?? [];
    if (groups.length < 2) continue;
    return steps(host, groups, l.each ?? 600, l.one, 350);
  }
  return 0;
}

/* ---------- the effects a cue can call ---------- */

let eraAt = -1;
let eraWas: string | null = null;

const FX: Record<string, (ctx: Ctx, ...args: never[]) => void> = {
  blink,

  /** The strip of eras steps on: the screen has changed. */
  eras(_ctx: Ctx) {
    const host = document.querySelector(".mk-eras");
    if (!host) return;
    const figs = Array.from(host.querySelectorAll(":scope > figure"));
    if (!host.hasAttribute("data-fx-on")) {
      eraAt = -1;
      flag(host, "on");
      figs.forEach((x) => {
        x.setAttribute("data-fx-item", "");
        x.setAttribute("data-fx-dim", "");
      });
      undos.push(() => figs.forEach((x) => ["item", "dim", "now"].forEach((n) => x.removeAttribute(`data-fx-${n}`))));
    }
    eraAt = (eraAt + 1) % figs.length;
    figs.forEach((x, k) => {
      x.toggleAttribute("data-fx-dim", k !== eraAt);
      x.toggleAttribute("data-fx-now", k === eraAt);
    });
  },

  /** Falling through the pupil: a ring passes the reader. */
  dive() {
    layer("fx-dive");
    later(() => drop("fx-dive"), 1100);
  },

  /** The page is the light: the block being read glows and the rest goes dark. */
  light: (ctx: Ctx) => flag(body(), "light", 2600),
  bump: (ctx: Ctx) => flag(ctx.block, "bump", 900),
  pixels() {
    layer("fx-pixels");
    later(() => drop("fx-pixels"), 1700);
  },
  /** No depth: nothing recedes. Then depth returns: what is not looked at goes soft. */
  flat: () => flag(body(), "flat"),
  depth() {
    unflag(body(), "flat");
    flag(body(), "depth", 3200);
  },
  shadow: (ctx: Ctx) => flag(ctx.block, "shadow", 2000),
  slide: (ctx: Ctx) => flag(ctx.block, "slide", 1700),
  /** Each layer its own module: every block of the page shows its edge. */
  modules: () => flag(body(), "modules", 5200),
  two() {
    unflag(body(), "modules");
    flag(body(), "two", 2600);
  },
  freeze: (ctx: Ctx) => flag(ctx.block, "freeze", 1900),
  bloom: (ctx: Ctx) => flag(ctx.block, "bloom"),
  unbloom: (ctx: Ctx) => unflag(ctx.block, "bloom"),
  /** The eye fixes on this one thing. */
  tight: () => flag(body(), "tight", 2600),
  solo: () => flag(body(), "solo", 2600),
  twin: (ctx: Ctx) => flag(ctx.block, "twin"),
  untwin: (ctx: Ctx) => unflag(ctx.block, "twin"),
  busy: () => flag(body(), "busy", 760),

  /** The millimetre grid, and the centre line the corners are measured from. */
  grid() {
    layer("fx-grid");
    const col = body()?.getBoundingClientRect();
    const m = layer("fx-measure");
    if (!col || m.childElementCount) return;
    const tight = col.left < 90;
    m.toggleAttribute("data-tight", tight);
    m.style.setProperty("--fx-l", `${Math.round(tight ? 3 : col.left - 86)}px`);
    m.style.setProperty("--fx-r", `${Math.round(tight ? 3 : window.innerWidth - col.right - 86)}px`);
    m.innerHTML = '<i class="fx-centre" data-side="l"><b>centre of the iris</b></i><i class="fx-centre" data-side="r"></i>';
  },
  /** A drop below the centre line, in the grid's millimetres. */
  measure(ctx: Ctx, mm: number, side: string, label: string) {
    // set off by hand, a measure brings its own grid
    if (!document.querySelector(".fx-stage > .fx-measure")) FX.grid(ctx);
    const m = document.querySelector(".fx-stage > .fx-measure");
    if (!m) return;
    const d = document.createElement("i");
    d.className = "fx-drop";
    d.setAttribute("data-side", side);
    d.style.setProperty("--fx-h", `${(mm * MM).toFixed(1)}px`);
    d.innerHTML = `<b>${mm} mm</b><span>${label}</span>`;
    m.appendChild(d);
  },

  /** The screen in front of the face: a rectangle of the tube's own proportions. */
  screen(_ctx: Ctx, state?: string) {
    const el = layer("fx-screen");
    if (!el.childElementCount) el.innerHTML = "<i><b>244 × 183 mm</b></i>";
    if (state) el.setAttribute(`data-${state}`, "");
    if (state === "lit") flag(body(), "light", 2600);
  },

  aperture: (ctx: Ctx, to: number, ms?: number) => aperture(to, ms, ctx.words[ctx.at]),
  /** A white page, or a dark one, whatever this era's page is. */
  page(_ctx: Ctx, want: string) {
    if ((want === "white") === pageIsDark()) behind("fx-invert", "invert(1) hue-rotate(180deg)");
    else drop("fx-invert");
  },
  fur: (ctx: Ctx) => flag(ctx.block, "fur", 2400),
  mono() {
    behind("fx-mono", "grayscale(1)");
    later(() => drop("fx-mono"), 3000);
  },

  /** It jumps, it does not glide: stops along the line, nothing in between. From the phrase, or from a word of the block. */
  jump(ctx: Ctx, from?: number) {
    const at = from ?? ctx.at;
    gazeAt(ctx, at);
    later(() => gazeAt(ctx, at + 4), 260);
    later(() => gazeAt(ctx, at + 9), 520);
    later(() => gazeAt(ctx, at + 14), 780);
  },
  /** During a jump the eye takes almost nothing in: the page goes, for the length of one. */
  blind: () => flag(body(), "blind", 280),
  /** A word drives a figure (flow.tsx), and brings it forward while it moves. */
  fig(_ctx: Ctx, id: string, cmd: string) {
    const host = document.querySelector(`[data-fig="${id}"]`);
    if (host) flag(host, "on");
    window.dispatchEvent(new CustomEvent("rr:fig", { detail: { id, cmd } }));
  },
  /** Lands slightly short, then the small flick that corrects it. */
  short(ctx: Ctx) {
    gazeAt(ctx, ctx.at, -16);
    later(() => gazeAt(ctx, ctx.at), 240);
  },
  drift(ctx: Ctx) {
    gazeAt(ctx, ctx.at);
    layer("fx-gaze").setAttribute("data-drift", "");
  },
  flick(ctx: Ctx) {
    const el = layer("fx-gaze");
    el.removeAttribute("data-drift");
    gazeAt(ctx, ctx.at, 7, -3);
    later(() => gazeAt(ctx, ctx.at, -4, 2), 110);
    later(() => gazeAt(ctx, ctx.at), 220);
  },
  gazeoff: () => drop("fx-gaze"),
  calm: () => clear(),

  /** The old picture leaves the way its machine switched off: a line, then a dot. */
  tubeoff() {
    const b = body();
    if (!b) return;
    b.style.transformOrigin = `50% ${Math.round(midLine() - b.getBoundingClientRect().top)}px`;
    flag(b, "off");
    undos.push(() => (b.style.transformOrigin = ""));
    // set off by hand, nothing follows to bring the picture back: it warms up by itself
    later(() => b.hasAttribute("data-fx-off") && FX.warm({} as Ctx), 4200);
  },
  /** The lids are shut for the swap: behind them the page becomes the next era. */
  swap(ctx: Ctx) {
    const s = surface();
    blink();
    if (!s || eraWas !== null) return;
    eraWas = s.getAttribute("data-era-surface");
    const next = ERAS[(ERAS.indexOf(eraWas ?? "1970") + 1) % ERAS.length];
    // another era sets the page in another face: hold the block being read where it is
    const set = (era: string) => {
      const y = ctx.block.getBoundingClientRect().top;
      s.setAttribute("data-era-surface", era);
      window.scrollBy({ top: ctx.block.getBoundingClientRect().top - y, behavior: "instant" });
    };
    later(() => set(next), 120);
    undos.push(() => {
      const was = eraWas;
      eraWas = null;
      if (!was) return;
      blink();
      window.setTimeout(() => set(was), 120);
    });
  },
  /** The new one arrives the way its machine warmed up. */
  warm() {
    unflag(body(), "off");
    flag(body(), "warm", 1100);
  },
};

/** Runs a cue's effects. */
export function run(p: Placed, block: Element, words: FxWord[]) {
  const ctx: Ctx = { block, words, at: p.last };
  for (const c of typeof p.cue.do === "string" ? [p.cue.do] : p.cue.do) {
    const [name, ...args] = typeof c === "string" ? [c] : c;
    const fn = FX[name] as ((ctx: Ctx, ...a: unknown[]) => void) | undefined;
    if (fn) fn(ctx, ...args);
    else if (process.env.NODE_ENV !== "production") console.warn(`[read lesson] no effect named "${name}"`);
  }
}
