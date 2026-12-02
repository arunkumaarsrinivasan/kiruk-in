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

- **Inside the eye (rolling out since 2026-12-02).** Pages listed in `EYE_PAGES` (`src/components/read/eye/EyeSurface.tsx`) are read inside the eye instead of the rail: rims on both sides, the lid control (Read / Scroll / Listen, Page / Steps). Rules for that layout and for lessons: skill `read-lesson`. Everything below still holds for the rest.

- **Rail** (`ReadShell`): Read and the shelves with counts; then "On this page", the page's `##` headings numbered 01…, ids from `github-slugger` so they match `rehype-slug`; then the other pages on this shelf. On phones only the shelves stay.
- **Column**: prose at a 46rem measure; pictures, figures, maps and the lineage take the full column (`.read-article > …` in `read.css`).
- **Read home = the wheel** (`src/components/read/wheel/`, since 2026-11-28; `ReadHome.tsx` is the retired layout). One card file of every page, two distances behind "Wheel · Step in" (Step in by default, the reader's choice remembered). Step in: the rim passes a fixed mark at three o'clock with the names along it; one ring in, the shelves and their kinds lettered on the circle; the card at the mark as a round disc, summary and Open it left-aligned under it. Wheel: the whole file drawn by `WheelArt` from `look.json`, the round card in the middle, summary left-aligned at the side. Scroll turns it, typing searches, `?q=` and `#shelf` arrive. No rail, no visible title.
- **Changing the wheel's look**: in `/lab/wheel` (seeded generator, Save writes `look.json`), not by prompting variants. The user's standing asks for the wheel: rounded pictures and words set on circles; summaries left-aligned; page names on the rim stay along their radius.
- **Hierarchy is five type sizes**: kicker/label/fact (small caps, accent or muted), row title, shelf title, lead title, page title. Numbers and labels take the accent; summaries are muted; titles take the text colour.

## The rules (each one was learned by getting it wrong)

1. **Ordinary blog style.** Reading pages use the notebook's reading surface and the blog's element set. No visual metaphors: no film strips, paper, grease pencil, scribble, printouts or bespoke terminal skins. *Why:* three look rounds were rejected for this; the user wants "the ordinary blog style with dark and light theme based on the era".
2. **The era gives colour, face and pointer, nothing else.** Page, text, accent and heading face come from the era's tokens (`data-era-surface`). **No boxes**: no panels, borders, shadows or era buttons around blocks. Blocks are separated by hairlines and space. *Why:* "remove the box added extra. I just need to use the colour."
3. **1970's live colour is the work tube's orange `#ff8a2a`** (`--read-accent`), because the site's 1970 accent is the same green as its text. VT323 display type scales by `--read-display: 1.4`.
4. **The pointer is the work tube's pixel arrow** (`ARROW` in `control-room/pixel-icons.ts`), drawn in era colours by `ReadCursor` and set as the real CSS cursor: text colour at rest, accent over links. Not the site's dot cursor. Surfaces outside the notebook carry `data-own-cursor` so the dot stands down.
5. **Linkage is the point.** Never drop links between pages when restyling: the lineage map with routed wires, hover previews on links to other entries, previous/next, the rail. *Why:* "Why did we left the linkage."
6. **Pictures are clickable through the title.** The title link stretches over its tile (`.read-hit::after`); never wrap a whole card in one `<a>`.
7. **Calm.** Nothing animates unless the reader caused it. mdxcn's scroll-in fades are switched off at the source (`graph-motion.ts`, `CALM`).
8. **Show one screen before rolling out a look.** Build the smallest real screen, get a yes, then apply it everywhere.

## Figures (mdxcn)

Text-drawn figures from mdxcn.dev, copied as source into `src/registry/default/` (not a package; edit freely, mark edits `kiruk.in`). Themed by `mdxcn.css` from era tokens; wrapped in `src/components/figures` with `frame="rule"` (dashed rules, never a box); registered in the blog's `mdxComponents`, so every post, making entry, practice page and skill page can use them without imports.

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
