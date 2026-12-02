# The work atlas

The atlas shows a whole design file as one canvas: every frame is a small tile, the tiles sit in clusters, and threads join two clusters where one led to the next. It appears on the Square Bridge and Spera cases (`<FileAtlas of>`) and on the locked HP set (`<VaultAtlas>`), both on `/work/<id>/read` inside the eye and in the case presentations under the `/work` desktops.

Code: `src/components/work-showcase/atlas/` (`Atlas.tsx`, `engine.ts`, `layout.ts`, `atlas.css`). Data: `src/data/square-bridge-atlas.ts`, `src/data/spera-atlas.ts`, and the vault set's own sealed index.

## Where the idea comes from

[stackedlol/canvas](https://github.com/stackedlol/canvas) shows a folder as one large canvas: one block per project, every file a small render, threads between blocks that reference each other, and a camera you move yourself. The file under the pointer swells and its neighbours shift aside. The repo has no licence, so only the idea and the interaction were taken. The code here is new, built on the atlas's existing sprite sheets and layout.

## Decided 2026-12-03, from the `/proto/atlas` prototype

Arun compared four options behind a picker: Now, Field, Tour and Lens. He chose to **keep all three new ones in one atlas**, and to **take every shader and tint off the pictures**.

- **One atlas, three ways to move it**, switched under the canvas:
  - **Free**: drag to pan; pinch or ⌘/Ctrl + scroll to zoom at the pointer; double-click zooms in; − / % / + buttons, where % fits the whole file.
  - **Tour**: one cluster at a time, in chapter order. Move with a swipe, a sideways scroll, ← → buttons or the arrow keys.
  - **Lens**: the whole file stays still and a round loupe follows the pointer. It shows what is under it zoomed in, drawn again at its own power (about 120 px a tile by default, 1.6× to 12×). Sharp sheets load for what it covers. ⌘/Ctrl + scroll or a pinch changes the power, and the power shows on the rim. Under a finger the glass rides above the finger, so the finger never covers what it shows. A tap on the glass opens what it shows; a tap beside it moves the glass there. This replaced a fisheye in which tiles overlapped.
- **Compact icon controls.** Free, Tour and Lens are 16 px line icons in one small bar with a tooltip after half a second of rest. Buttons are 32 px with a mouse and 40 px on touch.
- **Full screen**, top right: the browser's own full screen for the atlas, chips included. Where there isn't one (an iPhone), or the browser refuses, the atlas lifts into the top layer as a popover over the page and its transforms, and the page stops scrolling underneath. In full screen a touch moves the canvas at once. Escape or the same button leaves.
- **Mode by device.** Desktop starts on Free. A phone (stage under 640 px) starts on Tour, which needs no tap before it takes a swipe.
- **Pictures stay true.** Tiles are drawn in their real colours in every era, 1970 included. A cluster that steps back fades toward the ground instead of turning grey.
- **No shader over the work.** On reading pages the whole 1970 screen layer is off, not only the scan lines (`read.css`): no vignette, bloom, beam or flicker. Elsewhere the layer fades out while an atlas is on screen (`html[data-atlas-view]`, `atlas.css`).
- **Era look comes from tokens.** `--bg-main`, `--text-main`, `--text-muted`, `--border-radius` and the font are read from `.cat-stage` whenever the era changes. Light eras get a slight tint of the page as the ground. 1970 has its own setting: a black ground, glowing labels, dashed threads and a dashed edge, so the atlas sits in the page instead of a pale box.
- **Interaction numbers** (emil-interaction-details):
  - A drag starts after 3 px with a mouse or 10 px on touch.
  - A throw keeps its release speed and slows by 0.996 per ms. If the pointer was still for 90 ms before release, nothing is thrown.
  - Zoom is limited to 0.7× fit at the low end and 8 world-px at the high end. Pan is limited to the map edge plus 40% of the view. Past either limit, an iOS rubber band (0.55) gives way, then eases back.
  - Hover waits 50 ms before it acts. The swollen tile grows to up to 2.6× (180 px at most).
  - In Tour, a swipe moves on past 22% of the width or at 0.4 px/ms. A trackpad swipe moves one step, at most once per 450 ms.
  - Reduced motion turns off throws, drift, reshuffles and camera easing.
- **Touch.** In Free and Lens, the first tap gives the canvas control of gestures, and a tap outside or Done gives the page its scroll back. A plain vertical scroll over the atlas always scrolls the page and shows a "⌘/Ctrl + scroll to zoom" hint.
- **Kept from before:**
  - Chapter chips, which dim the other chapters and, in Free, frame the chapter.
  - Threads between clusters.
  - "Choose a cluster to go in."
  - The visually hidden list of clusters and tiles for keyboard and screen readers.
  - The large picture.
  - The vault unlock flow, unchanged.

### Rejected

- **Phosphor tiles in 1970.** Every picture was redrawn in the era's green, first as-is and then inverted like a text-mode screen. It hid the design. The pictures stay true, and only the canvas around them wears the era.
- **The pale card in every era**, which was the old atlas. It sat on the dark 1970 page as a light box.
- **Auto-walking the chapters every 4.2 s.** With a camera you move yourself, the atlas moving on its own fights your hand. Only the small reshuffle at a distance stays.
- **Picking one of Free, Tour or Lens.** Each one suits a different screen and reader, so all three are kept.
