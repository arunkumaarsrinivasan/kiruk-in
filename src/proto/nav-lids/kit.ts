"use client";

/**
 * PROTO nav-lids: what every variant's lids are made of. A lid is a depth at
 * each x; the kit samples it, turns it into paths, seats whatever rides it,
 * and runs the shared life of an eye: widening to read, blinking through a
 * route change, the squeeze of a press, a blink by itself at rest.
 *
 * One frame loop, awake only while something moves. Motion is its own small
 * spring and tween so the harness can slow all of it down together.
 */

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { Site, Win } from "./site";

/** A media query of the site's own window (the frame's, not the harness's). */
export function useMedia(win: Win, query: string): boolean {
  const [on, setOn] = useState(() => win.matchMedia(query).matches);
  useEffect(() => {
    const mq = win.matchMedia(query);
    const read = () => setOn(mq.matches);
    read();
    mq.addEventListener("change", read);
    return () => mq.removeEventListener("change", read);
  }, [win, query]);
  return on;
}

export type DepthFn = (x: number) => number;
export type Lid = { edge: number; mid: number };

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
export const gauss = (d: number, s: number) => Math.exp(-((d / s) ** 2));
export const mixLid = (a: Lid, b: Lid, t: number): Lid => ({ edge: lerp(a.edge, b.edge, t), mid: lerp(a.mid, b.mid, t) });

/**
 * On a phone the screen is too narrow for a deep curve: what rides it would
 * tilt hard and climb off the top. The lids flatten there, a little at a time
 * below 900px, to a shape that still holds a row of links.
 */
export const PHONE: { top: Lid; bottom: Lid } = { top: { edge: 54, mid: 36 }, bottom: { edge: 50, mid: 38 } };
export const fitLid = (desk: Lid, phone: Lid, w: number): Lid => mixLid(desk, phone, clamp((900 - w) / 400));

/** A parabolic lid: `mid` deep at the centre, `edge` deep at both screen edges. */
export const parab = (lid: Lid, w: number): DepthFn => {
  const half = w / 2 || 1;
  return (x) => {
    const u = (x - half) / half;
    return lid.mid + (lid.edge - lid.mid) * u * u;
  };
};

export class Spring {
  v = 0;
  to: number;
  constructor(
    public x: number,
    public k = 170,
    public c = 26,
    public eps = 0.0005,
  ) {
    this.to = x;
  }
  set(to: number) {
    this.to = to;
  }
  jump(x: number) {
    this.x = x;
    this.to = x;
    this.v = 0;
  }
  /** One step; false once it has come to rest. */
  step(dt: number): boolean {
    if (this.x === this.to && this.v === 0) return false;
    const n = dt > 1 / 90 ? 2 : 1;
    const h = dt / n;
    for (let i = 0; i < n; i += 1) {
      this.v += (-this.k * (this.x - this.to) - this.c * this.v) * h;
      this.x += this.v * h;
    }
    if (Math.abs(this.v) < this.eps * 6 && Math.abs(this.x - this.to) < this.eps) {
      this.x = this.to;
      this.v = 0;
      return false;
    }
    return true;
  }
}

/* ── paths ────────────────────────────────────────────────────────────────── */

const STEP = 10;
const f = (n: number) => Math.round(n * 10) / 10;
const xAt = (i: number, w: number) => Math.min(i * STEP, w);

export type ToY = (depth: number) => number;
export const down: ToY = (d) => d;
export const up = (h: number): ToY => (d) => h - d;

export function sample(fn: DepthFn, w: number, out: number[]): number[] {
  const n = Math.ceil(w / STEP) + 1;
  out.length = n;
  for (let i = 0; i < n; i += 1) out[i] = fn(xAt(i, w));
  return out;
}

/** The sampled depth at any x. */
export function at(ys: number[], x: number): number {
  const t = clamp(x / STEP, 0, ys.length - 1);
  const i = Math.floor(t);
  return i >= ys.length - 1 ? ys[ys.length - 1] : lerp(ys[i], ys[i + 1], t - i);
}

/** The whole lid: from its screen edge (`base`: 0 or h) to its curve. */
export function fillPath(ys: number[], w: number, y: ToY, base: number): string {
  let d = `M0 ${base}H${w}`;
  for (let i = ys.length - 1; i >= 0; i -= 1) d += `L${f(xAt(i, w))} ${f(y(ys[i]))}`;
  return `${d}Z`;
}

/** The lid's edge as a line, or a stretch of it. */
export function edgePath(ys: number[], w: number, y: ToY, from = 0, to = w): string {
  const a = clamp(from, 0, w);
  const b = clamp(to, 0, w);
  if (b <= a) return "";
  let d = `M${f(a)} ${f(y(at(ys, a)))}`;
  for (let i = Math.floor(a / STEP) + 1; i * STEP < b; i += 1) d += `L${f(i * STEP)} ${f(y(ys[i]))}`;
  return `${d}L${f(b)} ${f(y(at(ys, b)))}`;
}

/** A shape that hugs the edge, `thick(x)` deep, on the lid's own side of it (`inward`: -1 upper lid, 1 lower). */
export function bandPath(ys: number[], w: number, y: ToY, thick: (x: number) => number, inward: 1 | -1, from: number, to: number, step = 3): string {
  const a = clamp(from, 0, w);
  const b = clamp(to, 0, w);
  if (b <= a) return "";
  let fwd = "";
  let back = "";
  for (let x = a; ; x += step) {
    const px = Math.min(x, b);
    const e = y(at(ys, px));
    fwd += `${fwd ? "L" : "M"}${f(px)} ${f(e)}`;
    back = `L${f(px)} ${f(e + inward * thick(px))}${back}`;
    if (px >= b) break;
  }
  return `${fwd}${back}Z`;
}

/* ── riders ───────────────────────────────────────────────────────────────── */

/** Something that rides a lid: where it is, and how it sits. */
export interface Rider {
  el: HTMLElement;
  inner: HTMLElement | null;
  side: "top" | "bottom";
  cx: number;
  wd: number;
  h: number;
  gap: number;
  upright: boolean;
  kind: string;
  /** A tick's swell, from its foot. */
  sy: number;
  /** How much the pointer is on it, 0 to 1 (a variant's to use). */
  g: number;
}

function seat(riders: Rider[], top: DepthFn, bottom: DepthFn) {
  for (const r of riders) {
    const fn = r.side === "top" ? top : bottom;
    const d = fn(r.cx);
    const tilt = r.upright ? 0 : (Math.atan((fn(r.cx + 2) - fn(r.cx - 2)) / 4) * 180) / Math.PI;
    const swell = r.sy === 1 ? "" : ` scale(1, ${r.sy.toFixed(3)})`;
    r.el.style.transform =
      r.side === "top"
        ? `translateY(${f(Math.max(d - r.gap - r.h, 2))}px) rotate(${tilt.toFixed(2)}deg)${swell}`
        : `translateY(${f(Math.min(r.h + r.gap - d, -2))}px) rotate(${(-tilt).toFixed(2)}deg)${swell}`;
  }
}

/* ── the core ─────────────────────────────────────────────────────────────── */

/** How far a press closes the lids, and how far they close when they blink by themselves (0 open, 1 shut). */
const SQUEEZE = 0.055;
const IDLE_BLINK = 0.09;
const CLOSE = 0.12;
const HOLD = 0.05;
const OPEN = 0.26;
/** A route that never arrives still gets its eye back (long, because a dev server compiles a page on first visit). */
const HOLD_CAP = 3;

const easeOut = (p: number) => 1 - (1 - p) ** 3;
const easeOutQuart = (p: number) => 1 - (1 - p) ** 4;

interface Anim {
  /** False when it has finished. */
  tick: (dt: number) => boolean;
}

export interface Shapes {
  top: DepthFn;
  bottom: DepthFn;
  /** Where the riders sit, when that is not the lid as drawn. */
  rideTop?: DepthFn;
  rideBottom?: DepthFn;
}

export interface Core {
  win: Win;
  w: number;
  h: number;
  /** 0 resting lids, 1 wide open for reading. */
  wide: Spring;
  /** 0 open, 1 shut; `shutX` is where a blink starts from, when it starts somewhere. */
  shut: number;
  shutX: number | null;
  blinking: boolean;
  px: number;
  py: number;
  /** The pointer is over the page, and it is a mouse. */
  inside: boolean;
  fine: boolean;
  reduce: boolean;
  lastMove: number;
  /** How far down the page the reader is, 0 to 1. */
  progress: number;
  riders: Rider[];
  kick: () => void;
  run: (a: Anim) => void;
  setWide: (on: boolean) => void;
  squeeze: (x?: number) => void;
  blinkNow: (x?: number) => void;
  navTo: (href: string, x?: number) => void;
  /** Root handlers: a press squeezes, a click on a `data-go` link blinks through to it. */
  press: (e: React.PointerEvent) => void;
  click: (e: React.MouseEvent) => void;
}

export interface Tune {
  /** The numbers on the harness's panel, by key. */
  v: Record<string, number>;
  speed: number;
  /** Set by the mounted variant: the harness calls it after a control moves. */
  changed?: () => void;
}

export interface LidsConfig {
  site: Site;
  tune: Tune;
  /** The resting lids, published to the page so its columns pad against them. */
  rest: (w: number) => { top: Lid; bottom: Lid };
  shape: (c: Core) => Shapes;
  /** The variant's own springs; true while any still moves. */
  step?: (c: Core, dt: number) => boolean;
  /** Draw from the sampled lids, blink included. */
  paint: (c: Core, top: number[], bottom: number[]) => void;
  /** The lids have just met in a blink through to another page. */
  onShut?: () => void;
  /** Riders are found again whenever this changes. */
  rideKey: string;
}

export function useLids(root: RefObject<HTMLDivElement | null>, cfg: LidsConfig): Core {
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;
  const win = cfg.site.win;

  const ref = useRef<Core | null>(null);
  if (!ref.current) {
    const anims: Anim[] = [];
    const ysT: number[] = [];
    const ysB: number[] = [];
    let raf = 0;
    let last = 0;
    let navPending = false;

    const draw = () => {
      const c = ref.current;
      const { w, h } = c ?? { w: 0, h: 0 };
      if (!c || !w || !h) return;
      const now = cfgRef.current;
      const s = now.shape(c);
      seat(c.riders, s.rideTop ?? s.top, s.rideBottom ?? s.bottom);

      // The real brand mark stays in the site's own header; it is seated from here.
      const header = win.document.getElementById("site-header");
      if (header) {
        const bx = Math.max(40, (now.site.brandRight || 150) / 2);
        const y = Math.max((s.rideTop ?? s.top)(bx) - 2 - 44, 2);
        header.style.setProperty("--nl-brand-y", `${f(y)}px`);
      }

      const shut = c.shut;
      let top = s.top;
      let bottom = s.bottom;
      if (shut > 0) {
        const x0 = c.shutX;
        const far = x0 === null ? 1 : Math.max(x0, w - x0) || 1;
        const amount = x0 === null ? () => shut : (x: number) => smooth(shut * 1.7 - (0.7 * Math.abs(x - x0)) / far);
        top = (x) => lerp(s.top(x), h * 0.56, amount(x));
        bottom = (x) => lerp(s.bottom(x), h * 0.46, amount(x));
      }
      now.paint(c, sample(top, w, ysT), sample(bottom, w, ysB));
    };

    const frame = (t: number) => {
      raf = 0;
      const c = ref.current;
      if (!c) return;
      const now = cfgRef.current;
      const raw = last ? Math.min((t - last) / 1000, 1 / 30) : 1 / 60;
      last = t;
      const dt = raw * (now.tune.speed || 1);
      let moving = c.wide.step(dt);
      for (let i = anims.length - 1; i >= 0; i -= 1) if (!anims[i].tick(dt)) anims.splice(i, 1);
      if (anims.length) moving = true;
      if (now.step?.(c, dt)) moving = true;
      draw();
      if (moving) raf = win.requestAnimationFrame(frame);
      else last = 0;
    };

    const core: Core = {
      win,
      w: 0,
      h: 0,
      wide: new Spring(0, 260, 34),
      shut: 0,
      shutX: null,
      blinking: false,
      px: -1,
      py: -1,
      inside: false,
      fine: win.matchMedia("(hover: hover) and (pointer: fine)").matches,
      reduce: win.matchMedia("(prefers-reduced-motion: reduce)").matches,
      lastMove: 0,
      progress: 0,
      riders: [],
      kick() {
        if (!raf) raf = win.requestAnimationFrame(frame);
      },
      run(a) {
        anims.push(a);
        core.kick();
      },
      setWide(on) {
        const el = root.current;
        if (el) el.dataset.wide = on ? "1" : "0";
        win.document.getElementById("site-header")?.style.setProperty("--nl-brand-o", on ? "0" : "1");
        if (core.reduce) core.wide.jump(on ? 1 : 0);
        else core.wide.set(on ? 1 : 0);
        core.kick();
      },
      squeeze(x) {
        if (core.reduce || core.blinking) return;
        core.shutX = x ?? null;
        const from = core.shut;
        let t = 0;
        core.run({
          tick(dt) {
            if (core.blinking) return false;
            t += dt;
            if (t < 0.09) core.shut = lerp(from, SQUEEZE, easeOut(t / 0.09));
            else if (t < 0.29) core.shut = SQUEEZE;
            else {
              const p = Math.min((t - 0.29) / 0.22, 1);
              core.shut = SQUEEZE * (1 - easeOutQuart(p));
              if (p >= 1) return false;
            }
            return true;
          },
        });
      },
      blinkNow(x) {
        if (core.reduce || core.blinking) return;
        blink(x ?? null, null, null);
      },
      navTo(href, x) {
        const { site } = cfgRef.current;
        const loc = site.win.location;
        const target = new URL(href, loc.origin);
        if (target.pathname === loc.pathname && target.search === loc.search) {
          core.squeeze(x);
          return;
        }
        if (core.reduce || core.blinking) {
          site.go(href);
          return;
        }
        const start = loc.pathname + loc.search;
        navPending = true;
        blink(
          x ?? null,
          () => site.go(href),
          () => loc.pathname + loc.search !== start,
        );
      },
      press(e) {
        const t = e.target as Element | null;
        if (t?.closest?.("a[href], button")) core.squeeze(e.clientX);
      },
      click(e) {
        const a = (e.target as Element | null)?.closest?.("a[data-go]");
        if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        // a key press has no place on the lid: the blink then closes evenly
        core.navTo(a.getAttribute("href") ?? "/", e.detail === 0 ? undefined : e.clientX);
      },
    };

    /** Close, wait for the page behind to change, open. */
    const blink = (x: number | null, mid: (() => void) | null, arrived: (() => boolean) | null) => {
      core.blinking = true;
      core.shutX = x;
      const from = core.shut;
      let phase = 0;
      let t = 0;
      let fired = false;
      core.run({
        tick(dt) {
          t += dt;
          if (phase === 0) {
            const p = Math.min(t / CLOSE, 1);
            core.shut = lerp(from, 1, easeOut(p));
            // the page is asked for once the lids are most of the way down, so the cut is never seen
            if (p > 0.6 && !fired) {
              fired = true;
              mid?.();
            }
            if (p >= 1) {
              phase = 1;
              t = 0;
              cfgRef.current.onShut?.();
            }
            return true;
          }
          if (phase === 1) {
            if (t >= HOLD && (!arrived || arrived() || t > HOLD_CAP)) {
              phase = 2;
              t = 0;
            }
            return true;
          }
          const p = Math.min(t / OPEN, 1);
          core.shut = 1 - easeOutQuart(p);
          if (p < 1) return true;
          core.shut = 0;
          core.shutX = null;
          core.blinking = false;
          // the harness hears of the new path a beat late; it must not blink for it again
          if (navPending) win.setTimeout(() => (navPending = false), 400);
          return false;
        },
      });
    };

    (core as Core & { _nav: () => boolean })._nav = () => navPending;
    ref.current = core;
  }
  const c = ref.current;

  // Find everything that rides a lid, and where it sits.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => {
      c.w = el.clientWidth;
      c.h = el.clientHeight;
      const out: Rider[] = [];
      el.querySelectorAll<HTMLElement>("[data-ride]").forEach((r) => {
        const row = r.closest<HTMLElement>("[data-side]");
        if (!row) return;
        const left = row.getBoundingClientRect().left;
        out.push({
          el: r,
          inner: r.querySelector<HTMLElement>(".nl-in"),
          side: row.dataset.side === "bottom" ? "bottom" : "top",
          // an item placed by its centre (`data-anchor`) is already at its x; the rest are measured from their left
          cx: left + r.offsetLeft + (r.dataset.anchor ? 0 : r.offsetWidth / 2),
          wd: r.offsetWidth,
          h: r.offsetHeight,
          gap: Number(r.dataset.gap ?? 4),
          upright: r.dataset.ride === "upright",
          kind: r.dataset.kind ?? "",
          sy: 1,
          g: 0,
        });
      });
      c.riders = out;
      c.kick();
    };
    measure();
    const ro = new win.ResizeObserver(measure);
    ro.observe(el);
    el.querySelectorAll("[data-side]").forEach((row) => ro.observe(row));
    win.document.fonts?.ready.then(measure).catch(() => {});
    return () => ro.disconnect();
  }, [c, root, win, cfg.rideKey]);

  // Pages pad against the resting lids, as they do against the real ones.
  useLayoutEffect(() => {
    const body = win.document.body.style;
    const publish = () => {
      const { top, bottom } = cfgRef.current.rest(c.w || win.innerWidth);
      body.setProperty("--simple-game-nav-bottom", `${top.edge}px`);
      body.setProperty("--eye-mid", `${top.mid}px`);
      body.setProperty("--eye-lid-bottom", `${bottom.edge}px`);
      body.setProperty("--eye-lid-bottom-mid", `${bottom.mid}px`);
    };
    publish();
    win.addEventListener("resize", publish);
    const tune = cfgRef.current.tune;
    tune.changed = () => {
      publish();
      c.kick();
    };
    return () => {
      tune.changed = undefined;
      win.removeEventListener("resize", publish);
      for (const v of ["--simple-game-nav-bottom", "--eye-mid", "--eye-lid-bottom", "--eye-lid-bottom-mid"]) body.removeProperty(v);
      const header = win.document.getElementById("site-header");
      header?.style.removeProperty("--nl-brand-y");
      header?.style.removeProperty("--nl-brand-o");
    };
  }, [c, win]);

  // Widen while scrolling down; scrolling up or coming to a lid restores.
  useEffect(() => {
    let lastY = win.scrollY;
    const onScroll = () => {
      const y = win.scrollY;
      const dy = y - lastY;
      lastY = y;
      const max = win.document.documentElement.scrollHeight - win.innerHeight;
      c.progress = max > 0 ? clamp(y / max) : 0;
      if (y < 120) c.setWide(false);
      else if (dy > 6) c.setWide(true);
      else if (dy < -6) c.setWide(false);
      else c.kick();
    };
    const onPointer = (e: PointerEvent) => {
      c.px = e.clientX;
      c.py = e.clientY;
      c.lastMove = Date.now();
      c.inside = e.pointerType !== "touch";
      if ((e.clientY < 90 || e.clientY > win.innerHeight - 80) && c.wide.to === 1) c.setWide(false);
      c.kick();
    };
    const onLeave = () => {
      c.inside = false;
      c.kick();
    };
    // The 2026 pupil asks the lids to blink while it thinks.
    const onBlink = () => c.blinkNow();
    // held now: by the time this is undone the frame may already be on its next document
    const docEl = win.document.documentElement;
    win.addEventListener("scroll", onScroll, { passive: true });
    win.addEventListener("pointermove", onPointer, { passive: true });
    docEl.addEventListener("pointerleave", onLeave);
    win.addEventListener("kiruk:blink", onBlink);
    return () => {
      win.removeEventListener("scroll", onScroll);
      win.removeEventListener("pointermove", onPointer);
      docEl.removeEventListener("pointerleave", onLeave);
      win.removeEventListener("kiruk:blink", onBlink);
    };
  }, [c, win]);

  // At rest, with the pointer still and nothing being typed, the lids blink a little by themselves.
  useEffect(() => {
    if (c.reduce) return;
    let timer = 0;
    const plan = () => {
      timer = win.setTimeout(
        () => {
          const el = win.document.activeElement as HTMLElement | null;
          const typing = !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
          const still = Date.now() - c.lastMove > 2500;
          if (!win.document.hidden && !typing && still && c.wide.to === 0 && c.shut === 0 && !c.blinking) {
            let t = 0;
            c.shutX = null;
            c.run({
              tick(dt) {
                if (c.blinking) return false;
                t += dt;
                const p = Math.min(t / 0.3, 1);
                c.shut = IDLE_BLINK * (p < 0.38 ? easeOut(p / 0.38) : 1 - easeOut((p - 0.38) / 0.62));
                if (p >= 1) c.shut = 0;
                return p < 1;
              },
            });
          }
          plan();
        },
        12_000 + Math.random() * 14_000,
      );
    };
    plan();
    return () => win.clearTimeout(timer);
  }, [c, win]);

  // A page that changed without the lids being asked (a link in the page itself) is blinked through after the fact.
  const lastPath = useRef(cfg.site.path);
  useEffect(() => {
    if (lastPath.current === cfg.site.path) return;
    lastPath.current = cfg.site.path;
    c.setWide(false);
    if (!(c as Core & { _nav: () => boolean })._nav()) c.blinkNow();
  }, [c, cfg.site.path]);

  return c;
}
