import { mulberry32 } from "./prng";

/**
 * LAB wheel: what a variation is made of.
 *
 * RULES are not here: they are fixed in src/components/read/wheel/WheelArt.tsx and are what make every
 * variation the same idea (one fixed index and the wheel turns to it; names
 * lettered along the radius, level only at the mark; flat ink, one accent
 * kept for the reference; a card leaves along its own radius).
 *
 * MODES are corners of the tradition worth switching between.
 * KNOBS are every other decision. A knob the reader has not pinned is rolled
 * by the seed inside `roll`, a range tested not to break the drawing.
 */

export type Value = number | string | boolean;

export interface LabConfig {
  seed: number;
  mode: string;
  /** The knobs set by hand. Everything else comes from the seed. */
  pins: Record<string, Value>;
}

export interface Knob {
  id: string;
  label: string;
  group: string;
  kind: "range" | "select" | "toggle";
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: string[];
  /** Where the seed may put it: a range, a subset of the options, or the odds of "on". Left out: never rolled. */
  roll?: [number, number] | string[] | number;
  def: Value;
  /** The modes it does anything in. Left out: all of them. */
  modes?: string[];
}

export const MODES = [
  { id: "file", label: "File", note: "A round card file seen from above: cards with thickness, taller guide cards, an OUT guide where a card was taken." },
  { id: "scale", label: "Scale", note: "An instrument dial: three tiers of tick, numbered majors, rails, a lubber line." },
  { id: "scope", label: "Scope", note: "A radar scope: outlines only, range rings, a bearing scale, a dashed bearing line, afterglow." },
  { id: "volvelle", label: "Volvelle", note: "A paper wheel chart: a top disc with a window at the mark, an eyelet in the middle, two flat inks." },
];

export const KNOBS: Knob[] = [
  { id: "size", label: "Wheel size", group: "Wheel", kind: "range", min: 24, max: 44, step: 0.5, unit: "%", roll: [30, 40], def: 36 },
  { id: "card", label: "Card length", group: "Wheel", kind: "range", min: 8, max: 36, step: 0.5, unit: "%", roll: [12, 30], def: 22 },
  { id: "pull", label: "Pull out", group: "Wheel", kind: "range", min: 0, max: 18, step: 0.5, unit: "%", roll: [5, 13], def: 9 },
  { id: "shelfGap", label: "Shelf gap", group: "Wheel", kind: "range", min: 0.5, max: 4, step: 0.1, roll: [1, 3], def: 1.6 },
  { id: "kindGap", label: "Kind gap", group: "Wheel", kind: "range", min: 0, max: 1.5, step: 0.1, roll: [0.2, 1], def: 0.6 },

  { id: "fan", label: "Fan at the mark", group: "Wheel", kind: "range", min: 0, max: 2, step: 0.1, roll: [0.2, 1.2], def: 0.6 },

  { id: "weight", label: "Line weight", group: "Lines", kind: "range", min: 1, max: 6, step: 0.25, unit: "px", roll: [1.5, 3.5], def: 2 },
  { id: "time", label: "Time as thickness", group: "Lines", kind: "range", min: 0, max: 3, step: 0.1, roll: [0, 2.2], def: 1.5 },
  { id: "rest", label: "Resting strength", group: "Lines", kind: "range", min: 0.25, max: 1, step: 0.05, roll: [0.4, 0.85], def: 0.55 },
  { id: "tiers", label: "Tick tiers", group: "Lines", kind: "range", min: 0, max: 1, step: 0.05, roll: [0, 1], def: 0, modes: ["scale", "scope", "volvelle"] },
  { id: "every", label: "Major every", group: "Lines", kind: "select", options: ["5", "10"], roll: ["5", "10"], def: "5" },
  { id: "rails", label: "Rails", group: "Lines", kind: "select", options: ["none", "inner", "both"], roll: ["none", "inner", "both"], def: "inner" },

  { id: "guide", label: "Guide card height", group: "Lines", kind: "range", min: 0, max: 40, step: 1, unit: "%", roll: [6, 26], def: 14, modes: ["file", "volvelle"] },
  { id: "tabs", label: "Tab positions", group: "Lines", kind: "range", min: 1, max: 5, step: 1, roll: [1, 5], def: 3, modes: ["file", "volvelle"] },
  { id: "order", label: "Order line", group: "Lines", kind: "toggle", roll: 0.35, def: false },

  { id: "names", label: "Names each side", group: "Lettering", kind: "range", min: 0, max: 14, step: 1, roll: [4, 10], def: 7 },
  { id: "nameSize", label: "Name size", group: "Lettering", kind: "range", min: 13, max: 24, step: 0.5, unit: "px", roll: [15, 19], def: 17 },
  { id: "fade", label: "Name falloff", group: "Lettering", kind: "range", min: 0, max: 1, step: 0.05, roll: [0.3, 0.9], def: 0.6 },
  { id: "numerals", label: "Numerals", group: "Lettering", kind: "select", options: ["none", "majors", "all"], roll: ["none", "majors", "majors", "all"], def: "majors" },

  { id: "arcs", label: "Shelf arcs", group: "Rim", kind: "toggle", roll: 0.6, def: true },
  { id: "labels", label: "Shelf names", group: "Rim", kind: "select", options: ["rim", "spoke", "none"], roll: ["rim", "spoke", "spoke"], def: "spoke" },
  { id: "bearing", label: "Bearing ticks", group: "Rim", kind: "select", options: ["none", "10°", "5°"], roll: ["none", "10°", "5°"], def: "none", modes: ["scale", "scope"] },
  { id: "rings", label: "Range rings", group: "Rim", kind: "range", min: 0, max: 6, step: 1, roll: [2, 5], def: 3, modes: ["scope"] },

  { id: "home", label: "Home slot 0", group: "Rim", kind: "toggle", roll: 0.5, def: true },

  { id: "index", label: "Index", group: "Mark", kind: "select", options: ["line", "triangle", "notch"], roll: ["line", "triangle", "notch"], def: "triangle" },
  { id: "out", label: "OUT guide", group: "Mark", kind: "toggle", roll: 0.6, def: true },
  { id: "linked", label: "Linked rise", group: "Mark", kind: "range", min: 0, max: 1, step: 0.05, roll: [0.2, 0.6], def: 0.4 },
  { id: "trail", label: "Afterglow", group: "Mark", kind: "range", min: 0, max: 8, step: 1, roll: [2, 6], def: 4, modes: ["scope"] },
  { id: "window", label: "Window width", group: "Mark", kind: "range", min: 3, max: 14, step: 1, roll: [5, 10], def: 7, modes: ["volvelle"] },

  { id: "middle", label: "Middle", group: "Middle", kind: "select", options: ["disc", "card", "number", "eyelet"], roll: ["disc", "disc", "card", "number", "eyelet"], def: "disc" },
  { id: "hub", label: "Spindle line", group: "Middle", kind: "toggle", roll: 0.7, def: true },
  { id: "side", label: "Card text on the left", group: "Middle", kind: "toggle", roll: 0.7, def: true },

  // content, not taste: which card is in hand for the drawing. Never rolled.
  { id: "pick", label: "Card in hand", group: "Preview", kind: "range", min: 1, max: 45, step: 1, def: 8 },
];

export type Params = Record<string, Value>;

/** The first thing the lab shows: one seed, and only the card in hand set. Everything else is the seed's roll, so the first click already gives another. */
export const START: LabConfig = { seed: 1970, mode: "file", pins: { pick: 8 } };

/**
 * Every knob's value for a config. Pure: the same config always resolves to
 * the same values. Each knob draws from the generator whether it is pinned or
 * not, so pinning one never reshuffles the others.
 */
export function resolve(config: LabConfig): Params {
  const rng = mulberry32(config.seed);
  const out: Params = { mode: config.mode };
  for (const k of KNOBS) {
    const r = rng();
    let v: Value = k.def;
    if (k.roll !== undefined) {
      if (k.kind === "range") {
        const [lo, hi] = k.roll as [number, number];
        const step = k.step ?? 1;
        // on the knob's own steps, and printed clean (0.7, not 0.7000000000000001)
        v = Number((Math.round((lo + (hi - lo) * r) / step) * step).toFixed(4));
      } else if (k.kind === "select") {
        const from = k.roll as string[];
        v = from[Math.min(from.length - 1, Math.floor(r * from.length))];
      } else v = r < (k.roll as number);
    }
    out[k.id] = k.id in config.pins ? config.pins[k.id] : v;
  }
  return out;
}
