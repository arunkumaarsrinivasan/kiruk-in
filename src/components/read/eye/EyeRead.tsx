"use client";

/**
 * Read, inside the eye (docs/READ_EYE_PLAN.md; skill read-lesson). A Read page
 * is read from inside one eyeball: the navbar is the upper lid, the era ruler
 * the lower one, and two rims are the left and right edge of the globe.
 *
 * - Left rim: every page of Read, in the wheel's order. Right rim: this page's
 *   sections, then what it links to, then the next page. Both can be turned
 *   with the wheel or dragged; the name being read fills as it is read.
 * - Three ways to read (the control on the lower lid): Read, an article, nothing
 *   moves; Scroll, no sound, the page acts as each dotted phrase passes the
 *   reading line; Listen, a generated voice reads and the lit word, the page
 *   and its figures move with it.
 * - Two flows: Page, one column in focus; Steps, one section in focus and the
 *   rest softer by distance, with a focus pull between sections.
 * - Phones: one shallow arc under the upper lid instead of the two rims.
 */

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ReadCursor } from "@/components/read/ReadCursor";
import * as fx from "./fx";
import { Island, type Flow, type How } from "./Island";
import { NotesPick, useRimNotes, type Mark } from "./rimNotes";
import { SCORES } from "./scores";
import { useFigures, useZoom } from "@/components/read/figures/figures";
import { lidBottom, midLine, navBottom, two, useSpy } from "./util";
import "./eye.css";
import "./fx.css";
import "./notes.css";

type Mode = "globe" | "fixation" | "lesson";

interface Item {
  key: string;
  label: string;
  href?: string;
  kind: "page" | "here" | "sec" | "link" | "next";
  s: number;
  n?: number;
  note?: string;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const STEP = 44;

function useDims() {
  const [d, setD] = useState<{ w: number; h: number; nav: number; lid: number } | null>(null);
  useEffect(() => {
    const read = () => setD({ w: window.innerWidth, h: window.innerHeight, nav: navBottom(), lid: lidBottom() });
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  return d;
}

/** The block of the page the eye is on: the one under the pointer, else the one on the reading line. */
function useFixation(on: boolean, forced: Element | null, layout: string): Element | null {
  const [el, setEl] = useState<Element | null>(null);
  const cur = useRef<Element | null>(null);
  const set = useCallback((next: Element | null) => {
    if (cur.current === next) return;
    cur.current?.removeAttribute("data-rr-focus");
    next?.setAttribute("data-rr-focus", "");
    cur.current = next;
    setEl(next);
  }, []);

  useEffect(() => {
    if (!on) return set(null);
    if (forced) return set(forced);
    const root = document.querySelector("[data-rr-body] > div");
    if (!root) return;
    const blocks = () => Array.from(root.children);
    const byLine = () => {
      const line = midLine();
      let best: Element | null = null;
      let gap = Infinity;
      for (const b of blocks()) {
        const r = b.getBoundingClientRect();
        const g = line < r.top ? r.top - line : line > r.bottom ? line - r.bottom : 0;
        if (g < gap) {
          gap = g;
          best = b;
        }
      }
      set(best);
    };
    let raf = 0;
    const onScroll = () => {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          byLine();
        });
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      let t = e.target as Element | null;
      while (t && t.parentElement !== root) t = t.parentElement;
      if (t) set(t);
    };
    byLine();
    window.addEventListener("scroll", onScroll, { passive: true });
    root.addEventListener("pointermove", onMove as EventListener);
    return () => {
      window.removeEventListener("scroll", onScroll);
      root.removeEventListener("pointermove", onMove as EventListener);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [on, forced, set, layout]);

  useEffect(() => () => cur.current?.removeAttribute("data-rr-focus"), []);
  return el;
}

interface Word {
  node: Text;
  start: number;
  end: number;
  /** Its offset in the string handed to the voice. */
  at: number;
  text: string;
}

function wordsOf(block: Element): Word[] {
  const out: Word[] = [];
  // a link's hover card (aria-hidden) and a rim note (data-rr-skip) are in the page but are not read: narrate.py skips them the same way
  const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, (n) => (n.parentElement?.closest('[aria-hidden="true"],[data-rr-skip]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  let at = 0;
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const text = n.nodeValue ?? "";
    for (const m of text.matchAll(/\S+/g)) {
      out.push({ node: n as Text, start: m.index ?? 0, end: (m.index ?? 0) + m[0].length, at, text: m[0] });
      at += m[0].length + 1;
    }
  }
  return out;
}

const SPOKEN = /^(P|UL|OL|H2|H3|H4|BLOCKQUOTE)$/;
/** The lit word: where the eye is. */
const WORD_CSS =
  "::highlight(rr-word){background-color:var(--rr-accent,Highlight);color:var(--bg-main,HighlightText)}" +
  // a live phrase: the voice sets it off as it passes, and a click sets it off again
  "::highlight(rr-live){text-decoration:underline dotted;text-decoration-color:color-mix(in oklch,var(--rr-accent,currentColor) 34%,transparent);text-decoration-thickness:1.5px;text-underline-offset:0.3em}" +
  // round 4: only the block the eye is on shows its live phrases clearly; the rest of the page keeps a trace
  "[data-rr-focus]::highlight(rr-live),[data-rr-focus] *::highlight(rr-live){text-decoration-color:var(--rr-accent,currentColor);text-decoration-thickness:2px}";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const highlights = () => (typeof CSS !== "undefined" ? ((CSS as any).highlights as Map<string, unknown> | undefined) : undefined);

function lightWord(w?: Word) {
  const reg = highlights();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const H = (globalThis as any).Highlight;
  if (!reg || !H) return;
  if (!w) return void reg.delete("rr-word");
  const range = new Range();
  range.setStart(w.node, w.start);
  range.setEnd(w.node, w.end);
  reg.set("rr-word", new H(range));
}

/** The narrated read: one block at a time, the lit word following the voice (or a steady pace without one). */
interface Take {
  voice: string;
  slug: string;
  seconds: number;
  description: string;
  /** Narrates the whole page, not only its first blocks. */
  whole?: boolean;
}
interface TakeWord {
  block: number;
  word: number;
  start: number;
  end: number;
}

/** Generated takes (narrate.py), one folder a page: <slug>/index.json, <slug>/<voice>.mp3 and .json. A page without one is read by the browser's own speech. */
const TAKES_AT = "/read-audio";

function useLesson(on: boolean, pageKey: string, layout: string, how: How) {
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const [total, setTotal] = useState(0);
  const [block, setBlock] = useState<Element | null>(null);
  const [sound, setSound] = useState(true);
  const [voice, setVoice] = useState(false);
  const blocks = useRef<Element[]>([]);
  const timer = useRef(0);
  const run = useRef(0);
  // generated takes: which voices exist, which is chosen, its audio and word times
  const [takes, setTakes] = useState<{ blocks: number[]; voices: Take[] } | null>(null);
  const [take, setTake] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const times = useRef<TakeWord[]>([]);
  const frame = useRef(0);
  const handTimer = useRef(0);
  const busy = useRef(false);
  // phase 4: the page's score, placed in its text. Reading mode leaves it alone.
  const effects = how !== "read";
  const placed = useRef<fx.Placed[]>([]);
  const [live, setLive] = useState(0);
  const [speed, setSpeed] = useState(1);
  // what the page has done so far, and the last thing it did (the rim and the island show both)
  const [fired, setFired] = useState<ReadonlySet<number>>(new Set());
  const [last, setLast] = useState<{ n: number; on: string } | null>(null);
  const note = useCallback((p: fx.Placed) => {
    const k = placed.current.indexOf(p);
    setFired((f) => (f.has(k) ? f : new Set(f).add(k)));
    setLast((l) => ({ n: (l?.n ?? 0) + 1, on: p.cue.on }));
  }, []);

  useEffect(() => {
    setTakes(null);
    setTake(null);
    if (!on) return;
    let live = true;
    fetch(`${TAKES_AT}/${pageKey}/index.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (live && d) {
          setTakes(d);
          setTake((d.voices.find((v: Take) => v.whole) ?? d.voices[0])?.slug ?? null);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [on, pageKey]);

  useEffect(() => {
    audio.current?.pause();
    audio.current = null;
    times.current = [];
    if (!take) return;
    const a = new Audio(`${TAKES_AT}/${pageKey}/${take}.mp3`);
    a.preload = "auto";
    audio.current = a;
    fetch(`${TAKES_AT}/${pageKey}/${take}.json`)
      .then((r) => r.json())
      .then((d) => {
        times.current = d.words;
      })
      .catch(() => undefined);
    return () => a.pause();
  }, [take, pageKey]);

  // the pace: the voice keeps its pitch, the lit word and the effects follow its clock
  useEffect(() => {
    if (audio.current) audio.current.playbackRate = speed;
  }, [speed, take]);

  useEffect(() => {
    if (!on) return;
    const root = document.querySelector("[data-rr-body] > div");
    blocks.current = root ? Array.from(root.children).filter((b) => (b.textContent ?? "").trim() || b.querySelector("img,svg")) : [];
    setTotal(blocks.current.length);
    placed.current = fx.place(SCORES[pageKey] ?? [], blocks.current, wordsOf, SPOKEN);
    setLive(placed.current.length);
    const synth = window.speechSynthesis;
    const check = () => setVoice(Boolean(synth && synth.getVoices().length));
    check();
    synth?.addEventListener?.("voiceschanged", check);
    return () => synth?.removeEventListener?.("voiceschanged", check);
    // the wide and the narrow layout render the page's words in different trees: collect them again
  }, [on, layout, pageKey]);

  useEffect(() => {
    fx.markLive(on && effects ? placed.current : null);
    if (!effects) fx.clear();
    return () => {
      fx.markLive(null);
      fx.clear();
    };
  }, [on, effects, live, layout]);

  const stop = useCallback(() => {
    run.current++;
    window.clearTimeout(timer.current);
    cancelAnimationFrame(frame.current);
    audio.current?.pause();
    window.speechSynthesis?.cancel();
    lightWord();
    fx.clear();
    busy.current = false;
    setPlaying(false);
  }, []);

  const play = useCallback(
    (i: number): void => {
      const list = blocks.current;
      if (i < 0 || i >= list.length) return stop();
      const mine = ++run.current;
      window.clearTimeout(timer.current);
      cancelAnimationFrame(frame.current);
      window.speechSynthesis?.cancel();
      fx.clear();
      const b = list[i];
      setIndex(i);
      setBlock(b);
      setPlaying(true);
      busy.current = true;
      // what is ahead has not happened yet
      setFired((f) => new Set([...f].filter((k) => (placed.current[k]?.block ?? 0) < i)));
      const r = b.getBoundingClientRect();
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: window.scrollY + r.top + Math.min(r.height / 2, 110) - midLine(), behavior: calm ? "instant" : "smooth" });
      const next = (): void => {
        if (mine === run.current) play(i + 1);
      };

      // a picture is looked at, not read
      const a = sound && take ? audio.current : null;
      if (!SPOKEN.test(b.tagName)) {
        a?.pause();
        lightWord();
        // a figure plays itself while it is looked at
        const rest = effects ? fx.look(b) : 0;
        timer.current = window.setTimeout(next, Math.max(2600, rest));
        return;
      }
      const words = wordsOf(b);
      if (!words.length) return next();
      // the lit word, and whatever the page's score hangs on it
      const cues = effects ? placed.current.filter((p) => p.block === i) : [];
      let done = 0;
      const lit = (at: number) => {
        lightWord(at >= 0 ? words[at] : undefined);
        if (at >= 0) fx.follow(words[at]);
        while (done < cues.length && cues[done].last <= at) {
          fx.run(cues[done], b, words);
          note(cues[done++]);
        }
      };

      // a generated take: the audio leads, the lit word is read off its clock
      if (a) {
        const mineTimes = times.current.filter((t) => t.block === i);
        if (!mineTimes.length) return stop(); // the take ends here
        const from = mineTimes[0].start;
        const to = mineTimes[mineTimes.length - 1].end;
        if (a.paused || a.currentTime < from - 1.2 || a.currentTime > to) a.currentTime = Math.max(0, from - 0.08);
        a.playbackRate = speed;
        void a.play().catch(() => stop());
        const follow = () => {
          if (mine !== run.current) return;
          const t = a.currentTime;
          let at = -1;
          for (const w of mineTimes) if (w.start <= t) at = w.word;
          lit(at);
          if (t > to + 0.3 || a.ended) return next();
          frame.current = requestAnimationFrame(follow);
        };
        follow();
        return;
      }

      let k = 0;
      let led = false; // the voice reports its own words: follow it instead of the clock
      const speaking = sound && voice;
      const tick = () => {
        if (mine !== run.current || led) return;
        if (k >= words.length) return speaking ? undefined : void (timer.current = window.setTimeout(next, 420));
        const w = words[k];
        lit(k++);
        const pause = /[.!?:]$/.test(w.text) ? 300 : /[,;]$/.test(w.text) ? 140 : 0;
        timer.current = window.setTimeout(tick, ((60000 / 175) * (0.55 + w.text.length / 11) + pause) / speed);
      };
      if (speaking) {
        const u = new SpeechSynthesisUtterance(words.map((w) => w.text).join(" "));
        u.rate = speed;
        u.onboundary = (e) => {
          if (mine !== run.current || (e.name && e.name !== "word")) return;
          led = true;
          window.clearTimeout(timer.current);
          let w = 0;
          words.forEach((x, n) => {
            if (x.at <= e.charIndex) w = n;
          });
          lit(w);
        };
        u.onend = () => window.setTimeout(next, 380);
        u.onerror = () => undefined;
        window.speechSynthesis.speak(u);
      }
      tick();
    },
    [sound, voice, take, stop, effects, speed, note],
  );

  /** Brings a block to the reading line without playing it (scroll mode's step). */
  const go = useCallback((i: number) => {
    const list = blocks.current;
    const b = list[Math.max(0, Math.min(list.length - 1, i))];
    if (!b) return;
    const r = b.getBoundingClientRect();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: window.scrollY + r.top + Math.min(r.height / 2, 110) - midLine(), behavior: calm ? "instant" : "smooth" });
  }, []);

  // Scroll mode: no voice. A phrase sets off its effect as it passes the reading line going down;
  // a figure plays itself as it arrives there. Scrolling back up arms them again.
  useEffect(() => {
    if (!on || how !== "scroll") return;
    const list = blocks.current;
    const passed = new Map<fx.Placed, boolean>();
    let cur = -2;
    let queue: fx.Placed[] = [];
    let pumping = 0;
    let raf = 0;
    const pump = () => {
      const p = queue.shift();
      if (!p) return void (pumping = 0);
      fx.run(p, list[p.block], wordsOf(list[p.block]));
      note(p);
      // phrases on one line of text cross together: let each be seen
      pumping = window.setTimeout(pump, 420);
    };
    const read = () => {
      raf = 0;
      const line = midLine();
      let at = -1;
      for (let i = 0; i < list.length; i++) {
        const r = list[i].getBoundingClientRect();
        if (r.top > line) break;
        if (r.bottom >= line) at = i;
      }
      if (at !== cur) {
        const first = cur === -2;
        cur = at;
        fx.clear();
        queue = [];
        if (at >= 0) setIndex(at);
        if (!first && at >= 0 && !SPOKEN.test(list[at].tagName)) fx.look(list[at]);
      }
      for (const p of placed.current) {
        if (p.block !== at) {
          passed.set(p, p.block < at);
          continue;
        }
        const r = p.range.getBoundingClientRect();
        const now = r.top + r.height / 2 <= line;
        if (passed.get(p) === false && now) queue.push(p);
        passed.set(p, now);
      }
      if (queue.length && !pumping) pump();
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(pumping);
      if (raf) cancelAnimationFrame(raf);
      fx.clear();
    };
  }, [on, how, layout, live, note]);

  /** A live phrase, set off by hand. It ends by itself, unless the voice is running: then the next block ends it. */
  const fire = useCallback(
    (p: fx.Placed) => {
      const b = blocks.current[p.block];
      if (!b) return;
      if (!busy.current) fx.clear();
      fx.run(p, b, wordsOf(b));
      note(p);
      window.clearTimeout(handTimer.current);
      handTimer.current = window.setTimeout(() => {
        if (!busy.current) fx.clear();
      }, 6500);
    },
    [note],
  );

  useEffect(() => stop, [stop]);

  return { playing, index, total, block: on && playing ? block : null, sound, setSound, voice, play, stop, go, blocks, takes, take, setTake, effects, placed, fire, live, speed, setSpeed, fired, last };
}


/* ---------- the page ---------- */

export interface EyePage {
  n: number;
  shelf: string;
  shelfTitle: string;
  title: string;
  href: string;
}
export interface EyeLinked {
  label: string;
  pages: { title: string; href: string }[];
}

export interface EyeReadProps {
  /** The page's slug: its score (scores.ts) and its voice (public/read-audio/<key>/). */
  pageKey: string;
  /** This page's address, as the directory lists it. */
  here: string;
  title: string;
  /** Every page of Read, in the wheel's order: the left rim. */
  pages: EyePage[];
  /** This page's `##` headings: the right rim, then what it links to, then the next page. */
  sections: { id: string; text: string }[];
  linked: EyeLinked[];
  next?: { title: string; href: string };
  /** The page's own head (title, meta, lede), its body, and what follows the body. */
  head?: React.ReactNode;
  children: React.ReactNode;
  end?: React.ReactNode;
  /** A class on the element that holds the body's blocks (a skill page reads as `read-skill`). */
  bodyClass?: string;
  /**
   * The page brings its whole article (a notebook essay: its own head, body and foot). The
   * element whose children are the readable blocks must carry `data-rr-body` and the class
   * `rr-body`, with the blocks in its first `div` child, as the eye's own body does.
   */
  bare?: boolean;
}

const STORE = { how: "rr-how", flow: "rr-flow", mark: "rn-mark" };
const read = (k: string) => {
  try {
    return window.localStorage.getItem(k);
  } catch {
    return null;
  }
};
const keep = (k: string, v: string) => {
  try {
    window.localStorage.setItem(k, v);
  } catch {
    /* no storage */
  }
};

/**
 * A rim can be dragged, as well as turned with the wheel: the names follow the
 * pointer, a flick carries on and slows, and on release the nearest name
 * settles on the mark. A press that does not move is a click on the name.
 * Past either end the rim gives a little and springs back.
 */
function useRimDrag(setBrowse: React.Dispatch<React.SetStateAction<{ l: number; r: number }>>) {
  const drag = useRef<{ side: "l" | "r"; y: number; b: number; t: number; v: number; moved: boolean; lo: number; hi: number; step: number } | null>(null);
  const raf = useRef(0);
  const swallow = useRef(false);

  const set = useCallback((side: "l" | "r", v: number) => setBrowse((b) => (b[side] === v ? b : { ...b, [side]: v })), [setBrowse]);

  const settle = useCallback(
    (side: "l" | "r", from: number, to: number, ms: number) => {
      cancelAnimationFrame(raf.current);
      const t0 = performance.now();
      const tick = (now: number) => {
        const k = Math.min(1, (now - t0) / ms);
        set(side, from + (to - from) * (1 - (1 - k) ** 3));
        if (k < 1) raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    },
    [set],
  );

  const down = useCallback(
    (side: "l" | "r", e: React.PointerEvent, current: number, lo: number, hi: number, step: number) => {
      if (e.button !== 0) return;
      cancelAnimationFrame(raf.current);
      drag.current = { side, y: e.clientY, b: current, t: performance.now(), v: 0, moved: false, lo, hi, step };
    },
    [],
  );

  const move = useCallback(
    (e: React.PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const dy = e.clientY - d.y;
      if (!d.moved) {
        if (Math.abs(dy) < 5) return;
        d.moved = true;
        try {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        } catch {
          /* a pointer the browser no longer tracks */
        }
        document.documentElement.dataset.rimDrag = "";
      }
      const now = performance.now();
      const raw = d.b - dy;
      // past an end the rim gives a third of the pull
      const v = raw < d.lo ? d.lo - (d.lo - raw) / 3 : raw > d.hi ? d.hi + (raw - d.hi) / 3 : raw;
      d.v = (v - (d.v === 0 ? d.b : d.v)) / Math.max(1, now - d.t);
      d.t = now;
      set(d.side, v);
      d.v = v;
    },
    [set],
  );

  const up = useCallback(
    (e: React.PointerEvent, current: number, mark: number, items: { s: number }[]) => {
      const d = drag.current;
      drag.current = null;
      delete document.documentElement.dataset.rimDrag;
      if (!d || !d.moved) return;
      swallow.current = true;
      window.setTimeout(() => (swallow.current = false), 0);
      if ((e.currentTarget as HTMLElement).hasPointerCapture?.(e.pointerId)) (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      // where the rim would come to rest on its own, then the nearest name to the mark there
      const base = mark - current;
      const target = Math.max(d.lo, Math.min(d.hi, current));
      let best = target;
      let gap = Infinity;
      for (const it of items) {
        const b = it.s - base;
        if (b < d.lo - 1 || b > d.hi + 1) continue;
        if (Math.abs(b - target) < gap) {
          gap = Math.abs(b - target);
          best = b;
        }
      }
      settle(d.side, current, best, 280);
    },
    [settle],
  );

  /** A drag ends on the name it started on: that release is not a click. */
  const onClickCapture = useCallback((e: React.MouseEvent) => {
    if (swallow.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return { down, move, up, onClickCapture };
}

export function EyeRead({ pageKey, here, title, pages, sections, linked, next, head, children, end, bodyClass, bare }: EyeReadProps) {
  const ids = sections.map((s) => s.id);
  const spy = useSpy(ids, midLine);
  const dims = useDims();
  const narrow = dims ? dims.w < 1120 : false;
  const layout = narrow ? "narrow" : "wide";

  // the three ways and the two flows, remembered across pages; ?m= and ?f= choose one for a link
  const [how, setHowState] = useState<How>("read");
  const [flow, setFlowState] = useState<Flow>("page");
  const [mark, setMarkState] = useState<Mark>("digit");
  const [pick, setPick] = useState(false);
  const setMark = useCallback((m: Mark) => {
    setMarkState(m);
    keep(STORE.mark, m);
  }, []);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const m = [q.get("m"), read(STORE.how)].find((x) => x === "read" || x === "scroll" || x === "listen") as How | undefined;
    const f = [q.get("f"), read(STORE.flow)].find((x) => x === "page" || x === "steps") as Flow | undefined;
    // a reader who asked for less motion starts with the page still
    setHowState(m ?? "read");
    setFlowState(f ?? "page");
    // rim notes, while the choice is open: how they are marked (?nm=digit|dot)
    const nm = [q.get("nm"), read(STORE.mark)].find((x) => x === "digit" || x === "dot") as Mark | undefined;
    setMarkState(nm ?? "digit");
    setPick(process.env.NODE_ENV !== "production" || q.has("pick"));
  }, []);

  const lesson = useLesson(true, pageKey, layout, how);
  const { effects, live, fire, placed, stop, last } = lesson;
  const view: Mode = how === "read" ? "globe" : how === "scroll" ? "fixation" : "lesson";
  const focus = useFixation(view !== "globe", lesson.block, layout);
  const [browse, setBrowse] = useState({ l: 0, r: 0 });
  const rimDrag = useRimDrag(setBrowse);
  useFigures(pageKey);
  useZoom();

  const setHow = useCallback(
    (h: How) => {
      stop();
      setHowState(h);
      keep(STORE.how, h);
    },
    [stop],
  );
  const setFlow = useCallback((f: Flow) => {
    setFlowState(f);
    keep(STORE.flow, f);
  }, []);

  // reading again brings both rims home
  useEffect(() => {
    const back = () => setBrowse((b) => (b.l || b.r ? { l: 0, r: 0 } : b));
    window.addEventListener("scroll", back, { passive: true });
    return () => window.removeEventListener("scroll", back);
  }, []);

  const from = () => Math.max(0, focus ? lesson.blocks.current.indexOf(focus) : lesson.index);

  // Space plays and pauses in Listen; never while typing or on a control
  useEffect(() => {
    if (how !== "listen") return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== " " || !t || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName) || t.isContentEditable || t.closest("[role=button]")) return;
      e.preventDefault();
      if (lesson.playing) lesson.stop();
      else lesson.play(Math.max(0, focus ? lesson.blocks.current.indexOf(focus) : lesson.index));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [how, lesson, focus]);

  // a live phrase answers a click, whether or not the voice is running
  useEffect(() => {
    if (!effects || !live) return;
    const root = document.querySelector("[data-rr-body]");
    if (!root) return;
    const onClick = (e: Event) => {
      const m = e as MouseEvent;
      if ((m.target as Element | null)?.closest("a,button,summary,[data-fig]") || window.getSelection()?.toString()) return;
      const p = fx.hit(m.clientX, m.clientY, placed.current);
      if (p) fire(p);
    };
    root.addEventListener("click", onClick);
    return () => root.removeEventListener("click", onClick);
  }, [effects, live, fire, placed, narrow]);

  const left = useMemo(() => {
    const out: Item[] = [];
    let s = 0;
    let shelf = "";
    for (const p of pages) {
      if (shelf && p.shelf !== shelf) s += STEP * 0.7;
      shelf = p.shelf;
      out.push({ key: `p${p.n}`, label: p.title, href: p.href, kind: p.href === here ? "here" : "page", s, n: p.n, note: p.shelfTitle });
      s += STEP;
    }
    return out;
  }, [pages, here]);

  const right = useMemo(() => {
    const out: Item[] = [];
    let s = 0;
    sections.forEach((sec, i) => {
      out.push({ key: `s${sec.id}`, label: sec.text, href: `#${sec.id}`, kind: "sec", s, n: i + 1 });
      s += STEP;
    });
    s += STEP * 0.7;
    for (const g of linked)
      for (const p of g.pages) {
        out.push({ key: `l${g.label}${p.href}`, label: p.title, href: p.href, kind: "link", s, note: g.label });
        s += STEP;
      }
    if (next) out.push({ key: "next", label: next.title, href: next.href, kind: "next", s, note: "Next" });
    return out;
  }, [sections, linked, next]);

  // A figure on the page can ask the rims to show a page (eye:rim-focus, { href }): each rim that
  // lists it turns its name to the mark; { href: null } sends both rims home.
  const bases = useRef({ l: 0, r: 0 });
  useEffect(() => {
    const on = (e: Event) => {
      const href = (e as CustomEvent<{ href?: string | null }>).detail?.href;
      if (!href) {
        setBrowse((b) => (b.l || b.r ? { l: 0, r: 0 } : b));
        return;
      }
      const l = left.find((x) => x.href === href);
      const r = right.find((x) => x.href === href);
      setBrowse((b) => ({ l: l ? l.s - bases.current.l : b.l, r: r ? r.s - bases.current.r : b.r }));
    };
    window.addEventListener("eye:rim-focus", on);
    return () => window.removeEventListener("eye:rim-focus", on);
  }, [left, right]);

  // every block knows its section (the text above the first heading is section -1, with the page's head)
  const step = spy.active;
  useEffect(() => {
    const root = document.querySelector("[data-rr-body] > div");
    if (!root) return;
    let sec = -1;
    for (const b of Array.from(root.children)) {
      if (b.tagName === "H2") sec++;
      b.setAttribute("data-sec", String(sec));
    }
  }, [layout, pageKey]);

  // steps: depth of field. The section in focus is sharp; every other block is out of focus by how far it is from that
  // section (four steps of blur, a quarter of a screen each), re-measured as the page scrolls.
  useEffect(() => {
    if (flow !== "steps") return;
    const headEl = document.querySelector<HTMLElement>(".rr-head");
    const root = document.querySelector("[data-rr-body] > div");
    if (!root) return;
    const blocks = [...(headEl ? [headEl] : []), ...Array.from(root.children)] as HTMLElement[];
    const secOf = (b: HTMLElement) => (b === headEl ? -1 : Number(b.getAttribute("data-sec") ?? -1));
    let raf = 0;
    const measure = () => {
      raf = 0;
      const mine = blocks.filter((b) => secOf(b) === step);
      if (!mine.length) return;
      const top = mine[0].getBoundingClientRect().top;
      const bottom = mine[mine.length - 1].getBoundingClientRect().bottom;
      const unit = window.innerHeight * 0.24;
      for (const b of blocks) {
        let depth = 0;
        if (secOf(b) !== step) {
          const r = b.getBoundingClientRect();
          const gap = r.bottom <= top ? top - r.bottom : r.top >= bottom ? r.top - bottom : 0;
          depth = Math.min(4, 1 + Math.floor(gap / unit));
        }
        if (b.dataset.depth !== String(depth)) b.dataset.depth = String(depth);
      }
    };
    const soon = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    return () => {
      window.removeEventListener("scroll", soon);
      window.removeEventListener("resize", soon);
      if (raf) cancelAnimationFrame(raf);
      blocks.forEach((b) => b.removeAttribute("data-depth"));
    };
  }, [flow, step, layout]);

  // steps: moving on is a focus pull. The arriving section sharpens block by block; the leaving one falls behind it.
  const stepWas = useRef(step);
  useEffect(() => {
    if (flow !== "steps" || stepWas.current === step) return;
    const down = step > stepWas.current;
    stepWas.current = step;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const headEl = document.querySelector<HTMLElement>(".rr-head");
    const arriving = (step === -1 && headEl ? [headEl] : Array.from(document.querySelectorAll<HTMLElement>(`[data-rr-body] > div > [data-sec="${step}"]`))).slice(0, 6);
    const order = down ? arriving : [...arriving].reverse();
    order.forEach((b, i) => {
      b.style.setProperty("--pull-i", String(i));
      b.removeAttribute("data-pull");
      void b.offsetWidth;
      b.setAttribute("data-pull", down ? "down" : "up");
    });
    const t = window.setTimeout(() => order.forEach((b) => b.removeAttribute("data-pull")), 1400);
    return () => window.clearTimeout(t);
  }, [flow, step]);

  const isle = (
    <Island
      variant="tab"
      how={how}
      setHow={setHow}
      flow={flow}
      setFlow={setFlow}
      playing={lesson.playing}
      onPlay={() => (lesson.playing ? lesson.stop() : lesson.play(from()))}
      onStep={(d) => (how === "listen" ? lesson.play(Math.max(0, lesson.index + d)) : lesson.go(lesson.index + d))}
      index={lesson.index}
      total={lesson.total}
      progress={spy.page}
      speed={lesson.speed}
      setSpeed={lesson.setSpeed}
      voice={lesson.take ? (lesson.takes?.voices.find((v) => v.slug === lesson.take)?.voice ?? null) : null}
      last={last}
    />
  );

  // the globe: one circle centred between the lids, the names outside it
  const cx = dims ? dims.w / 2 : 0;
  const band = dims ? dims.h - dims.nav - dims.lid : 0;
  const cy = band / 2;
  const R = dims ? Math.max(360, Math.min(dims.w / 2 - 290, 620)) : 0;
  const room = Math.max(96, cx - R - 40);
  const reach = R * Math.asin(Math.min(0.98, band / 2 / R));
  // the narrowest the space between the rims gets, at the top and bottom of the band: what a block wider
  // than the column may take without crossing a rim's ticks (wide work cases, src/app/work/styles/read.css)
  const chord = 2 * Math.sqrt(Math.max(0, R * R - (band / 2) * (band / 2))) - 2 * 44;
  const geo = useMemo(() => (dims && !narrow ? { cx, R, cy: dims.nav + cy } : null), [dims, narrow, cx, R, cy]);
  // a link to another page on the eye keeps this component: the page's own notes are found again
  const hasNotes = useRimNotes({ narrow, how, geo, layout: `${layout} ${pageKey}` });

  const hereAt = left.findIndex((it) => it.kind === "here");
  const baseL = (left[hereAt]?.s ?? 0) + STEP * spy.page;
  const markL = baseL + browse.l;
  const secAt = spy.active >= 0 ? (right[spy.active]?.s ?? 0) : -STEP * 0.6;
  const secTo = spy.active >= 0 && spy.active + 1 < sections.length ? right[spy.active + 1].s : secAt + STEP;
  const baseR = secAt + (secTo - secAt) * (spy.active >= 0 ? spy.within : 0);
  const markR = baseR + browse.r;
  bases.current = { l: baseL, r: baseR };

  // the pupil: the rims part when the eye is on something wider than the column of text
  const wide = view !== "globe" && focus ? focus.getBoundingClientRect().width > 700 || !SPOKEN.test(focus.tagName) : false;
  const open = wide ? 26 : 0;

  const readArc = (side: "l" | "r") => {
    if (browse[side]) return null;
    const done = Math.min(Math.max(side === "l" ? STEP * spy.page : markR, 0), reach);
    if (done < 2) return null;
    const th = -done / R;
    const x = (t: number) => (side === "l" ? cx - R * Math.cos(t) : cx + R * Math.cos(t));
    return <path className="gl-read" d={`M ${r2(x(th))} ${r2(cy + R * Math.sin(th))} A ${r2(R)} ${r2(R)} 0 0 ${side === "r" ? 1 : 0} ${r2(x(0))} ${r2(cy)}`} />;
  };

  const arc = (side: "l" | "r", items: Item[], base: number) => {
    const mark = base + browse[side];
    const lo = (items[0]?.s ?? 0) - base;
    const hi = (items[items.length - 1]?.s ?? 0) - base;
    return (
      <div
        className={`gl-arc gl-arc--${side}`}
        style={{ transform: `translateX(${side === "l" ? -open : open}px)` }}
        onWheel={(e) => setBrowse((b) => ({ ...b, [side]: Math.max(lo, Math.min(hi, b[side] + e.deltaY * 0.5)) }))}
        onPointerDown={(e) => rimDrag.down(side, e, browse[side], lo, hi, STEP)}
        onPointerMove={rimDrag.move}
        onPointerUp={(e) => rimDrag.up(e, browse[side], mark, items)}
        onPointerCancel={(e) => rimDrag.up(e, browse[side], mark, items)}
        onClickCapture={rimDrag.onClickCapture}
      >
        <svg aria-hidden="true">
          {/* the grip: a band along the rim that takes the pointer, so the rim can be dragged between its names */}
          <circle className="gl-grip" cx={r2(cx)} cy={r2(cy)} r={r2(R + 12)} />
          <circle cx={r2(cx)} cy={r2(cy)} r={r2(R)} />
          <circle className="gl-fine" cx={r2(cx)} cy={r2(cy)} r={r2(R + 9)} />
          {readArc(side)}
        </svg>
        <span key={side === "r" ? (last?.n ?? 0) : 0} className="gl-mark" data-ping={side === "r" && last && effects ? "" : undefined} style={{ left: side === "l" ? r2(cx - R - 14) : r2(cx + R - 14), top: r2(cy) }} aria-hidden="true" />
        <ol>
          {items.map((it, at) => {
            const d = it.s - mark;
            if (Math.abs(d) > reach) return null;
            const th = d / R;
            const x = side === "l" ? cx - R * Math.cos(th) : cx + R * Math.cos(th);
            const y = cy + R * Math.sin(th);
            const deg = ((side === "l" ? -th : th) * 180) / Math.PI;
            const near = Math.abs(d) < STEP / 2;
            const reading = (it.kind === "sec" && at === spy.active) || it.kind === "here";
            const fill = it.kind === "here" ? spy.page : spy.within;
            const inner = (
              <>
                <span className="gl-tick" aria-hidden="true" />
                <span className="gl-name" title={it.label}>
                  {it.kind === "sec" ? <span className="gl-n">{two(it.n ?? 0)}</span> : null}
                  {reading ? (
                    <span className="gl-fill" style={{ ["--fill" as string]: `${r2(fill * 100)}%` }}>
                      {it.label}
                    </span>
                  ) : (
                    it.label
                  )}
                  {near && it.note ? <small>{it.note}</small> : null}
                </span>
              </>
            );
            return (
              <li key={it.key} data-kind={it.kind} data-near={near ? "" : undefined} data-reading={reading ? "" : undefined} style={{ transform: `translate(${r2(x)}px, ${r2(y)}px) rotate(${r2(deg)}deg)`, opacity: r2(0.2 + 0.8 * (1 - Math.abs(d) / reach)) }}>
                {it.href?.startsWith("#") ? (
                  <a href={it.href} aria-current={near ? "location" : undefined} draggable={false}>
                    {inner}
                  </a>
                ) : it.href ? (
                  <Link href={it.href} aria-current={it.kind === "here" ? "page" : undefined} draggable={false}>
                    {inner}
                  </Link>
                ) : (
                  <span>{inner}</span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    );
  };

  return (
    <div
      className="gl eye-read"
      data-rr="eye"
      data-rr-mode={view}
      data-gen="3"
      data-flow={flow}
      data-step={step}
      data-narrow={narrow ? "" : undefined}
      data-rr-playing={lesson.playing ? "" : undefined}
      data-rn-mark={mark}
      style={dims && !narrow ? ({ ["--gl-chord" as string]: `${Math.round(chord)}px` } as React.CSSProperties) : undefined}
    >
      <ReadCursor />
      <style>{WORD_CSS}</style>
      {dims && !narrow ? (
        <div className="gl-eye" style={{ top: dims.nav, height: band, ["--gl-room" as string]: `${Math.round(room)}px` }}>
          <nav aria-label="Every page of Read">{arc("l", left, baseL)}</nav>
          <nav aria-label="This page, and what it links to">{arc("r", right, baseR)}</nav>
        </div>
      ) : null}
      {dims && narrow ? <PhoneRim pages={pages} here={here} title={title} sections={sections} spy={spy} /> : null}

      {bare ? (
        <div className="gl-col">{children}</div>
      ) : (
        <article className="gl-col">
          <header className="rr-head">{head}</header>
          <div className="read-article rr-body" data-rr-body>
            <div className={bodyClass}>{children}</div>
          </div>
          <footer className="rr-end" data-rr-end>
            {end}
          </footer>
        </article>
      )}

      {isle}
      {pick && hasNotes ? <NotesPick mark={mark} setMark={setMark} /> : null}
    </div>
  );
}

/* ---------- phone: one shallow arc under the upper lid, dragged sideways ---------- */

interface PhoneItem {
  key: string;
  label: string;
  href: string;
  kind: "page" | "here" | "sec";
  shelfTitle: string;
  s: number;
  n?: number;
}

function PhoneRim({ pages, here, title, sections, spy }: { pages: EyePage[]; here: string; title: string; sections: { id: string; text: string }[]; spy: ReturnType<typeof useSpy> }) {
  const step = 64;
  const secStep = 52;
  const items = useMemo(() => {
    const out: PhoneItem[] = [];
    let s = 0;
    let lastShelf = "";
    for (const p of pages) {
      if (p.shelf !== lastShelf && lastShelf) s += step * 0.6;
      lastShelf = p.shelf;
      const isHere = p.href === here;
      out.push({ key: `p${p.n}`, label: p.title, href: p.href, kind: isHere ? "here" : "page", shelfTitle: p.shelfTitle, s, n: p.n });
      s += isHere && sections.length ? secStep : step;
      if (isHere) {
        sections.forEach((sec, i) => {
          out.push({ key: `s${sec.id}`, label: sec.text, href: `#${sec.id}`, kind: "sec", shelfTitle: p.shelfTitle, s, n: i + 1 });
          s += secStep;
        });
        if (sections.length) s += step - secStep;
      }
    }
    return out;
  }, [pages, here, sections]);
  const [browse, setBrowse] = useState(0);
  const drag = useRef<{ x: number; b: number } | null>(null);
  const hereAt = items.findIndex((it) => it.kind === "here");
  const at = spy.active >= 0 ? hereAt + 1 + spy.active : hereAt;
  const a = items[at]?.s ?? 0;
  const b = items[at + 1]?.s ?? a + step;
  const mark = a + (b - a) * (spy.active >= 0 ? spy.within : 0) + browse;

  useEffect(() => {
    const back = () => setBrowse(0);
    window.addEventListener("scroll", back, { passive: true });
    return () => window.removeEventListener("scroll", back);
  }, []);

  const R = 760;
  const span = 260;
  const nearest = items.reduce((best, it) => (Math.abs(it.s - mark) < Math.abs(best.s - mark) ? it : best), items[0]);

  return (
    <nav
      className="rm-rim"
      aria-label="Read, as the wheel"
      onPointerDown={(e) => (drag.current = { x: e.clientX, b: browse })}
      onPointerMove={(e) => drag.current && setBrowse(drag.current.b - (e.clientX - drag.current.x))}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <svg className="rm-arc" aria-hidden="true">
        <circle cx="50%" cy={R + 26} r={R} />
        <circle className="rm-arc__fine" cx="50%" cy={R + 26} r={R + 8} />
      </svg>
      <span className="rm-mark" aria-hidden="true" />
      <ol className="rm-items">
        {items.map((it) => {
          const d = it.s - mark;
          if (Math.abs(d) > span) return null;
          const th = d / R;
          const fade = Math.max(0, 1 - Math.abs(d) / span);
          return (
            <li key={it.key} className="rm-item" data-kind={it.kind} style={{ transform: `translate(${r2(R * Math.sin(th))}px, ${r2(R - R * Math.cos(th))}px) rotate(${r2((th * 180) / Math.PI)}deg)`, opacity: r2(fade) }}>
              <span>
                <span className="rm-tick" aria-hidden="true" />
              </span>
            </li>
          );
        })}
      </ol>
      {nearest ? (
        <p className="rm-now" aria-live="polite">
          {nearest.kind === "sec" ? (
            <a href={nearest.href}>
              <span className="rm-n">{two(nearest.n ?? 0)}</span> {nearest.label}
            </a>
          ) : (
            <Link href={nearest.href}>{nearest.label}</Link>
          )}
          <small>{nearest.kind === "sec" ? title : nearest.shelfTitle}</small>
        </p>
      ) : null}
    </nav>
  );
}
