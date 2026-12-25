// The great blue morpho as near as we come to it, a hand's breadth. Its wing is a picture of slopes (tools/film/morpho_relief.py) with rows of scales that exist in the shader only, its body is built here from the film's
// own measures (../src/assets/morpho.py, body), hair by hair. Wings, body and hairs are one shader, so there is nothing more to compile.
import * as THREE from 'three'
import { TAU, cross, lerp, seeded, smooth } from './maths.js'

/** What lies between the light and the blue: colour over the cosine of the angle, from the film. */
const RAMP = [[0.02795, 0, 0.16], [0.03185, 0.0035, 0.18686], [0.03248, 0.01959, 0.32653], [0.01249, 0.05418, 0.53508], [0.01038, 0.09061, 0.7551], [0.00929, 0.11151, 0.92921], [0.00241, 0.12, 1], [0, 0.12, 1], [0, 0.30979, 1]]
export const fires = /* glsl */ `const vec3 FIRES[9] = vec3[](${RAMP.map((c) => `vec3(${c.join(', ')})`).join(', ').replace(/(\(|, )(\d+)(?=,|\))/g, '$1$2.0')});
vec3 fires(float c) { float p = clamp(c, 0.0, 1.0) * 8.0; int i = min(int(p), 7); return mix(FIRES[i], FIRES[i + 1], p - float(i)); }`

export const GREAT = {
  vertexHead: /* glsl */ `uniform vec3 cameraPosition; uniform float uPixel; out vec3 vOut, vFore;`,
  // vOut and vFore: which way the wing runs outwards and to the head; on a hair vOut is the way it grows. A hair is a ribbon that turns its width to us, and neither hairs nor feelers get thinner than the picture can show.
  vertex: /* glsl */ `
  vOut = mat3(modelMatrix) * vec3(1.0, 0.0, 0.0); vFore = mat3(modelMatrix) * vec3(0.0, 0.0, -1.0);
  if (aData.w > 0.5 && aMorph0.w > 0.5) { vOut = normalize(mat3(modelMatrix) * aMorph0.xyz); vec3 to = cameraPosition - at.xyz, s = cross(vOut, to); at.xyz += s / max(length(s), 1e-4) * (uv.x < 0.0 ? -1.0 : 1.0) * max(abs(uv.x), 0.42 * uPixel * length(to)) * (aData.z > 0.05 && dot(mat3(modelMatrix) * n, to) < 0.0 ? 0.0 : 1.0); }          // those of the wing stand on its upper side only
  else if (aData.w > 0.5) at.xyz += normalize(mat3(modelMatrix) * n) * max(0.70 * uPixel * distance(cameraPosition, at.xyz) - uv.x, 0.0);`,
  sheet: /* glsl */ `
uniform sampler2D uMap, uRelief; uniform float uPixel; in vec3 vOut, vFore; ${fires}
const vec2 CM = vec2(13.45161, 10.64516); const float LONG = 0.028, WIDE = 0.0155;          // the picture of the wing in cm; a scale
vec3 dice(vec2 p) { uvec3 q = uvec3(uint(int(p.x)), uint(int(p.y)), uint(int(p.x)) ^ 1540483477u) * uvec3(1597334673u, 3812015801u, 2798796415u); q = (q.x ^ q.y ^ q.z) * uvec3(1597334673u, 3812015801u, 2798796415u); return vec3(q >> 8u) / 16777215.0; }
// Ridges that run along d (e: across them) throw the light from l to v in a stripe, narrow along them and wide across. x: all of the blue, y: the white sheen in its middle.
vec2 ridges(vec3 l, vec3 v, vec3 n, vec3 d, vec3 e) { vec3 h = l + v; float c = max(dot(h, n), 0.05), a = dot(h, d) / c, b = dot(h, e) / c; a *= a; b *= b; return exp(-vec2(a * 17.4 + b * 2.3, a * 100.0 + b * 5.7)); }

Sheet coat(inout vec3 n, vec3 v) {
  float tone = vData.x, along = vData.y; vec3 N = normalize(vNormal);
  if (vData.z > 0.9) { n = N; return Sheet(vec3(0.030, 0.017, 0.010), vec3(0.0), 0.0, 0.4, 1.0, 0.16, vec3(0.0)); }
  // the body hides the sun from all that lies on our side of it; the ends of the hairs stand out into it
  float lit = smoothstep(-0.25, 0.35, dot(N, SUN) + 0.35 * along); SUNNY = lit; KEPT = lit;
  vec3 c = mix(mix(vec3(0.006, 0.005, 0.006), vec3(0.045, 0.034, 0.032), line01(0.0, 0.30, tone)), vec3(0.105, 0.135, 0.190), line01(0.30, 0.52, tone)); c = mix(mix(c, vec3(0.260, 0.170, 0.100), line01(0.52, 0.70, tone)), vec3(0.80, 0.78, 0.72), line01(0.70, 1.0, tone));
  if (vData.z < 0.2) { vec3 d = normalize(vOut), f = v - d * dot(v, d); n = normalize(N + 0.8 * f / max(length(f), 1e-3)); }
  else n = N;
  // seen against the sun every hair along the outline is a thread of light
  float across = dot(normalize(vOut), SUN); vec3 rim = (c * 1.2 + vec3(0.075, 0.046, 0.020)) * SUN_RGB * SUN_E * max(sunAt(vAt), 0.42) * lit * along * sqrt(max(1.0 - across * across, 0.0)) * (0.10 + 0.9 * pow(max(dot(-v, SUN), 0.0), 2.0)) * step(vData.z, 0.2);
  return Sheet(c * mix(0.35, 1.15, along), c * vec3(1.8, 1.5, 1.1), 0.40 * step(vData.z, 0.2), 0.42, 0.0, 0.2, rim);
}

Sheet sheet(bool under, inout vec3 n, vec3 v) {
  vec2 A = vec2(vUv.x, 1.0 - vUv.y) * CM, ax = dFdx(A), ay = dFdy(A);
  if (vData.w > 0.5) return coat(n, v);
  float px = sqrt(max(dot(ax, ax), dot(ay, ay))) + 1e-6, hind = step(4.80645, A.y), side = under ? 1.0 : -1.0;
  vec2 q = A - mix(vec2(-1.18, 0.25), vec2(-0.23, 10.7365), hind), look = A, tilt = vec2(0.0); float rho = length(q), fine = smoothstep(1.2, 2.6, WIDE / px), own = 0.5, dim = 1.0; vec2 d = q / rho, e = vec2(-d.y, d.x);
  if (fine > 0.0) {        // rows of overlapping scales with their free ends outwards; every row is divided anew, so they keep their size all over the fan
    float row = rho / LONG + 0.8 * sin(A.x * 1.9 + 1.3 * sin(A.y * 1.5)), i = floor(row), b = row - i, w = atan(q.y, q.x) * rho / WIDE / max(row, 1.0), u = w * i + 0.61803 * i * i, a = fract(u) - 0.5;
    if (b > 1.0 - 1.1 * a * a) { i += 1.0; b -= 1.0; u = w * i + 0.61803 * i * i; a = fract(u) - 0.5; }
    vec3 r = dice(vec2(floor(u), i + (under ? 5000.0 : 0.0))); own = r.z;
    look = mix(A, A + d * (0.40 - b) * LONG - e * a * WIDE + (r.xy - 0.5) * 0.044, fine);
    tilt = (d * (0.05 + 0.075 * (r.x - 0.5) + 0.08 * (b - 0.4)) + e * (0.10 * (r.y - 0.5) - 0.6 * a * abs(a))) * fine; dim = mix(1.0, (0.86 + 0.14 * smoothstep(-0.20, 0.30, b)) * (1.0 - 0.12 * smoothstep(0.28, 0.5, abs(a))), fine);
  }
  vec2 k = vec2(1.0 / 6.725806, -1.0 / CM.y), gx = ax * k, gy = ay * k, half_ = vec2(0.5, 1.0); vec3 m = textureGrad(uRelief, vec2(0.0, 1.0) + A * k, gx, gy).rgb; vec2 s = m.rg * 2.0 - 1.0; s = s * abs(s) * 0.9;
  vec3 X = normalize(vOut), Y = normalize(vFore), flat_ = n; vec2 t = s + tilt; n = normalize(n + side * (X * t.x + Y * t.y));
  vec3 old = textureGrad(uMap, (vec2(0.0, 1.0) + look * k) * half_ + vec2(under ? 0.5 : 0.0, 0.0), gx * half_, gy * half_).rgb; old = old * old * mix(vec3(1.0), old, 0.2);
  float tone = mix(1.0, 0.88 + 0.24 * own, fine);
  if (under) return Sheet(old * tone * dim, old * vec3(0.52, 0.34, 0.16), 0.30, 0.62, 0.0, 0.14, vec3(0.0));
  float p = textureGrad(uRelief, vec2(0.0, 1.0) + look * k, gx, gy).b * 2.0 - 1.0, blue = p > 0.0 ? p * p : 0.0, white = p < 0.0 ? p * p : 0.0, root = smoothstep(0.25, 2.3, length(A - vec2(0.12, mix(0.95, 9.93645, hind))) + 0.5 * (own - 0.5) * fine);
  blue = mix(blue, smoothstep(0.0, 0.22, blue - 0.04 - 0.46 * own * own) * max(blue, 0.40), fine); white = mix(white, smoothstep(0.0, 0.20, white - 0.06 - 0.6 * own), fine);      // a scale is blue or it is not: the last ones stand scattered in the black
  vec3 D = X * d.x + Y * d.y; D = normalize(D - n * dot(n, D)); float c = max(dot(n, v), 0.0);
  // the lamp behind us, the gap in the canopy behind us and the wide bright patch above, as wet leaves mirror them
  vec3 E = cross(n, D); vec2 all = vec2(0.80, 0.45) * ridges(normalize(uLamp.xyz - vAt), v, n, D, E) + vec2(0.60, 0.50) * ridges(vec3(-0.3505, 0.5609, 0.7511), v, n, D, E) + vec2(0.65, 0.80) * ridges(vec3(0.6230, 0.7234, 0.3014), v, n, D, E); float shine = 0.12 + all.x, sheen = all.y;
  // the more of it, the shorter the way through the plates: violet, cobalt, azure, and pale cyan where it is brightest
  vec3 hue = mix(vec3(0.014, 0.002, 0.075), vec3(0.018, 0.012, 0.25), line01(0.0, 0.25, shine)); hue = mix(hue, vec3(0.0, 0.050, 0.46), line01(0.25, 0.60, shine)); hue = mix(hue, vec3(0.0, 0.140, 0.70), line01(0.60, 1.0, shine)); hue = mix(hue, vec3(0.0, 0.420, 1.05), line01(1.0, 1.7, shine));
  float sky = min(openness(vAt), 1.2), deep = blue * mix(0.10, 1.0, root), vein = smoothstep(0.16, 0.50, length(s)); vec3 fire = fires(c * 0.85 + 0.15 * shine);
  vec3 ground = mix(vec3(old.r, min(old.g, old.r), min(old.b, old.r)) * tone, vec3(0.92, 0.95, 0.98), white) * dim, light = hue + vec3(0.0, 0.10, 0.18) * sheen + vec3(0.42, 0.58, 0.60) * ease(0.35, 1.05, sheen);
  METAL = 0.24 * fire * deep; PLATES = 0.42;
  return Sheet(ground * (1.0 - 0.7 * blue) + 0.16 * fire * deep * dim * tone, vec3(0.012, 0.130, 0.72) * deep * (1.0 - 0.7 * vein), 0.30, 0.70, 0.0, 0.14, (light * deep + vec3(0.026, 0.020, 0.018) * shine * shine * (1.0 - blue) * (1.0 - white)) * dim * tone * sky + ground * 0.03);
}`,
}

const three = ([x, y, z]) => [x, z, -y], len = (a) => Math.hypot(...a), one = (a) => { const l = len(a) || 1; return a.map((v) => v / l) }

/** Shapes of the film, in its own axes (x right, y to the head, z up), as one mesh for the shader above. Hairs come last and mixed, so that a part of them can be drawn for the whole. */
class Shape {
  constructor() { this.at = []; this.normal = []; this.way = []; this.uv = []; this.data = []; this.index = [] }

  point(p, n, tone, along, kind, way = null, wide = 0) { this.at.push(...three(p)); this.normal.push(...three(n)); this.way.push(...(way ? [...three(way), 1] : [0, 0, 0, 0])); this.uv.push(wide, along); this.data.push(tone, along, kind, 1); return this.at.length / 3 - 1 }

  tube(axis, radius, round, tone, kind) {
    const start = this.at.length / 3
    axis.forEach((c, i) => {
      const t = one(axis[Math.min(i + 1, axis.length - 1)].map((v, k) => v - axis[Math.max(i - 1, 0)][k])), a = one(cross(t, Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), b = cross(a, t)
      for (let j = 0; j < round; j++) { const w = (j / round) * TAU, n = a.map((v, k) => v * Math.cos(w) + b[k] * Math.sin(w)); this.point(c.map((v, k) => v + n[k] * radius[i]), n, typeof tone === 'function' ? tone(i / (axis.length - 1)) : tone, 0.5, kind, null, radius[i]) }
    })
    for (let i = 0; i < axis.length - 1; i++) for (let j = 0; j < round; j++) { const p = start + i * round + j, q = start + i * round + ((j + 1) % round); this.index.push(p, q, p + round, q, q + round, p + round) }
  }

  ball(c, r, round, rings, tone, kind) {
    const start = this.at.length / 3
    for (let i = 0; i <= rings; i++) for (let j = 0; j < round; j++) { const a = (i / rings) * Math.PI, w = (j / round) * TAU, u = [Math.sin(a) * Math.cos(w), Math.cos(a), Math.sin(a) * Math.sin(w)]; this.point(u.map((v, k) => v * r[k] + c[k]), one(u.map((v, k) => v / r[k])), tone, 0.5, kind, null, 1) }
    for (let i = 0; i < rings; i++) for (let j = 0; j < round; j++) { const p = start + i * round + j, q = start + i * round + ((j + 1) % round); this.index.push(p, q, p + round, q, q + round, p + round) }
  }

  hair({ p, d, n, long, wide, sag, tone, kind = 0 }) {
    const at = (t) => p.map((v, k) => v + d[k] * long * t + sag[k] * long * t * t), way = (t) => one(d.map((v, k) => v + 2 * sag[k] * t)), w = wide / 2
    const a = this.point(at(0), n, tone, 0, kind, way(0), -w), b = this.point(at(0), n, tone, 0, kind, way(0), w), c = this.point(at(0.55), n, tone, 0.55, kind, way(0.55), -w * 0.66), e = this.point(at(0.55), n, tone, 0.55, kind, way(0.55), w * 0.66), f = this.point(at(1), n, tone, 1, kind, way(1), w * 0.1)
    this.index.push(a, b, c, b, e, c, c, e, f)
  }

  geometry() {
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.at, 3], ['normal', this.normal, 3], ['aMorph0', this.way, 4], ['uv', this.uv, 2], ['aData', this.data, 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n))
    g.setIndex(this.index); return g
  }
}

/** Thorax, head, abdomen, eyes, feelers with their clubs, palps, folded legs, tongue, and the fur on them. solid: how many corners come before the first hair. */
export function body(detail = 1) {
  const s = new Shape(), r = seeded(303), bell = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r()), S = (a, b, x) => smooth(a, b, x)
  const thorax = [[0, 0.18, 0.02], [0.31, 0.52, 0.31]], head = [[0, 0.80, 0.03], [0.165, 0.15, 0.15]], rows = 28
  s.ball(...thorax, 18, 12, 0.22, 0); s.ball(...head, 14, 9, 0.2, 0)
  const spine = (u) => [0, -0.20 - 2.05 * u, -0.16 * Math.sin(2.2 * u)], thick = (u) => { const ring = (u * 8.2) % 1; return 0.215 * (1 - 0.62 * u ** 2.2) * (0.80 + 0.24 * S(0, 0.22, u)) * (1 + 0.075 * (ring - 0.5) - 0.10 * Math.exp(-((Math.min(ring, 1 - ring) / 0.07) ** 2))) * (1 - 0.8 * S(0.93, 1, u) ** 2) }
  const line = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)))
  s.tube(line(rows, spine), line(rows, thick), 14, 0.2, 0)
  for (const x of [-1, 1]) {
    s.ball([x * 0.118, 0.845, 0.050], [0.088, 0.112, 0.118], 12, 8, 0.2, 1)
    s.tube(line(30, (t) => [x * (0.060 + 0.95 * t ** 0.9 - 0.10 * t ** 3), 0.90 + 2.05 * t - 0.12 * t * t, 0.13 + 0.62 * t - 0.42 * t ** 2.4]), line(30, (t) => 0.0125 + 0.017 * S(0.84, 0.97, t) * (1 - 0.7 * S(0.97, 1, t))), 6, (t) => 0.30 + 0.32 * S(0.86, 0.95, t), 0.5)
    s.tube(line(6, (t) => [x * (0.055 + 0.02 * t), 0.90 + 0.20 * t, -0.03 + 0.20 * t ** 1.4]), line(6, (t) => 0.036 * (1 - 0.75 * t)), 6, 0.35, 0)
    for (const [y, [a, b], [c, e]] of [[0.34, [0.24, 0.30], [0.16, 0.02]], [0.05, [0.30, -0.12], [0.18, -0.62]]]) {
      const knee = new THREE.CatmullRomCurve3([[x * 0.12, y, -0.18], [x * (0.12 + a * 0.7), y + b, -0.34], [x * c, y + e, -0.40], [x * c * 0.8, y + e - 0.22, -0.30]].map((q) => new THREE.Vector3(...q))).getPoints(11).map((q) => q.toArray())
      s.tube(knee, line(12, (t) => lerp(0.026, 0.011, t)), 5, 0.32, 0.5)
    }
  }
  s.tube(line(34, (t) => { const a = t * 4.4 * Math.PI, k = 0.085 - 0.0050 * a; return [0, 0.93 + k * Math.sin(a), -0.09 - k * Math.cos(a)] }), line(34, () => 0.0095), 5, 0.3, 0.5)
  const solid = s.index.length, hairs = [], fur = (many, where, long, back, [low, high], wide, sag = [0, -0.10, -0.12]) => {
    for (let i = 0; i < many * detail; i++) {
      const [p, n] = where(); if (!p) continue
      const up = S(-0.1, 0.25, p[2]), tone = Math.min(0.85, Math.max(0, lerp(low, high, up) + 0.13 * bell())); hairs.push({ p: p.map((v, k) => v - n[k] * 0.01), d: [n[0] + 0.2 * bell(), n[1] + back + 0.2 * bell(), n[2] + 0.2 * bell()], n, long: long * lerp(0.5, 1.3, r()), wide, sag, tone })
    }
  }
  const on = ([c, q]) => () => { const u = one([bell(), bell(), bell()]); return [u.map((v, k) => v * q[k] + c[k]), one(u.map((v, k) => v / q[k]))] }
  fur(2900, on(thorax), 0.25, -0.75, [0.60, 0.36], 0.0095)
  fur(620, () => { const [p, n] = on(head)(); return Math.hypot(Math.abs(p[0]) - 0.118, p[1] - 0.845) > 0.09 ? [p, n] : [] }, 0.14, 0.15, [0.62, 0.30], 0.0085)
  fur(1900, () => { const u = r() ** 1.15, w = r() * TAU, n = [Math.cos(w), 0, Math.sin(w)], c = spine(u), k = thick(u); return [[n[0] * k, c[1], c[2] + n[2] * k], n] }, 0.115, -1.35, [0.66, 0.26], 0.0085)
  for (let i = hairs.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [hairs[i], hairs[j]] = [hairs[j], hairs[i]] }
  hairs.forEach((h) => s.hair(h)); const g = s.geometry(); return { geometry: g, solid, all: s.index.length }
}

/** The long soft hairs at the root of a wing and, on the hind wing, along the body. They hang on the wing and go with it. */
export function mane(detail = 1) {
  const s = new Shape(), r = seeded(71), bell = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r())
  const inner = (y) => { const Y = [0, 1.1, 2.0, 3.0, 3.9], X = [0.05, 0.14, 0.34, 0.66, 1.12]; let k = 0; while (k < 3 && y > Y[k + 1]) k++; return lerp(X[k], X[k + 1], (y - Y[k]) / (Y[k + 1] - Y[k])) }
  for (let i = 0; i < 640 * detail; i++) {
    const fore = i % 3 === 0, a = r() ** 1.6, b = r(), y = fore ? 0.12 + 0.18 * (b - 0.5) + 0.62 * a * b : -0.1 - 3.3 * a, x = fore ? 0.10 + 1.15 * a : inner(-y) + (0.10 + 0.62 * b) * (1 - 0.35 * a)
    const z = fore ? 0.045 + 0.085 * x : -0.30 * Math.exp(-x / 0.42) * smooth(0.1, 1.6, -y) + 0.055 * x - 0.03 + 0.018 * (y + 1.2)
    s.hair({ p: [x, y, z + 0.004], d: [0.55 + 0.13 * bell(), (fore ? 0.45 : -1) + 0.13 * bell(), 0.16 + 0.13 * bell()], n: [0, 0, 1], long: lerp(0.16, 0.42, r()) * (fore ? 0.75 : 1), wide: 0.0095, sag: [0, 0, -0.16], tone: Math.min(0.72, Math.max(0.05, 0.36 + 0.16 * bell())), kind: 0.1 })
  }
  return { geometry: s.geometry(), solid: 0, all: s.index.length }
}
