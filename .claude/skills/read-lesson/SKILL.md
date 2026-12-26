---
name: read-lesson
description: "Write or change a lesson on Read: a page whose words, figures, effects and voice are made together, read in three ways (read, scroll, listen). Use before writing a new lesson, adding a cue or an effect, building a text figure with pretext, generating narration, or touching the island control or the rims' progress. Triggers on: lesson, narrated read, interactive article, score, cue, on word, effect, live phrase, dotted phrase, scroll mode, listen mode, island, speed, narration, Spencer, Phonon, narrate.py, pretext, text figure, flow figure, how the eye reads, Effect Institute, rim note, sidenote, Note, Gloss, margin note, link preview, Seen from, backlinks."
---

# Read lessons: words that do what they say

A lesson is a Read page where the sentence and the thing the page does are written as one. The reader is inside the eye ([read-directory] rules still hold: era tokens only, calm, linkage). Plan and drift log: `docs/READ_EYE_PLAN.md`. Real code: `src/components/read/eye/` (EyeRead, EyeSurface, Island, fx, flow, scores). Pages move onto it a few at a time through `EYE_PAGES` in `EyeSurface.tsx` (making first, three at a time); the rest keep the rail. The prototype `src/proto/read-rework/` is frozen: try new things there, ship them here.

## What is settled, and what is his to choose

| Settled (do not reopen) | Open (build as an option, ask) |
|---|---|
| Rim on both sides = the eyeball; no eye drawn on the page | The flow: Page or Steps (`?v=1` / `?v=2`); the control's form, Tab or Seam (`?ctl=seam`) |
| Three ways: Read, Scroll, Listen | Which effects are too loud (era swap, white page) |
| Voice is generated: Phonon 31m, **Spencer**, mild and unhurried | Which pages become lessons, and their order |
| An effect is the sentence, done | |
| Lessons are drafts until he approves the writing | Default mode on real pages |
| The control sits on the lower lid, small, in the lid's colours | |
| No side-by-side stage: text and figure stay in one column (Stage tried, removed 2026-12-02) | |
| Progress is shown by text filling, never by bars or dots | |

He changes his mind by looking. When something is open, build the smallest real screen with both choices and let him pick; never argue it in prose.

## The three ways (one page, one score)

| Way | Sound | Lit word | Effects fire when | Rest of page |
|---|---|---|---|---|
| Read | no | no | the pointer rests on a phrase (a finger taps it): see Open words | full strength, nothing moves until then |
| Scroll | no | no | the phrase crosses the reading line going down; a figure when it arrives | recedes around the block on the line |
| Listen | yes | yes | the voice reaches the phrase's last word | recedes around the spoken block |

Write once. A cue that only works with sound is a bad cue: every cue must read correctly in Scroll, where the reader's own eye is on the phrase when it fires.

## Writing a lesson, in this order

1. **Pick a subject the page can perform.** If no sentence could be acted out by the page, the lids, the pupil, the gaze or a figure, it is an article, not a lesson. Write it as an article.
2. **Write for the ear first.** Sentences under 20 words. One fact a sentence. Numbers as the voice should say them ("about thirty milliseconds", not "~30 ms"). *Why:* the voice reads exactly the visible words, and a long sentence leaves the lit word behind (word times are estimated inside a sentence).
3. **Every section has one figure and two to five cues.** Fewer and it is a read-aloud; more and the page never rests.
4. **Write the cue with the sentence.** Decide what the page does, then word the sentence so one short phrase carries it: "It closes fast and reopens slowly" gives two cues. Do not write prose and decorate it afterwards. *Why:* the first score (loader eye) was laid on finished text, and he called it "added on top".
5. **Facts are checked and plain.** Give the number and "about". No claim the page cannot stand behind.
6. A real lesson is a content entry (`content/making/<slug>.mdx`, linked by lineage to the page it teaches). Score: `src/components/read/eye/scores.ts` by slug. Add the slug to `EYE_PAGES`. Voice: step "Narration".

## Choosing an effect for a phrase

```
Does the sentence describe something the eye does?
├── blinks → "blink" (the real lids)
├── pupil / light / aperture → ["aperture", size, ms], ["page", "white"|"dark"]
├── gaze jumps, stops, drifts → "jump", "short", "drift", "flick"
└── focus on one thing → "tight"; depth of field → "depth"
Does it describe a measurement? → draw it to scale ("grid", ["measure", mm, side, label], "screen")
Does a figure on the page show it? → ["fig", id, command]  (preferred: the figure is the explanation)
Does it describe the picture changing? → "tubeoff", "swap", "warm" (loud: one per page at most)
None of these → no cue. Never add an effect because a paragraph has none.
```

- A phrase is two to four words of the page's own text; the effect fires on the **last** word. Cues are listed in reading order.
- A phrase that is not in the text logs `[read lesson] cue not in the text`. Zero of these before finishing.
- A phrase inside a link is not clickable (the link wins). Move the cue to plain words if the reader should be able to set it off.
- New effect: a function in `fx.ts` `FX`, styles in `fx.css`. It must clean up through `flag()` / `later()` / `undos`, work when set off alone by a click, and never put `filter` or `transform` on the surface (it breaks every fixed element: rims, island). Use `[data-rr-body]` or the stage overlay.

## Open words (`src/components/read/eye/open/`, 2026-12-24)

In Read, the reader's hand sets the page off. A phrase, when the pointer rests on it, becomes the thing it names; when the pointer leaves, it is words again.

- **The test for every phrase:** is what opens the thing the words name? "1970 to 2026" fills the page with the ten eyes and the pointer turns the years. "Will interlink" sews a line between the words. If it only decorates the sentence, leave it out. Five on a long page beat twenty weak ones.
- **Where:** `opens.ts`, by page key, in reading order. The page's score cues (`SCORES`) answer the pointer too, without being listed again. Acts are in `acts.ts` (`print`, `wall`, `lamp`, `copies`, `roll`, `walk`, `unsee`, `orbit`, `lost`, `water`, `strings`, `eras`, `mountain`, `thread`, `clock`, `frost`, `grain`, `breathe`, `ascii`, `fx`).
- **Never touch the text.** Phrases are marked with CSS custom highlights and everything drawn sits in the `.ow` overlay. Word numbers belong to the lesson and must not shift.
- **Light is a layer on `[data-era-surface]`**, not inside the page: the page's own stacking layer cuts blending off.
- **At rest** an open phrase has a dotted line; a score cue has none until the pointer is near. Forty-eight dotted phrases on one page read as noise.
- **Timing:** 80 ms to open, 110 ms to let go, and moving straight to the next phrase does not close and reopen the page.
- **Everyone gets in:** a finger taps, and scrolling the words away shuts them. The keyboard has one stop ("20 words open on this page") and the arrow keys. Under reduced motion the acts in `MOVING` are left out and the rest only fade.
- **A new act** returns `move`, `holds` and `stop`, and `stop` leaves nothing behind. Check: open every phrase on the page, then look for leftovers in `.ow` and `data-ow-*`.
- **A rim item's empty box lies over the text.** Rim `li` boxes take no pointer; only their names do. Keep it so, or half the phrases stop answering.

## Figures set with pretext (`flow.tsx`)

Pretext measures a paragraph once (`prepareWithSegments`) and breaks lines by arithmetic (`layoutNextLine(prepared, width, cursor)`), so each line can have its own width and the widths can change every frame. Use it when **the shape the text sits in is the point**: text making room for a pupil, text inside closing lids, stops placed on real letters. For ordinary prose, use the page's own layout.

- A figure is looked at, not read aloud: its text is never narrated. Keep it under 110 words and make it worth reading on its own.
- It **always** renders an `<svg>` from the first paint. *Why:* the lesson and `narrate.py` count blocks the same way, and a block with no words and no picture is skipped; a figure that is empty on the server shifts every cue after it.
- `data-fig="<id>"` and `data-rest="<ms>"` on the root. It answers `rr:fig` commands (`useFig`), plays itself on `play`, and answers the pointer with no lesson running.
- Font comes from the element (`useType`); it re-measures on resize and on era change. Never hard-code a face.
- Every figure gets a `<Cap>` that says what it is and the one thing to do to it.

## Rest state

- Nothing dims at rest. The page recedes only while the voice reads (Listen) or as the reading line passes (Scroll). *Why:* a page half-dimmed before the reader has done anything looks broken.
- Live phrases are a faint trace (34%) everywhere and full strength only in the block the eye is on. Twenty full-strength underlines read as noise.
- A figure never cuts its text: it grows rows until the whole paragraph is set (`fit()` in `flow.tsx`). The stage is narrower than the column.

## Steps: depth, not hiding

- In Steps the sections above and below stay on the page, out of focus by distance (four steps, a quarter screen each). Never hide them: he asked for "top and bottom text shown with text blur".
- Moving between sections is a focus pull (the arriving section sharpens block by block), never a lid blink on every section: that is reserved for cues that say "blink".
- Rewriting an existing page as a lesson: keep its facts, add none, keep the original page untouched until he approves the rewrite.

## Narration

```
.tts-venv/Scripts/python src/proto/read-rework/narrate.py --route /making/<slug>
```

Dev server on 3066 must be up. Writes `public/read-audio/<slug>/spencer.mp3`, `.json`, `index.json` (`--page <key>` still voices a prototype page). Run it again after **any** change to the page's visible text: the word indices are the timings. Hidden text (`aria-hidden`) is skipped by both the player and the script; keep it that way. A page without a take is read by the browser's own speech.

## Rim notes: the second layer lives on the rims

The column is where the eye fixates; the rims are its peripheral vision. What a reader takes in from the corner of the eye (a note, a summary, where a link goes) sits beside its line, never in it. Code: `Note.tsx` (markup), `rimNotes.tsx` (placement, the open-choices picker), `notes.css`, `Seen.tsx`; "Seen from" data in `src/lib/content/making/seen.ts`.

| Write | It is | Eyeball with room beside the text (from 1668 px) | Phones, and narrower windows |
|---|---|---|---|
| `text.<Note>…</Note>` | a numbered sidenote | accent mark in the text; the note inside the eyeball, right of the text, at that line | a press on the mark unfolds it under the paragraph |
| `<Gloss>3–8 words</Gloss>Paragraph…` | an unnumbered summary of its paragraph | inside the eyeball, left of the text, at the paragraph's first line | a small-caps label above the paragraph |
| `[words](/making/<slug>)` | a link to another Read page | its kind, date, title and one line right of the text at the link's height, on hover/focus | first press shows that under the paragraph, second press follows |
| (nothing: automatic) | "Seen from" | at the foot: each page whose words link here, with its sentence | same |

- **Always inline.** A `Note` or `Gloss` goes inside its paragraph (a Gloss at the very start of the paragraph's line in the MDX). *Why:* a Note or Gloss on a line of its own becomes a block of the body, and every block count, cue and word timing after it shifts.
- **Never narrated.** Both carry `data-rr-skip`; the lesson's `wordsOf` and `narrate.py` skip it, as they skip a link's `aria-hidden` card. Any new rim component must do the same. Check: the words counted in a paragraph with notes equal its plain words.
- **The three ways.** Read: notes rest at 72% and nothing moves; hover or focus on a mark (or the note) brings it to full. Scroll: a note is at full strength while its line is on the reading line. Listen: the voice never reads them.
- **Nothing outside the eyeball.** Notes, glosses and previews sit inside the globe, between the text and the rim; whatever part of one passes the rim fades out (a radial mask at the globe's centre, 2.25 rem soft), as the rim's names fade under the lids. *Why:* he saw a note run past the globe and said "when it's out of the eyeball we need to blur or hide that"; notes outside the rim, among its names, and notes crossing the rim line both read as confusing. Where the eyeball has no room beside the text (`BESIDE_MIN` in `rimNotes.tsx`, the same media query in `notes.css`), they unfold under their paragraph on a press, as on phones. Never put a note outside the rim.
- A rim name (or the rim's mark) under a visible note still gives way to it; notes that would overlap stack downward in reading order.
- **No numbering by hand.** The number is a CSS counter on `.rn`; no ids, so it works with JS off. Without JS the CSS hangs notes beside the column (wide) or unfolds them on focus (narrow).
- **Agent markdown**: a Note becomes a footnote (`[^n]`), a Gloss a bold run-in (`**…** `), "Seen from" a list. `src/lib/content/making/markdown.ts`.
- **Words**: a note says one more thing the paragraph does not need: a number's source, the command, the other era's figure, where the rest is. One to three sentences. A gloss is a summary a skimmer could read alone. Facts only from the code or another page.
- Styles: era tokens; separation by space, the accent and one hairline (on a phone, the unfolded note's left rule); no boxes, no shadows, no dotted underline (that is a cue's).
- **Open (picker on the lid, dev or `?pick`)**: the mark, digits (`?nm=digit`) or an accent dot (`?nm=dot`). Remove the picker and its query flag once he picks. (Where notes sit is settled: inside the eyeball, see above.)

## The control and the rims

- **Below 1380 px (`RIMS_FROM`) the rim is the upper lid** (`LidRim.tsx`): ticks hang from the lid's live line and the page fades out under it. No bar, no border, no background block. *Why:* he saw the old strip and said "this part looks separate". Dragging to a section goes there; dragging to another page only names it.
- **Both rims drag.** A grip band runs along each; a release settles the nearest name on the mark; past the ends the rim gives a third and springs back; a press that does not move stays a click. Never make a drag open a page.

- **The control** (`Island.tsx`) grows out of the lower lid's thin middle and keeps its floor on the lid's **live** line (it reads the navbar's lower-lid path, so it moves with the lid as it widens for reading and comes back). It wears the lid's colours (`--nav-surface`, `--nav-text`), 11 px caps, about 120 × 29 px closed. *Why:* he rejected a floating pill as "too normal and sloppy" and asked for it "very compact … attached fully to the bottom nav eyelid". Never float it over the page, never give it its own colour scheme, never let it grow past about 280 px open.
  - Closed: one glyph button, the way, a hairline, the count (`SCROLL | 08/20`). One weight, one colour. *Why:* a label whose letters fill with progress read as "half bold and half normal". Fill only text large enough to read as a sweep (the rim names); never a short label.
  - Progress in the control is its own outline lighting, shoulder to shoulder (Tab), or the lid line under it (Seam): the same idea as the rims' read arcs, the eye's edge lit as far as it has read.
  - An effect's phrase rises above the control for 1.8 s and fades. Never swap it into the label: the control must never change size while reading.
  - When the lid goes more than 8 px past its resting depth it is blinking: the control holds its place and hides under it, never rides it up. Read the lid from the navbar's path data afresh on every change; never cache the element.
  - Open: the three ways, speed (Listen), one line of what the way does.
- **The control never opens itself** (2026-12-24). A first visit gets one line above it ("Three ways to read this"), a return gets "Carry on from “section”"; both go once the reader scrolls. *Why:* the panel opened over the opening paragraph.
- **A rim names what is being read, not the nearest tick**: the section holds its name from its heading to the next one, on the desk and on the phone's lid. Check at 20% and at 85% of a section.
- **Nothing on a rim is drawn over the text or a full-width picture**: names fade out before the column (`COLUMN` in `EyeRead.tsx`), and the rims step back while an `.era-bleed` picture crosses the middle.
- **Every page ends on the next one** (`PageEnd.tsx`), and progress is measured to the end of the text, not of the page.
- **Rims** (`Globe.tsx`): the read part of each rim is drawn in the accent; the name being read (this page on the left, the section on the right) fills letter by letter with a short accent edge where the reader is. The mark on each rim is 28 px. *Why:* he rejected a track with cue dots and a 64 px mark: "I don't like the progress bar part … the line … looks popped out". Show progress through the words themselves, never with bars, dots or long rules.

## Before showing him

1. Console: no `[read lesson]` warnings, no errors.
2. Scroll mode, top to bottom at reading pace: every cue fires once, in order, and ends when its block leaves the line.
3. Listen mode for the first two sections: lit word follows, island counts, figure plays when reached.
4. 375 px wide: no sideways scroll; figures re-set; island fits.
5. Say what was not checked (other eras, how it sounds: the voice cannot be heard from here).
