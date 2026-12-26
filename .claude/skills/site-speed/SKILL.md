---
name: site-speed
description: "Keep kiruk.in fast and its Vercel Real Experience Score honest: find why the score moved, fix it, and run the checks that guard every commit and push. Use before committing or pushing, when a commit or push is stopped by the speed guard, when adding a dependency, a page, a loader, a prefetch or a heavy scene, before opening the live site in any automated browser, and whenever Speed Insights, RES, Core Web Vitals, FCP, LCP, INP, CLS, bundle size, slow, jank, blank page or caching come up. Triggers on: performance, speed, score dropped, RES, Speed Insights, web vitals, perf check, perf guard, pre-commit, pre-push, budgets.json."
---

# Site speed

## Before anything else: never add to the score yourself
The site has few visits a day, and Vercel's score is the 75th percentile of whatever reports to it. On 2026-12-24 one Claude audit of www.kiruk.in in a half-hidden browser pane took the desktop score from 99 to 59. Nothing had been deployed for three weeks.

- To measure production: `npm run perf:vitals -- https://www.kiruk.in`. It blocks the analytics endpoints.
- To look at production in any other browser: open `https://www.kiruk.in/?own=1` first. That browser is left out from then on (`src/lib/own-traffic.ts`). This works only on a deploy that has the filter.
- Never widen the filter to drop slow visits. It leaves out who is checking, never how slow it was.

## The checks
| When | Command | Takes | Looks at |
|---|---|---|---|
| every commit (`.githooks/pre-commit`) | `npm run perf:guard` | ~1 s | the staged source: heavy imports, files missing from the commit, uncached pages, the nav-height jump, the traffic filter, big images, middleware in the wrong place or on pages |
| every push to main (`.githooks/pre-push`) | `npm run perf:check` | minutes | a real build: JavaScript per page, then lab Web Vitals on nine routes, desktop and phone |

`npm install` turns the hooks on (`core.hooksPath`). Limits are in `scripts/perf/budgets.json`.

When a check fails, fix the cause. Do not raise a limit, add to `dynamicPages` or `privateRoutes`, or use `--no-verify` unless the user agrees, and then say in the commit why.

## When the score drops
1. **Was anything deployed?** `gh api "repos/{owner}/{repo}/deployments?per_page=5"`. No deploy near the drop means the visits changed, not the site. Look for odd routes in the list (`/nope-404` gave it away) and for our own sessions that day.
2. **Count the events.** Under about 100 a day, a handful of visits moves the number.
3. **Measure production** with `perf:vitals`. If the lab is good and the field is bad, suspect who is visiting. If both are bad, carry on.
4. **Find the cause before changing code.** `--json out.json` keeps each layout shift with its rectangles and each long frame with its script.
5. Fix, run `perf:check`, and compare the same route on the same machine.

## Reading the numbers without fooling yourself
- A new Chrome compiles GPU shaders on its first page, 100-200 ms at a time. The probe draws each page once before measuring; `--cold` skips that and shows INP of 500-1200 ms that visitors mostly do not get.
- Pages measured side by side share one GPU. The probe measures a low page again, alone, three times.
- A long frame with almost no script in it is painting, not JavaScript.
- LCP stops being reported at the first press, so the probe presses only after it has one.
- The lab cannot give a field score. Field data takes days to move after a deploy, because old visits stay in the window.

## Faults that reached production, and the rule each left
| Fault | What it cost | Rule |
|---|---|---|
| `three/eye/look.ts` imported one colour helper from three.js, and the loader reads `look.ts` | three.js on every page, ~450 ms blocked on a phone | nothing reachable from the root layout imports a heavy package; split the file or use `import()` |
| The era picker and live eye were prefetched on a 4 s timer | ~400 KB for every visitor to any page with the navbar's host, landing on first taps | prefetch on pointing, focus or press (`era-time-machine/prefetch.ts`), never on a timer |
| `--simple-game-nav-bottom` was 0 in CSS and 72 after hydration, so every `var(..., 4.5rem)` fallback was dead | CLS 0.13 on Read pages | a value JavaScript publishes has the same value in CSS first |
| `/notebook` read `searchParams` | no edge cache, 2 s to first byte from cold | public pages are static; read the query in the browser |
| Every returning visitor's page stayed hidden until hydration | late first paint on every page | hide server HTML only when it is really wrong (`hasOwnEra()` in `loader/tube/boot.ts`; Home always waits) |
| Narration was `preload="auto"` | up to 2 MB of voice for readers who never listen | media is fetched by the mode that plays it |
| `middleware.ts` sat at the repo root, where Next ignores it | the API routes without their own Arcjet call had no protection | it lives in `src/`, matches `/api` only, and never runs on pages or files |
| Arcjet has no key in the host, or `ARCJET_ENV=development` there | every rule is skipped or only watches, with no sign of it | after a deploy `curl` of `/api/visitors` must answer 403; the function log says `[arcjet] protection is OFF` when it is not running |
| Tailwind read the whole repo for class names | 17 s per build, and cached builds crashed on Windows (`WasmHash`, symlinks in `.claude`) | `source("..")` and `@source` in `globals.css` name the folders |
| The check built with `--no-lint`, the deploy lints | a lint error passed here and would have stopped the deploy | the check runs the deploy's own build |

Add a row when a new fault gets through, and a rule to `scripts/perf/guard.mjs` if source code can show it.
