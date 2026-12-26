// The speed check that runs on every commit: a few seconds, no build.
// Each rule is a fault that really reached production (.claude/skills/site-speed/SKILL.md).
//
// usage: node scripts/perf/guard.mjs [--staged]
//   --staged reads the commit being made, not the working folder, so a file
//   that was left out of the commit is caught too.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { posix } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const staged = process.argv.includes("--staged");
const git = (args, input) => execFileSync("git", args, { input, maxBuffer: 1 << 30 });
const { source: rules } = JSON.parse(readFileSync(fileURLToPath(new URL("./budgets.json", import.meta.url)), "utf8"));

/** Every source file: path to its text (or a reader of it). */
const files = new Map();
if (staged) {
  const list = git(["ls-files", "-s", "-z", "src", "next.config.ts", "middleware.ts"]).toString().split("\0").filter(Boolean)
    .map((l) => ({ sha: l.split(" ")[1], path: l.slice(l.indexOf("\t") + 1) }))
    .filter((f) => /\.(tsx?|css|m?js|json)$/.test(f.path));
  const out = git(["cat-file", "--batch"], list.map((f) => f.sha).join("\n") + "\n");
  let at = 0;
  for (const f of list) {
    const eol = out.indexOf(10, at);
    const size = Number(out.subarray(at, eol).toString().split(" ")[2]);
    files.set(f.path, out.subarray(eol + 1, eol + 1 + size).toString());
    at = eol + 1 + size + 1;
  }
} else {
  if (existsSync("middleware.ts")) files.set("middleware.ts", readFileSync("middleware.ts", "utf8"));
  for (const f of readdirSync("src", { recursive: true })) {
    const path = posix.join("src", String(f).replaceAll("\\", "/"));
    if (/\.(tsx?|css|m?js|json)$/.test(path) && statSync(path).isFile()) files.set(path, readFileSync(path, "utf8"));
  }
}

const problems = [];
const fail = (rule, text) => problems.push(`[${rule}] ${text}`);

/** What a file loads as soon as it is loaded itself: no `import()`, no types. */
const parsed = new Map();
function importsOf(path) {
  if (parsed.has(path)) return parsed.get(path);
  const src = ts.createSourceFile(path, files.get(path), ts.ScriptTarget.Latest, false, path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out = [];
  for (const s of src.statements) {
    if (ts.isImportDeclaration(s)) {
      const c = s.importClause;
      const named = c?.namedBindings && ts.isNamedImports(c.namedBindings) ? c.namedBindings.elements : null;
      if (c?.isTypeOnly || (c && !c.name && named?.length && named.every((e) => e.isTypeOnly))) continue;
      out.push(s.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(s) && s.moduleSpecifier && !s.isTypeOnly) out.push(s.moduleSpecifier.text);
  }
  parsed.set(path, out);
  return out;
}
function resolve(from, spec) {
  const base = spec.startsWith("@/") ? posix.join("src", spec.slice(2)) : spec.startsWith(".") ? posix.join(posix.dirname(from), spec) : null;
  if (!base) return null;
  return [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.mjs`, `${base}/index.ts`, `${base}/index.tsx`].find((p) => files.has(p)) ?? undefined;
}
const packageOf = (spec) => spec.split("/").slice(0, spec.startsWith("@") ? 2 : 1).join("/");

/** Walks static imports from an entry; calls back with each heavy package and the way to it. */
function walk(entry, heavy, found) {
  const from = new Map([[entry, null]]);
  const queue = [entry];
  for (let path; (path = queue.shift()); ) {
    if (!/\.(tsx?|m?js)$/.test(path)) continue;
    for (const spec of importsOf(path)) {
      const to = resolve(path, spec);
      if (to === null) {
        if (!heavy.includes(packageOf(spec))) continue;
        const way = [];
        for (let p = path; p; p = from.get(p)) way.unshift(p);
        found(packageOf(spec), way);
      } else if (to && !from.has(to)) {
        from.set(to, path);
        queue.push(to);
      }
    }
  }
}

const isPrivate = (p) => rules.privateRoutes.some((r) => p.startsWith(`src/app/${r}`));
const entries = [...files.keys()].filter((p) => /^src\/app\/(.*\/)?(page|layout|template)\.tsx$/.test(p) && !isPrivate(p));

// 1. heavy packages stay behind import(): three.js in the root layout cost every page 100 KB and a 450 ms block on a phone
const told = new Set();
for (const entry of entries)
  walk(entry, rules.heavy, (pkg, way) => {
    const key = `${pkg} ${way.at(-1)}`;
    if (told.has(key)) return;
    told.add(key);
    fail("heavy-import", `${pkg} is loaded with the page:\n      ${way.join("\n      -> ")}\n    Load it with next/dynamic or import(), or move what needs it to its own file.`);
  });

// 2. an import that is not in the commit breaks the deploy
if (staged)
  for (const path of files.keys()) {
    if (!/^src\/.*\.tsx?$/.test(path)) continue;
    for (const spec of importsOf(path)) {
      if (/\.(css|svg|png|jpe?g|avif|webp|woff2?|mdx?|json|glsl)$/.test(spec)) continue;
      if (resolve(path, spec) === undefined) fail("missing-file", `${path} imports "${spec}", which is not in this commit`);
    }
  }

// 3. public pages are served from the edge, not rendered on each visit
for (const path of entries) {
  const text = files.get(path);
  const why = /\bsearchParams\b\s*[,}:]/.test(text) ? "searchParams" : /from ["']next\/headers["']/.test(text) ? "next/headers" : /dynamic\s*=\s*["']force-dynamic["']|revalidate\s*=\s*0\b/.test(text) ? "force-dynamic" : null;
  const route = path.slice("src/app/".length);
  if (why && !rules.dynamicPages.includes(route)) fail("uncached-page", `${path} uses ${why}, so every visit waits for a server render. Read it in the browser instead.`);
}

// 4. the lids' depth before and after hydration is one number (0.13 of layout shift when it was not)
const css = files.get("src/app/globals.css") ?? "";
const nav = files.get("src/components/layout/Navbar.tsx") ?? "";
const depths = [...css.matchAll(/--simple-game-nav-bottom:\s*(\d+)px/g)].map((m) => Number(m[1])).sort().join();
const rests = [...nav.matchAll(/const REST_\w+: Eye = \{ top: \{ edge: (\d+)/g)].map((m) => Number(m[1])).sort().join();
if (!rests || depths !== rests) fail("nav-shift", `globals.css has --simple-game-nav-bottom ${depths || "(none)"}, Navbar.tsx publishes ${rests || "(not found)"}: the page jumps by the difference when it hydrates`);

// 5. checks of the live site stay out of its score
if (!/<SpeedInsights\s+beforeSend=/.test(files.get("src/components/analytics/VercelAnalyticsLazy.tsx") ?? "")) fail("own-traffic", "SpeedInsights lost its beforeSend filter (src/lib/own-traffic.ts)");

// 6. new pictures are sized for the web
if (staged)
  for (const path of git(["diff", "--cached", "--name-only", "--diff-filter=AM", "-z", "--", "public"]).toString().split("\0").filter(Boolean)) {
    if (!/\.(png|jpe?g|webp|avif|gif|svg)$/i.test(path)) continue;
    const kb = Number(git(["cat-file", "-s", `:${path}`]).toString()) / 1024;
    if (kb > rules.maxImageKB) fail("big-image", `${path} is ${Math.round(kb)} KB (limit ${rules.maxImageKB}): resize it or save it as AVIF`);
  }

// 7. the API's protection runs, and only on the API (it sat at the repo root, where Next ignores it, and would have counted every picture)
if (files.has("middleware.ts")) fail("dead-middleware", "middleware.ts is at the repo root, where Next ignores it: it belongs in src/");
const middleware = files.get("src/middleware.ts");
if (!middleware) fail("dead-middleware", "src/middleware.ts is missing: the API has no shield, bot or rate protection");
else {
  const paths = [...(middleware.match(/matcher:\s*\[([^\]]*)\]/)?.[1] ?? "").matchAll(/["'`]([^"'`]+)["'`]/g)].map((m) => m[1]);
  if (!paths.length || paths.some((p) => !p.startsWith("/api/"))) fail("page-middleware", `src/middleware.ts runs on ${paths.join(", ") || "every request"}: outside /api it delays pages that are served from the edge`);
}

if (problems.length) {
  console.error(`Speed guard: ${problems.length} problem${problems.length > 1 ? "s" : ""}\n\n  ${problems.join("\n\n  ")}\n`);
  process.exit(1);
}
console.log(`Speed guard: ok (${entries.length} public pages and layouts, ${files.size} files${staged ? ", as staged" : ""})`);
