"use client";

/** PROTO nav-lids: the pieces more than one variant puts on its lids. */

import { eraLabel, PHASE, type EraInfo, type Site } from "./site";

/** One step up, then this page: a deep page never strings its whole path along the lid. */
export function Trail({ site }: { site: Site }) {
  if (!site.here) return null;
  const { up, here } = site;
  return (
    <span data-ride className="nl-trail nl-fade">
      {up?.href ? (
        <a data-go href={up.href} title={`Up to ${up.label}`} className="nl-up">
          <span aria-hidden className="nl-up-arrow">
            ‹
          </span>
          {up.label}
        </a>
      ) : up ? (
        <span className="nl-up-plain">{up.label}</span>
      ) : null}
      {up ? <span aria-hidden className="nl-sep" /> : null}
      <span aria-current="page" className="nl-here">
        {here}
      </span>
    </span>
  );
}

/** What the pointed-at year is, or the one the site is in. */
export function Caption({ era, travel, max }: { era: EraInfo | undefined; travel: boolean; max: number | string }) {
  return (
    <span data-ride="upright" data-gap="10" className="nl-cap" style={{ maxWidth: max }}>
      <span className="nl-cap-phase">
        {era ? PHASE[era.id] : ""}
        {travel ? " · click to travel" : ""}
      </span>
      <span className="nl-cap-era">
        <b>{era?.id}</b> {era ? eraLabel(era.name) : ""}
      </span>
    </span>
  );
}

/** Between the hops, the eye: every era, through the eye that draws it. */
export function AllEras({ site }: { site: Site }) {
  if (!site.canAllEras) return null;
  return (
    <button
      data-ride="upright"
      data-gap="8"
      type="button"
      aria-label="All eras: open the era network"
      title="All eras"
      onClick={() => site.openEras()}
      className="nl-round nl-round--accent"
    >
      <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2">
        <path d="M1.5 8 Q8 2.2 14.5 8 Q8 13.8 1.5 8 Z" />
        <circle cx="8" cy="8" r="2" fill="currentColor" stroke="none" />
      </svg>
    </button>
  );
}

export function Chevron({ up = false }: { up?: boolean }) {
  return (
    <svg aria-hidden width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={up ? "M2 6.5 5 3.5 8 6.5" : "M2 3.5 5 6.5 8 3.5"} />
    </svg>
  );
}
