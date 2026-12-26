// The full speed check: build, bundle budgets, then lab Web Vitals. A push to
// main deploys, so this runs before one (.githooks/pre-push).
//
// It builds into .next-perf, beside whatever the dev server is using.
// usage: node scripts/perf/check.mjs [--no-build] [--bundle-only]
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const args = process.argv.slice(2);
const DIR = ".next-perf";
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const { bundle: budget, source } = JSON.parse(readFileSync(here("./budgets.json"), "utf8"));
const next = join("node_modules", "next", "dist", "bin", "next");
const env = { ...process.env, NEXT_DIST_DIR: DIR, NEXT_TELEMETRY_DISABLED: "1" };
let failed = false;

if (!args.includes("--no-build")) {
  console.log("Building (a few minutes)...");
  // the same build the deploy runs, lint and types included: a lint error stops a deploy too
  const b = spawnSync(process.execPath, [next, "build"], { env, encoding: "utf8", maxBuffer: 1 << 28 });
  if (b.status !== 0) {
    const log = (b.stdout + b.stderr).split("\n").map((l) => l.slice(0, 300));
    const errors = log.filter((l, i) => /Error:|Failed to compile/.test(l) || /Error:/.test(log[i + 1] ?? ""));
    console.error((errors.length ? errors : log.slice(-40)).join("\n"));
    process.exit(1);
  }
}
if (!existsSync(join(DIR, "BUILD_ID"))) {
  console.error(`No finished build in ${DIR}: run without --no-build.`);
  process.exit(1);
}

// what each page downloads before it can answer a tap
const { pages } = JSON.parse(readFileSync(join(DIR, "app-build-manifest.json"), "utf8"));
const sizes = new Map();
const kb = (list) => Math.round(list.reduce((sum, f) => {
  if (!sizes.has(f)) sizes.set(f, gzipSync(readFileSync(join(DIR, f))).length);
  return sum + sizes.get(f);
}, 0) / 1024);
const js = (key) => pages[key].filter((f) => f.endsWith(".js"));
const layout = js("/layout");
const layoutKB = kb(layout);
console.log(`\nJavaScript, gzipped\n  root layout ${layoutKB} KB (limit ${budget.layoutKB})`);
if (layoutKB > budget.layoutKB) failed = true;
const rows = Object.keys(pages)
  .filter((k) => k.endsWith("/page") && !source.privateRoutes.some((r) => `${k.slice(1)}/`.startsWith(r)))
  .map((k) => [k.replace(/\/page$/, "") || "/", kb([...new Set([...layout, ...js(k)])])])
  .sort((a, b) => b[1] - a[1]);
for (const [route, size] of rows) {
  const over = size > budget.pageKB;
  failed ||= over;
  if (over || rows.indexOf(rows.find((r) => r[0] === route)) < 6) console.log(`  ${String(size).padStart(4)} KB  ${route}${over ? `  OVER (limit ${budget.pageKB})` : ""}`);
}

if (!args.includes("--bundle-only")) {
  const port = await new Promise((ok) => { const s = createServer().listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
  const server = spawn(process.execPath, [next, "start", "-p", String(port)], { env, stdio: "ignore" });
  try {
    const url = `http://localhost:${port}`;
    for (let i = 0; ; i++) {
      try { if ((await fetch(`${url}/hire`)).ok) break; } catch {}
      if (i > 60) throw new Error("The built site did not start");
      await new Promise((r) => setTimeout(r, 500));
    }
    console.log("\nWeb Vitals, in Chrome");
    const v = spawnSync(process.execPath, [here("./vitals.mjs"), url, "--check"], { stdio: "inherit" });
    if (v.status !== 0) failed = true;
  } finally {
    server.kill();
  }
}

console.log(failed ? "\nSpeed check: FAILED. See .claude/skills/site-speed/SKILL.md" : "\nSpeed check: ok");
process.exit(failed ? 1 : 0);
