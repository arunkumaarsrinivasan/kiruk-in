/**
 * PROTO nav-lids: the variants' styles, as text. The lids are drawn inside the
 * real site's document (the harness's frame), which never loads this route's
 * stylesheets, so each variant carries its own.
 */

/** Hides the site's own navbar while a variant stands in for it; the real brand mark stays, seated by the variant. */
export const HIDE_CSS = `
#site-header { visibility: hidden !important; }
#site-header .site-home-link, #site-header .site-home-link * { visibility: visible !important; }
#site-header .site-home-link { pointer-events: auto !important; }
#site-header [data-ride]:has(> .site-home-link) {
  transform: translateY(var(--nl-brand-y, 8px)) !important;
  opacity: var(--nl-brand-o, 1) !important;
  transition: opacity 200ms ease-out;
}
@media (prefers-reduced-motion: reduce) {
  #site-header [data-ride]:has(> .site-home-link) { transition: none; }
}
`;

export const CSS = `
.nl { position: fixed; inset: 0; z-index: 94; pointer-events: none; font-family: var(--font-main, ui-sans-serif, system-ui); color: var(--nav-text); -webkit-font-smoothing: antialiased; }
.nl *, .nl *::before, .nl *::after { box-sizing: border-box; }
.nl-lids { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.nl-fill { fill: var(--nav-surface); pointer-events: auto; }
.nl-line { fill: none; stroke: color-mix(in srgb, var(--nav-text) 72%, transparent); stroke-width: 1.25; }
.nl-line--low { stroke: color-mix(in srgb, var(--nav-text) 26%, transparent); stroke-width: 1; }
.nl-accent { fill: var(--accent-color); }

.nl-row { position: absolute; display: flex; pointer-events: none; }
.nl-row[data-side="top"] { top: 0; align-items: flex-start; }
.nl-row[data-side="bottom"] { bottom: 0; align-items: flex-end; }

.nl-fade { transition: opacity 200ms ease-out; }
.nl[data-wide="1"] .nl-fade { opacity: 0; }
.nl[data-wide="1"] .nl-fade, .nl[data-wide="1"] .nl-fade * { pointer-events: none !important; }

.nl a, .nl button { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.nl button { margin: 0; padding: 0; border: 0; background: none; font: inherit; color: inherit; cursor: pointer; }
.nl a { text-decoration: none; }

/* page links: a 24px word on the lid, a 44px target around it */
.nl-link { pointer-events: auto; position: relative; display: inline-flex; align-items: center; height: 24px; padding: 0 10px; font-size: 13px; line-height: 1; white-space: nowrap; color: var(--nav-text-muted); transition: color 150ms ease-out; }
.nl-link::before { content: ""; position: absolute; inset: -10px 0; }
.nl-link[aria-current="page"] { color: var(--nav-text); }
.nl-in { display: inline-block; transition: scale 150ms ease-out; }
.nl-link:active .nl-in, .nl-year:active .nl-in { scale: 0.96; }

/* the way up */
.nl-trailrow { left: calc(var(--nl-brand-right, 150px) + 4px); }
.nl-trail { pointer-events: auto; display: flex; align-items: center; gap: 8px; height: 24px; padding-left: 8px; font-size: 12.5px; line-height: 1; white-space: nowrap; }
.nl-up { position: relative; display: inline-flex; align-items: center; gap: 4px; color: var(--nav-text-muted); transition: color 150ms ease-out; }
.nl-up::before { content: ""; position: absolute; inset: -10px -6px; }
.nl-up-plain { color: var(--nav-text-muted); }
.nl-up-arrow { display: inline-block; transition: translate 160ms cubic-bezier(0.23, 1, 0.32, 1); }
.nl-sep { display: block; width: 1px; height: 12px; background: color-mix(in srgb, var(--nav-text) 30%, transparent); }
.nl-here { display: block; max-width: 24ch; overflow: hidden; text-overflow: ellipsis; color: var(--nav-text); }

/* the ruler of time */
.nl-years { justify-content: space-between; }
.nl-year { pointer-events: auto; position: absolute; bottom: 0; translate: -50% 0; display: flex; align-items: center; justify-content: center; height: 22px; min-width: 28px; border-radius: 999px; }
.nl .nl-year { cursor: pointer; }
.nl-year::before { content: ""; position: absolute; inset: -11px 0; }
.nl-year .nl-in { display: inline-flex; align-items: center; height: 22px; padding: 0 7px; border-radius: 999px; font-size: 11px; font-weight: 500; line-height: 1; font-variant-numeric: tabular-nums; color: var(--nav-text-muted); transition: background-color 150ms ease-out, color 150ms ease-out, scale 150ms ease-out, opacity 150ms ease-out; }
.nl-year[aria-pressed="true"] .nl-in { background: var(--accent-color); color: var(--nav-surface); font-weight: 700; }
.nl-year:focus-visible { outline-offset: 2px; }
.nl-tick { position: absolute; bottom: 0; display: block; width: 1px; translate: -50% 0; transform-origin: 50% 100%; pointer-events: none; }

.nl-cap { display: block; line-height: 1.25; }
.nl-cap-phase { display: block; font-size: 10px; font-weight: 600; letter-spacing: 0.18em; text-transform: uppercase; white-space: nowrap; color: var(--accent-color); }
.nl-cap-era { display: block; overflow: hidden; font-size: 12px; white-space: nowrap; text-overflow: ellipsis; color: var(--nav-text); }
.nl-cap-era b { font-weight: 700; font-variant-numeric: tabular-nums; }

.nl-round { pointer-events: auto; position: relative; display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 999px; font-size: 15px; line-height: 1; transition: background-color 150ms ease-out, scale 150ms ease-out; }
.nl .nl-round { border: 1px solid color-mix(in srgb, var(--nav-text) 22%, transparent); color: var(--nav-text); }
.nl .nl-round--accent { border-color: var(--accent-color); color: var(--accent-color); }
.nl-round::before { content: ""; position: absolute; inset: -6px; }
.nl-round:disabled { opacity: 0.3; cursor: default; }
.nl-round:not(:disabled):active { scale: 0.96; background: color-mix(in srgb, var(--nav-text) 14%, transparent); }

@media (hover: hover) and (pointer: fine) {
  .nl-link:hover { color: var(--nav-text); }
  .nl-up:hover { color: var(--accent-color); }
  .nl-up:hover .nl-up-arrow { translate: -3px 0; }
  .nl-year:not([aria-pressed="true"]):hover .nl-in { background: color-mix(in srgb, var(--nav-text) 12%, transparent); color: var(--nav-text); }
  .nl-round:not(:disabled):hover { background: color-mix(in srgb, var(--nav-text) 8%, transparent); }
}

@media (max-width: 900px) {
  .nl-trailrow, .nl-caprow { display: none; }
}
@media (max-width: 480px) {
  .nl-link { padding: 0 6px; font-size: 12px; }
  .nl-toggle[data-toggle="t"] { min-width: 44px; justify-content: center; }
}

/* ── Lash: the lid is a line; its weight is where you are ─────────────────── */
.nl-lash .nl-link { letter-spacing: 0.01em; }
.nl-lash .nl-year:not([aria-pressed="true"]) .nl-in { opacity: var(--nl-reveal, 0); }
.nl-lash .nl-tick { opacity: calc(0.5 + 0.5 * var(--nl-reveal, 0)); }
.nl-prog { fill: none; stroke: var(--accent-color); stroke-width: 2; stroke-linecap: round; }

/* ── Gaze: the lid swells to the pointer, and what is under it comes up ───── */
.nl-gaze .nl-link { font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; }
.nl-gaze .nl-link .nl-in { color: color-mix(in srgb, var(--nav-text) calc(var(--g, 0) * 100%), var(--nav-text-muted)); }
.nl-gaze .nl-link[aria-current="page"] .nl-in { color: var(--accent-color); }
.nl-gaze .nl-link[aria-current="page"]::after { content: ""; position: absolute; left: 50%; bottom: -2px; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: var(--accent-color); }
.nl-gaze [data-side="top"] .nl-in { transform-origin: 50% 100%; }
.nl-gaze [data-side="bottom"] .nl-in { transform-origin: 50% 0%; }
.nl-feather { fill: none; stroke: var(--nav-surface); stroke-linejoin: round; pointer-events: none; }
.nl-glint { fill: none; stroke-width: 2.25; stroke-linecap: round; pointer-events: none; }

/* ── Pull: the lid comes down in your hand, and the site is written on it ── */
.nl-shadowed { filter: drop-shadow(0 0 14px rgb(0 0 0 / var(--nl-shade, 0.14))); }
.nl-pull .nl-fill { cursor: grab; touch-action: none; }
.nl-pull[data-drag="1"], .nl-pull[data-drag="1"] .nl-fill { cursor: grabbing; }
.nl-pull[data-drag="1"] { user-select: none; -webkit-user-select: none; }
.nl-crease { fill: none; stroke: color-mix(in srgb, var(--nav-text) 18%, transparent); stroke-width: 1; pointer-events: none; }
.nl-grip { position: absolute; left: 50%; display: block; width: 36px; height: 4px; margin-left: -18px; border-radius: 2px; background: color-mix(in srgb, var(--nav-text) 38%, transparent); pointer-events: none; }
.nl-grip[data-side="top"] { top: 0; }
.nl-grip[data-side="bottom"] { bottom: 0; }
.nl-toggle { pointer-events: auto; position: relative; display: inline-flex; align-items: center; gap: 6px; height: 24px; padding: 0 10px; border-radius: 999px; font-size: 12px; line-height: 1; white-space: nowrap; transition: background-color 150ms ease-out, scale 150ms ease-out; }
.nl .nl-toggle { border: 1px solid color-mix(in srgb, var(--nav-text) 24%, transparent); color: var(--nav-text); }
.nl-toggle::before { content: ""; position: absolute; inset: -10px 0; }
.nl-toggle b { font-weight: 700; font-variant-numeric: tabular-nums; }
.nl-toggle svg { transition: rotate 200ms cubic-bezier(0.23, 1, 0.32, 1); }
.nl-toggle[aria-expanded="true"] svg { rotate: 180deg; }
.nl-toggle[aria-expanded="true"] { background: color-mix(in srgb, var(--nav-text) 12%, transparent); }
.nl-toggle:active { scale: 0.96; }
.nl-toggle-name { max-width: 26ch; overflow: hidden; text-overflow: ellipsis; }

.nl-panel { position: absolute; left: 50%; translate: -50% 0; width: min(1040px, calc(100% - 48px)); pointer-events: auto; }
.nl-panel[inert] { pointer-events: none; }
.nl-index { top: 82px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px 36px; }
.nl-col { min-width: 0; }
.nl-col-title { display: inline-flex; align-items: center; min-height: 32px; font-size: 17px; font-weight: 600; line-height: 1.1; color: var(--nav-text); transition: color 150ms ease-out; }
.nl-col-title[aria-current="page"] { color: var(--accent-color); }
.nl-col-note { margin: 2px 0 8px; max-width: 30ch; font-size: 12px; line-height: 1.45; color: var(--nav-text-muted); text-wrap: pretty; }
.nl-col ul { display: grid; margin: 0; padding: 0; list-style: none; }
.nl-col li a { display: flex; align-items: center; gap: 8px; min-height: 32px; font-size: 13px; line-height: 1.2; color: var(--nav-text); transition: color 150ms ease-out; }
.nl-col li a span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.nl-col li a i { flex: none; font-style: normal; font-size: 11px; font-variant-numeric: tabular-nums; color: var(--nav-text-muted); }
.nl-col li a[aria-current="page"] { color: var(--accent-color); }

.nl-eras { bottom: 72px; }
.nl-eras-grid { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 4px; }
.nl .nl-era { display: grid; align-content: start; gap: 4px; min-height: 86px; padding: 10px 8px; border-radius: 8px; text-align: left; transition: background-color 150ms ease-out, scale 150ms ease-out; }
.nl-era b { font-size: 16px; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
.nl-era span { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-size: 11px; line-height: 1.3; color: var(--nav-text-muted); }
.nl-era i { font-style: normal; font-size: 9.5px; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; color: var(--accent-color); }
.nl-era[aria-pressed="true"] { background: color-mix(in srgb, var(--accent-color) 14%, transparent); box-shadow: inset 0 0 0 1px var(--accent-color); }
.nl-era:active { scale: 0.96; }
.nl-eras-foot { display: flex; justify-content: flex-end; margin-top: 6px; }
.nl .nl-more { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; font-size: 12px; color: var(--nav-text-muted); transition: color 150ms ease-out; }

@media (hover: hover) and (pointer: fine) {
  .nl-toggle:hover { background: color-mix(in srgb, var(--nav-text) 8%, transparent); }
  .nl-col-title:hover, .nl-col li a:hover, .nl .nl-more:hover { color: var(--accent-color); }
  .nl-era:not([aria-pressed="true"]):hover { background: color-mix(in srgb, var(--nav-text) 8%, transparent); }
}
@media (max-width: 820px) {
  .nl-index { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 20px; }
  .nl-col-note { display: none; }
  .nl-eras-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .nl .nl-era { min-height: 64px; }
  .nl-era span { display: none; }
  .nl-toggle-name { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .nl-fade, .nl-link, .nl-in, .nl-up, .nl-up-arrow, .nl-year .nl-in, .nl-round, .nl-toggle, .nl-toggle svg, .nl .nl-era, .nl-col-title, .nl-col li a, .nl .nl-more { transition: none; }
}
`;
