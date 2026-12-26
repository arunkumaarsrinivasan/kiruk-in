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
  1. ~~Pick the engine.~~ **Phonon 31m** (Gradium, Apache 2.0), chosen by Arun 2026-12-02 ("cool lets use phonon"). Runs on this machine through the `ptts` Python package; no key, no page text sent anywhere. See "Voice: small open models" and "Phonon, first takes" below.
  2. Pick the voice from real takes: the same paragraph in three or four voices, played in the prototype. Not from a description.
  3. A build-time script: page → blocks (the same blocks the lesson steps through) → one audio file and one timings file per page under `public/read-audio/`. The player uses them when they exist and falls back to the browser's speech when they do not.
  4. Say on the page that the voice is generated.
- [ ] **4. Word-triggered figures.** The reference's `on("word")` contract on our own figures: a `GraphTimeline` step lights when its date is spoken, a `Pair` swaps sides, the eras strip moves. One page first (the loader eye). **Built 2026-12-02 in the Lesson view, awaiting verdict**: see "Phase 4, first build" below.
- [ ] **5. Authoring.** A lesson is an ordinary MDX page plus a timings file; a script aligns a recording to the text. No page needs a lesson to be readable.
- [ ] **6. Roll out.** `ReadShell` replaced by the globe on every Read page, three pages at a time; the wheel home hands its card to the page (the disc already matches). Phone, reduced motion, keyboard, no-audio and no-JS paths checked on each.
- [ ] **7. Per-era reading.** The open item from the audit: what each era's own way of seeing does to focus and to the lit word (phosphor persistence in 1970, for one). Its own round with options.

## Voice: small open models, and how the reference built its narration (researched 2026-12-02)

Arun asked for small open-source voices that are easy to run and convey well, and how Effect Institute designed its narration.

### How Effect Institute did it (read from its repo and README)

- **The voice on the live site is a person.** Sections are recorded in the browser with a dev-only recording bar, or imported as a file. A generated voice (ElevenLabs, with timestamps) is one of three ways in, not the default.
- **The contract is two files per section:** an audio file (`.webm`, Opus 64 kbps) and `timings.json`, one entry per transcript word with start and end seconds, plus a hash of the transcript so the build knows when a text edit made the timings stale.
- **Timings come from one of three sources,** named in the file: `aligned` (a recording matched to the transcript by an alignment service), `generated` (the voice service returns character times with the audio; they are grouped into words), `estimated` (spread across the take's length by word length with a pause after punctuation, a placeholder until aligned).
- **Matching is forgiving:** greedy and forward-only, tolerant of punctuation and of words the service skipped or split; unmatched words are interpolated between neighbours.
- **Audio is cleaned the same way every time:** mono 48 kHz, high-pass at 80 Hz, silence trimmed, light compression, loudness normalised to -16 LUFS, de-essed.
- **Steps hang off words, not seconds:** `on("word")` in the lesson file; the build fails on a word that is not in the transcript. So re-recording never breaks a lesson, and editing text is caught.
- **Nothing needs a key to run, test or build.** Keys are read only by the authoring tools.

What this means for us: the player needs only audio + word timings. Where they come from can change later without touching a page.

### Small open models (sizes and licences as their own pages state them; listening quality is not something a table settles)

| Model | Size | Licence (weights) | Runs from Node / browser | Word timings | Conveys | Catch |
|---|---|---|---|---|---|---|
| **Kokoro-82M** (hexgrad) | 82M; ~90 MB at 8-bit | Apache 2.0 | Yes: `kokoro-js`; HeadTTS (MIT) wraps the timestamped ONNX build | **Yes**, from the model's own durations (HeadTTS returns `words`, `wtimes`, `wdurations`) | The most natural of the small ones by common report; 54 preset voices, 8 languages | No emotion control, no cloning; speaks a sentence only when it is whole |
| **Phonon 31m** (Gradium, Nov 2026) | 31M | Apache 2.0 (the 40m models are non-commercial) | Yes: `phonon-tts` on npm, Python, Rust | Not confirmed | Vendor claims a new on-device standard; first audio in milliseconds | New, English only, quality claims are the maker's own |
| **Pocket TTS** (Kyutai) | 100M; English 18M / 7M / 2M variants | CC BY 4.0 (credit Kyutai) | Python; ONNX in Node for English | Not confirmed | Natural; can clone a voice from a short clip | Voices carry their own terms; cloning build is gated |
| **Kitten TTS 0.8** | 15M / 40M / 80M; smallest file 25 MB | Apache 2.0 | Python, browser builds exist | No | Eight voices with expression presets | Got 7.4% of words wrong in one maker's hard-sentence test; v2 is a different, large, restricted model |
| **Supertonic 3** (Supertone) | ~99M | OpenRAIL-M | Official Node and browser examples | No | Inline tags: `<breath>`, `<sigh>`, `<laugh>`; 31 languages | Archived Sept 2026, support ended |
| **Piper** | ~20–75 MB per voice | Engine GPL-3.0; each voice its own | Yes (sherpa-onnx, WASM) | Phoneme durations only | Fast, clear, flatter | Sounds the most synthetic; GPL engine |

Bigger models that take direction (Chatterbox Turbo with `[laugh]`, Qwen3-TTS with a text prompt, Orpheus) need a GPU or run near real time; they are an option for a build machine, not for "tiny".

### Recommendation

**Kokoro, run locally at build time, through its timestamped build.** It is the only small model here confirmed to return word times with the audio, which is the one thing the lit word needs; it is Apache 2.0, needs no key and no account, and no page text leaves the machine. Phonon 31m is the one to listen to beside it, since it is newer and smaller, with timings estimated or aligned afterwards.

Conveying well is mostly the script, not the model: these voices have no emotion dial. What works is short sentences written to be spoken, a pause token after a heading, a slower rate (about 0.9) for dense passages, and one voice kept for all of Read. Where a line needs a laugh or a breath, a tagged model (Supertonic, Chatterbox) is the route, at the cost above.

This replaces the earlier ElevenLabs proposal as the default. ElevenLabs stays possible later behind the same two files.

Next step, waiting on Arun: generate one paragraph in three or four Kokoro voices (and Phonon) on this machine and play them in the prototype. That installs a package and downloads the model (about 90 MB to 330 MB from Hugging Face), so it needs his yes.

### Phonon, first takes (2026-12-02)

- **Install:** `python -m venv .tts-venv`, then `pip install ptts numpy` (ptts 0.8.0, one Windows wheel for every Python from 3.9). The venv is ignored locally, not committed. The model (`gradium/phonon-31m-en`, pinned) and each voice download from Hugging Face on first use. ffmpeg is on this machine already.
- **Script:** `src/proto/read-rework/narrate.py` reads `voices-sample.json` (the exact words of three blocks of the loader-eye page, as the lesson sees them) and writes, per voice, `public/proto/read-voices/<voice>.mp3` and `<voice>.json`.
- **Takes:** Everly, Hugh, Preston, Delia, picked from the catalogue's 37 English voices for calm delivery. About 33 s each; all four took 53 s to make, model download included.
- **Timings:** Phonon returns none. Each sentence is synthesised on its own, so sentence starts and ends are exact; words inside a sentence are spread by length across the part that has sound (`"source": "estimated-per-sentence"`). Good enough to judge the lit word; a word can be a fraction of a second early or late in a long sentence. Exact word times need an aligner (the package ships a speech-to-text class that reports word times, but no released model for it yet), or Kokoro's timestamped build.
- **Player:** in Lesson, the bar lists the four voices and "Browser". With a voice chosen, the audio leads and the lit word is read off its clock; the take ends after the third block. Loudness is normalised to -16 LUFS as in the reference.
- **Speaking rate:** `conditions={"duration_delta": 0.3}` slows a take; not used yet.

- **Round 2 of the takes (2026-12-02).** Arun on round 1: "I want mild and easy going voice. All feels so punchy." The catalogue is written for support desks and adverts, so most of its voices push. Changed: voices to the unhurried ones (Spencer "slow, patient", Hadley "settled, even-toned", Everly "easy, relaxed", Bryony "softly relaxed"); pace slowed with `duration_delta` 0.2 (0.3 measured about 25% longer and it tops out there; `temperature` and `cfg_coef` did not change pace); pauses after sentences and headings lengthened; the master softened (no compressor, a high shelf down 4 dB above 5.2 kHz to ease consonant attack, one linear gain). Takes now run 37 to 40 s. Round 1's Hugh, Preston and Delia are removed.
- **If it is still too punchy:** the remaining levers are outside Phonon's presets: a voice designed for calm in Gradium Studio (needs an account), another small model (Kokoro has several low-key voices), or writing the script for speech (shorter sentences, fewer stressed openers).

- **Indian English (Arun asked 2026-12-02).** Phonon's catalogue has none: 37 English voices (American, British, fantasy characters), then Spanish, French, German, Portuguese; no Hindi. Routes, as their own pages state them:

  | Route | Size | Licence | Catch |
  |---|---|---|---|
  | Pocket TTS fine-tune `prasadvittaldev/pocket-tts-indian-english-male-indictts` | ~110M, CPU, 86 MB at 4-bit | Weights MIT; trained on IIT Madras IndicTTS English (24 Indian speakers, 246 h), whose own licence needs checking before commercial use | One fixed male voice; a community model; its card admits occasional stutters and wrong rare Indian names |
  | AI4Bharat Indic Parler-TTS | ~0.9B | Apache 2.0 | "Officially supports Indian English"; the voice is described in words (calm, slow), which suits "mild"; slow without a GPU |
  | Bodhan AI Indic-Speak | 3.8B | Its own open model licence; gated | 44 named Indian-English speakers; needs a GPU |
  | Clone a real Indian-English speaker (Arun's own 10 s) into a Phonon voice | 31M at run time | Phonon Apache 2.0 | Needs a Gradium account and key; the recording is uploaded to them; how much accent survives is unknown until heard |

  Smallest and closest to what runs now: the Pocket TTS fine-tune (same family Phonon is built on, same per-sentence script).

- **Decision (2026-12-02):** stay with Phonon and the mild round-2 voices ("use the phonon model, use that previous one"); no Indian-English model for now.
- **Whole page:** `narrate.py --page eye Spencer` reads the page's blocks from the prototype's server HTML (the same blocks and words the lesson counts in the browser; checked equal to the sample), breaks sentences at list items too, and narrates them all. Spencer narrates the whole loader-eye page; Hadley, Everly and Bryony keep their three-block samples for comparison. Pictures are skipped in the audio; the lesson pauses on each for a moment and picks the take up again at the next spoken block.

Next: Arun listens to the whole page; then the same for two more pages, and phase 4 (figures that answer a spoken word).

## Phase 4, first build (2026-12-02)

Arun, after hearing the whole-page take: keep Spencer, and "it's not just like a dictation app … I need … the design that gets triggered and works along the way with the lesson, that enhances the lesson vibe, and the design that speaks for its words. We need to make it animated with that effects."

What was built, all in the prototype's Lesson view (`?p=eye&v=4`), on the loader-eye page:

- **A score per page** (`src/proto/read-rework/score.ts`). A cue is a phrase of the page's own text and an effect: `{ on: "eye blinks", do: "blink" }`. It fires when the voice reaches the phrase's last word, in all three voice modes (generated take, browser speech, silent pacing). Cues are placed in reading order; a phrase that is no longer in the text is reported in the console, as the reference fails its build on one. 54 cues on this page.
- **The rule for a cue: the effect is the sentence, done.** "The eye blinks" blinks the real lids (the navbar's own `kiruk:blink`). "A white page gives a small pupil" turns the page white and narrows the field to the word being read. "It jumps, it does not glide" shows the gaze as a ring that jumps. "Switched off … for the swap … arrives" collapses the page like a tube, changes the page to the next era behind a blink, warms it up, and blinks back when the paragraph ends. "3 mm … 1.9 … 0.9 mm" draws the grid and the drops, to the grid's scale. No eye is drawn anywhere; the effects are the eye's behaviour done to the page the reader is inside.
- **Figures that are looked at play themselves** (`fx.ts`, `LOOKS`, by figure class, so they work on every page): the eras strip sweeps, a timeline and the generations light one step at a time, a pair shows one side then the other, a table and a spec list arrive row by row, a text diagram is drawn line by line. The eye rests on the figure for as long as that takes.
- **Live phrases (the semi-interactive part).** Every cue phrase carries a dotted line. The voice sets it off in passing; a click sets it off again, with or without the voice. A phrase that runs into a link is not marked, so a link stays a link.
- **Effects on / off** in the lesson bar, off by default under reduced motion.
- All of it is DOM attributes and one overlay (`fx.css`), era tokens only; the shared figure components are untouched.

A flaw found and fixed on the way: every link's hover card (hidden, `aria-hidden`) was in the page's words, so the voice read it out mid-sentence and the lit word wandered into text nobody could see. Both the player and `narrate.py` now skip hidden text. The loader-eye take went from 1,385 words and 619 s to 1,081 words and 501 s (regenerated, 1 min 42 s).

Checked in the browser, 1970, at 1440 and 375 px: cues fire with the voice (blink, eras strip, grid and drops, screen rectangle, pupil, white page); by hand: monochrome, tube-off, era swap and return, gaze ring, frozen trail. No sideways scroll on the phone. Not checked: the other nine eras, the browser-speech and silent modes with effects, and how any of it feels against the sound.

Open after this build: which effects are too much (the era swap and the white page are the loudest); whether figures should also answer the pointer; a second page's score.

## Round 3 (2026-12-02): three ways, one control, a lesson written for the format

Arun, after watching phase 4: show the control "like dynamic island … easier to see and intuitive"; the side marks "wider … with progress bar and show the interaction there"; "the lesson mode will have three category" (plain article; interaction through scroll without audio; everything in sync with audio); the animation was "added on top of … the existing content", so "use different content"; use **pretext** for words and typography; "write the skill to sustain the format"; "speed of the flow or the article audio".

Built, as round 3 of the prototype (now the default; rounds 1 and 2 at `?round=`):

- **Three ways to read one page**, one score: **Read** (an article, nothing moves), **Scroll** (no sound; a phrase sets off its effect as it crosses the reading line, a figure plays as it arrives, scrolling back arms them again) and **Listen** (voice, lit word and effects together). `?m=read|scroll|listen`; the last choice is remembered; a reader who asked for less motion starts in Read.
- **The island** (`Island.tsx`): one solid pill in the thin middle of a lid, in the page's two colours swapped. Closed: the one thing to press inside a progress ring, where the reader is, the mode. Open: the three ways with a line each, speed (0.8, 1, 1.2, 1.5×; the voice keeps its pitch), and the line that says the voice is generated. It names each effect as it fires. The picker's two variants are its place: **Below** (default) and **Above**.
- **The rims**: the globe is drawn smaller so names have about 250 px at 1440 (was about 150) and may take two lines; the mark is wider and answers when the page does something; the part of each rim already read is drawn in the accent; the section being read carries a track with its progress and a dot for every cue in it, filled once fired, clickable.
- **Pretext** (`@chenglou/pretext` 1.0.0, MIT, a new dependency) sets the text of four figures (`flow.tsx`): the stops of a reading eye on real letters, the window of one stop (sharp, legible, blur), a paragraph that makes room for a pupil opening from 2 to 8 mm, and a paragraph set between two lids that blink. The text is laid out again on every frame; all four answer the pointer by themselves and take commands from the score (`["fig", id, command]`).
- **A lesson written with its score**: "How the eye reads" (`lessons/how-the-eye-reads.mdx`, `?p=reads`, the default page), 363 spoken words in five sections, 20 cues, four figures, Spencer's take 157 s. It lives in the prototype, not in `content/`, and is marked a draft: the writing is his to approve. Figures in it: fixation about a quarter second, jumps of seven to nine letters in about thirty milliseconds, one in ten backwards, the window three or four letters left and about fourteen right, the pupil two to eight millimetres, blinks about seventeen a minute at rest and four or five while reading.
- **The skill**: `.claude/skills/read-lesson/SKILL.md` (what is settled and what is his to choose, the three ways, the order for writing a lesson, the tree for choosing an effect, the rules for a pretext figure, narration, the checks before showing him).
- Takes moved to one folder a page (`public/proto/read-voices/<page>/`); the three sample voices he did not keep are deleted.

Checked in the browser, 1970, 1440 and 375 px: Scroll mode fires every cue of the first three sections in order and the island names them; Listen mode on the new lesson follows Spencer's take (lit word, cues, figure, counter); Read mode shows no marks and nothing recedes; the four figures re-set at phone width with no sideways scroll; Above variant; rounds 1 and 2 and the other sample pages still load. Not checked: the other nine eras, the speed control by ear, browser-speech mode on a page without a take, and how any of it sounds.

### Round 3b (2026-12-02): smaller, on the lid, progress in the words

Arun on round 3: "I don't like the progress bar part. We can use the text get filled with subtle and better interaction … remove the progress dot"; the curved read arcs are better, but the line "looks popped out"; the island "does not have to be the same design … very compact and small … attached fully to the bottom nav eyelid … better look, too normal and sloppy".

- The rims' track and cue dots are gone. The name being read fills letter by letter (muted to full, a short accent edge where the reader is). The mark is 28 px (was 64). The read arcs stay.
- The control is rebuilt as part of the lower lid: it reads the navbar's live lower-lid line and keeps its floor on it, so it moves when the lid widens for reading. Lid colours, 11 px caps, about 120 × 29 px closed, 280 px open. Its label fills with progress the same way the rim names do and shows an effect's phrase for a moment. Two forms in the picker: **Tab** (a notch the lid pushes up, its outline running into the lid line through concave shoulders) and **Seam** (no shape: lettered on the lid, opening along it).

Checked at 1440 and 375 px, 1970: the tab rides the lid from 30 px (rest) to 4 px (reading) and back; opens and closes; no sideways scroll. Seam on a phone stacks its options above the label, which is the weaker of the two there.

### Round 3c (2026-12-02): an even label, progress on the outline, steady on the lid

Arun: "the scroll looks half bold and half normal and sometimes it's not settling in the bottom".

- Cause of the second: every blink (the lids' own idle blinks, and the "blink" effects) moved the lid line up the screen, and the control followed it about 400 px up and back. Now a lid more than 8 px past its rest is read as closing: the control holds its place and hides for the blink (about 0.3 s). The lid is read from the path data afresh on each change.
- The label is one weight and colour: the way, a hairline, the count. Progress moved to the tab's outline, which lights from shoulder to shoulder as the page is read (Seam: the lid line under it lights).
- An effect's phrase now rises above the control and fades, so the control never changes width.

## Round 4 (2026-12-02): how a lesson flows

Arun: "still have lots of rooms to improve the design and the flow"; then "Yes, design pass" (options to pick from).

Audit of round 3c, at 1440 and 375 px:
- In Listen, before playing, every block but one was dimmed: the page looked half off at rest.
- Twenty full-strength dotted underlines made the text noisy before anything happened.
- One long column; nothing marked where a section starts; the figures sat in the text like any other block.
- At the stage's narrower width the lids figure cut its paragraph off mid-sentence.
- Hidden figures threw a pretext error (no font to measure on a hidden element).

Fixed in every flow: nothing dims at rest (only while the voice reads); live phrases are a faint trace everywhere and clear only in the block the eye is on; each section opens with its number in the accent and a hairline; captions read at 72%; figures grow taller to fit their text instead of cutting it; hidden figures are not measured.

Three flows behind the picker (`?v=1..3`; the control's form moved to `?ctl=seam`):
- **Page**: the calm column, with the fixes above.
- **Steps**: one section at a time; the rest of the page is behind the lids (5%, blurred). Moving to the next section is a blink of the real lids. Scrolling snaps gently to section starts.
- **Stage**: the reference's split, inside the eye. The text takes the globe's left half; the section's figure and caption stand on its right half, fixed at the reading line, and change when the section does (with a short focus-in). A section with no figure shows its number and title there. Listen and Scroll drive the stage figure; the inline copies are hidden. On a phone Stage reads as Page.

**Arun kept Page and Steps; Stage is removed** (its code is in commit f6e2352 if it is wanted again).

Checked, 1970: all three at 1440; Steps and Page at 375 (no sideways scroll); Listen in Stage plays the stage figure from the score. Not checked: other eras, how Steps' blink feels over a long page.

## Round 5 (2026-12-02): the loader eye as a lesson; Steps with depth

Arun: "narrate the loader eye page with the new format and let's keep the steps, and top and bottom text shown with text blur or some way, and I need better transition for this".

- **"Inside the loader eye"** (`?p=loader`, `lessons/inside-the-loader-eye.mdx`): the loader-eye page rewritten for the format. Seven sections, each with one figure (the eras strip, the four-eyes timeline, a pupil paragraph, the grid study, the 1970 eye reading, a cut set inside the lids) and a score of 35 cues written with the sentences. Every fact is the real page's; nothing new. Draft, in the prototype only; `content/making/loader-eye.mdx` is untouched. The pretext figures now take their own paragraph (`<Pupil text="…" />`).
- **Steps, depth of field.** The section being read is in focus. The text above and below stays on the page, softer and fainter by distance: four steps of blur and fade, a quarter of a screen each, re-measured as the page scrolls. Hovering an out-of-focus block brings it halfway back. In Steps the depth does the receding; the fixation dim is not added on top.
- **The transition is a focus pull**, not a lid blink: the arriving section sharpens block by block (blur 6 px to clear, a 10 px settle, 70 ms apart, in the direction of travel); the leaving one falls out of focus behind it. Section starts sit closer (16vh, was 40vh).

## Roll-out, batch 1 (2026-12-02): the eye on real making pages

Arun: "cool. apply this in the codebase and add draggable for the left and right side part". Chosen: making pages first, three at a time; keep the real loader-eye page and add the lesson as its own page.

- **Real code** in `src/components/read/eye/`: `EyeRead.tsx` (rims, lesson engine, flows, phone arc), `EyeSurface.tsx` (server: era surface + directory), `Island.tsx` (the lid control, now with Page / Steps), `fx.ts` / `fx.css` (effects), `flow.tsx` / `flow.css` (pretext figures), `scores.ts` (by slug), `util.ts`, `eye.css`. The prototype stays as it is, frozen.
- **On the eye now**: `/making/loader-eye` (its 54-cue score, Spencer's take), `/making/page-is-the-light`, `/making/blink-cut` (no score yet; the browser's voice), and the new `/making/inside-the-loader-eye` (the lesson as a making entry, 35 cues, Spencer's take, linked from the real page's meta line and by lineage). `EYE_PAGES` in `EyeSurface.tsx` lists them; every other Read page keeps the rail.
- **Draggable rims**: each rim has a grip band along it; drag turns it, a release settles the nearest name on the mark, past either end it gives a third and springs back, a press that does not move stays a click. Scrolling the page brings both rims home.
- Defaults on a real page: Read and Page until the reader picks otherwise (remembered). Takes live in `public/read-audio/<slug>/`; `narrate.py --route /making/<slug>` makes one.
- The pretext figures are in the making-of MDX scope (`Stops`, `Window`, `Pupil`, `Lids`, each with `text="…"`); the agent markdown turns them into their paragraph.

Checked, 1970: the four pages at 1440 and 375 px; a real drag on the left rim; voice found where a take exists, browser voice where not; other making pages still on the rail. Not checked: the other eras, and how it sounds.

## Roll-out, all of Read (2026-12-02)

Arun, seeing an essay still on the rail: "why did we not apply that in this and other pages", then "Yes, all Read pages".

- Every making-of entry, practice page and skill page is read inside the eye (`EyeSurface`; the `EYE_PAGES` list is gone). Notebook essays too, through `EyeRead` in `bare` mode: the essay keeps its own head, body and foot, `NotebookReaderBody`/`NotebookShell` mark its sheet as the body (`data-rr-body`, `rr-body`), and its own contents ticker is hidden because the right rim is the contents.
- Pages without lineage get the next page on their shelf on the right rim.
- Still on the rail: spread or fit-to-height essays (none today) and the work cases `/work/<id>/read` (out of bounds for this work).
- The essay photo frame (`Sketch`, `.era-photo`) lost its box like the other pictures.

Checked: an essay (1970, 2013, phone), a practice page, a skill page, a making page; no console errors, no sideways scroll on the phone.

## Next: the reading layer (research 2026-12-02, `docs/READ_MDX_RESEARCH.md`)

Arun: "we need to make use of this MDX the best way possible … current design and the readability need to improve … I saw mdxcn but we need to show a better way with customisation that resonates with my ideology … research how we can improve the design and make better design on that next".

The idea the research lands on: **the column is where the eye fixates; the rims are its periphery.** Notes, definitions, link previews and sources live on the rims at the height of their line; on phones they unfold under their paragraph on tap. mdxcn stays for data figures only.

Proposed order (each a round with options, one screen before roll-out):
1. **Readability fixes** (done 2026-12-02, every Read page; see below) (research §5, "Do first"): measure per era in em; list items in text colour with markers; a real h3; glow only on display type in 1970; fluid body size; remove the boxes still left (image frames, boxed code, fully ruled tables, cards, link tips).
2. **Rim notes**: `Note` (numbered), `Gloss` (margin summary), `Source`, `Seen` (link preview + backlinks) on the rims.
3. **Words that explain**: `Term` (definition on the rim), `Aside` (label in the gutter, no box), `Pull`, `Opener`.
4. **Figures that answer the text**: `Look` (numbered spots tied to phrases), `Blink` (before/after by blinking), `Dial` (a live number), `Code` with rim notes, `Hold` (a figure held inside its section).

### Readability, done (2026-12-02)

Arun: "start rim note in separate session and start this readability in this chat". Rim notes are in their own session (branch `read-rim-notes`).

Applied to every Read page (rail pages, notebook essays and the eye pages), scoped so the blog elsewhere keeps its look: the measure per era in em, set from each face's measured letter width (2013 went from 81 to 67–71 characters a line, 1970 on the eye page from 56 to about 63); one fluid body size; 1em paragraph gap; lists as body text with markers; a real h3; quotes in text colour; thin half-strength link underlines; the 1970 glow off body text; no frames on pictures, tinted inline code, tables with row lines only, generations and SVG marks without boxes, the draft note without its fill; labels at 12 px (13 in 1970); the eye column widened to 48rem so the measure decides. A link's hidden hover card made one table scroll both ways; it is hidden inside tables until previews move to the rims.

Left for later: the /making hub's cards, era-change transitions on every paragraph (research §5 #15), old-style figures in 1991.

### Rim notes, built (2026-12-02): rim notes, link previews on the rim, "Seen from"

On `/making/page-is-the-light` (two notes, two glosses, a link in the text), and for every page on the eye:

- `<Note>` (numbered) and `<Gloss>` (a few words beside a paragraph), written inline in the MDX (`Note.tsx`). Notes on the right, glosses on the left, each at its line's height. Read: at rest at 72%, full on hover/focus of the mark. Scroll: full while the line is on the reading line. Listen: skipped (`data-rr-skip`, in the lesson and in `narrate.py`), so word timings do not move.
- Links to other Read pages show their preview on the right at the link's height instead of the floating box. On phones a first tap shows it under the paragraph, a second follows.
- "Seen from" at the foot of eye pages: each making entry whose words link here, with its sentence (`seen.ts`); also in `agent.md`.
- Rim names give way under a note; overlapping notes stack.
- Agent markdown: notes become footnotes, glosses bold run-ins.
- **Open, on a picker beside the lid control** (dev, or `?pick`): mark as digits or an accent dot.

Arun, looking at both placements: "when it's out of the eyeball we need to blur or hide that or we need better solution for this. anyhow both looks confusing". Changed the same day: notes, glosses and previews now live **inside the eyeball**, beside the text; the part of one that passes the rim fades out, the way the rim names fade under the lids, so a note is whole on the reading line and softens toward the lids. Where the eyeball has no room beside the text (narrower than about 1668 px), notes unfold under their paragraph on a press and glosses become labels above it, as on phones. The "on the rim" and "by the text" options are gone.

Checked: 1970 and 2013 at 1760, 1440 and 375 (1920 cropped in the pane); Scroll mode strength; phone tap for notes and links; agent markdown; word count of a paragraph with notes unchanged. Not checked: JS switched off in a browser (the server HTML and the CSS fallback are in place), Listen with a recorded take on a page with notes (none has one yet), wider than 1440.

## Reading redesign (2026-12-03)

Arun: mdxcn's figures are "ascii and not clear with the intention"; look at tcosta.com/fragments for how an article explains; keep the design we have (the picture with the old-school border); redesign the content style and type.

From Fragments: body in a plain face at a reading size, one column, figures that each answer the sentence before them (a label, a large measured number, a line of what it means), lines drawn rather than typed, captions as "name, then meaning", nothing framed. From emil-package-my-work's figure rules: strip the wrapper not the content, make the demo big, legends without boxes, real numbers from source.

Built:
- `src/components/read/figures`: timeline (one drawn line, a dot per moment, the live one in the accent), steps (the number set large in the heading face), stats (the number large, what it counts beneath), table (row lines, numbers aligned), tree (each level hanging from the one above). Same tags and Markdown as mdxcn, so no content rewrites; sentence-case titles in the seven pages that use them.
- Inside the eye each figure is drawn once when the reader brings it to the eye's middle: the line runs dot to dot, rows arrive in turn, numbers count up in an aria-hidden copy (the lesson engine holds ranges in the real text). Not with reduced motion.
- Type: no section numbers or rules above h2 (the rim numbers them), h2 in the text colour, kickers and labels in sentence case, the crumb is "Making · Pattern", the lede is a soft subtitle with no rule, end sections headed like sections.
- Pictures get the era frame back (2 px border, mat, card fill).
- The lineage map at the end stays inside the column instead of spilling onto the left rim.

Not changed: blog posts and work cases keep mdxcn; the /making hub cards; `LineageMap.tsx`.

Second pass the same day (his screenshots of the loader-eye page: the boxed ASCII diagram, the ruled table, the framed pictures, the spec sheet; "better design and detailing on all those components"):
- The pipeline diagram drawn in box characters is a `Flow` figure: stages top to bottom with drawn arrows, branches hanging from their node, and a point of light that runs through the chain once when it is drawn.
- Each line of a code block had the inline-code box (the blog's `code` could not tell); a code block is now a tinted plate.
- Plain Markdown tables on Read pages are drawn by Read's table: row lines, measured numbers set apart, links kept, and on a phone a row of three or more columns becomes a block with each cell named.
- Spec sheets: quiet rows, the term column as wide as its longest term, numbers set apart; stacked on a phone.
- Pictures: a hairline where the picture meets the mat, captions aligned to the picture, the frame lights in the accent on hover, and every picture opens larger with its caption.
- 1970's captions lose "FIG 1." for a named first sentence.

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
| 2026-12-02 | Default engine changed from ElevenLabs to a small open model run locally (Kokoro) | Arun: "check for tiny sized TTS that are OSS and easier to use and have better way to convey" | pending user (listening test) |
| 2026-12-02 | Engine is Phonon 31m, not Kokoro; four sample takes generated and playable in Lesson | Arun: "cool lets use phonon" | user, 2026-12-02 |
| 2026-12-02 | Takes redone milder: unhurried voices, slower pace, longer pauses, softer master | Arun: "mild and easy going … all feels so punchy" | pending user (listening) |
| 2026-12-02 | Phonon and the mild voices kept; Spencer narrates the whole loader-eye page | Arun: "use the phonon model, use that previous one" | user, 2026-12-02 |
| 2026-12-02 | Spencer picked for the whole page | Mildest description in the set ("slow, patient"); a one-line change to narrate another | self |
| 2026-12-02 | Word times for Phonon takes are exact per sentence and estimated inside it | Phonon returns no timings | self |
| 2026-12-02 | Rim notes built with two open options (rim or by the text; digit or dot) on a picker; glosses go on the left rim, notes on the right | Research §4; brief from the readability session | pending user |
| 2026-12-02 | Notes live inside the eyeball and fade past its edge; no room beside the text → unfold under the paragraph; rim/by-the-text option removed | Arun: "when it's out of the eyeball we need to blur or hide that … both looks confusing" | pending user |
| 2026-12-02 | The lesson speaks with the browser's speech synthesis, or paces silently at ~175 words a minute | No recording exists yet; this is to judge the lit word, the scroll and the rims, not the voice | self |
| 2026-12-02 | Spencer is Read's voice | Arun: "keep spencer" | user, 2026-12-02 |
| 2026-12-02 | Phase 4 built in the Lesson view: a score of 54 word cues on the loader-eye page, figures that play themselves, live phrases a click sets off | Arun: "not just like a dictation app … the design that speaks for its words … animated with that effects" | pending user |
| 2026-12-02 | The voice no longer reads links' hidden hover cards; the take was regenerated (501 s, was 619 s) | Found while placing cues: 304 words nobody can see were being narrated | self |
| 2026-12-02 | The era-swap effect sets `data-era-surface` on the page for one paragraph, then puts it back | The sentence is about the page changing era behind a blink; the lids and ruler stay in the visitor's era | self (the loudest effect: his call) |
| 2026-12-02 | Round 3: island control, three ways (read, scroll, listen), speed, wider rims with progress and cue dots | Arun's brief after phase 4 | pending user |
| 2026-12-02 | New dependency `@chenglou/pretext` 1.0.0 for text figures | Arun: "we can use pretext to elevate the design choice" | user, 2026-12-02 |
| 2026-12-02 | A lesson written for the format ("How the eye reads") lives in the prototype, not in `content/` | The writing is unapproved; nothing unapproved goes on the real Read | self |
| 2026-12-02 | The effects toggle is gone: the three ways decide it (Read has none) | One control, no setting that contradicts the mode | self |
| 2026-12-02 | Voice choice removed from the control; other voices' samples deleted | Arun: "keep spencer" | user, 2026-12-02 |
| 2026-12-02 | Default way in the prototype is Listen (Read under reduced motion); default on real pages left open | So the full thing is seen first while judging | self (his call for real pages) |
| 2026-12-02 | Round 3b: rim track and cue dots removed, progress shown by names filling; mark 28 px; the control rebuilt on the lower lid (Tab / Seam) | Arun's review of round 3 | pending user |
| 2026-12-02 | Round 3c: label even, progress on the tab's outline, effect phrase above it, control hides during blinks | Arun: "half bold and half normal … not settling in the bottom" | pending user |
| 2026-12-02 | Round 4: Page / Steps / Stage flows; shared fixes (no dimming at rest, quiet live phrases, numbered sections, figures fit their text) | Arun: "Yes, design pass" | pending user |
| 2026-12-02 | Stage removed; Page and Steps kept | Arun: "keep the page and stage way to show. remove the stage." Read as Page + Steps (the only reading that keeps one and removes the other) | user, 2026-12-02 |
| 2026-12-02 | Round 5: "Inside the loader eye" lesson (draft, prototype only); Steps keeps the text above and below, blurred by distance; focus pull replaces the blink between sections | Arun's brief | pending user |
| 2026-12-02 | Roll-out batch 1: four making pages on the eye (real code in `src/components/read/eye/`); rims draggable; the lesson is `/making/inside-the-loader-eye`, the real loader-eye page kept | Arun: "apply this in the codebase and add draggable"; making first, keep both | user, 2026-12-02 |
| 2026-12-02 | Default on real pages: Read + Page (the prototype defaulted to Listen) | A real page opens still; nothing plays or moves until asked | self |
| 2026-12-02 | Readability fixes on every Read page (measure per era, body size, lists, h3, glow, boxes, label floor) | Arun: "start this readability in this chat" | user, 2026-12-02 |
| 2026-12-02 | Every Read page on the eye (making, practice, skills, notebook essays); work cases and spread essays keep the rail | Arun: "Yes, all Read pages" | user, 2026-12-02 |
| 2026-12-24 | Open words: in Read, a phrase becomes the thing it names under the pointer (`open/`). The essay has 20; the making-of pages and Experience have their own; a lesson's cues answer too | Arun, with gd3.kr as the reference: "when we hover the need part to make it interactive … make my read 100x better" | user, 2026-12-24 |
| 2026-12-24 | "Read: nothing moves" is no longer the rule; it is "nothing moves until the reader points". Island line now "An article. Dotted words open." | Follows from open words | user, 2026-12-24 |
| 2026-12-24 | Rim items' empty boxes no longer take the pointer; reading hooks follow the text when an era rebuilds it | Two existing faults found while testing: the left of the text did not answer at mid-screen, and the essay lost its lesson marks in eras other than 1970 | self |
| 2026-12-24 | Links to other Read pages show that page's picture where the rims have no room, and a mouse follows them with one click | Two clicks for a mouse was the touch rule applied to everyone | user, 2026-12-24 |
| 2026-12-24 | The rims and the phone's lid name the section being read for the whole of it | Arun: "find the flaws and help me make it better". They named the nearest tick, so the next section was named from half way | self |
| 2026-12-24 | Every page ends on the next one (`PageEnd.tsx`): picture, title, summary, minutes, "All of Read". A shelf's last page leads to the next shelf | Essays ended on nothing | pending user |
| 2026-12-24 | The control no longer opens itself on a first visit; one line above it says "Three ways to read this", or offers the place the reader left, and goes on scroll | It opened over the first paragraph | pending user |
| 2026-12-24 | Essays in the eye: body in the era's body face (1970 was VT323), title and text on one left edge, no second margin on phones, share links in one line after the last word, no Fit chip | They kept the old sheet's layout inside the new shell | self |
| 2026-12-24 | "Best experience in 1970" no longer shows on essays inside the eye | It apologises for the other eras above the first line. The text is Arun's and still in `NotebookArticle.tsx` (`!eraReady && wide`) | pending user |
| 2026-12-24 | Rims step back while a full-width picture crosses the middle, and a rim name is gone before it reaches the text | Names were drawn over the desk photo and the prose | self |
| 2026-12-24 | Progress ends with the text, not with the page | The count could not reach 100% at the last word | self |
| 2026-12-24 | Making links use `--read-accent` | 2026's site accent is near white on a white page | self |

## Work cases inside the eye (2026-12-03)

Arun: the Work part should be like Read, with the same outer shell. `/work/<id>/read` now uses `EyeSurface` instead of `ReadSurface` (rail): the left rim lists every Read page with this case marked, the right rim its sections, and the island gives read / scroll / listen as on any other Read page. The case's scenes and the pictures are wider than the reading column; inside the eye they take the space between the rims (`min(1120px, 100vw − 46rem)`, `src/app/work/styles/read.css`) and never cross them. The prose takes Read's own type, no longer `.work-read`'s. The desktops at `/work` and `/work/<id>` are unchanged.
