"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A real recording on a case page: silent, looping, inline. It plays only
 * while it is on screen, and not at all for someone who asked for less
 * motion; they get the poster and the browser's own controls instead.
 * The pause button is always there, because a loop this long needs one.
 */
export function Clip({
  src,
  poster,
  width,
  height,
  label,
  children,
}: {
  src: string;
  poster: string;
  width: string;
  height: string;
  /** What the recording shows, for anyone who cannot see it. */
  label: string;
  children?: ReactNode;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [still, setStill] = useState(false);
  const [paused, setPaused] = useState(false);
  const held = useRef(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setStill(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (still) {
      el.pause();
      return;
    }
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !held.current) void el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.25 },
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, [still]);

  const toggle = () => {
    const el = video.current;
    if (!el) return;
    if (el.paused) {
      held.current = false;
      void el.play().catch(() => {});
    } else {
      held.current = true;
      el.pause();
    }
  };

  return (
    <figure className="wm-clip">
      <div className="wm-clip__frame" style={{ aspectRatio: `${width} / ${height}` }}>
        <video
          ref={video}
          src={src}
          poster={poster}
          width={Number(width)}
          height={Number(height)}
          muted
          loop
          playsInline
          preload="none"
          controls={still}
          aria-label={label}
          onPlay={() => setPaused(false)}
          onPause={() => setPaused(true)}
        />
        {still ? null : (
          <button type="button" className="wm-clip__toggle" onClick={toggle} aria-label={paused ? `Play: ${label}` : `Pause: ${label}`}>
            {paused ? "Play" : "Pause"}
          </button>
        )}
      </div>
      {children ? <figcaption className="wm-cap">{children}</figcaption> : null}
    </figure>
  );
}
