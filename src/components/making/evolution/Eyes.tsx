"use client";

/**
 * The site's four eyes in one row of time, each at work. The first two run from
 * their own code: the mouse pointer of 7a4b2ef and the pixel eye of 93c0c24, at
 * the size they had. The shader eye (c8bc74f) and the 3D eye (b4fc797) are the
 * old versions running, recorded: frames of each looking from one side to the
 * other, picked by where the pointer is. A press blinks all four, and the lids
 * of this page with them.
 */

import { useEffect, useRef, useState } from "react";
import { EyeMark } from "./figures";

interface Look {
  /** -1 at the left of the eye's reach, 1 at the right. */
  u: number;
  angle: number;
  far: number;
}
const REST: Look = { u: 0, angle: 0, far: 0 };

/** 93c0c24, navigation.tsx: 52px wide, 13 squares by 9, one flat colour, and three pixels in an L for the pupil. */
const OVAL = [4, 2, 1, 0, 0, 0, 1, 2, 4];
const PX = 4;

function PixelEye({ look, shut }: { look: Look; shut: boolean }) {
  const go = Math.min(look.far / 8, PX * 2.5);
  return (
    <svg className="ev-pixel" viewBox="0 0 13 9" width={13 * PX} height={9 * PX} shapeRendering="crispEdges" aria-hidden="true">
      {OVAL.map((inset, y) => (shut && Math.abs(y - 4) > 0 ? null : <rect key={y} x={inset} y={y} width={13 - inset * 2} height={1} />))}
      {shut ? null : <path d="M0 0h2v1h-1v1h-1z" style={{ transform: `translate(${5.5 + (Math.cos(look.angle) * go) / PX}px, ${3.5 + (Math.sin(look.angle) * go) / PX}px)` }} />}
    </svg>
  );
}

/** Eight frames from looking left to looking right, then half shut and shut. */
const LOOKS = 8;
const FRAMES = 10;

function Recorded({ src, look, lid, alt }: { src: string; look: Look; lid: 0 | 1 | 2; alt: string }) {
  const f = lid ? LOOKS + lid - 1 : Math.round(((look.u + 1) / 2) * (LOOKS - 1));
  return <span className="ev-tape" role="img" aria-label={alt} style={{ backgroundImage: `url(${src})`, backgroundPositionX: `${(f / (FRAMES - 1)) * 100}%` }} />;
}

const EYES = [
  { key: "cursor", when: "July 2025", what: "The mouse pointer, 40 pixels wide" },
  { key: "pixel", when: "December 2025", what: "In the header, 52 pixels wide" },
  { key: "shader", when: "September 2026", what: "Painted by a shader, the full screen" },
  { key: "real", when: "October 2026", what: "A 3D eye, the full screen" },
] as const;

export function Eyes() {
  const root = useRef<HTMLDivElement>(null);
  const [looks, setLooks] = useState<Look[]>(EYES.map(() => REST));
  const [lid, setLid] = useState<0 | 1 | 2>(0);
  const [seen, setSeen] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // they look at the pointer wherever it is on the page, but only while they can be seen
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let raf = 0;
    const follow = (e: PointerEvent) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        setLooks(
          [...el.querySelectorAll<HTMLElement>("[data-eye]")].map((eye) => {
            const r = eye.getBoundingClientRect();
            const dx = e.clientX - (r.left + r.width / 2);
            const dy = e.clientY - (r.top + r.height / 2);
            return { u: Math.max(-1, Math.min(1, dx / Math.max(r.width * 0.6, 160))), angle: Math.atan2(dy, dx), far: Math.hypot(dx, dy) };
          }),
        );
      });
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setSeen(true);
        window[e.isIntersecting ? "addEventListener" : "removeEventListener"]("pointermove", follow as EventListener);
      },
      { rootMargin: "30% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.removeEventListener("pointermove", follow);
      cancelAnimationFrame(raf);
    };
  }, []);

  const blink = () => {
    timers.current.forEach(clearTimeout);
    window.dispatchEvent(new Event("kiruk:blink"));
    setLid(1);
    timers.current = [window.setTimeout(() => setLid(2), 50), window.setTimeout(() => setLid(1), 170), window.setTimeout(() => setLid(0), 230)];
  };

  return (
    <div className="rf ev ev-eyes" data-rr-skip ref={root} onClick={blink}>
      {EYES.map((e, i) => (
        <figure key={e.key} data-eye={e.key}>
          <div>
            {e.key === "cursor" ? <EyeMark angle={looks[i].far ? looks[i].angle : null} shut={lid > 0} /> : null}
            {e.key === "pixel" ? <PixelEye look={looks[i]} shut={lid > 0} /> : null}
            {seen && e.key === "shader" ? <Recorded src="/making/evolution/c8bc74f-gaze.webp" look={looks[i]} lid={lid} alt="A flat green eye with a page reflected in it, looking at your pointer" /> : null}
            {seen && e.key === "real" ? <Recorded src="/making/evolution/b4fc797-gaze.webp" look={looks[i]} lid={lid} alt="A lifelike eye with lashes on a green tube, looking at your pointer" /> : null}
          </div>
          <figcaption>
            <b>{e.when}</b> {e.what}
          </figcaption>
        </figure>
      ))}
      <button type="button" className="ev-eyes__blink">Blink</button>
    </div>
  );
}
