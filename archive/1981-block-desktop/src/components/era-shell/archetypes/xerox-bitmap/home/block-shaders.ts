/**
 * How a block is drawn. Tone is worked out once for each printed dot, then
 * dithered between five grays on the block itself, so the picture is a bitmap
 * wrapped round solids: the Star's one-bit screen, with an outside.
 */

/** Programs: the desk, its shadow, the builder's limbs, and the tiles of a window. */
const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

const OUT = `
out vec3 v_uvh;
out vec3 v_world;
flat out vec2 v_sz;
flat out vec2 v_off;
flat out vec4 v_ao;
flat out vec3 v_U;
flat out vec3 v_V;
flat out vec4 v_k;     // material, side, light taken off, seam
flat out ivec4 v_f;    // edges, own, thing, marked
flat out vec4 v_s;     // selected, tone to begin with, crack, how far it has settled
`;

const SIDE = `
const vec3 UU[7] = vec3[7](vec3(0,0,-1),vec3(0,0,1),vec3(1,0,0),vec3(1,0,0),vec3(1,0,0),vec3(-1,0,0),vec3(1,0,0));
const vec3 VV[7] = vec3[7](vec3(0,1,0),vec3(0,1,0),vec3(0,0,-1),vec3(0,0,1),vec3(0,1,0),vec3(0,1,0),vec3(0,0,-1));
const float BASE[16] = float[16](4.5, 3.25, 2.35, 1.35, 0.2, 3.12, 1.75, 4.5, 4.3, 2.6, 3.3, 1.0, 2.0, 4.5, 4.0, 0.7);
float shade(vec3 n) { return n.y > 0.9 ? 0.0 : n.x > 0.9 ? 1.25 : n.x < -0.9 ? 0.7 : n.z > 0.9 ? 0.3 : n.y < -0.9 ? 1.6 : 0.55 + max(n.x, 0.0) * 0.6; }
`;

export const DESK_VERT = `${HEAD}
#ifdef SIDEWAYS
// one side of one block: only what can be seen is sent
layout(location=0) in vec2 a_uv;
layout(location=4) in vec4 a_at;       // place, and how tall it is
layout(location=6) in vec4 a_from;
layout(location=7) in uvec2 a_pack;    // stuff, thing, flags, side; shut corners and ends
#else
layout(location=0) in vec3 a_v;
layout(location=1) in vec3 a_uvh;
layout(location=2) in vec3 a_n;
layout(location=3) in float a_face;
layout(location=4) in vec3 a_pos;
layout(location=5) in vec3 a_dim;
layout(location=6) in vec4 a_from;
layout(location=7) in uvec4 a_bits;
#endif
uniform mat4 u_vp;
uniform float u_now;
uniform vec4 u_thing[24];   // hop began, selected reach, gone, -
uniform vec3 u_hand;        // where the pointer is on the thing
uniform vec4 u_mark;        // the block pointed at, and whether
uniform float u_crack;
#ifdef LIMB
uniform mat4 u_limb[8];
#endif
${OUT}
${SIDE}
const vec3 OO[7] = vec3[7](vec3(1,0,1),vec3(0,0,0),vec3(0,1,1),vec3(0,0,0),vec3(0,0,1),vec3(1,0,0),vec3(0,0,1));
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
#ifdef SIDEWAYS
  int f = int((a_pack.x >> 18) & 7u);
  vec3 a_v = OO[f] + UU[f] * a_uv.x + VV[f] * a_uv.y;
  vec3 a_uvh = vec3(a_uv, 1.0);
  vec3 a_n = cross(UU[f], VV[f]);
  vec3 a_pos = a_at.xyz;
  vec3 a_dim = vec3(1.0, a_at.w, 1.0);
  uint bits = a_pack.x;
  uint shut = a_pack.y;
#else
  int f = int(a_face + 0.5);
  uint bits = a_bits.x;
  uint shut = 0u;
#endif
  int g = int((bits >> 8) & 255u);
  int mat = int(bits & 255u);
  int own = int((bits >> 16) & 1u);
  int chip = int((bits >> 17) & 1u);
  vec3 p;
  float gone = 0.0, sel = 0.0, set = 1.0;
  vec3 n = a_n;
#ifdef LIMB
  p = (u_limb[g] * vec4(a_pos + a_v * a_dim, 1.0)).xyz;
  n = mat3(u_limb[g]) * a_n;
#else
  float t = u_now - a_from.w;
  if (chip == 1) {
    // a chip off a broken block: thrown, falls, gone
    float life = clamp(t / 0.7, 0.0, 1.0);
    p = a_pos + a_v * a_dim * (1.0 - life) + a_from.xyz * t - vec3(0.0, 17.0 * t * t, 0.0);
    if (t < 0.0 || life >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  } else {
    if (t <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    if (t > 1.2) p = a_pos + a_v * a_dim;
    else {
      // it comes from where it was, lands, and gives a little
      float fall = clamp(t / 0.42, 0.0, 1.0);
      float squash = fall < 1.0 ? 0.0 : exp(-(t - 0.42) * 16.0) * cos((t - 0.42) * 34.0);
      vec3 size = a_dim * vec3(1.0 + 0.10 * squash, 1.0 - 0.24 * squash, 1.0 + 0.10 * squash) * min(1.0, 0.25 + fall * 1.6);
      vec3 mid = a_pos + a_dim * vec3(0.5, 0.0, 0.5);
      p = mid + (a_v - vec3(0.5, 0.0, 0.5)) * size + a_from.xyz * (1.0 - fall * fall);
      set = clamp((t - 0.42) * 5.0, 0.0, 1.0);
    }
    if (g > 0) {
      // pointed at: a hop runs through it from the pointer out
      vec4 th = u_thing[g];
      float far = distance(a_pos, u_hand);
      float h = u_now - th.x - far * 0.022;
      if (h > 0.0 && h < 0.34) p.y += sin(h / 0.34 * 3.14159) * (0.5 + 0.10 * max(a_pos.y - u_hand.y, 0.0));
      sel = far < th.y ? 1.0 : 0.0;
      gone = th.z > hash(a_pos) * 0.75 ? 1.0 : 0.0;
    }
  }
#endif
#ifdef HOLLOW
  if (gone < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
#else
  if (gone > 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
#endif
  gl_Position = u_vp * vec4(p, 1.0);
#ifndef SHADOW
  v_world = p;
  v_uvh = a_uvh;
  v_U = UU[f]; v_V = VV[f];
  v_sz = vec2(dot(abs(v_U), a_dim), dot(abs(v_V), a_dim));
  v_off = vec2(dot(a_pos, v_U), dot(a_pos, v_V));
  v_ao = vec4(float(shut & 3u), float((shut >> 2) & 3u), float((shut >> 4) & 3u), float((shut >> 6) & 3u));
  int marked = 0;
#ifdef LIMB
  v_f = ivec4(15, 0, 0, 0);
#else
  if (u_mark.w > 0.5 && chip == 0 && distance(a_pos, u_mark.xyz) < 0.1) marked = 1;
  v_f = ivec4(int((shut >> 8) & 15u), own, g, marked);
#endif
  v_k = vec4(float(mat), float(f), shade(n), 1.0);
  v_s = vec4(sel, BASE[mat] - shade(n), marked == 1 ? u_crack : 0.0, set);
#endif
}`;

export const SHADOW_FRAG = `${HEAD}
void main() {}`;

/** The tiles of a window: the same blocks, on their way from the desk to the glass. */
export const TILE_VERT = `${HEAD}
layout(location=0) in vec3 a_v;
layout(location=1) in vec3 a_uvh;
layout(location=2) in vec3 a_n;
layout(location=3) in float a_face;
layout(location=4) in vec3 a_pos;
layout(location=5) in vec4 a_rect;
layout(location=6) in vec4 a_how;     // delay, thickness, material, edges
uniform mat4 u_vp;
uniform vec2 u_view;
uniform float u_go;                   // seconds since it was opened; runs back to close
uniform float u_px;                   // pixels to a block
${OUT}
${SIDE}
void main() {
  int f = int(a_face + 0.5);
  float t = clamp((u_go - a_how.x) / 0.46, 0.0, 1.0);
  if (t <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float e = t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
  vec4 a = u_vp * vec4(a_pos + a_v, 1.0);
  // on the glass it is seen as heerich sees: front square on, sides at a slant
  float deep = (1.0 - a_v.z) * a_how.y;
  vec2 q = vec2(a_rect.x + a_v.x * a_rect.z + deep, a_rect.y + (1.0 - a_v.y) * a_rect.w - deep);
  vec4 b = vec4(q.x / u_view.x * 2.0 - 1.0, 1.0 - q.y / u_view.y * 2.0, -0.90 + (1.0 - a_v.z) * 0.01 + (f == 4 ? 0.0 : 0.002), 1.0);  // sides a little behind, or they show at the seams
  vec4 c = mix(a, b, e);
  c.y += sin(t * 3.14159) * 0.16;
  c.z = mix(a.z, b.z, min(1.0, t * 5.0)) - sin(t * 3.14159) * 0.02;
  gl_Position = c;
  v_world = vec3(0.0);
  v_uvh = a_uvh;
  v_U = UU[f]; v_V = VV[f];
  vec3 dim = mix(vec3(1.0), vec3(a_rect.z, a_rect.w, a_how.y) / u_px, e);
  v_sz = vec2(dot(abs(v_U), dim), dot(abs(v_V), dim));
  v_off = vec2(0.0);
  v_ao = vec4(0.0);
  v_k = vec4(a_how.z, float(f), shade(a_n) * (f == 4 ? 1.0 - e : 1.0), 1.0 - e * 0.8);
  int edges = e < 0.98 ? 15 : (f == 4 ? int(a_how.w) : 15);
  v_f = ivec4(edges, 0, 0, 0);
  v_s = vec4(0.0, BASE[int(a_how.z + 0.5)] - v_k.z, 0.0, 0.0);
}`;

export const FRAG = `${HEAD}
in vec3 v_uvh;
in vec3 v_world;
flat in vec2 v_sz;
flat in vec2 v_off;
flat in vec4 v_ao;
flat in vec3 v_U;
flat in vec3 v_V;
flat in vec4 v_k;
flat in ivec4 v_f;
flat in vec4 v_s;
uniform float u_dots;          // printed dots to a block
uniform vec3 u_gray[5];
uniform vec3 u_blue[5];
uniform mat4 u_sun;
uniform highp sampler2DShadow u_shade;
uniform float u_lit;
uniform vec3 u_walker;         // the builder's feet
out vec4 o_col;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float pattern(int m, int f, vec2 p, vec2 c) {
  // p: place on the side, in blocks. c: the dot, counted across the whole desk
  vec2 q = fract(p);
  if (m == 5 && f != 2 && f != 6) {
    // the desk's gray runs a little way down its sides
    float drip = 0.22 + 0.34 * hash(vec2(floor(p.x * 4.0) + floor(v_off.x) * 4.0, 3.0));
    // the earth under it is one flat gray, with a stone here and there
    return q.y > 1.0 - drip ? v_k.z - 0.12 : v_k.z - 1.12 - (f == 4 ? 0.0 : 1.0) - step(0.93, hash(floor(p * 4.0) + v_off));
  }
  if (m == 6) return -0.4 * step(0.75, hash(floor(p * 4.0) + v_off));
  if (m == 7 && f == 4) return (q.y > 0.18 && q.y < 0.40) || (q.y > 0.62 && q.y < 0.84) ? (hash(floor(vec2(p.x * 3.0 + v_off.x * 3.0, p.y * 2.0 + v_off.y * 2.0))) > 0.16 ? -2.6 : 0.0) : 0.0;
  if (m == 8) return min(q.x, q.y) < 0.2 ? -1.4 : 0.0;
  if (m == 9) {
    float r = floor(q.y * 2.0);
    float x = fract(q.x + r * 0.5);
    return fract(q.y * 2.0) < 0.26 || x < 0.13 ? 1.3 : 0.0;
  }
  if (m == 10) return mod(c.x + c.y, 4.0) < 1.0 ? -2.0 : 0.0;
  if (m == 11 && f == 4) return mod(c.y, 2.0) < 1.0 ? -0.5 : 0.1;
  if (m == 12 && f == 2) { vec2 k = fract(p * 1.5); return k.x < 0.25 || k.y < 0.25 ? -1.2 : 2.0; }
  if (m == 13 && f == 4) {
    // a drawer's pull, across its upper blocks
    bool l = (v_f.x & 1) != 0, r = (v_f.x & 2) != 0, top = (v_f.x & 8) != 0;
    return top && q.y > 0.12 && q.y < 0.44 && (!l || q.x > 0.4) && (!r || q.x < 0.6) ? -4.0 : 0.0;
  }
  if (m == 14 && f == 4) {
    vec2 w = p / v_sz;
    if (w.y > 0.78 || (w.y > 0.62 && (w.x < 0.12 || w.x > 0.88))) return -3.4;
    if (w.y > 0.40 && w.y < 0.58 && (abs(w.x - 0.3) < 0.09 || abs(w.x - 0.7) < 0.09)) return -4.0;
    if (w.y > 0.14 && w.y < 0.24 && abs(w.x - 0.5) < 0.2) return -1.6;
    return -0.6;
  }
  if (m == 14) return f == 3 ? -0.6 : -3.4 + (f != 2 && v_uvh.y < 0.4 ? 2.6 : 0.0);
  return 0.0;
}

void main() {
  int m = int(v_k.x + 0.5);
  int f = int(v_k.y + 0.5);
  vec2 uv = clamp(v_uvh.xy, 0.0, 0.9999);
  vec2 at = uv * v_sz;
  vec2 dot2 = floor(at * u_dots) + 0.5;
  vec2 p = min(dot2 / u_dots, v_sz - 0.001);
  vec2 whole = floor(at * u_dots) + floor(v_off * u_dots + 0.5);

  /* the lines: ink where a solid ends, a hair where two blocks meet */
  vec4 d = vec4(at.x, v_sz.x - at.x, at.y, v_sz.y - at.y);
  float px = max(length(fwidth(at)) * 0.7071, 1e-4);
  float hair = min(min(d.x, d.y), min(d.z, d.w));
  float edge = 9.0;
  if ((v_f.x & 1) != 0) edge = min(edge, d.x);
  if ((v_f.x & 2) != 0) edge = min(edge, d.y);
  if ((v_f.x & 4) != 0) edge = min(edge, d.z);
  if ((v_f.x & 8) != 0) edge = min(edge, d.w);
  if (v_uvh.z < 1.0) edge = min(edge, v_uvh.z * 0.7);
  float thick = max(0.085, px * 0.8);
  float line = 1.0 - smoothstep(thick - px * 0.5, thick + px * 0.5, edge);

#ifdef HOLLOW
  /* opened: only its outline is left, in dots */
  if (edge > max(0.24, px * 1.2)) discard;
  o_col = vec4(u_gray[mod(whole.x + whole.y, 2.0) < 1.0 ? 0 : 4], 1.0);
#else

  float tone = v_s.y;
  if (m > 4) tone += pattern(m, f, p, whole);
  vec2 k = p / v_sz;
  float shut = mix(mix(v_ao.x, v_ao.y, k.x), mix(v_ao.w, v_ao.z, k.x), k.y);
  tone -= shut * 0.5 * v_s.w;
  if (u_lit > 0.5 && v_k.z < 0.6) {
    vec3 w = v_world + v_U * (p.x - at.x) + v_V * (p.y - at.y) + cross(v_U, v_V) * 0.08;
    vec3 s = (u_sun * vec4(w, 1.0)).xyz * 0.5 + 0.5;
    if (all(greaterThan(s.xy, vec2(0.0))) && all(lessThan(s.xy, vec2(1.0)))) tone -= 1.15 * (1.0 - texture(u_shade, vec3(s.xy, s.z - 0.0012)));
    vec3 to = w - u_walker;
    if (f == 2 && abs(to.y) < 0.6 && dot(to.xz * vec2(0.62, 1.0), to.xz * vec2(0.62, 1.0)) < 1.1) tone -= 1.0;
  }
  if (v_s.z > 0.0) tone -= 3.2 * step(hash(whole + 0.5), v_s.z * 0.62);
  if (v_s.x > 0.5) tone = 4.35 - tone;

  // the order dots are laid in, four by four
  ivec2 q = ivec2(whole) & 3;
  int x = q.x ^ q.y;
  int order = ((x & 1) << 3) | ((q.y & 1) << 2) | (x & 2) | ((q.y & 2) >> 1);
  int i = clamp(int(floor(tone + (float(order) + 0.5) / 16.0)), 0, 4);
  bool own = v_f.y == 1;
  vec3 col = own ? u_blue[i] : u_gray[i];
  float seam = 1.0 - smoothstep(px * 0.4, px * 1.2, hair);
  col = mix(col, own ? u_blue[0] : u_gray[0], seam * 0.17 * v_k.w);
  vec3 pen = own ? u_blue[0] : tone < 1.1 ? u_gray[2] : u_gray[0];
  col = mix(col, pen, line);
  if (v_f.w == 1) {
    float ring = 1.0 - smoothstep(0.10, 0.10 + px, hair);
    col = mix(col, u_blue[1], ring);
  }
  o_col = vec4(col, 1.0);
#endif
}`;

/** Print: the names on the things. */
export const PRINT_VERT = `${HEAD}
layout(location=0) in vec3 a_pos;
layout(location=1) in vec2 a_uv;
layout(location=2) in vec4 a_how;   // thing, light, when, how far along the print + 1 (0: not shown)
uniform mat4 u_vp;
uniform float u_now;
uniform vec4 u_thing[24];
uniform vec3 u_hand;
out vec2 v_uv;
out vec3 v_p;
flat out vec2 v_how;
out vec2 v_sel;
void main() {
  vec4 th = u_thing[int(a_how.x + 0.5)];
  if (a_how.w < 0.5 || th.z > 0.01 || u_now < a_how.z) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 p = a_pos;
  float h = u_now - th.x - distance(a_pos, u_hand) * 0.022;
  if (h > 0.0 && h < 0.34) p.y += sin(h / 0.34 * 3.14159) * (0.5 + 0.10 * max(a_pos.y - u_hand.y, 0.0));
  gl_Position = u_vp * vec4(p, 1.0);
  v_uv = a_uv; v_p = a_pos; v_how = vec2(a_how.y, th.y);
  v_sel = vec2(a_how.w - 1.0, clamp((u_now - a_how.z) * 3.0, 0.0, 1.0));
}`;

export const PRINT_FRAG = `${HEAD}
in vec2 v_uv;
in vec3 v_p;
flat in vec2 v_how;
in vec2 v_sel;
uniform sampler2D u_print;
uniform vec3 u_gray[5];
uniform vec3 u_hand;
out vec4 o_col;
void main() {
  float a = texture(u_print, v_uv).a;
  // set like type off a printing head, left to right
  if (v_sel.x > v_sel.y) discard;
  bool flip = distance(floor(v_p), u_hand) < v_how.y;
  bool lit = (v_how.x > 0.5) != flip;
  o_col = vec4(lit ? u_gray[4] : u_gray[0], 1.0) * a;
  if (o_col.a < 0.02) discard;
}`;
