# Read MDX: research for better long-form pages

> Research only, 2026-12-02. Nothing here is built. It feeds `docs/READ_EYE_PLAN.md` (phases 4–6) and must obey `.claude/skills/read-directory` and `.claude/skills/read-lesson`: ordinary blog style, era tokens give colour and face only, no boxes, panels or shadows, calm (nothing moves unless the reader caused it), linkage matters.

## Contents

1. What mdxcn gives, and where it stops
2. Reference sites and what to take from each
3. Readability numbers
4. A component set for Read
5. Fixes for the current pages, in order

---

## 1. mdxcn.dev

Source: https://mdxcn.dev, catalogue at https://mdxcn.dev/llms.txt, repo `shadcn-labs/mdxcn`.

**What it is.** Figures drawn with text characters (█ ░ ├ └ and dashes), copied into the project through the shadcn CLI (`shadcn add https://mdxcn.dev/r/all.json`), no npm package. One figure can be written as an MDX tag, a Comark block, or a fenced ASCII block for places that cannot render React (READMEs, PRs). It ships an agent skill so an AI picks the figure.

**What it offers.**

| Group | Components |
|---|---|
| Content blocks | Callout, Quote, Steps, Terminal, Changelog, **Annotate** (code with numbered notes on lines), Decision, Chat, Env, Endpoint, Keys, Faq |
| Graphs | Flow, Timeline, Tree, Gantt, Board, Stat, Spec, Check, Diff, Kpi, Table, Sheet, Compare, Matrix, Invoice, Rank, Funnel, **Slope** (before/after per row), Bullet, Score, Waterfall, Stack, Spark, Plot, Meter, Waffle, Cells, Bars, Heatmap, Activity, Uptime, Calendar, Timer, Countdown |
| Frame | `graph-frame`: dashed border with `+` corners and `[ TITLE ]`; `frame="corners" | "rule" | "none"` |

**Its own rules.** Geist Mono everywhere; one accent (`--graph-accent`), `duo`/`multi` palettes opt-in; motion is opacity and transform at about 220 ms, no loops; `**bold**` = current/chosen (accent), `*italic*` = next/rejected (recedes).

**What this site already has.** Ten of them copied into `src/registry/default/` (Callout, Compare, Frame, Kpi, Spec, Stat, Table, Timeline, Tree, Quote, Steps), themed from era tokens in `mdxcn.css`, wrapped with `frame="rule"` in `src/components/figures/index.tsx`, scroll-in fades off (`graph-motion.ts`).

**Where it falls short for kiruk.in.**

- **It is a kit for documentation and reports**, not for essays. Most of the catalogue is dashboards (Uptime, Invoice, Funnel, Endpoint). It has nothing for the parts of long-form reading that matter here: notes in the margin, a definition on a word, a number the reader can move, a figure whose parts are named in the text, a before/after you can flip.
- **It has no margin.** Every block sits in the column. There is no sidenote, no rim, no gutter layout. The site's whole reading idea (the rims are the eye's edge) has no counterpart in it.
- **It does not talk to the text.** Figures don't know about words in the paragraph and words don't point at parts of figures. The lesson format needs that link in both directions (the score's `["fig", id, command]`).
- **One face, one look.** Geist Mono and a dashed frame are its identity. Here the face must come from the era; a dashed frame in 2013 Helvetica reads as a borrowed style. `frame="rule"` helps, but the `[ TITLE ]` convention is still mdxcn's voice, not the site's.
- **The callout is a box** in its default form; with `frame="rule"` it becomes two dashed rules, which is still a container.
- **No reading modes.** Nothing in it knows about Read / Scroll / Listen, a reading line, or narration.
- **Annotate is the one to study:** numbered notes tied to lines of code is the closest thing to a sidenote it has.

Keep using its graphs for data (Timeline, Stat, Spec, Table, Tree, Slope, Compare). Build the reading layer below yourself.

---

## 2. Reference sites

| Site | Take this | Leave this |
|---|---|---|
| **Bartosz Ciechanowski** (https://ciechanow.ski/mechanical-watch/) | 1. A lead-in sentence before each figure that says what to do and what to watch ("In the demonstration below, you can…"). 2. **Colour-coded terms**: a part's name in the text wears the same colour as that part in the figure. 3. Build the whole from parts: one figure per mechanism, then the assembly. 4. A real-scale reference (a credit-card outline). 5. One global pause for all motion. | Dozens of WebGL figures per page; heavy for this site's calm pages |
| **Josh W. Comeau** (https://www.joshwcomeau.com/css/interactive-guide-to-flexbox/) | 1. Small inline widgets right after the sentence they prove (a toggle, a width slider, "drag me"). 2. **Live readouts** in words ("Reduced by: 0%") that update as you play. 3. Progressive disclosure: "Bonus" sections and "show axis" toggles. 4. Link-to-heading anchors. | Boxed asides with icons and emoji; editable code playgrounds (too much chrome) |
| **Distill** (https://distill.pub/guide/) | 1. **Layout widths as named classes**: body, middle, page, screen, plus a gutter for marginalia (`l-body`, `l-page`, `l-screen`, `l-gutter`). 2. Hover cards for footnotes and citations. 3. An appendix with sources, generated from the cites. | Academic front matter |
| **Gwern.net** (https://gwern.net/design) | 1. **Sidenotes** in the margin on wide screens, floating notes on narrow. 2. **Link previews** on hover (desktop) or tap (phone), recursive. 3. Dotted underline = "this has an annotation", solid = plain link. 4. **Backlinks** with the sentence they came from; a link bibliography. 5. **Semantic zoom**: title → summary → headings → margin notes → body → popups, so the reader picks the depth. 6. Margin notes as short summaries beside paragraphs. 7. Small caps; drop caps as a theme. | Link icons on every link; the sheer density |
| **Tufte CSS** (https://edwardtufte.github.io/tufte-css/) | 1. **Sidenote** (numbered) vs **margin note** (unnumbered) as two kinds. 2. On phones, notes are hidden behind a toggle (label + checkbox), so they cost nothing until asked. 3. **Newthought**: a section's first words in small caps instead of a heading. 4. Figures in three widths: in the column, in the margin, full width. 5. Links in text colour, underlined. | Its fixed serif look (eras decide the face here) |
| **Bret Victor, Explorable Explanations** (https://worrydream.com/ExplorableExplanations/) | 1. **Reactive document**: numbers in the text are live; drag one and the sentences that depend on it update. 2. Adjustable values are marked (underline, one colour); results appear in the next sentence. 3. Contextual lookup without leaving the page. 4. The author still leads; the reader plays inside the argument, not in a sandbox. | — |
| **Maggie Appleton** (https://maggieappleton.com/garden-history) | 1. **Growth stage** (seedling / budding / evergreen) and "planted / last tended" dates on each page. 2. Backlinks and "mentions around the web" at the foot. 3. Hand-drawn diagrams as the explanation, not decoration. | — |
| **The Pudding** (https://pudding.cool/process/scrollytelling-sticky/) | 1. A figure held with `position: sticky` only inside its own section, released when the steps end. 2. Steps fire when text enters view; JS only watches, CSS holds. 3. Without sticky support, everything falls back to source order. | Side-by-side text/graphic (Stage was tried here and removed) |
| **Rauno Freiberg** (https://rauno.me/craft/interaction-design) | 1. **Frequency vs novelty**: no motion on things done often. 2. Interruptible motion. 3. Respond during the gesture, not after a threshold. 4. Motion starts from its source (spatial consistency). 5. **Scroll landmarks** / minimap for long pages. | — |
| **Effect Institute** (https://www.effect.institute/, https://github.com/kitlangton/effect-institute) | Already absorbed (see `READ_EYE_PLAN.md`): words as triggers (`on("word")`), word timings as data beside audio, `.focus()` that dims other lines, one press plays one section. Still worth taking: **focus on code lines** as a step, and drafts hidden from the build (`draft: true`). | The two-pane app shell |

Patterns that recur in all of them: **the margin carries the second layer** (notes, previews, summaries), **the text names what the figure shows**, **depth is the reader's choice**, and **links go both ways**.

---

## 3. Readability numbers

### Measure (characters per line)

- Target **60–75 characters** for body text; 45–90 is the acceptable range (Butterick, https://practicaltypography.com/line-length.html: "two to three alphabets"). Bringhurst's ideal is 66.
- The same box width gives very different counts by face. Read's column is `46rem` (736 px). At the current 20 px body, estimated characters per line (average lowercase width, so ±10%):

| Era | Body face | Approx. avg char width | Chars per line at 736 px | Verdict |
|---|---|---|---|---|
| 1970 | IBM Plex Mono | 0.60 em (exact) | ~61 | good |
| 1981 | Pixelify Sans | ~0.55 em | ~67 | good |
| 1991 | Times New Roman | ~0.42 em | ~88 | too long |
| 1995 | Comic Sans | ~0.52 em | ~71 | ok |
| 1997, 2003 | Verdana | ~0.57 em | ~65 | good |
| 2000 | Arial | ~0.48 em | ~77 | long |
| 2009, 2013 | Helvetica Neue | ~0.48 em | ~77 | long |
| 2026 | Geist | ~0.50 em | ~74 | upper edge |

- So set the measure **in em, per era**, not one rem value. `ch` doesn't fix it: `1ch` is the width of "0", which is wider than average lowercase in proportional faces, so `65ch` gives 70–80 real characters there (and exactly 65 in mono).

### Line height

| Text | Value | Why |
|---|---|---|
| Body, sans at 17–20 px | 1.55–1.65 | Long lines need more; short lines less |
| Body, serif (1991 Times) | 1.5–1.55 | Smaller x-height, reads fine tighter |
| Body, mono (1970 Plex Mono) | 1.65–1.7 | Even character widths make lines look denser; glow spreads into the gap |
| Captions, notes (14–15 px) | 1.45–1.5 | |
| h2 / h3 | 1.1–1.25 | |
| Display (VT323 titles) | 0.95–1.05 | |

WCAG 1.4.12 (Text Spacing): the page must survive a reader forcing line-height 1.5, paragraph spacing 2× font size, letter spacing 0.12 em, word spacing 0.16 em, with nothing clipped. Check figures with fixed heights (pretext figures are fine because they re-set; line-clamped summaries are not).

### Paragraphs and headings

- Paragraph gap **1em** (no indent) or indent **1em** with no gap; not both. Current gap is 0.8em.
- Heading rhythm by proximity: space above a heading **at least 2.5×** the space below it, so it belongs to what follows. h2 ≈ 2.75–3.5em above, 0.6–0.8em below; h3 ≈ 2em above, 0.4–0.5em below.
- Each heading level must differ from body by size **and** one other thing (face, weight or colour). Body 20 px → h3 ≥ 22–24 px, h2 ≥ 28 px.

### Size

- Body **17 px on phones, 19–20 px on desktop**, fluid between: `font-size: clamp(1.0625rem, 0.95rem + 0.45vw, 1.25rem)` (17 px at 375 px wide, 20 px from about 1150 px).
- Nothing a reader must read below **12 px**; small caps labels need **12–13 px with 0.1–0.14em tracking**. All-caps at 10–11 px in a mono or pixel face with glow is the hardest text on the site.

### Monospace body (1970)

- Mono words are wider and every letter takes the same room, so: measure in `ch` is exact (aim **60–66 ch**), keep the text ragged-right, never justify, avoid `hyphens: auto` (breaks show more in mono).
- Weight contrast is weak in Plex Mono; use the accent or VT323 for emphasis inside headings, and 500/600 for bold in body (700 bleeds with glow).
- Italic Plex Mono is legible but changes texture a lot; fine for short quotes, not for whole paragraphs.

### Green on black

- Contrast is not the problem; excess is. Computed WCAG ratios on `#000`: text `#00ff41` ≈ **15.4:1**, muted `#3dcc4a` ≈ **9.9:1**, live orange `#ff8a2a` ≈ **8.9:1**. All pass AAA (7:1).
- The problem is **halation**: bright saturated text on pure black blooms, worse for readers with astigmatism, and the body already carries a two-layer glow (`text-shadow: 0 0 6px …35%, 0 0 18px …12%`). Keep the glow on display type; remove or nearly remove it on body text and small text.
- On dark eras (1970, 1997, 2009), `-webkit-font-smoothing: antialiased` thins light-on-dark text on macOS, which helps the same problem.

### Wrapping and hyphens

- `text-wrap: balance` on headings, captions, pull quotes, kickers (Chromium balances ≤ 6 lines, Firefox ≤ 10; MDN https://developer.mozilla.org/en-US/docs/Web/CSS/text-wrap).
- `text-wrap: pretty` on body paragraphs and list items (avoids one-word last lines). Costs a little layout time; fine for prose.
- `hyphens: auto` only at phone widths and only for proportional faces, with `lang="en"` on the page. Leave it off for 1970.
- `hanging-punctuation: first` is Safari-only; for an opening quote mark use a negative `text-indent` on the pull quote instead.

---

## 4. A component set for Read

The idea that ties them: **the column is where the eye fixates; the rims are its periphery.** What you see out of the corner of your eye (notes, definitions, previews, sources) lives on the rims, at the height of the line it belongs to. What you look straight at (text, figures) stays in the column. Nothing is boxed: separation is space, a hairline, small caps or the accent.

Rules every component keeps:

- Works with JS off and to an agent (plain text fallback in source order).
- Era tokens only (`--text-main`, `--text-muted`, `--read-accent`, `--font-heading`, `--font-main`). 1970's "live" colour is `#ff8a2a`.
- Moves only when the reader caused it (pointer, key, scroll in Scroll mode, voice in Listen mode).
- On phones the rims collapse; whatever lived on a rim unfolds **inline under its paragraph** on tap (Tufte's toggle).
- Lesson cues use the dotted underline. **No other component may use a dotted underline**, or the reader can't tell "this does something" from "this explains something".

| # | Name | What it does | Why it fits the eye | Read | Scroll | Listen |
|---|---|---|---|---|---|---|
| 1 | `RimNote` (`<Note>`) | A numbered sidenote. A small accent numeral in the text; the note sits on the right rim at that line. Phone: tap the numeral to unfold it under the paragraph. | Peripheral vision: there, but not where you are looking | Note at 72% strength; full when its numeral is hovered/focused | Note reaches full strength while its line is on the reading line, then falls back | Not narrated by default (`say` to opt in); its numeral lights when the voice passes it |
| 2 | `Gloss` | An unnumbered margin note: a 3–8 word summary beside a paragraph (Gwern's margin notes). Lets a skimmer read the rims alone. | The rim as the "skim" layer: semantic zoom | Static, muted | Same as RimNote | Never narrated |
| 3 | `Term` | A word with a definition. Marked by a thin solid underline at 30% (not dotted). Hover/focus shows the definition on the rim at that line, not in a floating box. Terms are collected into a page-foot "Words on this page" and a site glossary that links back to every page using them. | A glance sideways to check a word, without leaving the line | Hover/focus/tap | Same | Voice reads the word only; the definition appears on the rim if the reader hovers |
| 4 | `Dial` (live number) | A number in the sentence the reader can drag or arrow-key (`role="slider"`). Other numbers bound to it in the same paragraph update; a bound figure follows. `<Dial bind="pupil" value={2} min={2} max={8} unit="mm" />` | Victor's reactive document; the reader sets the light, the pupil answers | Accent colour, hairline under, `cursor: ew-resize`; works by hand | The score may sweep it once as it crosses the line, then hands it back | Voice says the authored value; a cue may sweep it |
| 5 | `Look` (annotated figure) | A picture with numbered spots. The same numbers sit beside phrases in the caption or text; hovering a phrase lights its spot, and the reverse. No frame: the picture bleeds to the column, caption below. | "Where to look" is fixation; Ciechanowski's colour-coded parts | Pointer only | Spots light in order as their phrases pass the line | Each spot lights as its phrase is spoken |
| 6 | `Blink` (before/after) | Two states of one picture in one frame. Press-and-hold, Space, or a cue swaps them; a short lid wipe (top and bottom edges closing to a line and opening) does the swap. Optional `seam` mode: drag a vertical seam. | Astronomers found moving objects with a **blink comparator**; the eye blinks to compare | Hold to see B | Shows A, blinks to B once at the line | Blinks on the cue word ("then", "now") |
| 7 | `Aside` (callout without a box) | A note, caution or "why". A small-caps label hangs in the left gutter outside the measure ("NOTE", "WHY"); the text stays in the column in text colour. No background, no border. | Out of the main line of sight but in the same line of text | Static | Recedes like any block | Read in a lower, shorter way: a pause, the label, the text |
| 8 | `Pull` (pull quote) | One sentence from the page repeated large, in the heading face, hanging into the left rim. `aria-hidden` (a duplicate). | The line that stays with you after the eye moves on | Static | Static | Never narrated (it repeats text) |
| 9 | `Code` (with notes) | Code in the era's mono with `// [1]` markers; notes sit on the rim at their line (mdxcn's Annotate, moved to the rim). Hovering a note lights its lines and dims the rest to 45% (Effect Institute's `.focus`). Line numbers in muted, a hairline left of the code, no background. In 1970 the code is set 1 step smaller than body so it reads as different text in the same face. | Focus: one line sharp, the rest soft | Hover/focus on notes | Notes light in order as lines pass | `focus` steps on cue words |
| 10 | `Seen` (link preview + backlinks) | Links to other Read pages show kind, date and one line on the rim at that height (replaces `.mk-ref__tip`'s floating box). At the foot, "Seen from": every page that links here, with its sentence. | Linkage both ways; the eye takes in the next page before going | Hover/focus; tap on phone opens the inline line, second tap follows | Same | Voice reads the link text only |
| 11 | `Source` (citation) | A cite in the text: a small superscript in muted. Rim shows author, title, year. Collected into the foot's Sources (exists as `.mk-sources`). | Periphery again | Hover/focus | Same | Not narrated |
| 12 | `Opener` (newthought) | A section's first words in small caps after the section number (Tufte newthought). Optional drop cap only in eras whose medium had one (1991 print-like, not 1970). | Where the eye lands after a jump: a clear landing for a return sweep | Static | Static | The voice pauses before it |
| 13 | `ToScale` | Draws a length at real size on the reader's screen (mm grid, a pupil at 2 and 8 mm) with a note that it uses the screen's assumed density. Exists as the `measure` effect; make it a figure an author can place. | The grid on Arun's eye photo; Ciechanowski's credit card | Pointer to change | Sweeps once | On cue |
| 14 | `Hold` (step figure) | A figure with numbered states, held `sticky` only inside its own section (Pudding), released when the section ends. Text steps through it; numerals under it let the reader step by hand. | One fixation held while the words change around it | Numerals by hand | Steps change as paragraphs pass the line | Steps on cue words |
| 15 | `Stage` of growth (page meta) | Page header line: "draft / tended / settled" and "first written · last tended" dates (Maggie Appleton). Practice pages already have `review: true`. | How sharp the page's focus is yet | Static | Static | Read once at the top with the title |

Open choices for Arun (build both, let him look): whether rim notes are numbered with digits or with the accent dot; whether `Blink` uses the real navbar lids or a lid wipe inside the figure; whether `Hold` breaks the "one column, no stage" rule (it stays in the column, but it does stick).

---

## 5. Fixes for the current pages, in order

Values read from `src/components/blog/MdxComponents.tsx`, `src/app/globals.css`, `src/components/read/read.css`, `src/app/making/making.css`, `src/proto/read-rework/*.css`.

### Do first

| # | Where | Now | Change to | Why |
|---|---|---|---|---|
| 1 | `read.css` `.read-article > *`, `.read-skill > *`, `.read-article .work-read`, `rr.css` `.rr-body > div > *` | `max-width: 46rem` for every era | `max-width: var(--read-measure, 34em)`; per era: 1970 `36em` (≈60 ch mono), 1991 `30em`, 1997/2003 Verdana `35em`, 1981 `35em`, others `33em` | One rem width gives 61 chars in 1970 and ~88 in 1991 |
| 2 | `MdxComponents` `li` | `color: var(--text-muted); line-height: 1.4` | `color: var(--text-main); line-height: inherit` (1.6) and `text-wrap: pretty` | List items are body text; muted + tighter makes lists read as second class |
| 3 | `MdxComponents` `ul` | `list-none`, no marker anywhere | `list-style: disc; padding-left: 1.25em` with `li::marker { color: var(--text-muted) }`; gap `0.4em` between items | Without markers a list reads as short paragraphs |
| 4 | `MdxComponents` `h3` | `text-xl` = 20 px, same as body at md; `mt-6 mb-2` | `font-family: var(--font-heading); font-size: 1.375rem` (`× var(--read-display)`), `font-weight: 600`, `margin: 2em 0 0.45em` | h3 is the same size as body and only differs by colour |
| 5 | `globals.css` `.era-blog-surface[data-era-surface='1970']` | `text-shadow: 0 0 6px rgba(0,255,65,.35), 0 0 18px rgba(0,255,65,.12)` on all text | Body `p, li, figcaption, small text`: `text-shadow: 0 0 2px rgba(0,255,65,.18)` (or none); keep the full glow on `h1–h3`, titles, VT323 | Halation; 15:1 contrast already |
| 6 | `MdxComponents` `p` | `text-lg md:text-xl` (18 → 20 px step at 768 px), `my-4` (16 px) | `font-size: clamp(1.0625rem, 0.95rem + 0.45vw, 1.25rem); margin-block: 0 1em; text-wrap: pretty` | No jump at a breakpoint; 1em paragraph gap |
| 7 | Boxes left on Read pages (rule 2) | `MdxComponents` `img`: `border-2 bg-card p-1`; inline `code`: `border bg-card`; table cells: `border` all round; `making.css` `.mk-frame`, `.mk-gen`, `.mk-marks figure`, `.mk-card`, `.mk-ref__tip`, `.mk-hub__start` (2 px borders + `--bg-card`); `read.css` `.read-draft` (tinted panel) | Images: no frame. Inline code: `background: color-mix(in oklch, var(--text-main) 8%, transparent)`, no border, `padding: 0 .2em`. Tables: horizontal hairlines only (`border-bottom: 1px solid var(--read-rule)`). Gens/cards: hairline above, space below. Link tip: move to the rim (component 10). Draft note: accent small-caps label + text, no fill | "No boxes: no panels, borders, shadows" |

### Then

| # | Where | Now | Change to | Why |
|---|---|---|---|---|
| 8 | Small labels | `.mk-label` 11 px, `.mk-card__kind` 10 px, `.read-kicker` 0.72rem (11.5 px), `globe.css .gl-name small` and `rr.css .rm-shelf` 0.66rem (10.6 px), `island.css .isl` 0.6875rem (11 px), `flow.css .fl-scale` 0.72rem | Floor at `0.75rem` (12 px), tracking `0.12em`; 1970 `0.8125rem` (13 px) because Plex Mono caps with glow fill in | Smallest text on the site is in the hardest face |
| 9 | `.era-blog-surface` 1970 body `line-height` | 1.6 (from `MdxComponents` `p`) | `1.7` for 1970 only; 1991 `1.55`; others keep `1.6` | Mono reads dense; Times reads fine tighter |
| 10 | Blockquote | Two rules fight: `globals.css` (2 px accent left border, muted italic, 1.05em) and `MdxComponents` (1 px `border-color`, italic muted) | One rule: 1 px `var(--read-rule)` hairline, `color: var(--text-main)`, not muted; italic only for proportional eras; `text-wrap: pretty` | A quote is content, not a footnote |
| 11 | Captions `.mk-fig figcaption`, `.mk-cap` | 0.875rem / 1.5, full column width | `0.9375rem / 1.5`, `max-width: 34em`, `text-wrap: pretty`; first bold phrase in text colour (already) | Captions under wide figures run 100+ chars per line |
| 12 | Prose links | Mixed (`mk-ref` 2 px accent underline; blog links varied) | One rule: `text-decoration-thickness: 1px; text-underline-offset: 0.2em; text-decoration-color: color-mix(in oklch, currentColor 40%, transparent)`; full on hover | Thick accent underlines compete with lesson cues and headings |
| 13 | Phone hyphenation | None | `@media (max-width: 40rem) { .read-article p { hyphens: auto; } }` with `lang="en"`, not in 1970 | Ragged edge at 17 px in ~330 px is very uneven |
| 14 | Dark eras smoothing | Default subpixel | `-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale` on 1970, 1997, 2009 surfaces | Light text on dark looks heavy on macOS |
| 15 | `globals.css` `.era-blog-surface p` etc. | Transitions on `font-size`, `line-height`, `letter-spacing`, `margin`, `max-width` on every paragraph | Only while an era change is running (a class on the surface for ~400 ms), otherwise none | Every paragraph animates layout; calm rule and cost |
| 16 | Numbers in prose | Default figures | `font-variant-numeric: oldstyle-nums proportional-nums` in prose for 1991 only; `tabular-nums` stays in figures and the rail | Small, era-true detail |

### Checks after any of these

- 1970 and 2013 at 1440 px and 375 px (read-directory rule).
- Count characters per line on one paragraph in each of 1970, 1991, 2013, 2026 (select a line, count): 58–75.
- WCAG 1.4.12 with a text-spacing bookmarklet: nothing clipped.
- No new boxes; no dotted underline outside lesson cues.
