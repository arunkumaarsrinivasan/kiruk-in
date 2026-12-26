# Agents

## Share images

Every public page has a share image, made in the Link Previews tool and saved as a static file.

- When you add, rename or remove a public page, update `og-images.json` in the same change: add an entry for a new page (a stable `id` made from its path, its path, real title and group, and an image from the page's own material copied into `og/sources/`), change only `path` when a page moves, remove the entry when a page is deleted.
- Then open `http://localhost:3064/link-previews` on the dev server (any dev port works), check the image, and save it. Re-save when a page's title or main image changes.
- Wire new pages with `shareMedia(path)` and `shareImage(path)` from `src/lib/link-previews/share-image.ts` so they get the Open Graph and Twitter tags. A page that sets `openGraph` must carry its image itself: a child's `openGraph` replaces the parent's.
- Never report a share image as done until its file exists in `public/og/`.
- Home (`/`) keeps the site share card, `public/og/share.jpg`, which has its own skill (`.claude/skills/eye-share-card`). It is listed under `skip` in `og-images.json`, and it is also what a page with no saved image falls back to.
- Saved images are 1200×630 JPEGs (`OUTPUT` in `src/lib/link-previews/server.ts`), kept small because WhatsApp drops large previews.
- The tool and its endpoints are `*.dev.tsx` / `*.dev.ts` files that only `next dev` compiles. Keep that extension on any file added under `src/app/link-previews/`.
- Skill: `.claude/skills/link-previews` (restore it with `npx skills experimental_install`; it is listed in `skills-lock.json`).

## Era references

Anything that wears an era starts from real sources, not memory. Use the skill `.claude/skills/era-references` first: it lists what to read per era from the original UI style guides (https://aresluna.org/ui-style-guides/) and from Interface Lineage (https://interfacelineage.com/: interfaces, patterns, principles). Link and cite them; never copy their pages, files or pictures into the repo.
