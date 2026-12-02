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
- [ ] **4. Word-triggered figures.** The reference's `on("word")` contract on our own figures: a `GraphTimeline` step lights when its date is spoken, a `Pair` swaps sides, the eras strip moves. One page first (the loader eye).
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
| 2026-12-02 | The lesson speaks with the browser's speech synthesis, or paces silently at ~175 words a minute | No recording exists yet; this is to judge the lit word, the scroll and the rims, not the voice | self |
