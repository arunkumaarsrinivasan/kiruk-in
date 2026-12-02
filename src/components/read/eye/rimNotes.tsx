"use client";

/**
 * Rim notes on the eye (Note.tsx, notes.css). The notes are written inside
 * their paragraphs; this places them:
 *
 * - wide, place "rim": each note (and a link's preview) sits just outside the
 *   right rim at its line's height, following the curve as the page scrolls;
 *   each gloss the same on the left. Never closer than the gutter beside the
 *   text, so a note near the lids does not slide over the column.
 * - wide, place "gutter": left where the CSS hangs them, beside the text.
 * - both: notes that would overlap are stacked; a rim name under a note gives
 *   way to it; in Scroll a note is at full strength while its line is on the
 *   reading line.
 * - narrow: a tap on a note's mark (or on a link to another Read page) unfolds
 *   it under its paragraph; a second tap on the link follows it.
 */

import { useEffect, useState } from "react";
import { midLine } from "./util";

export type Place = "rim" | "gutter";
export type Mark = "digit" | "dot";

interface Geo {
  cx: number;
  R: number;
  /** The globe's centre line, in the window. */
  cy: number;
}

const REM = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

export function useRimNotes({ place, narrow, how, geo, layout }: { place: Place; narrow: boolean; how: string; geo: Geo | null; layout: string }) {
  const [has, setHas] = useState(false);

  useEffect(() => {
    const gl = document.querySelector<HTMLElement>("[data-rr]");
    const body = document.querySelector<HTMLElement>("[data-rr-body]");
    if (!gl || !body) return;
    gl.dataset.rnJs = "";
    const notes = Array.from(body.querySelectorAll<HTMLElement>(".rn-body"));
    const glosses = Array.from(body.querySelectorAll<HTMLElement>(".rg"));
    const tips = Array.from(body.querySelectorAll<HTMLElement>(".mk-ref__tip")).filter((t) => !t.closest(".rn-body"));
    setHas(notes.length + glosses.length + tips.length > 0);
    if (narrow || !geo) {
      for (const el of [...notes, ...glosses, ...tips]) {
        el.style.removeProperty("left");
        el.style.removeProperty("right");
        el.style.removeProperty("--rn-push");
      }
      gl.style.removeProperty("--rn-w");
      gl.style.removeProperty("--rg-w");
      return;
    }

    const rem = REM();
    const gap = 2 * rem;
    const off = 1.6 * rem;
    const vw = document.documentElement.clientWidth;
    const col = body.getBoundingClientRect();
    const { cx, R, cy } = geo;
    // widths are set once per layout, so a note does not re-wrap while it rides the curve
    const rightFrom = place === "rim" ? Math.max(cx + R + off, col.right + gap) : col.right + gap;
    const leftTo = place === "rim" ? Math.min(cx - R - off, col.left - gap) : col.left - gap;
    const wN = Math.max(9 * rem, Math.min((place === "rim" ? 15 : 14) * rem, vw - rightFrom - rem));
    const wG = Math.max(8 * rem, Math.min(11 * rem, leftTo - rem));
    gl.style.setProperty("--rn-w", `${Math.round(wN)}px`);
    gl.style.setProperty("--rg-w", `${Math.round(wG)}px`);

    /** Where the rim is, on each side, at its widest over a note's height (so no line of it crosses the rim), kept out of the column. */
    const rimAt = (top: number, bottom: number, side: 1 | -1) => {
      const y = cy < top ? top : cy > bottom ? bottom : cy;
      const dy = Math.max(-0.94 * R, Math.min(0.94 * R, y - cy));
      const x = cx + side * (Math.sqrt(R * R - dy * dy) + off);
      return side === 1 ? Math.max(x, col.right + gap) : Math.min(x, col.left - gap);
    };

    /** Notes on one side that would overlap are pushed down, in reading order. */
    const stack = (list: HTMLElement[]) => {
      list.forEach((el) => el.style.setProperty("--rn-push", "0px"));
      const boxes = list.map((el) => el.getBoundingClientRect());
      let floor = -Infinity;
      boxes.forEach((r, i) => {
        const push = Math.max(0, floor + 0.75 * rem - r.top);
        if (push) list[i].style.setProperty("--rn-push", `${Math.round(push)}px`);
        floor = r.bottom + push;
      });
    };
    stack(notes);
    stack(glosses);

    const lis = () => Array.from(document.querySelectorAll<HTMLElement>(".gl-arc li, .gl-mark"));
    // a link's preview is up while its link is pointed at or focused (its own fade starts a moment later)
    const shown = (el: HTMLElement) =>
      el.classList.contains("mk-ref__tip") ? Boolean(el.parentElement?.matches(":hover, :focus-visible")) : getComputedStyle(el).visibility === "visible" && Number(getComputedStyle(el).opacity) > 0.05;

    let raf = 0;
    let trail = 0;
    const frame = () => {
      raf = 0;
      // read first, then write
      const line = midLine();
      const right = [...notes, ...tips].map((el) => ({ el, r: el.getBoundingClientRect(), cb: (el.offsetParent as HTMLElement | null)?.getBoundingClientRect() }));
      const left = glosses.map((el) => ({ el, r: el.getBoundingClientRect(), cb: (el.offsetParent as HTMLElement | null)?.getBoundingClientRect() }));
      const on = how === "scroll" ? notes.map((el) => {
        const ref = el.parentElement?.querySelector(".rn-ref")?.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        const top = Math.min(r.top, ref?.top ?? r.top) - 6;
        const bottom = Math.max(r.bottom, ref?.bottom ?? r.bottom) + 6;
        return line >= top && line <= bottom;
      }) : null;
      const gOn = how === "scroll" ? glosses.map((el) => {
        const p = (el.offsetParent as HTMLElement | null)?.getBoundingClientRect();
        return p ? line >= p.top - 6 && line <= p.bottom + 6 : false;
      }) : null;
      const near = [...right, ...left].filter((n) => n.r.bottom > 0 && n.r.top < window.innerHeight && shown(n.el)).map((n) => n.r);
      const pick = document.querySelector(".rn-pick")?.getBoundingClientRect();
      if (pick) near.push(pick);
      const items = lis().map((li) => ({ li, r: li.firstElementChild?.getBoundingClientRect() ?? li.getBoundingClientRect() }));

      if (place === "rim") {
        for (const n of right) if (n.cb) n.el.style.left = `${Math.round(rimAt(n.r.top, n.r.bottom, 1) - n.cb.left)}px`;
        for (const n of left) if (n.cb) n.el.style.right = `${Math.round(n.cb.right - rimAt(n.r.top, n.r.bottom, -1))}px`;
      }
      notes.forEach((el, i) => (on?.[i] ? el.setAttribute("data-on", "") : el.removeAttribute("data-on")));
      glosses.forEach((el, i) => (gOn?.[i] ? el.setAttribute("data-on", "") : el.removeAttribute("data-on")));
      for (const { li, r } of items) {
        const hit = near.some((n) => r.right > n.left - 8 && r.left < n.right + 8 && r.bottom > n.top - 6 && r.top < n.bottom + 6);
        if (hit) li.setAttribute("data-yield", "");
        else li.removeAttribute("data-yield");
      }
    };
    const soon = () => {
      if (!raf) raf = requestAnimationFrame(frame);
      // the rims re-render a moment after the scroll that moved them: look once more when they have
      window.clearTimeout(trail);
      trail = window.setTimeout(() => requestAnimationFrame(frame), 90);
    };
    if (place === "gutter") for (const el of [...notes, ...tips, ...glosses]) {
      el.style.removeProperty("left");
      el.style.removeProperty("right");
    }
    frame();
    window.addEventListener("scroll", soon, { passive: true });
    body.addEventListener("pointerover", soon);
    body.addEventListener("pointerout", soon);
    body.addEventListener("focusin", soon);
    body.addEventListener("focusout", soon);
    // the rims are turned and dragged as well: names that move under a note give way too
    const eye = document.querySelector(".gl-eye");
    eye?.addEventListener("wheel", soon, { passive: true });
    eye?.addEventListener("pointermove", soon);
    let restack = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(restack);
      restack = window.setTimeout(() => {
        stack(notes);
        stack(glosses);
        frame();
      }, 60);
    });
    ro.observe(body);
    void document.fonts?.ready.then(() => {
      stack(notes);
      stack(glosses);
      frame();
    });
    return () => {
      window.removeEventListener("scroll", soon);
      body.removeEventListener("pointerover", soon);
      body.removeEventListener("pointerout", soon);
      body.removeEventListener("focusin", soon);
      body.removeEventListener("focusout", soon);
      eye?.removeEventListener("wheel", soon);
      eye?.removeEventListener("pointermove", soon);
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(trail);
      window.clearTimeout(restack);
      notes.forEach((el) => el.removeAttribute("data-on"));
      glosses.forEach((el) => el.removeAttribute("data-on"));
      lis().forEach((li) => li.removeAttribute("data-yield"));
    };
  }, [place, narrow, how, geo?.cx, geo?.R, geo?.cy, layout]); // eslint-disable-line react-hooks/exhaustive-deps

  // narrow: a tap unfolds a note (or a link's preview) under its paragraph
  useEffect(() => {
    if (!narrow) return;
    const body = document.querySelector<HTMLElement>("[data-rr-body]");
    if (!body) return;
    const blockOf = (el: Element) => el.closest<HTMLElement>("p, li, blockquote, dd, figcaption");
    const close = (except?: Element) => {
      body.querySelectorAll<HTMLElement>(".rn[data-open], .mk-ref[data-open]").forEach((el) => {
        if (el === except) return;
        el.removeAttribute("data-open");
        el.querySelector(".rn-ref")?.setAttribute("aria-expanded", "false");
      });
      body.querySelectorAll<HTMLElement>("[data-rn-open]").forEach((b) => {
        if (except && blockOf(except) === b) return;
        b.removeAttribute("data-rn-open");
        b.style.removeProperty("--rn-open");
      });
    };
    const open = (el: HTMLElement, sub: HTMLElement | null) => {
      close(el);
      el.setAttribute("data-open", "");
      el.querySelector(".rn-ref")?.setAttribute("aria-expanded", "true");
      const b = blockOf(el);
      if (!b || !sub) return;
      b.style.setProperty("--rn-open", "0px");
      b.setAttribute("data-rn-open", "");
      const h = sub.getBoundingClientRect().height;
      b.style.setProperty("--rn-open", `${Math.ceil(h + 16)}px`);
    };
    body.querySelectorAll(".rn-ref").forEach((b) => b.setAttribute("aria-expanded", "false"));
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element | null;
      const ref = t?.closest(".rn-ref");
      if (ref) {
        const rn = ref.closest<HTMLElement>(".rn");
        if (!rn) return;
        e.preventDefault();
        if (rn.hasAttribute("data-open")) close();
        else open(rn, rn.querySelector<HTMLElement>(".rn-body"));
        return;
      }
      const link = t?.closest<HTMLElement>(".mk-ref");
      if (link && !t?.closest(".rn-body")) {
        // first tap: what the link points to; second tap: go there
        if (link.hasAttribute("data-open")) return;
        e.preventDefault();
        open(link, link.querySelector<HTMLElement>(".mk-ref__tip"));
        return;
      }
      if (!t?.closest(".rn-body, .mk-ref__tip")) close();
    };
    body.addEventListener("click", onClick);
    return () => {
      body.removeEventListener("click", onClick);
      close();
      body.querySelectorAll(".rn-ref").forEach((b) => b.removeAttribute("aria-expanded"));
    };
  }, [narrow, layout]);

  return has;
}

/** The open choices, as a small real screen: where the notes sit and how they are marked. */
export function NotesPick({ place, setPlace, mark, setMark, narrow }: { place: Place; setPlace: (p: Place) => void; mark: Mark; setMark: (m: Mark) => void; narrow: boolean }) {
  return (
    <div className="rn-pick" role="group" aria-label="Notes: options to choose from">
      {narrow ? null : (
        <div>
          <span>Notes</span>
          <button type="button" aria-pressed={place === "rim"} onClick={() => setPlace("rim")}>
            on the rim
          </button>
          <button type="button" aria-pressed={place === "gutter"} onClick={() => setPlace("gutter")}>
            by the text
          </button>
        </div>
      )}
      <div>
        <span>Mark</span>
        <button type="button" aria-pressed={mark === "digit"} onClick={() => setMark("digit")}>
          1 2 3
        </button>
        <button type="button" aria-pressed={mark === "dot"} onClick={() => setMark("dot")} aria-label="dot">
          ●
        </button>
      </div>
    </div>
  );
}
