# Work showcase plan

Written 2026-11-28. Replaces the PNG-slot section of `WORK_CASES_PLAN.md`; the rest of that file still holds.

## Brief

Show the real work. Each project gets real material from its source files, rebuilt as stageshow scenes where the screens are vector or confidential, short packaged videos for sharing, and its own link preview. HP screens sit behind a password, encrypted, so a named person can be given access.

## What the sources hold

| Source | What is inside | Use |
|---|---|---|
| `Downloads\FIGGMAMAA\Finalized Screen - Square Bridge.fig` (465 MB zip) | `images/` 551 raster fills: about 45 notebook sketch pages (2,400 to 4,000 px), plus stock photos, avatars and reference shots. `videos/` two MP4s: a 47 s pan across the sketch wall (2510×1424) and a 12 s recording of the quick-access widget prototype (1840×1020). `canvas.fig` 68 MB, `fig-kiwi` format: every final screen, as vectors. | Square Bridge |
| `Downloads\mudraui2.deck` (14 MB zip) | `fig-deck` canvas, 12 images, one 25 s video. Screens titled "AI digital services stack: Unbundling the HP Digital Stack for India": a six-step home (Install & Setup, Identify Content, Layout & Settings, Print Discovery, Print Recommendations, Your Service) and an assistant pane with document chips (Passport, Selfie, Group Photo, Aadhaar Card). Also a "Talk Data to Me" chat screen and its video. | Mudra |
| `Downloads\print ai\print ai\` | 33 PNGs: large Figma sections (output guidelines, interaction metrics, email layout templates, sidebar tools, alternative UI style), Veneer and non-Veneer component sheets, AI button states, history cells, preview info, HP AI logo and app icons. | HP Print AI |
| `https://www.spera.bot/bts` | Two chapters: "The name and the mark" (15 steps, swallow → five loops → moon, swallow, rocket; gold `#FDC238`, shade 26 of 50, 12.21:1) and "Turning the lights on" (12 steps; 96 → 328 light tokens, 42 review phases, 1,440 text fades replaced, 9 sessions in parallel). | Spera |

Three things to keep out of the site:

- The Square Bridge file holds photos of real people, one celebrity photo and a scanned mark sheet with personal details. None of those are published. Only the sketches, the two videos and the designed screens are used.
- "Talk Data to Me" in the Mudra deck says "start chatting with Seam", which is another company's product. It stays out unless Arun confirms it is his.
- Mudra is `mudra-ai-stack` in `portfolio-data.ts`, sector HP, NDA. Its real screens go in the vault with Print AI.

## How the site holds work today

- Projects: `src/data/portfolio-data.ts` (12 ids). Cases: `content/work/{spera,hp,square-bridge}.mdx`, rendered on `/work` (`Showcase`) and `/work/<id>/read`.
- Scenes: stageshow kit vendored at `src/components/stageshow/`. Scenes in `src/components/work-case/scenes/spera.tsx` (8) and `others.tsx` (4 HP, 5 Square Bridge, all abstract). Registered in `CaseScene.tsx` and `src/data/work-cases.ts`.
- Real images: `<Shot shot="/work/...">` in MDX, `WORK_SHOW[id].media` in `src/data/work-show.ts`, or files in `public/work/<project id>/`. Only Spera has any, and its folder is named `spera` where the auto gallery looks for `spera-platform`.
- Link previews: one share card for the whole site (`/og/share.jpg`). Only notebook posts bake their own.
- No password or encryption code exists.

## Decisions

1. **One case per project, same frame.** Hook scene, the problem, what I built, the process (sketches, rejected versions), numbers, links. Mudra gets its own case file instead of living inside `hp.mdx`.
2. **Real assets keep their real look.** The era styles the page, never the pictures or scenes (standing rule from 2026-11-10).
3. **Stageshow for product UI.** Vector screens and confidential screens are rebuilt as scenes from the source's own tokens, type and words. One thing happens per scene. Public HP and Mudra scenes stay abstract.
4. **The vault.** Private images are encrypted at build time with AES-256-GCM under a random content key. Each person's password wraps a copy of that key (PBKDF2-SHA-256, 600,000 rounds), so access is granted and removed per person. The browser decrypts after the password is typed; nothing readable sits on the server or CDN. Originals and the content key live outside every checkout, in `C:\Users\arunk\KIRUKULAM\work-private\` (override with `VAULT_SRC`), so they can never be committed and survive a worktree being removed. Passwords are typed by Arun at a terminal prompt and never stored. Limits, stated on the page that documents it: someone who has unlocked can save what they saw, so removing a person only stops future opens; a full cut-off means re-sealing with a new key.
5. **Nothing private leaks sideways.** Vault captions, the `agent.md` markdown, the 1970 tube pictures tab and link previews use only public material for NDA projects.
6. **Numbers** come from `docs/resume/MASTER-CAREER.md`, `src/lib/identity.ts`, or the source itself (the Spera BTS figures). No invented metrics. Spera role: founding design engineer and design lead.
7. **Videos** follow `emil-package-my-work`: frame-stepped renders, 1080×1080, stills approved before a full render.
8. **Link previews** follow the Link Previews skill (`joshpuckett/skills`): one image per public page, in the site's type and colour, with a local-only editor.

## Sessions

Each session works in its own worktree and branch. Nothing reaches `main` until Arun says merge.

### Phase 1, in parallel

| Session | Owns | Done when |
|---|---|---|
| **A. Vault + HP Print AI** | `scripts/vault/*`, `src/components/work-vault/*`, `src/lib/vault/*`, `public/vault/*`, `content/work/hp.mdx` | `npm run vault:seal`, `vault:grant`, `vault:revoke` work; `<Vault>` MDX tag unlocks a gallery on localhost with a test password; wrong password fails cleanly; Print AI case shows abstract scenes in public and the 33 real images, curated and captioned, behind the lock |
| **B. Square Bridge** | new `scenes/square-bridge.tsx`, `content/work/square-bridge.mdx`, `public/work/square-bridge/` | `canvas.fig` decoded to a frame and token inventory; sketch wall and both videos on the page at web sizes; quick-access widget and two more key screens rebuilt as stageshow scenes from the file's real values; no personal photos shipped |
| **C. Spera** | `scenes/spera.tsx`, `content/work/spera.mdx`, `public/work/spera-platform/` | Media folder fixed; case tells the mark and light-theme stories with the BTS numbers and links to both chapters; two new scenes (mark construction, dark to light) |
| **D. Link previews, part 1** | the skill's own files, `public/og/*`, metadata in `making/[slug]`, `practice/[slug]`, `notebook` | Skill installed and read; previews drafted for every non-work public page; local editor runs; share-card rule kept (every `openGraph` carries an image) |

Shared files (`CaseScene.tsx`, `src/data/work-cases.ts`, `src/data/work-show.ts`): add lines for your own project only. Nobody edits `scenes/others.tsx` in phase 1: new scenes go in a new file per project (`scenes/hp-print-ai.tsx`, `scenes/square-bridge.tsx`), and an old scene that is replaced is only unregistered. The dead code is removed after the merge.

### Phase 2, after phase 1 merges

- **E. Mudra.** New `content/work/mudra.mdx`, `scenes/mudra.tsx`, vault set `mudra-ai-stack`. Public: an abstract scene of the six-step stack and the assistant pane. Locked: the real deck screens.
- **F. Link previews, part 2.** Work index and each case, built from each case's hero scene. NDA cases use the abstract scene.

### Phase 3

- **G. Packaged videos.** One per project with `emil-package-my-work`: Spera explainer (20 to 26 s), Square Bridge widget click-through (6 to 9 s), a hover reel across the cases. Stills first, full render after approval. Output in `work-video/`, with the short loops also placed on the case pages.

## Open questions

1. Is "Talk Data to Me" in the Mudra deck your work?
2. Should Mudra's real screens be locked like Print AI? The plan assumes yes.
3. Can you import the Square Bridge `.fig` into Figma and share the link? Exact frame renders come from there; without it the session works from the decoded file.
4. Who gets vault access first? You set each password yourself with `npm run vault:grant`.
