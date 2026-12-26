---
name: read-directory
description: "Build or change anything on Read, the site's reading section: the Read home at /notebook, its shelves (Life, How this was made, Work, Skills), the rail, page layouts for essays, making-of entries, work-in-words and practice pages, skill pages, the mdxcn figures, the pixel-arrow cursor and the era styling of reading pages. Use before adding a page, a shelf, a figure or a visual change to any of them. Triggers on: Read, notebook, reading page, blog page, shelf, directory, rail, table of contents, making-of, how this was made, work in words, practice, experience page, how I work, skills page, mdxcn, GraphTimeline, GraphStat, figure, read cursor."
---

# Read: one library, one layout

Read is everything on kiruk.in written to be read. It is a small library: **shelves** (kinds of writing), **pages** (things to read), one **rail** that always says where you are, and one calm reading layout in every era. Plan and drift log: `docs/READ_DIRECTORY_PLAN.md`; the making-of's own plan: `docs/MAKING_OF_PLAN.md`.

## The map

| Shelf | Source | Page route | Page renderer |
|---|---|---|---|
| Life | `content/blog/**` (+ notes) | `/notebook/<slug>` | notebook article inside `ReadShell` |
| How this was made | `content/making/*.mdx` | `/making/<slug>`, hub `/making` | `MakingSurface` → `ReadSurface` |
| Work | `content/work/*.mdx` cases, `portfolio-data` projects, `content/practice/*.mdx` | `/work/<id>/read`, `/practice/<slug>` | `ReadSurface` |
| Skills | `.claude/skills/eye-*/SKILL.md` | `/skills/<name>` | `ReadSurface` |

- **One list feeds everything:** `src/lib/content/read/directory.ts` builds the shelves; the Read home (through `wheel.ts`), the rail (`rail.ts`) and search all read it. A new page appears everywhere by existing in its collection. Never hand-list pages anywhere else.
- **URLs never move.** The directory is navigation, not a migration. `/notebook`, `/making/*`, `/work/<id>/read` are indexed.
- **A new shelf** is one adapter in `directory.ts`; the wheel gives it an arc on the inner ring and its pages on the rim by itself.

## The layout

- **Every Read page is read inside the eye (since 2026-12-02)**: making-of entries, practice and skill pages through `EyeSurface` (`src/components/read/eye/`), notebook essays through `EyeRead` in `bare` mode (the essay keeps its own head, body and foot; `NotebookReaderBody eye` marks its sheet as the body). Rims on both sides, the lid control (Read / Scroll / Listen, Page / Steps). Exceptions that keep the rail: spread or fit-to-height essays (pages side by side), and the work cases at `/work/<id>/read` (not this skill's to change). Rules for the eye and for lessons: skill `read-lesson`. The rail notes below describe those exceptions and the Read home.

- **Rail** (`ReadShell`): Read and the shelves with counts; then "On this page", the page's `##` headings numbered 01…, ids from `github-slugger` so they match `rehype-slug`; then the other pages on this shelf. On phones only the shelves stay.
- **Column**: prose at a 46rem measure; pictures, figures, maps and the lineage take the full column (`.read-article > …` in `read.css`).
- **Read home = the dial** (`src/components/read/dial/ReadDial.tsx`, since 2026-12-03): one concentric dial inside the eye's globe, shelves on the left rim, the page being looked at on the right rim. **The pointer is the gaze** (2026-12-24): the pupil turns to the page pointed at and takes its picture, the right rim reads it out and its links are drawn, without turning the dial. A shelf's name lights its pages. A mouse opens the page it is shown with one click; a finger turns to it first. `at` is the page on the reading line, `viewAt` the page being looked at: whatever shows a page uses `viewAt`, whatever moves the dial uses `at`. Which names have room is settled by `at` alone, so pointing never moves a name away from the pointer.
  - **The words beside the globe are level text** (2026-12-24): kicker, title at the mark, the action directly under it, then facts, summary and sections. The action is never the thing that gets cut on a short window: the summary shortens first, then whole sections drop. *Why:* "Open it" was not drawn at all at 1280×720.
  - **A name on the dial is one line.** Put a state after it, never under it. **One thing is said once**: the title is not repeated in the pupil or at the reading line.
  - **Rest positions**: the root has `scroll-padding-top` for the lid, so a snap stop on Read must not add its own `scroll-margin-top`. Check: at rest `scrollY` is a multiple of 96.
  - **React draws the dial per page** (`at` is whole); the fraction between two pages is a rotation set by ref in `settle()`. Anything that needs the exact angle mid-turn adds `residue.current`.
- **Reading places** (`src/components/read/place.ts`): how far each page was read, in localStorage, never sent anywhere. The dial opens at the page read last unless the address has a shelf or a search.
- **Before the dial: the wheel** (`src/components/read/wheel/`, 2026-11-28 to 2026-12-03; `ReadHome.tsx` is the retired layout). One card file of every page, two distances behind "Wheel · Step in" (Step in by default, the reader's choice remembered). Step in: the rim passes a fixed mark at three o'clock with the names along it; one ring in, the shelves and their kinds lettered on the circle; the card at the mark as a round disc, summary and Open it left-aligned under it. Wheel: the whole file drawn by `WheelArt` from `look.json`, the round card in the middle, summary left-aligned at the side. Scroll turns it, typing searches, `?q=` and `#shelf` arrive. No rail, no visible title.
- **Changing the wheel's look**: in `/lab/wheel` (seeded generator, Save writes `look.json`), not by prompting variants. The user's standing asks for the wheel: rounded pictures and words set on circles; summaries left-aligned; page names on the rim stay along their radius.
- **Hierarchy is five type sizes**: kicker/label/fact (small caps, accent or muted), row title, shelf title, lead title, page title. Numbers and labels take the accent; summaries are muted; titles take the text colour.

## Reading type (2026-12-02; numbers in `docs/READ_MDX_RESEARCH.md`)

The blog's MDX elements carry `mdx-*` classes (`mdx-p`, `mdx-list`, `mdx-li`, `mdx-h3`, `mdx-quote`, `mdx-a`, `mdx-code`, `mdx-pre`, `mdx-img`, `mdx-table`); their reading look is set in `read.css` under `:is(.read-main, .read-article)`, so the blog elsewhere keeps its own. Never put an inline `style` on those elements again: it outranks the reading rules.

- **Measure in em, per era, about 68 characters** (`--read-measure` on the surface; 1970's mono 63). Measured from each face's real average letter width, not guessed: 29em default, 1970 38em, 1991 26.5em, 1995 31em, 1997/2003 33.5em, 2026 29.5em. A new era or face gets measured the same way before it ships.
- **Body** `--read-size: clamp(1.0625rem, 0.95rem + 0.45vw, 1.25rem)` (17 px phone, 20 px wide); `--read-leading` 1.6 (1970 1.7, 1991 1.55); 1em between paragraphs; `text-wrap: pretty`; hyphens on phones except 1970.
- **Lists are body text**: same size, colour and leading, with markers (muted). **h3** differs from body by face, size and weight.
- **1970 glow belongs to display type**: body, lists, captions and tables carry a 2 px trace only (the green is ~15:1 already; the glow only blurs).
- **Labels floor at 12 px** (13 px in 1970).
- **Labels are words, not codes** (2026-12-03): inside the eye no capitals, tracking, slashes or section numbers; the right rim numbers sections. h2 is the text colour, not the accent (an accent heading reads as a link). The lede has no rule beside it. Figure titles are sentence case.
- **Pictures keep their era's frame**: `.mk-frame`, `.mdx-img` and the essay `era-photo` are a print laid on the page (2 px era border, 0.25rem mat, card fill). Arun asked for the old-school border back on 2026-12-03; the no-box rule is for text blocks, not pictures.
- **Still boxes to remove**: `.mk-card` and `.mk-hub__start` on the /making hub, and the floating `.mk-ref__tip` (moving to the rims).

## The rules (each one was learned by getting it wrong)

1. **Ordinary blog style.** Reading pages use the notebook's reading surface and the blog's element set. No visual metaphors: no film strips, paper, grease pencil, scribble, printouts or bespoke terminal skins. *Why:* three look rounds were rejected for this; the user wants "the ordinary blog style with dark and light theme based on the era".
2. **The era gives colour, face and pointer, nothing else.** Page, text, accent and heading face come from the era's tokens (`data-era-surface`). **No boxes**: no panels, borders, shadows or era buttons around blocks. Blocks are separated by hairlines and space. *Why:* "remove the box added extra. I just need to use the colour."
3. **1970's live colour is the work tube's orange `#ff8a2a`** (`--read-accent`), because the site's 1970 accent is the same green as its text. VT323 display type scales by `--read-display: 1.4`.
4. **The pointer is the work tube's pixel arrow** (`ARROW` in `control-room/pixel-icons.ts`), drawn in era colours by `ReadCursor` and set as the real CSS cursor: text colour at rest, accent over links. Not the site's dot cursor. Surfaces outside the notebook carry `data-own-cursor` so the dot stands down.
5. **Linkage is the point.** Never drop links between pages when restyling: the lineage map with routed wires, hover previews on links to other entries, previous/next, the rail. *Why:* "Why did we left the linkage."
6. **Pictures are clickable through the title.** The title link stretches over its tile (`.read-hit::after`); never wrap a whole card in one `<a>`.
7. **Calm.** Nothing animates unless the reader caused it. mdxcn's scroll-in fades are switched off at the source (`graph-motion.ts`, `CALM`). The one movement allowed: inside the eye a Read figure is drawn once when the reader scrolls it to the eye's middle (`components/read/figures/figures.ts`), never with reduced motion, never for a figure already above the middle on arrival.
8. **Show one screen before rolling out a look.** Build the smallest real screen, get a yes, then apply it everywhere.

## Figures

**Every MDX page uses Read's own figures** (making, practice, skills, notebook essays, the desk preview): `src/components/read/figures`, spread into the blog's `mdxComponents` over mdxcn's, and with it Read's `table` for every plain Markdown table. Same tags, same Markdown inside, so content never changes; drawn in the era's body face with real lines, large numbers and sentence-case titles. mdxcn's text-drawn look (mono, dashed rules, `[ BRACKET ]` titles, box-drawing glyphs) was rejected for reading on 2026-12-03: "ascii and not clear with the intention". Reference for the grammar: tcosta.com/fragments (a label, a large measured number, one line of what it means; figures answer the sentence before them).

mdxcn still supplies the rarer figures (kpi, compare, spec, callout) and the Read home prototype; the work cases have their own set (`WORK_MDX`). mdxcn's source is in `src/registry/default/`, themed by `mdxcn.css`, wrapped in `src/components/figures` with `frame="rule"`. Read's figures reuse its Markdown parsers (`graph-frame`).

Figure titles are sentence case (`title="One cut"`), never capitals. Write the figure for the sentence before it: what to look at, and the number that proves it.

| Use | Tag | Write inside |
|---|---|---|
| Stages that hand on to each other | `Flow` | `- Bloom: only what is brighter than the page`; a nested list = what a stage also feeds; **bold** = the stage that matters |
| A sequence in time | `GraphTimeline` | `- date: label — note`; **bold** = now |
| A few numbers | `GraphStat` | `- 334 commits` (value first); **bold** = accent |
| A procedure | `Steps` | ordered list, title line, indented body |
| A hierarchy | `GraphTree` | `nodes={[…]}` or nested list |
| Rows of facts | a plain Markdown table | drawn by Read's table: row lines, numbers set apart, links kept; three or more columns become named blocks on a phone |
| Label and value | `Spec` | `rows="Cornea \| 7.8 mm radius; …"` |

- **Never draw a diagram with box characters** (`──►`, `├`, `└`) in a code block. Write it as a `Flow`. A code block is only for real code or literal screen text, and is a tinted plate in the era's mono.
- **Numbers are set apart** in tables, spec sheets and flow notes (`markNumbers`): a value with its unit or range ("0.73 to 1.15 s") in the text colour and semibold. Body prose is left alone.
- **Captions name, then explain**: `**The alignment overlay.** The thin curves are…`. Never "FIG 1." or other codes.
- **Every picture opens larger** on a click (figures.ts `useZoom`): the largest size next/image has, its caption under it.

| Use | Tag | Write inside |
|---|---|---|
| A sequence in time | `GraphTimeline` | `- date: label — note`; **bold** = now |
| A few numbers | `GraphStat` | `- 334 commits to the frontend` (value first, no colon); **bold** = accent |
| A procedure | `Steps` | ordered list, title line, indented body |
| A hierarchy | `GraphTree` | `nodes={[…]}` or nested list |
| Short data | `GraphTable` | a Markdown table of short cells |
| Facts | `GraphSpec` | `- label: value` |

Long sentences in cells clip: keep those as ordinary Markdown tables. At most two figures in a row, with prose between.

## Content rules

- **Practice pages** (`content/practice/`) with `review: true` are drafts for Arun to edit: they show a draft note and are `noindex`. Numbers come only from `docs/resume/MASTER-CAREER.md` and `POSITIONING.md` lines marked safe; never print ages, user counts, or claims those files refuse.
- **Making-of**: quote numbers with date and machine; outside references are cited and linked, never copied; Arun's review quotes are verbatim.
- **Skills shelf** publishes only the project's own `eye-*` skills. Third-party skills in `.claude/skills` stay out.

## Checks before saying done

- `npx tsc --noEmit` clean for touched files.
- Look at one dark era (1970) and one light era (2013) at 1440 px, and 375 px for a layout change. Reset the pane's era to 1970 afterwards.
- A screenshot cannot show the native cursor; say so instead of claiming it.
- Log every deviation in `docs/READ_DIRECTORY_PLAN.md`'s drift log in the same change. No commits unless asked.
