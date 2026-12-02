import { permutation, SPRITE_OVERVIEW, SPRITE_SHEET, type AtlasData, type AtlasLayout } from "./layout";

/**
 * The atlas's renderer: one canvas, one small sprite sheet for the whole
 * graph, and a sharper sheet per cluster that loads when that cluster is
 * entered. Every tile is a few numbers in typed arrays; a frame eases them
 * toward their targets and draws what is on screen. It draws only while
 * something is moving, and stops when told it is off screen.
 */

export interface EngineView {
  /** The cluster being looked into, or null for the whole graph. */
  zoom: string | null;
  /** Clusters shown in colour; null lights everything. */
  lit: ReadonlySet<string> | null;
  /** A cluster to ring for the keyboard. */
  focus: string | null;
  compact: boolean;
}

export interface Hit {
  cluster: string | null;
  /** Index of the tile under the point, when its cluster is the zoomed one. */
  tile: number;
}

export interface Engine {
  resize(width: number, height: number): void;
  view(next: EngineView): void;
  /** Drift, breathe and reshuffle while true; hold still otherwise. */
  moving(on: boolean): void;
  /** Draw frames while true (on screen); stop the loop otherwise. */
  running(on: boolean): void;
  /** Fetch the overview sheet, once. */
  load(): void;
  /** Fetch a cluster's sharper sheet, once. */
  loadSheet(id: string): void;
  reshuffle(id: string): void;
  hit(x: number, y: number): Hit;
  hoverTile(index: number): void;
  hoverCluster(id: string | null): void;
  destroy(): void;
}

const INK = "#1d1d1b";
const INK_2 = "#8a8a84";
const LINE = "201, 201, 194";
const LINE_ON = "107, 107, 101";
const PLACEHOLDER = "#deded8";
const FONT = '500 11.5px "Inter", "Geist", "Segoe UI", system-ui, sans-serif';
const DIM_ALPHA = 0.3;

const ease = (current: number, target: number, k: number) => current + (target - current) * k;
const smooth = (t: number) => t * t * (3 - 2 * t);

function grey(image: HTMLImageElement): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    // a light grey, so a faded cluster recedes into the pale ground
    const l = px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114;
    px[i] = px[i + 1] = px[i + 2] = 96 + l * 0.6;
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}

/**
 * Where a file in the atlas's folder is fetched from: a plain URL by default,
 * or an object URL made after decrypting it (the vault).
 */
export type AtlasResolve = (path: string) => Promise<string>;

export const plainResolve = (base: string): AtlasResolve => (path) => Promise.resolve(`${base}/${path}`);

export function createEngine(canvas: HTMLCanvasElement, layout: AtlasLayout, data: AtlasData, resolve: AtlasResolve = plainResolve(data.base)): Engine {
  const maybe = canvas.getContext("2d");
  if (!maybe) throw new Error("no 2d canvas");
  const ctx: CanvasRenderingContext2D = maybe;

  const clusters = layout.clusters;
  const index = new Map(clusters.map((c, k) => [c.data.id, k]));
  const count = clusters.reduce((n, c) => n + c.slots.length, 0);
  const first = new Int32Array(clusters.length);
  // per tile: where it is and where it is going, relative to its cluster
  const px = new Float32Array(count);
  const py = new Float32Array(count);
  const tx = new Float32Array(count);
  const ty = new Float32Array(count);
  const wait = new Float32Array(count);
  // per cluster
  const dim = new Float32Array(clusters.length);
  const reveal = new Float32Array(clusters.length);
  const revealAt = new Float32Array(clusters.length);
  const spread = new Float32Array(clusters.length).fill(1);
  const labelA = new Float32Array(clusters.length);
  const sharp = new Float32Array(clusters.length);
  const seeds = new Int32Array(clusters.length);
  const links = data.links.map(([a, b]) => [index.get(a) ?? -1, index.get(b) ?? -1] as const).filter(([a, b]) => a >= 0 && b >= 0);
  const linkOn = new Float32Array(links.length);

  let n = 0;
  clusters.forEach((c, k) => {
    first[k] = n;
    for (const slot of c.slots) {
      px[n] = tx[n] = slot.x;
      py[n] = ty[n] = slot.y;
      n++;
    }
  });
  // clusters arrive left to right
  const byX = clusters.map((c, k) => [c.x, k] as const).sort((a, b) => a[0] - b[0]);
  byX.forEach(([, k], order) => (revealAt[k] = order * 0.055));

  let width = 0;
  let height = 0;
  let dpr = 1;
  let state: EngineView = { zoom: null, lit: null, focus: null, compact: false };
  const cam = { s: 1, x: 0, y: 0, set: false };
  let overview: HTMLImageElement | null = null;
  let overviewGrey: HTMLCanvasElement | null = null;
  let overviewAsked = false;
  let shownAt = -1;
  const sheets = new Map<number, HTMLImageElement | "loading">();

  let isMoving = false;
  let isRunning = false;
  let raf = 0;
  let last = 0;
  let clock = 0;
  let dirty = true;
  let hoverT = -1;
  let hoverC = -1;

  function target() {
    const b = layout.bounds;
    const zoomed = state.zoom ? clusters[index.get(state.zoom) ?? -1] : undefined;
    if (zoomed) {
      const w = zoomed.box.w + 40;
      const h = zoomed.box.h + 60;
      const s = Math.min((width * 0.8) / w, (height * (state.compact ? 0.56 : 0.66)) / h, 5.5);
      const cx = zoomed.x + zoomed.box.x + zoomed.box.w / 2;
      const cy = zoomed.y + zoomed.box.y + zoomed.box.h / 2;
      return { s, x: width / 2 - cx * s, y: height * (state.compact ? 0.4 : 0.44) - cy * s };
    }
    const pad = state.compact ? 18 : 36;
    const foot = state.compact ? 78 : 44;
    const s = Math.min((width - pad * 2) / b.w, (height - pad * 2 - foot) / b.h);
    return { s, x: (width - b.w * s) / 2 - b.x * s, y: pad + (height - pad * 2 - foot - b.h * s) / 2 - b.y * s };
  }

  function frame(now: number) {
    raf = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (isMoving) clock += dt;
    const still = !isMoving;
    const k = (rate: number) => (still ? 1 : 1 - Math.exp(-dt * rate));
    let busy = false;

    const goal = target();
    if (!cam.set) {
      cam.s = goal.s;
      cam.x = goal.x;
      cam.y = goal.y;
      cam.set = true;
    } else {
      const kc = k(5.2);
      cam.s = ease(cam.s, goal.s, kc);
      cam.x = ease(cam.x, goal.x, kc);
      cam.y = ease(cam.y, goal.y, kc);
      if (Math.abs(cam.s - goal.s) > 0.0005 || Math.abs(cam.x - goal.x) > 0.05 || Math.abs(cam.y - goal.y) > 0.05) busy = true;
    }

    const zoomK = state.zoom ? (index.get(state.zoom) ?? -1) : -1;
    if (overview && shownAt < 0) shownAt = clock;
    for (let c = 0; c < clusters.length; c++) {
      const lit = !state.lit || state.lit.has(clusters[c].data.id);
      const wantDim = lit ? 0 : 1;
      const wantLabel = state.compact ? (state.lit && lit ? 1 : 0) : 1;
      const wantSpread = c === hoverC && zoomK < 0 ? 1.06 : 1;
      const wantSharp = c === zoomK && sheets.get(c) instanceof HTMLImageElement ? 1 : 0;
      const wantReveal = overview && (still || clock - shownAt >= revealAt[c]) ? 1 : 0;
      dim[c] = ease(dim[c], wantDim, k(6));
      labelA[c] = ease(labelA[c], wantLabel, k(7));
      spread[c] = ease(spread[c], wantSpread, k(8));
      sharp[c] = ease(sharp[c], wantSharp, k(7));
      reveal[c] = ease(reveal[c], wantReveal, k(3.4));
      if (Math.abs(dim[c] - wantDim) > 0.004 || Math.abs(labelA[c] - wantLabel) > 0.004 || Math.abs(spread[c] - wantSpread) > 0.001 || Math.abs(sharp[c] - wantSharp) > 0.004 || Math.abs(reveal[c] - wantReveal) > 0.004) busy = true;
    }
    for (let l = 0; l < links.length; l++) {
      const [a, b] = links[l];
      const la = !state.lit || state.lit.has(clusters[a].data.id);
      const lb = !state.lit || state.lit.has(clusters[b].data.id);
      const want = !state.lit ? 0.5 : la && lb ? 1 : la || lb ? 0.4 : 0.12;
      linkOn[l] = ease(linkOn[l], want, k(6));
      if (Math.abs(linkOn[l] - want) > 0.004) busy = true;
    }
    const kt = k(6.5);
    for (let i = 0; i < count; i++) {
      if (wait[i] > 0 && !still) {
        wait[i] -= dt;
        busy = true;
        continue;
      }
      const dx = tx[i] - px[i];
      const dy = ty[i] - py[i];
      if (dx || dy) {
        if (Math.abs(dx) < 0.02 && Math.abs(dy) < 0.02) {
          px[i] = tx[i];
          py[i] = ty[i];
        } else {
          px[i] += dx * kt;
          py[i] += dy * kt;
          busy = true;
        }
      }
    }

    if (dirty || busy || isMoving) draw(zoomK);
    dirty = false;
    if (isRunning && (isMoving || busy)) raf = requestAnimationFrame(frame);
    else last = 0;
  }

  // where a cluster's centre is this frame, in world units, and how wide it breathes
  const ox = new Float32Array(clusters.length);
  const oy = new Float32Array(clusters.length);
  const scale = new Float32Array(clusters.length);

  function draw(zoomK: number) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const s = cam.s;

    for (let c = 0; c < clusters.length; c++) {
      const ph = c * 1.37;
      const calm = c === zoomK ? 0 : 1;
      ox[c] = clusters[c].x + Math.sin(clock * 0.36 + ph) * 3.2 * calm;
      oy[c] = clusters[c].y + Math.cos(clock * 0.29 + ph * 1.7) * 2.6 * calm;
      const r = smooth(reveal[c]);
      scale[c] = (1 + Math.sin(clock * 0.5 + ph * 2.3) * 0.028 * calm) * spread[c] * (0.6 + 0.4 * r);
    }

    // the lines, under everything
    ctx.lineWidth = 1;
    for (let l = 0; l < links.length; l++) {
      const [a, b] = links[l];
      const on = linkOn[l];
      const show = Math.min(smooth(reveal[a]), smooth(reveal[b]));
      if (show < 0.01) continue;
      ctx.strokeStyle = on > 0.6 ? `rgba(${LINE_ON}, ${show * (0.35 + 0.65 * ((on - 0.6) / 0.4))})` : `rgba(${LINE}, ${show * Math.min(1, on * 2)})`;
      ctx.beginPath();
      ctx.moveTo(ox[a] * s + cam.x, oy[a] * s + cam.y);
      ctx.lineTo(ox[b] * s + cam.x, oy[b] * s + cam.y);
      ctx.stroke();
    }

    for (let pass = 0; pass < 2; pass++) {
      for (let c = 0; c < clusters.length; c++) {
        if ((pass === 1) !== (c === zoomK)) continue;
        drawCluster(c, zoomK);
      }
    }
    drawLabels(zoomK);
  }

  function drawCluster(c: number, zoomK: number) {
    const cl = clusters[c];
    const s = cam.s;
    const w = cl.cw * s;
    const h = cl.ch * s;
    const r = smooth(reveal[c]);
    if (r < 0.01) return;
    const d = dim[c];
    const alpha = r * (1 - (1 - DIM_ALPHA) * d);
    const [sx0, sy0, cols] = cl.data.sprite;
    const sw = cl.cw * SPRITE_OVERVIEW;
    const sh = cl.ch * SPRITE_OVERVIEW;
    const sheet = sheets.get(c);
    const hi = sheet instanceof HTMLImageElement && sharp[c] > 0.01 ? sheet : null;
    const hw = cl.cw * SPRITE_SHEET;
    const hh = cl.ch * SPRITE_SHEET;
    const edge = w > 9;
    const base = first[c];
    let lifted = -1;

    for (let i = 0; i < cl.slots.length; i++) {
      const t = base + i;
      const x = (ox[c] + px[t] * scale[c]) * s + cam.x - w / 2;
      const y = (oy[c] + py[t] * scale[c]) * s + cam.y - h / 2;
      if (x > width || y > height || x + w < 0 || y + h < 0) continue;
      if (c === zoomK && i === hoverT) {
        lifted = i;
        continue;
      }
      tile(c, i, x, y, w, h, alpha, d, sx0, sy0, cols, sw, sh, hi, hw, hh, edge);
    }
    if (lifted >= 0) {
      const t = base + lifted;
      const grow = 1.07;
      const x = (ox[c] + px[t] * scale[c]) * s + cam.x - (w * grow) / 2;
      const y = (oy[c] + py[t] * scale[c]) * s + cam.y - (h * grow) / 2;
      ctx.save();
      ctx.shadowColor = "rgba(29, 29, 27, 0.28)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = "#fff";
      ctx.fillRect(x, y, w * grow, h * grow);
      ctx.restore();
      tile(c, lifted, x, y, w * grow, h * grow, alpha, d, sx0, sy0, cols, sw, sh, hi, hw, hh, false);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 0.5, y - 0.5, w * grow + 1, h * grow + 1);
    }
  }

  function tile(c: number, i: number, x: number, y: number, w: number, h: number, alpha: number, d: number, sx0: number, sy0: number, cols: number, sw: number, sh: number, hi: HTMLImageElement | null, hw: number, hh: number, edge: boolean) {
    if (!overview) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = PLACEHOLDER;
      ctx.fillRect(x, y, w, h);
    } else {
      const sx = sx0 + (i % cols) * sw;
      const sy = sy0 + Math.floor(i / cols) * sh;
      if (d < 0.995) {
        ctx.globalAlpha = alpha * (1 - d);
        ctx.drawImage(overview, sx, sy, sw, sh, x, y, w, h);
        if (hi) {
          const hc = clusters[c].data.sheetCols;
          ctx.globalAlpha = alpha * (1 - d) * sharp[c];
          ctx.drawImage(hi, (i % hc) * hw, Math.floor(i / hc) * hh, hw, hh, x, y, w, h);
        }
      }
      if (d > 0.005 && overviewGrey) {
        ctx.globalAlpha = alpha * d;
        ctx.drawImage(overviewGrey, sx, sy, sw, sh, x, y, w, h);
      }
    }
    if (edge) {
      // white screens on a pale ground need an edge to read as tiles
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "rgba(29, 29, 27, 0.2)";
      ctx.lineWidth = 0.5;
      ctx.strokeRect(x + 0.25, y + 0.25, w - 0.5, h - 0.5);
    }
    ctx.globalAlpha = 1;
  }

  function drawLabels(zoomK: number) {
    const s = cam.s;
    ctx.font = FONT;
    ctx.textBaseline = "alphabetic";
    for (let c = 0; c < clusters.length; c++) {
      const cl = clusters[c];
      const show = c === zoomK ? 1 : labelA[c];
      const a = smooth(reveal[c]) * show * (1 - 0.62 * dim[c]);
      if (a < 0.02) continue;
      const x = (ox[c] + cl.box.x * scale[c]) * s + cam.x;
      const y = (oy[c] + cl.box.y * scale[c]) * s + cam.y - 7;
      if (x > width || y > height + 20 || y < -4) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = data.colors[cl.data.group] ?? INK_2;
      ctx.fillRect(x, y - 7, 6, 6);
      ctx.strokeStyle = "rgba(29, 29, 27, 0.35)";
      ctx.lineWidth = 0.5;
      ctx.strokeRect(x + 0.25, y - 6.75, 5.5, 5.5);
      ctx.fillStyle = INK;
      ctx.fillText(cl.data.label, x + 10, y);
      ctx.fillStyle = INK_2;
      ctx.fillText(String(cl.slots.length), x + 14 + ctx.measureText(cl.data.label).width, y);
      if (state.focus === cl.data.id && c !== zoomK) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 6, y + 3, cl.box.w * scale[c] * s + 12, cl.box.h * scale[c] * s + 12);
      }
    }
    ctx.globalAlpha = 1;
  }

  function kick() {
    dirty = true;
    if (isRunning && !raf) raf = requestAnimationFrame(frame);
  }

  return {
    resize(w, h) {
      width = w;
      height = h;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      cam.set = false;
      kick();
    },
    view(next) {
      state = next;
      kick();
    },
    moving(on) {
      isMoving = on;
      kick();
    },
    running(on) {
      isRunning = on;
      if (on) kick();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
      }
    },
    load() {
      if (overviewAsked) return;
      overviewAsked = true;
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        overviewGrey = grey(image);
        overview = image;
        kick();
      };
      resolve("overview.webp").then((url) => (image.src = url), () => (overviewAsked = false));
    },
    loadSheet(id) {
      const c = index.get(id);
      if (c === undefined || sheets.has(c)) return;
      sheets.set(c, "loading");
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        sheets.set(c, image);
        kick();
      };
      image.onerror = () => sheets.delete(c);
      resolve(`${id}/sheet.webp`).then((url) => (image.src = url), () => sheets.delete(c));
    },
    reshuffle(id) {
      const c = index.get(id);
      if (c === undefined) return;
      const cl = clusters[c];
      seeds[c] += 1;
      const order = permutation(cl.slots.length, seeds[c] + c * 101);
      for (let i = 0; i < cl.slots.length; i++) {
        const slot = cl.slots[order[i]];
        tx[first[c] + i] = slot.x;
        ty[first[c] + i] = slot.y;
        wait[first[c] + i] = i * 0.012;
      }
      kick();
    },
    hit(x, y) {
      const wx = (x - cam.x) / cam.s;
      const wy = (y - cam.y) / cam.s;
      const zoomK = state.zoom ? (index.get(state.zoom) ?? -1) : -1;
      if (zoomK >= 0) {
        const cl = clusters[zoomK];
        for (let i = cl.slots.length - 1; i >= 0; i--) {
          const t = first[zoomK] + i;
          if (Math.abs(wx - (cl.x + px[t])) <= cl.cw / 2 && Math.abs(wy - (cl.y + py[t])) <= cl.ch / 2) return { cluster: cl.data.id, tile: i };
        }
      }
      const pad = 8 / cam.s;
      for (let c = 0; c < clusters.length; c++) {
        const cl = clusters[c];
        const bx = cl.x + cl.box.x - pad;
        const by = cl.y + cl.box.y - pad - 14 / cam.s;
        if (wx >= bx && wx <= bx + cl.box.w + pad * 2 && wy >= by && wy <= by + cl.box.h + pad * 2 + 14 / cam.s) return { cluster: cl.data.id, tile: -1 };
      }
      return { cluster: null, tile: -1 };
    },
    hoverTile(i) {
      if (i === hoverT) return;
      hoverT = i;
      kick();
    },
    hoverCluster(id) {
      const c = id ? (index.get(id) ?? -1) : -1;
      if (c === hoverC) return;
      hoverC = c;
      kick();
    },
    destroy() {
      isRunning = false;
      if (raf) cancelAnimationFrame(raf);
    },
  };
}
