"use client";

/**
 * Rim notes on the eye (Note.tsx, notes.css). The notes are written inside
 * their paragraphs; this places them. Arun, 2026-12-02, on a note that ran
 * past the globe: "when it's out of the eyeball we need to blur or hide that".
 *
 * - Beside (a window whose eyeball has room next to the text, BESIDE_MIN):
 *   notes on the right of the text and glosses on the left, inside the
 *   eyeball, each at its line's height. Whatever part of one passes the
 *   eyeball's edge fades out, as the rim's own names do under the lids. Notes
 *   that would overlap are stacked; a rim name under a note gives way to it; in
 *   Scroll a note is at full strength while its line is on the reading line.
 * - Under (phones, and windows whose eyeball has no room beside the text): a
 *   press on a note's mark (or on a link to another Read page) unfolds it under
 *   its paragraph; a second press on the link follows it. A mouse is not asked
 *   twice: hovering a link already shows its page (open/useOpenWords.tsx), so a
 *   click follows it. Glosses are small labels above their paragraphs.
 */

import { useEffect, useState } from "react";
import { midLine } from "./util";

export type Mark = "digit" | "dot";

/**
 * The narrowest window whose eyeball has room for notes beside the text: the
 * rim (radius min(w/2 − 290, 620)) less its 2.5 rem fade, less half the
 * text's measure (about 42 rem at the reading size) and a 1.5 rem gap, leaves
 * about 9.5 rem. The same number is the
 * media query in notes.css, so the server's page and the script agree.
 */
export const BESIDE_MIN = "(min-width: 104.25rem)";

interface Geo {
  cx: number;
  R: number;
  /** The globe's centre line, in the window. */
  cy: number;
}

const REM = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

function useBeside(narrow: boolean) {
  const [beside, setBeside] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(BESIDE_MIN);
    const read = () => setBeside(!narrow && mq.matches);
    read();
    mq.addEventListener("change", read);
    return () => mq.removeEventListener("change", read);
  }, [narrow]);
  return beside;
}

export function useRimNotes({ narrow, how, geo, layout }: { narrow: boolean; how: string; geo: Geo | null; layout: string }) {
  const [has, setHas] = useState(false);
  const beside = useBeside(narrow);
  const under = !beside;

  useEffect(() => {
    const gl = document.querySelector<HTMLElement>("[data-rr]");
    const body = document.querySelector<HTMLElement>("[data-rr-body]");
    if (!gl || !body) return;
    gl.dataset.rnJs = "";
    const notes = Array.from(body.querySelectorAll<HTMLElement>(".rn-body"));
    const glosses = Array.from(body.querySelectorAll<HTMLElement>(".rg"));
    const tips = Array.from(body.querySelectorAll<HTMLElement>(".mk-ref__tip")).filter((t) => !t.closest(".rn-body, table"));
    setHas(notes.length + glosses.length + tips.length > 0);
    if (!beside || !geo) {
      for (const el of [...notes, ...glosses, ...tips]) for (const k of ["--rn-push", "--mx", "--my", "--mr"]) el.style.removeProperty(k);
      gl.style.removeProperty("--rn-w");
      gl.style.removeProperty("--rg-w");
      return;
    }

    const rem = REM();
    const gap = 1.5 * rem;
    const fade = 2.5 * rem; // the mask in notes.css starts 2.25 rem inside the rim
    // the text's own measure (per era, in em), not the wider column it sits in
    const col = (body.querySelector(":scope > div > p") ?? body).getBoundingClientRect();
    const { cx, R, cy } = geo;
    // as wide as the eyeball allows beside the text at its widest, so a note on the reading line is whole
    const wN = Math.max(8 * rem, Math.min(15 * rem, cx + R - fade - (col.right + gap)));
    const wG = Math.max(7 * rem, Math.min(11 * rem, col.left - gap - (cx - R + fade)));
    gl.style.setProperty("--rn-w", `${Math.round(wN)}px`);
    gl.style.setProperty("--rg-w", `${Math.round(wG)}px`);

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
      const boxes = [...notes, ...tips, ...glosses].map((el) => ({ el, r: el.getBoundingClientRect() }));
      const on =
        how === "scroll"
          ? notes.map((el) => {
              const ref = el.parentElement?.querySelector(".rn-ref")?.getBoundingClientRect();
              const r = el.getBoundingClientRect();
              const top = Math.min(r.top, ref?.top ?? r.top) - 6;
              const bottom = Math.max(r.bottom, ref?.bottom ?? r.bottom) + 6;
              return line >= top && line <= bottom;
            })
          : null;
      const gOn =
        how === "scroll"
          ? glosses.map((el) => {
              const p = (el.offsetParent as HTMLElement | null)?.getBoundingClientRect();
              return p ? line >= p.top - 6 && line <= p.bottom + 6 : false;
            })
          : null;
      const near = boxes.filter((n) => n.r.bottom > 0 && n.r.top < window.innerHeight && shown(n.el)).map((n) => n.r);
      const pick = document.querySelector(".rn-pick")?.getBoundingClientRect();
      if (pick) near.push(pick);
      const items = lis().map((li) => ({ li, r: li.firstElementChild?.getBoundingClientRect() ?? li.getBoundingClientRect() }));

      // the eyeball's edge, in each one's own box: past it, the mask fades it out
      for (const { el, r } of boxes) {
        el.style.setProperty("--mx", `${Math.round(cx - r.left)}px`);
        el.style.setProperty("--my", `${Math.round(cy - r.top)}px`);
        el.style.setProperty("--mr", `${Math.round(R)}px`);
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
  }, [beside, how, geo?.cx, geo?.R, geo?.cy, layout]); // eslint-disable-line react-hooks/exhaustive-deps

  // no room beside the text: a press unfolds a note (or a link's preview) under its paragraph
  useEffect(() => {
    const gl = document.querySelector<HTMLElement>("[data-rr]");
    if (gl) gl.dataset.rnFit = under ? "under" : "beside";
    if (!under) return;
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
        // first press: what the link points to; second press: go there
        if (link.hasAttribute("data-open") || (e as PointerEvent).pointerType === "mouse") return;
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
  }, [under, layout]);

  return has;
}

/** The open choice, as a small real screen: how a note is marked. */
export function NotesPick({ mark, setMark }: { mark: Mark; setMark: (m: Mark) => void }) {
  return (
    <div className="rn-pick" role="group" aria-label="Notes: how they are marked">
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
