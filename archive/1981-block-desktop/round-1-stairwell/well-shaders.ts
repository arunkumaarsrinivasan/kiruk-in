/**
 * The 1981 stairwell in blue ink on gray paper.
 *
 * The camera is a one-point perspective, as heerich's is: a face that looks at
 * the visitor is only ever moved and scaled, never bent, so the print on it
 * stays as straight as type on a page. Tone is never a blend. Sides are
 * hatched with lines that run to the vanishing point, flat faces take their
 * shadows as diagonal hatching, and the depth of the well is a 1-bit dither.
 */

/**
 * uParts, a column to each part. First row: its depth, how much it is pointed
 * at, how far its print has gone, whether it is pressed. Second row: how far
 * its sides run down before the next tread hides them.
 */
const COMMON = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

export const VERT = /* glsl */ `${COMMON}
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aInfo; // part, normal, creases, material
uniform sampler2D uParts;
uniform vec4 uEye;    // x, y, distance, depth
uniform vec2 uWin;    // where the window's middle is
uniform vec2 uScale;  // cells to clip space
uniform vec4 uCube;   // the marker: centre, size
uniform mat3 uRoll;
out vec3 vWorld;
out vec2 vUv;
flat out vec4 vInfo;
flat out vec3 vState;
flat out vec3 vNormal;

const vec3 N[6] = vec3[6](vec3(0,0,-1), vec3(-1,0,0), vec3(1,0,0), vec3(0,-1,0), vec3(0,1,0), vec3(0,0,1));

void main() {
  int corner = gl_VertexID & 3;
  vUv = vec2(corner == 1 || corner == 2 ? 1. : 0., corner > 1 ? 1. : 0.);
  vInfo = aInfo;
  vec3 n = N[int(aInfo.y + .5)];
  vec3 p = aPos;
  if (aInfo.w > 2.5 && aInfo.w < 3.5) {
    p = uCube.xyz + uRoll * (aPos * uCube.w);
    n = uRoll * n;
    vState = vec3(0.);
  } else {
    vec4 s = texelFetch(uParts, ivec2(int(aInfo.x + .5), 0), 0);
    // the far end of a tread's side stands at 1 and is let down as far as it is seen
    if (aInfo.w < .5 || (aInfo.w > 3.5 && aInfo.w < 6.5)) p.z *= texelFetch(uParts, ivec2(int(aInfo.x + .5), 1), 0).x;
    p.z += s.x;
    vState = s.yzw;
  }
  vNormal = n;
  vWorld = p;
  float w = (p.z - uEye.w + uEye.z) / uEye.z;
  vec2 at = (p.xy - uEye.xy) + (uEye.xy - uWin) * w;
  const float NEAR = .05;
  const float FAR = 8.;
  gl_Position = vec4(at.x * uScale.x, -at.y * uScale.y, w * (FAR + NEAR) / (FAR - NEAR) - 2. * FAR * NEAR / (FAR - NEAR), w);
}
`;

export const FRAG = /* glsl */ `${COMMON}
in vec3 vWorld;
in vec2 vUv;
flat in vec4 vInfo;
flat in vec3 vState;
flat in vec3 vNormal;
uniform sampler2D uSheet;   // the print
uniform sampler2D uGround;  // depth of whatever is on top, over the plan
uniform vec4 uPlan;         // cols, rows, ground cells to a cell, ground margin
uniform vec4 uLook;         // hatch lines to a cell, floor depth, device pixels to a pixel, cast shadow length
out vec4 color;

const vec3 INK = vec3(.095, .145, .505);
const vec2 LIGHT = vec2(-.74, -.6);   // where the light comes from, over the plan
const float CLIMB = 1.15;             // how steeply it comes down

float bayer(ivec2 p) {
  int x = p.x & 3, y = p.y & 3;
  int m = ((x ^ y) & 1) * 8 + (y & 1) * 4 + (((x ^ y) >> 1) & 1) * 2 + ((y >> 1) & 1);
  return (float(m) + .5) / 16.;
}

float depthAt(vec2 p) {
  ivec2 c = ivec2(floor((p + uPlan.w) * uPlan.z));
  return texelFetch(uGround, clamp(c, ivec2(0), textureSize(uGround, 0) - 1), 0).r;
}

/** How deep in shadow a point is: a walk back towards the light over the heights. */
float shadowAt(vec3 p, float reach) {
  // the heights are two to a cell, so half a cell a step misses nothing;
  // the nearest thing in the way decides it
  const int STEPS = 6;
  for (int i = 1; i <= STEPS; i += 1) {
    float t = reach * float(i) / float(STEPS);
    if (p.z - CLIMB * t - depthAt(p.xy + LIGHT * t) > .04) return smoothstep(0., .42, 1. - t / reach + 1. / float(STEPS));
  }
  return 0.;
}

/** Lines of ink whose width is the tone; too fine to see, they become the tone itself. */
float hatch(float s, float tone) {
  float w = fwidth(s);
  float d = abs(fract(s) - .5) * 2.;
  float a = clamp((d - (1. - tone)) / (w * 2. + 1e-4) + .5, 0., 1.);
  a = mix(a, tone, smoothstep(.34, .62, w));
  return a * smoothstep(0., .05, tone);
}

void main() {
  float mat = vInfo.w;
  int n = int(vInfo.y + .5);
  bool front = n == 0 || n == 5;
  float dpr = uLook.z;
  ivec2 pix = ivec2(gl_FragCoord.xy / max(1., floor(dpr * 2. + .5)));
  float dither = bayer(pix);
  float hot = vState.x;
  float deep = clamp(vWorld.z / uLook.y, 0., 1.);

  // pixels from each edge of this face, for the edges that are creases
  vec2 f = max(fwidth(vUv), vec2(1e-5));
  vec4 e = vec4(vUv.x / f.x, (1. - vUv.x) / f.x, vUv.y / f.y, (1. - vUv.y) / f.y);
  int bits = int(vInfo.z + .5);
  vec4 has = vec4(bits & 1, (bits >> 1) & 1, (bits >> 2) & 1, (bits >> 3) & 1);
  e = mix(vec4(1e4), e, min(has, vec4(1.)));
  float edge = min(min(e.x, e.y), min(e.z, e.w));

  /* ── the marker: the one solid drawn in reverse ── */
  if (mat > 2.5 && mat < 3.5) {
    float lit = dot(vNormal, normalize(vec3(-.5, -.62, -.62)));
    vec3 c = mix(INK * .52, INK * 1.25 + .05, smoothstep(-.4, 1., lit));
    c = mix(c, vec3(.9), (1. - smoothstep(.7 * dpr, 1.7 * dpr, edge)) * .85);
    color = vec4(c, 1.);
    return;
  }

  bool letter = mat > 6.5;
  bool print = mat < .5 || (mat > 1.5 && mat < 2.5) || (mat > 4.5 && mat < 5.5);
  float ink = 0.;
  vec3 paper;

  if (front) {
    float shade = shadowAt(vec3(vWorld.xy, vWorld.z), uLook.w);
    float crowd = 0.;
    for (int i = 0; i < 4; i += 1) {
      vec2 o = i == 0 ? vec2(.55, 0.) : i == 1 ? vec2(-.55, 0.) : i == 2 ? vec2(0., .55) : vec2(0., -.55);
      crowd += clamp((vWorld.z - depthAt(vWorld.xy + o)) * .5, 0., 1.);
    }
    float base = mat > .5 && mat < 2.5 ? .885 : mat > 3.5 && mat < 4.5 ? .80 : mat > 5.5 ? .83 : .805;
    // the floor is lit, so the eye falls to it
    if (mat < .5) base = mix(base, .93, smoothstep(.88, .98, deep));
    base = mix(base, .93, hot * .8);
    paper = vec3(base, base, base * .985) * (1. - .10 * deep) * (1. - .045 * crowd) * (1. - .09 * shade);
    // the voxel grid, faintly: graph paper
    if (mat < .5 || (mat > 3.5 && !letter)) {
      vec2 g = abs(fract(vWorld.xy + .5) - .5) / fwidth(vWorld.xy);
      paper *= 1. - .045 * (1. - smoothstep(.2, 1.1, min(g.x, g.y) / dpr));
    }
    ink = max(ink, hatch((vWorld.x + vWorld.y) * .7071 * uLook.x, shade * .36) * .8);
    // the well fills with ink as it goes down
    if (mat > 3.5 && mat < 4.5) ink = max(ink, step(dither, smoothstep(.34, 1.06, deep) * .9 + shade * .1) * .9);
    if (print) {
      vec3 s = texture(uSheet, vWorld.xy / uPlan.xy).rgb;
      float on = hot > .995 ? 1. : hot < .005 ? 0. : step(dither, hot);
      float type = clamp(s.r + s.g * on + s.b * (1. - on), 0., 1.);
      type *= step(vState.y, dither * .98);
      ink = max(ink * (1. - .55 * type), type);
    }
    // a real bevel: light on the edges that face it, a gray lip on the ones that do not
    if (mat < 2.5 || mat > 4.5) {
      float up = min(e.x, e.z);
      float down = min(e.y, e.w);
      float wide = (mat > .5 && mat < 1.5 ? 1.8 : 2.6) * dpr;
      float press = vState.z;
      float hi = 1. - smoothstep(wide, wide + 1., mix(up, down, press));
      float lo = 1. - smoothstep(wide, wide + 1., mix(down, up, press));
      paper = mix(paper, vec3(.985), hi * .95);
      paper = mix(paper, vec3(.52, .52, .53), lo * (1. - hi) * .8);
      // the name is set in solid ink, with only its lit edges left bare
      if (letter) ink = 1. - .9 * (1. - smoothstep(1.1 * dpr, 1.1 * dpr + 1., up));
    }
  } else {
    // sides: hatching that runs away to the vanishing point
    vec2 out2 = vNormal.xy;
    float below = depthAt(vWorld.xy + out2 * .3);
    float foot = 1. - smoothstep(0., 3.2, below - vWorld.z);
    float along = (n == 1 || n == 2) ? vWorld.y : vWorld.x;
    float tone = n == 1 ? .13 : n == 3 ? .07 : n == 2 ? .46 : .56;
    float light = n == 1 ? .9 : n == 3 ? .95 : n == 2 ? .69 : .64;
    float shade = (n == 1 || n == 3) ? shadowAt(vWorld + vec3(out2 * .3, 0.), uLook.w) : 0.;
    light *= (1. - .16 * deep) * (1. - .14 * foot) * (1. - .16 * shade);
    paper = mix(vec3(light, light, light * .985), vec3(.97), hot * .25);
    tone += .16 * foot + .22 * shade + .22 * deep;
    float lines = uLook.x * (mat > .5 && mat < 2.5 || letter ? 1.6 : 1.);
    if (letter) tone *= .55;
    ink = max(ink, hatch(along * lines, clamp(tone, 0., .86)) * .86);
    // strata: one line for every voxel of depth
    if (mat < .5 || (mat > 2.5 && !letter)) {
      float z = vWorld.z;
      float g = abs(fract(z + .5) - .5) / fwidth(z);
      ink = max(ink, (1. - smoothstep(.3, 1.2, g / dpr)) * .42 * (1. - smoothstep(.2, .5, fwidth(z))));
    }
  }

  // the creases, in three weights: the treads, what stands on them, the steps of the well
  float weight = letter ? .8 : mat < .5 || mat > 4.5 ? 1.35 : mat < 1.5 ? .85 : mat < 2.5 ? 1.2 : .7;
  weight *= dpr;
  float crease = 1. - smoothstep(weight * .5, weight * .5 + 1., edge);
  if (!letter || !front) ink = max(ink, crease * (mat > 3.5 && mat < 4.5 ? .75 : .96));

  color = vec4(mix(paper, INK, ink), 1.);
}
`;

/** Construction lines: thin quads already in clip space, fading along their length. */
export const LINE_VERT = /* glsl */ `${COMMON}
layout(location = 0) in vec4 aLine; // x, y, side, alpha
out float vSide;
out float vAlpha;
void main() {
  vSide = aLine.z;
  vAlpha = aLine.w;
  gl_Position = vec4(aLine.xy, 0., 1.);
}
`;

export const LINE_FRAG = /* glsl */ `${COMMON}
in float vSide;
in float vAlpha;
out vec4 color;
void main() {
  float a = vAlpha * (1. - smoothstep(.35, 1., abs(vSide)));
  color = vec4(vec3(.095, .145, .505) * a, a);
}
`;
