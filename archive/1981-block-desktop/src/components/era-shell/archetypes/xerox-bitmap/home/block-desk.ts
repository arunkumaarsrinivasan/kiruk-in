/**
 * The running desk: one WebGL canvas, the blocks on it, and the hand that
 * turns it, builds on it and takes it apart. Opening a thing sends its own
 * blocks to the glass to become the window; the hollow outline a Star leaves on
 * its desktop stays where they were. It draws only while something is moving.
 */

import { type Cell, Grid, type Hit, packPieces, schedule, SIDE_BYTES, STRIDE } from "./block-mesh";
import { DESK_VERT, FRAG, PRINT_FRAG, PRINT_VERT, SHADOW_FRAG, TILE_VERT } from "./block-shaders";
import { CORNER, cubeTemplate, MAT, type Mat, SIDES, slopeTemplate } from "./blocks";
import { Builder, limbData, LIMBS } from "./builder";
import { chance, type Desk, type Placed, planDesk } from "./desk";
import { THINGS } from "./things";

export interface ScreenRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Lids {
  top: number;
  bottom: number;
}
export type Edit = [x: number, y: number, z: number, m: Mat];

export interface DeskEvents {
  /** Where each thing now is on screen, by id. */
  place: (rects: Map<string, ScreenRect>) => void;
  /** What the pointer is over: a thing, or nothing that opens. */
  over: (id: string | null) => void;
  /** Where the window for `id` will stand, and when its blocks have all arrived. */
  window: (id: string, rect: ScreenRect, up: boolean) => void;
  /** The visitor's own blocks, after each change. */
  built: (edits: Edit[]) => void;
  /** The first picture is up; the dots are this many pixels. */
  ready: (dot: number) => void;
  /** The desk is finished. */
  done: () => void;
  /** This machine cannot draw it after all. */
  fail: () => void;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const RAD = Math.PI / 180;
const FAR = 170;
const HOLD = 0.62;
const FLIGHT = 0.46;
const SPREAD = 0.42;
const MOST = 500;

const GRAY = [0x17181b, 0x5b5d61, 0x9c9ea0, 0xc4c5c3, 0xf6f6f2];
const BLUE = [0x0d1a66, 0x2536a8, 0x6474d6, 0xb0bbf0, 0xe9edff];
const rgb = (list: number[]) => new Float32Array(list.flatMap((c) => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]));

interface Wall {
  id: string;
  g: number;
  vao: WebGLVertexArrayObject | null;
  buf: WebGLBuffer | null;
  count: number;
  go: number;
  end: number;
  way: 1 | -1;
  told: boolean;
  box: ScreenRect;
}

interface Program {
  p: WebGLProgram;
  parts: WebGLShader[];
  u: (name: string) => WebGLUniformLocation | null;
}

export class BlockDesk {
  desk: Desk;
  private gl: WebGL2RenderingContext;
  private grid: Grid;
  private builder: Builder;
  private progs: Record<"side" | "piece" | "sideHollow" | "pieceHollow" | "sideShadow" | "pieceShadow" | "limb" | "tile" | "print", Program>;
  private forms = new Map<string | null, { buf: WebGLBuffer | null; count: number }>();
  /** The desk's blocks, a run to each way a side can face. */
  private sides: { buf: WebGLBuffer | null; quad: WebGLBuffer | null; runs: { vao: WebGLVertexArrayObject | null; count: number }[] };
  private pieces: { vao: WebGLVertexArrayObject | null; buf: WebGLBuffer | null; verts: number; count: number }[] = [];
  /** Every block is still sent all round, because some are still on their way. */
  private apart = true;
  private limbs: { vao: WebGLVertexArrayObject | null };
  private chips: { vao: WebGLVertexArrayObject | null; buf: WebGLBuffer | null; count: number; until: number };
  private prints: { vao: WebGLVertexArrayObject | null; buf: WebGLBuffer | null; tex: WebGLTexture | null; data: Float32Array; under: { x: number; y: number; z: number }[][] };
  private sun: { tex: WebGLTexture | null; fb: WebGLFramebuffer | null; m: Float32Array; size: number };
  private walls: Wall[] = [];
  private thing = new Float32Array(24 * 4);
  private reach = new Float32Array(24);

  private W = 1;
  private H = 1;
  private lids: Lids = { top: 72, bottom: 60 };
  private dpr = 1;
  private scale = 10;
  private hold = { x: 0, y: 0 };
  private yaw = 0;
  private pitch = 0;
  private yawTo = 0;
  private pitchTo = 0;
  private zoom = 1;
  private zoomTo = 1;
  private pan = { x: 0, y: 0 };
  private lean = { x: 0, y: 0 };
  /** The desk steps aside for an open window. */
  private aside = 0;
  private asideTo = 0;
  private vp = new Float32Array(16);
  private axes = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1] };

  private clock = 0;
  private rate = 1;
  private done = 0;
  private ends: Float32Array;
  private stirred = 0;
  /** How much longer blocks are on the move, and their shadows with them. */
  private shifting = 0;
  private raf = 0;
  private last = 0;
  private dead = false;
  /** The shaders are made: until then nothing is drawn and no time passes. */
  private made = false;
  private shown = false;
  private late = 0;

  private pointer: { x: number; y: number } | null = null;
  private hit: Hit | null = null;
  private lit: string | null = null;
  private hand = [0, 0, 0];
  private press: { hit: Hit; t: number } | null = null;
  private open: string | null = null;
  /** The block the visitor builds with. */
  stuff: Mat = MAT.paper;

  constructor(
    private canvas: HTMLCanvasElement,
    private face: string,
    /** Numbers are set in this one: the pixel face's 2, 5 and 8 cannot be told apart. */
    private figures: string,
    private events: DeskEvents,
    private still: boolean,
    kind: "wide" | "tall",
    mine: Edit[],
    brisk: boolean,
  ) {
    const gl = canvas.getContext("webgl2", { antialias: (globalThis.devicePixelRatio || 1) < 1.5, alpha: true, powerPreference: "high-performance" });
    if (!gl) throw new Error("no webgl2");
    this.gl = gl;
    this.desk = planDesk(kind);
    this.yaw = this.yawTo = this.desk.yaw;
    this.pitch = this.pitchTo = this.desk.pitch;
    this.grid = new Grid(this.desk.w, this.desk.d);
    const plan = schedule(this.desk, chance);
    for (const c of plan.cells) this.grid.set(c);
    this.ends = plan.ends;
    this.done = plan.done;
    for (const [x, y, z, m] of mine.slice(0, MOST)) {
      if (!this.grid.get(x, y, z) && this.grid.inside(x, y, z))
        this.grid.set({ x, y, z, m, g: 0, slope: null, tall: 1, own: true, at: this.done - 0.3 + chance(x, z, y) * 0.5, from: [0, 12, 0] });
    }
    if (still) this.clock = this.done + 9;
    if (brisk) this.rate = 1.9;

    this.builder = new Builder(this.grid, this.desk.things, (cell, from) => {
      this.grid.set({ ...cell, at: this.clock, from });
      this.shift(1);
      this.repack();
    });

    // all handed over at once and asked about later, so that they are made side by side
    const prog = (vs: string, fs: string, define = ""): Program => {
      const p = gl.createProgram();
      const cut = (src: string) => src.replace("precision highp int;", `precision highp int;\n${define}`);
      const parts = ([gl.VERTEX_SHADER, gl.FRAGMENT_SHADER] as const).map((type) => {
        const part = gl.createShader(type);
        if (!part) throw new Error("shader");
        gl.shaderSource(part, cut(type === gl.VERTEX_SHADER ? vs : fs));
        gl.compileShader(part);
        gl.attachShader(p, part);
        return part;
      });
      gl.linkProgram(p);
      const found = new Map<string, WebGLUniformLocation | null>();
      return {
        p,
        parts,
        u: (name) => {
          if (!found.has(name)) found.set(name, gl.getUniformLocation(p, name));
          return found.get(name) ?? null;
        },
      };
    };
    this.progs = {
      side: prog(DESK_VERT, FRAG, "#define SIDEWAYS"),
      piece: prog(DESK_VERT, FRAG),
      sideHollow: prog(DESK_VERT, FRAG, "#define SIDEWAYS\n#define HOLLOW"),
      pieceHollow: prog(DESK_VERT, FRAG, "#define HOLLOW"),
      sideShadow: prog(DESK_VERT, SHADOW_FRAG, "#define SIDEWAYS\n#define SHADOW"),
      pieceShadow: prog(DESK_VERT, SHADOW_FRAG, "#define SHADOW"),
      limb: prog(DESK_VERT, FRAG, "#define LIMB"),
      tile: prog(TILE_VERT, FRAG),
      print: prog(PRINT_VERT, PRINT_FRAG),
    };

    this.sides = { buf: gl.createBuffer(), quad: gl.createBuffer(), runs: [] };
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sides.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), gl.STATIC_DRAW);
    const limbBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, limbBuf);
    gl.bufferData(gl.ARRAY_BUFFER, limbData(), gl.STATIC_DRAW);
    this.limbs = { vao: this.cubes(limbBuf, 0) };
    const chipBuf = gl.createBuffer();
    this.chips = { buf: chipBuf, vao: this.cubes(chipBuf, 0), count: 0, until: 0 };
    this.prints = this.paintPrints();
    this.sun = this.raiseSun();
    this.repack();
  }

  /** Whether the shaders the first picture needs are there. The rest may still be coming. */
  private ask(): boolean {
    const { gl } = this;
    const { side, piece, sideShadow, pieceShadow, print } = this.progs;
    const first = [side, piece, sideShadow, pieceShadow, print];
    const ext = gl.getExtension("KHR_parallel_shader_compile");
    if (ext && first.some((p) => !gl.getProgramParameter(p.p, ext.COMPLETION_STATUS_KHR))) return false;
    for (const p of first)
      if (!gl.getProgramParameter(p.p, gl.LINK_STATUS)) {
        this.dead = true;
        console.error("1981 desk:", gl.getProgramInfoLog(p.p), ...p.parts.map((q) => gl.getShaderInfoLog(q)));
        this.events.fail();
        return false;
      }
    this.made = true;
    return true;
  }

  /* ── the buffers ── */

  private form(slope: string | null) {
    const had = this.forms.get(slope);
    if (had) return had;
    const { gl } = this;
    const data = slope ? slopeTemplate(slope) : cubeTemplate();
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const made = { buf, count: data.length / CORNER };
    this.forms.set(slope, made);
    return made;
  }

  private corners(slope: string | null) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.form(slope).buf);
    const s = CORNER * 4;
    [
      [0, 3, 0],
      [1, 3, 12],
      [2, 3, 24],
      [3, 1, 36],
    ].forEach(([at, n, o]) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, n, gl.FLOAT, false, s, o);
    });
  }

  private cubes(buf: WebGLBuffer | null, first: number, slope: string | null = null) {
    const { gl } = this;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    this.corners(slope);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const o = first * STRIDE;
    [
      [4, 3, 0],
      [5, 3, 12],
      [6, 4, 24],
    ].forEach(([at, n, off]) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, n, gl.FLOAT, false, STRIDE, o + off);
      gl.vertexAttribDivisor(at, 1);
    });
    gl.enableVertexAttribArray(7);
    gl.vertexAttribIPointer(7, 4, gl.UNSIGNED_INT, STRIDE, o + 40);
    gl.vertexAttribDivisor(7, 1);
    gl.bindVertexArray(null);
    return vao;
  }

  /** The desk has changed: what can be seen of it is gathered again. */
  private repack() {
    const { gl } = this;
    this.apart = this.clock < this.done;
    const { sides, runs, pieces } = this.grid.pack(this.apart);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sides.buf);
    gl.bufferData(gl.ARRAY_BUFFER, sides, gl.DYNAMIC_DRAW);
    for (const r of this.sides.runs) gl.deleteVertexArray(r.vao);
    this.sides.runs = runs.map((r) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.sides.quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.sides.buf);
      const o = r.first * SIDE_BYTES;
      for (const [at, off] of [
        [4, 0],
        [6, 16],
      ]) {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, 4, gl.FLOAT, false, SIDE_BYTES, o + off);
        gl.vertexAttribDivisor(at, 1);
      }
      gl.enableVertexAttribArray(7);
      gl.vertexAttribIPointer(7, 2, gl.UNSIGNED_INT, SIDE_BYTES, o + 32);
      gl.vertexAttribDivisor(7, 1);
      return { vao, count: r.count };
    });
    for (const p of this.pieces) {
      gl.deleteVertexArray(p.vao);
      gl.deleteBuffer(p.buf);
    }
    this.pieces = [...pieces].map(([slope, list]) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, packPieces(list), gl.STATIC_DRAW);
      return { buf, vao: this.cubes(buf, 0, slope), verts: this.form(slope).count, count: list.length };
    });
    // a name whose blocks are gone is not left hanging in the air
    const { data: print, under, buf } = this.prints;
    under.forEach((cells, i) => {
      const whole = cells.every((c) => this.grid.get(c.x, c.y, c.z));
      for (let v = 0; v < 6; v++) print[(i * 6 + v) * 9 + 8] = whole ? 1 + [0, 1, 1, 0, 1, 0][v] : 0;
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, print, gl.DYNAMIC_DRAW);
  }

  /** The names on the things, set once on a sheet. */
  private paintPrints() {
    const { gl } = this;
    const PX = 40;
    const sheet = document.createElement("canvas");
    sheet.width = 2048;
    sheet.height = 1024;
    const c = sheet.getContext("2d");
    const verts: number[] = [];
    const under: { x: number; y: number; z: number }[][] = [];
    const grow = this.desk.kind === "tall" ? 1.28 : 1;
    let sx = 4;
    let sy = 4;
    let row = 0;
    if (c) {
      c.lineWidth = PX * 0.2;
      c.textBaseline = "alphabetic";
      for (const t of this.desk.things) {
        for (const p of THINGS[t.id].print) {
          const w = Math.ceil(p.w * PX);
          const h = Math.ceil(p.h * PX);
          if (sx + w + 8 > sheet.width) {
            sx = 4;
            sy += row + 8;
            row = 0;
          }
          c.save();
          c.translate(sx, sy);
          if (p.draw === "envelope") {
            c.beginPath();
            c.moveTo(0, 2);
            c.lineTo(w / 2, h * 0.56);
            c.lineTo(w, 2);
            c.stroke();
          } else if (p.draw) {
            const u = w / 8;
            c.fillRect(0, h - 2 * u, w, 2 * u);
            c.fillRect(0, h - 4 * u, 1.4 * u, 4 * u);
            c.fillRect(w - 1.4 * u, h - 4 * u, 1.4 * u, 4 * u);
            c.fillRect(3.2 * u, 0, 1.6 * u, 4.4 * u);
            const tip = p.draw === "in" ? 4.6 : 0;
            const by = p.draw === "in" ? -1 : 1;
            for (let i = 0; i < 3; i++) c.fillRect((4 - 0.8 - i) * u, (tip + by * i) * u, (1.6 + 2 * i) * u, u);
          } else {
            let size = p.size * grow * PX;
            let lines: string[] = [];
            // a line is set in runs: words in one face, numbers in the other
            const set = (line: string, y: number | null) => {
              let x = 0;
              for (const run of line.split(/(\d+)/)) {
                c.font = `600 ${size}px ${/^\d/.test(run) ? this.figures : this.face}`;
                if (y !== null) c.fillText(run, x, y);
                x += c.measureText(run).width;
              }
              return x;
            };
            for (;;) {
              lines = [];
              for (const word of p.text.split(" ")) {
                const joined = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
                if (lines.length && set(joined, null) <= w) lines[lines.length - 1] = joined;
                else lines.push(word);
              }
              const wide = Math.max(...lines.map((l) => set(l, null)));
              if ((wide <= w && lines.length * size * 0.95 <= h) || size < 10) break;
              size *= 0.95;
            }
            const top = h > size * 2.4 && lines.length < 3 ? 0 : (h - lines.length * size * 0.95) / 2;
            lines.forEach((l, i) => set(l, top + size * (0.78 + i * 0.95)));
          }
          c.restore();
          const x0 = t.x + p.x;
          const y0 = t.y + p.y;
          const z = t.z + p.z + 0.03;
          const at = this.ends[t.g] - 0.25;
          const quad = [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 0],
            [1, 1],
            [0, 1],
          ];
          for (const [a, b] of quad)
            verts.push(x0 + a * p.w, y0 + b * p.h, z, (sx + a * w) / sheet.width, (sy + (1 - b) * h) / sheet.height, t.g, p.light ? 1 : 0, at, 1 + a);
          const cells: { x: number; y: number; z: number }[] = [];
          for (let x = Math.floor(x0); x < x0 + p.w; x++)
            for (let y = Math.floor(y0); y < y0 + p.h; y++) if (this.grid.get(x, y, t.z + p.z - 1)?.g === t.g) cells.push({ x, y, z: t.z + p.z - 1 });
          under.push(cells);
          sx += w + 8;
          row = Math.max(row, h);
        }
      }
    }
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const buf = gl.createBuffer();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    [
      [0, 3, 0],
      [1, 2, 12],
      [2, 4, 20],
    ].forEach(([at, n, o]) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, n, gl.FLOAT, false, 36, o);
    });
    gl.bindVertexArray(null);
    return { vao, buf, tex, data: new Float32Array(verts), under };
  }

  private raiseSun() {
    const { gl, desk } = this;
    const size = 2048;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // from the upper left, a little in front
    const f = [-0.62, 0.9, 0.42];
    const len = Math.hypot(f[0], f[1], f[2]);
    const F = f.map((v) => v / len);
    const R = [F[2], 0, -F[0]];
    const rl = Math.hypot(R[0], R[2]);
    R[0] /= rl;
    R[2] /= rl;
    const U = [F[1] * R[2] - F[2] * R[1], F[2] * R[0] - F[0] * R[2], F[0] * R[1] - F[1] * R[0]];
    const c = [desk.w / 2, 4, desk.d / 2];
    const half = Math.hypot(desk.w, desk.d) / 2 + 5;
    return { tex, fb, size, m: this.matrix(R, U, F, c, 1 / half, 1 / half, 0, 0, half * 2.2) };
  }

  private matrix(r: number[], u: number[], f: number[], c: number[], sx: number, sy: number, ox: number, oy: number, far: number) {
    const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const m = new Float32Array(16);
    for (let i = 0; i < 3; i++) {
      m[i * 4] = r[i] * sx;
      m[i * 4 + 1] = u[i] * sy;
      m[i * 4 + 2] = -f[i] / far;
    }
    m[12] = -dot(r, c) * sx + ox;
    m[13] = -dot(u, c) * sy + oy;
    m[14] = dot(f, c) / far;
    m[15] = 1;
    return m;
  }

  /* ── the view ── */

  private middle() {
    return [this.desk.w / 2, 2, this.desk.d / 2];
  }

  private basis(yaw: number, pitch: number) {
    const [cy, sy, cp, sp] = [Math.cos(yaw * RAD), Math.sin(yaw * RAD), Math.cos(pitch * RAD), Math.sin(pitch * RAD)];
    return { r: [cy, 0, -sy], u: [-sy * sp, cp, -cy * sp], f: [sy * cp, sp, cy * cp] };
  }

  resize(W: number, H: number, lids: Lids) {
    this.W = W;
    this.H = H;
    this.lids = lids;
    this.dpr = Math.min(globalThis.devicePixelRatio || 1, 1.75);
    const small = W < 700;
    const box = { l: small ? 8 : 26, r: small ? 8 : 26, t: lids.top + (small ? 54 : 38), b: lids.bottom + (small ? 66 : 62) };
    // as large as lets everything on it be seen
    const { r, u } = this.basis(this.desk.yaw, this.desk.pitch);
    const c = this.middle();
    let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9];
    for (const t of [...this.desk.things, ...this.desk.name]) {
      for (let i = 0; i < 8; i++) {
        const p = [t.x + (i & 1 ? t.w : 0) - c[0], t.y + (i & 2 ? t.h : 0) - c[1], t.z + (i & 4 ? t.d : 0) - c[2]];
        const x = p[0] * r[0] + p[2] * r[2];
        const y = p[0] * u[0] + p[1] * u[1] + p[2] * u[2];
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    }
    this.scale = Math.min((W - box.l - box.r) / (x1 - x0), (H - box.t - box.b) / (y1 - y0));
    this.hold = {
      x: (box.l + W - box.r) / 2 - ((x0 + x1) / 2) * this.scale,
      y: (box.t + H - box.b) / 2 + ((y0 + y1) / 2) * this.scale,
    };
    this.canvas.width = Math.round(W * this.dpr);
    this.canvas.height = Math.round(H * this.dpr);
    if (this.open) {
      // the window is laid again for the new glass
      const id = this.open;
      for (const w of this.walls) this.drop(w);
      this.walls = [];
      this.raise(id, true);
    }
    this.stir(0.2);
  }

  private get dots() {
    return clamp(Math.round((this.scale * this.dpr) / 3.1), 3, 8);
  }

  private see() {
    const { r, u, f } = this.basis(this.yaw + this.lean.x, this.pitch + this.lean.y);
    this.axes = { r, u, f };
    const S = this.scale * this.zoom;
    const x = this.hold.x + this.pan.x + this.aside;
    const y = this.hold.y + this.pan.y;
    this.vp = this.matrix(r, u, f, this.middle(), (S * 2) / this.W, (S * 2) / this.H, (x / this.W) * 2 - 1, 1 - (y / this.H) * 2, FAR);
  }

  private project(x: number, y: number, z: number) {
    const m = this.vp;
    return {
      x: ((m[0] * x + m[4] * y + m[8] * z + m[12] + 1) / 2) * this.W,
      y: ((1 - (m[1] * x + m[5] * y + m[9] * z + m[13])) / 2) * this.H,
    };
  }

  private rect(t: Placed): ScreenRect {
    let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9];
    for (let i = 0; i < 8; i++) {
      const p = this.project(t.x + (i & 1 ? t.w : 0), t.y + (i & 2 ? t.h : 0), t.z + (i & 4 ? t.d : 0));
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y);
      y1 = Math.max(y1, p.y);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  private cast(x: number, y: number): Hit | null {
    const S = this.scale * this.zoom;
    const { r, u, f } = this.axes;
    const c = this.middle();
    const a = (x - this.hold.x - this.pan.x - this.aside) / S;
    const b = -(y - this.hold.y - this.pan.y) / S;
    const o = [0, 1, 2].map((i) => c[i] + r[i] * a + u[i] * b + f[i] * 110);
    return this.grid.cast(o, f.map((v) => -v));
  }

  /* ── the hand ── */

  private named(g: number) {
    return this.desk.things.find((t) => t.g === g) ?? null;
  }

  /** Points at a thing, by pointer or by keyboard. */
  aim(id: string | null, at?: Hit | null) {
    if (this.lit === id) return;
    this.lit = id;
    const t = this.desk.things.find((n) => n.id === id);
    if (t && id !== this.open) {
      this.hand = at ? [at.x, at.y, at.z] : [t.x + t.w / 2, t.y, t.z + t.d];
      if (!this.still) this.thing[t.g * 4] = this.clock;
    }
    this.events.over(id);
    this.shift(0.8);
  }

  point(at: { x: number; y: number } | null) {
    this.pointer = at;
    this.look();
    this.stir(0.1);
  }

  /** Works out again what is under the pointer. */
  private look() {
    const hit = this.pointer && !this.open ? this.cast(this.pointer.x, this.pointer.y) : null;
    this.hit = hit;
    this.builder.watch(hit ? { x: hit.x, z: hit.z } : null);
    const t = hit && this.clock > this.ends[hit.cell.g] ? this.named(hit.cell.g) : null;
    if (this.pointer) this.aim(t?.id ?? null, hit);
  }

  /** A press begins: held, it breaks what is under it. */
  down() {
    this.press = this.hit && !this.open ? { hit: this.hit, t: 0 } : null;
    this.stir(1.2);
  }

  /** A press ends. True if it was held long enough to have broken something. */
  up(): boolean {
    const held = this.press === null || this.press.t >= HOLD;
    this.press = null;
    this.stir(0.2);
    return held;
  }

  cancel() {
    this.press = null;
  }

  /** Sets a block against the side under the pointer. */
  build(): boolean {
    const h = this.hit;
    if (!h || this.open || this.named(h.cell.g)) return false;
    const n = SIDES[h.side].n;
    const [x, y, z] = [h.x + n[0], h.y + n[1], h.z + n[2]];
    if (this.grid.get(x, y, z) || this.mine().length >= MOST) return false;
    if (!this.grid.set({ x, y, z, m: this.stuff, g: 0, slope: null, tall: 1, own: true, at: this.clock - (this.still ? 9 : 0.12), from: [0, 5, 0] })) return false;
    this.repack();
    this.look();
    this.events.built(this.mine());
    this.shift(1);
    return true;
  }

  private smash(h: Hit) {
    const cell = this.grid.drop(h.x, h.y, h.z);
    if (!cell) return;
    // eight chips and the block is gone
    const data = new ArrayBuffer(STRIDE * 12);
    const f = new Float32Array(data);
    const u = new Uint32Array(data);
    for (let i = 0; i < 12; i++) {
      const o = i * 14;
      const a = Math.random() * Math.PI * 2;
      f.set([h.x + 0.2 + Math.random() * 0.5, h.y + 0.2 + Math.random() * 0.5, h.z + 0.2 + Math.random() * 0.5, 0.3, 0.3, 0.3], o);
      f.set([Math.cos(a) * 3, 4 + Math.random() * 4, Math.sin(a) * 3, this.clock], o + 6);
      u[o + 10] = cell.m | ((cell.own ? 1 : 0) << 16) | (1 << 17);
    }
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.chips.buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    this.chips.count = this.still ? 0 : 12;
    this.chips.until = this.clock + 0.75;
    if (cell.own) this.events.built(this.mine());
    else if (this.still) this.grid.set({ ...cell, at: 0 });
    else this.builder.mend(cell);
    this.repack();
    this.look();
    this.shift(1.2);
  }

  private mine(): Edit[] {
    const out: Edit[] = [];
    const P = 10;
    for (let z = -P; z < this.desk.d + P; z++)
      for (let x = -P; x < this.desk.w + P; x++)
        for (let y = -4; y < 34; y++) {
          const c = this.grid.get(x, y, z);
          if (c?.own) out.push([x, y, z, c.m]);
        }
    return out;
  }

  /** Takes up every block the visitor has set. */
  clear() {
    for (const [x, y, z] of this.mine()) this.grid.drop(x, y, z);
    this.repack();
    this.events.built([]);
    this.shift(1);
  }

  turn(dx: number, dy: number) {
    this.press = null;
    this.yawTo = clamp(this.yawTo - dx * 0.28, this.desk.yaw - 75, this.desk.yaw + 60);
    this.pitchTo = clamp(this.pitchTo + dy * 0.2, 14, 72);
    this.stir(0.5);
  }

  /** Nearer or further, about a point on the glass. */
  near(by: number, x: number, y: number) {
    const was = this.zoomTo;
    this.zoomTo = clamp(this.zoomTo * by, 1, 3.2);
    const k = this.zoomTo / was;
    const cx = this.hold.x + this.pan.x;
    const cy = this.hold.y + this.pan.y;
    this.zoom = this.zoomTo;
    this.pan.x = (cx - x) * k + x - this.hold.x;
    this.pan.y = (cy - y) * k + y - this.hold.y;
    if (this.zoomTo === 1) this.pan = { x: 0, y: 0 };
    this.stir(0.4);
  }

  /** The desk as it was first held. */
  level() {
    this.yawTo = this.desk.yaw;
    this.pitchTo = this.desk.pitch;
    this.zoom = this.zoomTo = 1;
    this.pan = { x: 0, y: 0 };
    this.stir(1);
  }

  /** Someone is in a hurry: the building goes faster. */
  hurry() {
    if (this.clock < this.done) this.rate = 5;
    this.wake();
  }

  /* ── windows ── */

  enter(id: string | null) {
    if (id === this.open) return;
    this.press = null;
    this.asideTo = 0;
    for (const w of this.walls) if (w.way > 0) w.way = -1;
    this.open = id;
    if (id) {
      this.hurry();
      this.raise(id, this.still);
    }
    this.lit = null;
    this.look();
    this.shift(1.4);
  }

  /** Where a window stands: beside the thing it came out of, where there is room. */
  private frame(t: Placed): ScreenRect {
    const { W, H, lids } = this;
    const small = W < 900;
    const w = small ? W - 24 : clamp(W * 0.58, 600, 860);
    const top = lids.top + (small ? 10 : 22);
    const h = Math.min(H - lids.bottom - (small ? 14 : 26) - top, small ? 2000 : 720);
    const mid = this.rect(t);
    const x = small ? 12 : mid.x + mid.w / 2 < W / 2 ? W - w - Math.max(34, W * 0.045) : Math.max(26, W * 0.04);
    return { x: Math.round(x), y: Math.round(top), w: Math.round(w), h: Math.round(h) };
  }

  private raise(id: string, now: boolean) {
    const { gl } = this;
    const t = this.desk.things.find((n) => n.id === id);
    if (!t) return;
    // measured from where the desk stands when it has not moved over
    const { aside } = this;
    this.aside = 0;
    this.see();
    const box = this.frame(t);
    const spot = this.rect(t);
    const free = box.x > this.W - box.x - box.w ? box.x / 2 : (box.x + box.w + this.W) / 2;
    this.asideTo = this.W < 900 ? 0 : free - spot.x - spot.w / 2;
    this.aside = now ? this.asideTo : aside;
    this.see();
    const from: Cell[] = [];
    for (let y = t.y; y < t.y + t.h + 8; y++)
      for (let x = t.x - 2; x < t.x + t.w; x++)
        for (let z = t.z; z < t.z + t.d; z++) {
          const c = this.grid.get(x, y, z);
          if (c && c.g === t.g && !this.grid.get(x, y, z + 1)) from.push(c);
        }
    if (!from.length) return;
    const head = 40;
    const tiles: number[] = [];
    const src = this.rect(t);
    const cx = src.x + src.w / 2;
    const cy = src.y + src.h / 2;
    const far = Math.hypot(this.W, this.H);
    let i = 0;
    const lay = (x: number, y: number, w: number, h: number, m: number, edges: number) => {
      const c = from[(i * 7) % from.length];
      const delay = clamp(Math.hypot(x + w / 2 - cx, y + h / 2 - cy) / far, 0, 1) * (SPREAD - 0.08) + chance(i, 3) * 0.08;
      // each reaches a hair under the next, or the glass shows through between them
      tiles.push(c.x, c.y, c.z, box.x + x, box.y + y, w + (edges & 2 ? 0 : 0.8), h + (edges & 4 && m === MAT.paper ? 0 : 0.8), delay, 13, m, edges);
      i++;
    };
    const across = Math.max(4, Math.round(box.w / head));
    for (let k = 0; k < across; k++) {
      const a = Math.round((k * box.w) / across);
      const b = Math.round(((k + 1) * box.w) / across);
      lay(a, 0, b - a, head, MAT.gray, 12 | (k ? 0 : 1) | (k === across - 1 ? 2 : 0));
    }
    const size = box.w < 500 ? 64 : 82;
    const cols = Math.round(box.w / size);
    const rows = Math.max(2, Math.round((box.h - head) / size));
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < cols; k++) {
        const a = Math.round((k * box.w) / cols);
        const b = Math.round(((k + 1) * box.w) / cols);
        const p = head + Math.round((r * (box.h - head)) / rows);
        const q = head + Math.round(((r + 1) * (box.h - head)) / rows);
        lay(a, p, b - a, q - p, MAT.paper, (k ? 0 : 1) | (k === cols - 1 ? 2 : 0) | (r === rows - 1 ? 4 : 0));
      }
    const data = new Float32Array(tiles);
    const buf = gl.createBuffer();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    this.corners(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    [
      [4, 3, 0],
      [5, 4, 12],
      [6, 4, 28],
    ].forEach(([at, n, o]) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, n, gl.FLOAT, false, 44, o);
      gl.vertexAttribDivisor(at, 1);
    });
    gl.bindVertexArray(null);
    const end = SPREAD + FLIGHT;
    this.walls.push({ id, g: t.g, vao, buf, count: data.length / 11, go: now ? end : 0, end, way: 1, told: false, box });
    this.events.window(id, box, false);
  }

  private drop(w: Wall) {
    this.gl.deleteVertexArray(w.vao);
    this.gl.deleteBuffer(w.buf);
  }

  /* ── time ── */

  /** Keeps the picture running for at least this long. */
  private stir(s: number) {
    this.stirred = Math.max(this.stirred, s);
    this.wake();
  }

  /** The same, for when blocks move and not only the eye. */
  private shift(s: number) {
    this.shifting = Math.max(this.shifting, s);
    this.stir(s);
  }

  wake() {
    if (this.dead || this.raf || document.hidden) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (ms: number) => {
    this.raf = 0;
    if (this.dead) return;
    if (!this.made && !this.ask()) {
      if (!this.dead) this.raf = requestAnimationFrame(this.tick);
      return;
    }
    const gap = this.last ? (ms - this.last) / 1000 : 1 / 60;
    this.last = ms;
    const dt = Math.min(gap, 0.05);
    const building = this.clock < this.done;
    this.clock += dt * (building ? this.rate : 1);
    this.stirred = Math.max(0, this.stirred - dt);
    this.shifting = Math.max(0, this.shifting - dt);
    if (this.apart && this.clock >= this.done) this.repack();
    if (building) {
      // whoever builds it is the first thing on it
      const b = this.builder;
      b.making = b.shown = this.clock > 0.3;
      b.air = 26 * Math.max(0, 1 - ((this.clock - 0.3) / 0.42) ** 2);
      if (b.air > 0) b.pose();
    }
    if (building && this.clock >= this.done) {
      this.rate = 1;
      this.builder.making = false;
      this.builder.air = 0;
      this.events.done();
      this.stir(0.6);
    }
    if (this.still) this.builder.shown = true;

    /* the hand turns it; the head leans with the pointer */
    const near = 1 - Math.exp(-dt * 11);
    const px = this.pointer && !this.still && !this.open ? (this.pointer.x / this.W) * 2 - 1 : 0;
    const py = this.pointer && !this.still && !this.open ? (this.pointer.y / this.H) * 2 - 1 : 0;
    this.yaw += (this.yawTo - this.yaw) * near;
    this.pitch += (this.pitchTo - this.pitch) * near;
    this.aside += (this.asideTo - this.aside) * (this.still ? 1 : near * 0.7);
    this.lean.x += (px * 2.6 - this.lean.x) * near * 0.6;
    this.lean.y += (-py * 1.6 - this.lean.y) * near * 0.6;
    const settling =
      Math.abs(this.yawTo - this.yaw) + Math.abs(this.pitchTo - this.pitch) + Math.abs(px * 2.6 - this.lean.x) + Math.abs(-py * 1.6 - this.lean.y) + Math.abs(this.asideTo - this.aside) * 0.04 > 0.01;

    /* a hold becomes a break */
    if (this.press) {
      this.press.t += dt;
      if (this.press.t >= HOLD) {
        const { hit } = this.press;
        this.press.t = HOLD;
        if (this.grid.get(hit.x, hit.y, hit.z)) this.smash(hit);
      }
    }

    /* what is pointed at turns to its negative, from the pointer out */
    let turning = false;
    for (const t of this.desk.things) {
      const to = t.id === this.lit && !this.open ? 26 : 0;
      const was = this.reach[t.g];
      const by = (this.still ? 999 : 70) * dt;
      const now = to > was ? Math.min(to, was + by) : Math.max(to, was - by * 1.4);
      this.reach[t.g] = now;
      this.thing[t.g * 4 + 1] = now;
      turning ||= now !== was;
    }

    /* windows going up and coming down */
    let flying = false;
    for (const w of this.walls) {
      const was = w.go;
      w.go = clamp(w.go + dt * w.way * (w.way < 0 ? 1.35 : 1), 0, w.end);
      if (w.go !== was) flying = true;
      this.thing[w.g * 4 + 2] = clamp(w.go / SPREAD, 0, 1);
      if (w.way > 0 && w.go >= w.end && !w.told) {
        w.told = true;
        this.events.window(w.id, w.box, true);
      }
    }
    for (const w of this.walls.filter((v) => v.way < 0 && v.go <= 0)) {
      this.thing[w.g * 4 + 2] = 0;
      if (!this.still) this.thing[w.g * 4] = this.clock;
      this.drop(w);
      this.shift(0.7);
    }
    this.walls = this.walls.filter((v) => v.way > 0 || v.go > 0);

    const stepped = !this.still && this.builder.live(gap);
    const busy = this.clock < this.done || this.stirred > 0 || settling || turning || flying || this.press !== null || this.clock < this.chips.until;
    if (busy || stepped) this.draw(!this.shown || this.clock < this.done + 0.8 || this.shifting > 0 || flying);

    /* a machine that cannot keep up gets a coarser picture, not a slower one */
    if (busy && gap > 0.026 && gap < 0.12) this.late++;
    else if (this.late > 0) this.late -= 0.5;
    if (this.late > 26 && this.dpr > 0.75 && this.clock > this.done) {
      this.late = 0;
      this.dpr = Math.max(0.75, this.dpr * 0.82);
      this.canvas.width = Math.round(this.W * this.dpr);
      this.canvas.height = Math.round(this.H * this.dpr);
      this.stir(0.2);
    }
    if (!this.dead && !document.hidden && (busy || this.builder.shown) && !(this.still && !busy)) this.raf = requestAnimationFrame(this.tick);
  };

  private draw(shadows: boolean) {
    const { gl } = this;
    this.see();
    const { side, piece, sideHollow, pieceHollow, sideShadow, pieceShadow, limb, tile, print } = this.progs;
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    const thing = (p: Program) => {
      gl.uniform1f(p.u("u_now"), this.clock);
      gl.uniform4fv(p.u("u_thing[0]"), this.thing);
      gl.uniform3f(p.u("u_hand"), this.hand[0], this.hand[1], this.hand[2]);
    };
    // only the ways that face the eye, or the sun
    const run = (ways: number[]) => {
      for (const k of ways) {
        const r = this.sides.runs[k];
        if (!r?.count) continue;
        gl.bindVertexArray(r.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, r.count);
      }
    };
    const runPieces = () => {
      for (const p of this.pieces) {
        gl.bindVertexArray(p.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, p.verts, p.count);
      }
    };
    if (shadows) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sun.fb);
      gl.viewport(0, 0, this.sun.size, this.sun.size);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      for (const p of [sideShadow, pieceShadow]) {
        gl.useProgram(p.p);
        gl.uniformMatrix4fv(p.u("u_vp"), false, this.sun.m);
        thing(p);
        if (p === sideShadow) run([1, 2, 4]);
        else runPieces();
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.sun.tex);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.prints.tex);
    const ink = (p: Program, lit: boolean) => {
      gl.uniformMatrix4fv(p.u("u_vp"), false, this.vp);
      gl.uniform1f(p.u("u_dots"), this.dots);
      gl.uniform3fv(p.u("u_gray[0]"), rgb(GRAY));
      gl.uniform3fv(p.u("u_blue[0]"), rgb(BLUE));
      gl.uniformMatrix4fv(p.u("u_sun"), false, this.sun.m);
      gl.uniform1i(p.u("u_shade"), 1);
      gl.uniform1f(p.u("u_lit"), lit ? 1 : 0);
      const b = this.builder;
      gl.uniform3f(p.u("u_walker"), b.shown ? b.x + 0.25 : -99, b.y, b.z - 0.1);
    };
    const held = this.press && this.press.t > 0.14 ? this.press.hit : null;
    const mark = held ?? (this.hit && !this.named(this.hit.cell.g) && this.clock > this.done && !this.open ? this.hit : null);
    const crack = held && this.press ? Math.ceil(clamp((this.press.t - 0.14) / (HOLD - 0.14), 0, 1) * 5) / 5 : 0;
    const ways = [4, this.yaw + this.lean.x > 0 ? 0 : 1, 2];
    const start = (p: Program) => {
      gl.useProgram(p.p);
      ink(p, true);
      thing(p);
      gl.uniform4f(p.u("u_mark"), mark?.x ?? 0, mark?.y ?? 0, mark?.z ?? 0, mark ? 1 : 0);
      gl.uniform1f(p.u("u_crack"), crack);
    };
    start(piece);
    runPieces();
    if (this.chips.count && this.clock < this.chips.until) {
      gl.bindVertexArray(this.chips.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, this.chips.count);
    }
    start(side);
    run(ways);
    if (this.walls.length) {
      start(pieceHollow);
      runPieces();
      start(sideHollow);
      run(ways);
    }
    if (this.builder.shown) {
      gl.useProgram(limb.p);
      ink(limb, false);
      thing(limb);
      gl.uniformMatrix4fv(limb.u("u_limb[0]"), false, this.builder.limbs);
      gl.bindVertexArray(this.limbs.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, LIMBS);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(print.p);
    gl.uniformMatrix4fv(print.u("u_vp"), false, this.vp);
    thing(print);
    gl.uniform3fv(print.u("u_gray[0]"), rgb(GRAY));
    gl.uniform1i(print.u("u_print"), 0);
    gl.bindVertexArray(this.prints.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.prints.data.length / 9);
    gl.disable(gl.BLEND);
    if (this.walls.length) {
      gl.useProgram(tile.p);
      ink(tile, false);
      gl.uniform2f(tile.u("u_view"), this.W, this.H);
      gl.uniform1f(tile.u("u_px"), this.scale);
      for (const w of this.walls) {
        gl.uniform1f(tile.u("u_go"), w.go);
        gl.bindVertexArray(w.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, w.count);
      }
    }
    gl.bindVertexArray(null);
    this.events.place(new Map(this.desk.things.map((t) => [t.id, this.rect(t)])));
    if (!this.shown) {
      this.shown = true;
      this.events.ready(this.scale / this.dots);
    }
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
