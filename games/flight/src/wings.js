// Wings at full speed, as the other hummingbird has them: a shimmer until time slows down, and then every feather.
import * as THREE from 'three'
import { assemble } from './models.js'
import { EXACT, light, surface } from './glsl.js'
import { skin } from './skin.js'
import { airy } from './water.js'
import { TAU, clamp, lerp, seeded, smooth, toward } from './maths.js'


// ---------------------------------------------------------------- wings as the film draws them (../src/actors.py, stroke and fans)
// What a stack of thin plates mirrors, for bands of light from 390 to 690 nm. The film's own ramp, written down.
export const RAMP = [[0.38506, 0.1195, 0.96], [0.37104, 0.1195, 0.96], [0.35104, 0.1195, 0.96], [0.28395, 0.10921, 0.96638], [0.15919, 0.09094, 0.98295], [0.07064, 0.14594, 0.99744], [0.055, 0.27802, 1], [0.055, 0.52156, 1], [0.055, 0.98185, 1], [0.055, 1, 0.53182], [0.055, 1, 0.26858], [0.055, 1, 0.1216], [0.27343, 1, 0.055], [0.65224, 1, 0.055], [1, 0.84057, 0.055], [1, 0.51523, 0.05503], [1, 0.33444, 0.06664], [1, 0.2242, 0.09094], [1, 0.1525, 0.11595], [1, 0.10299, 0.12966], [1, 0.06743, 0.13], [1, 0.065, 0.13], [1, 0.065, 0.13], [1, 0.065, 0.13]]
const vec = (a) => `vec3(${a.map((v) => Number(v).toFixed(4)).join(', ')})`

// The way of a wing. uBeat: middle and width of what the eye takes in, in beats, and how hard the bird flies. uHold: degrees added to flap and twist, then share of the sweep and degrees added to it.
const stroke = ({ front, back }) => /* glsl */ `
uniform vec4 uBeat, uHold;
const vec3 AHEAD = ${vec(front)}, BEHIND = ${vec(back)};
vec3 strokeAt(float x) {
  float a = 6.2831853 * x, c = cos(a), v = -sin(a); vec3 q = 0.5 * (AHEAD + BEHIND) + 0.5 * (AHEAD - BEHIND) * c * vec3(1.0, 1.0, 1.0 + 0.22 * uBeat.z);
  return radians(vec3(q.x + 3.0 * cos(2.0 * a) + uHold.x, q.y - 26.0 * sign(v) * pow(abs(v), 0.7) + uHold.y, q.z * uHold.z + uHold.w));      // at each end the blade turns over, so that its front edge always leads
}
mat3 wingAt(vec3 a) {
  float cx = cos(a.y), sx = sin(a.y), cy = cos(a.z), sy = sin(a.z), cz = cos(a.x), sz = sin(a.x);
  return mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy) * mat3(cz, sz, 0.0, -sz, cz, 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx);
}`

// Light on a feather. Every wing has a sun of its own in the film (uKeyWay, uKey), next to the sky and the lamp behind the camera; of the real sun it gets the share uReal.
const lit = /* glsl */ `
uniform vec3 uKeyWay, uKey; uniform float uReal;
vec3 feather(vec3 front, vec3 through, float t, vec3 p, vec3 n) {
  vec3 l = uLamp.xyz - p; float d2 = dot(l, l), ll = dot(n, l) / sqrt(d2), nk = dot(n, uKeyWay), wide = sqrt(nk * nk + 0.03), sky = openness(p), ns = dot(n, SUN);
  vec3 lamp = vec3(0.86, 1.0, 0.92) * uLamp.w / d2, sun = uReal > 0.0 ? SUN_RGB * SUN_E * uReal * sunAt(p) : vec3(0.0);
  return ((1.0 - t) * front * (uKey * 0.5 * (wide + nk) + sun * max(ns, 0.0) + lamp * max(ll, 0.0) + skyOn(n) * sky) + t * through * (uKey * 0.5 * (wide - nk) + sun * max(-ns, 0.0) + lamp * max(-ll, 0.0) + skyOn(-n) * sky)) / PI;
}`

/**
 * What a camera sees of a wing at full speed: faint sharp copies of it across the part of the beat that the eye takes in. Feather after feather with light on its shaft, and the forest through them.
 * cover: how much of what is behind it one copy hides, for vane, shaft and all the rest; gold: a shaft in the light and with light behind it; ends: how strong the first and the last copy are beside the
 * middle one; tip: what is left of a copy at the ends of its feathers; warm, arm: the colours of the long and of the small feathers times this; glow: how much of the light behind the small feathers comes through them; bare: where along a shaft it comes out from under them. Light is worked out at the corners only: many layers lie over each other here.
 */
function fan(shared, geo, uniforms, { front, back, n, cover, gold, bare = [-1, 0], glow = 1, arm = [1, 1, 1], ends = 1, tip = 0.1, warm = [1, 1, 1], fade = null, thin = 0.6, hides = null }) {
  const g = new THREE.InstancedBufferGeometry(); g.instanceCount = n; g.setIndex(geo.levels[1])
  for (const k of ['position', 'normal', 'aFront', 'aThrough', 'aData']) g.setAttribute(k, geo.attributes[k])
  if (fade) g.setAttribute('aFade', fade)
  const m = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, premultipliedAlpha: true, depthWrite: false, defines: { N: n.toFixed(1), ...(fade && { FADE: '' }), ...(hides && { HIDES: '' }), ...(/vane/.test(geo.look) && { VANE: '' }) },
    vertexShader: /* glsl */ `${EXACT}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float uShow, uPixel;
in vec4 position, normal, aFront, aThrough, aData; centroid out vec4 vInk; out float vDeep;
#ifdef FADE
in float aFade;
#else
const float aFade = 1.0;
#endif
${light}${surface}${stroke({ front, back })}${lit}
void main() {
  float u = float(gl_InstanceID) / (N - 1.0) - 0.5, s = cos(PI * u), a = uShow * mix(${ends.toFixed(3)}, 1.0, s * s) * mix(1.0, ${tip.toFixed(3)}, smoothstep(0.45, 1.0, aData.y)), t = aFront.a;
  mat3 R = wingAt(strokeAt(uBeat.x + u * uBeat.y)); vec4 at = modelMatrix * vec4(R * position.xyz, 1.0); vec3 n = mat3(modelMatrix) * (R * normal.xyz), v = cameraPosition - at.xyz, front = aFront.rgb * aFront.rgb, through = aThrough.rgb * aThrough.rgb, c; float far = length(v); v /= far; n = dot(n, n) > 1e-6 ? normalize(n) : v;
  #ifdef VANE
  if (dot(n, v) < 0.0) n = -n;
  a *= ${cover[0].toFixed(3)} * aFade * min(aThrough.a / ${thin.toFixed(2)}, 1.0); c = feather(front * ${vec(warm)}, through * ${vec(warm)}, t, at.xyz, n);
  #else
  if (t < 0.06 && aFront.r + aFront.g + aFront.b < 0.36) {      // horn: a shaft. In a blur it is all glint, and too thin to have a lit and a dark side
    at.xyz += n * far * uPixel * 0.8; a *= ${cover[1].toFixed(3)} * smoothstep(0.0, 0.30, aFade) * smoothstep(${bare[0].toFixed(3)}, ${bare[1].toFixed(3)}, aData.y); c = feather(${vec(gold[0])}, ${vec(gold[1])}, 0.55, at.xyz, v);
  } else { if (dot(n, v) < 0.0) n = -n; a *= ${cover[2].toFixed(3)} * aFade; c = feather(front * ${vec(arm)}, through * ${vec(arm)}, t * ${glow.toFixed(3)}, at.xyz, n); }
  #endif
  vInk = vec4(c * a, a); vDeep = -(viewMatrix * at).z; gl_Position = projectionMatrix * viewMatrix * at;
}`,
    // what stands in front of the wings hides them: the solid scene is drawn by then, and its depth is known
    fragmentShader: /* glsl */ `${EXACT} centroid in vec4 vInk; in float vDeep; out vec4 colour;
#ifdef HIDES
uniform sampler2D uDepth; uniform vec2 uNearFar, uSheet;
void main() { float d = texture(uDepth, gl_FragCoord.xy * uSheet).r, n = uNearFar.x, f = uNearFar.y; colour = vInk * smoothstep(-0.35, 0.05, n * f / (f - d * (f - n)) - vDeep); }
#else
void main() { colour = vInk; }
#endif`,
    uniforms: { ...shared, ...uniforms, ...hides },
  })
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.scale.setScalar(geo.extent)
  return mesh
}

/** How strong each point of a wing is in one copy of the fan: it fades in over 34 degrees behind the front edge, seen from the shoulder, so that the whole has no outline. */
function frontEdge(geos) {
  const edge = new Float32Array(61).fill(-180), of = (g, i) => { const p = g.attributes.position.array, k = g.extent / 32767, x = p[i * 4] * k, y = -p[i * 4 + 2] * k; return [Math.min(60, Math.floor(Math.hypot(x, y) / 0.25)), (Math.atan2(y, Math.abs(x)) * 180) / Math.PI] }
  for (const g of geos) for (let i = 0; i < g.n; i++) { const [ring, turn] = of(g, i); edge[ring] = Math.max(edge[ring], turn) }
  return geos.map((g) => new THREE.BufferAttribute(new Float32Array(Array.from({ length: g.n }, (_, i) => { const [ring, turn] = of(g, i), u = clamp((edge[ring] - turn) / 34); return u * u * (3 - 2 * u) })), 1))
}

/**
 * The scales of our own arm, for the time when it stands almost still and we see them closely. Each large one stays as the dark ground and carries three or more small ones, turned and tilted as they like; and one single row
 * stands on the front edge against the light. aFeather.w is then their lot (0: ground), and aFade is 1 for that row.
 */
function scales(geo) {
  const lot = seeded(376), a = { ...geo.attributes, aMorph0: geo.morphs[0].at }, old = geo.levels[0].array, kin = Array.from({ length: geo.n }, (_, i) => i), find = (i) => { while (kin[i] !== i) i = kin[i] = kin[kin[i]]; return i }
  for (let i = 0; i < old.length; i += 3) { kin[find(old[i])] = find(old[i + 1]); kin[find(old[i + 1])] = find(old[i + 2]) }
  const parts = new Map(), all = Object.fromEntries(Object.entries(a).map(([k, s]) => [k, Array.from(s.array)])), index = Array.from(old), size = geo.extent / 32767, V = (x, y, z) => new THREE.Vector3(x, y, z)
  for (let i = 0; i < geo.n; i++) if (a.aFeather.array[i * 4 + 1] > 0) { const k = find(i); if (!parts.has(k)) parts.set(k, { points: [], faces: [] }); parts.get(k).points.push(i) }
  for (let i = 0; i < old.length; i += 3) parts.get(find(old[i]))?.faces.push(old[i], old[i + 1], old[i + 2])
  const at = (i) => V(...[0, 1, 2].map((k) => a.position.array[i * 4 + k] * size)), of = (i) => V(...[0, 1, 2].map((k) => a.normal.array[i * 4 + k] / 127)), along = (i) => a.aData.array[i * 4 + 1] / 255, byte = (v) => Math.round(clamp(v) * 255), rows = Array(geo.n).fill(0)
  const put = ({ shape, faces }, { O, A, W, N, k, turn, rise, lean, hue, tone, flat = 1, row = 0, bend = null }) => {
    const ct = Math.cos(turn), st = Math.sin(turn), A_ = A.clone().multiplyScalar(ct).addScaledVector(W, st), W_ = W.clone().multiplyScalar(ct).addScaledVector(A, -st), start = all.position.length / 4, mine = 0.12 + 0.88 * lot(), low = Math.min(...shape.map((v) => v.u))
    for (const { i, u, w, q, n } of shape) {
      const to = O.clone().addScaledVector(A_, u * k * flat).addScaledVector(W_, w * k).addScaledVector(N, q * k + rise * (u - 0.7 * low) * k), m = V(0, 0, 0).addScaledVector(A_, n[0] - rise).addScaledVector(W_, n[1] + lean).addScaledVector(N, n[2]).normalize()
      all.position.push(...to.toArray().map((v) => Math.round(clamp(v / size, -32767, 32767))), a.position.array[i * 4 + 3]); all.normal.push(...m.toArray().map((v) => Math.round(v * 127)), 0); rows.push(row)
      for (const name in all) if (name !== 'position' && name !== 'normal') { const m = a[name].itemSize; for (let j = 0; j < m; j++) all[name].push(name === 'aFeather' ? [byte(hue), 214, byte(tone), byte(mine)][j] : name === 'aMorph0' && bend ? bend[j] : a[name].array[i * m + j]) }
    }
    for (const v of faces) index.push(start + v)
  }
  let card = null
  for (const { points, faces } of parts.values()) {
    const share = a.aFeather.array[points[0] * 4 + 1] / 255; for (const i of points) all.aFeather[i * 4 + 3] = 0
    if (share < 0.7) continue          // the few large dull ones at the shoulder stay as they are
    const low = Math.min(...points.map(along)), middle = (test) => { const some = points.filter(test); return some.reduce((sum, i) => sum.add(at(i)), V(0, 0, 0)).divideScalar(some.length) }
    const tip = middle((i) => along(i) > 0.99), root = middle((i) => along(i) < low + 0.02), A = tip.clone().sub(root), long = A.length() / (1 - low); A.normalize()
    const N = points.reduce((sum, i) => sum.add(of(i)), V(0, 0, 0)); N.addScaledVector(A, -N.dot(A)).normalize(); const W = A.clone().cross(N), first = lot() * 6.283, fit = Math.min(1, 0.36 / long), many = Math.min(12, Math.round(3 / fit ** 2))
    const shape = points.map((i) => { const p = at(i).sub(tip), n = of(i); return { i, u: p.dot(A), w: p.dot(W), q: p.dot(N), n: [n.dot(A), n.dot(W), n.dot(N)] } }), hue = a.aFeather.array[points[0] * 4] / 255
    card ??= { shape, faces: faces.map((v) => points.indexOf(v)), long }
    for (let c = 0; c < many; c++) {
      const way = first + c * 2.4, out = 0.29 * long * Math.sqrt((c + 0.3 + 0.4 * lot()) / many), turn = 0.8 * (lot() - 0.5), rise = 0.05 + 0.13 * lot(), lean = 0.30 * (lot() - 0.5)
      put({ shape, faces: faces.map((v) => points.indexOf(v)), long }, { O: tip.clone().addScaledVector(A, Math.cos(way) * out - 0.03 * long).addScaledVector(W, Math.sin(way) * out).addScaledVector(N, 0.004), A, W, N, k: (0.46 + 0.30 * lot()) * fit, turn, rise, lean, hue: hue + 0.018 + 0.03 * (lot() - 0.5), tone: 0.18 + 0.46 * lot() ** 1.6 })
    }
  }
  // the front edge as the eye has it in every part of a beat, from above and behind to below and before: what stands out farthest for both, drawn into one even line, and on it a row that keeps the light in its lips
  const top = new Map(), ends = V(0, -0.2, -0.98), under = [-0.6, -0.8], over = [0.25, -0.97], turn = under[0] * over[1] - under[1] * over[0]
  for (let i = 0; i < all.position.length / 4; i++) if (all.aFeather[i * 4 + 1] > 0) {
    const [x, y, z] = [0, 1, 2].map((k) => all.position[i * 4 + k] * size), b = Math.round(x / 0.05), t = top.get(b) ?? { u: -9, o: -9, i }, u = y * under[0] + z * under[1], o = y * over[0] + z * over[1]
    top.set(b, { u: Math.max(t.u, u), o: Math.max(t.o, o), i: o > t.o ? i : t.i })
  }
  const bins = [...top.keys()].sort((x, y) => x - y), near = (b) => bins.filter((q) => Math.abs(q - b) < 4).map((q) => top.get(q)), mean = (b, of) => near(b).reduce((sum, q, _, { length }) => sum + of(q) / length, 0)
  const line = (b) => { const u = mean(b, (q) => q.u), o = mean(b, (q) => q.o); return V(b * 0.05, (u * over[1] - o * under[1]) / turn, (under[0] * o - over[0] * u) / turn) }, bent = (b) => [0, 1, 2, 3].map((k) => Math.round(mean(b, ({ i }) => all.aMorph0[i * 4 + k])))
  for (let x = bins[2] * 0.05; x < bins.at(-3) * 0.05;) {
    const slim = 1 - 0.45 * smooth(1.6, 4.2, x), T = line(x / 0.05 + 2).sub(line(x / 0.05 - 2)).normalize(), A = ends.clone(); A.addScaledVector(T, -A.dot(T)).normalize(); const W = T.clone(), N = W.clone().cross(A), wide = slim * (0.7 + 0.6 * lot())
    put(card, { O: line(x / 0.05).addScaledVector(ends, 0.018 * slim + 0.012 * lot()), A, W, N, k: (0.30 / card.long) * wide, flat: 0.45, turn: 0.4 * (lot() - 0.5), rise: 0, lean: 0, hue: 0.53, tone: 0.10, row: 1, bend: bent(x / 0.05) }); x += 0.095 * wide
  }
  const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(new Uint16Array(index), 1)); g.setAttribute('aFade', new THREE.BufferAttribute(new Float32Array(rows), 1))
  for (const [k, s] of Object.entries(a)) g.setAttribute(k, new THREE.BufferAttribute(new s.array.constructor(all[k]), s.itemSize, s.normalized))
  return g
}

// A single wing when time stands almost still: thin satin blades on dark shafts, and the emerald scales of its arm.
const SLOW = (pose) => ({
  vertexHead: /* glsl */ `
#ifdef VANE
const vec4 aFeather = vec4(0.0);
#else
in vec4 aFeather;
#endif
uniform float uBend, uPixel; uniform vec3 cameraPosition; in float aFade; out vec4 vFeather; out float vFront_; ${stroke(pose)}`,
  vertex: /* glsl */ `vFeather = aFeather; vec3 turn = strokeAt(uBeat.x); p += aMorph0.xyz * uMorphed * uBend; mat3 R = wingAt(turn); p = R * p; n = R * n; at = modelMatrix * vec4(p, 1.0); vFront_ = aFade;
  if (aFront.a < 0.06 && aFront.r + aFront.g + aFront.b < 0.36) at.xyz += normalize(mat3(modelMatrix) * n) * distance(at.xyz, cameraPosition) * uPixel * 2.0;      // a shaft never gets thinner than the picture can show`,
  fragment: /* glsl */ `
in vec4 vFeather; in float vFront_; uniform vec3 uRamp[24]; uniform float uShow; ${lit}
vec3 structural(float nm, float c) { float p = sat((nm * sqrt(1.0 - (1.0 - c * c) / 6.5) - 390.0) / 300.0) * 23.0; int i = min(int(p), 22); return mix(uRamp[i], uRamp[i + 1], p - float(i)); }
void main() {
  vec3 v = normalize(cameraPosition - vAt), n = normalize(vNormal), front = vFront.rgb * vFront.rgb, through = vThrough.rgb * vThrough.rgb, c, h = normalize(v + uKeyWay); if (dot(n, v) < 0.0) n = -n; float a = 1.0;
  #ifdef VANE
  float edge = vData.x, lead = vData.z, rows = vData.y * 190.0 - edge * 22.0, fine = sat(1.6 - fwidth(rows)), barb = 0.5 + 0.5 * sin(rows * 6.2831853) * fine;
  // the narrow front half of a feather lies over its neighbour, and hardly any light gets through both: the dark pleats beside the pale shafts
  float pleat = max(0.66 * lead * smoothstep(1.05, 0.55, edge), 0.50 * smoothstep(0.26, 0.02, edge));
  a = clamp(vThrough.a * (0.98 + 0.04 * barb) + 0.34 * pleat, 0.0, 1.0);
  c = feather(front, through * vec3(0.80, 0.72, 0.66) * (0.98 + 0.04 * barb), 0.62, vAt, normalize(n + 0.03 * (barb - 0.5) * v)) * (1.0 - pleat);
  c += (uKey * 0.013 * ggx(max(dot(n, h), 0.0), 0.30) * (0.9 + 0.2 * barb) + around(reflect(-v, n), 0.55) * 0.022) * (1.0 - 0.6 * pleat);
  #else
  float share = vFeather.y, edge = vData.x, along = vData.y, facing = max(dot(n, v), 0.0);
  if (share <= 0.0 && vFront.a < 0.06) c = feather(vec3(0.20, 0.172, 0.150), front, 0.0, vAt, normalize(v + uKeyWay)) * mix(0.10, 1.0, smoothstep(0.08, 0.30, along));      // a shaft: too thin to have a lit and a dark side
  else if (share <= 0.0) c = feather(front, through, 0.0, vAt, n) + around(reflect(-v, n), 0.35) * (0.04 + 0.5 * pow(1.0 - facing, 4.0));
  else {
    // barbs run from the shaft to the margin; only one scale in three stands so that it shines, and the light on it is broken by them
    float mine = vFeather.w, small = step(0.06, mine), streak = grain(vec3((along - 0.35 * edge) * 11.0, edge * 1.6, mine * 91.0), 1.0), blotch = grain(vHere + 5.3, 11.0), line = smoothstep(0.66, 0.96, edge), face = smoothstep(0.10, 0.62, facing), shines = mix(0.30, 1.0, smoothstep(0.60, 0.72, mine));
    float under = mix(0.34, 1.0, smoothstep(0.42, 0.76, along)), show = share * (1.0 - 0.45 * line) * mix(0.10, 1.0, face), tone = vFeather.z * under * mix(0.12, 1.45, line01(0.36, 0.64, streak)) * (0.35 + 1.2 * blotch) * mix(0.8, 1.0, small);
    vec3 col = structural((380.0 + 320.0 * vFeather.x) * 0.99, facing) * tone, brown = front * under * 0.2, base = mix(brown, col, show); float metal = show * 0.70 * shines, rim = vFront_ * smoothstep(0.62, 0.88, edge) * smoothstep(0.5, 0.8, along) * smoothstep(0.22, 0.44, grain(vHere + 1.7, 5.0));
    metal *= 1.0 - rim; c = feather(mix(base * (1.0 - metal), vec3(0.30, 0.165, 0.055), rim), vec3(0.84, 0.54, 0.19), max(vFront.a * 0.12, 0.5 * rim), vAt, n);      // the front row stands against the light: gold comes through its lips
    vec3 l = normalize(uLamp.xyz - vAt), r = reflect(-v, n); float k = uLamp.w / dot(uLamp.xyz - vAt, uLamp.xyz - vAt);
    c += base * metal * (around(r, 0.45) * min(openness(vAt), 1.6) + vec3(0.86, 1.0, 0.92) * k * max(dot(n, l), 0.0) * ggx(max(dot(n, normalize(v + l)), 0.0), 0.34) * 0.5 + uKey * max(dot(n, uKeyWay), 0.0) * ggx(max(dot(n, h), 0.0), 0.24) * 0.5);
  }
  #endif
  colour = vec4(c * a, a) * uShow;
}`,
})

/** Both wings of a bird. set() says where in their beat they are; a fan draws them while they are fast, a single wing when time slows. */
export class Wings {
  constructor(shared, model, { at, pose, blur, key = [[0, 1, 0], [1, 1, 1]], real = 1, still = null, hides = null }) {
    this.root = new THREE.Group(); this.fans = []; this.ones = []; this.at = at; const u = (value) => ({ value }), geos = model.geos.filter((g) => g.name.startsWith('wing')), fades = blur.fade || still ? frontEdge(geos) : []
    this.beat = u(new THREE.Vector4(0, 0.62, 0, 0)); this.show = u(1); this.one = u(1); this.bend = u(0); this.hold = [u(new THREE.Vector4(0, 0, 1, 0)), u(new THREE.Vector4(0, 0, 1, 0))]; this.way = u(new THREE.Vector3(...key[0]).normalize()); this.key = u(new THREE.Vector3(...key[1])); this.real = u(real)
    for (const side of [1, -1]) {
      const o = new THREE.Group(), hold = this.hold[side > 0 ? 0 : 1]; o.position.set(at[0] * side, at[1], at[2]); o.scale.x = side; this.root.add(o)
      const own = { uBeat: this.beat, uHold: hold, uKeyWay: this.way, uKey: this.key, uReal: this.real }
      geos.forEach((geo, i) => {
        const long = /vane/.test(geo.look), f = fan(shared, geo, { ...own, uShow: this.show }, { ...pose, ...blur, fade: blur.fade ? fades[i] : null, hides }); f.renderOrder = long ? 1 : 2; o.add(f); this.fans.push(f)
        if (!still) return
        const g = long ? new THREE.BufferGeometry() : (this.fine ??= scales(geo)); if (long) { g.setIndex(geo.levels[0]); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); g.setAttribute('aMorph0', geo.morphs[0].at); g.setAttribute('aFade', fades[i]) }
        const m = skin(shared, SLOW(pose), geo, null, { ...still, defines: long ? { VANE: '' } : {}, transparent: true, premultipliedAlpha: true, depthWrite: !long, uniforms: { ...own, uShow: this.one, uBend: this.bend, uRamp: u(RAMP.map((c) => new THREE.Vector3(...c))) } })
        const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.scale.setScalar(geo.extent); mesh.renderOrder = long ? 3 : 4; o.add(mesh); this.ones.push(mesh)
      })
    }
  }
  /** x: beats so far; rate: pace of the world, 1 is ours; shown: 0 folded away to 1. hold: [flap, twist, share of the sweep, sweep] in degrees for the right and the left wing; load: how hard it flies. */
  set(x, rate, { hertz, width, shimmer = 0.012, shown = 1, load = 0, hold = [[0, 0, 1, 0], [0, 0, 1, 0]] }) {
    // at full speed the eye takes in the same sweep in every picture, and it only drifts a little, twice a second: anything faster would flicker. As time slows the fan closes to the true path of the wing
    const near = smooth(0.35, 0.97, rate), slow = 1 - smooth(0.05, 0.5, rate), full = this.ones.length ? smooth(0.10, 0.34, rate) : 1, a = TAU * x
    this.beat.value.set((1 - near) * (x - Math.round(x)) + near * shimmer * Math.sin(a * 0.05), near * width + (1 - near) * Math.min((hertz * rate) / 48, width), load, 0)
    this.bend.value = -0.55 * Math.sin(a) * (1 + 0.5 * slow); this.show.value = full * shown; this.one.value = (1 - full) * shown
    hold.forEach((h, i) => this.hold[i].value.set(...h))
    for (const f of this.fans) f.visible = full * shown > 0.004
    for (const m of this.ones) { m.visible = (1 - full) * shown > 0.004; m.material.depthWrite = m.renderOrder === 4 && full < 0.5 }
  }
  get seen() { return this.show.value > 0.004 || this.one.value > 0.004 }
}

/**
 * A picture of nothing but wings, laid over the finished one. They are so thin that the lens would blur them with what is far behind, so they are drawn by themselves (size: share of the picture's own points) and softened by as much as
 * they are out of focus. lens: for wings that are not our own, which the scene can hide and which have air in front of them.
 */
export class Veil {
  constructor({ lens = null, shared = {}, order = 0, size = 0.66 } = {}) {
    this.scene = new THREE.Scene(); this.soft = 0; this.size = size; this.swing = 0; this.from = [[-1, -1, -1], [1, -1, -1]]; const u = (value) => ({ value })
    this.target = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })
    const g = new THREE.PlaneGeometry(1, 1, lens ? 8 : 1, lens ? 6 : 1); g.translate(0.5, 0.5, 0)
    this.uniforms = { uWings: u(this.target.texture), uSoft: u(0), uSwing: u(0), uFrom: u(new THREE.Vector4()), uBox: u(new THREE.Vector4(-1, -1, 1, 1)), uDeep: u(10), ...(lens && { ...shared, ...lens.air }) }; this.box = this.uniforms.uBox.value; this.sheetSize = u(new THREE.Vector2())
    this.hides = lens && { uDepth: lens.view.uDepth, uNearFar: lens.view.uNearFar, uSheet: this.sheetSize }
    this.sheet = new THREE.Mesh(g, new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, uniforms: this.uniforms, defines: lens ? { AIR: '' } : {},
      vertexShader: /* glsl */ `${EXACT} uniform vec4 uBox; in vec3 position; out vec2 vUv; out vec4 vAir;
#ifdef AIR
uniform mat4 projectionMatrix, viewMatrix; uniform vec3 cameraPosition; uniform float uDeep; ${light}${airy}
#endif
void main() {
  vec2 p = mix(uBox.xy, uBox.zw, position.xy); vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); vAir = vec4(0.0, 0.0, 0.0, 1.0);
  #ifdef AIR
  vec4 back; airAt(cameraPosition + vec3(p.x / projectionMatrix[0][0], p.y / projectionMatrix[1][1], -1.0) * uDeep * mat3(viewMatrix), uDeep + 1.0, back, vAir);
  #endif
}`,
      fragmentShader: /* glsl */ `${EXACT} uniform sampler2D uWings; uniform float uSoft, uSwing; uniform vec4 uFrom; in vec2 vUv; in vec4 vAir; out vec4 colour;      // uSoft: radius of the blur in points of the wings' own picture; uSwing: how far a wing beats meanwhile, turning about the nearer of the two shoulders uFrom. A few points along the feathers as well: shafts thinner than a point would be strings of beads
void main() {
  if (textureLod(uWings, vUv, 5.0).a < 0.0004) discard;
  vec2 size = vec2(textureSize(uWings, 0)), left = (vUv * 2.0 - 1.0 - uFrom.xy) * size * 0.5, right = (vUv * 2.0 - 1.0 - uFrom.zw) * size * 0.5, arm = dot(left, left) < dot(right, right) ? left : right; vec4 s = textureLod(uWings, vUv, 0.0);
  if (uSoft + uSwing > 0.004) { vec2 swing = vec2(-arm.y, arm.x) * uSwing, out_ = normalize(arm + 1e-4) * min(uSwing * 200.0, 1.0) * 6.0; float lod = max(log2(uSoft * 0.42), 0.0); s = vec4(0.0); for (int k = 0; k < 16; k++) { float r = sqrt((float(k) + 0.5) / 16.0), w = float(k) * 2.399963; s += textureLod(uWings, vUv + (vec2(cos(w), sin(w)) * r * uSoft + swing * ((float(k) + 0.5) / 8.0 - 1.0) + out_ * (fract(float(k) * 0.618034) - 0.5)) / size, lod); } s /= 16.0; }
  if (s.a < 0.002) discard; colour = vec4(s.rgb * vAir.a + s.a * vAir.rgb, s.a);
}`,
    }))
    this.sheet.userData.within = [this.target, this.scene]; this.sheet.frustumCulled = false; this.sheet.renderOrder = order; const old = new THREE.Color()
    this.sheet.onBeforeRender = (renderer, _, camera) => {
      const to = renderer.getRenderTarget(), w = Math.ceil(to.width * this.size), h = Math.ceil(to.height * this.size), alpha = renderer.getClearAlpha(); renderer.getClearColor(old)
      if (w !== this.target.width || h !== this.target.height) { this.target.setSize(w, h); this.sheetSize.value.set(1 / w, 1 / h) }
      const p = camera.projectionMatrix.elements; this.uniforms.uSoft.value = this.soft * h; this.uniforms.uSwing.value = this.swing; const [a, b] = this.from; this.uniforms.uFrom.value.set((a[0] * p[0]) / -a[2], (a[1] * p[5]) / -a[2], (b[0] * p[0]) / -b[2], (b[1] * p[5]) / -b[2])
      renderer.setRenderTarget(this.target); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(this.scene, camera)
      renderer.setRenderTarget(to); renderer.setClearColor(old, alpha)
    }
  }
  /** Softness of something this many cm away, as share of the picture's height. */
  blur(stage, z, most = 0.03) { const { uFocus, uOpening } = stage.lens.glass; return Math.min(most, (0.25 / Math.tan((stage.camera.fov * Math.PI) / 360)) * uOpening.value * Math.abs(1 / uFocus.value - 1 / z)) }
}
