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
  /** 0…1 through the page's text. */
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
      // done when the last of the text reaches the reading line: what follows the text is not reading
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const body = document.querySelector("[data-rr-body]")?.getBoundingClientRect();
      const last = body ? Math.min(max, window.scrollY + body.bottom - line) : max;
      const page = last > 0 ? Math.min(1, window.scrollY / last) : 0;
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

/**
 * Counts the times the page's blocks are replaced by new ones. An essay sets
 * its text again when the visitor's era arrives (any but the server's), and
 * whatever was held of the old blocks, a range or a mark, is then held of nothing.
 */
export function useTextVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const gl = document.querySelector("[data-rr]");
    if (!gl) return;
    const ends = () => {
      const root = document.querySelector("[data-rr-body] > div");
      return [root?.firstElementChild, root?.lastElementChild];
    };
    let was = ends();
    const mo = new MutationObserver(() => {
      const now = ends();
      if (now[0] === was[0] && now[1] === was[1]) return;
      was = now;
      setVersion((v) => v + 1);
    });
    mo.observe(gl, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  return version;
}

export interface Word {
  node: Text;
  start: number;
  end: number;
  /** Its offset in the string handed to the voice. */
  at: number;
  text: string;
}

/** The words of a block, in order: what the voice reads, and what a phrase is looked for in. */
export function wordsOf(block: Element): Word[] {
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

/** The blocks whose words are read. Everything else is looked at. */
export const SPOKEN = /^(P|UL|OL|H2|H3|H4|BLOCKQUOTE)$/;

/** The era the page is drawn in, for the poster a page without a picture shows. */
export function useEra(): string {
  const [era, setEra] = useState("1970");
  useEffect(() => {
    const read = () => setEra(document.querySelector("[data-era-surface]")?.getAttribute("data-era-surface") ?? document.body.dataset.era ?? "1970");
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["data-era-surface", "data-era"] });
    return () => mo.disconnect();
  }, []);
  return era;
}

/** The window width from which the rims at the two sides clear the text column. Narrower, the rim is the upper lid (LidRim.tsx). */
export const RIMS_FROM = 1380;
