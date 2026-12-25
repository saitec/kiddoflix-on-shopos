// The film's own plants, read from one file: 63 shapes, four levels of detail, and the painted maps of seven kinds of leaves.
import * as THREE from 'three'
import { grab, grabJSON, grabPicture } from './load.js'

const LEAF_MAPS = ['paddle', 'glossy', 'split', 'fern', 'sprig', 'undergrowth', 'bromeliad']

export async function loadShapes(base) {
  const [info, bytes, ...maps] = await Promise.all([
    grabJSON(base + 'plants.json'), grab(base + 'plants.bin'),
    ...LEAF_MAPS.map((k) => grabPicture(`${base}leaf_${k}.jpg`, { colorSpaceConversion: 'none' })),
  ])
  const shapes = info.kits.map((k) => {
    const [at, m] = k.vertices, part = (Type, from, size) => new THREE.BufferAttribute(new Type(bytes, at + from * m, size * m), size, true)
    const attributes = { position: part(Int16Array, 0, 4), normal: part(Int8Array, 8, 4), uv: part(Uint16Array, 12, 2), aFront: part(Uint8Array, 16, 4), aThrough: part(Uint8Array, 20, 4) }
    const wide = k.vertices[1] > 65535 ? Uint32Array : Uint16Array
    return { name: k.name, extent: k.extent, attributes, levels: k.levels.map(([from, n]) => new THREE.BufferAttribute(new wide(bytes, from, n), 1)) }
  })
  return { shapes: [...shapes, stem()], ...leafMaps(maps), ramps: leafRamps(info.ramps) }
}

/** What the film's heliconias stand on, which ended where its picture ended: a stem of leaf sheaths, one out of the other, four metres down from the origin. set.js puts one under each of them. */
function stem(extent = 400) {
  const at = [], normal = [], uv = [], front = [], through = [], levels = [], tone = (c) => c.map((v) => Math.round(v))
  const ring = (z, r, slope, sides, dark) => { for (let k = 0; k <= sides; k++) { const a = (k / sides) * 2 * Math.PI, l = Math.hypot(1, slope), x = Math.cos(a), y = Math.sin(a), bend = [2.2 * Math.sin(z / 47) * Math.min(1, z / 30), 1.8 * Math.sin(z / 71) * Math.min(1, z / 30)]
    at.push(...[x * r + bend[0], y * r + bend[1], z, 0].map((v) => Math.round((v / extent) * 32767))); normal.push(...[x / l, y / l, -slope / l].map((v) => Math.round(v * 127)), 7); uv.push(0, 0); const f = (1 - 0.3 * dark) * (0.36 + 0.64 * Math.exp(-Math.max(0, z) / 60)), dry = 1 - Math.exp(-Math.max(0, z) / 110); front.push(...tone([(79 + 26 * dry) * f, (109 - 8 * dry) * f, (37 + 8 * dry) * f]), 31); through.push(...tone([79 * f, 109 * f, 37 * f]), 178) } }
  for (const [sides, cut] of [[12, 1], [7, 1], [5, 2], [3, 9]]) {
    const index = [], first = at.length / 4, rings = []; let r = 0.62
    // a sheath: its open end is a lip a little wider than what comes out of it, then it widens slowly to the next one
    for (const [n, z] of [-1.6, 17, 46, 92, 160, 255].entries()) { if (n % cut) continue; rings.push([z, r * 0.93, 1.2, 1], [z + 0.12, r + 0.05, 0, 0]); r += 0.16 }
    rings.push([extent - 2, r + 0.05, 0, 0]); rings.forEach((q) => ring(q[0], q[1], q[2], sides, q[3]))
    for (let j = 0; j + 1 < rings.length; j++) for (let k = 0; k < sides; k++) { const a = first + j * (sides + 1) + k, b = a + sides + 1; index.push(a, a + 1, b, a + 1, b + 1, b) }
    levels.push(new THREE.BufferAttribute(new Uint16Array(index), 1))
  }
  const part = (Type, list, size) => new THREE.BufferAttribute(new Type(list), size, true)
  return { name: 'stem', extent, levels, attributes: { position: part(Int16Array, at, 4), normal: part(Int8Array, normal, 4), uv: part(Uint16Array, uv, 2), aFront: part(Uint8Array, front, 4), aThrough: part(Uint8Array, through, 4) } }
}

/** Seven pictures of different sizes become layers of one: red how thick the veins are, green the relief, blue the pigment. Without the raindrops the film paints into them: those are drawn by forest.js and beads.js. */
function leafMaps(images, w = 512, h = 1024) {
  const canvas = new OffscreenCanvas(w, h), c = canvas.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }), data = new Uint8Array(w * h * 4 * images.length), W = w / 2, H = h / 2, puff = new Uint8Array(W * H * 2 * images.length)
  c.imageSmoothingQuality = 'high'
  images.forEach((im, k) => {
    c.drawImage(im, 0, 0, w, h); const d = c.getImageData(0, 0, w, h).data; data.set(d, k * w * h * 4); im.close()
    puff.set(padding(d, w, W, H), k * W * H * 2)
  })
  const leaves = new THREE.DataArrayTexture(data, w, h, images.length), pads = new THREE.DataArrayTexture(puff, W, H, images.length)
  leaves.generateMipmaps = pads.generateMipmaps = true; leaves.minFilter = pads.minFilter = THREE.LinearMipmapLinearFilter; leaves.magFilter = pads.magFilter = THREE.LinearFilter; leaves.anisotropy = 4; leaves.needsUpdate = true
  pads.format = THREE.RGFormat; pads.unpackAlignment = 1; pads.needsUpdate = true
  return { leaves, pads }
}

/** Between its side veins a leaf is padded like a quilt. The film's near leaves have that in their mesh; here it is found from the veins: soften them, and what is left are the valleys. Two slopes, 128 is level. */
function padding(d, w, W, H) {
  let a = new Float32Array(W * H), b = new Float32Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = d[(y * 2 * w + x * 2) * 4] / 255; a[y * W + x] = Math.max(0, v - 0.30) }      // only the thick veins pull
  const run = (from, to, n, m, step, next, r) => { for (let j = 0; j < m; j++) { let s = 0; const at = (i) => from[j * next + Math.min(n - 1, Math.max(0, i)) * step]; for (let i = -r; i <= r; i++) s += at(i); for (let i = 0; i < n; i++) { to[j * next + i * step] = s / (2 * r + 1); s += at(i + r + 1) - at(i - r) } } }
  for (const r of [3, 5, 7]) { run(a, b, W, H, 1, W, r); run(b, a, H, W, W, 1, r) }
  const out = new Uint8Array(W * H * 2), low = (x) => 1 - Math.exp(-7 * x)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const l = low(a[y * W + Math.max(0, x - 1)]), r = low(a[y * W + Math.min(W - 1, x + 1)]), u = low(a[Math.max(0, y - 1) * W + x]), v = low(a[Math.min(H - 1, y + 1) * W + x])
    out[(y * W + x) * 2] = Math.max(0, Math.min(255, 128 + (l - r) * 1270)); out[(y * W + x) * 2 + 1] = Math.max(0, Math.min(255, 128 + (u - v) * 1270))      // +-0.1 a texel pair
  }
  return out
}

/** Every kind of leaf has two ramps over a number that is different for every leaf: the green it shows and the green that shines through. */
function leafRamps(ramps, w = 64) {
  const data = new Uint8Array(w * LEAF_MAPS.length * 2 * 4)
  LEAF_MAPS.forEach((k, row) => [0, 1].forEach((side) => {
    const stops = ramps[k][side]
    for (let x = 0; x < w; x++) {
      const at = (x + 0.5) / w, i = Math.max(1, stops.findIndex((s) => s[0] >= at)), a = stops[i - 1], b = stops[i], u = Math.min(1, Math.max(0, (at - a[0]) / (b[0] - a[0])))
      data.set([1, 2, 3].map((c) => Math.round(255 * Math.sqrt(a[c] + (b[c] - a[c]) * u))).concat(255), ((row * 2 + side) * w + x) * 4)
    }
  }))
  const t = new THREE.DataTexture(data, w, LEAF_MAPS.length * 2)
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true
  return t
}

const v4 = (a, w) => `vec4(${[...a, w].map((x) => x.toFixed(4)).join(', ')})`
// vein colour and share, absorption and share of light that goes through, midrib and roughness, back and wetness, roughness of the water film, relief. From leaf_mat() in ../../src/assets/foliage.py.
const RECIPE = {
  paddle: [[0.17, 0.27, 0.05], 0.42, [1.7, 1.15, 2.0], 0.55, [0.40, 0.50, 0.17], 0.36, [0.10, 0.17, 0.05], 0.9, 0.07, 1.0],
  glossy: [[0.20, 0.30, 0.07], 0.55, [2.1, 1.45, 2.4], 0.5, [0.27, 0.37, 0.095], 0.34, [0.10, 0.17, 0.05], 1.0, 0.055, 1.15],
  split: [[0.20, 0.30, 0.07], 0.55, [2.1, 1.45, 2.4], 0.5, [0.27, 0.37, 0.095], 0.36, [0.10, 0.17, 0.05], 0.85, 0.075, 0.9],
  fern: [[0.17, 0.27, 0.05], 0.5, [2.1, 1.45, 2.4], 0.55, [0.27, 0.37, 0.095], 0.42, [0.11, 0.18, 0.045], 0.6, 0.12, 0.8],
  sprig: [[0.20, 0.30, 0.07], 0.55, [2.1, 1.45, 2.4], 0.5, [0.27, 0.37, 0.095], 0.38, [0.10, 0.17, 0.05], 0.8, 0.09, 1.0],
  undergrowth: [[0.24, 0.36, 0.12], 0.6, [2.1, 1.45, 2.4], 0.5, [0.27, 0.37, 0.095], 0.45, [0.10, 0.17, 0.05], 0.65, 0.12, 1.0],
  bromeliad: [[0.20, 0.30, 0.07], 0.55, [1.2, 0.9, 1.6], 0.42, [0.27, 0.37, 0.095], 0.38, [0.13, 0.17, 0.10], 0.75, 0.09, 1.0],
}
const list = LEAF_MAPS.map((k) => RECIPE[k]), n = list.length

export const leaf = /* glsl */ `
uniform mediump sampler2DArray uLeaves, uPads;
uniform sampler2D uRamps;
const vec4 VEIN[${n}] = vec4[](${list.map((r) => v4(r[0], r[1])).join(', ')});
const vec4 ABSORB[${n}] = vec4[](${list.map((r) => v4(r[2], r[3])).join(', ')});
const vec4 RIB[${n}] = vec4[](${list.map((r) => v4(r[4], r[5])).join(', ')});
const vec4 UNDER[${n}] = vec4[](${list.map((r) => v4(r[6], r[7])).join(', ')});
const float PADS[${n}] = float[](${[0.06, 0.25, 0.18, 0.03, 0.12, 0.22, 0.0].map((v) => v.toFixed(3)).join(', ')});      // how high they stand, cm
const vec2 FILM[${n}] = vec2[](${list.map((r) => `vec2(${r[8].toFixed(4)}, ${r[9].toFixed(4)})`).join(', ')});

float span(float x, float a, float b, float c, float d) { return mix(c, d, clamp((x - a) / (b - a), 0.0, 1.0)); }
vec3 ramp(int k, float side, float x) { vec3 c = texture(uRamps, vec2(x * ${(63 / 64).toFixed(6)} + ${(0.5 / 64).toFixed(6)}, (float(k * 2) + side + 0.5) / ${(n * 2).toFixed(1)})).rgb; return c * c; }

struct Skin { vec3 front, through; float t, rough, wet, film; };

// The film's leaf, per pixel. own: a number for this leaf; heart: how far a bromeliad has blushed.
Skin leafSkin(int k, vec3 map, float own, float heart, bool under) {
  Skin s;
  float k1 = fract(own), k2 = fract(k1 * 7.31), ill = span(fract(k1 * 13.7), 0.45, 0.55, 0.0, 1.0), shade = span(map.b, 0.2, 0.9, 0.62, 1.42) * mix(0.75, 1.22, k2);
  float core = smoothstep(0.82, 1.0, map.r), dull = span(map.b, 0.17, 0.06, 0.0, 1.0) * ill, halo = span(map.b, 0.31, 0.21, 0.0, 1.0) * ill * 0.55;
  vec3 f = mix(ramp(k, 0.0, k1) * shade, VEIN[k].rgb, map.r * VEIN[k].a);
  f = mix(f, RIB[k].rgb, core * 0.75);
  if (under) f = mix(f, mix(UNDER[k].rgb, VEIN[k].rgb, map.r * 0.6), 0.45);
  vec3 g = ramp(k, 1.0, k1) * shade * exp(-ABSORB[k].rgb * map.r);
  g = mix(g, RIB[k].rgb * 0.9, core * 0.6);
  if (k == 6) { f = mix(f, vec3(0.44, 0.004, 0.040), heart); g = mix(g, mix(vec3(0.86, 0.012, 0.055), vec3(0.44, 0.004, 0.040), map.r * 0.5), heart); }
  s.front = mix(mix(f, vec3(0.30, 0.27, 0.035), halo), vec3(0.20, 0.128, 0.060), dull);
  s.through = mix(mix(g, vec3(0.62, 0.56, 0.060), halo), vec3(0.15, 0.1216, 0.090), dull);
  s.t = ABSORB[k].a;
  s.rough = span(map.b, 0.25, 0.8, RIB[k].a + 0.10, RIB[k].a - 0.08);
  s.wet = mix(0.55, 1.0, k2) * UNDER[k].a * (under ? 0.45 : 1.0);
  s.film = FILM[k].x;
  return s;
}

// Relief from a height that was read three times: here, one pixel to the right and one up. In centimetres, so it is right at any distance.
vec3 relief(vec3 p, vec3 n, float h, float hx, float hy) {
  vec3 dx = dFdx(p), dy = dFdy(p), r1 = cross(dy, n), r2 = cross(n, dx);
  float d = dot(dx, r1);
  vec3 m = abs(d) * n - sign(d) * ((hx - h) * r1 + (hy - h) * r2); float l = dot(m, m);
  return l > 1e-20 ? m / sqrt(l) : n;
}
`
