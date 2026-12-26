/**
 * The running stairwell: one WebGL canvas, a spring for every solid, a camera
 * with one vanishing point, and the marker cube that tumbles to whatever is
 * pointed at. It draws only while something is moving.
 */

import { type Lids, type Plan, planWell } from "./well-layout";
import { paintSheet, type Fonts } from "./well-paint";
import { FRAG, LINE_FRAG, LINE_VERT, VERT } from "./well-shaders";
import { buildSolids, STRIDE, type Solids } from "./well-solids";

export interface ScreenRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WellEvents {
  /** Where each landing and key now is on screen, by id. */
  place: (rects: Map<string, ScreenRect>) => void;
  /** The camera has arrived in a room, or back over the stair. `clear` is the landing below the shadow that falls on it. */
  arrive: (room: string | null, clear: ScreenRect | null) => void;
  /** The first picture is up. */
  ready: () => void;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Seconds from the first tread falling to the last. */
const FALL = 1.15;
/** Seconds the ruled lines are up before anything falls. */
const RULE = 0.4;
const DIVE = 0.82;
/** How many solids the shader's table can hold. */
const PARTS = 2048;

interface Camera {
  /** The plan point held at (sx, sy), in cells from the middle of the window. */
  x: number;
  y: number;
  sx: number;
  sy: number;
  /** Depth of the plane that is held, and how large it is shown. */
  z: number;
  scale: number;
  /** How far the eye stands to the side of it, so a solid shows more than its face. */
  lean: number;
}

export class Well {
  plan: Plan;
  private gl: WebGL2RenderingContext;
  private solids: Solids | null = null;
  private sheet = document.createElement("canvas");
  private prog!: WebGLProgram;
  private lineProg!: WebGLProgram;
  private at: Record<string, WebGLUniformLocation | null> = {};
  private vao: WebGLVertexArrayObject | null = null;
  private lineVao: WebGLVertexArrayObject | null = null;
  private lineBuf: WebGLBuffer | null = null;
  private tex: { parts: WebGLTexture | null; ground: WebGLTexture | null; sheet: WebGLTexture | null } = {
    parts: null,
    ground: null,
    sheet: null,
  };
  private W = 1;
  private H = 1;
  private dpr = 1;
  /** Device pixels to a pixel when nothing is in a hurry. */
  private sharp = 1;
  /** Frames in a row that came late. */
  private late = 0;

  private z = new Float32Array(0);
  private v = new Float32Array(0);
  private hot = new Float32Array(0);
  private state = new Float32Array(0);
  private depth = new Float32Array(0);

  private raf = 0;
  private last = 0;
  private born = 0;
  private age = 0;
  private dead = false;
  private shown = false;

  private pointer: { x: number; y: number } | null = null;
  private eye = { x: 0, y: 0, vx: 0, vy: 0 };
  private hotTag = -1;
  private hotKey = -1;
  private pressTag = -1;
  private pressKey = -1;

  private room: number | null = null;
  private dive = 0;
  private diving = 0;
  private wiped = 0;
  private camFrom: Camera | null = null;

  private rects = new Map<string, ScreenRect>();
  private marker = { x: 0, y: 0, z: 0, tag: 0, path: null as null | { pts: { x: number; y: number }[]; len: number; t: number; time: number }, roll: 0, ax: 1, ay: 0 };

  constructor(
    private canvas: HTMLCanvasElement,
    private fonts: Fonts,
    private events: WellEvents,
    private still: boolean,
  ) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("no webgl2");
    // every corner of a face carries the same values, so either convention will do; this one is the fast one on Direct3D
    const first = gl.getExtension("WEBGL_provoking_vertex") as { FIRST_VERTEX_CONVENTION_WEBGL: number; provokingVertexWEBGL(mode: number): void } | null;
    first?.provokingVertexWEBGL(first.FIRST_VERTEX_CONVENTION_WEBGL);
    this.gl = gl;
    this.plan = planWell(1440, 900, { top: 72, bottom: 60 });
    this.compile();
  }

  /* ── setting up ── */

  private compile() {
    const { gl } = this;
    const link = (vs: string, fs: string) => {
      const p = gl.createProgram();
      for (const [type, src] of [
        [gl.VERTEX_SHADER, vs],
        [gl.FRAGMENT_SHADER, fs],
      ] as const) {
        const s = gl.createShader(type);
        if (!s) throw new Error("shader");
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
        gl.attachShader(p, s);
        gl.deleteShader(s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
      return p;
    };
    this.prog = link(VERT, FRAG);
    this.lineProg = link(LINE_VERT, LINE_FRAG);
    for (const n of ["uParts", "uEye", "uWin", "uScale", "uCube", "uRoll", "uSheet", "uGround", "uPlan", "uLook"])
      this.at[n] = gl.getUniformLocation(this.prog, n);
    this.lineVao = gl.createVertexArray();
    this.lineBuf = gl.createBuffer();
    gl.bindVertexArray(this.lineVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    gl.bindVertexArray(null);
    this.tex.parts = this.texture(gl.NEAREST);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, PARTS, 2);
    this.tex.sheet = this.texture(gl.LINEAR_MIPMAP_LINEAR);
  }

  private grain(dpr: number) {
    this.dpr = dpr;
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
  }

  /** A new texture, left bound. */
  private texture(filter: number) {
    const { gl } = this;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /** Fit the stair to the stage. The first call opens it; later ones keep it open. */
  async resize(width: number, height: number, lids: Lids): Promise<void> {
    const { gl } = this;
    this.W = width;
    this.H = height;
    // a sharp picture, within what a small GPU can fill
    const want = Math.min(globalThis.devicePixelRatio || 1, 2);
    this.sharp = Math.min(want, Math.sqrt(2.3e6 / (width * height)));
    this.late = 0;
    this.grain(this.sharp);
    const plan = planWell(width, height, lids);
    const solids = await buildSolids(plan);
    if (this.dead) return;
    this.plan = plan;
    this.solids = solids;
    paintSheet(this.sheet, plan, this.dpr, this.fonts);

    const n = solids.parts.length;
    const opened = this.z.length > 0 && this.age > RULE + FALL;
    this.z = new Float32Array(n);
    this.v = new Float32Array(n);
    this.hot = new Float32Array(n);
    if (n > PARTS) throw new Error(`the stair has ${n} parts; the table holds ${PARTS}`);
    this.state = new Float32Array(PARTS * 8);
    this.depth = new Float32Array(solids.ground.w * solids.ground.h);
    // storage of a fixed size, so each frame only writes into it
    gl.deleteTexture(this.tex.ground);
    this.tex.ground = this.texture(gl.NEAREST);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, solids.ground.w, solids.ground.h);
    if (opened || this.still) {
      this.age = 99;
      solids.parts.forEach((p, i) => (this.z[i] = p.parent < 0 ? p.drop : 0));
    }
    const seat = plan.landings[Math.max(0, this.marker.tag)].seat;
    this.marker = { ...this.marker, ...seat, path: null, roll: 0 };

    if (this.vao) gl.deleteVertexArray(this.vao);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, solids.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE * 4, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, STRIDE * 4, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, solids.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    gl.bindTexture(gl.TEXTURE_2D, this.tex.sheet);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.wake();
  }

  /* ── what the page tells it ── */

  /** The pointer, in pixels from the stage's corner; null when it leaves. */
  point(at: { x: number; y: number } | null) {
    this.pointer = at;
    this.wake();
  }

  /** The landing or key that is pointed at. */
  aim(id: string | null) {
    const tag = id ? this.plan.landings.findIndex((l) => l.id === id) : -1;
    const key = id && tag < 0 ? this.plan.keys.findIndex((k) => k.id === id) : -1;
    if (tag === this.hotTag && key === this.hotKey) return;
    this.hotTag = tag;
    this.hotKey = key;
    if (tag > 0 || key >= 0) this.send(tag > 0 ? tag : 0);
    this.wake();
  }

  press(id: string | null) {
    this.pressTag = id ? this.plan.landings.findIndex((l) => l.id === id) : -1;
    this.pressKey = id ? this.plan.keys.findIndex((k) => k.id === id) : -1;
    this.wake();
  }

  /** Go down to a landing, or come back up. */
  enter(id: string | null) {
    const room = id ? this.plan.landings.findIndex((l) => l.id === id) : -1;
    const next = room > 0 ? room : null;
    if (next === this.room) return;
    this.camFrom = this.camera();
    this.room = next;
    this.dive = this.still ? 1 : 0;
    this.diving = 1;
    if (next !== null) this.send(next);
    this.wake();
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  /* ── the marker ── */

  /** Tumble to a landing, down (or up) the stair past the landings between. */
  private send(tag: number) {
    const { landings } = this.plan;
    const m = this.marker;
    if (m.tag === tag) return;
    const pts = [{ x: m.x, y: m.y }];
    if (tag === 8 || m.tag === 8) pts.push(landings[tag].seat);
    else {
      const by = Math.sign(tag - m.tag);
      for (let i = m.tag + by; i !== tag + by; i += by) pts.push(landings[i].seat);
    }
    let len = 0;
    for (let i = 1; i < pts.length; i += 1) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    m.tag = tag;
    if (this.still || len < 0.01) {
      Object.assign(m, landings[tag].seat, { path: null, roll: 0 });
      return;
    }
    m.path = { pts, len, t: 0, time: clamp((len / this.plan.cols) * 1.1, 0.26, 0.95) };
  }

  /** How far a shadow can fall, in cells. */
  private get reach() {
    return this.plan.portrait ? 1.6 : 2.8;
  }

  private get cube() {
    return this.plan.portrait ? 0.95 : 1.35;
  }

  private walk(dt: number) {
    const m = this.marker;
    const g = this.under(m.x, m.y);
    if (m.path) {
      const p = m.path;
      p.t = Math.min(1, p.t + dt / p.time);
      const e = p.t < 0.5 ? 2 * p.t * p.t : 1 - (-2 * p.t + 2) ** 2 / 2;
      let d = e * p.len;
      let i = 1;
      let seg = 0;
      for (; i < p.pts.length; i += 1) {
        seg = Math.hypot(p.pts[i].x - p.pts[i - 1].x, p.pts[i].y - p.pts[i - 1].y);
        if (d <= seg || i === p.pts.length - 1) break;
        d -= seg;
      }
      const a = p.pts[i - 1];
      const b = p.pts[i];
      const t = seg ? clamp(d / seg, 0, 1) : 1;
      m.x = mix(a.x, b.x, t);
      m.y = mix(a.y, b.y, t);
      m.ax = seg ? (b.x - a.x) / seg : 1;
      m.ay = seg ? (b.y - a.y) / seg : 0;
      m.roll = t * Math.max(1, Math.round(seg / this.cube)) * (Math.PI / 2);
      // it leans on whatever it crosses
      const part = g.part;
      if (part >= 0) this.v[part] += dt * 46;
      if (p.t >= 1) {
        m.path = null;
        m.roll = 0;
        if (part >= 0) this.v[part] += 5;
      }
    }
    const q = m.roll % (Math.PI / 2);
    const half = this.cube * Math.SQRT1_2 * Math.cos(Math.PI / 4 - q);
    const want = g.z - half;
    m.z = this.age > 90 && !m.path && this.still ? want : m.z + (want - m.z) * Math.min(1, dt * 26);
    return Math.abs(want - m.z) > 0.004 || m.path !== null;
  }

  /** The top of whatever is at a point of the plan. */
  private under(x: number, y: number) {
    const g = this.solids?.ground;
    if (!g) return { z: 0, part: -1 };
    const c = clamp(Math.floor((x - g.x) * g.per), 0, g.w - 1);
    const r = clamp(Math.floor((y - g.y) * g.per), 0, g.h - 1);
    const i = r * g.w + c;
    const rel = g.relief[i];
    return rel >= 0 ? { z: this.worldOf(rel) - g.rise[i], part: g.tread[i] } : { z: this.z[g.tread[i]], part: g.tread[i] };
  }

  private worldOf(part: number) {
    const p = this.solids?.parts[part];
    if (!p) return 0;
    return p.parent < 0 ? this.z[part] : this.z[part] + this.z[p.parent];
  }

  /* ── the camera ── */

  private homeCamera(): Camera {
    return { x: this.plan.cols / 2, y: this.plan.rows / 2, sx: 0, sy: 0, z: 0, scale: 1, lean: 0 };
  }

  /** Close over a landing: its figure to one side, its paper clear for the words. */
  private roomCamera(tag: number): Camera {
    const { plan, W, H } = this;
    const l = plan.landings[tag];
    const { ppc } = plan;
    if (plan.portrait) {
      const scale = Math.max((W * 1.06) / (l.w * ppc), (H * 0.27) / (l.fig.size * ppc));
      return { x: l.fig.x, y: l.fig.y, sx: 0, sy: (-0.235 * H) / ppc, z: l.drop, scale, lean: 1 };
    }
    const fig = Math.min(W * 0.34, H * 0.56);
    const left = (0.76 * W + 60) / ((l.fig.x - l.x) * ppc);
    const scale = Math.max(fig / (l.fig.size * ppc), left);
    return { x: l.fig.x, y: l.fig.y, sx: (0.26 * W) / ppc, sy: 0, z: l.drop, scale, lean: 1 };
  }

  private camera(): Camera {
    const to = this.room === null ? this.homeCamera() : this.roomCamera(this.room);
    if (!this.camFrom || this.dive >= 1) return to;
    const t = ease(this.dive);
    const a = this.camFrom;
    return {
      x: mix(a.x, to.x, t),
      y: mix(a.y, to.y, t),
      sx: mix(a.sx, to.sx, t),
      sy: mix(a.sy, to.sy, t),
      z: mix(a.z, to.z, t),
      scale: Math.exp(mix(Math.log(a.scale), Math.log(to.scale), t)),
      lean: mix(a.lean, to.lean, t),
    };
  }

  /** The camera as the shader wants it. The held plane stays put while the eye moves. */
  private lens() {
    const c = this.camera();
    const { far } = this.plan;
    const ex = c.x + (this.eye.x + c.lean * far * 0.27) / c.scale;
    const ey = c.y + (this.eye.y + c.lean * far * 0.22) / c.scale;
    return {
      // hatching keeps its fineness as the eye comes close: twice the lines at each doubling
      fine: 2 ** Math.max(0, Math.round(Math.log2(c.scale))),
      ex,
      ey,
      far,
      cz: c.z + far - far / c.scale,
      wx: c.x * c.scale - ex * (c.scale - 1) - c.sx,
      wy: c.y * c.scale - ey * (c.scale - 1) - c.sy,
    };
  }

  /* ── each frame ── */

  wake() {
    if (this.dead || this.raf || !this.solids) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (this.dead || !this.solids) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    if (!this.born) this.born = now;
    if (this.age < 90) this.age = (now - this.born) / 1000;
    const busy = this.step(dt);
    // on a machine that cannot keep up, move in a coarser picture and settle in the sharp one
    this.late = busy && dt > 0.026 ? this.late + 1 : Math.max(0, this.late - 0.5);
    if (busy && this.late > 8) {
      this.late = 0;
      if (this.dpr > 0.75) this.grain(Math.max(0.75, this.dpr * 0.78));
    } else if (!busy && this.dpr !== this.sharp) this.grain(this.sharp);
    this.draw();
    if (!this.shown) {
      this.shown = true;
      this.events.ready();
    }
    if (busy && !document.hidden) this.raf = requestAnimationFrame(this.frame);
  };

  private step(dt: number): boolean {
    const { plan, still } = this;
    const { parts, ground } = this.solids as Solids;
    const k = plan.portrait ? 0.45 : 1;
    let busy = this.age < RULE + FALL + 0.9;
    const t = this.age - RULE;

    // the eye leans the way the pointer goes
    const px = this.pointer && !still ? clamp((this.pointer.x / this.W) * 2 - 1, -1, 1) : 0;
    const py = this.pointer && !still ? clamp((this.pointer.y / this.H) * 2 - 1, -1, 1) : 0;
    const wantX = px * plan.cols * 0.13;
    const wantY = py * plan.rows * 0.12;
    const soft = 1 - Math.exp(-dt * 5.5);
    this.eye.x += (wantX - this.eye.x) * soft;
    this.eye.y += (wantY - this.eye.y) * soft;
    if (Math.abs(wantX - this.eye.x) + Math.abs(wantY - this.eye.y) > 0.01) busy = true;

    if (this.diving) {
      this.dive = Math.min(1, this.dive + dt / DIVE);
      busy = true;
      if (this.dive >= 1) {
        this.diving = 0;
        this.camFrom = null;
        this.draw();
        const land = this.room === null ? null : plan.landings[this.room];
        const r = land ? this.rects.get(land.id) : undefined;
        const shade = land && r ? (this.reach * 0.6 * r.h) / land.h : 0;
        this.events.arrive(land?.id ?? null, r ? { ...r, y: r.y + shade, h: r.h - shade } : null);
      }
    }
    const wipe = this.room === null ? 0 : 1;
    if (this.wiped !== wipe) {
      this.wiped = still ? wipe : clamp(this.wiped + Math.sign(wipe - this.wiped) * dt * 2.4, 0, 1);
      busy = true;
    }

    // where the pointer is over the plan, at the depth of whatever is under it
    const lens = this.lens();
    let bx = -99;
    let by = -99;
    if (this.pointer && !still && this.room === null) {
      let z = 0;
      for (let i = 0; i < 3; i += 1) {
        const w = (z - lens.cz + lens.far) / lens.far;
        bx = ((this.pointer.x - this.W / 2) / plan.ppc + lens.wx - lens.ex) * w + lens.ex;
        by = ((this.pointer.y - this.H / 2) / plan.ppc + lens.wy - lens.ey) * w + lens.ey;
        z = this.under(bx, by).z;
      }
    }
    const reach = plan.portrait ? 1.6 : 3.1;
    const wave = this.hotTag === 8 && !still;
    if (wave) busy = true;

    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      let to = 0;
      if (p.parent < 0) to = t >= p.turn * FALL ? p.drop : 0;
      if (p.bump && this.room === null) {
        const d = ((p.cx - bx) ** 2 + (p.cy - by) ** 2) / (reach * reach);
        if (d < 6) to -= p.bump * Math.exp(-d);
        if (wave && p.parent < 0 && p.turn >= 0.72) to -= 1.5 * k * Math.max(0, Math.sin(p.turn * 105 - this.last * 0.0062)) ** 3;
      }
      if (p.tag > 0 && p.parent < 0 && this.room === null) {
        if (this.pressTag === p.tag) to += 0.9 * k;
        else if (this.hotTag === p.tag) to -= 1.5 * k;
      }
      if (p.key >= 0) {
        if (this.pressKey === p.key) to += plan.portrait ? 0.35 : 0.62;
        else if (this.hotKey === p.key) to -= 0.35 * k;
      }
      const isHot = p.key >= 0 ? this.hotKey === p.key : p.tag > 0 && this.hotTag === p.tag && this.room === null;
      const h = this.hot[i] + clamp((isHot ? 1 : 0) - this.hot[i], -dt * 5.5, dt * 5.5);
      this.hot[i] = still ? Number(isHot) : h;
      if (h > 0 && h < 1) busy = true;

      if (still) this.z[i] = to;
      else {
        // two small steps keep a stiff spring steady on a slow frame
        for (let s = 0; s < 2; s += 1) {
          const falling = this.age < RULE + FALL + 0.9;
          const stiff = falling ? 120 : 240;
          const damp = falling ? 15 : 21;
          this.v[i] += ((to - this.z[i]) * stiff - this.v[i] * damp) * (dt / 2);
          this.z[i] += this.v[i] * (dt / 2);
        }
        if (Math.abs(to - this.z[i]) > 0.004 || Math.abs(this.v[i]) > 0.02) busy = true;
        else {
          this.z[i] = to;
          this.v[i] = 0;
        }
      }
    }

    if (this.walk(dt)) busy = true;

    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      this.state[i * 4] = this.worldOf(i);
      this.state[i * 4 + 1] = this.hot[i];
      this.state[i * 4 + 2] = this.wiped;
      this.state[i * 4 + 3] = (p.key >= 0 && this.pressKey === p.key) || (p.tag > 0 && this.pressTag === p.tag) ? 1 : 0;
    }
    // a side runs down only until the deepest tread it touches hides the rest
    const { beside } = this.solids as Solids;
    for (let i = 0; i < beside.length; i += 1) {
      let low = this.z[i];
      for (const j of beside[i]) low = Math.max(low, this.z[j]);
      this.state[(PARTS + i) * 4] = low - this.z[i] + 0.25;
    }
    const { tread, relief, rise } = ground;
    for (let i = 0; i < this.depth.length; i += 1) {
      const r = relief[i];
      this.depth[i] = r >= 0 ? this.state[r * 4] - rise[i] : this.state[tread[i] * 4];
    }
    const m = this.marker;
    const half = this.cube / 2;
    const c0 = Math.max(0, Math.round((m.x - half - ground.x) * ground.per));
    const c1 = Math.min(ground.w, Math.round((m.x + half - ground.x) * ground.per));
    const r0 = Math.max(0, Math.round((m.y - half - ground.y) * ground.per));
    const r1 = Math.min(ground.h, Math.round((m.y + half - ground.y) * ground.per));
    for (let r = r0; r < r1; r += 1)
      for (let c = c0; c < c1; c += 1) this.depth[r * ground.w + c] = Math.min(this.depth[r * ground.w + c], m.z - half);
    return busy;
  }

  private draw() {
    const { gl, plan, W, H, dpr } = this;
    const solids = this.solids as Solids;
    const lens = this.lens();
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.06, 0.09, 0.3, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(this.prog);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.parts);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PARTS, 2, gl.RGBA, gl.FLOAT, this.state);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.ground);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, solids.ground.w, solids.ground.h, gl.RED, gl.FLOAT, this.depth);
    gl.uniform1i(this.at.uGround, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.sheet);
    gl.uniform1i(this.at.uSheet, 2);

    gl.uniform4f(this.at.uPlan, plan.cols, plan.rows, solids.ground.per, -solids.ground.x);
    gl.uniform4f(this.at.uLook, Math.max(2, Math.round(plan.ppc / 5)) * lens.fine, plan.floor, dpr, this.reach);

    const m = this.marker;
    gl.uniform1i(this.at.uParts, 0);
    gl.uniform4f(this.at.uEye, lens.ex, lens.ey, lens.far, lens.cz);
    gl.uniform2f(this.at.uWin, lens.wx, lens.wy);
    gl.uniform2f(this.at.uScale, (2 * plan.ppc) / W, (2 * plan.ppc) / H);
    gl.uniform4f(this.at.uCube, m.x, m.y, m.z, this.cube);
    gl.uniformMatrix3fv(this.at.uRoll, false, rollOf(m.ax, m.ay, m.roll % (Math.PI / 2)));
    gl.bindVertexArray(this.vao);
    gl.drawElements(gl.TRIANGLES, solids.indices.length, gl.UNSIGNED_INT, 0);

    /* ── the construction lines ── */
    const lines: number[] = [];
    const rects = new Map<string, ScreenRect>();
    const put = (x: number, y: number, z: number): [number, number] => {
      const w = Math.max(0.02, (z - lens.cz + lens.far) / lens.far);
      return [
        W / 2 + ((x - lens.ex) / w + lens.ex - lens.wx) * plan.ppc,
        H / 2 + ((y - lens.ey) / w + lens.ey - lens.wy) * plan.ppc,
      ];
    };
    const rule = (a: [number, number], b: [number, number], a0: number, a1: number, wide = 1) => {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const l = Math.hypot(dx, dy) || 1;
      const hw = (wide / 2 + 0.75) / 1;
      const nx = (-dy / l) * hw;
      const ny = (dx / l) * hw;
      const clip = (x: number, y: number, side: number, alpha: number) => lines.push((x / W) * 2 - 1, 1 - (y / H) * 2, side, alpha);
      clip(a[0] + nx, a[1] + ny, 1, a0);
      clip(a[0] - nx, a[1] - ny, -1, a0);
      clip(b[0] + nx, b[1] + ny, 1, a1);
      clip(b[0] + nx, b[1] + ny, 1, a1);
      clip(a[0] - nx, a[1] - ny, -1, a0);
      clip(b[0] - nx, b[1] - ny, -1, a1);
    };
    const vanish: [number, number] = [W / 2 + (lens.ex - lens.wx) * plan.ppc, H / 2 + (lens.ey - lens.wy) * plan.ppc];
    const out = 1 - ease(clamp(this.room === null ? 1 - this.dive : this.dive, 0, 1));
    const seen = this.room === null && !this.diving ? 1 : this.room === null ? 1 - out : out;
    // while the stair is being ruled, every line is up; after that only the one pointed at
    const ruling = this.age > 90 ? 0 : clamp(this.age / RULE, 0, 1) * (1 - clamp((this.age - RULE - FALL * 0.7) / 0.7, 0, 1));
    const treadOf = (tag: number) => plan.treads.findIndex((tr) => tr.tag === tag);
    plan.landings.forEach((l, i) => {
      const part = treadOf(i);
      const z = this.z[part];
      const a = put(l.x, l.y, z);
      const b = put(l.x + l.w, l.y + l.h, z);
      rects.set(l.id, { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1] });
      if (i === 0 && !ruling) return;
      const corners: [number, number][] = [a, [b[0], a[1]], b, [a[0], b[1]]];
      const on = Math.max(i === 8 ? this.hot[part] * 0.7 : this.hot[part], ruling) * seen;
      const cross = 0.34 * plan.ppc;
      for (let c = 0; c < 4; c += 1) {
        const p = corners[c];
        if (on > 0.01) {
          const grow = this.age > 90 ? 1 : ease(clamp((this.age - i * 0.02) / RULE, 0, 1));
          const from: [number, number] = [p[0] + (p[0] - vanish[0]) * 0.055, p[1] + (p[1] - vanish[1]) * 0.055];
          // a line that would run back over its own landing stops at the corner
          const inX = c === 0 || c === 3 ? vanish[0] > p[0] : vanish[0] < p[0];
          const inY = c < 2 ? vanish[1] > p[1] : vanish[1] < p[1];
          const far = (inX && inY ? 0 : 0.98) * grow;
          rule(from, p, 0.1 * on, 0.7 * on);
          if (far) rule(p, [mix(p[0], vanish[0], far), mix(p[1], vanish[1], far)], 0.7 * on, 0.12 * on);
        }
        if (seen > 0.01) {
          // a draughtsman's corner: both lines run on a little past it
          const q = corners[(c + 1) % 4];
          const r = corners[(c + 3) % 4];
          const go = (o: [number, number]): [number, number] => {
            const d = Math.hypot(p[0] - o[0], p[1] - o[1]) || 1;
            return [p[0] + ((p[0] - o[0]) / d) * cross, p[1] + ((p[1] - o[1]) / d) * cross];
          };
          rule(p, go(q), 0.7 * seen, 0.05);
          rule(p, go(r), 0.7 * seen, 0.05);
        }
      }
    });
    const board = this.z[treadOf(0)];
    for (const key of plan.keys) {
      const a = put(key.x, key.y, board - 0.6);
      const b = put(key.x + key.w, key.y + key.h, board - 0.6);
      rects.set(key.id, { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1] });
    }
    if (lines.length) {
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.lineProg);
      gl.bindVertexArray(this.lineVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lines), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, lines.length / 4);
    }
    gl.bindVertexArray(null);
    this.rects = rects;
    this.events.place(rects);
  }
}

/** A quarter turn over the leading edge, towards (dx, dy) over the plan. Column-major. */
function rollOf(dx: number, dy: number, angle: number): Float32Array {
  // the axis lies flat, across the way it is going
  const ux = -dy;
  const uy = dx;
  // z points away from the visitor, so rolling forward turns the other way
  const c = Math.cos(angle);
  const s = -Math.sin(angle);
  const t = 1 - c;
  return new Float32Array([t * ux * ux + c, t * ux * uy, -s * uy, t * ux * uy, t * uy * uy + c, s * ux, s * uy, -s * ux, c]);
}
