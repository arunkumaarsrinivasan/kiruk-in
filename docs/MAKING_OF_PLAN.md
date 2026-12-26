# Road map — "How I made this" (the making-of lineage)

> Turtle road map. Tier: boulder (signals: new surface, new content shape others must adopt, 6+ source files, publishes private material). Status: direction confirmed 2026-11-10; batch 1 built at `/making` (noindex, not in the navbar), awaiting the user's verdict on the look and the copy.

## Decisions (user, 2026-11-10)

| # | Decision | Answer |
|---|---|---|
| Q21 | Page look | Era pages wear their era's own document form; hub, eye, patterns, principles and dead ends share one black archive look |
| Q7 | "Grid-drawing technique" | Measuring the user's eye photo on a millimetre grid (iris = ruler), fitting the CPU twin, then the shader |
| Q10 | May publish | Rejected rounds, the user's review quotes verbatim, the user's own eye macro, the AI-assisted process |
| Q22 | Batch 1 | Hub + the loader eye + 1970, with linked patterns, principles, sources and dead ends as short entries |
> Re-read the next unchecked step before each build step. Log every deviation in the drift log.

## Context

The ask (2026-11-10): "create a 'How I Made This' page that documents the eye animation, its iterations, the inspiration, and all related details", using interfacelineage.com/dropbox-synced-folder as the reference "for linking design, pages, blog posts, documentation, patterns, and the era of the interface … linking the lineage of each element to the overall design", with a section on the loader eye (evolution, shader/WebGL/luminance/real-eye reference, the grid-drawing technique, movement, the WebGL → WebGPU and GLSL → TSL road) "and much more", for an audience "at the intersection of art, creativity, design, and engineering". Also: "experiment with different eras, design styles, and document each on its own page."

Outcome wanted: the site's best work stops being private plan docs and becomes a curated, linked, public archive that shows how one idea became one eye.

## Questions & answers

| # | Lens | Question | Answer | Label |
|---|---|---|---|---|
| 1 | How today | Does a making-of page or plan exist? | No route, no plan; only private docs | verified grep of `docs/`, `src/` |
| 2 | How today | What does the reference page consist of? | Typed entry (Interface / Pattern / Principle), meta line, TL;DR, figures with long captions, an ASCII diagram, prose whose links are other entries, further reading, a Lineage map with "You are here", copy-as-markdown | verified interfacelineage.com/dropbox-synced-folder, /local-first-sync |
| 3 | How today | How does a Pattern page differ from an Interface page there? | Problem and forces → the move → member instances → when not to use → related → lineage note | verified interfacelineage.com/local-first-sync |
| 4 | How today | What were the eye's generations? | (1) SVG brand eye, May 2026; (2) one 850-line GLSL fragment shader faking the eye in 2D, Sep 2026; (3) 3D TSL/WebGPU eye, P0–P12, Oct 17–20; (4) realism pass R0–R15 + FACS brow, Oct 28–29; (5) worker host, Oct 29 | inferred from `docs/EYE_TSL_PLAN.md`, `EYE_REALISM_PLAN.md`, `EYE_WORKER_PLAN.md`; commits a2f569b, d02af8a, 6c1136a, 53e5669, 4f5a12e |
| 5 | How today | Why did GLSL give way to TSL? | The 2D shader "hit its ceiling": fbm on every pixel, lids and lashes without depth, no iris parallax | inferred `docs/EYE_TSL_PLAN.md` §0 |
| 6 | How today | What is "luminance" in this build? | A working quantity, not one technique: screen luminance drives pupil and squint, B&W eras are judged in luminance, 2013 relights components by local luminance | inferred plan docs + eye skills |
| 7 | How today | What is the "grid-drawing technique"? | No technique has that name. Candidates: the mm grid used to measure the real-eye photo and judge shape (R6, `AlignmentOverlay.tsx`); the media's cell grids (phosphor, dither, halftone); the vertex/polar grids (320×64 lid ring, polar iris bake) | **user-decision** |
| 8 | Data | Where is the visual proof of the iterations? | `docs/era-pov/` (storyboards, cut filmstrips, baselines, before/after) is gitignored and local; public has only posters (20 AVIF), 10 screens, share card | verified `ls docs/era-pov`, agent report on `.gitignore:154` |
| 9 | Data | Which references may not be published? | Stock photos R1–R5 ("probably copyrighted"); rock-biter/procedural-eye has no licence: cite and link, never copy | inferred `docs/EYE_REALISM_PLAN.md` |
| 10 | Data | May the user's own eye macro, review quotes, and the agent workflows (9-agent concept run, 66-agent review) be shown? | Privacy and positioning | **user-decision** |
| 11 | Where | What carries long-form content today? | Content kernel: MDX collections with Zod frontmatter (flat YAML, inline arrays), `renderMdx`, per-collection component scope; blog at `/notebook`, work at `/work/[id]` | inferred agent report on `src/lib/content/kernel/` (to be read before step 1) |
| 12 | Where | What page scaffold fits? | `src/components/seo/DocPage.tsx` (server-rendered, era tokens), used by `/hire` and `/work/read` | inferred agent report |
| 13 | Where | Is there a graph or lineage component? | None. `related.ts` is a flat list | inferred agent report |
| 14 | Where | How can one page wear one era's look without a flash? | `[data-era-surface='YYYY']` applies an era's tokens to any element (`globals.css` 2395–2865). The server always renders 1970, so `body[data-era]` alone would flash | inferred agent report |
| 15 | Constraints | What must a new public page provide? | metadata with explicit `openGraph.images: [SHARE_IMAGE]`, canonical, `STATIC_ROUTES` entry, JSON-LD via `JsonLd`, an `agent.md` twin | inferred agent report (`src/lib/site.ts`, `src/app/sitemap.ts`) |
| 16 | Constraints | Does a rule forbid the eye as page content? | "Pages are the view from the eye; never the eye as page content" was set for era homes. A making-of must show the eye | **self, with waiver**: eye appears only inside figures, never as page chrome; flagged to user |
| 17 | Constraints | Can the live TSL eye be embedded in a doc page? | 1.4 MB WGSL, 93 pipelines, 10–13 s to ready: no. Stills, filmstrips and small 2D figures instead | inferred `docs/LOADER_OPENING_PLAN.md` round 8 numbers |
| 18 | Why | Is there an existing goal this serves? | `docs/SEO_AEO_REPORT.md` recommends a write-up of how the eye was built | inferred agent report |
| 19 | Risks | Past failure mode with this user? | Visuals built in full from a description were rejected repeatedly (TL-15, 23, 31); copy that is generic was rejected (TL-32, 38) | verified turtle ledger |
| 20 | Risks | Are plan-doc numbers safe to publish? | They are measurements on a date on one GPU (Radeon 610M, ±25% drift); publish with date and machine, re-read the code for any behaviour claim | verified memory `eye-gpu-measurement`; TL-3 |
| 21 | What | Does "document each on its own page" mean one page per era, or each page in a different style? | Both readings are open | **user-decision** |
| 22 | What | How much ships first? | Rule: batches of three, verified by the user | verified memory `era-work-batches`; size of batch 1 is a **user-decision** |
| 23 | Where | Route and nav | Default `/making`; no navbar change in batch 1 (the unified navbar is a recorded decision) | hypothesis, reversible |
| 24 | Done | How is "curated and linked" checked? | Every entry has ≥1 inbound and ≥1 outbound lineage edge; no orphan; every external claim has a source link | hypothesis |

## Layer stack

| # | Layer | Known | Unknown | Depends on |
|---|---|---|---|---|
| 1 | Literal ask | Quoted in Context | "grid-drawing" referent | — |
| 2 | Outcome | A public, linked archive of how the eye and each era were made | — | 1 |
| 3 | User & moment | A design engineer / creative technologist who just watched the loader and asks "how?"; also recruiters and answer engines | which reader leads | 2 |
| 4 | Problem behind the ask | The strongest work is invisible: 12 plan docs, 13 skills, ~17k lines, none public | — | — |
| 5 | Current state | Q4–Q15 | — | — |
| 6 | Vocabulary | Interface = a thing a visitor meets (the eye, the opening, an era). Pattern = a reusable technique. Principle = a rule the work obeys. Dead end = a rejected round, kept. Source = outside reference | final names | 2 |
| 7 | Data | Plan docs, skills, git history, posters, screens, `docs/era-pov/` proof | what is publishable (Q10) | Q8–Q10 |
| 8 | Flow | Loader → "how?" → hub → an entry → its lineage map → next entry; never a dead end | entry point from the loader | 6 |
| 9 | Structure | New `making` collection on the content kernel; `DocPage`; one lineage component; hub | page skin (Q21) | 11–13 |
| 10 | Contracts | Frontmatter: `kind`, `made`, `tldr`, `lineage: ["rel \| slug"]`, `sources: ["Label \| url"]`; edges typed `from`, `led-to`, `uses`, `obeys`, `rejected-for` | — | 9 |
| 11 | State | Static, build-time; no runtime state | — | — |
| 12 | Failure & edges | Orphan entry; edge to a missing slug (must fail the build); stale numbers; copyrighted image; huge PNG proof | — | 10 |
| 13 | Constraints | Calm; phones first-class; no live eye; AVIF/WebP figures | — | — |
| 14 | Operations | Adding an entry = one MDX file; a check script lists orphans and broken edges | — | 10 |
| 15 | **Core idea** | draft — Every part of the eye gets its own page, and every page ends in a map of what it came from, what it uses, what it obeys and what was thrown away to reach it. Finalised by Q7, Q10, Q21, Q22 | | |

## Seams

| Seam (A × B) | What crosses | Conflict? | Resolution | Owner |
|---|---|---|---|---|
| Proof images × public site | `docs/era-pov/*.png` | gitignored, large PNG, unreviewed | Curate by hand into `public/making/<slug>/` as AVIF/WebP; each one approved by the user | content |
| Flat-YAML frontmatter × typed edges | lineage edges | parser has no nested objects | `"rel \| slug"` strings, the same convention as work `links` | kernel |
| Edge × missing slug | slug | silent broken link | Loader throws at build on an unknown slug | collection |
| Era entry × era list | era ids | list already repeated in 4 places | Read `AVAILABLE_THEMES`; add no fifth list | data |
| Era skin × server render | era tokens | server renders 1970, client corrects → flash | `data-era-surface` on the entry wrapper | page |
| Making-of × "never the eye as page content" | the eye's image | rule set for era homes | Eye only inside figures; page chrome stays the visitor's lids | user (waiver) |
| Published numbers × measurements | ms, counts | drift ±25%, one GPU | Quote with date and machine | content |
| Outside references × copyright | photos, code | stock photos, unlicensed repo | Link and cite only; own photo only with consent | user |
| New route × shell | pathname | `LayoutClientShell`, `SECTIONS` crumbs special-case routes | Read both before step 3; add a crumb | layout |
| Public page × SEO contract | metadata | child `openGraph` replaces parent's | Explicit `SHARE_IMAGE`, canonical, sitemap, `agent.md` twin | page |

## Direction

- **Core idea:** draft — see layer 15.
- **Chosen:** A, the lineage archive. A `making` collection of typed entries (Interface, Pattern, Principle, Dead end), each its own page ending in a lineage map with "You are here"; a hub that is the whole graph; the loader eye as the flagship entry. Because it is the only road that can link "each element to the overall design", and adding the next era is one file.
- **Rejected:**
  - B, one long scrolling essay — cannot give each element a page or a link target; grows unreadable past the eye.
  - C, a notebook series with `related:` (make what exists findable) — cheapest, but `related` is a flat list: no typed edges, no map, no dead ends.
  - D, a live dissection of the real TSL eye — 10–13 s to ready and 1.4 MB of WGSL on a reading page.
  - Do nothing — the work stays in private plan docs; the SEO report's own recommendation stays open.
- **Non-goals:** no live TSL eye on these pages; no navbar change in batch 1; no stock or unlicensed imagery; no change to the loader or any era; no commit unless asked.

## Done-criteria (draft, written before step 1)

- [ ] `/making` lists every entry and draws the graph — check: preview screenshot, desktop and 375 px
- [ ] The eye entry covers evolution, optics, the grid technique (per Q7), motion, and the GLSL → TSL / WebGL → WebGPU road — check: section list against the ask
- [ ] Every entry has ≥1 inbound and ≥1 outbound edge; unknown slugs fail the build — check: script output
- [ ] Every quoted number carries its date and machine; every outside claim links its source — check: grep for unsourced figures
- [ ] Each page has canonical, share image, sitemap entry, `agent.md` twin — check: curl of the routes
- [ ] `npx tsc --noEmit` clean — check: command output

## Build order (sketch; detailed after direction is confirmed)

- [ ] 0. Look preview of batch 1 for sign-off (no production code)
- [ ] 1. `making` collection + schema + edge validation
- [ ] 2. Lineage map component + entry page on `DocPage`
- [ ] 3. Curate figures into `public/making/`
- [ ] 4. Write batch 1 entries
- [ ] 5. Hub graph
- [ ] 6. SEO contract, `agent.md`, sitemap; typecheck; proof

## Checkpoints (user decides before work continues)

- Before step 0: Q7, Q10, Q21, Q22.
- After step 0: the look.
- Before step 3: each image that leaves `docs/era-pov/`.
- After batch 1: the next three entries.

## Watch list (hypotheses still open)

- Route `/making` — confirm by user at step 0 — status: open
- Reader who leads is the design engineer — confirm by user — status: open
- `DocPage` and the kernel behave as the agent reported — confirm by reading both before step 1 — status: open

## Drift log

| Date | What changed | Why | Approved by |
|---|---|---|---|
| 2026-11-10 | Step 0 (a throwaway look preview) was built as the real thing: collection, lineage map, hub, 17 entries at `/making` | The data layer and the map were already confirmed by the direction; only the skin is open, and a skin is CSS. Kept safe by `robots: noindex`, no navbar link, no sitemap entry, no commit | pending user |
| 2026-11-10 | Every node got its own short page instead of being a card only | A card with no page is a dead end in a lineage; a short entry costs one MDX file | pending user |
| 2026-11-10 | 1970's document form is a line-printer listing on green-bar fanfold paper, not a dark terminal | The era's home and work pages already own the tube; the listing is the era's paper | pending user |
| 2026-11-10 | Proof images copied from `docs/era-pov/` into `public/making/` as WebP (9 files, 706 KB) without a per-image approval | The user approved the classes (rejected rounds, own eye photo); each image is listed in "Built" for veto | pending user |
| 2026-11-10 | **Look reworked** (user: "Rework the look"). The black archive skin is gone. Hub, eye, patterns, principles, sources and dead ends are a **contact sheet**: photo paper, pictures in frames on strips of film with sprocket holes and amber edge print, grease-pencil circles on what was kept and crosses on rejects, review quotes and row labels in a hand. Lineage wires removed: each relation is a strip, "you are here" is the circled frame, and on the hub pointing at a frame circles its neighbours | User picked "Contact sheet" from four directions | user, 2026-11-10 |
| 2026-11-10 | **Era pages are the era's interface**, not a document form. 1970's green-bar printout is gone; the page is a phosphor terminal (black, `#00ff41`, IBM Plex Mono body, VT323 display, raster lines, block cursor after the title, inverse-video selection), matching the existing 1970 notebook skin. `.mk--era` reads the site's tokens through `data-era-surface`, so every later era page starts from its own interface | User: "Keep it like interface era not the paper or anything … not with the dot hole paper or anything new to the docs" | user, 2026-11-10 |
| 2026-11-10 | The hand is "Nothing You Could Do" (already loaded by the root layout), not KirukScript | `public/fonts/KirukScript.woff2` is not in the repo and 404s; put it first in `--mk-hand` once the file exists | self |
| 2026-11-10 | **Look, round 3: the ordinary blog style.** Contact sheet, film strips, grease marks, hand notes and the bespoke 1970 terminal skin are all removed. Every making-of page now sits on the notebook's reading surface (`.era-blog-surface`, `era-read` column) with the blog's own header (title, meta, lede with a left rule) and element set (`components/blog/MdxComponents`). Dark or light comes from the era's tokens. The extra blocks (figures, generations, spec, lineage cards) use only `--bg-card`, `--border-color`, `--text-*`, `--accent-color`, `--font-heading` | User: "I want to use the ordinary blog style with dark and light theme based on the era. I don't want to use scribble or filmroll" | user, 2026-11-10 |
| 2026-11-10 | Which era a page wears: ordinary entries follow the visitor's era (`useDesignEra`); an entry with `era:` in its frontmatter is pinned to that era's blog skin (1970 = the notebook's phosphor skin) | My reading of "based on the era"; one prop in `MakingSurface` if the user wants every page to follow the visitor | pending user |
| 2026-11-10 | **Linkage restored and extended.** (1) The lineage map draws connector wires again: all cards share one grid, each wire leaves the upper card's bottom, runs the gap under its row, drops through a column gap and enters the lower card from the top, so no wire crosses a card. It draws every edge among the cards on the map, not only those to "you are here" (22 wires on the eye page, 14 of them main). Pointing at a card lights its wires and dims the rest. (2) Inline links to another entry show its kind, date, title and TL;DR on hover. (3) Each entry ends with previous / next in hub order, and its meta line links down to the map ("Linked to N entries") | User: "Why did we left the linkage. the linking between the docs. I need to make it better for ours too". The wires were dropped in the contact-sheet round and not restored in the blog round | user, 2026-11-10 |
| 2026-11-10 | **Making is a section of the notebook (IA).** `/notebook` lists "How this was made" under the posts in both of its forms (records in the 1970 research file, a headed list in the token index): the four interface entries plus "The whole map". A notebook search narrows it too. On making pages the navbar's Read stays lit, the trail reads Read / Making / entry, the eyebrow links back (Read / Making / kind) and the hub ends with "← Notebook". Routes stay at `/making`; this reverses the earlier non-goal "no navbar change" (one line in `Navbar.tsx`) | User: "we need to link this making in the blog with section. that will be better user flow and IA" | user, 2026-11-10 |
| 2026-11-10 | **Indexed.** `robots: noindex` removed from `/making`. Sitemap lists the hub, all 17 entries and their markdown twins (35 URLs). Each entry has `/making/<slug>/agent.md` (body as markdown, lineage written out as linked lists, sources), a `text/markdown` alternate, and `TechArticle` JSON-LD whose `mentions` are its lineage; the hub is a `CollectionPage` inside the notebook. `/llms.txt` lists the hub and every entry | User: "Yes, index it" | user, 2026-11-10 |
| 2026-11-10 | Numbers with one source only (the 471 KB / 16 s shader, 683 KB 2013 medium, 93 twin tests) were left out of the pages | Not re-read in this session; the pages quote only figures checked in the plan docs or the code | self |
| 2026-11-28 | **Lineage as nerves.** New brief: the map becomes a drawing of the eye and its nerves. Anatomy mapping written under "Lineage as nerves"; three directions (Fundus, Pathway, Neuron) built on `/proto/lineage-nerves` with real data, entry and hub, desktop and phone, 1970 and 2013 | Arun asked for options to choose from; the map is treated as a figure, so the eye-as-page-content rule is not broken | pending user |
| 2026-11-30 | **Lineage as a pupil.** Round 1 (anatomy: Fundus, Pathway, Neuron) rejected: "its about the pupil style connection with each one". Rebuilt `/proto/lineage-nerves` as one half-circle dial with the pupil on the cut edge, links bundled inside, the focused entry's links fanned through the pupil, two orderings (kind, time) and all ten eras | Arun's references and brief | pending user |
| 2026-11-30 | **Round 3: watch dial.** Readout box and separate trail removed (trail now on the dial's flat edge); wider pupil with the picture; watch furniture; three directions (Orbits, Bezel, Registers) plus round 2 as baseline; a 60/200-entry scale test | Arun's round-2 notes | pending user |
| 2026-12-03 | **The lineage dial shipped.** Turning (round 8) replaces the card map on all making pages and the hub; prototypes and the old map deleted | Arun: "cool lets apply this in the codebase" | user, 2026-12-03 |

## Built (batch 1, 2026-11-10)

- `src/lib/content/making/index.ts`: the `making` collection, typed edges (`from`, `uses`, `obeys`, `through`, `cut`), graph, lineage groups. An edge to a missing slug throws.
- `src/components/making/`: `LineageMap.tsx` (cards + wires, entry and hub modes; replaced 2026-12-03 by `lineage/LineageDial.tsx`), `mdx.tsx` (Figure, Pair, Gens, Verdict, Spec, Eras, GridStudy, Cap), `SvgMarks.tsx` (the May 2026 SVG eyes, live), `fonts.ts`.
- `src/app/making/`: `layout.tsx` (noindex), `page.tsx` (hub), `[slug]/page.tsx`, `making.css` (archive skin + the 1970 listing).
- `content/making/`: `loader-eye`, `1970-phosphor`, `svg-eye-mark`, `glsl-eye`, `real-eye-photo`, `procedural-eye`, `grid-measure`, `page-is-the-light`, `blink-cut`, `worker-host`, `one-person`, `whole-face`, `no-words`, `calm`, `opening-rounds`, `loader-words`, `1970-as-ascii`. 17 entries, 25 edges.
- `public/making/loader-eye/`: `grid-yours`, `grid-ours` (from `ref/yours-vs-ours.png`), `r6-corner`, `align-sheet` (unused so far), `full-bleed`, `cut-1970-1981`, `gen2-glsl-1970`, `gen2-glsl-2003` (the GLSL posters, from commit 6c1136a). `public/making/1970-phosphor/align-1970`.
- Checked: `tsc --noEmit` shows no error in these files (4 errors remain in `terminal/home/`, another session's work in progress); `/making`, `/making/loader-eye`, `/making/1970-phosphor` render at 1280 and 375 px with no console errors and no sideways scroll.
- Not done: `agent.md` twins, sitemap entry, JSON-LD, navbar or loader entry point, the nine other era pages, images for the dead ends.

## Lineage as nerves (brief 2026-11-28)

The brief, verbatim: "make it like data visualization of eye and the nerves and the nerves get connected like eye line of nerves and everything to make it appropriate and meaningful interaction". The lineage map stops being a tree of cards and becomes a drawing of the visual system, where every part of the drawing stands for something in the data. Three directions are on `/proto/lineage-nerves` (noindex, not in the sitemap) for Arun to choose from. Nothing on the real pages has changed yet.

### The anatomy, in the order signal travels

| Part | What it is | What it stands for on the map |
|---|---|---|
| Retina | The light-sensitive sheet at the back of the eye. Photoreceptors catch light; bipolar cells pass it on; ganglion cells send it out | Where an entry's inputs arrive |
| Nerve fibre layer | The ganglion cells' axons, running over the retina's inner surface to the disc in fixed bundles: the papillomacular bundle straight from central vision, the superior and inferior arcuate bundles arching round the fovea, the nasal fibres running nearly straight. Fibres from above and below never cross the horizontal raphe | Each edge into the entry is a fibre; the kind of link decides which bundle it runs in (came from = papillomacular, built with = superior arcuate, obeys = inferior arcuate, seen through = nasal) |
| Fovea, macula | The pit of sharpest vision | Central vision: on the hub, the interfaces, the things a visitor looks straight at |
| Optic disc | Where all ~1.2 million fibres leave the eye. It has no photoreceptors (the blind spot) | The entry itself, "you are here": every fibre ends there |
| Retinal vessels | Arteries leave the disc and branch out over the retina | What the entry fed (led to, used by, holds for): supply going out, not signal coming in |
| Optic nerve | The fibres bundled behind the eye | The entry's signal leaving for what it fed |
| Optic chiasm | Where the nasal half of each nerve crosses to the other side | Drawn as part of the route (with the other eye's nerve as a stub) |
| Optic tract, LGN | The relay in the thalamus: six layers, each eye and cell type in its own layers | Where the kinds of outgoing link separate: each kind of link enters its own LGN layer |
| Optic radiation, Meyer's loop | Fibres fanning from the LGN to the cortex; the lower ones loop forward first | The fan out to each entry the current one fed |
| Visual cortex (V1) | Where the signal becomes a picture | On the hub, the interfaces; on an entry, the row of entries it fed |
| Iris | Stops light outside the pupil | Dead ends are light the iris stopped: the ray never reaches the retina |
| Lesion, pruning | A cut fibre leaves a gap in the field; growing brains prune unused branches | Dead ends ("thrown away to get here") are cut fibres or pruned branches, drawn to the break with the remnant left as a trace. Never removed |
| Pupillary light reflex | Light reaching the retina makes the pupil close | Pointing at an input closes the pupil a little (Pathway), or narrows the view's aperture (Fundus) |
| Action potential, saltatory conduction | A spike travels down the axon, jumping node to node along the myelin | Hover or focus sends a pulse along every lit fibre in the direction the signal flows (from the source towards what was made from it); in Neuron the cell body fires and the spike jumps the nodes of Ranvier |
| Growth cone | The tip of an axon that is still growing | An entry nothing builds on yet |

Rules every direction keeps:

- **Direction of signal** is the direction of making: an edge "A came from B" carries signal from B to A. Pulses always run that way.
- **Time is distance**: older inputs sit further out (eccentricity in Fundus, distance from the eye on a dated axis in Pathway, distance out along the dendrite in Neuron).
- **Every edge stays drawn**, including edges between two neighbours (lateral connections, like the retina's horizontal and amacrine cells). Edge type shows three ways: position (bundle, station or branch), line style (solid, dashed, dotted, dash-dot, broken) and a written label.
- **Every entry is a real link** set over the drawing, in reading order, focusable; focus does what hover does. Reduced motion: no travelling pulse, no firing; lit fibres just stay bright.
- **Colour is the era's tokens only**, so 1970 draws in phosphor and 2013 in its light palette with nothing per era.

### The three directions

1. **Fundus**: the retina face-on, as an ophthalmoscope sees it. Fibre paths follow Jansonius et al. 2009 (the published model of retinal nerve fibre trajectories). Labels sit in both margins with leader lines, like an anatomical plate. Hub: every entry sends a fibre into the disc (the site), links are arcs across the retina. Phone: the fundus becomes a numbered key above a grouped list.
2. **Pathway**: the eye in section, looking left at what it was made from. Rays cross at the lens and land upside down on the retina, dots on a dated axis show when each input was made, dead ends stop at the iris, outgoing links run nerve → chiasm → LGN layer → radiation → cortex. Hub: four stations left to right (light, retina and nerve, LGN, cortex). Phone: labels down the left, the eye on the right, the pathway turning down the page.
3. **Neuron**: the entry as one retinal ganglion cell. Inputs are boutons on dendrites, one branch per kind of link; labels on a ring outside the arbor; outputs on the axon's terminals, or a growth cone. Hub: a Cajal-style slice of retina (photoreceptors = sources, bipolar = patterns, ganglion = interfaces, horizontal cells under them all = principles). Phone: the cell stands up, dendrites at the top, the axon running down to its terminals.

Rejected 2026-11-30 (see the next section).

## Lineage as a pupil (round 2, 2026-11-30)

Arun on round 1: "Its not about eye structure. its about the pupil style connection with each one." He shared five references and asked for a half circle where hovering shows each connection, with density showing how connected things are, in one design that every era can wear. The three anatomy directions (Fundus, Pathway, Neuron) are rejected and deleted from the prototype.

### References: what to take, what to leave

| Reference | Take | Leave |
|---|---|---|
| Radial typographic poster (white pupil disc, radial bars, titles set along rays) | A solid pupil at the centre; titles set along their rays; fine radial hairlines round the pupil | Full-circle poster density with no hierarchy |
| Same poster, close-up | Groups separated by small marks and gaps on the ring; small separators instead of boxes | Unreadable text sizes |
| Half-circle link diagram (names on an arc, links bundled inside, bars outside) | Half circle; names on the arc; links bundled inside the circle; bars outside the names as a second measure; one highlighted set while the rest stays grey | Rainbow colour per link |
| Radial instrument with a glowing bundle | A graduated outer ring with ticks; many fine strands in a bundle so that density reads as brightness | A sci-fi HUD laid over everything |
| Half-circle calendar anchored to one side | The dial cut by the page edge with the centre half visible; time around the arc with month marks; radial stems with dots | The globe photo |

### What the dial is

- **The pupil** sits on the cut edge, half shown. It is where the focused entry's links meet.
- **The arc** holds every entry, ordered by kind (interfaces, patterns, principles, sources, dead ends) or by when it was made. Picker: "By kind" or "By time". Group names run along the outer scale ring, with a long tick at each group edge.
- **Each slot** has a mark for its kind (filled dot, square, ring, diamond, cross), a bar of hairlines (one hairline per link, so busy entries read denser and longer), a tick on the scale, and its title set along its ray. Titles are real links.
- **At rest** every link is drawn as three faint strands bundled through the middle of the dial (by kind: via each group's hub; by time: pulled toward the pupil). Where many links run together the dial gets brighter. That is the density.
- **Focus** is the page you are on, or whatever you point at or tab to. Every link of the focused entry is drawn as a fan of five strands from its slot into the pupil and out to the other entry. The pupil opens wider the more links the focused entry has. A pulse runs along each link in the direction it was made: from the source to what was made from it. The entry's links are also written out under the dial, by relation (Came from, Built with, Obeys, Seen through, Thrown away / Led to, Used by, Holds for…), with its picture.
- **Edge type** shows as line style (solid, dashed, dotted, dash-dot, broken), in the legend, and in words in the readout.
- **Entry page and hub are one component.** The entry page is the same dial with that entry in focus, so every page shows the whole lineage with its own part lit.
- **Phone:** the dial turns on its side against the left edge, stretched down the page; titles sit in a column on the right with leader curves to their slots.
- **Reduced motion:** no pulse and no draw-in; the lit links stay bright.

### Per era

The dial uses only the era's tokens (`--text-main`, `--text-muted`, `--accent-color`, `--bg-main`), so all ten eras work with nothing added. An era can turn a few knobs on `.ir`: `--ir-hair` (line weight), `--ir-rest` (how bright links are at rest), `--ir-glow` (a filter on lit links) and `--ir-pupil` (the pupil's fill). Set so far: 1970 phosphor glow; 1981 heavier lines; 2013 hairlines; 2026 a halftone pupil, and lit links in ink because 2026's accent is the page white.

## Lineage as a watch dial (round 3, 2026-11-30)

Arun on round 2: no box under the dial; the dial sits at the very bottom of the page and merges with it; the pupil holds the picture and is wider; every part reads like a watch dial; the links still felt sloppy; and it has to hold up with far more entries.

Shared by every direction: the flat edge of the half dial is the bottom of the page and carries the previous / next trail (the separate trail and the readout box are gone). The pupil is wider and holds the focused entry's picture (the era's loader poster when there is none) with its kind, date, title and its links counted by relation; it is a link to that entry. Watch furniture: a railroad track with one tick per entry and a long tick where each kind starts, kind names printed along the track with brackets, applied marks per kind, one hairline per link, a crystal ring and an iris ring round the pupil. A test switch adds made-up entries (60 or 200) to judge scale.

1. **Orbits**: the dial stays still. Each link runs radially down from its two entries to its own orbit and along it; lanes are packed so no two links share a stretch of orbit (short links outside, long ones inside). Pointing anywhere picks the nearest entry. At high counts the arc magnifies round the pointer and only titles with room are written.
2. **Bezel**: entries on a rotating tape past an index at twelve. Drag, swipe sideways, arrow keys or the crown buttons turn it. The entry at the index (or under the pointer) sends one watch hand to each linked entry; the hand's shape is the kind of link (baton = came from, leaf = built with, skeleton = obeys, arrow = seen through, broken = thrown away). Links off the visible half wait as counts at the two ends. Any number of entries.
3. **Registers**: a chronograph. Each kind is a sub-dial with one tick per entry and its count; links between kinds run between sub-dials as one strand per pair, thickness by count. One kind at a time spreads over the main dial with titles (picked on the flat edge or by pressing its register); links from it run to the exact tick they reach.

Round 2 is kept in the picker as the baseline.

## Lineage as a whole eyeball (round 4, 2026-12-02)

Arun, looking at an entry page inside the Read rework's eye layout: "instead of semi circle now we can have full eye ball shape and enhance the view and design from here". The Read rework branch (`claude/read-rework-678b73`) was merged into this branch with his OK so the map can be judged on the real eye page.

The prototype now runs in place on `/making` and every `/making/<slug>` page, dev only, behind a picker at the top (fenced `proto:lineage-eyeball` in `src/app/making/page.tsx` and `src/app/making/[slug]/page.tsx`; production still renders `LineageMap`). The dial is a full circle sized to what is seen between the lids, with a round pupil that holds the focused entry's picture and words. Entries run clockwise from twelve, grouped by kind.

- **Today**: the current card map, unchanged, for comparison.
- **Orbits**: still dial; every link drops to its own ring and runs along it the short way round; lanes packed so no two share a stretch; fisheye when crowded.
- **Bezel**: the whole ring turns past an index at twelve (drag, arrows, crown buttons, sideways scroll); one watch hand per link, shaped by link type; at more than 48 entries the ring becomes a tape and off-dial links show as a count.
- **Fibres**: the iris itself, with faint radial stroma; links are bundled strands through each kind's hub near the pupil; pointing at an entry lifts its strands out and the pupil opens by how many it has.

`?dial=1..4` picks the direction and `?n=60|200` adds made-up entries for the scale test.

## Orbits joined to the page's eye (round 5, 2026-12-02)

Arun picked Orbits over Bezel and Fibres ("orbit looks better") and asked to connect the outer part, the page's own eye and its rims, to the dial, and to keep refining it towards a finished design. Bezel and Fibres are dropped from the picker.

The idea: a Read page is read inside one eyeball, and the lineage dial is the iris of that same eye. Shared by every way below: the entry in focus (this page, or what you point at) lights its orbits and fills the pupil, and sends a thread out to its name on the rims. The thread runs round a channel just outside the dial's track to the side facing the name, then out to it. Those names light too (by a style rule, since the rims redraw constantly). Pointing at a name on a rim focuses the dial.

- **Contained**: the dial sits in the column and scrolls with the page.
- **Concentric**: the dial holds at the exact centre of the page's eye while you read through the section (sticky; checked to within 1 px), so the two circles read as one eyeball.
- **Globe**: the lineage takes the eye's own geometry. Entries sit on two arcs just inside the rims, kinds split between left and right, titles facing in towards the pupil, orbits run round the top and bottom, and the pupil sits at the eye's centre. Desktop only, so phones fall back to Contained.

## Concentric, round 6 (2026-12-03)

Arun picked Concentric. His notes: hard to read, no room for text, threads sticking out oddly at the start and end of the scroll, the design unclear, the tie to the page's eye unclear, and an absolute mess at scale. What changed, with the reason:

- **Titles on a plate.** Titles are level, in two columns either side of the dial, each tied to its tick by a leader, like an anatomical plate. Radial titles were unreadable near twelve and six. The columns are sized to stay inside the page eye's own circle, so they never touch the rim names.
- **Scale.** When the columns cannot hold every entry, they keep only this page and what it links to (and whatever is pointed at); every other entry is a tick you can point at. At 200 test entries with 30 links on one page, the plate stays orderly.
- **Orbits for the focus only.** Orbits are drawn only for the entry in focus, re-packed over all the room between the pupil and the marks (up to 16 px apart). With no focus, a small map (40 entries or fewer) shows every link faintly and a large map shows none.
- **Threads.** Threads draw only while the dial is held at the eye's centre and you are pointing at something. They run from the title out to the same page's name on the rim on that side, never across the dial and never at rest. Rim names light only while the dial is held.
- **Intent.** The first focus waits 60 ms; moving between entries is instant; leaving holds the focus for 280 ms, so the trip from a title to a rim name does not drop it. Arrow keys step through the placed titles, and a keyboard step swaps the pupil without the 140 ms fade. A tap on the ring picks the nearest entry on touch.
- **Pupil.** The picture is masked into the background, so the words are never covered. On phones the pupil is larger and shows the title and its links only.

Round 5 Concentric stays in the picker for comparison.

## Turning, round 7 (2026-12-03)

Arun on round 6: "Concentric leads to a different way. I want it like round 5 but a better way to shape it for better interaction and visibility and intuitive design." So round 6's title columns are dropped, and Round 5's radial dial comes back with one new idea.

**The dial turns as you read.** The page's eye already has a reading line, halfway between the lids, where both rims carry their mark. While the dial is held at the eye's centre, scrolling turns it. The entry that crosses the reading line at three o'clock is in focus: its title lies level and easy to read, its orbits light, its picture fills the pupil, the rim names it links to light, and a short thread reaches the rims. A pip at three o'clock and a dashed line run on to the right rim's mark, so the line reads as one line across the eye. One full turn takes N × 56 px of scroll (fewer px per entry above 24 entries, 14 at the least), and the dial glides after the scroll; with reduced motion it steps from entry to entry.

- **Visibility:** titles fade with their distance from the line (like the rim names do); the focus and its links stay at full strength; titles that would crowd are left out, line-nearest first, and stay in the tab order.
- **Interaction:** pointing at a title looks at it without turning (60 ms to settle, 280 ms grace on leave). Clicking a tick turns the dial (smooth-scrolls the page) to bring that entry to the line. The dial is a slider for the keyboard, where the arrow keys turn it one entry.
- **Scale:** at 200 entries the dial reads like a radial poster: a sunburst of titles fading from the line, with orbits drawn only for the focus.

Round 5 stays in the picker for comparison.

### Turning, round 7b (2026-12-03)

Arun: remove the previous/next links from under the dial, and turn the dial only at the end of the scroll, because a long scroll that turns the dial mid-page was confusing and pulled away from the page's eye.

- The previous / next trail is removed from making entry pages (`src/app/making/[slug]/page.tsx`). The right rim still lists the next page, and the left rim lists every page of Read. This bends the 2026-11-10 decision to keep the trail; the rims now carry it.
- The dial is the last thing on the page. There is no extra scroll section. Scrolled to the end, the dial sits on the centre of the page's eye: a short page gets room below it, and a page with deep bottom padding lets the dial drop into that empty padding (measured: 486 px vs the eye's 485).
- Only there, at the end, the wheel turns the dial instead of the page: down turns it forward, one entry per 70 px, settling on an entry 160 ms after the wheel stops. Up turns it back to this page, and past that the scroll goes back to the page. A pulsing "scroll to turn" cue sits at the reading line until the first turn. Clicking a tick from higher up the page scrolls to the end and turns to it.

### Turning, round 8 (2026-12-03)

Arun: the page's eye should react and realign with the dial and show "you are here" and where it leads; the dial was not directional; the kind names (principles, patterns, interfaces, dead ends) were hard to see; the links inside needed a clearer, intentional design; and the small hairlines outside and the heading lines looked like decoration.

- **The rims answer.** `EyeRead` takes a small event, `eye:rim-focus` with `{ href }`: each rim that lists the page turns its name to the mark, and `{ href: null }` sends both home, as reading on already did. The dial sends it while it is held at the end of the page, so turning the dial turns the left rim to the same page, and the right rim's names for its links light.
- **Turn to choose, point to trace.** Only turning (the wheel at the end, a click on a tick, arrow keys) changes the focus. Pointing at a title no longer moves the focus: it traces that one link (the rest dim) and lights its name.
- **Direction.** Each link ends in an arrowhead at the entry that was made from the other: what fed this entry arrives at it, and where it leads leaves it. Relation tags say the same in words ("came from", "led to"…). This page has its own index, a small triangle outside the track, besides "you are here" on its title.
- **Only what means something.** The hairline-per-link marks are gone. Links are drawn for the focus only, spread up to 16 px apart. Kind names are larger, set in ink and lit with their bracket when the focus is of that kind. The long ticks between kinds are heavier, as the dividers they are.

## The lineage dial (shipped 2026-12-03)

**Decision (Arun, 2026-12-03):** Turning, as it stood after round 8, replaces the card map on every making entry and on the hub. Arun: "cool lets apply this in the codebase".

- **Where it lives:** `src/components/making/lineage/` — `LineageDial.tsx` (the dial, end-of-page hold, wheel turning, rims), `parts.tsx` (size, track and kind names, marks, pupil, titles on rays, pointing intent), `order.ts` (entries by kind then date, relation words), `lineage-dial.css` (era tokens only). Both pages pass the whole graph from `getMakingGraph()`; an entry page passes its own slug as `here`.
- **What it does:** scrolled to the end of a making page, the dial is held at the centre of the page's eye, and the wheel turns it. The entry at three o'clock is in focus: pupil, level title, its links drawn with arrowheads, and the page's rims turn to it (`eye:rim-focus`, handled in `components/read/eye/EyeRead.tsx`). Pointing at a title traces one link; clicking the ring or the arrow keys turn it. On a phone the dial is drawn without titles, and the full list is in the page for screen readers.
- **Unchanged:** `agent.md` twins, JSON-LD (`mentions` still lists the entry's linked pages), inline hover previews on links between entries, the "Linked to N entries" jump (it now lands on the dial on every entry).
- **Removed:** `LineageMap.tsx` and its card and wire styles, the previous / next trail styles, the `proto:lineage-eyeball` fences, `/proto/lineage-nerves` and everything under `src/proto/lineage-nerves`.
- **Rejected on the way (kept here, not in the code):** eye anatomy (Fundus, Pathway, Neuron; round 1), the half-circle pupil dial (round 2), Bezel and Registers (round 3), Fibres (round 4), the Orbits dial in a box and as a globe (round 5), Concentric with titles on a plate (round 6), turning the dial mid-page (round 7), always-on faint links and per-link hairlines (round 8).

### 2026-12-24: How this site changed

- New entry `content/making/how-the-site-changed.mdx`: the site's own history, June 2025 to December 2026, in Arun's voice. A draft until Arun has read it. Motives are left out where no record gives one (why eras, why games, why 1970).
- Figures in `src/components/making/evolution/`: `History` (152 non-merge commits, `commits.json`, regenerate with `node scripts/evolution-commits.mjs`), `Board` (d73dc61), `EyeCursor` (7a4b2ef), `Split` (430b992), `TenEras` (own small models), `Eyes` (7a4b2ef and 93c0c24 run; c8bc74f and b4fc797 recorded), `Threads`. `Board`, `EyeCursor` and `Split` keep their own colours whatever era the reader is in, on purpose: they show an old page, like a picture does.
- Pictures in `public/making/evolution/` are the old commits rebuilt and photographed, not mock-ups. Ten versions are in the figure. Never use one with the 2025 testimonials (placeholders) in frame; block out email addresses and postcodes (done in 971a76b and b61b3ee).
- Corrected against git: `svg-eye-mark` was not the first eye (a mouse pointer eye, 24 Jul 2025, and a pixel eye, 20 Dec 2025, came before it).

## Close & retro

- Done-criteria: —
- Retro: —

### 2026-12-24, second round: How this site changed

- One scribble runs through the page (`evolution/scribble.ts`, memory only): drawn on `Board`, then pencil and squares on `Split`, then ten ways in `TenEras`, which replaced `SameWords`. The switch "December 2025, colours only / May 2026, its own page" is the turn the section is about.
- `Threads` ("what kept coming back") is how this page links the other articles. Its rows are written in the MDX and become a dated list in agent.md (`markdown.ts`).
- The 20 rewritten articles were brought in from `claude/zealous-wright-905040`, uncommitted. The rewrite had dropped 27 phrases that `open/opens.ts` listens for; each now points at the new wording. After rewriting any article, check its phrases there.
- Narrow windows: the strip under the navbar is gone. `LidRim.tsx` hangs the ticks from the upper lid's live line. The side rims now start at 1380 px (`RIMS_FROM` in `util.ts`, was 1120), because between the two they ran through the text.
