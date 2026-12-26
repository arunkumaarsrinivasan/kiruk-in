/** The era's palette as three.js colours: apart from look.ts, which every page loads. */

import { Color } from "three/webgpu";
import type { EraPalette } from "./look";

export type PaletteColors = Record<keyof EraPalette, Color>;

/** Parsed once per era: five hex parses a frame was the live eye's garbage. */
export function paletteColors(pal: EraPalette): PaletteColors {
  return {
    bg: new Color(pal.bg),
    ink: new Color(pal.ink),
    panel: new Color(pal.panel),
    accent: new Color(pal.accent),
    bar: new Color(pal.bar),
  };
}
