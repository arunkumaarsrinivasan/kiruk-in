"use client";

/**
 * The 1981 home: the desktop, built.
 *
 * The Star's screen was a picture of a desk. Here it is the desk: every
 * document, folder, basket and drawer stands on it as a solid made of blocks,
 * and the whole of it is put up from nothing, block by block, in front of you.
 * Open a thing and its own blocks fly up to become its window, leaving the
 * hollow outline a Star leaves on its desktop. Click the ground to set a block
 * of your own; hold on a block to break it, and the builder walks over and
 * puts it back.
 *
 * The picture is one WebGL canvas (block-desk.ts) over solids that heerich
 * makes (desk.ts, things.ts). Over it lie real links, buttons and text.
 *
 * Plan: docs/HOME_1981_PLAN.md
 */

import { Pixelify_Sans, Source_Serif_4 } from "next/font/google";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLayoutMode } from "@/contexts/LayoutModeContext";
import { useModules } from "@/contexts/ModuleContext";
import { LINKS, RECORDS, SUBJECT, type RecordId } from "../../terminal/home/home-model";
import { BlockDesk, type Edit, type ScreenRect } from "./block-desk";
import { MAT, type Mat } from "./blocks";
import { RecordText } from "./RecordText";
import "./home-1981.css";

// the variable faces: Turbopack cannot read the addresses Google gives for single weights
const pixel = Pixelify_Sans({ subsets: ["latin"], display: "swap" });
const print = Source_Serif_4({ subsets: ["latin"], display: "swap" });

type Kind = "wide" | "tall";

const STUFF: { m: Mat; name: string }[] = [
  { m: MAT.paper, name: "White" },
  { m: MAT.gray, name: "Gray" },
  { m: MAT.ink, name: "Ink" },
  { m: MAT.brick, name: "Brick" },
  { m: MAT.hatch, name: "Hatch" },
  { m: MAT.grid, name: "Grid" },
];

/** The lids of the site's nav, over this page. */
function readLids() {
  const css = getComputedStyle(document.documentElement);
  const num = (name: string, or: number) => Number.parseFloat(css.getPropertyValue(name)) || or;
  return { top: num("--simple-game-nav-bottom", 72), bottom: num("--eye-lid-bottom", 60) };
}

const store = (kind: Kind) => `kiruk-1981-blocks-${kind}`;
function kept(kind: Kind): Edit[] {
  try {
    const got: unknown = JSON.parse(localStorage.getItem(store(kind)) ?? "[]");
    return Array.isArray(got) ? got.filter((e): e is Edit => Array.isArray(e) && e.length === 4 && e.every(Number.isInteger)) : [];
  } catch {
    return [];
  }
}

/** Words with their numbers in the print face: the pixel face's 2, 5 and 8 look alike. */
function Figures({ children }: { children: string }) {
  return children.split(/(\d+)/).map((run, i) => (i % 2 ? <b key={`${i}-${run}`}>{run}</b> : run));
}

/** A block as the rack shows it. */
function Swatch({ m }: { m: Mat }) {
  const top = m === MAT.ink ? "#2536a8" : m === MAT.gray ? "#b0bbf0" : "#e9edff";
  const left = m === MAT.ink ? "#0d1a66" : m === MAT.gray ? "#6474d6" : "#e9edff";
  const right = m === MAT.ink ? "#0d1a66" : m === MAT.gray ? "#2536a8" : "#b0bbf0";
  const lines =
    m === MAT.brick
      ? "M2 15 16 22M2 20.500 16 27.500M9 12.500V18M5 19V22M12 22.500V25.500M16 22 30 15M16 27.500 30 20.500M23 12.500V18M20 25.500V22.500"
      : m === MAT.hatch
        ? "M2 13 8 12M2 19 14 15M3 25 16 20M9 29 16 26M16 21 24 12M16 28 30 13M22 29 30 20"
        : m === MAT.grid
          ? "M6.700 11.300V28.300M11.300 13.700V30.700M2 14.700 16 21.700M2 20.300 16 27.300M20.700 13.700V30.700M25.300 11.300V28.300M30 14.700 16 21.700M30 20.300 16 27.300M6.700 6.700 20.700 13.700M11.300 4.300 25.300 11.300M25.300 6.700 11.300 13.700M20.700 4.300 6.700 11.300"
          : "";
  return (
    <svg viewBox="0 0 32 35" width="32" height="35" aria-hidden>
      <path d="M16 2 30 9 16 16 2 9Z" fill={top} />
      <path d="M2 9 16 16V33L2 26Z" fill={left} />
      <path d="M30 9 16 16V33L30 26Z" fill={right} />
      <path d={lines} fill="none" stroke="#2536a8" />
      <path d="M16 2 30 9V26L16 33 2 26V9ZM2 9 16 16 30 9M16 16V33" fill="none" stroke="#0d1a66" strokeWidth="1.600" strokeLinejoin="round" />
    </svg>
  );
}

export function Home1981() {
  const router = useRouter();
  const { setLayoutMode } = useLayoutMode();
  const { open: openModule, openId: moduleOpen } = useModules();

  const rootRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const engine = useRef<BlockDesk | null>(null);
  const spots = useRef(new Map<string, HTMLElement>());
  const backRef = useRef<HTMLButtonElement>(null);
  const lastId = useRef<string>(RECORDS[0].id);
  const hand = useRef<{ x: number; y: number; moved: boolean; spot: boolean } | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const quiet = useRef(false);

  const [kind, setKind] = useState<Kind | null>(null);
  const [open, setOpen] = useState<RecordId | null>(null);
  /** Where the open window stands, and whether its blocks have all arrived. */
  const [frame, setFrame] = useState<{ id: string; rect: ScreenRect; up: boolean } | null>(null);
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);
  /** No WebGL2: the things lie flat, as an ordinary grid of icons. */
  const [flat, setFlat] = useState(false);
  const [over, setOver] = useState<string | null>(null);
  const [stuff, setStuff] = useState<Mat>(MAT.paper);
  const [mine, setMine] = useState(0);
  const openNow = useRef(open);
  openNow.current = open;
  const stuffNow = useRef(stuff);
  stuffNow.current = stuff;

  useEffect(() => {
    setLayoutMode("full-digital");
  }, [setLayoutMode]);

  /* ── which desk fits this window ── */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const read = () => {
      const { width, height } = root.getBoundingClientRect();
      if (width > 40 && height > 40) setKind(width > 860 && width > height * 0.98 ? "wide" : width > height * 1.4 ? "wide" : "tall");
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(root);
    return () => ro.disconnect();
  }, []);

  /* ── the desk ── */
  useEffect(() => {
    const root = rootRef.current;
    const host = hostRef.current;
    if (!root || !host || !kind || flat) return;
    const still = globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const canvas = document.createElement("canvas");
    host.append(canvas);
    let alive = true;
    let desk: BlockDesk | null = null;
    const lost = (e: Event) => {
      e.preventDefault();
      if (alive) setFlat(true);
    };
    let fitted = "";
    const fit = () => {
      if (!alive || !desk) return;
      const r = root.getBoundingClientRect();
      const lids = readLids();
      const key = `${Math.round(r.width)}x${Math.round(r.height)} ${lids.top} ${lids.bottom} ${globalThis.devicePixelRatio}`;
      if (key === fitted || r.width < 40 || r.height < 40) return;
      fitted = key;
      root.style.setProperty("--top", `${lids.top}px`);
      root.style.setProperty("--foot", `${lids.bottom}px`);
      desk.resize(r.width, r.height, lids);
    };
    let later: ReturnType<typeof globalThis.setTimeout> | undefined;
    const refit = () => {
      globalThis.clearTimeout(later);
      later = globalThis.setTimeout(fit, 120);
    };
    const start = () => {
      if (!alive) return;
      const before = sessionStorage.getItem("kiruk-1981-seen") === "1";
      const edits = kept(kind);
      setMine(edits.length);
      try {
        desk = new BlockDesk(
          canvas,
          pixel.style.fontFamily,
          print.style.fontFamily,
          {
            place: (rects) => {
              for (const [id, r] of rects) {
                const el = spots.current.get(id);
                if (!el) continue;
                el.style.transform = `translate(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px)`;
                el.style.width = `${r.w.toFixed(1)}px`;
                el.style.height = `${r.h.toFixed(1)}px`;
              }
            },
            over: (id) => {
              for (const [key, el] of spots.current) el.toggleAttribute("data-lit", key === id);
              setOver(id);
            },
            window: (id, rect, up) => setFrame({ id, rect, up }),
            built: (list) => {
              setMine(list.length);
              try {
                localStorage.setItem(store(kind), JSON.stringify(list));
              } catch {
                // private windows may refuse; the blocks last as long as the page
              }
            },
            ready: (dot) => {
              root.style.setProperty("--dot", `${dot.toFixed(3)}px`);
              setReady(true);
            },
            done: () => {
              sessionStorage.setItem("kiruk-1981-seen", "1");
              setDone(true);
            },
            fail: () => setFlat(true),
          },
          still,
          kind,
          edits,
          before,
        );
      } catch {
        setFlat(true);
        return;
      }
      desk.stuff = stuffNow.current;
      engine.current = desk;
      if (still) setDone(true);
      fit();
      if (openNow.current) desk.enter(openNow.current);
    };
    // the names need their face; if it is slow, they are set in what there is
    const faces = Promise.all([pixel, print].map((f) => document.fonts.load(`600 20px ${f.style.fontFamily}`))).catch(() => undefined);
    void Promise.race([faces, new Promise((r) => globalThis.setTimeout(r, 1200))]).then(start);
    // the nav measures its lids a moment after the page mounts
    const settle = globalThis.setTimeout(refit, 450);
    const ro = new ResizeObserver(refit);
    ro.observe(root);
    canvas.addEventListener("webglcontextlost", lost);
    const seen = () => {
      if (!document.hidden) desk?.wake();
    };
    document.addEventListener("visibilitychange", seen);
    const wheel = (e: WheelEvent) => {
      if (openNow.current || (e.target as HTMLElement).closest?.(".bk-rack")) return;
      e.preventDefault();
      const r = root.getBoundingClientRect();
      desk?.near(Math.exp(-e.deltaY * 0.0014), e.clientX - r.left, e.clientY - r.top);
    };
    root.addEventListener("wheel", wheel, { passive: false });
    return () => {
      alive = false;
      engine.current = null;
      globalThis.clearTimeout(settle);
      globalThis.clearTimeout(later);
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      document.removeEventListener("visibilitychange", seen);
      root.removeEventListener("wheel", wheel);
      desk?.destroy();
      canvas.remove();
      setReady(false);
      setDone(false);
    };
  }, [kind, flat]);

  /* ── opening, closing, leaving ── */
  const enter = useCallback((id: RecordId) => {
    lastId.current = id;
    setOpen(id);
    engine.current?.enter(id);
  }, []);

  const close = useCallback(() => {
    setOpen(null);
    setFrame(null);
    engine.current?.enter(null);
    requestAnimationFrame(() => spots.current.get(lastId.current)?.focus({ preventScroll: true }));
  }, []);

  const step = useCallback(
    (by: number) => {
      const i = RECORDS.findIndex((r) => r.id === openNow.current);
      if (i >= 0) enter(RECORDS[(i + by + RECORDS.length) % RECORDS.length].id);
    },
    [enter],
  );

  // a window takes the keys once it stands: until then it is not there to take them
  const up = open !== null && (flat || (frame?.id === open && frame.up));
  useEffect(() => {
    if (up) backRef.current?.focus({ preventScroll: true });
  }, [up, open]);

  const leave = useCallback(
    (id: string) => {
      const link = LINKS.find((l) => l.id === id);
      if (!link) return;
      if (link.href) {
        router.push(link.href);
        return;
      }
      const r = spots.current.get(id)?.getBoundingClientRect();
      openModule(id === "era" ? "era-story" : "eras", r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined);
    },
    [openModule, router],
  );

  // The nav's About link, a cold load of /#about, and the hash changing here all open About.
  useEffect(() => {
    const fromHash = () => {
      if (globalThis.location.hash === "#about") enter("about");
    };
    fromHash();
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.('a[href$="#about"]')) enter("about");
    };
    document.addEventListener("click", onClick);
    globalThis.addEventListener("hashchange", fromHash);
    return () => {
      document.removeEventListener("click", onClick);
      globalThis.removeEventListener("hashchange", fromHash);
    };
  }, [enter]);

  /* ── the hand: point, set, hold to break, drag to turn, pinch to come near ── */
  useEffect(() => {
    const at = (e: PointerEvent) => {
      const r = rootRef.current?.getBoundingClientRect();
      return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) };
    };
    const move = (e: PointerEvent) => {
      const h = hand.current;
      const known = fingers.current.get(e.pointerId);
      if (known && fingers.current.size === 2) {
        const [other] = [...fingers.current].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
        const was = Math.hypot(known.x - other.x, known.y - other.y);
        const p = at(e);
        fingers.current.set(e.pointerId, p);
        const now = Math.hypot(p.x - other.x, p.y - other.y);
        if (was > 8) engine.current?.near(now / was, (p.x + other.x) / 2, (p.y + other.y) / 2);
        if (h) h.moved = true;
        engine.current?.cancel();
        return;
      }
      if (!h) return;
      const p = at(e);
      if (known) fingers.current.set(e.pointerId, p);
      if (!h.moved && Math.hypot(p.x - h.x, p.y - h.y) < (e.pointerType === "mouse" ? 5 : 10)) return;
      if (!h.moved) {
        h.moved = true;
        engine.current?.cancel();
        engine.current?.point(null);
      }
      engine.current?.turn(p.x - h.x, p.y - h.y);
      h.x = p.x;
      h.y = p.y;
    };
    const up = (e: PointerEvent) => {
      fingers.current.delete(e.pointerId);
      const h = hand.current;
      if (!h || fingers.current.size) return;
      hand.current = null;
      const held = engine.current?.up() ?? false;
      if (h.moved || held) {
        // the click that follows was part of a turn or a break
        quiet.current = true;
        globalThis.setTimeout(() => {
          quiet.current = false;
        }, 60);
      } else if (!h.spot && e.type === "pointerup") engine.current?.build();
      if (e.pointerType !== "mouse") engine.current?.point(null);
      else engine.current?.point(at(e));
    };
    globalThis.addEventListener("pointermove", move);
    globalThis.addEventListener("pointerup", up);
    globalThis.addEventListener("pointercancel", up);
    return () => {
      globalThis.removeEventListener("pointermove", move);
      globalThis.removeEventListener("pointerup", up);
      globalThis.removeEventListener("pointercancel", up);
    };
  }, []);

  /* ── the keys ── */
  useEffect(() => {
    const order: string[] = [...RECORDS.map((r) => r.id), ...LINKS.map((l) => l.id)];
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || moduleOpen) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (t && t !== document.body && !rootRef.current?.contains(t)) return;
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      const digit = /^[1-7]$/.test(e.key) ? RECORDS[Number(e.key) - 1] : undefined;
      if (openNow.current) {
        if (e.key === "Escape") close();
        else if (e.key === "ArrowRight") step(1);
        else if (e.key === "ArrowLeft") step(-1);
        else if (digit) enter(digit.id);
        else return;
      } else if (digit) enter(digit.id);
      else if (e.key === "Escape") engine.current?.level();
      else if (by) {
        const i = order.indexOf((document.activeElement as HTMLElement | null)?.dataset.spot ?? "");
        const next = i < 0 ? order.indexOf(lastId.current) : (i + by + order.length) % order.length;
        spots.current.get(order[next])?.focus({ preventScroll: true });
      } else return;
      e.preventDefault();
    };
    globalThis.addEventListener("keydown", onKey);
    return () => globalThis.removeEventListener("keydown", onKey);
  }, [close, enter, moduleOpen, step]);

  /* ── what every thing on the desk shares ── */
  const spot = useMemo(() => {
    const made = new Map<string, Record<string, unknown>>();
    return (id: string) => {
      const had = made.get(id);
      if (had) return had;
      const props = {
        "data-spot": id,
        draggable: false,
        ref: (el: HTMLElement | null) => {
          if (el) spots.current.set(id, el);
          else spots.current.delete(id);
        },
        onFocus: (e: React.FocusEvent<HTMLElement>) => {
          lastId.current = id;
          if (e.currentTarget.matches(":focus-visible")) engine.current?.aim(id);
        },
        onBlur: () => engine.current?.aim(null),
      };
      made.set(id, props);
      return props;
    };
  }, []);

  const at = RECORDS.findIndex((r) => r.id === open);
  const pointed = RECORDS.find((r) => r.id === over);
  const link = LINKS.find((l) => l.id === over);
  const says = pointed
    ? `${pointed.no}  ${pointed.label}: ${pointed.preview[0]}`
    : link
      ? link.id === "work"
        ? "Work: every project, a drawer to each"
        : link.label
      : `${SUBJECT.role}. ${SUBJECT.place.split(" - ")[0]}`;

  return (
    <div
      id="home-1981"
      ref={rootRef}
      className={`bk ${print.className}`}
      style={{ "--bk-chrome": pixel.style.fontFamily, "--bk-print": print.style.fontFamily } as React.CSSProperties}
      data-ready={ready || undefined}
      data-done={done || undefined}
      data-flat={flat || undefined}
      data-kind={kind ?? undefined}
      data-open={open ?? undefined}
      onPointerMove={(e) => {
        if (hand.current || (e.target as HTMLElement).closest(".bk-rack, .bk-window")) return;
        const r = rootRef.current?.getBoundingClientRect();
        if (r && e.pointerType === "mouse") engine.current?.point({ x: e.clientX - r.left, y: e.clientY - r.top });
      }}
      onPointerLeave={() => engine.current?.point(null)}
      onPointerDown={(e) => {
        const el = e.target as HTMLElement;
        if (e.button || el.closest(".bk-rack, .bk-window")) return;
        if (open) return;
        const r = rootRef.current?.getBoundingClientRect();
        const p = { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) };
        fingers.current.set(e.pointerId, p);
        if (fingers.current.size > 1) return;
        engine.current?.hurry();
        engine.current?.point(p);
        hand.current = { ...p, moved: false, spot: el.closest("[data-spot]") !== null || document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-spot]") != null };
        engine.current?.down();
      }}
      onClickCapture={(e) => {
        if (!quiet.current) return;
        quiet.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
      onDragStart={(e) => e.preventDefault()}
      onContextMenu={(e) => {
        // a long press on glass is how a block is broken
        if ((e.nativeEvent as PointerEvent).pointerType === "touch") e.preventDefault();
      }}
    >
      <div ref={hostRef} className="bk-glass" aria-hidden />

      <p className="bk-line" aria-hidden>
        <Figures>{says}</Figures>
      </p>

      <div className="bk-spots" inert={open !== null}>
        <h1 className="bk-unseen">{SUBJECT.name}</h1>
        <p className="bk-unseen">
          {SUBJECT.role}. {SUBJECT.place}. {SUBJECT.framing}
        </p>
        <ol aria-label="Records">
          {RECORDS.map((r) => (
            <li key={r.id}>
              <button type="button" {...spot(r.id)} className="bk-spot" onClick={() => enter(r.id)}>
                <span>
                  <Figures>{`${r.no} ${r.label}: ${r.sub}`}</Figures>
                </span>
              </button>
            </li>
          ))}
        </ol>
        <nav aria-label="Pages">
          {LINKS.map((l) =>
            l.href ? (
              <a
                key={l.id}
                {...spot(l.id)}
                href={l.href}
                className="bk-spot"
                onClick={(e) => {
                  if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
                  e.preventDefault();
                  leave(l.id);
                }}
              >
                <span>{l.label}</span>
              </a>
            ) : (
              <button key={l.id} type="button" {...spot(l.id)} className="bk-spot" onClick={() => leave(l.id)}>
                <span>{l.label}</span>
              </button>
            ),
          )}
        </nav>
      </div>

      {flat ? null : (
        <div className="bk-rack" inert={open !== null || !done}>
          <div role="radiogroup" aria-label="Blocks to build with">
            {STUFF.map((s) => (
              <button
                key={s.name}
                type="button"
                role="radio"
                aria-checked={stuff === s.m}
                aria-label={s.name}
                title={s.name}
                onClick={() => {
                  setStuff(s.m);
                  if (engine.current) engine.current.stuff = s.m;
                }}
              >
                <Swatch m={s.m} />
              </button>
            ))}
          </div>
          {mine ? (
            <button type="button" className="bk-clear" onClick={() => engine.current?.clear()}>
              <Figures>{`Clear ${mine}`}</Figures>
            </button>
          ) : (
            <p>
              <span className="bk-mouse">Click to build.</span>
              <span className="bk-touch">Tap to build.</span> <span>Hold to break.</span> <span>Drag to turn.</span>
            </p>
          )}
        </div>
      )}

      {RECORDS.map((r, i) => {
        const shown = open === r.id;
        const f = frame?.id === r.id ? frame : null;
        return (
          <article
            key={r.id}
            id={r.id === "about" ? "about" : undefined}
            className="bk-window"
            aria-label={r.label}
            data-shown={shown || undefined}
            data-up={(shown && (f?.up || flat)) || undefined}
            inert={!shown}
            style={f ? { left: f.rect.x, top: f.rect.y, width: f.rect.w, height: f.rect.h } : undefined}
          >
            <header>
              <button ref={shown ? backRef : undefined} type="button" onClick={close}>
                Close
              </button>
              <button type="button" aria-label={`Back to ${RECORDS[(i + 6) % 7].label}`} onClick={() => step(-1)}>
                <i data-way="back" />
              </button>
              <button type="button" aria-label={`On to ${RECORDS[(i + 1) % 7].label}`} onClick={() => step(1)}>
                <i data-way="on" />
              </button>
              <h2>
                <span>{r.no}</span> {r.label}
              </h2>
            </header>
            <div className="bk-text">
              <RecordText id={r.id} />
            </div>
          </article>
        );
      })}
      <p className="bk-unseen" aria-live="polite">
        {open ? `${RECORDS[at].label} is open` : ""}
      </p>
    </div>
  );
}

export default Home1981;
