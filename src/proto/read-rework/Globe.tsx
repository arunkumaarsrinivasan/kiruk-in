"use client";

/**
 * Round 2, the globe (docs/READ_EYE_PLAN.md): the rim on both sides, as the
 * left and right edge of one eyeball between the navbar's lid and the era
 * ruler's. The reader is inside it; no eye is drawn.
 *
 * - Left edge: every page of Read, in the wheel's order. It turns as the
 *   page is read, so the next page reaches the mark as this one ends.
 * - Right edge: this page's sections, then what it links to, then the next
 *   page. The mark points at the section being read.
 * - mode "fixation": the block at the reading line (or under the pointer,
 *   the gaze) is sharp and the rest recedes; the rims part for a wide
 *   figure and close for text, as a pupil does.
 * - mode "lesson": Space plays a block. The lit word is where the eye is;
 *   the page keeps the spoken block on the reading line.
 * - round 3: the lesson has three ways, chosen in the island (Island.tsx):
 *   read (an article, nothing moves), scroll (no sound; the page acts as each
 *   phrase passes the reading line) and listen (voice, lit word and effects
 *   together). The rims are wider and carry the progress: the part of each
 *   rim already read is drawn in the accent, and the name being read fills
 *   from left to right as it is read (round 3b; the track of dots is gone).
 *
 * Narrow windows fall back to round 1's single arc under the upper lid.
 */

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as fx from "./fx";
import { Island, type How } from "./Island";
import { Lids, Pupil, Stops, Window } from "./flow";
import { PrevNext } from "./Rail";
import { Rim } from "./Rim";
import { Body, LinkedLists, PageHead, lidBottom, midLine, navBottom, sampleOf, two, useSpy } from "./shared";
import type { VariantProps } from "./types";
import { SCORES } from "./score";
import "./globe.css";
import "./fx.css";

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
  // a link's hover card (aria-hidden) is in the page but is not read: narrate.py skips it the same way
  const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, (n) => (n.parentElement?.closest('[aria-hidden="true"]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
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

/** Generated takes (narrate.py), one folder a page: <page>/index.json, <page>/<voice>.mp3 and .json. A page without one is read by the browser's own speech. */
const TAKES_AT = "/proto/read-voices";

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
      // a block the flow has hidden (the stage holds the figures) is looked at where it is shown; its caption is skipped
      const hidden = b.getClientRects().length === 0;
      if (hidden && !b.hasAttribute("data-fig")) return play(i + 1);
      setIndex(i);
      setBlock(b);
      setPlaying(true);
      busy.current = true;
      // what is ahead has not happened yet
      setFired((f) => new Set([...f].filter((k) => (placed.current[k]?.block ?? 0) < i)));
      const r = b.getBoundingClientRect();
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!hidden) window.scrollTo({ top: window.scrollY + r.top + Math.min(r.height / 2, 110) - midLine(), behavior: calm ? "instant" : "smooth" });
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

/** Round 4: how a lesson flows. page: one calm column. steps: one section at a time, a blink between. stage: the text beside a stage that holds the section's figure. */
export type Flow = "page" | "steps" | "stage";
const STAGE_FIGS: Record<string, () => React.JSX.Element> = { stops: Stops, window: Window, pupil: Pupil, lids: Lids };

export function Globe({ doc, all, hrefOf, mode, island = "tab", flow = "page" }: VariantProps & { mode: Mode; island?: "tab" | "seam"; flow?: Flow }) {
  const ids = doc.sections.map((s) => s.id);
  const spy = useSpy(ids, midLine);
  const dims = useDims();
  const narrow = dims ? dims.w < 1120 : false;
  const layout = narrow ? "narrow" : "wide";
  const lessonOn = mode === "lesson";

  // the lesson's three ways (Island.tsx). ?m= or the last choice picks one; a reader who asked for less motion starts in "read"
  const [how, setHowState] = useState<How>("listen");
  useEffect(() => {
    if (!lessonOn) return;
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem("rr-how");
    } catch {
      /* no storage */
    }
    const pick = [new URLSearchParams(window.location.search).get("m"), saved].find((x) => x === "read" || x === "scroll" || x === "listen") as How | undefined;
    setHowState(pick ?? (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "read" : "listen"));
  }, [lessonOn]);

  const lesson = useLesson(lessonOn, doc.key, layout, lessonOn ? how : "read");
  const { effects, live, fire, placed, stop, last } = lesson;
  const view: Mode = !lessonOn ? mode : how === "read" ? "globe" : how === "scroll" ? "fixation" : "lesson";
  const focus = useFixation(view !== "globe", lesson.block, layout);
  const [browse, setBrowse] = useState({ l: 0, r: 0 });

  const setHow = useCallback(
    (h: How) => {
      stop();
      setHowState(h);
      try {
        window.localStorage.setItem("rr-how", h);
      } catch {
        /* no storage */
      }
      const url = new URL(window.location.href);
      url.searchParams.set("m", h);
      window.history.replaceState(null, "", url);
    },
    [stop],
  );

  useEffect(() => {
    const back = () => setBrowse((b) => (b.l || b.r ? { l: 0, r: 0 } : b));
    window.addEventListener("scroll", back, { passive: true });
    return () => window.removeEventListener("scroll", back);
  }, []);

  const from = () => Math.max(0, focus ? lesson.blocks.current.indexOf(focus) : lesson.index);

  // Space plays and pauses, as in the reference; never while typing or on a control
  useEffect(() => {
    if (!lessonOn || how !== "listen") return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== " " || !t || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName) || t.isContentEditable || t.closest("[role=button]")) return;
      e.preventDefault();
      if (lesson.playing) lesson.stop();
      else lesson.play(Math.max(0, focus ? lesson.blocks.current.indexOf(focus) : lesson.index));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lessonOn, how, lesson, focus]);

  // a live phrase answers a click, whether or not the voice is running
  useEffect(() => {
    if (!lessonOn || !effects || !live) return;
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
  }, [lessonOn, effects, live, fire, placed, narrow]);

  const left = useMemo(() => {
    const out: Item[] = [];
    let s = 0;
    let shelf = "";
    for (const p of all) {
      if (shelf && p.shelf !== shelf) s += STEP * 0.7;
      shelf = p.shelf;
      out.push({ key: `p${p.n}`, label: p.title, href: hrefOf(p), kind: p.href === doc.page.href ? "here" : "page", s, n: p.n, note: p.shelfTitle });
      s += STEP;
    }
    return out;
  }, [all, doc.page.href, hrefOf]);

  const right = useMemo(() => {
    const out: Item[] = [];
    let s = 0;
    doc.sections.forEach((sec, i) => {
      out.push({ key: `s${sec.id}`, label: sec.text, href: `#${sec.id}`, kind: "sec", s, n: i + 1 });
      s += STEP;
    });
    s += STEP * 0.7;
    for (const g of doc.linked)
      for (const p of g.pages) {
        out.push({ key: `l${g.label}${p.href}`, label: p.title, href: hrefOf({ href: p.href, sample: sampleOf(p.href) }), kind: "link", s, note: g.label });
        s += STEP;
      }
    if (doc.next) out.push({ key: "next", label: doc.next.title, href: hrefOf(doc.next), kind: "next", s, note: "Next" });
    return out;
  }, [doc, hrefOf]);

  // round 4: every block knows its section (the text above the first heading is section -1, with the page's head)
  const step = spy.active;
  useEffect(() => {
    const root = document.querySelector("[data-rr-body] > div");
    if (!root) return;
    let sec = -1;
    for (const b of Array.from(root.children)) {
      if (b.tagName === "H2") sec++;
      b.setAttribute("data-sec", String(sec));
    }
  }, [layout, doc.key]);
  useEffect(() => {
    if (flow !== "steps") return;
    document.querySelectorAll("[data-rr-body] > div > [data-sec]").forEach((b) => b.toggleAttribute("data-sec-on", b.getAttribute("data-sec") === String(step)));
  }, [flow, step, layout]);
  useEffect(
    () => () => document.querySelectorAll("[data-sec-on]").forEach((b) => b.removeAttribute("data-sec-on")),
    [flow],
  );
  // steps: the eye blinks between sections, as it does at the end of a sentence
  const stepWas = useRef(step);
  useEffect(() => {
    if (flow !== "steps" || stepWas.current === step) return;
    stepWas.current = step;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) window.dispatchEvent(new Event("kiruk:blink"));
  }, [flow, step]);

  // stage: the figure of the section being read, and its caption, taken from the page itself
  const [stageFig, setStageFig] = useState<{ id: string | null; cap: string } | null>(null);
  useEffect(() => {
    if (flow !== "stage" || narrow) return setStageFig(null);
    const root = document.querySelector("[data-rr-body] > div");
    const fig = root?.querySelector<HTMLElement>(`:scope > [data-sec="${step}"][data-fig]`);
    const cap = fig?.nextElementSibling?.classList.contains("mk-cap") ? fig.nextElementSibling.innerHTML : "";
    setStageFig({ id: fig?.dataset.fig ?? null, cap });
  }, [flow, narrow, step, layout]);
  // a figure arriving on the stage plays itself, unless the page is being read as an article
  useEffect(() => {
    if (!stageFig?.id || how === "read" || lesson.playing) return;
    const t = window.setTimeout(() => window.dispatchEvent(new CustomEvent("rr:fig", { detail: { id: stageFig.id, cmd: "play" } })), 450);
    return () => window.clearTimeout(t);
    // only when a new figure arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageFig?.id]);

  const isle = lessonOn ? (
    <Island
      variant={island}
      how={how}
      setHow={setHow}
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
  ) : null;

  if (dims && narrow)
    return (
      <div data-rr-mode={view} data-flow={flow === "stage" ? "page" : flow} data-step={step} data-rr-playing={lesson.playing ? "" : undefined}>
        {lessonOn ? <style>{WORD_CSS}</style> : null}
        <Rim doc={doc} all={all} hrefOf={hrefOf} />
        {isle}
      </div>
    );

  // the globe: one circle centred between the lids. Round 3 draws it smaller, so the names outside it have room.
  const cx = dims ? dims.w / 2 : 0;
  const band = dims ? dims.h - dims.nav - dims.lid : 0;
  const cy = band / 2;
  // the stage needs the globe wider: text on its left half, the stage on its right
  const R = dims ? Math.max(360, Math.min(dims.w / 2 - (flow === "stage" ? 200 : 290), 620)) : 0;
  // what is left outside the globe for a name, at its widest point
  const room = Math.max(96, cx - R - 40);
  const reach = R * Math.asin(Math.min(0.98, (band / 2) / R));

  const hereAt = left.findIndex((it) => it.kind === "here");
  const markL = (left[hereAt]?.s ?? 0) + STEP * spy.page + browse.l;
  const secAt = spy.active >= 0 ? right[spy.active]?.s ?? 0 : -STEP * 0.6;
  const secTo = spy.active >= 0 && spy.active + 1 < doc.sections.length ? right[spy.active + 1].s : secAt + STEP;
  const markR = secAt + (secTo - secAt) * (spy.active >= 0 ? spy.within : 0) + browse.r;

  // the pupil: the rims part when the eye is on something wider than the column of text
  const wide = view !== "globe" && focus ? focus.getBoundingClientRect().width > 700 || !SPOKEN.test(focus.tagName) : false;
  const open = wide ? 26 : 0;

  /** The part of a rim already read: from where this page (left) or its first section (right) began, down to the mark. */
  const readArc = (side: "l" | "r") => {
    if (browse[side]) return null;
    const done = Math.min(Math.max(side === "l" ? STEP * spy.page : markR, 0), reach);
    if (done < 2) return null;
    const th = -done / R;
    const x = (t: number) => (side === "l" ? cx - R * Math.cos(t) : cx + R * Math.cos(t));
    return <path className="gl-read" d={`M ${r2(x(th))} ${r2(cy + R * Math.sin(th))} A ${r2(R)} ${r2(R)} 0 0 ${side === "r" ? 1 : 0} ${r2(x(0))} ${r2(cy)}`} />;
  };

  const arc = (side: "l" | "r", items: Item[], mark: number) => (
    <div
      className={`gl-arc gl-arc--${side}`}
      style={{ transform: `translateX(${side === "l" ? -open : open}px)` }}
      onWheel={(e) => setBrowse((b) => ({ ...b, [side]: Math.max(-mark + b[side], Math.min(items[items.length - 1].s - mark + b[side], b[side] + e.deltaY * 0.5)) }))}
      onMouseLeave={() => setBrowse((b) => ({ ...b, [side]: 0 }))}
    >
      <svg aria-hidden="true">
        <circle cx={r2(cx)} cy={r2(cy)} r={r2(R)} />
        <circle className="gl-fine" cx={r2(cx)} cy={r2(cy)} r={r2(R + 9)} />
        {readArc(side)}
      </svg>
      {/* the mark answers when the page does something: the right one, since the right rim is this page */}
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
          // the name being read (the section on the right, this page on the left) fills as it is read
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
                <a href={it.href} aria-current={near ? "location" : undefined}>
                  {inner}
                </a>
              ) : it.href ? (
                <Link href={it.href} aria-current={it.kind === "here" ? "page" : undefined}>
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

  return (
    <div
      className="gl"
      data-rr-mode={view}
      data-gen={lessonOn ? "3" : undefined}
      data-flow={flow}
      data-step={step}
      data-rr-playing={lesson.playing ? "" : undefined}
      style={{ ["--gl-cx" as string]: `${r2(cx)}px`, ["--gl-R" as string]: `${r2(R)}px` }}
    >
      {lessonOn ? <style>{WORD_CSS}</style> : null}
      {dims ? (
        <div className="gl-eye" style={{ top: dims.nav, height: band, ["--gl-room" as string]: `${Math.round(room)}px` }}>
          <nav aria-label="Every page of Read">{arc("l", left, markL)}</nav>
          <nav aria-label="This page, and what it links to">{arc("r", right, markR)}</nav>
        </div>
      ) : null}

      <article className="gl-col">
        <PageHead doc={doc} />
        <Body doc={doc} />
        <footer className="rr-end" data-rr-end>
          <LinkedLists doc={doc} hrefOf={hrefOf} />
          <PrevNext prev={doc.prev} next={doc.next} hrefOf={hrefOf} />
        </footer>
      </article>

      {flow === "stage" && dims && stageFig ? (
        <aside className="gl-stage" aria-label="The figure for this section" style={{ top: dims.nav, height: band }}>
          <div className="gl-stage__in" key={stageFig.id ?? `s${step}`}>
            {stageFig.id && STAGE_FIGS[stageFig.id] ? (
              (() => {
                const Fig = STAGE_FIGS[stageFig.id];
                return <Fig />;
              })()
            ) : (
              <p className="gl-stage__placard">
                <span>{step >= 0 ? two(step + 1) : "00"}</span>
                {step >= 0 ? doc.sections[step]?.text : doc.page.title}
              </p>
            )}
            {stageFig.cap ? <div className="mk-cap gl-stage__cap" dangerouslySetInnerHTML={{ __html: stageFig.cap }} /> : null}
          </div>
        </aside>
      ) : null}

      {isle}
    </div>
  );
}
