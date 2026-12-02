/**
 * PROTO read-rework, phase 4: each page's score. A cue is a phrase of the
 * page's own words and what the page does when the voice reaches its last
 * word (fx.ts has the effects). Cues are written in reading order; a phrase
 * that is no longer in the text is reported in the console, so an edit to
 * the page cannot leave a cue hanging silently.
 *
 * The rule for writing one: the effect is the sentence, done. "The eye
 * blinks" blinks. Nothing is decoration.
 */

import type { Cue } from "./fx";

const eye: Cue[] = [
  // the opening: what the loader does, done to this page
  { on: "an eye", do: "eras" },
  { on: "eye blinks", do: "blink" },
  { on: "screen has changed", do: "eras" },
  { on: "the light", do: "eras" },
  { on: "the grain", do: "eras" },
  { on: "itself is drawn", do: "eras" },
  { on: "through the pupil", do: "dive" },

  // a painting, and its ceiling
  { on: "the only light", do: "light" },
  { on: "a ceiling", do: "bump" },
  { on: "every pixel", do: "pixels" },
  { on: "Nothing had depth", do: "flat" },
  { on: "could not defocus", do: "depth" },
  { on: "cast a shadow", do: "shadow" },
  { on: "slides behind", do: "slide" },

  // GLSL to TSL
  { on: "its own module", do: "modules" },
  { on: "one or two layers", do: "two" },
  { on: "frozen browser", do: "freeze" },
  { on: "emissive light", do: "bloom" },
  { on: "nothing blooms", do: "unbloom" },

  // the real eye, and the grid
  { on: "this eye", do: "tight" },
  { on: "looking could not", do: "grid" },
  { on: "3 mm", do: [["measure", 3, "l", "inner corner"]] },
  { on: "about 1.9", do: [["measure", 1.9, "r", "outer corner"]] },
  { on: "0.9 mm", do: [["measure", 0.9, "l2", "the render"]] },
  { on: "exist twice", do: "twin" },
  { on: "tested first", do: "untwin" },

  // the page is the light
  { on: "is the screen", do: "light" },
  { on: "183 mm tube", do: "screen" },
  { on: "from the face", do: [["screen", "far"]] },
  { on: "lights the skin", do: [["screen", "lit"]] },
  { on: "mirror image", do: [["screen", "mirror"]] },
  { on: "drives the pupil", do: [["aperture", 0.7, 500]] },
  { on: "closes fast", do: [["aperture", 0.34, 110]] },
  { on: "reopens slowly", do: [["aperture", 0.85, 1900]] },
  { on: "white page", do: [["page", "white"], ["aperture", 0.34, 160]] },
  { on: "dark terminal", do: [["page", "dark"], ["aperture", 1, 1600]] },
  { on: "enters as light", do: "light" },
  { on: "green fur", do: "fur" },
  { on: "are monochrome", do: "mono" },

  // motion: the gaze is shown only here, where the page is about it
  { on: "busy one", do: "busy" },
  { on: "It jumps", do: "jump" },
  { on: "slightly short", do: "short" },
  { on: "quite still", do: "drift" },
  { on: "corrective flicks", do: "flick" },
  { on: "its own way", do: "gazeoff" },
  { on: "half seconds", do: "blink" },
  { on: "stays calm", do: "calm" },

  // cut by a blink: the page itself changes era behind the lids, and comes back when this block ends
  { on: "by a blink", do: "blink" },
  { on: "is a blink", do: "blink" },
  { on: "switched off", do: "tubeoff" },
  { on: "for the swap", do: "swap" },
  { on: "one arrives", do: "warm" },

  // how the work was run
  { on: "shown alone", do: "solo" },
  { on: "picked the blink", do: "blink" },
];

/**
 * "How the eye reads": written with its score (lessons/how-the-eye-reads.mdx).
 * `["fig", id, command]` drives one of the page's own figures (flow.tsx).
 */
const reads: Cue[] = [
  { on: "It jumps", do: [["jump", 0]] },

  { on: "reads in stops", do: [["fig", "stops", "play"]] },
  { on: "nearly blind", do: "blind" },
  { on: "standing still", do: "tight" },
  { on: "goes backwards", do: [["fig", "stops", "regress"]] },
  { on: "little short", do: "short" },

  { on: "is sharp", do: "tight" },
  { on: "eight letters", do: [["fig", "window", "play"]] },
  { on: "a blur", do: "depth" },

  { on: "eye's aperture", do: [["aperture", 0.7, 500]] },
  { on: "bright page", do: [["page", "white"], ["aperture", 0.36, 160], ["fig", "pupil", "bright"]] },
  { on: "In the dark", do: [["page", "dark"], ["aperture", 0.9, 1600], ["fig", "pupil", "dark"]] },
  { on: "closes fast", do: [["aperture", 0.36, 110], ["fig", "pupil", "bright"]] },
  { on: "reopens slowly", do: [["aperture", 1, 1900], ["fig", "pupil", "dark"]] },

  { on: "you blink", do: "blink" },
  { on: "nothing is lost", do: [["fig", "lids", "blink"], "blink"] },
  { on: "never notice", do: [["fig", "lids", "blink"]] },

  { on: "nothing moves", do: "calm" },
  { on: "is the stop", do: "tight" },
  { on: "lit word", do: "light" },
];

/** "Inside the loader eye": the loader-eye page rewritten for the format (lessons/inside-the-loader-eye.mdx). */
const loader: Cue[] = [
  { on: "the eye blinks", do: "blink" },
  { on: "has changed", do: "eras" },
  { on: "the light", do: "eras" },
  { on: "the grain", do: "eras" },
  { on: "picture is drawn", do: "eras" },
  { on: "screen changes", do: "eras" },

  { on: "followed the cursor", do: [["jump", 4]] },
  { on: "two dimensions", do: "flat" },
  { on: "3D scene", do: "depth" },
  { on: "my own eye", do: "tight" },

  { on: "is the screen", do: "light" },
  { on: "183 millimetres", do: "screen" },
  { on: "from the face", do: [["screen", "far"]] },
  { on: "lights the skin", do: [["screen", "lit"]] },
  { on: "mirror image", do: [["screen", "mirror"]] },
  { on: "follows the page", do: [["aperture", 0.7, 500]] },
  { on: "white page closes it", do: [["page", "white"], ["aperture", 0.36, 160], ["fig", "pupil", "bright"]] },
  { on: "opens it wide", do: [["page", "dark"], ["aperture", 0.9, 1600], ["fig", "pupil", "dark"]] },
  { on: "reopens slowly", do: [["aperture", 1, 1900], ["fig", "pupil", "play"]] },

  { on: "this eye", do: "tight" },
  { on: "millimetre grid", do: "grid" },
  { on: "about 3 millimetres", do: [["measure", 3, "l", "inner corner"]] },
  { on: "about 1.9", do: [["measure", 1.9, "r", "outer corner"]] },
  { on: "only 0.9", do: [["measure", 0.9, "l2", "the render"]] },

  { on: "busy one is worse", do: "busy" },
  { on: "does not glide", do: "jump" },
  { on: "slightly short", do: "short" },
  { on: "quite still", do: "drift" },
  { on: "corrective flicks", do: [["flick"], ["fig", "stops", "play"]] },

  { on: "is a blink", do: [["blink"], ["fig", "lids", "blink"]] },
  { on: "switched off", do: "tubeoff" },
  { on: "for the swap", do: "swap" },
  { on: "warmed up", do: "warm" },

  { on: "one layer at a time", do: "solo" },
  { on: "said yes", do: "blink" },
];

/** By the prototype's page key (?p=). */
export const SCORES: Record<string, Cue[]> = { eye, reads, loader };
