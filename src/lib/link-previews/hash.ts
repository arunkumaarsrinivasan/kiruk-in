// What a saved share image was drawn from, as a short hash, so the tool can
// tell when a saved file no longer matches its page. The tool (browser) and
// the save endpoint (server) both call this on the same normalised entry, so
// it holds no DOM or Node code.

import { TEMPLATE_USES, templateName } from "./template-names";
import type { Entry, Layout, System } from "./types";

/** JSON with object keys sorted and undefined values dropped. */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((v) => canonical(v === undefined ? null : v)).join(",")}]`;
  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;
    const keys = Object.keys(object)
      .filter((key) => object[key] !== undefined)
      .sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonical(object[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** A page with no image is Type only whatever its `layout` says. */
export function layoutOf(entry: Pick<Entry, "image" | "layout">): Layout {
  if (!entry.image) return "type-only";
  return entry.layout ?? "type-and-image";
}

function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/**
 * `system` is the block as it is being saved: its `template` is replaced by
 * the template given here, and its `color` is dropped unless that template
 * uses one.
 */
export function definitionHash(entry: Entry, system: System, template: string): string {
  const name = templateName(template);
  const layout = layoutOf(entry);
  const alt = entry.alt === undefined ? {} : { alt: entry.alt };
  if (layout === "image-only") {
    return fnv1a(canonical({ title: entry.title, layout, image: entry.image, ...alt }));
  }
  const saved: System = { ...system, template: name };
  if (!TEMPLATE_USES[name].color) delete saved.color;
  return fnv1a(
    canonical({
      title: entry.title,
      theme: entry.theme,
      layout,
      image: layout === "type-only" ? null : entry.image,
      system: saved,
      ...alt,
    }),
  );
}
