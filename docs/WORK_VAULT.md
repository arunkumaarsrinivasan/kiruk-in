# Work vault

Private galleries for work that cannot be shown in public. The pictures are encrypted before they reach the site and are decrypted in the visitor's browser after they type a password. The server and the CDN only ever hold ciphertext.

Written 2026-11-28. First set: `hp-print-ai`.

## Where things live

| What | Where | In git |
|---|---|---|
| Originals, `set.json` (titles, captions, crops) | `C:\Users\arunk\KIRUKULAM\work-private\<set>\` | never |
| Content keys | `work-private\.vault-key` | never |
| Who each grant belongs to | `work-private\.vault-grants.json` | never |
| Encrypted pictures and metadata | `public/vault/<set>/<hex>.bin` | your call, see "Deploying" |
| Public manifest | `public/vault/<set>/manifest.json` | your call |
| Commands | `scripts/vault/` | yes |
| Browser code | `src/lib/vault/`, `src/components/work-vault/` | yes |

`work-private` sits beside the main checkout, outside every worktree. The commands find it from any worktree. Set `VAULT_SRC` to use another folder.

Back up `work-private`. If `.vault-key` is lost, nobody can be granted access to what is already sealed, and the set has to be sealed again under a new key.

## Commands

Run all of them from the repo root.

```powershell
npm run vault:seal
```

Seals every set in `work-private`. For each picture it makes a thumbnail, an overview that fits a phone's memory (at most 3,600 px wide and 16 megapixels) and one picture per crop, all WebP, then encrypts each into `public/vault/<set>/`. Grants already in the manifest are kept. Sealing twice changes nothing on disk: a blob's file name is a keyed hash of its content. `-- --set hp-print-ai` seals one set.

```powershell
npm run vault:grant -- --name "Priya at Acme"
```

Asks for a password twice, without showing it, and adds one grant to every sealed set. `-- --set hp-print-ai` limits it to one. The password is never written anywhere. The label goes in the private ledger only. The manifest gets a random id, so it does not say who has access.

A password is refused when it is under 12 characters, repeats one piece, follows the alphabet or a keyboard row, leans on a common word or on the person's own name, or is under 16 characters without three kinds of character. Four or more unrelated words works well. Send it by a different channel than the link.

```powershell
npm run vault:list
```

Shows every set, how many items it holds, and each grant with its id, date and label.

```powershell
npm run vault:revoke -- --name "Priya at Acme"
```

Takes that grant out of the manifest. `-- --id <grant id>` does the same for a grant the ledger has no label for.

```powershell
npm run vault:reseal -- --set hp-print-ai
```

Makes a new content key, encrypts everything again and drops every grant on the set. Use `--all` for every set. Grant access again afterwards.

Grant, revoke and reseal only change files in `public/vault/`. They take effect on the live site when those files are deployed.

## Adding a set

1. Make `work-private\<project id>\` and put the pictures in it. Name the set after the project id in `src/data/portfolio-data.ts`: `agent.md` mentions a locked gallery only on the project with the same id.
2. Run `npm run vault:seal`. With no `set.json` it writes a starter one listing every picture.
3. Edit `set.json`: the order of `items` is the order on the page, `group` is `flows`, `components` or `brand`, and `title`, `caption` and `alt` are what the visitor reads after unlocking. Captions are private, so they can say what the screen is.
4. A picture too large to read whole needs `crops`: `{ "label": "Thresholds", "rect": [left, top, width, height] }` in the original's pixels. Without crops, anything over 5,000 px is cut into even tiles.
5. Seal again, then put the tag in the case's MDX:

```mdx
<Vault set="hp-print-ai" title="HP Print AI, the real screens">
Why it is locked, and a link to /contact.
</Vault>
```

6. Grant yourself a test password, check the page on localhost, revoke it.

## An atlas of a set

A set can also be drawn as an atlas: the same private work as clusters of tiles, like the public atlases on the Square Bridge and Spera cases (`src/components/work-showcase/atlas/`). It opens with the same access as the gallery: an approved email link, a key the gallery already holds for the tab, or a password.

1. Cut tiles from the originals with `node scripts/work-intake/atlas-slices.cjs <spec.json> <private>/<set>/atlas <tiles.json>`, then pack them with `node scripts/work-intake/atlas-sprites.cjs <private>/<set>/atlas <cells.json> <sprites.json>`. Everything stays in `work-private`.
2. Write `<private>/<set>/atlas/atlas.json`: `label`, `summary`, `chapters` and `data` (colours, anchors, clusters with their tile sizes, sprite positions and sheet columns, links). Its shape is `VaultAtlasIndex` in `src/lib/vault/format.ts`, without `files`.
3. `npm run vault:seal -- --set <set>` seals the atlas with the pictures (`scripts/vault/seal-atlas.ts`) and records it in the encrypted metadata. Reseal and sweep handle it like any other blob.
4. Put the tag in the case's MDX:

```mdx
<VaultAtlas set="hp-print-ai" title="HP Print AI, as an atlas">
What is inside, in neutral words.
</VaultAtlas>
```

Locked, it shows the title, the note and a password field; a visitor approved by email never sees it. Open, each tile sheet is decrypted in the browser as the atlas needs it, into object URLs that Lock releases.

## What the visitor gets

Locked: the title, the note from the MDX, the item count, and a password field. Unlocking tries the password against each grant in turn. Each try is one PBKDF2 run of 600,000 rounds, which takes a second or so on a laptop and longer on an old phone, so the button says "Unlocking…" while it works. Twenty grants means up to twenty runs for a wrong password.

Unlocked: the pictures in three groups, each opening in a large view with its crops, arrow keys to step through and an actual-size toggle. Thumbnails are decrypted as they scroll into view. The key is kept in memory and in `sessionStorage`, so a reload does not ask again; the Lock button, or closing the tab, clears it. The password never goes in a URL and is never stored.

## What is public

Anyone can download `manifest.json` and the `.bin` files. The manifest holds the set id, the item count, the KDF settings, the metadata blob's name and one wrapped key per grant. File names, sizes and the number of grants are visible. Titles, captions, picture dimensions and the pictures are not.

The 1970 tube and `agent.md` say that a locked set exists and where to ask. Link previews and the tube's pictures tab use public material only.

## Limits

- **A password is the whole defence.** The manifest is public, so anyone can guess passwords against it on their own machine, as fast as their hardware runs PBKDF2. A long random password holds. A short or guessable one does not, whatever the rest of this does.
- **Unlocking is not revocable.** Someone who opened the gallery can screenshot or save what they saw. A tab that is already unlocked stays unlocked until it is closed, even after a revoke.
- **Revoke stops future opens on the current deploy, nothing more.** The revoked person's wrapped key is still in any older copy of the manifest: a previous deployment's URL, a cached copy, git history if the manifest was committed. With that copy and their password they can still decrypt blobs sealed under the same key. A real cut-off is `vault:reseal`, deployed.
- **Reseal does not reach back either.** Old blobs that were public stay decryptable by anyone who held a password then. Reseal protects what is published from now on.
- **No log.** Nothing records who opened the gallery or when, and nothing limits attempts.
- **Shared computers.** The key sits in the tab's `sessionStorage` until Lock or the tab closes.

## Deploying

The live site only has a gallery if `public/vault/<set>/` is in the deploy. If the site deploys from git, that means committing the `.bin` files and the manifest (9.4 MB for `hp-print-ai`). They are ciphertext, so this is safe to the extent the passwords are strong. In a public repository they stay in history for good, which matters for the two revoke limits above. Without the files the page shows the locked box with a line saying the gallery is not on this copy of the site.

## Format

`src/lib/vault/format.ts` is the one description of it. In short: AES-256-GCM, one random 256-bit content key per set, a fresh 12-byte IV per file, each file bound to its own path through the additional data. A grant is the content key encrypted with AES-256-GCM under a key from PBKDF2-SHA-256 (600,000 rounds, 16-byte salt per grant). Passwords are NFKC-normalised and otherwise used as typed.
