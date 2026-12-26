"use client";

/**
 * The 1981 home: the stairwell.
 *
 * Star tiled its windows and never overlapped them. Here the tiles are the
 * treads of a square stair cut into the desktop: the name is the desk itself,
 * the seven records are landings going down clockwise, and Work is the floor.
 * Seen from straight above it is a flat gray screen; the moment the pointer
 * moves, it has been a solid all along.
 *
 * The picture is one WebGL canvas (well.ts) over solids that heerich builds
 * (well-solids.ts). On top of it lie real links and buttons, one to each
 * landing, moved by the same camera, and the records themselves as real text.
 *
 * Plan: docs/HOME_1981_PLAN.md
 */

import { Pixelify_Sans, Source_Serif_4 } from "next/font/google";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLayoutMode } from "@/contexts/LayoutModeContext";
import { useModules } from "@/contexts/ModuleContext";
import { LINKS, RECORDS, SUBJECT, type RecordId } from "../../terminal/home/home-model";
import { RecordText } from "./RecordText";
import { Well, type ScreenRect } from "./well";
import { KEYS, WORK } from "./well-layout";
import "./home-1981.css";

// the variable faces: Turbopack cannot read the addresses Google gives for single weights
const pixel = Pixelify_Sans({ subsets: ["latin"], display: "swap" });
const print = Source_Serif_4({ subsets: ["latin"], display: "swap" });

const isRecord = (id: string | null): id is RecordId => RECORDS.some((r) => r.id === id);

/** The lids of the site's nav, over this page. */
function readLids() {
  const css = getComputedStyle(document.documentElement);
  const num = (name: string, or: number) => Number.parseFloat(css.getPropertyValue(name)) || or;
  return { top: num("--simple-game-nav-bottom", 72), bottom: num("--eye-lid-bottom", 60) };
}

export function Home1981() {
  const router = useRouter();
  const { setLayoutMode } = useLayoutMode();
  const { open: openModule, openId: moduleOpen } = useModules();

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const well = useRef<Well | null>(null);
  const spots = useRef(new Map<string, HTMLElement>());
  const backRef = useRef<HTMLButtonElement>(null);
  const lastId = useRef<string>(RECORDS[0].id);

  const [open, setOpen] = useState<RecordId | null>(null);
  /** The camera has come to rest in the open room. */
  const [inside, setInside] = useState(false);
  const [ready, setReady] = useState(false);
  /** No WebGL2: the landings lie flat, as an ordinary grid of tiles. */
  const [flat, setFlat] = useState(false);
  const openNow = useRef(open);
  openNow.current = open;

  useEffect(() => {
    setLayoutMode("full-digital");
  }, [setLayoutMode]);

  /* ── the stair ── */
  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const still = globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let alive = true;
    let engine: Well;
    try {
      engine = new Well(
        canvas,
        { chrome: pixel.style.fontFamily, doc: print.style.fontFamily },
        {
          place: (rects: Map<string, ScreenRect>) => {
            for (const [id, r] of rects) {
              const el = spots.current.get(id);
              if (!el) continue;
              // a finger needs more than a key's own height
              const grow = Math.max(0, 40 - r.h) / 2;
              el.style.transform = `translate(${r.x.toFixed(1)}px, ${(r.y - grow).toFixed(1)}px)`;
              el.style.width = `${Math.max(0, r.w).toFixed(1)}px`;
              el.style.height = `${Math.max(0, r.h + 2 * grow).toFixed(1)}px`;
            }
          },
          arrive: (room, clear) => {
            if (clear) {
              // the words keep to the landing they are printed on
              const lids = readLids();
              root.style.setProperty("--sw-head", `${Math.max(lids.top + 6, clear.y + 12).toFixed(0)}px`);
              root.style.setProperty(
                "--sw-foot",
                `${Math.max(lids.bottom + 6, root.clientHeight - clear.y - clear.h + 14).toFixed(0)}px`,
              );
            }
            setInside(room !== null);
          },
          ready: () => setReady(true),
        },
        still,
      );
    } catch {
      setFlat(true);
      return;
    }
    well.current = engine;

    let fitted = "";
    const fit = () => {
      if (!alive) return;
      const r = root.getBoundingClientRect();
      const lids = readLids();
      const key = `${Math.round(r.width)}x${Math.round(r.height)} ${lids.top} ${lids.bottom} ${globalThis.devicePixelRatio}`;
      if (key === fitted || r.width < 40 || r.height < 40) return;
      fitted = key;
      void engine.resize(r.width, r.height, lids);
    };
    let later: ReturnType<typeof globalThis.setTimeout> | undefined;
    const refit = () => {
      globalThis.clearTimeout(later);
      later = globalThis.setTimeout(fit, 140);
    };
    const faces = Promise.all([
      document.fonts.load(`600 20px ${pixel.style.fontFamily}`),
      document.fonts.load(`500 20px ${pixel.style.fontFamily}`),
      document.fonts.load(`400 16px ${print.style.fontFamily}`),
    ]).catch(() => undefined);
    // the print needs its faces; if they are slow, it is set in what there is
    void Promise.race([faces, new Promise((r) => globalThis.setTimeout(r, 1500))]).then(fit);
    // the nav measures its lids a moment after the page mounts
    const settle = globalThis.setTimeout(refit, 500);
    const ro = new ResizeObserver(refit);
    ro.observe(root);
    const lost = (e: Event) => {
      e.preventDefault();
      if (alive) setFlat(true);
    };
    canvas.addEventListener("webglcontextlost", lost);
    const seen = () => {
      if (!document.hidden) engine.wake();
    };
    document.addEventListener("visibilitychange", seen);
    return () => {
      alive = false;
      well.current = null;
      globalThis.clearTimeout(settle);
      globalThis.clearTimeout(later);
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      document.removeEventListener("visibilitychange", seen);
      engine.destroy();
    };
  }, []);

  /* ── going down, coming up, leaving ── */
  const enter = useCallback((id: RecordId) => {
    lastId.current = id;
    setInside(false);
    setOpen(id);
    well.current?.aim(null);
    well.current?.press(null);
    well.current?.enter(id);
  }, []);

  const close = useCallback(() => {
    setInside(false);
    setOpen(null);
    well.current?.enter(null);
    requestAnimationFrame(() => spots.current.get(lastId.current)?.focus({ preventScroll: true }));
  }, []);

  const step = useCallback(
    (by: number) => {
      const i = RECORDS.findIndex((r) => r.id === openNow.current);
      if (i >= 0) enter(RECORDS[(i + by + RECORDS.length) % RECORDS.length].id);
    },
    [enter],
  );

  useEffect(() => {
    if (open) backRef.current?.focus({ preventScroll: true });
  }, [open]);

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

  /* ── the keys ── */
  useEffect(() => {
    const order: string[] = [...RECORDS.map((r) => r.id), WORK];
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
      else if (by) {
        // the arrows walk the stair: on and down, or back and up
        const at = order.indexOf((document.activeElement as HTMLElement | null)?.dataset.spot ?? "");
        const next = at < 0 ? order.indexOf(lastId.current) : Math.max(0, Math.min(order.length - 1, at + by));
        spots.current.get(order[next])?.focus({ preventScroll: true });
      } else return;
      e.preventDefault();
    };
    globalThis.addEventListener("keydown", onKey);
    return () => globalThis.removeEventListener("keydown", onKey);
  }, [close, enter, moduleOpen, step]);

  /* ── what every landing and key shares ── */
  const spot = useMemo(() => {
    const made = new Map<string, Record<string, unknown>>();
    return (id: string) => {
      const had = made.get(id);
      if (had) return had;
      const props = {
        "data-spot": id,
        ref: (el: HTMLElement | null) => {
          if (el) spots.current.set(id, el);
          else spots.current.delete(id);
        },
        onPointerEnter: () => well.current?.aim(id),
        onPointerLeave: () => {
          well.current?.press(null);
          const held = (document.activeElement as HTMLElement | null)?.matches(":focus-visible")
            ? (document.activeElement as HTMLElement).dataset.spot
            : undefined;
          well.current?.aim(held ?? null);
        },
        onPointerDown: () => well.current?.press(id),
        onPointerUp: () => well.current?.press(null),
        onPointerCancel: () => well.current?.press(null),
        onFocus: () => {
          if (isRecord(id)) lastId.current = id;
          well.current?.aim(id);
        },
        onBlur: () => {
          well.current?.press(null);
          well.current?.aim(null);
        },
      };
      made.set(id, props);
      return props;
    };
  }, []);

  const work = LINKS.find((l) => l.id === WORK);
  const at = RECORDS.findIndex((r) => r.id === open);

  return (
    <div
      id="home-1981"
      ref={rootRef}
      className={`sw ${print.className}`}
      style={{ "--sw-chrome": pixel.style.fontFamily, "--sw-print": print.style.fontFamily } as React.CSSProperties}
      data-ready={ready || undefined}
      data-flat={flat || undefined}
      data-room={open ?? undefined}
      onPointerMove={(e) => {
        const r = rootRef.current?.getBoundingClientRect();
        if (r) well.current?.point({ x: e.clientX - r.left, y: e.clientY - r.top });
      }}
      onPointerLeave={() => well.current?.point(null)}
    >
      {flat ? null : <canvas ref={canvasRef} className="sw-canvas" aria-hidden />}

      <div className="sw-spots" inert={open !== null}>
        <h1 className="sw-unseen">{SUBJECT.name}</h1>
        <p className="sw-unseen">
          {SUBJECT.role}. {SUBJECT.place}. {SUBJECT.framing}
        </p>
        <nav aria-label="Pages">
          {work?.href ? (
            <a
              {...spot(WORK)}
              href={work.href}
              className="sw-spot"
              onClick={(e) => {
                if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
                e.preventDefault();
                leave(WORK);
              }}
            >
              <span>Work</span>
            </a>
          ) : null}
          {KEYS.map((l) =>
            l.href ? (
              <a
                key={l.id}
                {...spot(l.id)}
                href={l.href}
                className="sw-spot"
                onClick={(e) => {
                  if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
                  e.preventDefault();
                  leave(l.id);
                }}
              >
                <span>{l.label}</span>
              </a>
            ) : (
              <button key={l.id} type="button" {...spot(l.id)} className="sw-spot" onClick={() => leave(l.id)}>
                <span>{l.label}</span>
              </button>
            ),
          )}
        </nav>
        <ol aria-label="Records">
          {RECORDS.map((r) => (
            <li key={r.id}>
              <button type="button" {...spot(r.id)} className="sw-spot" onClick={() => enter(r.id)}>
                <span>
                  {r.no} {r.label}: {r.sub}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      {RECORDS.map((r, i) => {
        const shown = open === r.id;
        return (
          <article
            key={r.id}
            id={r.id === "about" ? "about" : undefined}
            className="sw-room"
            aria-label={r.label}
            data-shown={shown || undefined}
            data-inside={(shown && inside) || undefined}
            inert={!shown}
          >
            <header>
              <h2>
                <span>{r.no}</span> {r.label}
              </h2>
              <div className="sw-keys">
                <button type="button" aria-label={`Back to ${RECORDS[(i + 6) % 7].label}`} onClick={() => step(-1)}>
                  <i data-way="back" />
                </button>
                <button type="button" aria-label={`On to ${RECORDS[(i + 1) % 7].label}`} onClick={() => step(1)}>
                  <i data-way="on" />
                </button>
                <button ref={shown ? backRef : undefined} type="button" onClick={close}>
                  Close
                </button>
              </div>
            </header>
            <div className="sw-text">
              <RecordText id={r.id} />
            </div>
          </article>
        );
      })}
      <p className="sw-unseen" aria-live="polite">
        {open ? `${RECORDS[at].label} is open` : ""}
      </p>
    </div>
  );
}

export default Home1981;
