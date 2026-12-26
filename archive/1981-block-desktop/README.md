# Archived: the 1981 home as a desktop built of blocks

Put away on 2026-12-25. The idea was not liked and still had a lot to improve, but it may be used later. It was never live: it only ran on `/proto/1981-home`.

A Xerox Star desktop as a block world made with heerich. It builds itself around a small builder figure, a thing's own blocks become its window, and visitors can set and break blocks. See `pictures/`. The full design, the brief in the user's words and the engine notes are in `docs/HOME_1981_PLAN.md`.

| Here | What it is |
|---|---|
| `src/` | the block desktop (round 2), at the paths it had in the repo |
| `shell-layer.patch` | one wrapper in `XeroxBitmapShellLayer.tsx` that lets the page hide the 1981 shell |
| `round-1-stairwell/` | the idea before it (round 1), also rejected; its files sat in the same `home/` folder |
| `pictures/` | building, at rest, a window open, on a phone |

## Bring it back

From the root of the repo, in Git Bash:

```sh
cp -r archive/1981-block-desktop/src/. src/
git apply --ignore-whitespace archive/1981-block-desktop/shell-layer.patch
```

It needs `heerich` 0.21 (still in `package.json`). Then open `/proto/1981-home`.

## Where it stood

- Worked: building, opening and closing, setting and breaking blocks, keyboard, phone size, reduced motion, a flat version without WebGL. About 60 frames a second while turning, on a Radeon 610M.
- Not done: the seven record windows hold plain text. Not tried on a real phone, with a two-finger pinch, or in a production build.
