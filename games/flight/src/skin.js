// The look of everything alive that is not a leaf: petals, nectar, feathers, silk, shells. One vertex shader, one light, and per kind a few lines that say what its colour is.
// The formulas are the film's own materials (../src/assets/trumpet.py, bloom.py, blossoms.py), checked against its node trees at 256 points each before they came here.
import * as THREE from 'three'
import { EXACT, light, surface, turnBy } from './glsl.js'

const vertex = /* glsl */ `
${EXACT}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uExtent;
in vec4 position, normal; out vec3 vAt, vNormal, vHere;
#ifdef UV
uniform vec4 uUv; in vec2 uv; out vec2 vUv;
#endif
#ifdef COLOUR
in vec4 aFront, aThrough; centroid out vec4 vFront, vThrough;
#endif
#ifdef BACK
in vec4 aBack, aBackThrough; centroid out vec4 vBack, vBackThrough;
#endif
#ifdef DATA
in vec4 aData; centroid out vec4 vData;
#endif
#ifdef COPIES
uniform vec2 uCopy; in vec4 iAt, iTurn, iSize;
${turnBy}
#endif
#ifdef MORPH
uniform float uMorph, uMorphed; in vec4 aMorph0;
#endif
MORE
void main() {
  vec3 p = position.xyz, n = normal.xyz;
  #ifdef MORPH
  p += aMorph0.xyz * uMorph * uMorphed;
  #endif
  #ifdef COPIES
  vHere = turnBy(iTurn, p * uExtent * iSize.xyz * uCopy.y) + iAt.xyz * uCopy.x; n = turnBy(iTurn, n / max(iSize.xyz, 1e-3));
  vec4 at = modelMatrix * vec4(vHere, 1.0);
  #else
  vHere = p * uExtent; vec4 at = modelMatrix * vec4(p, 1.0);
  #endif
  #ifdef UV
  vUv = uv * uUv.zw + uUv.xy;
  #endif
  #ifdef COLOUR
  vFront = aFront; vThrough = aThrough;
  #endif
  #ifdef BACK
  vBack = aBack; vBackThrough = aBackThrough;
  #endif
  #ifdef DATA
  vData = aData;
  #endif
  BEND
  vAt = at.xyz; vNormal = mat3(modelMatrix) * n;
  gl_Position = projectionMatrix * viewMatrix * at;
}`

// Functions of the film's look that more than one kind uses.
export const film = /* glsl */ `
float sat(float x) { return clamp(x, 0.0, 1.0); }
float line01(float a, float b, float x) { return sat((x - a) / (b - a)); }
float ease(float a, float b, float x) { float t = line01(a, b, x); return t * t * (3.0 - 2.0 * t); }
vec3 beer(vec3 colour, vec3 absorb, float thick) { return colour * exp(-absorb * thick); }
float fresnel(float c, float ior) { c = abs(c); float g = sqrt(max(ior * ior - 1.0 + c * c, 1e-9)), a = (g - c) / (g + c), b = (c * (g + c) - 1.0) / (c * (g - c) + 1.0); return 0.5 * a * a * (1.0 + b * b); }
struct Sheet { vec3 front, trans; float t, rough, wet, film; vec3 glow; };
uniform highp sampler3D uNoise;
float grain(vec3 p, float lumps) { return texture(uNoise, p * lumps / 16.0).r; }        // lumps a cm; 0 to 1, mean 0.5
float cells(vec3 p, float many) { return sat(texture(uNoise, p * many / 12.0).g * 0.62); }     // mean 0.34
vec3 bump(vec3 p, vec3 n, float h, float hx, float hy) {
  vec3 dx = dFdx(p), dy = dFdy(p), r1 = cross(dy, n), r2 = cross(n, dx); float d = dot(dx, r1);
  vec3 m = abs(d) * n - sign(d) * ((hx - h) * r1 + (hy - h) * r2); float l = dot(m, m); return l > 1e-20 ? m / sqrt(l) : n;
}
`

const head = /* glsl */ `
${EXACT}
uniform vec3 cameraPosition; in vec3 vAt, vNormal, vHere; out vec4 colour;
#ifdef UV
in vec2 vUv;
#endif
#ifdef COLOUR
centroid in vec4 vFront, vThrough;
#endif
#ifdef BACK
centroid in vec4 vBack, vBackThrough;
#endif
#ifdef DATA
centroid in vec4 vData;
#endif
uniform vec3 uKeep, uInside, uEmit, uSky; uniform float uWet, uSpec, uMost, uNear;
float KEPT = 1.0;      // a sheet may lower it: the outside of a bell has no share in the light that goes about within
${light}
${surface}
${film}`

/** kind: { sheet: GLSL of "Sheet sheet(bool under, inout vec3 n, vec3 v)", before, vertex, uniforms }. geo comes from models.js. most: how bright a glint may get; a rim thinner than a pixel stays a line that way and does not break into dots. */
export function skin(shared, kind, geo = null, copies = null, { keep = [0.42, 0.42, 0.42], inside = [0, 0, 0], emit = [0, 0, 0], sky = [1, 1, 1], spec = 1, wet = 0, most = 1e9, side = THREE.DoubleSide, uniforms = {}, defines = {}, ...rest } = {}) {
  const has = geo?.attributes ?? {}, u = (value) => ({ value }), d = { ...(has.uv && { UV: '' }), ...(has.aFront && { COLOUR: '' }), ...(has.aBack && { BACK: '' }), ...(has.aData && { DATA: '' }), ...(copies && { COPIES: '' }), ...(geo?.morphs?.length && { MORPH: '' }), ...defines }
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, defines: d, side, ...rest,
    vertexShader: vertex.replace('MORE', kind.vertexHead ?? '').replace('BEND', kind.vertex ?? ''),
    fragmentShader: kind.fragment ? head + kind.fragment : `${head}${kind.sheet}
void main() {
  bool under = !gl_FrontFacing; vec3 v = normalize(cameraPosition - vAt), n = normalize(under ? -vNormal : vNormal);
  SKY = uSky; SPEC = uSpec;
  Sheet s = sheet(under, n, v);
  colour = vec4(tissue(s.front, s.trans, s.t, s.rough, s.wet, s.film, uKeep * KEPT, vAt, n, v, gl_FragCoord.xy) + s.front * uInside * KEPT + s.glow, mix(1.0, gl_FragCoord.w, uNear)); colour.rgb /= max(1.0, max(colour.r, max(colour.g, colour.b)) / uMost);
}`,
    uniforms: {
      ...shared, uExtent: u(geo?.extent ?? 1), uUv: u(new THREE.Vector4(...(geo?.uv ?? [0, 0, 1, 1]))), uCopy: u(new THREE.Vector2(copies?.extent ?? 1, copies?.size ?? 1)), uMorph: u(0), uMorphed: u(geo?.morphs?.[0] ? geo.morphs[0].extent / geo.extent : 0),
      uKeep: u(new THREE.Vector3(...keep)), uInside: u(new THREE.Vector3(...inside)), uEmit: u(new THREE.Vector3(...emit)), uSky: u(new THREE.Vector3(...sky)), uWet: u(wet), uSpec: u(spec), uMost: u(most), ...uniforms,
    },
  })
}

/** Anything whose colours stand in its corners. */
export const PLAIN = {
  sheet: /* glsl */ `
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  vec4 f = vFront, g = vThrough;
  #ifdef BACK
  if (under) { f = vBack; g = vBackThrough; }
  #endif
  return Sheet(f.rgb * f.rgb, g.rgb * g.rgb, f.a, g.a, uWet, 0.12, uEmit * f.rgb * f.rgb);
}`,
}

// Reads the vein map with the slopes of the picture, and pushes the veins in.
export const map = /* glsl */ `
uniform sampler2D uMap; uniform float uVeins;
vec3 veins(inout vec3 n, float way) {
  vec2 ux = dFdx(vUv), uy = dFdy(vUv); vec3 m = textureGrad(uMap, vUv, ux, uy).rgb, a = textureGrad(uMap, vUv + ux, ux, uy).rgb, b = textureGrad(uMap, vUv + uy, ux, uy).rgb;
  vec3 h = vec3(m.r + 0.35 * m.g - 0.5 * m.b, a.r + 0.35 * a.g - 0.5 * a.b, b.r + 0.35 * b.g - 0.5 * b.b) * uVeins * way;
  n = bump(vAt, n, h.x, h.y, h.z); return m;
}
// the same on a petal: no vein turns its skin over the edge of the sun's light, or it would shine on a side the sun never sees
vec3 relief(inout vec3 n, float way) { float side = dot(n, SUN); vec3 m = veins(n, way); float over = dot(n, SUN); if (over * side < 0.0) n = normalize(n - over * SUN); return m; }`

export const PINK_BELL = {
  sheet: /* glsl */ `${map}
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float inside = under ? 1.0 : 0.0, pig = clamp(vData.x, 0.0, 1.0), gold = vData.y, thin = vData.z, g = grain(vHere, 34.0), blot = 0.5 + 0.38 * (grain(vHere + 3.7, 0.85) - 0.5), crepe = 0.5 + 0.41 * (grain(vec3(vUv * vec2(150.0, 21.0), 0.3), 1.0) - 0.5);      // the film adds four octaves up, which swing less than half as far as one of ours
  vec3 plain = n, m = relief(n, under ? 1.0 : -1.0); if (!under) { n = normalize(mix(plain, n, 0.4)); SPEC *= 0.25; }      // the sun only brushes the outside: there every vein would throw a white line
  float th = m.r * mix(0.62, 1.15, inside) + m.g * mix(0.55, 0.26, gold) + 1.7 * (0.54 - m.b) + 0.40 * (0.5 - g) + (0.5 - crepe) * mix(1.5, 0.9, gold) + 1.7 * (0.52 - blot);
  th = max(th, 0.0) * (1.0 - 0.6 * thin);
  float w = gold + 0.35 * (blot - 0.5);
  vec3 dye = mix(vec3(0.45, 0.020, 0.165), vec3(0.72, 0.040, 0.140), line01(0.0, 0.28, w));
  dye = mix(dye, vec3(1.0, 0.145, 0.055), line01(0.28, 0.60, w)); dye = mix(dye, vec3(1.0, 0.215, 0.110), line01(0.60, 1.0, w));
  vec3 within = mix(vec3(1.0, 0.36, 0.13), dye, sqrt(pig)), outer = mix(vec3(1.0, 0.64, 0.36), vec3(0.92, 0.060, 0.27), pig), trans = mix(mix(outer, within, inside), vec3(1.0, 0.20, 0.32), 0.5 * thin);
  vec3 front = mix(mix(vec3(0.84, 0.62, 0.36), vec3(0.74, 0.045, 0.30), pig), mix(mix(vec3(0.86, 0.20, 0.22), vec3(0.66, 0.050, 0.20), pig), vec3(0.92, 0.13, 0.20), gold), inside);
  trans = beer(trans, vec3(0.06, 1.15, 1.00), th * mix(1.0, 0.60, gold)); trans.r *= exp(-0.66 * th * mix(1.0, 0.55, gold));
  front = beer(front, vec3(0.45, 1.00, 0.75), 0.80 * th);
  KEPT = inside * mix(0.13, 1.0, ease(0.0, 0.16, gold)); vec3 room = (1.0 - gold) * vec3(0.004, 0.002, 0.008) + (1.0 - inside) * trans * mix(vec3(0.145, 0.05, 0.10), vec3(0.255, 0.14, 0.10), line01(0.0, 0.4, gold));      // from outside the lit room behind the wall shines through it; the lip hangs out of that room
  room += inside * (1.0 - gold) * trans * vec3(0.23, 0.03, 0.02);      // a fold that lies along the sun has its light from the wall across: red upon red, and never black
  return Sheet(front, trans, mix(0.50, mix(0.54, 0.72, gold), inside), mix(mix(0.58, 0.48, inside), 0.36, thin), 0.0, 0.14, room);
}`,
}

export const PINK_PETAL = {
  sheet: /* glsl */ `${map}
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float pig = clamp(vData.x, 0.0, 1.0), wet = vData.y, g = grain(vHere, 34.0), c = cells(vHere, 62.0); vec3 m = relief(n, (under ? 1.0 : -1.0) * (1.0 - 0.75 * wet));
  float th = 1.30 * pow(m.r, 1.35) + m.g * mix(1.25, 0.54, pig) + 0.55 * (mix(0.42, 0.62, pig) - m.b) + (0.5 - g) * mix(0.50, 0.30, pig) + (c - 0.34) * mix(0.85, 0.32, pig);
  th = max(th, 0.0);
  vec3 trans = beer(mix(vec3(0.98, 1.0, 0.47), vec3(0.85, 0.14, 0.52), pig), vec3(0.40, 2.3, 2.1), th), front = beer(mix(vec3(0.90, 0.62, 0.36), vec3(0.76, 0.27, 0.62), pig), vec3(0.42, 1.40, 1.20), 0.86 * th);
  trans = mix(trans, trans * vec3(0.62, 0.16, 0.022), wet); front = mix(front, vec3(0.52, 0.095, 0.018), wet);
  float down = line01(0.42, 0.06, vData.w);                                                         // the deeper in the flower, the less light finds its way
  if (abs(vData.z - 0.4) < 0.05) trans *= mix(vec3(0.72, 0.10, 0.018), vec3(1.0), line01(0.25, 0.95, pig)) * mix(vec3(1.0), vec3(0.45, 0.16, 0.10), down);      // the sun reaches this one through the bell behind it
  if (vData.z > 0.95) { float less = mix(0.90, 0.50, down); trans *= less; front *= less; }          // folded over, two thick
  if (vData.z < 0.1) trans *= vec3(0.90, 0.46, 0.27); else if (vData.z < 0.3) { trans *= 0.62; front *= 0.62; }
  return Sheet(front, trans, mix(0.94, 0.15, pig), mix(0.46, 0.16, wet), mix(0.10, 0.9, wet), 0.14, vec3(0.0));
}`,
}

export const RED_PETAL = {
  sheet: /* glsl */ `${map}
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float gold = vData.x, ply = vData.y, g = grain(vHere, 30.0), c = cells(vHere, 58.0); vec3 m = relief(n, under ? 1.0 : -1.0);
  float th = 1.25 * pow(m.r, 1.25) + 0.95 * m.g + (0.62 - m.b) + 0.42 * (0.5 - g) + 0.60 * (c - 0.34); th = max(th, 0.0) + 1.05 * ply;
  vec3 trans = beer(mix(vec3(0.33, 0.0100, 0.0340), vec3(0.86, 0.200, 0.0010), gold), vec3(0.95, 1.7, 1.3), th), front = beer(mix(vec3(0.27, 0.0072, 0.0250), vec3(0.50, 0.085, 0.0006), gold), vec3(0.52, 0.9, 0.6), 0.85 * th);
  return Sheet(front, trans, mix(0.42, 0.46, gold), 0.70, 0.0, 0.14, 0.195 * front);
}`,
}

export const SILK_PETAL = {
  sheet: /* glsl */ `${map}
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float u = under ? 1.0 : 0.0, gold = vData.x * (1.0 - u), along = vData.y, middle = vData.z, g = grain(vHere, 30.0), c = cells(vHere, 58.0), crepe = grain(vec3(vUv * vec2(140.0, 7.0), 0.7), 1.0); vec3 m = relief(n, under ? 1.0 : -1.0);
  float edge = ease(0.52, 1.10, along + 0.7 * (m.b - 0.5) + 0.22 * middle * middle * middle), th = 2.6 * pow(m.r, 1.1) + 0.65 * m.g + 1.35 * (0.60 - m.b) + 1.3 * (0.5 - crepe) + 0.35 * (0.5 - g) + 0.40 * (c - 0.34); th = max(th, 0.0);
  vec3 margin = mix(vec3(1.0), vec3(0.68, 0.42, 0.95), edge), trans = beer(mix(vec3(0.55, 0.02, 0.033) * margin, vec3(0.78, 0.15, 0.009), gold), vec3(0.62, 1.30, 1.0), th), front = beer(mix(vec3(0.33, 0.0135, 0.03) * margin, vec3(0.46, 0.082, 0.006), gold), vec3(0.50, 0.95, 0.60), 0.85 * th);
  return Sheet(front, trans, mix(0.50, 0.55, gold), 0.55, 0.5, 0.15, front * 0.20 * mix(1.0, 1.5, u));
}`,
}

// Pollen: dusty gold, and so fine that a crust of it looks like velvet.
export const POLLEN = {
  sheet: /* glsl */ `
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float a = grain(vHere, 60.0), b = cells(vHere, 90.0); n = normalize(n + 0.9 * (vec3(a, grain(vHere + 7.1, 60.0), grain(vHere + 13.3, 60.0)) - 0.5));
  vec3 c = mix(vec3(0.66, 0.30, 0.002), vec3(0.82, 0.55, 0.012), a) * mix(1.15, 0.45, b * 2.0 * uWet);
  return Sheet(c, c * vec3(1.0, 0.85, 0.5), 0.40, 0.8, 0.0, 0.3, c * vec3(0.16, 0.08, 0.0));
}`,
}
