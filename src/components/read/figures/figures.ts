"use client";

/**
 * Inside the eye, a figure is drawn when it reaches the eye's middle, the line
 * both rims mark: its line runs from dot to dot, its rows arrive one after the
 * other, its numbers count up. Once per figure, per visit. Figures above that
 * line when the page opens are left as they are, and nothing moves for a
 * reader who asks for less motion. The text itself is never rewritten (the
 * lesson engine holds ranges in it): a count runs in an aria-hidden copy laid
 * over the number.
 */

import { useEffect } from "react";
import { midLine } from "@/components/read/eye/util";

const COUNT_MS = 900;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

function count(el: HTMLElement) {
  const to = Number(el.dataset.count);
  if (!Number.isFinite(to) || to < 2) return;
  const suffix = el.dataset.suffix ?? "";
  const over = document.createElement("span");
  over.className = "rf-count";
  over.setAttribute("aria-hidden", "true");
  over.style.color = getComputedStyle(el).color;
  el.dataset.counting = "";
  el.appendChild(over);
  const t0 = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - t0) / COUNT_MS);
    over.textContent = `${Math.round(to * easeOut(t))}${suffix}`;
    if (t < 1) requestAnimationFrame(step);
    else {
      over.remove();
      delete el.dataset.counting;
    }
  };
  requestAnimationFrame(step);
}

export function useFigures(key: string) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const line = midLine();
    const waiting = Array.from(document.querySelectorAll<HTMLElement>("[data-rr] .rf")).filter(
      (f) => f.getBoundingClientRect().top > line,
    );
    if (!waiting.length) return;
    for (const f of waiting) f.dataset.rf = "armed";

    let raf = 0;
    const check = () => {
      raf = 0;
      // a little below the middle, so the drawing is under way as the figure arrives there
      const at = midLine() + window.innerHeight * 0.12;
      for (const f of waiting) {
        if (f.dataset.rf !== "armed" || f.getBoundingClientRect().top > at) continue;
        f.dataset.rf = "seen";
        f.querySelectorAll<HTMLElement>("[data-count]").forEach((el, i) => window.setTimeout(() => count(el), i * 90));
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
      for (const f of waiting) delete f.dataset.rf;
    };
  }, [key]);
}
