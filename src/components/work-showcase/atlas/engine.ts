import { permutation, SPRITE_OVERVIEW, SPRITE_SHEET, type AtlasData, type AtlasLayout } from "./layout";

/**
 * The atlas's renderer. The idea is stackedlol/canvas
 * (github.com/stackedlol/canvas; it has no licence, so nothing is copied): a
 * folder as one big canvas, every file a small render, renders packed into a
 * block per project, blocks joined by threads, and a camera you move
 * yourself, with the render under the pointer swelling and pushing its
 * neighbours aside. Written fresh here on the atlas's own sprite sheets: one
 * small sheet for the whole file, a sharper one per cluster once it is close.
 *
 * One canvas, typed arrays per tile, a frame that eases everything toward its
 * target and draws only while something moves. Gestures follow
 * emil-interaction-details: a drag starts past 3 px (mouse) or 10 px (touch),
 * a throw keeps its release speed and slows, a pointer still for 90 ms before
 * release placed rather than threw, zoom and pan give past their limits with
 * an iOS rubber band and ease back. A touch needs a tap before it moves the
 * canvas, so the page keeps its scroll (the tour takes sideways swipes only).
 */

export type Mode = "field" | "tour" | "lens";

export interface Theme {
  ground: RGB;
  ink: RGB;
  muted: RGB;
  font: string;
  /** Label glow in px; 0 for none (1970's phosphor). */
  glow: number;
  /** Dash length for the threads; 0 draws them solid. */
  dash: number;
}

export type RGB = readonly [number, number, number];

export interface Hit {
  cluster: string | null;
  tile: number;
}

export interface View {
  lit: ReadonlySet<string> | null;
  focus: string | null;
  selected: { cluster: string; tile: number } | null;
}

export interface Events {
  /** A tap or click that was not a drag. `tile` is -1 when the tiles are too small to aim at. */
  pick(hit: Hit): void;
  hover(hit: Hit): void;
  /** Zoom against the fitted view, 1 = fit. */
  zoom(relative: number): void;
  /** A touch tapped the canvas while it is not taking gestures. */
  engage(): void;
  /** A plain vertical wheel over the canvas: tell how to zoom. */
  hint(): void;
  /** Tour: a swipe or a sideways wheel asked for the next (1) or previous (-1) stop; 0 settles back on this one. */
  step(dir: 1 | -1 | 0): void;
}

const ease = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgba = (c: RGB, a: number) => `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${a})`;

/** iOS rubber band (emil-interaction-details): follows at 0.55, approaches `d`. */
const rubber = (over: number, d: number) => Math.sign(over) * (1 - 1 / ((Math.abs(over) * 0.55) / d + 1)) * d;

/** The picture redrawn in two colours, for a cluster that steps back: dark pixels take `dark`, light ones `light`. */
function duotone(image: CanvasImageSource & { width: number; height: number }, dark: RGB, light: RGB): HTMLCanvasElement | null {
  const c = document.createElement("canvas");
  c.width = image.width;
  c.height = image.height;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height);
  const p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const l = (p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114) / 255;
    p[i] = dark[0] + (light[0] - dark[0]) * l;
    p[i + 1] = dark[1] + (light[1] - dark[1]) * l;
    p[i + 2] = dark[2] + (light[2] - dark[2]) * l;
  }
  ctx.putImageData(d, 0, 0);
  return c;
}

/** Where a file in the atlas's folder is fetched from: a plain URL, or an object URL made after decrypting it (the vault). */
export type Resolve = (path: string) => Promise<string>;
export type AtlasResolve = Resolve;

type Img = HTMLImageElement;

const Z_MAX = 8;
const DRAG_MOUSE = 3;
const DRAG_TOUCH = 10;
const AIM_RATE = 7;
const TILE_AIM = 20; // screen px a tile needs before it can be aimed at

export function createEngine(canvas: HTMLCanvasElement, layout: AtlasLayout, data: AtlasData, resolve: Resolve, on: Events, start: Mode) {
  let mode: Mode = start;
  const ctx = canvas.getContext("2d")!;
  const clusters = layout.clusters;
  const index = new Map(clusters.map((c, k) => [c.data.id, k]));
  const count = clusters.reduce((n, c) => n + c.slots.length, 0);
  const first = new Int32Array(clusters.length);
  const px = new Float32Array(count);
  const py = new Float32Array(count);
  const tx = new Float32Array(count);
  const ty = new Float32Array(count);
  // the swell: per tile offset (world units) and scale, eased
  const sx = new Float32Array(count);
  const sy = new Float32Array(count);
  const ss = new Float32Array(count).fill(1);
  const dim = new Float32Array(clusters.length);
  const reveal = new Float32Array(clusters.length);
  const revealAt = new Float32Array(clusters.length);
  const sharp = new Float32Array(clusters.length);
  const glowC = new Float32Array(clusters.length);
  const seeds = new Int32Array(clusters.length);
  const links = data.links.map(([a, b]) => [index.get(a) ?? -1, index.get(b) ?? -1] as const).filter(([a, b]) => a >= 0 && b >= 0);
  const linkOn = new Float32Array(links.length);
  let n = 0;
  clusters.forEach((c, k) => {
    first[k] = n;
    for (const s of c.slots) {
      px[n] = tx[n] = s.x;
      py[n] = ty[n] = s.y;
      n++;
    }
  });
  clusters
    .map((c, k) => [c.x, k] as const)
    .sort((a, b) => a[0] - b[0])
    .forEach(([, k], order) => (revealAt[k] = order * 0.05));

  let W = 0;
  let H = 0;
  let dpr = 1;
  let foot = 0;
  let theme: Theme = { ground: [242, 242, 238], ink: [29, 29, 27], muted: [138, 138, 132], font: "system-ui", glow: 0, dash: 0 };
  let view: View = { lit: null, focus: null, selected: null };
  const cam = { x: 0, y: 0, z: 1, set: false };
  const aim = { x: 0, y: 0, z: 1, on: false };
  let fitZ = 1;
  const B = layout.bounds;

  let overview: Img | null = null;
  let overviewAsked = false;
  let dimmed: { key: string; image: HTMLCanvasElement | null } = { key: "", image: null };
  const sheets = new Map<number, Img | "loading">();
  let shownAt = -1;

  let moving = false;
  let running = false;
  let reduced = false;
  let engaged = false;
  let raf = 0;
  let last = 0;
  let clock = 0;
  let dirty = true;

  // hover with a little intent, so a sweep across the map does not swell every tile it passes
  let hoverC = -1;
  let hoverT = -1;
  let wantC = -1;
  let wantT = -1;
  let wantAt = 0;
  let pointerX = -1;
  let pointerY = -1;

  // the loupe (lens mode): a round glass over the still map, showing what is under it zoomed in.
  // `lensX/Y` is the point it looks at; `glassX/Y` where the glass is drawn. With a mouse they are
  // one point; under a finger the glass sits above it, so the finger never covers what it shows.
  let lensX = -1;
  let lensY = -1;
  let glassX = -1;
  let glassY = -1;
  let lensA = 0;
  let lensOn = false;
  let loupeM = 3;
  let loupeWant = 0; // 0: as much as makes a tile some 120 px wide

  // ---------- camera ----------
  function fitCam() {
    const pad = W < 520 ? 16 : 34;
    const z = Math.min((W - pad * 2) / B.w, (H - pad * 2 - foot) / B.h);
    return { x: B.x + B.w / 2, y: B.y + B.h / 2 + (foot / 2) / z, z };
  }
  const zMin = () => fitZ * 0.7;
  /** Where a camera may sit: its centre inside the map, its zoom inside the limits, both with give. */
  function bound(x: number, y: number, z: number, give: boolean) {
    const lo = zMin();
    let zz = z;
    if (z > Z_MAX) zz = give ? Z_MAX * Math.exp(rubber(Math.log(z / Z_MAX), 0.35)) : Z_MAX;
    else if (z < lo) zz = give ? lo * Math.exp(rubber(Math.log(z / lo), 0.35)) : lo;
    const dx = W / zz;
    const dy = H / zz;
    // the centre may go past the map's edge until that edge is 10% in from the far side, so a cluster at the rim can still be framed
    const x0 = B.x - dx * 0.4;
    const x1 = B.x + B.w + dx * 0.4;
    const y0 = B.y - dy * 0.4;
    const y1 = B.y + B.h + dy * 0.4;
    const fx = x < x0 ? x - x0 : x > x1 ? x - x1 : 0;
    const fy = y < y0 ? y - y0 : y > y1 ? y - y1 : 0;
    return {
      x: fx ? (give ? x - fx + rubber(fx, dx * 0.5) : x - fx) : x,
      y: fy ? (give ? y - fy + rubber(fy, dy * 0.5) : y - fy) : y,
      z: zz,
    };
  }
  const wx = (s: number) => (s - W / 2) / cam.z + cam.x;
  const wy = (s: number) => (s - H / 2) / cam.z + cam.y;
  const scrX = (w: number) => (w - cam.x) * cam.z + W / 2;
  const scrY = (w: number) => (w - cam.y) * cam.z + H / 2;

  function aimAt(x: number, y: number, z: number) {
    // nothing to aim at before the canvas has a size (a stage measured while hidden is 0 wide)
    if (!W || !H || !(z > 0) || !Number.isFinite(x + y)) return;
    const b = bound(x, y, z, false);
    aim.x = b.x;
    aim.y = b.y;
    aim.z = b.z;
    aim.on = true;
    vx = vy = 0;
    if (reduced) {
      cam.x = aim.x;
      cam.y = aim.y;
      cam.z = aim.z;
      aim.on = false;
    }
    kick();
  }
  function frameBox(x0: number, y0: number, x1: number, y1: number, fill = 0.78) {
    const w = Math.max(40, x1 - x0);
    const h = Math.max(40, y1 - y0);
    const z = Math.min((W * fill) / w, ((H - foot) * fill) / h, Z_MAX * 0.6);
    aimAt((x0 + x1) / 2, (y0 + y1) / 2 + (foot / 2) / z, z);
  }
  function clusterBox(k: number) {
    const c = clusters[k];
    return [c.x + c.box.x, c.y + c.box.y - 26 / Math.max(cam.z, 0.3), c.x + c.box.x + c.box.w, c.y + c.box.y + c.box.h] as const;
  }

  // ---------- gestures ----------
  const pointers = new Map<number, { x: number; y: number; type: string }>();
  let down: { x: number; y: number; cx: number; cy: number; z: number; type: string; t: number } | null = null;
  let dragging = false;
  let pinch: { d: number; z: number; ax: number; ay: number } | null = null;
  let samples: { x: number; y: number; t: number }[] = [];
  let vx = 0; // momentum, screen px per ms
  let vy = 0;
  let tourOffset = 0; // tour: screen px the drag has pulled the stop sideways
  let springBack = 0; // wheel zoom past a limit settles after this time
  let lastTap = { t: 0, x: 0, y: 0 };
  let wheelStepAt = 0;

  const local = (e: PointerEvent | WheelEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  function onDown(e: PointerEvent) {
    const p = local(e);
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pointers.set(e.pointerId, { ...p, type: e.pointerType });
    // a touch on a canvas that is not taking gestures leaves the page to scroll (tour takes sideways swipes anyway)
    if (e.pointerType === "touch" && !engaged && mode !== "tour") {
      down = { x: p.x, y: p.y, cx: cam.x, cy: cam.y, z: cam.z, type: "touch", t: performance.now() };
      return;
    }
    canvas.setPointerCapture?.(e.pointerId);
    aim.on = false;
    vx = vy = 0;
    if (pointers.size === 2 && mode !== "tour") {
      const [a, b] = [...pointers.values()];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: mode === "lens" ? loupeM : cam.z, ax: wx(mx), ay: wy(my) };
      dragging = true;
      return;
    }
    down = { x: p.x, y: p.y, cx: cam.x, cy: cam.y, z: cam.z, type: e.pointerType, t: performance.now() };
    dragging = false;
    samples = [{ ...p, t: performance.now() }];
  }

  function onMove(e: PointerEvent) {
    const p = local(e);
    if (e.pointerType === "mouse") {
      pointerX = p.x;
      pointerY = p.y;
      if (!down) {
        if (mode === "lens") look(p.x, p.y, false);
        const h = hit(p.x, p.y);
        const c = h.cluster ? (index.get(h.cluster) ?? -1) : -1;
        if (c !== wantC || h.tile !== wantT) {
          wantC = c;
          wantT = h.tile;
          wantAt = performance.now();
        }
        canvas.style.cursor = h.tile >= 0 ? "zoom-in" : mode === "lens" ? "crosshair" : h.cluster ? "pointer" : mode === "field" ? "grab" : "default";
        kick();
        return;
      }
    }
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { ...p, type: e.pointerType });
    if (!down && !pinch) return;
    if (e.pointerType === "touch" && !engaged && mode !== "tour") return;

    if (pinch && pointers.size >= 2 && mode === "lens") {
      const [a, b] = [...pointers.values()];
      loupeWant = Math.max(LOUPE_MIN, Math.min(LOUPE_MAX, pinch.z * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.d)));
      kick();
      return;
    }
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const raw = pinch.z * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.d);
      const z = bound(cam.x, cam.y, raw, true).z;
      const b2 = bound(pinch.ax - (mx - W / 2) / z, pinch.ay - (my - H / 2) / z, z, true);
      cam.x = b2.x;
      cam.y = b2.y;
      cam.z = z;
      on.zoom(cam.z / fitZ);
      kick();
      return;
    }
    if (!down) return;
    const dx = p.x - down.x;
    const dy = p.y - down.y;
    if (!dragging) {
      const limit = down.type === "touch" ? DRAG_TOUCH : DRAG_MOUSE;
      if (mode === "tour" ? Math.abs(dx) < limit : Math.hypot(dx, dy) < limit) return;
      dragging = true;
      if (mode === "field") canvas.style.cursor = "grabbing";
    }
    const now = performance.now();
    samples.push({ ...p, t: now });
    while (samples.length > 2 && now - samples[0].t > 100) samples.shift();

    if (mode === "field") {
      const b = bound(down.cx - dx / cam.z, down.cy - dy / cam.z, cam.z, true);
      cam.x = b.x;
      cam.y = b.y;
    } else if (mode === "tour") {
      tourOffset = dx;
    } else {
      look(p.x, p.y, down.type !== "mouse");
    }
    kick();
  }

  function onUp(e: PointerEvent) {
    const p = local(e);
    const had = pointers.delete(e.pointerId);
    if (pinch) {
      if (pointers.size < 2) {
        pinch = null;
        settle();
        // the finger left on the glass carries on as a pan from here
        const rest = [...pointers.values()][0];
        down = rest ? { x: rest.x, y: rest.y, cx: cam.x, cy: cam.y, z: cam.z, type: rest.type, t: performance.now() } : null;
        samples = [];
      }
      return;
    }
    if (!down || !had) return;
    const d = down;
    down = null;
    if (e.pointerType === "touch" && !engaged && mode !== "tour") {
      if (Math.hypot(p.x - d.x, p.y - d.y) < DRAG_TOUCH && e.type === "pointerup") on.engage();
      return;
    }
    if (e.type === "pointercancel") {
      dragging = false;
      if (mode === "tour" && tourOffset) {
        cam.x -= tourOffset / cam.z;
        tourOffset = 0;
        on.step(0);
      } else settle();
      return;
    }
    if (!dragging) {
      const now = performance.now();
      // double click on the field zooms in where it was clicked
      if (mode === "field" && now - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 8) {
        lastTap.t = 0;
        const z = Math.min(Z_MAX, (aim.on ? aim.z : cam.z) * 2);
        const ax = wx(p.x);
        const ay = wy(p.y);
        aimAt(ax - (p.x - W / 2) / z, ay - (p.y - H / 2) / z, z);
        return;
      }
      lastTap = { t: now, x: p.x, y: p.y };
      // a tap on the glass picks what it shows; a tap beside it moves the glass there
      if (mode === "lens" && e.pointerType !== "mouse" && !(lensOn && onGlass(p.x, p.y))) {
        look(p.x, p.y, true);
        kick();
        return;
      }
      on.pick(hit(p.x, p.y));
      return;
    }
    dragging = false;
    if (mode === "field") canvas.style.cursor = "grab";
    // release velocity, unless the pointer sat still before letting go (it placed, it did not throw)
    const now = performance.now();
    const tail = samples.filter((s) => now - s.t < 100);
    let rvx = 0;
    let rvy = 0;
    if (tail.length >= 2 && now - tail[tail.length - 1].t < 90) {
      const a = tail[0];
      const b = tail[tail.length - 1];
      const dt = Math.max(8, b.t - a.t);
      rvx = (b.x - a.x) / dt;
      rvy = (b.y - a.y) / dt;
    }
    if (mode === "field") {
      if (!reduced) {
        vx = rvx;
        vy = rvy;
      }
      settle();
    } else if (mode === "tour") {
      const dist = p.x - d.x;
      const go = Math.abs(dist) > W * 0.22 || Math.abs(rvx) > 0.4;
      const dir = (go ? (Math.abs(rvx) > 0.4 ? -Math.sign(rvx) : -Math.sign(dist)) : 0) as -1 | 0 | 1;
      // the stop's camera keeps the pulled position; the step eases on from there
      cam.x -= tourOffset / cam.z;
      tourOffset = 0;
      on.step(dir);
    }
    kick();
  }

  /** After a gesture: anything past a limit eases back inside it. */
  function settle() {
    const b = bound(cam.x, cam.y, cam.z, false);
    if (Math.abs(b.x - cam.x) > 0.01 || Math.abs(b.y - cam.y) > 0.01 || Math.abs(b.z - cam.z) > 0.0001) {
      if (vx || vy) return; // momentum first; it hands over when it stops
      aim.x = b.x;
      aim.y = b.y;
      aim.z = b.z;
      aim.on = true;
      kick();
    }
  }

  function onWheel(e: WheelEvent) {
    const p = local(e);
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? H : 1;
    const dx = e.deltaX * unit;
    const dy = e.deltaY * unit;
    if (e.ctrlKey || e.metaKey) {
      if (mode === "tour") return;
      e.preventDefault();
      // a trackpad pinch sends small fractional steps, a mouse wheel big round ones
      const mouse = Math.abs(dy) >= 50 && Number.isInteger(e.deltaY);
      const k = Math.exp(-dy * (mouse ? 0.0025 : 0.012));
      if (mode === "lens") {
        loupeWant = Math.max(LOUPE_MIN, Math.min(LOUPE_MAX, (loupeWant || loupeM) * k));
        look(p.x, p.y, false);
        kick();
        return;
      }
      const ax = wx(p.x);
      const ay = wy(p.y);
      const raw = (aim.on ? aim.z : cam.z) * k;
      aim.on = false;
      vx = vy = 0;
      const z = bound(cam.x, cam.y, raw, true).z;
      const b = bound(ax - (p.x - W / 2) / z, ay - (p.y - H / 2) / z, z, true);
      cam.x = b.x;
      cam.y = b.y;
      cam.z = z;
      on.zoom(cam.z / fitZ);
      springBack = performance.now() + 160;
      kick();
      return;
    }
    if (Math.abs(dx) > Math.abs(dy) * 1.2 && Math.abs(dx) > 1) {
      e.preventDefault();
      if (mode === "field") {
        aim.on = false;
        const b = bound(cam.x + dx / cam.z, cam.y, cam.z, true);
        cam.x = b.x;
        springBack = performance.now() + 160;
        kick();
      } else if (mode === "tour") {
        // one step per swipe, however many events the trackpad sends
        const now = performance.now();
        if (Math.abs(dx) > 12 && now - wheelStepAt > 450) {
          wheelStepAt = now;
          on.step(dx > 0 ? 1 : -1);
        }
      }
      return;
    }
    if (mode !== "tour" && Math.abs(dy) > 0) on.hint();
  }

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  const onLeave = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    pointerX = pointerY = -1;
    wantC = wantT = -1;
    wantAt = 0;
    lensOn = false;
    kick();
  };
  canvas.addEventListener("pointerleave", onLeave);

  // ---------- hits ----------
  function hit(x: number, y: number): Hit {
    // on the glass, aim through it
    if (mode === "lens" && lensA > 0.5 && onGlass(x, y)) return inLoupe(() => hitAt(x, y));
    return hitAt(x, y);
  }
  function hitAt(x: number, y: number): Hit {
    const X = wx(x);
    const Y = wy(y);
    for (let c = clusters.length - 1; c >= 0; c--) {
      const cl = clusters[c];
      const aimable = cl.cw * cam.z >= TILE_AIM;
      if (aimable) {
        for (let i = cl.slots.length - 1; i >= 0; i--) {
          const t = first[c] + i;
          if (Math.abs(X - (cl.x + px[t])) <= cl.cw / 2 + 1 && Math.abs(Y - (cl.y + py[t])) <= cl.ch / 2 + 1) return { cluster: cl.data.id, tile: i };
        }
      }
      const pad = 8 / cam.z;
      const top = 18 / cam.z;
      if (X >= cl.x + cl.box.x - pad && X <= cl.x + cl.box.x + cl.box.w + pad && Y >= cl.y + cl.box.y - pad - top && Y <= cl.y + cl.box.y + cl.box.h + pad) return { cluster: cl.data.id, tile: -1 };
    }
    return { cluster: null, tile: -1 };
  }

  // ---------- frame ----------
  function frame(now: number) {
    raf = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (moving) clock += dt;
    const instant = reduced;
    const k = (rate: number) => (instant ? 1 : 1 - Math.exp(-dt * rate));
    let busy = false;

    if (!W || !H) {
      raf = 0;
      return;
    }
    if (!cam.set) {
      const f = fitCam();
      fitZ = f.z;
      cam.x = f.x;
      cam.y = f.y;
      cam.z = f.z;
      cam.set = true;
      on.zoom(1);
    }

    // momentum, then the hand-over to a settle
    if (vx || vy) {
      const ms = dt * 1000;
      cam.x -= (vx * ms) / cam.z;
      cam.y -= (vy * ms) / cam.z;
      const b = bound(cam.x, cam.y, cam.z, false);
      const out = Math.abs(b.x - cam.x) > 0.01 || Math.abs(b.y - cam.y) > 0.01;
      const decay = Math.pow(out ? 0.97 : 0.996, ms);
      vx *= decay;
      vy *= decay;
      if (Math.hypot(vx, vy) < 0.012) {
        vx = vy = 0;
        settle();
      }
      busy = true;
    }
    if (springBack && now >= springBack && !down && !pinch) {
      springBack = 0;
      settle();
    }
    if (aim.on) {
      const kc = k(AIM_RATE);
      const lz = Math.log(cam.z);
      cam.z = Math.exp(ease(lz, Math.log(aim.z), kc));
      cam.x = ease(cam.x, aim.x, kc);
      cam.y = ease(cam.y, aim.y, kc);
      if (Math.abs(cam.z / aim.z - 1) < 0.001 && Math.abs((cam.x - aim.x) * cam.z) < 0.3 && Math.abs((cam.y - aim.y) * cam.z) < 0.3) {
        cam.x = aim.x;
        cam.y = aim.y;
        cam.z = aim.z;
        aim.on = false;
      }
      on.zoom(cam.z / fitZ);
      busy = true;
    }

    // hover intent
    if ((wantC !== hoverC || wantT !== hoverT) && now - wantAt >= 50) {
      hoverC = wantC;
      hoverT = wantT;
      on.hover({ cluster: hoverC >= 0 ? clusters[hoverC].data.id : null, tile: hoverT });
      busy = true;
    }
    const wantA = lensOn && mode === "lens" ? 1 : 0;
    lensA = ease(lensA, wantA, k(9));
    const wantM = loupeWant || loupeAuto();
    loupeM = ease(loupeM, wantM, k(10));
    if (Math.abs(lensA - wantA) > 0.004 || (mode === "lens" && Math.abs(loupeM / wantM - 1) > 0.002)) busy = true;

    if (overview && shownAt < 0) shownAt = clock;
    const selC = view.selected ? (index.get(view.selected.cluster) ?? -1) : -1;
    for (let c = 0; c < clusters.length; c++) {
      const lit = !view.lit || view.lit.has(clusters[c].data.id);
      const wd = lit ? 0 : 1;
      const wr = overview && (instant || !moving || clock - shownAt >= revealAt[c]) ? 1 : 0;
      const sheetOk = sheets.get(c) instanceof HTMLImageElement;
      const ws = sheetOk && (cam.z * dpr * lensMax(c) > SPRITE_OVERVIEW * 0.9 || c === selC) ? 1 : 0;
      const wg = c === hoverC || view.focus === clusters[c].data.id ? 1 : 0;
      dim[c] = ease(dim[c], wd, k(6));
      reveal[c] = ease(reveal[c], wr, k(3.4));
      sharp[c] = ease(sharp[c], ws, k(8));
      glowC[c] = ease(glowC[c], wg, k(10));
      if (Math.abs(dim[c] - wd) > 0.004 || Math.abs(reveal[c] - wr) > 0.004 || Math.abs(sharp[c] - ws) > 0.004 || Math.abs(glowC[c] - wg) > 0.004) busy = true;
    }
    for (let l = 0; l < links.length; l++) {
      const [a, b] = links[l];
      const la = !view.lit || view.lit.has(clusters[a].data.id);
      const lb = !view.lit || view.lit.has(clusters[b].data.id);
      const hv = a === hoverC || b === hoverC;
      const want = hv ? 1 : !view.lit ? 0.55 : la && lb ? 1 : la || lb ? 0.4 : 0.12;
      linkOn[l] = ease(linkOn[l], want, k(8));
      if (Math.abs(linkOn[l] - want) > 0.004) busy = true;
    }

    // the swell (stackedlol/canvas's idea): the tile under the pointer grows, its neighbours give way
    const kt = k(6.5);
    const ksw = k(14);
    const swellC = mode === "lens" ? -1 : hoverC;
    const swellT = mode === "lens" ? -1 : hoverT;
    let swellR = 0;
    let swellX = 0;
    let swellY = 0;
    let grow = 1;
    if (swellC >= 0 && swellT >= 0) {
      const cl = clusters[swellC];
      const t = first[swellC] + swellT;
      const w = cl.cw * cam.z;
      const want = Math.max(w * 1.15, Math.min(180, w * 2.6));
      grow = want / w;
      swellR = Math.max(cl.cw, cl.ch) * grow * 0.9;
      swellX = px[t];
      swellY = py[t];
    }
    for (let c = 0; c < clusters.length; c++) {
      const cl = clusters[c];
      for (let i = 0; i < cl.slots.length; i++) {
        const t = first[c] + i;
        // reshuffle travel
        const dx = tx[t] - px[t];
        const dy = ty[t] - py[t];
        if (dx || dy) {
          if (Math.abs(dx) < 0.02 && Math.abs(dy) < 0.02) {
            px[t] = tx[t];
            py[t] = ty[t];
          } else {
            px[t] += dx * kt;
            py[t] += dy * kt;
            busy = true;
          }
        }
        let ox = 0;
        let oy = 0;
        let sc = 1;
        if (c === swellC && swellR > 0) {
          if (i === swellT) {
            sc = grow;
          } else {
            const ux = px[t] - swellX;
            const uy = py[t] - swellY;
            const d = Math.hypot(ux, uy) || 1;
            const u = d / swellR;
            const f = Math.exp(-0.6 * u * u);
            ox = (ux / d) * swellR * 0.62 * f;
            oy = (uy / d) * swellR * 0.62 * f;
            sc = 1 - 0.42 * f;
          }
        }
        if (Math.abs(sx[t] - ox) > 0.01 || Math.abs(sy[t] - oy) > 0.01 || Math.abs(ss[t] - sc) > 0.001) busy = true;
        sx[t] = ease(sx[t], ox, ksw);
        sy[t] = ease(sy[t], oy, ksw);
        ss[t] = ease(ss[t], sc, ksw);
      }
    }

    // sheets for what is close enough to need them
    if (overview) {
      for (let c = 0; c < clusters.length; c++) {
        if (sheets.has(c)) continue;
        const cl = clusters[c];
        if (cam.z * dpr * lensMax(c) < SPRITE_OVERVIEW * 0.9 && c !== selC) continue;
        const [x0, y0, x1, y1] = clusterBox(c);
        if (scrX(x1) < 0 || scrX(x0) > W || scrY(y1) < 0 || scrY(y0) > H) continue;
        loadSheet(c);
      }
    }

    if (dirty || busy || moving || tourOffset) draw(now);
    dirty = false;
    if (running && (busy || moving)) raf = requestAnimationFrame(frame);
    else last = 0;
  }

  /** How much the loupe may enlarge a cluster this frame (so its sheet loads in time). */
  function lensMax(c: number) {
    if (mode !== "lens" || lensA < 0.05) return 1;
    const cl = clusters[c];
    const d = Math.hypot(scrX(cl.x) - lensX, scrY(cl.y) - lensY);
    return d < lensR() / loupeM + cl.r * cam.z ? loupeM : 1;
  }
  const LOUPE_MIN = 1.6;
  const LOUPE_MAX = 12;
  const lensR = () => Math.max(84, Math.min(170, Math.min(W, H) * 0.28));
  /** The loupe's own choice: enough to make a tile some 120 px wide on screen. */
  const loupeAuto = () => Math.max(LOUPE_MIN, Math.min(LOUPE_MAX, 120 / (30 * cam.z)));
  /** Point the loupe at (x, y); under a finger the glass rides above it (below, near the top). */
  function look(x: number, y: number, finger: boolean) {
    lensX = x;
    lensY = y;
    lensOn = true;
    const R = lensR();
    glassX = Math.max(R * 0.6, Math.min(W - R * 0.6, x));
    glassY = finger ? (y - R - 28 > R * 0.4 ? y - R - 28 : y + R + 28) : y;
  }
  const onGlass = (x: number, y: number) => Math.hypot(x - glassX, y - glassY) <= lensR();
  /** Run `fn` with the loupe's camera: the point it looks at sits under the glass's centre, zoomed in by its power. */
  function inLoupe<R>(fn: () => R): R {
    const x0 = cam.x;
    const y0 = cam.y;
    const z0 = cam.z;
    const m = 1 + (loupeM - 1) * smooth(Math.min(1, lensA));
    const z = z0 * m;
    cam.x = wx(lensX) - (glassX - W / 2) / z;
    cam.y = wy(lensY) - (glassY - H / 2) / z;
    cam.z = z;
    try {
      return fn();
    } finally {
      cam.x = x0;
      cam.y = y0;
      cam.z = z0;
    }
  }

  // ---------- draw ----------
  const ox = new Float32Array(clusters.length);
  const oy = new Float32Array(clusters.length);

  function draw(now: number) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const T = theme;
    for (let c = 0; c < clusters.length; c++) {
      const ph = c * 1.37;
      const calm = moving && cam.z < fitZ * 1.4 && mode !== "lens" ? 1 : 0;
      ox[c] = clusters[c].x + Math.sin(clock * 0.36 + ph) * 2.4 * calm;
      oy[c] = clusters[c].y + Math.cos(clock * 0.29 + ph * 1.7) * 2 * calm;
    }
    scene(tourOffset, false);

    if (mode === "lens" && lensA > 0.01) {
      const a = smooth(Math.min(1, lensA));
      const R = lensR() * (0.7 + 0.3 * a);
      // the glass lifts off the map: a soft shadow on light grounds, a glow on 1970's black
      ctx.save();
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(glassX, glassY, R, 0, Math.PI * 2);
      ctx.shadowColor = T.glow ? rgba(T.ink, 0.45) : "rgba(0, 0, 0, 0.22)";
      ctx.shadowBlur = T.glow ? 16 : 26;
      ctx.shadowOffsetY = T.glow ? 0 : 8;
      ctx.fillStyle = rgba(T.ground, 1);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.arc(glassX, glassY, R, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = rgba(T.ground, 1);
      ctx.fillRect(glassX - R, glassY - R, R * 2, R * 2);
      inLoupe(() => scene(0, true));
      ctx.restore();
      ctx.globalAlpha = a;
      ctx.strokeStyle = rgba(T.ink, 0.6);
      ctx.lineWidth = 1.5;
      if (T.dash) ctx.setLineDash([T.dash, T.dash + 2]);
      ctx.beginPath();
      ctx.arc(glassX, glassY, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // its power, on the rim
      ctx.font = `500 11px ${T.font}`;
      ctx.textBaseline = "alphabetic";
      const tag = `${loupeM < 10 ? loupeM.toFixed(1) : Math.round(loupeM)}×`;
      const tw = ctx.measureText(tag).width + 12;
      const tx0 = glassX + R * 0.71 - tw / 2;
      const ty0 = glassY + R * 0.71 - 9;
      ctx.fillStyle = rgba(T.ink, 0.9);
      ctx.fillRect(tx0, ty0, tw, 18);
      ctx.fillStyle = rgba(T.ground, 1);
      ctx.fillText(tag, tx0 + 6, ty0 + 13);
      ctx.globalAlpha = 1;
    }
    void now;
  }

  /** The map once: ground grid, threads, clusters, labels. Drawn again through the loupe's camera. */
  function scene(shift: number, loupe: boolean) {
    const z = cam.z;
    const T = theme;

    // the ground's dot grid, fixed to the world so moving reads as moving
    const step = 48;
    const gs = step * z;
    if (gs >= 10 && gs < 400) {
      ctx.fillStyle = rgba(T.muted, Math.min(0.35, (gs - 10) / 60) * (T.glow ? 0.9 : 0.6));
      const gx0 = Math.floor(wx(-shift) / step) * step;
      const gy0 = Math.floor(wy(0) / step) * step;
      const r = T.glow ? 1 : 0.9;
      for (let gx = gx0; gx <= wx(W - shift) + step; gx += step) {
        for (let gy = gy0; gy <= wy(H) + step; gy += step) {
          ctx.fillRect(scrX(gx) + shift - r / 2, scrY(gy) - r / 2, r, r);
        }
      }
    }

    // threads
    ctx.lineWidth = 1;
    if (T.dash) ctx.setLineDash([T.dash, T.dash + 2]);
    for (let l = 0; l < links.length; l++) {
      const [a, b] = links[l];
      const show = Math.min(smooth(reveal[a]), smooth(reveal[b]));
      if (show < 0.01) continue;
      const v = linkOn[l];
      ctx.strokeStyle = rgba(v > 0.7 ? T.ink : T.muted, show * (0.18 + 0.5 * v));
      ctx.beginPath();
      ctx.moveTo(scrX(ox[a]) + shift, scrY(oy[a]));
      ctx.lineTo(scrX(ox[b]) + shift, scrY(oy[b]));
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // dim clusters first, lit over them, the hovered one last
    const order = clusters.map((_, c) => c).sort((a, b) => dim[b] - dim[a] || (a === hoverC ? 1 : b === hoverC ? -1 : 0));
    // in lens mode the tile in hand lifts inside the glass, not on the map under it
    const lift = mode !== "lens" || loupe;
    let lifted: [number, number] | null = null;
    for (const c of order) {
      const l = drawCluster(c, shift, lift);
      if (l >= 0) lifted = [c, l];
    }
    if (lifted) drawTile(lifted[0], lifted[1], shift, true);
    drawLabels(shift, loupe);
  }

  /** Where tile t of cluster c lands this frame, on screen. */
  function place(c: number, i: number, shift: number) {
    const cl = clusters[c];
    const t = first[c] + i;
    const r = smooth(reveal[c]);
    const spread = 0.6 + 0.4 * r;
    const x = scrX(ox[c] + (px[t] + sx[t]) * spread) + shift;
    const y = scrY(oy[c] + (py[t] + sy[t]) * spread);
    const s = ss[t] * spread;
    return { x, y, w: cl.cw * cam.z * s, h: cl.ch * cam.z * s, s };
  }

  function drawCluster(c: number, shift: number, lift: boolean) {
    const cl = clusters[c];
    const r = smooth(reveal[c]);
    if (r < 0.01) return -1;
    let lifted = -1;
    for (let i = 0; i < cl.slots.length; i++) {
      if (lift && c === hoverC && i === hoverT) {
        lifted = i;
        continue;
      }
      drawTile(c, i, shift, false);
    }
    return lifted;
  }

  function drawTile(c: number, i: number, shift: number, top: boolean) {
    const cl = clusters[c];
    const T = theme;
    const t = first[c] + i;
    const p = place(c, i, shift);
    const x = p.x - p.w / 2;
    const y = p.y - p.h / 2;
    if (x > W || y > H || x + p.w < 0 || y + p.h < 0) return;
    const r = smooth(reveal[c]);
    const d = dim[c];
    const alpha = r;
    const [s0x, s0y, cols] = cl.data.sprite;
    const sw = cl.cw * SPRITE_OVERVIEW;
    const sh = cl.ch * SPRITE_OVERVIEW;
    const ox0 = s0x + (i % cols) * sw;
    const oy0 = s0y + Math.floor(i / cols) * sh;

    if (top) {
      ctx.save();
      ctx.shadowColor = rgba(T.ink, T.glow ? 0.45 : 0.28);
      ctx.shadowBlur = T.glow ? 18 : 16;
      ctx.shadowOffsetY = T.glow ? 0 : 5;
      ctx.fillStyle = rgba(T.ground, 1);
      ctx.fillRect(x, y, p.w, p.h);
      ctx.restore();
    }
    if (!overview) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = rgba(mix(T.ground, T.muted, 0.25), 1);
      ctx.fillRect(x, y, p.w, p.h);
    } else {
      const sheet = sheets.get(c);
      const hi = sheet instanceof HTMLImageElement && sharp[c] > 0.01 ? sheet : null;
      const hc = cl.data.sheetCols;
      const hw = cl.cw * SPRITE_SHEET;
      const hh = cl.ch * SPRITE_SHEET;
      const hx = (i % hc) * hw;
      const hy = Math.floor(i / hc) * hh;
      // the picture as it really is; a cluster that steps back fades toward the ground
      if (d < 0.995) {
        ctx.globalAlpha = alpha * (1 - d);
        ctx.drawImage(overview, ox0, oy0, sw, sh, x, y, p.w, p.h);
        if (hi) {
          ctx.globalAlpha = alpha * (1 - d) * sharp[c];
          ctx.drawImage(hi, hx, hy, hw, hh, x, y, p.w, p.h);
        }
      }
      if (d > 0.005 && dimmed.image) {
        ctx.globalAlpha = alpha * d;
        ctx.drawImage(dimmed.image, ox0, oy0, sw, sh, x, y, p.w, p.h);
      }
    }
    if (p.w > 9) {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = rgba(T.ink, T.glow ? 0.28 : 0.16);
      ctx.lineWidth = 0.5;
      ctx.strokeRect(x + 0.25, y + 0.25, p.w - 0.5, p.h - 0.5);
    }
    const sel = view.selected && view.selected.cluster === cl.data.id && view.selected.tile === i;
    if (top || sel) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = rgba(T.ink, sel ? 1 : 0.85);
      ctx.lineWidth = sel ? 1.5 : 1;
      ctx.strokeRect(x - 0.5, y - 0.5, p.w + 1, p.h + 1);
    }
    ctx.globalAlpha = 1;
  }

  function drawLabels(shift: number, loupe = false) {
    const T = theme;
    const z = cam.z;
    ctx.font = `500 ${T.glow ? 12 : 11.5}px ${T.font}`;
    ctx.textBaseline = "alphabetic";
    // labels never sit on each other: the hovered, focused and lit go first, then the big ones; a label with no room waits
    const taken: number[] = [];
    const rank = clusters.map((_, c) => c).sort((a, b) => pri(b) - pri(a));
    for (const c of rank) {
      const cl = clusters[c];
      const r = smooth(reveal[c]);
      // on the map, a label under the glass steps back; inside it, every label shows
      const lensFade = mode === "lens" && !loupe ? 1 - 0.85 * smooth(Math.min(1, lensA)) * (Math.hypot(scrX(cl.x) - glassX, scrY(cl.y) - glassY) < lensR() + cl.r * z ? 1 : 0) : 1;
      const a = r * (1 - 0.6 * dim[c]) * lensFade;
      if (a < 0.02) continue;
      const x = scrX(ox[c] + cl.box.x) + shift;
      const y = scrY(oy[c] + cl.box.y) - 7;
      if (x > W || y > H + 20 || y < -4 || x + 200 < 0) continue;
      const tw = ctx.measureText(cl.data.label).width + 28;
      let clash = false;
      for (let q = 0; q < taken.length && !clash; q += 4) clash = x < taken[q] + taken[q + 2] && x + tw > taken[q] && y - 11 < taken[q + 1] + taken[q + 3] && y + 3 > taken[q + 1];
      if (clash && c !== hoverC && view.focus !== cl.data.id) continue;
      taken.push(x, y - 11, tw, 14);
      ctx.globalAlpha = a;
      const g = data.colors[cl.data.group];
      if (T.glow) {
        ctx.strokeStyle = rgba(T.ink, 1);
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y - 7.5, 6, 6);
        // each group its own fill: none, half, full
        const gi = Object.keys(data.colors).indexOf(cl.data.group) % 3;
        ctx.fillStyle = rgba(T.ink, 1);
        if (gi === 1) ctx.fillRect(x + 0.5, y - 4.5, 6, 3);
        if (gi === 2) ctx.fillRect(x + 0.5, y - 7.5, 6, 6);
      } else {
        ctx.fillStyle = g ?? rgba(T.muted, 1);
        ctx.fillRect(x, y - 7, 6, 6);
        ctx.strokeStyle = rgba(T.ink, 0.35);
        ctx.lineWidth = 0.5;
        ctx.strokeRect(x + 0.25, y - 6.75, 5.5, 5.5);
      }
      const lit = glowC[c];
      if (T.glow) {
        ctx.shadowColor = rgba(T.ink, 0.6 + 0.4 * lit);
        ctx.shadowBlur = T.glow * (0.6 + 0.6 * lit);
      }
      ctx.fillStyle = rgba(T.ink, 1);
      ctx.fillText(cl.data.label, x + 11, y);
      ctx.shadowBlur = 0;
      ctx.fillStyle = rgba(T.muted, 1);
      ctx.fillText(String(cl.slots.length), x + 16 + ctx.measureText(cl.data.label).width, y);
      if (lit > 0.01 || view.focus === cl.data.id) {
        ctx.globalAlpha = a * Math.max(lit, view.focus === cl.data.id ? 1 : 0);
        ctx.strokeStyle = rgba(T.ink, view.focus === cl.data.id ? 0.9 : 0.35);
        ctx.lineWidth = view.focus === cl.data.id ? 1.5 : 1;
        if (T.dash) ctx.setLineDash([T.dash, T.dash]);
        ctx.strokeRect(x - 6, y + 4, cl.box.w * z + 12, cl.box.h * z + 10);
        ctx.setLineDash([]);
      }
    }
    ctx.globalAlpha = 1;
  }

  function pri(c: number) {
    const id = clusters[c].data.id;
    return (c === hoverC ? 1e6 : 0) + (view.focus === id ? 5e5 : 0) + (view.lit?.has(id) ? 1e5 : 0) + (view.selected?.cluster === id ? 2e5 : 0) + clusters[c].slots.length;
  }

  // ---------- images ----------
  function tintKey() {
    return `${theme.ground}|${theme.ink}`;
  }
  /** The faded copy a dimmed cluster draws: the picture pressed toward the ground, light parts closest to it, on light and dark grounds alike. */
  function retint() {
    if (!overview) return;
    const key = tintKey();
    if (dimmed.key === key) return;
    const T = theme;
    dimmed = { key, image: duotone(overview, mix(T.ground, T.ink, 0.42), mix(T.ground, T.ink, 0.08)) };
  }
  function loadSheet(c: number) {
    if (sheets.has(c)) return;
    sheets.set(c, "loading");
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      sheets.set(c, image);
      kick();
    };
    image.onerror = () => sheets.delete(c);
    resolve(`${clusters[c].data.id}/sheet.webp`).then((u) => (image.src = u), () => sheets.delete(c));
  }

  function kick() {
    dirty = true;
    if (running && !raf) raf = requestAnimationFrame(frame);
  }

  return {
    resize(w: number, h: number, footer: number) {
      if (w < 40 || h < 40) return;
      const keep = cam.set && Number.isFinite(cam.z / fitZ) ? cam.z / fitZ : 1;
      W = w;
      H = h;
      foot = footer;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const f = fitCam();
      fitZ = f.z;
      if (!cam.set || keep <= 1.02) cam.set = false;
      kick();
    },
    theme(t: Theme) {
      theme = t;
      retint();
      kick();
    },
    view(v: View) {
      view = v;
      if (v.selected) {
        const c = index.get(v.selected.cluster);
        if (c !== undefined) loadSheet(c);
      }
      kick();
    },
    moving(m: boolean) {
      moving = m;
      kick();
    },
    reduce(r: boolean) {
      reduced = r;
      kick();
    },
    running(r: boolean) {
      running = r;
      if (r) kick();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
      }
    },
    /** Free (field), one cluster at a time (tour), or the lens: the same atlas, moved three ways. */
    setMode(m: Mode) {
      if (m === mode) return;
      mode = m;
      down = null;
      pinch = null;
      dragging = false;
      tourOffset = 0;
      vx = vy = 0;
      lensOn = false;
      pointers.clear();
      canvas.style.cursor = "";
      kick();
    },
    engage(e: boolean) {
      engaged = e;
      if (!e) {
        lensOn = false;
        down = null;
        pinch = null;
        pointers.clear();
      }
      kick();
    },
    load() {
      if (overviewAsked) return;
      overviewAsked = true;
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        overview = image;
        retint();
        kick();
      };
      resolve("overview.webp").then((u) => (image.src = u), () => (overviewAsked = false));
    },
    fit() {
      if (!W || !H) return;
      const f = fitCam();
      fitZ = f.z;
      aimAt(f.x, f.y, f.z);
    },
    frame(ids: readonly string[]) {
      const ks = ids.map((id) => index.get(id)).filter((k): k is number => k !== undefined);
      if (!ks.length) return;
      const boxes = ks.map(clusterBox);
      frameBox(Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3])), ks.length === 1 ? 0.8 : 0.9);
    },
    zoomBy(f: number) {
      const z = (aim.on ? aim.z : cam.z) * f;
      aimAt(aim.on ? aim.x : cam.x, aim.on ? aim.y : cam.y, z);
    },
    panBy(dx: number, dy: number) {
      aimAt((aim.on ? aim.x : cam.x) + dx / cam.z, (aim.on ? aim.y : cam.y) + dy / cam.z, aim.on ? aim.z : cam.z);
    },
    reshuffle(id: string) {
      const c = index.get(id);
      if (c === undefined || c === hoverC) return;
      const cl = clusters[c];
      seeds[c] += 1;
      const order = permutation(cl.slots.length, seeds[c] + c * 101);
      for (let i = 0; i < cl.slots.length; i++) {
        tx[first[c] + i] = cl.slots[order[i]].x;
        ty[first[c] + i] = cl.slots[order[i]].y;
      }
      kick();
    },
    /** Lens for the keyboard: centre it on a cluster, or put it away. */
    lensOn(id: string | null) {
      const c = id ? index.get(id) : undefined;
      if (c === undefined) {
        lensOn = pointerX >= 0;
      } else {
        look(scrX(clusters[c].x), scrY(clusters[c].y), false);
      }
      kick();
    },
    destroy() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("pointerleave", onLeave);
    },
  };
}

export type Engine = ReturnType<typeof createEngine>;
