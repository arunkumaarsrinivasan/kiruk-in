"use client";

/** Read, the eye: where the lids are, the reading line between them, and which section the reader is in. */

import { useEffect, useState } from "react";

export const two = (n: number) => String(n).padStart(2, "0");

/** The navbar's bottom edge, read from the live page, so sticky parts sit under it. */
export function navBottom(): number {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--simple-game-nav-bottom");
  return parseFloat(v) || 72;
}

/** The lower lid's top edge, as a height from the bottom of the window. */
export function lidBottom(): number {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--eye-lid-bottom");
  return parseFloat(v) || 0;
}

/** The reading line of the globe directions: halfway between the lids, where both rims carry their mark. */
export const midLine = () => {
  const nav = navBottom();
  return nav + (window.innerHeight - nav - lidBottom()) / 2;
};

export interface Spy {
  /** Index of the section being read, or -1 above the first. */
  active: number;
  /** 0…1 through the active section. */
  within: number;
  /** 0…1 through the whole page. */
  page: number;
}

/** Which section the reader is in: the last heading that has passed a line a third of the way down. */
export function useSpy(ids: string[], lineAt?: () => number): Spy {
  const [spy, setSpy] = useState<Spy>({ active: -1, within: 0, page: 0 });
  const key = ids.join("|");
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const line = lineAt ? lineAt() : navBottom() + window.innerHeight * 0.25;
      const tops = ids.map((id) => document.getElementById(id)?.getBoundingClientRect().top ?? Infinity);
      let active = -1;
      tops.forEach((t, i) => {
        if (t <= line) active = i;
      });
      const end = document.querySelector("[data-rr-end]")?.getBoundingClientRect().top ?? window.innerHeight;
      const from = active >= 0 ? tops[active] : line;
      const to = active >= 0 && active + 1 < tops.length ? tops[active + 1] : end;
      const within = to > from ? Math.min(1, Math.max(0, (line - from) / (to - from))) : 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const page = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      setSpy((s) => (s.active === active && Math.abs(s.within - within) < 0.01 && Math.abs(s.page - page) < 0.005 ? s : { active, within, page }));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      if (raf) cancelAnimationFrame(raf);
    };
    // ids are compared by value through `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return spy;
}
