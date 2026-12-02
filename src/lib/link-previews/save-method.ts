// How a page's PNG is made, decided from its source. Plain code with no DOM:
// the tool decides with it in the browser and the save endpoint checks the
// result against it.

import { FRAME, type Layout } from "./types";

export const OUT = { width: FRAME.width * 2, height: FRAME.height * 2 } as const;

/** At most 2400×1260 and within 1% of the frame's shape. */
export function fitsFrame(width: number, height: number): boolean {
  if (!(width > 0 && height > 0) || width > OUT.width || height > OUT.height) return false;
  const shape = FRAME.width / FRAME.height;
  return Math.abs(width / height - shape) / shape <= 0.01;
}

export type SaveMethod = "capture" | "source-bytes" | "source-redraw";

/** An Image only page whose one source already has the frame's shape is saved as the file itself. */
export function saveMethod(source: {
  width: number;
  height: number;
  zoom?: number;
  sheet: boolean;
  layout: Layout;
  png: boolean;
}): SaveMethod {
  const asIs =
    source.layout === "image-only" &&
    !source.sheet &&
    (source.zoom === undefined || source.zoom === 1) &&
    fitsFrame(source.width, source.height);
  if (!asIs) return "capture";
  return source.png ? "source-bytes" : "source-redraw";
}
