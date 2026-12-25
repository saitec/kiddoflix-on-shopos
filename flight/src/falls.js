// Two falls that run off great leaves, and the way between them. The water leaves the edge of a leaf in threads of every width. Each lump of it keeps the place and the push it left with,
// so every wave runs down with the water and stretches as it gets faster; threads meet, part and tear into drops, and where they land there is spray.
import * as THREE from 'three'
import { EXACT, light, surface } from './glsl.js'
import { add, dot, facing, lerp, scale, seeded, sub, turn, unit } from './maths.js'
import { film } from './skin.js'
import { FALLS } from './story.js'
import { airy, late, lateUniforms, rain, water } from './water.js'

const { at } = FALLS, axis = unit(FALLS.axis), side = unit([-axis[2], 0, axis[0]]), FIRST = 45, PULL = 981      // side points to the right; FIRST: how fast the water leaves the leaf, cm/s
const heading = Math.atan2(side[0], -side[2]), glsl = (v) => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`

// The leaves reach in from both sides, the edge that looks at us the lower one. The first two give the water, the others stand behind and above them.
const LEAVES = [
  { kit: 'foliage_paddle_1', s: 1, scale: 0.86, out: 85, up: 24, back: 3, yaw: 0.04, pitch: 0.04, roll: -0.36 }, { kit: 'foliage_paddle_3', s: -1, scale: 0.94, out: 84, up: 25, back: 3, yaw: -0.02, pitch: 0.02, roll: -0.40 },
  { kit: 'foliage_paddle_3', s: 1, scale: 0.70, out: 92, up: 44, back: 15, yaw: 0.16, pitch: -0.06, roll: 0.10 }, { kit: 'foliage_paddle_1', s: -1, scale: 0.72, out: 88, up: 42, back: 16, yaw: 0.14, pitch: -0.02, roll: 0.06 },
].map(({ s, out, up, back, yaw, pitch, roll, ...leaf }) => ({ ...leaf, s, sway: 0.004, turn: facing(heading + (s > 0 ? Math.PI : 0) + s * yaw, pitch, s * roll), at: add(add([at[0], up, at[2]], scale(side, s * out)), scale(axis, back)) }))

/** The edge the water runs over, from the opening outwards: [how far to the side, height, along the way]. */
function brim({ shapes }, { kit, s, scale: size, at: from, turn: q }) {
  const { extent, attributes } = shapes.find((k) => k.name === kit), p = attributes.position.array, e = (extent / 32767) * size, off = sub(from, at), best = []
  for (let i = 0; i < p.length; i += 4) { const v = add(turn(q, [p[i] * e, p[i + 1] * e, p[i + 2] * e]), off), u = dot(v, side) * s, w = dot(v, axis), j = Math.floor(u / 2); if (u > 6 && u < 48 && (!best[j] || w < best[j][2])) best[j] = [u, v[1] + at[1], w] }
  return best.filter(Boolean)
}
const along = (edge, u) => { let i = 0; while (i < edge.length - 2 && edge[i + 1][0] < u) i++; const a = edge[i], b = edge[i + 1], k = Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0]))); return [lerp(a[1], b[1], k), lerp(a[2], b[2], k)] }

const CELL = 2, NU = 48, NW = 16                              // cm; how much ground is looked at, 48 to each side and 32 along
/** What lies under the falls: the highest leaf in every cell, for the water to land on. */
function ground({ set: { plants }, shapes, ball }, deepest = -84) {
  const high = new Float32Array(NU * NW).fill(deepest), low = [at[0], 0, at[2]], V = new Float32Array(3 * 12000)
  for (let i = 0; i < plants.n; i++) {
    const c = sub(ball.subarray(i * 4, i * 4 + 3), low), r = ball[i * 4 + 3], u = dot(c, side), w = dot(c, axis)
    if (Math.abs(u) > NU + r || w > 12 + r || w < -20 - r || c[1] - r > 30) continue
    const { extent, attributes, levels } = shapes[plants.kit[i]], p = attributes.position.array, index = levels[Math.min(1, levels.length - 1)].array, e = (extent / 32767) * plants.scale[i], q = plants.turn.subarray(i * 4, i * 4 + 4), from = sub(plants.at.subarray(i * 3, i * 3 + 3), low)
    for (let j = 0; j < p.length / 4; j++) { const v = add(turn(q, [p[j * 4] * e, p[j * 4 + 1] * e, p[j * 4 + 2] * e]), from); V[j * 3] = (dot(v, side) + NU) / CELL; V[j * 3 + 1] = v[1]; V[j * 3 + 2] = (dot(v, axis) + 20) / CELL }
    for (let j = 0; j < index.length; j += 3) {
      const [a, b, d] = [index[j] * 3, index[j + 1] * 3, index[j + 2] * 3], x = V[a], z = V[a + 2], ux = V[b] - x, uz = V[b + 2] - z, vx = V[d] - x, vz = V[d + 2] - z, area = ux * vz - vx * uz
      if (Math.abs(area) < 1e-6) continue
      for (let k = Math.max(0, Math.ceil(Math.min(z, V[b + 2], V[d + 2]) - 0.5)); k <= Math.min(NW - 1, Math.max(z, V[b + 2], V[d + 2]) - 0.5); k++) for (let m = Math.max(0, Math.ceil(Math.min(x, V[b], V[d]) - 0.5)); m <= Math.min(NU - 1, Math.max(x, V[b], V[d]) - 0.5); m++) {
        const px = m + 0.5 - x, pz = k + 0.5 - z, f = (px * vz - vx * pz) / area, g = (ux * pz - px * uz) / area
        if (f < 0 || g < 0 || f + g > 1) continue
        const y = V[a + 1] + f * (V[b + 1] - V[a + 1]) + g * (V[d + 1] - V[a + 1]); if (y < 24 && y > high[k * NU + m]) high[k * NU + m] = y
      }
    }
  }
  return (u, w) => high[Math.min(NW - 1, Math.max(0, Math.floor((w + 20) / CELL))) * NU + Math.min(NU - 1, Math.max(0, Math.floor((u + NU) / CELL)))]
}

const hum = 'float hum(float x) { return 0.6 * sin(x * 2.1) + 0.4 * sin(x * 5.3 + 1.0); }'
const PLACE = `const vec3 AT = ${glsl([at[0], 0, at[2]])}, SIDE = ${glsl(side)}, AXIS = ${glsl(axis)}; ${hum}`

const threadVertex = /* glsl */ `${EXACT}
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float uPixel, uWorld, uFocus, uOpening, uFocal; uniform sampler2D uBehind;
in vec2 corner; in vec4 iFrom, iWay; out vec3 vAt, vAlong; out vec4 vRun, vSize, vBack, vFront; out float vSun; flat out vec2 vOwn; ${light} ${airy} ${PLACE}
vec3 way(float h, out float t) {
  t = (sqrt(${FIRST * FIRST}.0 + ${2 * PULL}.0 * h) - ${FIRST}.0) / ${PULL}.0; float s = uWorld - t, a = iWay.y;
  float u = iFrom.x + 0.30 * hum(s * 0.8 + a) + (6.0 * hum(s * 1.6 + a * 3.1) + 3.0 * hum(s * 4.1 + a)) * t + iWay.x * smoothstep(0.02, 0.17, t), w = iFrom.z - (11.0 + 6.0 * hum(s * 1.3 + a * 1.7)) * t;
  return AT + SIDE * u + AXIS * w + vec3(0.0, iFrom.y - h, 0.0);
}
void main() {
  float t, t1, h = iWay.z * pow(corner.y, 1.6); vec3 p = way(h, t), T = normalize(way(h + 0.6, t1) - p), to = cameraPosition - p; float d = length(to), px = uPixel * d, blur = max(0.5 * uFocal * uOpening * abs(1.0 / uFocus - 1.0 / d) * px, 0.7 * px);
  float fast = ${FIRST}.0 + ${PULL}.0 * t;
  #ifdef VEIL
  float r = iFrom.w * (1.0 + 1.2 * t), flatly = smoothstep(14.0, 62.0, d), wide = r;      // from close by one sees the threads and drops themselves
  #else
  float r = iFrom.w * sqrt(${FIRST}.0 / fast), flatly = 1.0 + (2.0 + 1.2 * hum(uWorld * 0.9 + iWay.y * 5.0)) * exp(-h / (2.0 + 7.0 * iFrom.w)), wide = r * 1.9 * flatly + blur;      // it leaves the edge as a flat tongue and draws together
  #endif
  vec3 X = normalize(cross(T, to / d)); vAt = p; vAlong = T; vRun = vec4(t, uWorld - t, h, fast); vSize = vec4(corner.x * wide, r, blur, flatly); vOwn = iWay.yw;
  gl_Position = projectionMatrix * viewMatrix * vec4(p + X * corner.x * wide, 1.0);
  vec2 uv = clamp(gl_Position.xy / max(gl_Position.w, 1.0) * 0.5 + 0.5, 0.02, 0.98); airAt(p, textureLod(uBehind, uv, 3.0).a, vBack, vFront);
  // the fall is some centimetres deep, and leaves let light through: no hard shadow lies on it
  vSun = 0.0; for (int k = 0; k < 9; k++) vSun += sunAt(p + SIDE * float(k % 3 - 1) * 2.6 + AXIS * float(k / 3 - 1) * 2.4 + vec3(0.0, float((k * 5) % 9 - 4) * 1.1, 0.0)) / 9.0; vSun = 0.16 + 0.84 * vSun;
}`

const threadHead = /* glsl */ `${EXACT}
uniform vec3 cameraPosition; uniform float uPixel; in vec3 vAt, vAlong; in vec4 vRun, vSize, vBack, vFront; in float vSun; flat in vec2 vOwn; out vec4 colour;
${light}
${surface}
${film}
${water}
${late}
vec3 there(vec3 d, float lod) { vec3 q = mat3(viewMatrix) * d; float s = length(q.xy), b = 0.60 * (1.0 - exp(-atan(s, -q.z) / 0.60)); vec2 uv = 0.5 + 0.5 * (s > 1e-4 ? q.xy / s : vec2(0.0)) * tan(b) * vec2(projectionMatrix[0][0], projectionMatrix[1][1]); return textureLod(uBehind, 1.0 - abs(mod(uv, 2.0) - 1.0), lod).rgb * vBack.a + vBack.rgb; }`

const threadFragment = /* glsl */ `${threadHead}
float some(float x) { return fract(sin(x * 91.7) * 4375.5); }
${hum}
// A row of drops, so many a second: each as round as the short smear of a picture leaves it. y: how far beside the thread it hangs.
vec2 row(float s, float rate, float seed, float small, float big) {
  float p = s * rate + seed, j = floor(p), a = some(j + seed), b = some(j * 1.7 + seed + 3.1), r = a < 0.16 ? 0.0 : mix(small, big, b * b), d = (p - j - 0.5 - 0.44 * (a - 0.58)) / max((vSize.y * r + 0.0016 * vRun.w) * rate / vRun.w, 1e-3);
  return vec2(r * sqrt(max(1.0 - d * d, 0.0)), (b - 0.5) * 0.9);
}
// How thick it is where the water left at time s: waves of every length run down it, then it ties itself off, tears, and only drops are left.
vec2 thick(float s) {
  float t = vRun.x, own = vOwn.x, grow = smoothstep(vOwn.y * 0.3, vOwn.y, t), late = smoothstep(vOwn.y * 0.9, vOwn.y + 0.10, t);
  // a rope of water is a twisted band: now one sees its broad side, now the narrow one, and it sways as it turns
  float twist = sin(s * 74.0 + own * 9.0 + 2.2 * hum(s * 13.0 + own)), wave = 1.0 + (0.30 * twist + 0.26 * hum(s * 57.0 + own * 5.0) + 0.20 * hum(s * 143.0 + own * 3.0)) * mix(0.55, 1.35, grow), sway = 0.34 * hum(s * 41.0 + own * 2.0) * smoothstep(0.03, 0.14, t);
  vec2 a = row(s, 26.0, own * 7.0, 0.8, 1.55), b = row(s, 61.0, own * 11.0, 0.22, 0.7), c = a.x > b.x ? a : b;
  float neck = max(wave, 0.16) * (1.0 - late);
  return neck > c.x * grow ? vec2(neck, sway) : vec2(c.x * grow, mix(sway, c.y, late));
}
void main() {
  float free = open(vAt); if (free < 0.01) discard;
  float t = vRun.x, s = vRun.y, e = vSize.z, ds = max(0.12, 0.6 * e) / vRun.w; vec2 mid = thick(s), over = thick(s - ds), under = thick(s + ds);
  float k = 0.5 * mid.x + 0.25 * (over.x + under.x), R = vSize.y * k * vSize.w, slope = -vSize.y * (under.x - over.x) / (2.0 * ds * vRun.w), x = vSize.x - vSize.y * mid.y, soft = smoothstep(0.25, 1.1, e / max(R, 1e-3)); if (R < 1e-3) discard;
  float cover = smoothstep(R + e, max(R - e, -e), abs(x)) * min(1.3 * R / e, 1.0) * smoothstep(0.15, 1.1, vRun.z - 0.25 * abs(x)) * free; cover *= 1.0 - 0.45 * soft; if (cover < 0.01) discard;
  vec3 v = normalize(cameraPosition - vAt), T = normalize(vAlong), X = normalize(cross(T, v)), V = cross(X, T); float q = clamp(x / (R + 0.5 * e), -0.97, 0.97), up = sqrt(1.0 - q * q);
  // small waves on its skin, which the water carries down
  vec3 at1 = vec3(x * 1.1 + vOwn.x, s * 20.0, 0.3), at2 = vec3(x * 2.0 - vOwn.x, s * 62.0, 0.8);
  vec2 ripple = ((vec2(grain(at1, 2.0), grain(at1 + 0.5, 2.0)) - 0.5) * 1.5 + (vec2(grain(at2, 2.0), grain(at2 + 0.5, 2.0)) - 0.5) * 0.9) * smoothstep(0.7, 3.0, vSize.w * vSize.y / uPixel * 0.02) * (1.0 - soft);
  vec3 n0 = normalize(X * (q / vSize.w + ripple.x) + V * up), n = normalize(n0 - T * (slope + ripple.y)), o = normalize(throughThread(n0, v, T) + T * (slope + ripple.y) * 0.66 * up), r = reflect(-v, n);
  float c = max(dot(n, v), 0.0), turn = 1.0 - sqrt(1.0 - q * q * 0.98), band = mix(ease(0.30, 0.56, turn) * ease(0.95, 0.72, turn), 0.3, soft), wide = R / (uPixel * distance(cameraPosition, vAt)), lod = max(log2(uScreen.y * 0.14 / max(wide, 1.0)), 0.0) + 2.5 * soft;
  // the sun runs down it as a fine line, broken where the skin is calm, and stands in every bead as a point
  float to = dot(o, SUN) - 1.0, rough = smoothstep(0.02, 0.20, t); vec2 east = normalize(SUN.xz); float line = exp((dot(o.xz / max(length(o.xz), 1e-3), east) - 1.0) * 90.0) * exp(-3.0 * abs(o.y - SUN.y)), back = exp((dot(r.xz / max(length(r.xz), 1e-3), east) - 1.0) * 220.0);
  float spark = 30.0 * exp(to * 150.0) + 24.0 * exp((dot(r, SUN) - 1.0) * 180.0) + (3.4 * line + 1.5 * back) * mix(0.35, 1.0, rough) * smoothstep(0.30, 0.62, grain(vec3(vOwn.x, s * 6.0, 0.2), 3.0));
  // where it is stirred up it is white: the light of the sun and of the sky in countless small faces
  float white = smoothstep(0.50, 0.85, grain(vec3(x * 2.6 + vOwn.x, s * 5.2, vOwn.x * 3.0), 3.0)) * mix(0.04, 0.42, rough);
  vec3 lit = sprayed(v) * 0.7 * vSun + skyOn(vec3(0.0, 1.0, 0.0)) * openness(vAt) / PI; float blurred = smoothstep(0.4, 1.8, e / max(R, 1e-3)); spark *= 1.0 - max(soft, blurred); white = mix(white, 0.20, blurred);      // far out of focus only its light is left
  colour = vec4((mix(mix(there(o, lod) * vec3(0.98, 1.0, 0.95) * (1.0 - 0.55 * band), there(r, lod + 1.0) * 1.4, mix(fresnel(c, 1.333), 0.10, soft)), lit, white) + SUN_RGB * spark * vSun) * vFront.a + vFront.rgb, cover);
}`

// Between the threads: water so fine that it is only light, in streaks that run down with it.
const veilFragment = /* glsl */ `${threadHead}
void main() {
  float free = open(vAt); if (free < 0.01) discard;
  float t = vRun.x, s = vRun.y, x = vSize.x, q = x / vSize.y; vec3 v, soft = exp(-vSize.z * vSize.z / vec3(2.4, 0.20, 0.010)); v = normalize(cameraPosition - vAt);
  float a = grain(vec3(x * 0.16 + vOwn.x, s * 1.1, vOwn.x), 3.0), b = grain(vec3(x * 0.55 - vOwn.x, s * 2.6 + 0.3 * a, vOwn.x * 2.0), 3.0), c = grain(vec3(x * 2.4 + vOwn.x, s * 7.0 + 0.4 * b, 0.5), 3.0); a = mix(0.56, a, soft.x); b = mix(0.56, b, soft.y); c = mix(0.56, c, soft.z);      // out of focus the streaks run into each other
  float dense = (1.0 - q * q) * smoothstep(0.44, 0.80, 0.30 * a + 0.32 * b + 0.38 * c) * smoothstep(0.01, 0.12, t) * (1.0 - 0.55 * smoothstep(0.14, 0.32, t)) * vOwn.y * vSize.w * free; if (dense < 0.004) discard;
  colour = vec4((sprayed(v) * 0.9 * vSun + there(-v, 4.0) * 0.5 + skyOn(vec3(0.0, 1.0, 0.0)) * openness(vAt) * 0.40) * vFront.a + vFront.rgb, dense);
}`

const mistVertex = /* glsl */ `${EXACT}
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float uWorld; in vec2 corner; in vec4 iFrom, iWay; out vec2 vP; out vec3 vAt, vLight; out float vShow, vAway; flat out float vSeed; ${light} ${PLACE}
void main() {
  float k = fract(iWay.x + uWorld * iWay.y), age = k / iWay.y, big = iWay.z * mix(0.55, 1.25, sqrt(k)); vec3 c = AT + SIDE * (iFrom.x + 1.6 * hum(uWorld * 0.7 + iWay.x * 9.0)) + AXIS * (iFrom.z - 4.0 * k) + vec3(0.0, iFrom.y + iWay.w * k, 0.0), to = cameraPosition - c; float d = length(to); to /= d;
  vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), to)), y = cross(to, x); vP = corner; vAt = c + (x * corner.x + y * corner.y) * big; vSeed = iWay.x * 17.0; vShow = smoothstep(0.0, 0.18, k) * smoothstep(1.0, 0.45, k) * smoothstep(big * 0.5, big * 2.0, d) * iFrom.w;
  float s = 0.0; for (int i = 0; i < 5; i++) s += sunAt(c + vec3(float(i - 2) * 0.35, float((i * 2) % 5 - 2) * 0.3, float((i * 3) % 5 - 2) * 0.35) * big); vLight = SUN_RGB * SUN_E * s / 5.0 * (0.05 + 0.8 * exp(-5.45 * pow(max(1.0 - dot(-to, SUN), 0.0), 0.75))) + vec3(0.052, 0.052, 0.027);
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); vAway = gl_Position.w;
}`
const mistFragment = /* glsl */ `${EXACT} uniform sampler3D uNoise; uniform vec2 uScreen; uniform float uWorld; uniform sampler2D uDepth; uniform vec2 uNearFar;
in vec2 vP; in vec3 vAt, vLight; in float vShow, vAway; flat in float vSeed; out vec4 colour;
void main() {
  float q = dot(vP, vP); if (q > 1.0) discard; float d = texture(uDepth, gl_FragCoord.xy / uScreen).r, n = uNearFar.x, f = uNearFar.y, behind = n * f / (f - d * (f - n)) - vAway;
  float a = texture(uNoise, vec3(vP * 0.16 + vSeed, uWorld * 0.03 + vSeed)).r * 0.6 + texture(uNoise, vec3(vP * 0.42 - vec2(0.0, uWorld * 0.05) + vSeed, uWorld * 0.06)).r * 0.4;
  colour = vec4(vLight, vShow * (1.0 - q) * (1.0 - q) * smoothstep(0.12, 0.95, a) * smoothstep(0.0, 9.0, behind));
}`

const instanced = (corners, index, own) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('corner', new THREE.Float32BufferAttribute(corners, 2)); g.setIndex(index); let n = 0; for (const [name, list] of Object.entries(own)) { g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); n = list.length } g.instanceCount = n; return g }

export class Cascade {
  static plants = LEAVES
  static async open(base, places, shared, stage) { return new Cascade(shared, stage) }

  constructor(shared, { forest, lens, quality }) {
    const r = seeded(12), rich = quality.detail, floor = ground(forest), from = [], way = [], mist = [], drift = [], veil = [], hang = [], fall = [], lands = [], group = this.group = new THREE.Group()
    const uniforms = { ...shared, ...lateUniforms(lens) }, mesh = (g, vertexShader, fragmentShader, order, defines) => { const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, defines: { LATE: '', ...defines }, uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = order; group.add(m); return m }
    for (const leaf of LEAVES.slice(0, 2)) {
      const edge = brim(forest, leaf), { s } = leaf
      const thread = (u, size, tear, meet = 0) => {
        const x = Math.max(u, edge[0][0] + 0.4), [y, w] = along(edge, x), end = floor(s * (x + meet), w - 4), h = y - end; if (h < 10) return
        from.push([s * x, y + 0.45, w + 0.9, size]); way.push([s * meet, r() * 20, h, tear])
      }
      // the water gathers in a few places of the edge: a strong thread each, thin ones around it that run into it or away from it
      for (const [u, size] of [[10.5, 0.46], [14.0, 0.80], [18.4, 0.44], [22.8, 0.95], [27.4, 0.50], [31.4, 0.72], [36.6, 0.38], [40.4, 0.28]]) {
        const x = u + r() - 0.5; thread(x, size, 0.26 + 0.20 * r())
        for (let k = 0; k < Math.round(5 * rich); k++) { const off = (r() < 0.5 ? -1 : 1) * (0.5 + 2.6 * r() ** 1.4); thread(x + off, 0.07 + 0.17 * r() ** 2, 0.05 + 0.17 * r(), r() < 0.45 ? -off * 0.92 : off * 0.5 * r()) }
      }
      for (let k = 0; k < 9; k++) { const u = lerp(11, 40, (k + 0.5 + 0.6 * (r() - 0.5)) / 9), [y, w] = along(edge, u), end = Math.max(floor(s * u, w - 4), -62); veil.push([s * u, y - 0.3, w + 0.1, 2.2 + 1.6 * r()]); hang.push([s * 1.5 * (r() - 0.5), r() * 20, y - end, 0.12 + 0.16 * r()]) }
      for (let k = 0; k < 1000 * rich; k++) { const u = lerp(edge[0][0], 43, r()), [y, w] = along(edge, u), end = floor(s * u, w - 4); fall.push([s * u, r(), r(), 0.024 + 0.10 * r() ** 2.6]); lands.push([y, w, y - end, k % 6 ? 1 : -1]) }
      for (let k = 0; k < 12; k++) { const u = lerp(9, 42, (k + r()) / 12), [, w] = along(edge, Math.max(u, 10)), end = Math.max(floor(s * u, w - 4), -60); mist.push([s * u, end + 2, w - 4 + 8 * (r() - 0.5), 0.25]); drift.push([r(), 0.14 + 0.10 * r(), 9 + 11 * r(), 7 + 12 * r()]) }
    }
    const NT = rich < 0.7 ? 24 : 44, c = [], index = []; for (let j = 0; j <= NT; j++) c.push(-1, j / NT, 1, j / NT); for (let j = 0; j < NT; j++) index.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2)
    this.veil = mesh(instanced(c, index, { iFrom: veil, iWay: hang }), threadVertex, veilFragment, 1, { VEIL: '' })
    this.threads = mesh(instanced(c, index, { iFrom: from, iWay: way }), threadVertex, threadFragment, 2)
    // what has torn off, every drop on a way of its own, and every sixth one jumps up where the water lands
    this.drops = rain(shared, lens, new Float32Array(fall.flat()), { order: 3, more: { iLand: new Float32Array(lands.flat()) }, start: `uniform float uWorld; ${PLACE}`, move: /* glsl */ `
  float up = iLand.w, T = up > 0.0 ? (sqrt(${FIRST * FIRST}.0 + ${2 * PULL}.0 * iLand.z) - ${FIRST}.0) / ${PULL}.0 : 0.20, n = iDrop.y + uWorld / T, t = fract(n) * T, k = floor(n); vec3 any = fract(sin(vec3(k * 12.9898 + iDrop.z * 78.233, k * 39.346 + iDrop.z * 11.135, k * 73.156 + iDrop.z * 52.235)) * 43758.5453) - 0.5;
  if (up > 0.0) { c = AT + SIDE * (iDrop.x + any.x * (2.0 + 22.0 * t)) + AXIS * (iLand.y - (11.0 + 24.0 * any.y) * t) + vec3(0.0, iLand.x - ${FIRST}.0 * t - ${PULL / 2} * t * t, 0.0); l = (${FIRST}.0 + ${PULL}.0 * t) * 0.0040; r *= smoothstep(0.03, 0.11, t); }
  else { float v = 95.0 * (any.z + 0.7); c = AT + SIDE * (iDrop.x + any.x * (3.0 + 260.0 * t)) + AXIS * (iLand.y - 3.6 + any.y * (3.0 + 240.0 * t)) + vec3(0.0, iLand.x - iLand.z + v * t - ${PULL / 2} * t * t, 0.0); l = abs(v - ${PULL}.0 * t) * 0.0040; r *= 0.55 * smoothstep(0.20, 0.14, t); }` })
    group.add(this.drops)
    this.mist = mesh(instanced([-1, -1, 1, -1, 1, 1, -1, 1], [0, 1, 2, 0, 2, 3], { iFrom: mist, iWay: drift }), mistVertex, mistFragment, 6)
    lens.fine ??= new THREE.Scene(); lens.fine.add(group); this.middle = new THREE.Vector3(...at)
  }

  update(dt, story, events, { camera }) { this.group.visible = camera.position.distanceTo(this.middle) < 420; for (const m of this.group.children) m.visible = this.group.visible }
  film() { this.group.visible = false }
}
