// Rain that has stayed on the leaves, as the film leaves it there (../src/wet.py, dew): caps of water, small ones far more common, each keeping clear of the next, and where a blade points down the last of it hangs from the tip.
// Each sways with its leaf, shows the green beneath it without its shine, mirrors the gaps in the canopy, holds the sun as a point and throws a small shadow with the light it has gathered inside.
import * as THREE from 'three'
import { EXACT, light, plant, surface } from './glsl.js'
import { film } from './skin.js'
import { water } from './water.js'
import { seeded } from './maths.js'

const FAR = 76, LEAST = 0.0009                                // cm from the eye at which the last have faded; how small one may stand in the picture (radius over distance) before it fades
const MOST = 3600, EACH = 1200, DENSE = 3.0                    // how many at once, on one plant, on a square centimetre
const HIGH = 0.56, LIFT = 0.12                                // half its height, and how far its middle lies above the leaf, in radii
const BARE = /trunk|branch|arch|vine|fiddlehead|_tiny/

const vertexShader = /* glsl */ `${EXACT}
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float uPixel, uLeast;
in vec2 corner; in vec4 iAt, iUp; out vec3 vP; flat out vec3 vMiddle, vUp, vLong; flat out vec4 vSize; flat out vec2 vLight;
${light}
${surface}
${plant}
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); bool hangs = iUp.w < 0.0;
  vec3 p = iAt.xyz, n = iUp.xyz; placePlant(p, n); n = hangs ? vec3(0.0, -1.0, 0.0) : normalize(n);
  vec3 to = cameraPosition - p; float d = length(to), r = iAt.w * smoothstep(${FAR}.0, ${(FAR * 0.7).toFixed(1)}, d); to /= d;
  r *= smoothstep(uLeast, 1.8 * uLeast, r / d) * (hangs ? 1.0 : smoothstep(0.0, 0.16, dot(n, to))); if (r < 0.004) return;
  // what lies on a slope is drawn out down the slope
  float own = fract(iAt.w * 977.0 + iUp.w * 7.31), a = own * 6.2832, steep = 1.0 - abs(n.y); vec3 any = cross(n, vec3(cos(a), 0.31, sin(a))), down = vec3(0.0, -1.0, 0.0) + n * n.y;
  vLong = hangs ? normalize(cross(n, vec3(cos(a), 0.0, sin(a)))) : normalize(mix(normalize(any), down / max(length(down), 0.05), smoothstep(0.1, 0.5, steep)));
  float big = r * (hangs ? 1.35 : 2.1) + 1.5 * uPixel * d; vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), to)), y = cross(to, x);
  vMiddle = p + n * r * (hangs ? 0.74 : ${LIFT}); vP = (x * corner.x + y * corner.y) * big; vUp = n; vSize = vec4(r, r / (uPixel * d), hangs ? 0.0 : 0.26 * fract(own * 5.7) + 0.14 * steep, hangs ? 1.0 : iUp.w > 1.0 ? 0.4 : 0.0);
  vLight = vec2(max(sunAt(resting + n * 0.4), iUp.w > 1.0 ? 0.42 : 0.04), min(openness(p), 1.6));
  gl_Position = projectionMatrix * viewMatrix * vec4(vMiddle + vP, 1.0);
}`

const fragmentShader = /* glsl */ `${EXACT}
uniform vec3 cameraPosition; in vec3 vP; flat in vec3 vMiddle, vUp, vLong; flat in vec4 vSize; flat in vec2 vLight; out vec4 colour;
${light}
${surface}
${film}
${water}
// The leaf as it is under water: without the pale shine that lies on its skin, told by its blue, of which a leaf has hardly any. A petal stays as it is.
vec3 leafAt(vec3 at, float lod) { vec4 s = projectionMatrix * (viewMatrix * vec4(at, 1.0)); vec3 c = textureLod(uBehind, s.xy / s.w * 0.5 + 0.5, lod).rgb; float pale = max(c.b - 0.16 * c.g, 0.0) / 0.56; return vSize.w > 0.2 ? c : max(c - vec3(1.06, 1.0, 0.7) * pale, c.g * vec3(0.16, 0.24, 0.04)); }
void main() {
  bool hangs = vSize.w > 0.5; float R = vSize.x, px = vSize.y, K = hangs ? ${(1 / 1.16 - 1).toFixed(4)} : ${(1 / HIGH - 1).toFixed(4)}, J = 1.0 / (1.0 + vSize.z) - 1.0, sun = vLight.x, fine = smoothstep(2.5, 18.0, px);
  // where the line of sight meets the cap
  vec3 d = normalize(vMiddle + vP - cameraPosition), up = vUp, D = d + up * dot(d, up) * K + vLong * dot(d, vLong) * J, O = vP + up * dot(vP, up) * K + vLong * dot(vP, vLong) * J;
  float A = dot(D, D), B = dot(O, D), h = B * B - A * (dot(O, O) - R * R), soft = fwidth(h), t = (-B - sqrt(max(h, 0.0))) / A; vec3 q = vP + d * t;
  float high = dot(q, up) + ${LIFT} * R, over = smoothstep(0.0, 1.3 * soft, h) * (hangs ? 1.0 : smoothstep(0.0, R / max(px, 1.0), high)) * min(px / 1.1, 1.0), shade = 0.0; vec3 c = vec3(0.0), at = vMiddle + q;
  if (over < 0.99 && !hangs && px > 1.6 && dot(d, up) < -0.04) {      // the leaf beside it: dark where they touch, and its shadow with the light it gathers
    vec3 g = vP - d * (dot(vP, up) + ${LIFT} * R) / dot(d, up), e = g + up * ${LIFT} * R; float w = dot(SUN, up); vec3 far = -(SUN - up * w) / max(w, 0.3) * 0.62 * R, f = e - far * clamp(dot(e, far) / max(dot(far, far), 1e-6), 0.0, 1.0);
    float lit = sun * smoothstep(0.04, 0.3, w), a = smoothstep(1.16, 0.78, length(f) / R) * 0.62 * lit, b = 0.36 * exp(-7.0 * max(length(e + vLong * dot(e, vLong) * J) / R - 0.93, 0.0)); vec3 k = e - far * 1.15;
    shade = max(a, b) * smoothstep(1.6, 4.0, px); if (over < 0.5) at = vMiddle + g; c = leafAt(vMiddle + g, 1.0) * 3.4 * lit * exp(-dot(k, k) / (0.10 * R * R));
  }
  float all = over + shade * (1.0 - over); if (all < 0.01) discard;
  float far = distance(at, cameraPosition); vec4 s = projectionMatrix * (viewMatrix * vec4(at - d * (0.02 + 0.0065 * far), 1.0)); gl_FragDepth = s.z / s.w * 0.5 + 0.5;      // a little nearer: from afar the leaf is drawn with fewer corners
  if (over > 0.0) {
    vec3 N = O + D * t, n = normalize(N + up * dot(N, up) * K + vLong * dot(N, vLong) * J), v = -d, r = reflect(d, n), w;
    float f = max(dot(n, v), 0.0), turn = 1.0 - f, spark = mix(0.8, 46.0, fine) * exp((dot(r, SUN) - 1.0) * mix(60.0, 900.0, fine)), through = exp((dot(throughBall(n, v), SUN) - 1.0) * mix(26.0, 90.0, fine));
    if (hangs) w = drop(n, v, px, (spark + mix(3.0, 26.0, fine) * through) * sun);
    else {
      float band = ease(0.30, 0.56, turn) * ease(0.92, 0.70, turn), side = dot(normalize(q), normalize(SUN - up * dot(SUN, up) * 0.8)), gather = mix(0.86, 0.86 + 2.2 * sun, smoothstep(0.35, -0.85, side));      // it is a lens: the side away from the sun lights up, the side towards it is dark
      vec3 i = refract(d, n, 0.75), mirrored = around(r, 0.04) + mix(vec3(0.42, 0.44, 0.36), gaps(r, at), smoothstep(1.5, 6.0, px));
      w = mix(leafAt(at + i * min(max(high, 0.0) / max(-dot(i, up), 0.25), 2.5 * R), mix(1.2, 0.0, fine)) * gather * (1.0 - 0.55 * band), mirrored * vLight.y, fresnel(f, 1.333)) + SUN_RGB * (spark + mix(1.2, 10.0, fine) * through) * sun;
    }
    c = mix(c * shade, w, over / all);
  }
  colour = vec4(c, all);
}`

export class Beads {
  static async open(base, places, shared, stage) {
    const beads = new Beads(shared, stage); let since = performance.now()
    for (let k = 0; k < stage.forest.shapes.length; k++) { beads.points(k); if (performance.now() - since > 5) { await new Promise((r) => setTimeout(r)); since = performance.now() } }
    return beads
  }

  constructor(shared, { forest, quality }) {
    this.forest = forest; this.most = Math.round(MOST * quality.detail); this.known = []; this.was = new THREE.Vector3(1e9, 0, 0); this.way = new THREE.Vector3(); this.to = new THREE.Vector3(); this.since = 9; this.wet = new Set(forest.set.wet); this.least = { value: LEAST }
    const g = this.geo = new THREE.InstancedBufferGeometry(), list = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(this.most * n), n); a.setUsage(THREE.DynamicDrawUsage); return a }
    g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3])
    g.setAttribute('iAt', list(4)); g.setAttribute('iUp', list(4)); g.setAttribute('aPlant', list(1)); g.instanceCount = 0
    const mesh = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, blending: THREE.CustomBlending, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...shared, uPlants: forest.material.uniforms.uPlants, uLeast: this.least }, vertexShader, fragmentShader }))
    mesh.frustumCulled = false; mesh.renderOrder = 1; this.clear = new THREE.Scene(); this.clear.add(mesh); this.mesh = mesh
  }

  /** Where water lies on a shape, the largest first: place, normal, size and a number of its own; behind them the tips of its blades with the way they point. */
  points(kit, r = seeded(kit + 3)) {
    if (this.known[kit] !== undefined) return this.known[kit]
    const { name, extent, attributes, levels } = this.forest.shapes[kit]
    if (BARE.test(name)) return (this.known[kit] = null)
    const p = attributes.position.array, m = attributes.normal.array, uv = attributes.uv.array, index = levels[0].array, n = index.length / 3, sum = new Float64Array(n), e = extent / 32767, of = new Int32Array(p.length / 4).map((_, i) => i); let all = 0
    const root = (i) => { while (of[i] !== i) i = of[i] = of[of[i]]; return i }
    for (let t = 0; t < n; t++) {
      const i = index[t * 3], j = index[t * 3 + 1], k = index[t * 3 + 2], [a, b, c] = [i * 4, j * 4, k * 4], x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], u = p[c] - p[a], v = p[c + 1] - p[a + 1], w = p[c + 2] - p[a + 2]
      if (m[a + 3] !== 9) { all += Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) * 0.5 * e * e; of[root(j)] = root(i); of[root(k)] = root(i) }      // 9: drops the film has modelled there itself
      sum[t] = all
    }
    const many = Math.min(EACH, Math.round(all * (/fern/.test(name) ? 0.35 : 1) * DENSE)), sizes = Array.from({ length: many * 2 }, () => 0.03 * 5.6 ** (r() ** 1.9)).sort((a, b) => b - a), out = [], cells = new Map(), CELL = 0.5
    for (const size of sizes) {
      const want = r() * all; let lo = 0, hi = n - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (sum[mid] < want) lo = mid + 1; else hi = mid }
      let u = r(), v = r(), at = [0, 0, 0], up = [0, 0, 0], tip = 0; if (u + v > 1) { u = 1 - u; v = 1 - v }
      for (const [i, w] of [[index[lo * 3], 1 - u - v], [index[lo * 3 + 1], u], [index[lo * 3 + 2], v]]) { for (let a = 0; a < 3; a++) { at[a] += p[i * 4 + a] * e * w; up[a] += (m[i * 4 + a] / 127) * w } if (m[i * 4 + 3] < 7) tip += (uv[i * 2 + 1] / 65535) * w }
      const own = size * (1 + 0.7 * Math.max(0, tip * 6 - 5)), c = at.map((x) => Math.floor(x / CELL)); let free = true      // it runs together towards the tip
      for (let k = 0; k < 27 && free; k++) for (const o of cells.get(`${c[0] + (k % 3) - 1},${c[1] + (Math.floor(k / 3) % 3) - 1},${c[2] + Math.floor(k / 9) - 1}`) ?? []) if (Math.hypot(at[0] - o[0], at[1] - o[1], at[2] - o[2]) < 1.25 * (own + o[3])) { free = false; break }
      if (!free) continue
      const key = c.join(); if (!cells.has(key)) cells.set(key, []); cells.get(key).push([...at, own]); out.push([...at, ...up, own, r() * 0.999 + (m[index[lo * 3] * 4 + 3] > 6)]); if (out.length >= many) break      // the whole part of the last tells a petal from a leaf
    }
    out.sort((a, b) => b[6] - a[6])
    const blades = new Map(); for (let i = 0; i < of.length; i++) { const l = m[i * 4 + 3]; if (l > 6 || l === 3) continue; const k = root(i), t = uv[i * 2 + 1], q = blades.get(k) ?? { n: 0, sum: [0, 0, 0], t: -1, i }; q.n++; for (let a = 0; a < 3; a++) q.sum[a] += p[i * 4 + a]; if (t > q.t) { q.t = t; q.i = i } blades.set(k, q) }
    const tips = [...blades.values()].filter((q) => q.n > 30 && q.t > 60000).map((q) => { const to = [0, 1, 2].map((a) => p[q.i * 4 + a] - q.sum[a] / q.n), l = Math.hypot(...to) || 1; return [...[0, 1, 2].map((a) => p[q.i * 4 + a] * e), ...to.map((x) => x / l), 0.10 + 0.09 * r(), r()] })
    return (this.known[kit] = { beads: new Float32Array(out.flat()), tips: new Float32Array(tips.flat()) })
  }

  /** The beads that can be seen from here, or after a small turn of the head: whoever is too small at his distance is left out before he is looked at, because every list begins with the largest. wide: how far to the side, as a cosine. */
  choose(eye, way, wide) {      // the leaves the film has rained on carry its own beads, which shrink with the leaf; on all others as many lie on a square centimetre, whatever the size of the plant
    const { ball, set, shapes } = this.forest, { plants } = set, near = [], g = this.geo.attributes, at = g.iAt.array, up = g.iUp.array, of = g.aPlant.array, least = this.least.value, { most } = this
    for (let i = 0; i < plants.n; i++) { const x = ball[i * 4] - eye.x, y = ball[i * 4 + 1] - eye.y, z = ball[i * 4 + 2] - eye.z, r = ball[i * 4 + 3], l = FAR + r, d = x * x + y * y + z * z; if (d < l * l && x * way.x + y * way.y + z * way.z > wide * Math.sqrt(d) - r) near.push([Math.sqrt(d) - r, i]) }
    near.sort((a, b) => a[0] - b[0]); let k = 0
    for (const [gap, i] of near) {
      const all = this.points(plants.kit[i]); if (!all) continue
      const [x, y, z, w] = plants.turn.subarray(i * 4, i * 4 + 4), s = plants.scale[i], unit = 1 / shapes[plants.kit[i]].extent, small = 1.1 * least * Math.max(gap, 2), rained = this.wet.has(i), big = rained ? 1.1 * s : 1.1, share = rained ? 0.45 : 0.75 * Math.min(1, s * s), [ax, ay, az] = plants.at.subarray(i * 3, i * 3 + 3)
      const a = s * (1 - 2 * (y * y + z * z)), b = s * 2 * (x * y - w * z), c = s * 2 * (x * z + w * y), d = s * 2 * (x * y + w * z), e = s * (1 - 2 * (x * x + z * z)), f = s * 2 * (y * z - w * x), o = s * 2 * (x * z - w * y), h = s * 2 * (y * z + w * x), l = s * (1 - 2 * (x * x + y * y))
      for (const [list, hangs] of [[all.tips, true], [all.beads, false]]) for (let j = 0; j < list.length && k < most; j += 8) {
        const X = list[j], Y = list[j + 1], Z = list[j + 2], U = list[j + 3], V = list[j + 4], W = list[j + 5], own = list[j + 7] % 1; let r = list[j + 6] * (hangs ? 1.1 : big); if (r < small) { if (hangs) continue; break }
        const px = ax + a * X + b * Y + c * Z - eye.x, py = ay + d * X + e * Y + f * Z - eye.y, pz = az + o * X + h * Y + l * Z - eye.z, far = Math.sqrt(px * px + py * py + pz * pz)
        if (far > FAR || r < 1.1 * least * far || px * way.x + py * way.y + pz * way.z < wide * far - 0.5) continue
        const lean = (d * U + e * V + f * W) / s                // how level the leaf lies there, or how steeply the blade points down
        if (hangs ? lean > -0.12 || own > 0.75 : own > share * (rained ? 1 : 0.40 + 0.60 * Math.min(1, Math.max(0, Math.abs(lean) * 1.8 - 0.45)))) continue      // from a slope much of it has run off
        if (!hangs) r = Math.min(r, 0.10 + 0.14 * Math.abs(lean))
        const side = !hangs && lean < 0 ? -1 : 1
        at[k * 4] = X * unit; at[k * 4 + 1] = Y * unit; at[k * 4 + 2] = Z * unit; at[k * 4 + 3] = r; up[k * 4] = U * side; up[k * 4 + 1] = V * side; up[k * 4 + 2] = W * side; up[k * 4 + 3] = hangs ? -1 : list[j + 7]; of[k++] = i
      }
      if (k >= most) break
    }
    this.least.value = k >= most ? least * 1.1 : Math.max(LEAST, k < most * 0.85 ? least / 1.03 : least)
    for (const name of ['iAt', 'iUp', 'aPlant']) { const a = g[name]; a.clearUpdateRanges(); a.addUpdateRange(0, k * a.itemSize); a.needsUpdate = true }
    this.geo.instanceCount = k; this.mesh.visible = k > 0
  }

  look({ position, matrixWorld, fov, aspect }) { this.was.copy(position); this.way.setFromMatrixColumn(matrixWorld, 2).negate(); this.since = 0; this.choose(position, this.way, Math.cos(Math.atan(Math.tan((fov * Math.PI) / 360) * Math.hypot(1, aspect)) + 0.26)) }
  update(dt, story, events, { camera }) { this.since += dt; const far = camera.position.distanceTo(this.was); if (far > 25 || (this.since > 0.25 && far > 3) || (this.since > 0.06 && this.to.setFromMatrixColumn(camera.matrixWorld, 2).negate().dot(this.way) < 0.995)) this.look(camera) }
  film(k, f, { camera }) { this.look(camera); for (let i = 0; i < 9 && this.geo.instanceCount >= this.most; i++) this.look(camera) }
}
