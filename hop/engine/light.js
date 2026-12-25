// The light of Wild Wild School, in GLSL: a warm sun, a sky that fills the shade with colour, and bounce from the floor.
import * as THREE from './three.js'
import { EXACT } from './exact.js'
import { PROBE } from './probe.js'

export { EXACT }
export const hash = `float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hash3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }`      // "Hash without Sine" by David Hoskins, MIT
// Soft lumps from a little cube of chance: one look at a picture for each, which a phone can afford by the dozen.
export const noise = `${hash}
uniform highp sampler3D uNoise;
vec4 noise4(vec3 p) { vec3 c = floor(p), f = p - c; return texture(uNoise, (c + f * f * (3.0 - 2.0 * f) + 0.5) / 32.0); }
float noise(vec3 p) { return noise4(p).r; }
float clouds(vec3 p) { return 0.55 * noise4(p).r + 0.29 * noise4(p * 2.03 + 7.1).g + 0.16 * noise4(p * 4.1 + 3.7).b; }`
function chance() { const d = new Uint8Array(32 ** 3 * 4); let x = 1234567; for (let i = 0; i < d.length; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; d[i] = x & 255 } const t = new THREE.Data3DTexture(d, 32, 32, 32); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; return t }

/** on: heroes are lit by a place they do not stand in themselves (Hoppy in the forest). Then the forest's own sun falls on every part of them, and what stands around them throws its colour on them. */
export const PLACED = { on: false }
export const light = () => (PLACED.on ? '\n#define PLACED\n' : '') + LIGHT
const LIGHT = /* glsl */ `
#define PI 3.14159265
${PROBE}
uniform vec3 uSun, uSunRgb, uSky, uHorizon, uFloor, uFill, uFillRgb; uniform highp sampler2DShadow uSunMap; uniform mat4 uSunMatrix; uniform vec4 uBlob[6]; uniform vec4 uLamp[4]; uniform vec3 uLampRgb[4]; uniform sampler2D uPlace; uniform float uPlaced;      // uPlace: one point that says how much sun and sky reach a hero who has a set of his own
#ifdef PLACED
uniform highp sampler2DShadow uFar; uniform mat4 uFarMatrix; uniform vec3 uFarEye, uSideward, uUpward;
// the sun's picture of the whole forest, seen from where this hair is: the shade of a petal moves over him
float farSun(vec3 p, float mean) {
  vec3 q = (uFarMatrix * vec4(p + uFarEye + uSun * 0.5, 1.0)).xyz; if (min(q.x, q.y) < 0.0 || max(q.x, max(q.y, q.z)) > 1.0) return mean;
  vec2 s = 0.8 / vec2(textureSize(uFar, 0)); return 0.25 * (texture(uFar, q + vec3(s.x, s.y, 0.0)) + texture(uFar, q + vec3(-s.x, s.y, 0.0)) + texture(uFar, q + vec3(s.x, -s.y, 0.0)) + texture(uFar, q + vec3(-s, 0.0)));
}
// what stands left, right, below, above and behind him in the picture, each as one soft lamp: beside a red petal white fur is not white
vec3 neighbours(vec3 n) {
  vec3 m = vec3(dot(n, uSideward), dot(n, uUpward), dot(n, cross(uSideward, uUpward))), w = m * m, mid = texelFetch(uPlace, ivec2(5, 0), 0).rgb;
  vec3 c = w.x * texelFetch(uPlace, ivec2(m.x < 0.0 ? 1 : 2, 0), 0).rgb + w.y * texelFetch(uPlace, ivec2(m.y < 0.0 ? 3 : 4, 0), 0).rgb + w.z * mid; c = mix(c, mid, 0.25);
  float l = dot(c, vec3(0.30, 0.55, 0.15)) + 0.01; return mix(vec3(1.0), clamp(c / l, 0.45, 2.0), 0.42) * mix(1.0, clamp(l / 0.13, 0.5, 2.0), 0.75);
}
#endif
float sunAt(vec3 p) { vec3 q = (uSunMatrix * vec4(p, 1.0)).xyz; if (min(q.x, q.y) < 0.0 || max(q.x, max(q.y, q.z)) > 1.0) return 1.0; return texture(uSunMap, q); }
// a tent over five by five points of the sun's picture in nine looks, each of them already a mean of four (after Ignacio Castano)
float sunSoft(vec3 p, vec3 n) {
  vec3 q = (uSunMatrix * vec4(p + n * mix(0.075, 0.03, clamp(dot(n, uSun), 0.0, 1.0)) + uSun * 0.02, 1.0)).xyz; if (min(q.x, q.y) < 0.0 || max(q.x, max(q.y, q.z)) > 1.0) return 1.0;
  vec2 size = vec2(textureSize(uSunMap, 0)), at = q.xy * size, base = floor(at + 0.5), f = at + 0.5 - base; base = (base - 0.5) / size;
  vec3 wx = vec3(4.0 - 3.0 * f.x, 7.0, 1.0 + 3.0 * f.x), wy = vec3(4.0 - 3.0 * f.y, 7.0, 1.0 + 3.0 * f.y), x = vec3((3.0 - 2.0 * f.x) / wx.x - 2.0, (3.0 + f.x) / 7.0, f.x / wx.z + 2.0) / size.x, y = vec3((3.0 - 2.0 * f.y) / wy.x - 2.0, (3.0 + f.y) / 7.0, f.y / wy.z + 2.0) / size.y; float s = 0.0;
  for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) s += wx[i] * wy[j] * texture(uSunMap, vec3(base + vec2(x[i], y[j]), q.z));
  vec2 e = smoothstep(vec2(0.0), vec2(0.06), min(q.xy, 1.0 - q.xy)); return mix(1.0, s / 144.0, e.x * e.y);
}
vec3 skyOn(vec3 n) { float u = n.y; vec3 c = mix(uHorizon, uSky, smoothstep(-0.1, 1.0, u)); return mix(uFloor, c, smoothstep(-0.75, 0.55, u)); }
// What is mirrored, and what a dull surface receives: from the picture of the set (probe.js); until that is taken, from three colours.
vec3 around(vec3 d, float rough) { return uImage > 0.0 ? mirrored(d, rough) : skyOn(d); }
vec3 ambient(vec3 n) { return uImage > 0.0 ? mix(skyOn(n), received(n), 0.7) : skyOn(n); }
// Round things close by keep the sky from each other: the soft dark place under a foot or a wheel.
float nearby(vec3 p, vec3 n) { float a = 1.0; for (int k = 0; k < 6; k++) { vec3 d = uBlob[k].xyz - p; float r = uBlob[k].w, l = length(d) + 1e-3; if (r > 0.0) a *= 1.0 - clamp(dot(n, d / l) * 0.8 + 0.25, 0.0, 1.0) * min(r * r / (l * l), 1.0) * 0.8; } return a; }
// The one model for all that shines: microfacets after GGX, their shadows after Smith (the joint form, Hammon's fit), Fresnel after Schlick; for light from all sides the split sum in Karis's closed form.
float ggx(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
float smith(float nl, float nv, float a) { return 0.5 / max(mix(2.0 * nl * nv, nl + nv, a), 1e-3); }
vec3 schlick(vec3 f0, float vh) { return f0 + (1.0 - f0) * pow(clamp(1.0 - vh, 0.0, 1.0), 5.0) * clamp(f0.g * 40.0, 0.0, 1.0); }
vec3 gloss_(vec3 f0, float a, vec3 n, vec3 v, vec3 l) { vec3 h = normalize(v + l); float nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 0.03); return schlick(f0, dot(v, h)) * min(ggx(max(dot(n, h), 0.0), a), 60.0) * smith(nl, nv, a) * nl * PI; }
vec3 allSides(vec3 f0, float rough, float nv) { vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04); float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y; vec2 k = vec2(-1.04, 1.04) * a + r.zw; return f0 * k.x + k.y * clamp(f0.g * 40.0, 0.0, 1.0); }
float coat = 0.0;      // how thick a clear varnish lies on what is being lit: a second, sharper gloss over the first
struct Skin { vec3 c; float rough, spec, soft, through, sheen; };      // soft: how far light creeps around the edge; through: how much shines through from behind; sheen: fuzz against the light
vec3 lit(Skin s, vec3 p, vec3 n, vec3 v, float dark) {
  float nl = dot(n, uSun), wrap = s.soft, shade = sunSoft(p, nl > 0.0 ? n : -n), sun = clamp((nl + wrap) / (1.0 + wrap), 0.0, 1.0); sun *= mix(sun, 1.0, 1.0 - wrap);
  bool metal = s.spec > 2.0; vec3 creep = mix(vec3(1.0), vec3(1.0, 0.72, 0.62), wrap * smoothstep(0.55, 0.0, nl)); float near = nearby(p, n) * dark; if (uPlaced > 0.0) { vec2 here = texelFetch(uPlace, ivec2(0), 0).rg;
    #ifdef PLACED
    here.x = mix(here.x, farSun(p, here.x), 0.65);
    #endif
    shade *= here.x; near *= here.y; }
  vec3 rooms = vec3(1.0);
  #ifdef PLACED
  if (uPlaced > 0.0) rooms = neighbours(n);
  #endif
  vec3 e = uSunRgb * shade, dull = metal ? s.c * 0.30 : s.c, f0 = metal ? min(s.c * 1.25 + 0.03, vec3(1.0)) : vec3(0.04 * min(s.spec, 1.6));
  vec3 c = dull * (e * sun * creep * mix(1.0, dark, 0.35) + ambient(n) * rooms * near * mix(vec3(1.0), s.c, (1.0 - near) * 0.5));      // light in a corner has met the thing itself more than once
  c += dull * s.c * e * s.through * max(-nl, 0.0);
  c += dull * uFillRgb * clamp((dot(n, uFill) + 0.6) / 1.6, 0.0, 1.0) * near;      // the wide soft light that travels with the camera, so that a face against a window is still a face
  for (int k = 0; k < 4; k++) { vec3 l = uLamp[k].xyz - p; float d2 = dot(l, l) + 0.05; l /= sqrt(d2); vec3 q = uLampRgb[k] * uLamp[k].w / d2; c += dull * q * clamp((dot(n, l) + wrap) / (1.0 + wrap), 0.0, 1.0); }
  float nv = max(dot(n, v), 0.03), a = max(s.rough * s.rough, 0.006); vec3 r = reflect(-v, n), all = allSides(f0, s.rough, nv); float hide = clamp(near + pow(near + nv, exp2(-16.0 * s.rough - 1.0)) - 1.0, 0.0, 1.0);      // hollows hide what would be mirrored in them (after Lagarde)
  c *= 1.0 - all * (metal ? 0.0 : 1.0);
  c += e * gloss_(f0, a, n, v, uSun) + uFillRgb * 0.5 * gloss_(f0, max(a, 0.09), n, v, uFill) * near + around(r, s.rough) * all * hide;
  if (coat > 0.0) { vec3 k = allSides(vec3(0.04), 0.14, nv) * coat; c = c * (1.0 - k) + e * coat * gloss_(vec3(0.04), 0.018, n, v, uSun) + around(r, 0.14) * k * hide; }
  c += s.c * s.sheen * pow(1.0 - nv, 2.5) * (ambient(n) * rooms * near + e * (0.35 + 0.65 * max(nl, 0.0)));
  float edge = 1.0 - nv; c += s.c * e * s.through * 2.2 * edge * edge * pow(max(dot(-v, uSun), 0.0), 2.0);      // against the sun the tips of the hairs light up
  return c;
}`

export const sharedLight = () => ({
  uSun: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() }, uSunRgb: { value: new THREE.Vector3(2.75, 2.3, 1.75) }, uSky: { value: new THREE.Vector3(0.62, 0.72, 0.88) }, uHorizon: { value: new THREE.Vector3(0.70, 0.66, 0.60) }, uFloor: { value: new THREE.Vector3(0.46, 0.32, 0.22) },
  uSunMap: { value: null }, uSunMatrix: { value: new THREE.Matrix4() }, uBlob: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -99, 0, 0)) }, uLamp: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uLampRgb: { value: Array.from({ length: 4 }, () => new THREE.Vector3(1, 0.7, 0.4)) }, uPlace: { value: null }, uPlaced: { value: 0 }, uFar: { value: null }, uFarMatrix: { value: new THREE.Matrix4() }, uFarEye: { value: new THREE.Vector3() }, uSideward: { value: new THREE.Vector3(1, 0, 0) }, uUpward: { value: new THREE.Vector3(0, 1, 0) }, uProbe: { value: null }, uImage: { value: 0 }, uMaps: { value: null }, uTime: { value: 0 }, uNoise: { value: chance() }, uFill: { value: new THREE.Vector3(0.2, 0.4, 1).normalize() }, uFillRgb: { value: new THREE.Vector3(0, 0, 0) },
})
