# Road map — Read inside the eye

> Follows `docs/READ_DIRECTORY_PLAN.md` (the audit and round 1 of `/proto/read-rework`). Status: direction given 2026-12-02; round 2 of the prototype built the same day; nothing on a real page yet. Re-read the next unchecked phase before building it. Log every deviation in the drift log.

## The ask (Arun, 2026-12-02)

"Rim looks really nice. Let's use it as right and left part and show it like an enlarged eyeball. And when we look at the navbar, that eye lid and this will apt with the concept … It's not just a structure design, we are showcasing the design in a learning way. We are enhancing the structure and we are redefining the way we learn from the Read."

"Look at this semi-interactive voice-narrated learning lesson with Effect Institute. We need to use that and make the learning of each material in an interactive way … how the eye focuses at a point like aperture and how the eye sees things while reading an article, and how the eye has the focus … This has multiple phases that we need to work in such detail and such care."

References: effect.institute, github.com/kitlangton/effect-institute (MIT).

## Core idea

A Read page is read from inside the eye. The navbar is the upper lid, the era ruler the lower lid, and the two rims are the left and right edge of the same globe. What the eye does when it reads becomes how the page behaves: it fixates one place at a time (focus), the pupil opens for a picture and closes for text (aperture), and it moves in jumps along a line (the narrated lesson, one word lit at a time).

This keeps the rule "pages are the view from the eye; the eye is never page content": no eye is drawn on the page. The reader is inside it, and the rims are its edge.

## What the reference does (verified in the browser and the repo, 2026-12-02)

| Part | Effect Institute | What we take | What we leave |
|---|---|---|---|
| Layout | Transcript on the left, a stage on the right that the narration drives | The split between words and a thing that reacts to them | The two-pane app shell; ours stays a page |
| Unit | A chapter of ~17 short sections; Space plays one, then stops | Short sections, one press each, never autoplay on load | The game-like "claim a square" progress |
| Narration | A recorded human voice (`.webm` per section) with `timings.json`: every word's start and end | Word timings as data beside the audio; the lit word follows the voice | ElevenLabs alignment as a requirement (it is optional there too) |
| Flow | `on("word").state({…})` / `.focus(…)`: a step fires when a word is spoken | The same contract: a word in the text triggers a change in a figure | Their code-morphing DSL (Shiki, slots); our figures are the mdxcn figures and the making-of components |
| Keys | Space, R, arrows, remappable | Space to play and pause; the rest later | — |
| Stack | Effect v4, TanStack Start, PixiJS, Tone.js | Nothing; ours is Next + the content kernel | All of it |

Their readers praise two things by name: the real human voice, and that nothing reloads between sections.

## Phases

Each phase ends on one real screen Arun looks at before the next starts. Batches of three pages when a phase touches content.

- [x] **0. Audit and three directions.** `/proto/read-rework`, round 1. Rim chosen.
- [ ] **1. The globe.** Rim on both sides as one eyeball between the lids. Left edge: every page of Read (the wheel's file). Right edge: this page's sections, then what it links to. Built in round 2 as "Globe". Open: what the phone does (today: one arc under the upper lid).
- [ ] **2. Fixation and aperture.** The block being read is sharp, the rest recedes; the pointer is the gaze. The rims part for a wide figure and close for text. Built in round 2 as "Fixation". Open: how far the rest recedes (0.5 now), whether the aperture should also set the measure.
- [ ] **3. The narrated read.** Space plays a block: the lit word is where the eye is, the page keeps the spoken block at the reading line, both rims turn with it. Built in round 2 as "Lesson" with the browser's own speech (or silent pacing when it has no voice), only to judge the mechanic. Voice: generated (Arun, 2026-12-02), so every page can have a lesson without a recording session. Next in this phase:
  1. Pick the service. Default proposal: ElevenLabs, because one call returns the audio and each character's start and end time, which is the timings file the reference builds; it is also what the reference's own tooling uses. No key for any voice service is in `.env.local` today, and generating sends the page's text to that service, so this waits for Arun's key and go-ahead.
  2. Pick the voice from real takes: the same paragraph in three or four voices, played in the prototype. Not from a description.
  3. A build-time script: page → blocks (the same blocks the lesson steps through) → one audio file and one timings file per page under `public/read-audio/`. The player uses them when they exist and falls back to the browser's speech when they do not.
  4. Say on the page that the voice is generated.
- [ ] **4. Word-triggered figures.** The reference's `on("word")` contract on our own figures: a `GraphTimeline` step lights when its date is spoken, a `Pair` swaps sides, the eras strip moves. One page first (the loader eye).
- [ ] **5. Authoring.** A lesson is an ordinary MDX page plus a timings file; a script aligns a recording to the text. No page needs a lesson to be readable.
- [ ] **6. Roll out.** `ReadShell` replaced by the globe on every Read page, three pages at a time; the wheel home hands its card to the page (the disc already matches). Phone, reduced motion, keyboard, no-audio and no-JS paths checked on each.
- [ ] **7. Per-era reading.** The open item from the audit: what each era's own way of seeing does to focus and to the lit word (phosphor persistence in 1970, for one). Its own round with options.

## Rules this must keep

- Calm: nothing moves unless the reader caused it. Narration never starts by itself. Reduced motion: no dimming transitions, no smooth scroll, the lit word still moves.
- The page reads fully with the lesson off, with JavaScript off, and to an agent. The lesson is a layer.
- Linkage is never weakened: the right rim ends on the page's links; the lineage map stays at the foot of making entries (another session is redrawing it as a half-circle dial; the globe's circles should sit well with it).
- Era tokens only until phase 7.
- No eye drawn as page chrome.

## Open questions for Arun

| # | Question | Why it matters |
|---|---|---|
| 1 | ~~Whose voice narrates?~~ **Answered 2026-12-02: a generated voice.** Still open: which service and which voice (see phase 3) | It decides phase 3's tooling and how many pages can have a lesson |
| 2 | Which three pages get a lesson first? | Phase 4 writes word triggers by hand for each |
| 3 | On a phone, are the two rims the top and bottom edges of the eye (under each lid), or one arc at the top? | The bottom edge is where the era ruler lives |

## Drift log

| Date | What changed | Why | Approved by |
|---|---|---|---|
| 2026-12-02 | Round 2 built in the prototype (Rim · Globe · Fixation · Lesson; round 1 kept at `?round=1`) | "Use it as right and left part and show it like an enlarged eyeball"; the Effect Institute brief | pending user |
| 2026-12-02 | Narration will be a generated voice, not a recording | Arun chose "A generated voice" | user, 2026-12-02 |
| 2026-12-02 | The lesson speaks with the browser's speech synthesis, or paces silently at ~175 words a minute | No recording exists yet; this is to judge the lit word, the scroll and the rims, not the voice | self |
