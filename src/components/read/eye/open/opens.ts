/**
 * Which words open, page by page, and into what (acts.ts; skill read-lesson).
 * A phrase is the page's own words, listed in reading order; it is looked for
 * after the one before it, as a lesson's cues are. A phrase that is not in the
 * text is reported in the console.
 *
 * The test for every line here: is what opens the thing the words name? If it
 * only decorates the sentence, it goes.
 */

import { ERAS, type Frame, type Open } from "./acts";

export interface OpenLine {
  on: string;
  open: Open;
}

const poster = (era: string) => `/eye/posters/${era}-wide.avif`;
/** The same part of the face, ten times: only the screen in front of it changes. */
const part = (x: number, y: number, z: number): Frame[] => ERAS.map((e) => ({ src: poster(e), cap: e, at: [x, y, z] }));
const EYES: Frame[] = ERAS.map((e) => ({ src: poster(e), cap: e }));
const HOMES: Frame[] = ERAS.map((e) => ({ src: `/eye/screens/${e}.webp`, cap: `This site's home page in ${e}`, size: 4 / 3 }));

const wall: Open = { do: "wall", frames: EYES };
const homes: Open = { do: "print", frames: HOMES, w: 440, shape: 4 / 3 };
const one = (src: string, cap: string, size = 16 / 9, w?: number): Open => ({ do: "print", frames: [{ src, cap, size }], w });
const close = (era: string, x: number, y: number, z: number, cap: string): Open => ({ do: "print", round: true, frames: [{ src: poster(era), cap, at: [x, y, z] }] });

const GRID = 640 / 594;
const mine: Open = one("/making/loader-eye/grid-yours.webp", "My own eye, the photograph", GRID, 380);
/** The photograph and the render, on the same grid and at the same scale: run along the words to go from one to the other. */
const mineToRender: Open = {
  do: "print",
  by: "fade",
  w: 400,
  shape: GRID,
  frames: [
    { src: "/making/loader-eye/grid-yours.webp", cap: "The photograph", size: GRID },
    { src: "/making/loader-eye/grid-ours.webp", cap: "The render", size: GRID },
  ],
};
const cut = (by: "fade" | "slide" | "blink"): Open => ({ do: "print", by, w: 420, frames: [{ src: poster("1970"), cap: "1970" }, { src: poster("1981"), cap: "1981" }] });
const painted: Open = {
  do: "print",
  w: 420,
  frames: [
    { src: "/making/loader-eye/gen2-glsl-1970.webp", cap: "The painted eye, 1970" },
    { src: "/making/loader-eye/gen2-glsl-2003.webp", cap: "The painted eye, 2003" },
  ],
};

/** /notebook/variation-keeps-me-alive. Nearly all of it is done with the essay's own words. */
const variation: OpenLine[] = [
  { on: "Same day copied over and over", open: { do: "copies", of: "block" } },
  // the lists are the ones he names: three brushes, three pastes, five pairs of shoes
  { on: "I pick a brush, I pick a paste", open: { do: "roll", one: "morning", slots: [["medium soft", "ultra soft", "whatever the shop had"], ["mint", "salt", "ayurvedic"], ["sport shoe", "hiking shoe", "sneakers", "casual one", "breathable one"]] } },
  { on: "in a hiking shoe", open: { do: "walk", gait: "heavy" } },
  { on: "in a sneaker", open: { do: "walk", gait: "light" } },
  { on: "Warm", open: { do: "lamp", kind: "warm" } },
  { on: "cool", open: { do: "lamp", kind: "cool" } },
  { on: "dim", open: { do: "lamp", kind: "dim" } },
  { on: "whatever I feel that day", open: { do: "lamp", kind: "mood" } },
  { on: "every shower is the same shower", open: { do: "copies", of: "phrase" } },
  { on: "The one I can't picture", open: { do: "unsee" } },
  { on: "mountain person", open: { do: "mountain" } },
  { on: "11pm", open: { do: "lamp", kind: "night" } },
  { on: "my ukulele", open: { do: "strings" } },
  { on: "will interlink", open: { do: "thread", to: ["specialist", "generalist", "creativity", "taste", "idea", "opinion", "opinions"] } },
  { on: "treadmill with scenery", open: { do: "orbit", text: "waking up · brushing · taking a bath · same vehicle · same people · same lunch · getting home · eating something · sleeping · " } },
  { on: "1970 to 2026", open: wall },
  { on: "in different eras", open: homes },
  { on: "We are many things", open: { do: "eras" } },
  { on: "get lost to explore", open: { do: "lost" } },
  { on: "feel like water", open: { do: "water" } },
];

const insideLoader: OpenLine[] = [
  { on: "as big as your screen", open: one(poster("2003"), "The loader, 2003") },
  { on: "the light", open: { do: "print", round: true, frames: part(27, 64, 3.4) } },
  { on: "the grain", open: { do: "print", round: true, frames: part(33, 60, 9) } },
  { on: "picture is drawn", open: { do: "print", round: true, frames: part(50, 58, 2.9) } },
  { on: "all ten eras", open: wall },
  { on: "a painting", open: painted },
  { on: "a photo of my own eye", open: mine },
  { on: "real home page", open: homes },
  { on: "brightest thing in the cornea", open: close("2003", 50, 57, 3.6, "The page, mirrored in the cornea") },
  { on: "gave a photo of my own", open: mine },
  { on: "In the render", open: mineToRender },
  { on: "The lids are shut", open: cut("blink") },
];

const loaderEye: OpenLine[] = [
  { on: "fills the whole screen", open: one(poster("2003"), "The loader, 2003") },
  { on: "the light", open: { do: "print", round: true, frames: part(27, 64, 3.4) } },
  { on: "the grain", open: { do: "print", round: true, frames: part(33, 60, 9) } },
  { on: "itself is drawn", open: { do: "print", round: true, frames: part(50, 58, 2.9) } },
  { on: "a tiny curved mirror", open: close("2003", 50, 57, 3.6, "The page, mirrored in the cornea") },
];

const phosphor: OpenLine[] = [
  { on: "in a dark room", open: { do: "lamp", kind: "night" } },
  { on: "your own page", open: close("1970", 50, 58, 3.4, "The terminal, in the cornea") },
  { on: "cursor in the pupil", open: close("1970", 50, 60, 7, "Type here") },
  { on: "real 1970 home", open: one("/eye/screens/1970.webp", "The 1970 home, as captured", 4 / 3, 440) },
  { on: "same dark brown", open: { do: "print", round: true, by: "fade", w: 260, frames: [{ src: poster("1970"), cap: "Under the 1970 tube", at: [41, 66, 5] }, { src: poster("2003"), cap: "The same iris in 2003", at: [41, 66, 5] }] } },
  { on: "misses so much detail", open: { do: "ascii", src: poster("1970"), cap: "The 1970 poster, set in characters" } },
];

const blinkCut: OpenLine[] = [
  // the two ways that lost and the one that won, each worked by hand
  { on: "two faces at the same time", open: cut("fade") },
  { on: "looks like a card", open: cut("slide") },
  { on: "we used a blink", open: cut("blink") },
  { on: "across many eras", open: wall },
];

const calm: OpenLine[] = [
  { on: "12 steps a second", open: { do: "grain" } },
  { on: "zooms or breathes", open: { do: "breathe" } },
  { on: "and jumps again", open: { do: "fx", calls: [["jump", 0]] } },
  { on: "looks like a photo", open: one(poster("1970"), "1970, held still") },
];

const glslEye: OpenLine[] = [
  { on: "the same flat rectangle", open: painted },
  { on: "out of focus", open: { do: "fx", calls: ["depth"] } },
  { on: "cast a shadow", open: { do: "fx", calls: ["shadow"] } },
];

const gridMeasure: OpenLine[] = [
  { on: "which part is wrong", open: mineToRender },
  { on: "the eye gives you that", open: { do: "fx", calls: ["grid"] } },
  { on: "In my photo both corners", open: mine },
  { on: "about 3 mm", open: { do: "fx", calls: [["measure", 3, "l", "inner corner"]] } },
  { on: "about 1.9", open: { do: "fx", calls: [["measure", 1.9, "r", "outer corner"]] } },
  { on: "0.9 mm low", open: { do: "fx", calls: [["measure", 3, "l", "the photograph"], ["measure", 0.9, "l2", "the render"]] } },
];

const pageLight: OpenLine[] = [
  { on: "real home page", open: homes },
  { on: "key light on the skin", open: { do: "fx", calls: ["light"] } },
  { on: "brightest thing in the cornea", open: close("2003", 50, 57, 3.6, "The page, mirrored in the cornea") },
  { on: "size of the pupil", open: { do: "fx", calls: [["aperture", 0.34, 140]] } },
];

const onePerson: OpenLine[] = [
  { on: "only the screen changes", open: wall },
  { on: "2009's warm photo", open: close("2009", 30, 60, 3, "Skin in 2009") },
  { on: "1981's two colours", open: close("1981", 30, 60, 3, "The same skin in 1981") },
  { on: "1970's green", open: close("1970", 30, 60, 3, "And in 1970") },
];

const realEye: OpenLine[] = [
  { on: "a photo of mine", open: mine },
  { on: "how thick the rims are", open: one("/making/loader-eye/r6-corner.webp", "Top left, the photograph; right, the rebuilt corner", 1280 / 1534, 340) },
];

const svgMark: OpenLine[] = [{ on: "move across to travel", open: wall }];

const wholeFace: OpenLine[] = [
  { on: "a frosted sheet", open: { do: "frost" } },
  // the six things to look for, each found on the 2003 poster
  { on: "A brow hair", open: close("2003", 27, 16, 7, "Brow hairs") },
  { on: "a pore", open: close("2003", 45, 29, 9, "Pores, under the brow") },
  { on: "the lid fold", open: close("2003", 45, 36, 5, "The fold of the upper lid") },
  { on: "one lash", open: close("2003", 37, 42, 8, "Upper lashes") },
  { on: "an iris fibre", open: close("2003", 42, 70, 8, "The iris, low on the left") },
  { on: "page in the cornea", open: close("2003", 50, 57, 3.6, "The 2003 page, mirrored") },
];

const noWords: OpenLine[] = [{ on: "a block cursor", open: close("1970", 50, 60, 5, "1970's sign") }];

const worker: OpenLine[] = [
  { on: "worst tap took 4.1 s", open: { do: "clock", seconds: 4.1 } },
  { on: "under 200 ms", open: { do: "clock", seconds: 0.2 } },
];

const ascii70: OpenLine[] = [
  { on: "rows of dot-matrix characters", open: { do: "ascii", src: poster("1970"), cap: "The 1970 poster, set in characters" } },
  { on: "still the green phosphor one", open: one(poster("1970"), "The 1970 that shipped") },
];

const opening: OpenLine[] = [
  { on: "a 2 KB still", open: one("/eye/posters/1970-shut-wide.webp", "The still itself") },
  { on: "the lids open", open: { do: "fx", calls: ["blink"] } },
];

/** The parts of an eye that page lists, each found on this one. */
const proceduralEye: OpenLine[] = [
  { on: "relief of the skin", open: close("2003", 45, 29, 9, "Skin, under the brow") },
  { on: "the wet rim", open: close("2003", 40, 80, 8, "The lower rim") },
  { on: "vessels in the white", open: close("2003", 33, 63, 9, "Vessels, by the inner corner") },
  { on: "the depth of the iris", open: close("2003", 42, 70, 8, "The iris, low on the left") },
  { on: "the way lashes clump", open: close("2003", 37, 42, 8, "Upper lashes") },
];

const loaderWords: OpenLine[] = [
  { on: "The eye acting it out", open: { do: "fx", calls: ["blink"] } },
  { on: "how the picture is drawn", open: { do: "print", round: true, frames: part(50, 58, 2.9) } },
  { on: "one small sign in the pupil", open: close("1970", 50, 60, 5, "1970's sign") },
];

const experience: OpenLine[] = [
  {
    on: "the first logo",
    open: {
      do: "print",
      w: 320,
      shape: 1,
      frames: [
        { src: "/work/spera-platform/swallow-study.webp", cap: "A swallow, studied", size: 1 },
        { src: "/work/spera-platform/kept-sketch.webp", cap: "The sketch that was kept", size: 640 / 600 },
      ],
    },
  },
  {
    on: "UX strategy and the design",
    open: {
      do: "print",
      w: 300,
      shape: 0.8,
      frames: [
        { src: "/work/square-bridge/05-whole-flow.webp", cap: "The whole flow", size: 1121 / 1600 },
        { src: "/work/square-bridge/06-student-onboarding.webp", cap: "Student onboarding", size: 1186 / 1600 },
      ],
    },
  },
];

/** The old site itself: each phrase opens the picture of the version it is talking about. */
const old = (hash: string, cap: string): Open => one(`/making/evolution/${hash}.webp`, cap, 1.6, 460);
const siteChanged: OpenLine[] = [
  { on: "a coffee stain", open: old("dd34b6a", "The desk, 12 June 2025") },
  { on: "the colours, the fonts and the borders changed", open: old("971a76b", "The same desk in 1995, 7 December 2025") },
  { on: "a detective file about me", open: old("948fa80", "The case file, 28 December 2025") },
  { on: "three hats", open: old("26114e6", "The hats, 12 February 2026") },
  { on: "torn down the middle", open: old("f54d93b", "The torn page, 8 April 2026") },
  { on: "a GeoCities page with a guestbook", open: old("0348db0", "1995, 24 May 2026") },
  { on: "the bottom became the lower lid", open: { do: "fx", calls: ["blink"] } },
];

/** By the page's key: a making-of or practice slug, or `notebook-<slug>` for an essay. */
export const OPENS: Record<string, OpenLine[]> = {
  "notebook-variation-keeps-me-alive": variation,
  "how-the-site-changed": siteChanged,
  "inside-the-loader-eye": insideLoader,
  "loader-eye": loaderEye,
  "1970-phosphor": phosphor,
  "blink-cut": blinkCut,
  calm,
  "glsl-eye": glslEye,
  "grid-measure": gridMeasure,
  "page-is-the-light": pageLight,
  "one-person": onePerson,
  "real-eye-photo": realEye,
  "svg-eye-mark": svgMark,
  "whole-face": wholeFace,
  "no-words": noWords,
  "worker-host": worker,
  "1970-as-ascii": ascii70,
  "opening-rounds": opening,
  "procedural-eye": proceduralEye,
  "loader-words": loaderWords,
  experience,
};
