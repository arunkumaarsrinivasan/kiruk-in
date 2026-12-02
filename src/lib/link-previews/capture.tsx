"use client";

// Makes a page's share image in the browser, with no library: the frame's DOM
// is cloned, its images and font inlined, wrapped in an SVG foreignObject and
// drawn at 2× onto a canvas.
// Steps: .claude/skills/link-previews/references/adapters.md § Capture.

import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { familyNames, fitTitle, loadFonts } from "./fit";
import { layoutOf } from "./hash";
import { OUT, saveMethod } from "./save-method";
import { PreviewFrame, titleBoxFor } from "./templates";
import { FRAME, isSingle, type Entry, type System } from "./types";

export const OVERFLOW = "The title doesn’t fit, even at 40px. Shorten it or break it differently.";

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file."));
    reader.readAsDataURL(blob);
  });
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const isPng = (bytes: Uint8Array) => PNG_SIGNATURE.every((byte, i) => bytes[i] === byte);

function pngSize(url: string): { width: number; height: number } | null {
  const bytes = Uint8Array.from(atob(url.slice(url.indexOf(",") + 1, url.indexOf(",") + 45)), (c) => c.charCodeAt(0));
  if (!isPng(bytes) || String.fromCharCode(...bytes.slice(12, 16)) !== "IHDR") return null;
  const view = new DataView(bytes.buffer);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/* ── font inlining ────────────────────────────────────────────────────── */

const FORMATS: Record<string, string> = { woff2: "woff2", woff: "woff", ttf: "truetype", otf: "opentype" };
const READABLE = new Set(Object.values(FORMATS));
const fontCss = new Map<string, string>();

function* fontFaceRules(): Generator<{ rule: CSSFontFaceRule; base: string }> {
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue; // a cross-origin sheet
    }
    const walk = function* (list: CSSRuleList): Generator<CSSFontFaceRule> {
      for (const rule of Array.from(list)) {
        if (rule instanceof CSSFontFaceRule) yield rule;
        else if ("cssRules" in rule) yield* walk((rule as CSSGroupingRule).cssRules);
      }
    };
    for (const rule of walk(rules)) yield { rule, base: sheet.href ?? document.baseURI };
  }
}

/** The first url() in a `src` list in a format every browser reads. */
function usableSource(src: string): { url: string; format: string } | null {
  for (const part of src.split(/,(?![^(]*\))/)) {
    const url = part.match(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^)\s]+))\s*\)/);
    if (!url) continue; // local()
    const href = url[1] ?? url[2] ?? url[3];
    const declared = part.match(/format\(\s*["']?([a-z0-9-]+)["']?\s*\)/i)?.[1].toLowerCase().replace(/-variations$/, "");
    const extension = href.split(/[?#]/)[0].split(".").pop()?.toLowerCase() ?? "";
    const format = declared ?? FORMATS[extension];
    if (format && READABLE.has(format)) return { url: href, format };
  }
  return null;
}

async function inlineFonts(family: string): Promise<string> {
  const cached = fontCss.get(family);
  if (cached !== undefined) return cached;
  const names = familyNames(family);
  let found = false;
  const css: string[] = [];
  for (const { rule, base } of fontFaceRules()) {
    const name = rule.style.getPropertyValue("font-family").trim().replace(/^["']|["']$/g, "");
    const style = rule.style.getPropertyValue("font-style").trim();
    if (!names.includes(name) || (style && style !== "normal")) continue;
    found = true;
    const source = usableSource(rule.style.getPropertyValue("src"));
    if (!source) continue;
    const response = await fetch(new URL(source.url, base).href);
    if (!response.ok) continue;
    const weight = rule.style.getPropertyValue("font-weight").trim() || "400";
    css.push(
      `@font-face{font-family:"${name}";src:url(${await dataUrl(await response.blob())}) format("${source.format}");font-weight:${weight};font-style:normal;}`,
    );
  }
  // No rule at all means installed fonts: the capturing machine resolves the stack.
  if (found && css.length === 0) throw new Error(`Could not find the ${names[0] ?? family} font on this page.`);
  const result = css.join("");
  fontCss.set(family, result);
  return result;
}

/* ── capture ──────────────────────────────────────────────────────────── */

function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = src;
  return image.decode().then(() => image);
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

async function capture(
  entry: Entry,
  system: System,
  template: string,
  resolve: (src: string) => string,
): Promise<string> {
  if (layoutOf(entry) !== "image-only") {
    await loadFonts(system);
    const box = titleBoxFor(entry, system, template);
    if (box && fitTitle(entry.title, box, system).overflow) throw new Error(`${OVERFLOW.slice(0, -1)}, then save.`);
  }

  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.setAttribute("inert", "");
  Object.assign(host.style, {
    position: "fixed",
    left: "-20000px",
    top: "0",
    width: `${FRAME.width}px`,
    height: `${FRAME.height}px`,
    pointerEvents: "none",
  });
  document.body.appendChild(host);
  const root = createRoot(host);

  try {
    // The plain frame, never the editable one.
    flushSync(() => root.render(<PreviewFrame entry={entry} system={system} template={template} resolve={resolve} />));
    const frame = host.querySelector<HTMLElement>("[data-og-frame]");
    if (!frame) throw new Error("The frame could not be drawn.");

    const images = Array.from(frame.querySelectorAll("img"));
    await Promise.all(
      images.map((img) =>
        img.decode().catch(() => {
          throw new Error(`Could not load ${img.getAttribute("src")}.`);
        }),
      ),
    );

    const clone = frame.cloneNode(true) as HTMLElement;
    const cloned = Array.from(clone.querySelectorAll("img"));
    await Promise.all(
      images.map(async (img, i) => {
        const response = await fetch(img.currentSrc || img.src);
        if (!response.ok) throw new Error(`Could not load ${img.getAttribute("src")}.`);
        cloned[i].setAttribute("src", await dataUrl(await response.blob()));
      }),
    );

    let fonts: string;
    try {
      fonts = await inlineFonts(system.font.family);
    } catch (error) {
      fontCss.delete(system.font.family);
      throw error;
    }

    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${OUT.width}" height="${OUT.height}" viewBox="0 0 ${FRAME.width} ${FRAME.height}">` +
      `<foreignObject x="0" y="0" width="${FRAME.width}" height="${FRAME.height}">` +
      `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${FRAME.width}px;height:${FRAME.height}px;margin:0;padding:0;overflow:hidden">` +
      `<style>${fonts}</style>${new XMLSerializer().serializeToString(clone)}` +
      `</div></foreignObject></svg>`;

    const drawing = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    const canvas = document.createElement("canvas");
    canvas.width = OUT.width;
    canvas.height = OUT.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser can’t draw the image.");
    context.drawImage(drawing, 0, 0, OUT.width, OUT.height);
    // Safari may paint a foreignObject's fonts and images only on a later draw.
    await nextFrame();
    context.clearRect(0, 0, OUT.width, OUT.height);
    context.drawImage(drawing, 0, 0, OUT.width, OUT.height);

    const png = canvas.toDataURL("image/png");
    const size = pngSize(png);
    if (!size || size.width !== OUT.width || size.height !== OUT.height) {
      throw new Error(`The capture came out ${size?.width ?? 0}×${size?.height ?? 0}, not ${OUT.width}×${OUT.height}.`);
    }
    return png;
  } finally {
    root.unmount();
    host.remove();
  }
}

/** The page's PNG as a data URL: the source itself where it already is the image, else a capture. */
export async function makePng(
  entry: Entry,
  system: System,
  template: string,
  resolve: (src: string) => string,
): Promise<string> {
  const layout = layoutOf(entry);
  if (layout === "image-only" && isSingle(entry.image)) {
    const response = await fetch(resolve(entry.image.src), { cache: "no-store" });
    if (!response.ok) throw new Error(`Could not load ${entry.image.src}.`);
    const blob = await response.blob();
    const bitmap = await createImageBitmap(blob);
    const bytes = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
    const method = saveMethod({
      width: bitmap.width,
      height: bitmap.height,
      zoom: entry.image.zoom,
      sheet: false,
      layout,
      png: isPng(bytes),
    });
    if (method === "source-bytes") {
      bitmap.close();
      return dataUrl(new Blob([blob], { type: "image/png" }));
    }
    if (method === "source-redraw") {
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
      bitmap.close();
      return canvas.toDataURL("image/png");
    }
    bitmap.close();
  }
  return capture(entry, system, template, resolve);
}
