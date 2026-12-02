"use client";

/**
 * PROTO read-home · Drum. Axis: depth. The same round card file, but it is a
 * real object in space. At rest you look straight down on it and every card
 * is a line. Bring the pointer in and your eye drops: the file tilts and the
 * lines turn out to be cards standing on a floor, pictures on their faces.
 * Drag to spin it, with weight. The card under the pointer rises out of the
 * stack, and the card it is linked to rise part of the way.
 */

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { ReadCursor } from "@/components/read/ReadCursor";
import { arc } from "./Ring";
import { facts, two } from "./shared";
import type { VariantProps } from "./types";
import "./drum.css";

const SHELF_GAP = 1.6;
const KIND_GAP = 0.6;
const START = "/making/loader-eye";
/** How far the eye drops as the pointer moves down the scene, in degrees from straight above. */
const PITCH_MIN = 24;
const PITCH_MAX = 62;
const R_ARC = 452;

export function Drum({ shelves, pages }: VariantProps) {
  const router = useRouter();
  const n = pages.length;
  const [sel, setSel] = useState(() => Math.max(0, pages.findIndex((p) => p.href === START)));
  const [width, setWidth] = useState(640);
  const scene = useRef<HTMLDivElement>(null);
  const wheel = useRef<HTMLDivElement>(null);
  /** The file's pose. It eases toward its target every frame, so nothing snaps; no React state per frame. */
  const pose = useRef({ pitch: 0, spin: 0, toPitch: 0, toSpin: 0, lean: 0, speed: 0, raf: 0 });
  const drag = useRef<{ x: number; moved: number; last: number } | null>(null);

  const { angles, arcs } = useMemo(() => {
    const at: number[] = [];
    let slot = 0;
    pages.forEach((p, i) => {
      const prev = pages[i - 1];
      if (prev) slot += prev.shelf !== p.shelf ? SHELF_GAP : prev.kind !== p.kind ? KIND_GAP : 0;
      at.push(slot);
      slot += 1;
    });
    const step = 360 / (slot + SHELF_GAP);
    const angles = at.map((s) => (s + SHELF_GAP / 2 + 0.5) * step);
    const arcs = shelves.flatMap((s) => {
      const first = pages.findIndex((p) => p.shelf === s.id);
      const last = pages.map((p) => p.shelf).lastIndexOf(s.id);
      if (first < 0) return [];
      const a0 = angles[first] - step / 2;
      const a1 = angles[last] + step / 2;
      return [{ ...s, a0, a1, mid: (a0 + a1) / 2 }];
    });
    return { angles, arcs };
  }, [pages, shelves]);

  const page = pages[sel];
  const linked = useMemo(() => new Set(page.links ?? []), [page]);

  const kick = () => {
    const p = pose.current;
    if (p.raf) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = () => {
      p.toSpin += p.speed;
      p.speed = Math.abs(p.speed) < 0.02 ? 0 : p.speed * 0.94;
      const k = calm ? 1 : 0.16;
      p.pitch += (p.toPitch - p.pitch) * k;
      p.spin += (p.toSpin + p.lean - p.spin) * k;
      wheel.current?.style.setProperty("--pitch", `${p.pitch.toFixed(2)}deg`);
      wheel.current?.style.setProperty("--spin", `${p.spin.toFixed(2)}deg`);
      const moving = p.speed !== 0 || Math.abs(p.toPitch - p.pitch) > 0.03 || Math.abs(p.toSpin + p.lean - p.spin) > 0.03;
      p.raf = moving ? requestAnimationFrame(tick) : 0;
    };
    p.raf = requestAnimationFrame(tick);
  };

  /** Turn the file so a card stands at the right-hand side, where its face is square to the eye. */
  const present = (i: number) => {
    const p = pose.current;
    const want = 90 - angles[i];
    p.speed = 0;
    p.toSpin += ((((want - p.toSpin) % 360) + 540) % 360) - 180;
    kick();
  };

  const step = (dir: 1 | -1) => {
    const i = (sel + dir + n) % n;
    setSel(i);
    present(i);
  };
  const turn = useRef(step);
  turn.current = step;

  // The lettering on the floor keeps its size; a hand with no hover starts with the file already tilted.
  useEffect(() => {
    const el = scene.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth || 640));
    ro.observe(el);
    if (window.matchMedia("(hover: none)").matches) {
      pose.current.toPitch = 52;
      kick();
    }
    let sum = 0;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      sum += e.deltaY;
      if (Math.abs(sum) < 40) return;
      turn.current(sum > 0 ? 1 : -1);
      sum = 0;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      ro.disconnect();
      el.removeEventListener("wheel", onWheel);
      cancelAnimationFrame(pose.current.raf);
      pose.current.raf = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onMove = (e: ReactPointerEvent) => {
    const box = scene.current?.getBoundingClientRect();
    if (!box) return;
    const p = pose.current;
    if (drag.current) {
      const dx = e.clientX - drag.current.last;
      drag.current.last = e.clientX;
      drag.current.moved += Math.abs(dx);
      p.toSpin += dx * 0.32;
      p.speed = dx * 0.32;
    } else if (e.pointerType === "mouse") {
      // the eye drops as the pointer comes down the scene, and leans a little with it
      p.toPitch = PITCH_MIN + (PITCH_MAX - PITCH_MIN) * Math.min(1, Math.max(0, (e.clientY - box.top) / box.height));
      p.lean = ((e.clientX - box.left) / box.width - 0.5) * 12;
    }
    kick();
  };

  const keys = (e: ReactKeyboardEvent) => {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (dir) {
      e.preventDefault();
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      step(dir as 1 | -1);
    } else if (e.key === "Enter" && page.href) router.push(page.href);
  };

  const pictured = pages.filter((p) => p.image);
  const letter = (11.5 * 1000) / width;

  return (
    <div className="read rh dr">
      <ReadCursor />
      <h1 className="rh-vh">Read</h1>

      <div
        ref={scene}
        className="dr-scene"
        tabIndex={0}
        role="group"
        aria-roledescription="card file"
        aria-label={`${n} pages. Arrow keys turn through the cards, Enter opens the one that is out. Drag to spin.`}
        onKeyDown={keys}
        onPointerMove={onMove}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, moved: 0, last: e.clientX };
          pose.current.speed = 0;
        }}
        onPointerUp={() => {
          // let go: the file keeps the speed the hand gave it
          window.setTimeout(() => (drag.current = null), 0);
          kick();
        }}
        onPointerLeave={(e) => {
          drag.current = null;
          if (e.pointerType !== "mouse") return;
          // the pointer is gone: the eye rises back to straight above
          pose.current.toPitch = 0;
          pose.current.lean = 0;
          kick();
        }}
      >
        <div className="dr-cam">
          <div ref={wheel} className="dr-wheel">
            {/* the floor: the spindle, and each shelf's name on the rim */}
            <svg viewBox="0 0 1000 1000" focusable="false" aria-hidden>
              <circle className="dr-hub" cx={500} cy={500} r={255} />
              {arcs.map((s) => {
                const half = Math.max((s.a1 - s.a0) / 2, 40);
                const upright = s.mid < 90 || s.mid > 270;
                return (
                  <g key={s.id} className="rh-ring__shelf" data-on={page.shelf === s.id ? "" : undefined}>
                    <path d={arc(R_ARC, s.a0, s.a1)} />
                    <path className="rh-ring__rail" id={`dr-arc-${s.id}`} d={arc(upright ? R_ARC + 9 : R_ARC + 9 + letter * 0.78, s.mid - half, s.mid + half, upright)} />
                    <text fontSize={letter}>
                      <textPath href={`#dr-arc-${s.id}`} startOffset="50%" textAnchor="middle">
                        {s.title} {s.count}
                      </textPath>
                    </text>
                  </g>
                );
              })}
            </svg>

            {pages.map((p, i) => (
              <span
                key={p.href ?? p.title}
                className="dr-card"
                aria-hidden
                data-on={i === sel ? "" : undefined}
                data-kin={p.shelf === page.shelf ? "" : undefined}
                style={
                  {
                    "--a": angles[i].toFixed(2),
                    "--t": `${p.minutes ? (1.6 + Math.sqrt(p.minutes) * 1.5).toFixed(1) : 2}px`,
                    "--up": i === sel ? 1 : p.href && linked.has(p.href) ? 0.4 : 0,
                  } as CSSProperties
                }
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse" && !drag.current) setSel(i);
                }}
                onClick={() => {
                  if (drag.current && drag.current.moved > 6) return;
                  if (i !== sel) return setSel(i);
                  if (p.href) router.push(p.href);
                }}
              >
                <span className="dr-hit" />
                <span className="dr-face" style={p.image ? { backgroundImage: `url(${p.image})` } : undefined} />
                <span className="dr-edge" />
              </span>
            ))}

            {/* the card in hand, held up over the spindle, always square to the eye */}
            <Link className="dr-show" href={page.href ?? "#"} tabIndex={-1} aria-hidden>
              {pictured.map((p) => (
                <Image key={p.href} src={p.image as string} alt="" fill sizes="16rem" loading="eager" data-on={p === page ? "" : undefined} />
              ))}
              {page.image ? null : <span className="dr-show__n">{page.stat?.value ?? two(sel + 1)}</span>}
            </Link>
          </div>
        </div>
      </div>

      <div className="dr-cap" aria-live="polite">
        <p className="read-label rh-label">
          {two(sel + 1)} / {n} · {page.stat && !page.image ? page.stat.label : page.kind}
        </p>
        <p className="dr-cap__title">{page.href ? <Link href={page.href}>{page.title}</Link> : page.title}</p>
        {page.summary ? <p className="rh-sum">{page.summary}</p> : null}
        <p className="rh-fact">{facts(page, { kind: false }) || "A short page"}</p>
        <div className="dr-keys">
          <button type="button" aria-label="Previous card" onClick={() => step(-1)}>
            ←
          </button>
          <button type="button" aria-label="Next card" onClick={() => step(1)}>
            →
          </button>
        </div>
      </div>
    </div>
  );
}
