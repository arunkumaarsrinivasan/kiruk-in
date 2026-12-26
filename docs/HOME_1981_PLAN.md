# Road map: 1981 home, built with heerich.js

> **Archived 2026-12-25.** The user did not like round 2, the desktop built of blocks, and it still had a lot to improve; it may be used later. Round 1, the Stairwell, was rejected before it. Both are in `archive/1981-block-desktop/`, with pictures and how to bring them back. The live 1981 home and the registry were never changed.

## The brief, in the user's words

- 2026-12-24: "make it curated … make the interface and era for 1981 with heerichjs with the vortex to max the imagination and push beyond the limit for creativity and web interface. First work on the idea and I'll give some reference and let's make it one by one."
- 2026-12-25, with four reference images and interfacelineage.com (1980s): "make the grey themed yet we need to use the heerich to the extreme and make it better like 1970 era. this should be an upgrade to that … should feel nostalgic yet done by creative cracked engineer."

- 2026-12-25, on round 1: "nothing feels right. I want it like zerox gui but think of a minecraft taht gets buit from scrach with theis heerich engine … this is just a depth nothing more."
- 2026-12-25, on round 2: "archive this. might use this later. I didn't like this idea and still have lots to improve."

"Vortex" means *voxels*. Round 1 (the Stairwell: Star's tiles falling into a square stair) treated the solids as depth behind a flat page. The user wants the Star's desktop itself as a block world that builds itself and that a visitor can build on.

## The references

| Reference | Take | Leave |
|---|---|---|
| Blue-pen perspective stairs | lines that overshoot their corners, one vanishing point, hatched treads | the hand wobble |
| 1-bit pixel desktop | dithered title bars, close boxes, the pixel hand, print that dissolves | overlapping windows (Star tiled) |
| Handheld control kit | keys that are raised and really go down | its colours |
| Blue-ink textbook figures | gray paper, one ink, hatching as tone, numbered figures, the spiral | captions that explain |

Only gray and one blue ink. The earlier Memphis colours are dropped.

## The idea: the desktop, built

The Star's screen was a picture of a desk. Here it is the desk. Every icon of the Star's own sheet stands on gray dotted ground as a solid made of blocks, and all of it is put up from nothing in front of the visitor.

| Moment | What happens |
|---|---|
| Arriving | The builder drops onto the first patch of ground. The desk spreads from their feet, the name falls in letter by letter, then each thing goes up from the floor. About five seconds; faster on a second visit; a click hurries it |
| Pointing at a thing | It turns to its negative from the pointer out, as a Star showed selection, and hops |
| Opening a record | Its own blocks fly up and become the window. The desk steps aside so that the hollow dotted outline a Star leaves behind stays in sight |
| Clicking the ground | Sets a block. Blue is only ever the visitor's; six stuffs; kept in the browser |
| Holding on a block | It cracks and breaks. The builder walks over with a new one and puts it back. A visitor's own block stays broken |
| Dragging, wheel, pinch | Turns the desk, comes nearer |
| Arrows, 1–7, Enter, Escape | Everything by keyboard |

What is drawn is counted from the content: a drawer for each project, a tab for each year of the journey, card piles as high as the real groups.

| Thing | Star object | Opens |
|---|---|---|
| Why Kiruk | document, corner folded | record 001 |
| About | in-basket | record 002 |
| Empathy map | folder | record 003 |
| Journey map | record file | record 004 |
| Impact | calculator | record 005 |
| Card sort | piles of cards | record 006 |
| Usability test | the mouse | record 007 |
| Work | cabinet of drawers | `/work` |
| Notebook, Contact, Progress | bound book, out-basket, printer | their pages |
| This era, Travel eras | the 8010 itself, the directory | the site's dialogs |

## Files

In `archive/1981-block-desktop/src/components/era-shell/archetypes/xerox-bitmap/home/`:

| File | Holds |
|---|---|
| `blocks.ts` | the stuffs, and `Build`: heerich's boxes, cuts and slopes read back as blocks |
| `things.ts` | the thirteen models, their printed names, the letters of the name |
| `desk.ts` | the plan of the desk, wide and tall |
| `block-mesh.ts` | the grid, picking, which sides show, when each block sets off |
| `block-shaders.ts` | five grays in dots, ink edges, shadows, the ghost, the window's tiles |
| `builder.ts` | the figure: walking, looking, mending |
| `block-desk.ts` | the running desk: camera, hand, windows, drawing |
| `Home1981.tsx`, `RecordText.tsx`, `home-1981.css` | real links and buttons, keyboard, the records as text |

## Order of work, where it stopped

| # | Part | State |
|---|---|---|
| 1 | The desk: building itself, the things, windows, the visitor's blocks | built, not liked, archived |
| 2 to 8 | The windows. Each gets its own 1981 interface, never one template | not started: plain text |
| 9 | Swap into the registry, share image, loader reflection | not started |

## Engine notes

- heerich is at 0.21.0. It packs a voxel's place into ten bits an axis (−512 to 511) and **wraps silently past that**.
- Set Google fonts here as variable faces. With fixed weights Google returns an address that Next 15.5's Turbopack cannot read, and the page fails with "queries have exactly one entry".
- The pixel face's 2, 5 and 8 look alike and its "fi" joins into what reads as an A ("The Arst paycheck"). Numbers are set in the print face, on the page and on the solids; ligatures are off.
- Send single sides, not whole cubes. On the Radeon 610M that took a frame from 31 ms to about 8 ms at 1418×802. The shadow map (2 ms) is redrawn only while blocks move, not when the eye does.
- Shaders are handed over together and asked about later (`KHR_parallel_shader_compile`), so they are made side by side.
- Smoothing costs about a third of a frame; it is on only below 1.5 device pixels.
- It draws only while something moves. The builder moves twelve times a second and stands still between walks.
- A Browser pane tab in the background gets no frames. Test in a headless Chrome instead.
