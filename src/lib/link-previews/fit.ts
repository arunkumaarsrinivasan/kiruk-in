// Title fitting for share images, in the browser with the site's real font:
// the largest size at which a title fits its box, in as few lines as it can.
// Rules: .claude/skills/link-previews/references/tool.md § Title fitting.

import type { System } from "./types";

export type Fit = { size: number; lines: number; overflow: boolean };

const GENERIC = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
  "emoji",
  "math",
  "fangsong",
]);

const unquote = (name: string) => name.trim().replace(/^["']|["']$/g, "");

/** The named families in `system.font.family`, generic keywords left out. */
export function familyNames(family: string): string[] {
  return family
    .split(",")
    .map(unquote)
    .filter((name) => name && !GENERIC.has(name.toLowerCase()));
}

/** A CSS font-family value: each name quoted, generic keywords bare. */
export function fontFamilyCss(family: string): string {
  return family
    .split(",")
    .map(unquote)
    .filter(Boolean)
    .map((name) => (GENERIC.has(name.toLowerCase()) ? name.toLowerCase() : `"${name}"`))
    .join(", ");
}

let ready = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const cache = new Map<string, Fit>();

export const fontsReady = () => ready;

export function subscribeFonts(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Load the title and label weights, then wait for every pending font. */
export function loadFonts(system: System): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  if (loading) return loading;
  const family = fontFamilyCss(system.font.family);
  loading = Promise.all([
    document.fonts.load(`${system.font.titleWeight} ${system.titleSize.max}px ${family}`),
    document.fonts.load(`${system.font.labelWeight} ${system.labelSize}px ${family}`),
  ])
    .catch(() => undefined)
    .then(() => document.fonts.ready)
    .then(() => {
      cache.clear();
      ready = true;
      listeners.forEach((listener) => listener());
    });
  return loading;
}

let ruler: HTMLDivElement | null = null;

function measure(): HTMLDivElement {
  if (ruler?.isConnected) return ruler;
  ruler = document.createElement("div");
  ruler.setAttribute("aria-hidden", "true");
  Object.assign(ruler.style, {
    position: "fixed",
    left: "-30000px",
    top: "0",
    display: "block",
    boxSizing: "border-box",
    margin: "0",
    padding: "0",
    border: "0",
    visibility: "hidden",
    pointerEvents: "none",
    whiteSpace: "pre-wrap",
    overflowWrap: "normal",
    wordBreak: "normal",
    letterSpacing: "normal",
    textTransform: "none",
    fontStyle: "normal",
    fontOpticalSizing: "auto",
  });
  document.body.appendChild(ruler);
  return ruler;
}

export function fitTitle(text: string, box: { width: number; height: number }, system: System): Fit {
  const { min, max } = system.titleSize;
  if (typeof document === "undefined") return { size: min, lines: 1, overflow: false };

  const key = `${system.font.family}|${system.font.titleWeight}|${box.width}x${box.height}|${system.lineHeight}|${min}-${max}|${system.maxLines}|${text}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const el = measure();
  el.style.fontFamily = fontFamilyCss(system.font.family);
  el.style.fontWeight = String(system.font.titleWeight);
  el.style.lineHeight = String(system.lineHeight);
  el.style.width = `${box.width}px`;
  el.textContent = text;

  // The number of lines at a size, or 0 when the title does not fit at it.
  const linesAt = (size: number): number => {
    el.style.fontSize = `${size}px`;
    if (el.scrollWidth > el.clientWidth + 0.5) return 0;
    const height = el.getBoundingClientRect().height;
    if (height > box.height + 0.5) return 0;
    const lines = Math.max(1, Math.round(height / (size * system.lineHeight)));
    return lines <= system.maxLines ? lines : 0;
  };

  let fit: Fit = { size: min, lines: system.maxLines, overflow: true };
  for (let size = max; size >= min; size--) {
    const lines = linesAt(size);
    if (!lines) continue;
    fit = { size, lines, overflow: false };
    // Prefer fewer lines when a slightly smaller size gets there.
    const floor = Math.max(min, 0.9 * size);
    for (let smaller = size - 1; smaller >= floor; smaller--) {
      const fewer = linesAt(smaller);
      if (fewer && fewer < lines) {
        fit = { size: smaller, lines: fewer, overflow: false };
        break;
      }
    }
    break;
  }

  el.textContent = "";
  if (ready) cache.set(key, fit);
  return fit;
}
