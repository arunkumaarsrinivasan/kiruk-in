// Lab Core Web Vitals for the site's main routes, scored the way Vercel's
// Real Experience Score is (FCP 15, LCP 30, INP 30, CLS 25).
//
// It always blocks Vercel's analytics endpoints. Speed Insights cannot tell a
// check from a visitor: on 2026-12-24 one audit of production took the score
// from 99 to 59 with no deploy. Never walk www.kiruk.in with an open beacon.
//
// usage: node scripts/perf/vitals.mjs [baseUrl] [--profile desktop|mobile|both]
//        [--routes /,/hire] [--runs 1] [--jobs 3] [--check] [--json out.json]
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? fallback : args[i + 1];
};
const base = (args[0] && !args[0].startsWith("--") ? args[0] : "http://localhost:3070").replace(/\/$/, "");
const budgets = JSON.parse(readFileSync(fileURLToPath(new URL("./budgets.json", import.meta.url)), "utf8"));
const routes = opt("routes") ? opt("routes").split(",") : budgets.vitals.routes;
const which = opt("profile", "both");
const profiles = which === "both" ? ["desktop", "mobile"] : [which];
const runs = Number(opt("runs", 1));
const jobs = Number(opt("jobs", 3));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CHROME = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((p) => p && existsSync(p));
if (!CHROME) {
  console.error("Chrome not found: set CHROME_PATH");
  process.exit(2);
}

const PROFILE = {
  desktop: { w: 1440, h: 900, dpr: 1, mobile: false, cpu: 1, rtt: 40, down: 10_000 },
  mobile: { w: 390, h: 844, dpr: 2, mobile: true, cpu: 4, rtt: 100, down: 4_000 },
};
/** [good, median] points of Lighthouse's log-normal curves. */
const CURVES = {
  desktop: { fcp: [934, 1600], lcp: [1200, 2400], inp: [200, 500], cls: [0.1, 0.25] },
  mobile: { fcp: [1800, 3000], lcp: [2500, 4000], inp: [200, 500], cls: [0.1, 0.25] },
};
const WEIGHT = { fcp: 15, lcp: 30, inp: 30, cls: 25 };

function erf(x) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x < 0 ? -y : y;
}
function curve(value, [p10, median]) {
  if (value <= 0) return 1;
  const z = ((Math.log(value) - Math.log(median)) * 0.9061938024368232) / (Math.log(median) - Math.log(p10));
  return Math.min(1, Math.max(0, (1 - erf(z)) / 2));
}
function score(profile, v) {
  let sum = 0, weight = 0;
  for (const [k, w] of Object.entries(WEIGHT)) {
    if (v[k] == null) continue;
    sum += w * curve(v[k], CURVES[profile][k]);
    weight += w;
  }
  return Math.round((100 * sum) / weight);
}

const OBSERVER = `(() => {
  const s = window.__vitals = { fcp: null, lcp: null, lcpEl: null, cls: 0, inp: 0, inpEl: null, shifts: [], long: [] };
  const name = (n) => n && n.tagName ? n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (typeof n.className === 'string' && n.className ? '.' + n.className.trim().split(/\\s+/).slice(0, 2).join('.') : '') : null;
  const on = (type, fn, o = {}) => { try { new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true, ...o }); } catch {} };
  on('paint', (e) => { if (e.name === 'first-contentful-paint') s.fcp = e.startTime; });
  on('largest-contentful-paint', (e) => { s.lcp = e.startTime; s.lcpEl = name(e.element) || e.url; });
  let win = 0, first = 0, last = 0;
  on('layout-shift', (e) => {
    if (e.hadRecentInput) return;
    if (win && e.startTime - last < 1000 && e.startTime - first < 5000) win += e.value; else { win = e.value; first = e.startTime; }
    last = e.startTime; s.cls = Math.max(s.cls, win);
    s.shifts.push([Math.round(e.startTime), +e.value.toFixed(3), (e.sources || []).slice(0, 3).map((x) => name(x.node) + ' ' + [x.previousRect, x.currentRect].map((r) => [r.x, r.y, r.width, r.height].map(Math.round).join(',')).join(' > '))]);
  });
  on('event', (e) => { if (e.interactionId && e.duration > s.inp) { s.inp = e.duration; s.inpEl = e.name + ' ' + name(e.target) + ' @' + Math.round(e.startTime); } }, { durationThreshold: 16 });
  on('long-animation-frame', (e) => { if (e.duration > 100) s.long.push([Math.round(e.startTime), Math.round(e.duration), Math.round(e.blockingDuration), e.scripts.sort((a, b) => b.duration - a.duration).slice(0, 2).map((x) => Math.round(x.duration) + ' ' + (x.sourceURL || '').split('/').pop() + ' ' + x.invoker.slice(-50)), Math.round(e.startTime + e.duration - (e.styleAndLayoutStart || e.startTime + e.duration))]); });
})()`;

async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((ok, no) => { ws.addEventListener("open", ok); ws.addEventListener("error", no); });
  let id = 0;
  const pending = new Map();
  const handlers = [];
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.id) { pending.get(m.id)?.(m); pending.delete(m.id); } else handlers.forEach((h) => h(m));
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((ok) => { pending.set(++id, ok); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  return { send, on: (h) => handlers.push(h), close: () => ws.close() };
}

async function visit(profileName, route) {
  const p = PROFILE[profileName];
  const dir = mkdtempSync(join(tmpdir(), "kiruk-vitals-"));
  const chrome = spawn(CHROME, [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", "--no-default-browser-check",
    "--disable-extensions", "--mute-audio", `--window-size=${p.w},${p.h}`, "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  try {
    const wsUrl = await new Promise((ok, no) => {
      let out = "";
      chrome.stderr.on("data", (d) => { out += d; const m = out.match(/ws:\/\/\S+/); if (m) ok(m[0]); });
      setTimeout(() => no(new Error("Chrome did not start")), 15000).unref();
    });
    const cdp = await connect(wsUrl);
    const { result: { targetId } } = await cdp.send("Target.createTarget", { url: "about:blank" });
    const { result: { sessionId } } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    const send = (m, q) => cdp.send(m, q, sessionId);
    let bytes = 0, js = 0, status = 0;
    const types = new Map();
    cdp.on((m) => {
      if (m.method === "Network.responseReceived") {
        types.set(m.params.requestId, m.params.type);
        if (m.params.type === "Document" && !status) status = m.params.response.status;
      }
      if (m.method === "Network.loadingFinished") {
        bytes += m.params.encodedDataLength;
        if (types.get(m.params.requestId) === "Script") js += m.params.encodedDataLength;
      }
    });
    await send("Page.enable");
    await send("Runtime.enable");
    await send("Network.enable");
    await send("Network.setBlockedURLs", { urls: ["*/_vercel/insights/*", "*/_vercel/speed-insights/*", "*va.vercel-scripts.com*"] });
    await send("Emulation.setDeviceMetricsOverride", { width: p.w, height: p.h, deviceScaleFactor: p.dpr, mobile: p.mobile });
    await send("Emulation.setCPUThrottlingRate", { rate: p.cpu });
    await send("Network.emulateNetworkConditions", { offline: false, latency: p.rtt, downloadThroughput: (p.down * 1000) / 8, uploadThroughput: (p.down * 1000) / 16 });
    // "/" is measured twice: as a first visit (the opening) and, as "/?returning", past it.
    const [path, query] = route.split("?");
    const seen = query === "returning" ? "try{localStorage.setItem('portfolio-theme-selected','true');sessionStorage.setItem('kiruk-loading-seen','true')}catch{};" : "";
    await send("Page.addScriptToEvaluateOnNewDocument", { source: seen + OBSERVER });
    if (!args.includes("--cold")) {
      // A new Chrome compiles its GPU shaders on the first page it draws, 100-200 ms a time.
      // A visitor's browser did that long ago, so draw the page once, then forget all but the shaders.
      await send("Page.navigate", { url: base + path });
      await sleep(2500);
      await send("Network.clearBrowserCache");
      await send("Storage.clearDataForOrigin", { origin: new URL(base).origin, storageTypes: "all" });
      await send("Page.navigate", { url: "about:blank" });
      await sleep(200);
      bytes = js = status = 0;
    }
    await send("Page.navigate", { url: base + path });
    // Presses while the page is still starting, then after it has settled: INP is the worst of them.
    const press = async (x, y) => {
      for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
    };
    // The first waits for LCP, because the browser stops reporting LCP at the first input.
    // They land in the page's own margin, so nothing is followed.
    const start = Date.now();
    while (Date.now() - start < 6000) {
      await sleep(100);
      const { result } = await send("Runtime.evaluate", { expression: "window.__vitals?.lcp ?? null", returnByValue: true });
      if (result?.result?.value) break;
    }
    for (const at of [200, 800, 1000, 1200]) { await sleep(at); await press(6, p.h - 6); }
    await sleep(1000);
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Shift", code: "ShiftLeft" });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Shift", code: "ShiftLeft" });
    await sleep(700);
    const { result } = await send("Runtime.evaluate", { expression: "JSON.stringify(window.__vitals)", returnByValue: true });
    const v = JSON.parse(result.result.value);
    if (opt("shot")) {
      const shot = await send("Page.captureScreenshot", { format: "jpeg", quality: 60 });
      writeFileSync(join(opt("shot"), `${profileName}${route.replace(/[/?]/g, "_")}.jpg`), Buffer.from(shot.result.data, "base64"));
    }
    await cdp.send("Browser.close");
    return { ...v, kb: Math.round(bytes / 1024), js: Math.round(js / 1024), status };
  } finally {
    chrome.kill();
    await sleep(300);
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); } catch {}
  }
}

const all = [];
async function measure(queue, atOnce) {
  await Promise.all(Array.from({ length: atOnce }, async () => {
    for (let next; (next = queue.shift()); ) {
      const [profile, route] = next;
      try { all.push({ profile, route, ...(await visit(profile, route)) }); }
      catch (e) { all.push({ profile, route, error: String(e.message ?? e) }); }
    }
  }));
}
const middle = (list, k) => { const s = list.map((r) => r[k]).filter((x) => x != null).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const vitalsOf = (list) => ({ fcp: middle(list, "fcp"), lcp: middle(list, "lcp"), inp: middle(list, "inp"), cls: middle(list, "cls") });
const isLow = (profile, list) => {
  const v = vitalsOf(list);
  // an error page is fast too
  return v.lcp == null || list.some((r) => r.status >= 400) || score(profile, v) < budgets.vitals.minScore[profile];
};

const pairs = profiles.flatMap((p) => routes.map((r) => [p, r]));
await measure(pairs.flatMap((x) => Array.from({ length: runs }, () => x)), jobs);
// Pages measured side by side share one GPU. A low one is measured again, alone, and only that counts.
const again = pairs.filter(([p, r]) => isLow(p, all.filter((x) => x.profile === p && x.route === r && !x.error)));
if (again.length && jobs > 1) {
  console.log(`measuring again, alone: ${again.map((x) => x.join(" ")).join(", ")}`);
  for (const [p, r] of again) for (let i = all.length - 1; i >= 0; i--) if (all[i].profile === p && all[i].route === r) all.splice(i, 1);
  // best of three, stopping once two agree
  for (const [p, r] of again) {
    const votes = { low: 0, fine: 0 };
    while (votes.low < 2 && votes.fine < 2) {
      await measure([[p, r]], 1);
      votes[all.at(-1).error || isLow(p, [all.at(-1)]) ? "low" : "fine"]++;
    }
  }
}

let failed = false;
const rows = [];
for (const profile of profiles) for (const route of routes) {
  const mine = all.filter((r) => r.profile === profile && r.route === route);
  const ok = mine.filter((r) => !r.error);
  if (!ok.length) { failed = true; console.log(`${profile.padEnd(8)}${route.padEnd(38)}ERROR ${mine[0]?.error}`); continue; }
  const v = vitalsOf(ok);
  const res = score(profile, v);
  const low = isLow(profile, ok);
  failed ||= low;
  const f = (x) => (x == null ? "-" : String(Math.round(x))).padStart(6);
  console.log(`${profile.padEnd(8)}${route.padEnd(38)}res${String(res).padStart(4)}  fcp${f(v.fcp)}  lcp${f(v.lcp)}  inp${f(v.inp)}  cls ${v.cls.toFixed(3)}  js ${String(middle(ok, "js")).padStart(5)}KB  all ${middle(ok, "kb")}KB  ${ok[0].status}${low ? "  LOW" : ""}`);
  rows.push({ profile, route, res, ...v, runs: ok });
}
if (opt("json")) writeFileSync(opt("json"), JSON.stringify(rows, null, 1));
if (args.includes("--check") && failed) process.exit(1);
