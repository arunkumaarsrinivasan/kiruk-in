"use client";

/**
 * Where a reader got to on each page of Read, kept in their own browser and
 * nowhere else. A page writes its place as it is read (EyeRead); the dial shows
 * it on the page's cell and offers to carry on from there (ReadDial).
 *
 * The furthest point is kept, not the last one: opening a page again and
 * reading its first lines does not lose the place.
 */

import { useEffect, useState } from "react";
import type { Spy } from "./eye/util";

export interface Place {
  /** 0…1 through the page's text, the furthest reached. */
  at: number;
  /** The section it was in, by its heading's id and words. None above the first heading. */
  sec?: string;
  name?: string;
  /** When it was last read, in ms. */
  when: number;
}

const KEY = "kiruk-read-places";
/** Less than this is a glance. */
const BEGUN = 0.05;
/** The last lines are often read a little above the reading line. */
const READ = 0.96;

export const isRead = (p?: Place) => Boolean(p && p.at >= READ);
export const isBegun = (p?: Place) => Boolean(p && p.at >= BEGUN && p.at < READ);

export function getPlaces(): Record<string, Place> {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Record<string, Place>;
  } catch {
    return {};
  }
}

function keepPlace(href: string, next: Place) {
  const all = getPlaces();
  const was = all[href];
  all[href] = was && was.at > next.at ? { ...was, when: next.when } : next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* no storage: the page is simply not remembered */
  }
}

/** The page read last, if any. */
export function lastPlace(places: Record<string, Place>): string | undefined {
  return Object.entries(places).sort((a, b) => b[1].when - a[1].when)[0]?.[0];
}

/**
 * Keeps this page's place as it is read. Returns where the reader had got to
 * when they arrived, to offer it once: not for a page they have finished, nor
 * when the address already names a section.
 */
export function usePlace(here: string, spy: Spy, sections: { id: string; text: string }[]): Place | null {
  const [offer, setOffer] = useState<Place | null>(null);

  useEffect(() => {
    const was = getPlaces()[here];
    setOffer(was && isBegun(was) && !window.location.hash ? was : null);
  }, [here]);

  const { active, page } = spy;
  useEffect(() => {
    if (page < BEGUN) return;
    // written once the reader rests, not on every step of the scroll
    const t = window.setTimeout(() => {
      const sec = active >= 0 ? sections[active] : undefined;
      keepPlace(here, { at: Math.round(page * 1000) / 1000, sec: sec?.id, name: sec?.text, when: Date.now() });
    }, 500);
    return () => window.clearTimeout(t);
  }, [here, active, page, sections]);

  return offer;
}
