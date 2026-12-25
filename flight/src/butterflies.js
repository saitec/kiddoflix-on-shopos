// The blue morpho that flies ahead of us, and the small ones: a few between the flowers, those that leave a flower for the valley with every grain of gold we bring, and the clouds of them over the valley, which rise and circle us when enough have come.
import * as THREE from 'three'
import { nearest } from './air.js'
import { forward, narrowest } from './flight.js'
import { TAU, add, clamp, cross, distance, dot, facing, lerp, scale, seeded, smooth, sub, toward, unit } from './maths.js'
import { assemble, loadMap, loadModels } from './models.js'
import { GREAT, body, fires, mane } from './morpho.js'
import { skin } from './skin.js'

// The blue is no pigment: thin plates throw it back, deeper the more we look along them.
const morpho = /* glsl */ `
uniform sampler2D uMap; ${fires}
vec3 wing(vec2 uv) { vec3 c = texture(uMap, uv).rgb; return c * c * mix(vec3(1.0), c, 0.2); }`

/** The pose of the wings at a point of the beat: down is quicker than up, and the tips lag. Degrees, and the bend of the wing. */
function beat(phase, depth = 1) {
  const p = phase - Math.floor(phase), a = p < 0.42 ? p / 0.42 : 1 + (p - 0.42) / 0.58, s = Math.sin(Math.PI * a) * depth
  return { lift: 24 + 54 * depth * Math.cos(Math.PI * a), bend: 0.75 * s, sweep: 5 * s, twist: -5 * s }
}

const SEEN = -880                                             // cm: from here on the valley can be seen
const CLEAR = 10                                              // cm: no small one comes nearer to the eye, or its wing would be the whole picture
const LIVE = 30, MOST = 250                                   // small ones that live over the valley, and all that there is room for with those we send
const CROWD = 2000                                            // more of them, seen only when all of them circle us
const POOL = 112                                              // so many can be on their way there at once

// One draw for all small ones. The model's wings span 13 cm, big makes them smaller. position.w says what a corner belongs to: a quarter is the fore wing, a half the hind wing, on the left less than nothing, 0 is the body.
const LIMBS = /* glsl */ `uniform vec3 cameraPosition; uniform float uFilm; out vec4 vKind;
// angle: how far the wings are up; lag: how far their ends trail behind the beat; kind: 0 blue, 1 orange, 2 yellow, 3 white, whose wings are cut differently, as in the film
void limbs(inout vec4 at, inout vec3 n, vec3 q, vec3 here, vec3 ahead, vec3 right, vec3 up, float big, float angle, float lag, float kind, float own) {
  float part = position.w * 4.0, side = part < 0.0 ? -1.0 : 1.0, near = (1.0 - uFilm) * (1.0 - smoothstep(45.0, 72.0, distance(here, cameraPosition))); vec3 w = q, m = n;
  if (abs(part) > 0.5) {
    bool fore = abs(part) < 1.5; vec2 cut = kind < 0.5 ? vec2(1.0) : kind < 1.5 ? (fore ? vec2(1.04, 0.80) : vec2(0.80, 0.72)) : kind < 2.5 ? (fore ? vec2(0.98) : vec2(0.92, 0.86)) : (fore ? vec2(0.96, 0.90) : vec2(0.98, 0.88)); q.xz *= mix(cut, vec2(1.0), uFilm);
    float a = angle - 0.078 * lag * q.x, b = angle - 0.156 * lag * q.x, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b);
    w = vec3(q.x * ca - q.y * sa, q.x * sa + q.y * ca, q.z); m = vec3(n.x * cb - n.y * sb, n.x * sb + n.y * cb, n.z); w.x = (w.x + 0.12) * side; m.x *= side;
  } else w *= 1.0 - uFilm;
  at = vec4(here + (right * w.x + up * w.y - ahead * w.z) * big, 1.0); n = right * m.x + up * m.y - ahead * m.z; vKind = vec4(kind, own, abs(part), near);
}
// it makes way for us
vec3 apart(vec3 p) { vec3 off = p - cameraPosition; float gap = length(off); return gap < ${2 * CLEAR}.0 ? cameraPosition + off / max(gap, 0.01) * (${CLEAR}.0 + gap * gap / ${4 * CLEAR}.0) : p; }`

const WINGS = /* glsl */ `${morpho} uniform sampler2D uRelief; in vec4 vKind;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  int kind = int(vKind.x + 0.5); vec2 gx = dFdx(vUv), gy = dFdy(vUv); float near = vKind.w;
  if (vKind.z < 0.5) { vec3 c = (kind == 0 ? vec3(0.020, 0.017, 0.020) : kind == 1 ? vec3(0.075, 0.032, 0.014) : kind == 2 ? vec3(0.26, 0.19, 0.06) : vec3(0.24, 0.23, 0.21)) * (0.5 + grain(vHere, 7.0)); return Sheet(c, c, 0.15, 0.8, 0.0, 0.3, vec3(0.0)); }
  vec3 upper = wing(vUv), lower = wing(vUv + vec2(0.5, 0.0)); float mask = max(upper.b - upper.r, 0.0), inside = smoothstep(0.04, 0.22, mask);
  if (kind == 0) {
    vec3 fire = fires(max(dot(n, v), 0.0)) * mask, base = vec3(upper.r, min(upper.g, upper.r), upper.r) + 0.9 * fire;
    return Sheet(under ? lower : base, mix(lower * 0.3, vec3(0.012, 0.130, 0.72), mask), 0.30, 0.70, 0.0, 0.14, vec3(0.0));
  }
  vec3 dye = kind == 1 ? vec3(0.86, 0.27, 0.018) : kind == 2 ? vec3(0.86, 0.60, 0.07) : vec3(0.80, 0.79, 0.72), edge = kind == 1 ? vec3(0.05, 0.022, 0.012) : kind == 2 ? vec3(0.40, 0.20, 0.03) : vec3(0.34, 0.33, 0.31);
  if (kind == 3) dye *= 1.0 + 0.2 * near; dye = mix(edge, dye, inside) * mix(0.86, 1.1, vKind.y); float veil = 1.0;
  if (near > 0.0) {      // close to us it has veins, white dots in a dark margin, and a paler side below
    vec3 r = textureGrad(uRelief, vec2(vUv.x * 2.0, vUv.y), gx * vec2(2.0, 1.0), gy * vec2(2.0, 1.0)).rgb * 2.0 - 1.0; float vein = near * smoothstep(0.10, 0.42, length(r.rg * abs(r.rg))), dots = near * smoothstep(0.10, 0.5, -r.b);
    if (under) dye = mix(dye, inside * (kind == 1 ? vec3(0.78, 0.42, 0.14) : kind == 2 ? vec3(0.80, 0.68, 0.24) : vec3(0.90, 0.88, 0.62)) + (1.0 - inside) * edge * 1.6, 0.55 * near);
    dye = mix(dye, kind == 1 ? vec3(0.035, 0.016, 0.010) : dye * (kind == 2 ? vec3(0.66, 0.48, 0.30) : vec3(0.58, 0.58, 0.52)), vein * 0.85); veil -= vein * (kind == 1 ? 0.85 : 0.35); dye = mix(dye, vec3(0.80, 0.77, 0.68), dots * (kind == 2 ? 0.25 : 0.8));
  }
  return Sheet(dye, dye * vec3(1.0, 0.90, 0.72) * veil, 0.52, 0.65, 0.0, 0.14, vec3(0.0));
}`

// Those that live somewhere. Each keeps to a room of its own and wanders in it on three slow waves an axis, as in the film.
const SMALL = {
  vertexHead: /* glsl */ `uniform float uWorld, uCalm, uFlee; uniform vec3 uBell; uniform vec4 uHub; in vec4 iHome, iRoom, iOwn, iCome, iWay, iLane; ${LIMBS}
float slow(float s) { return s < 3.0 ? s * s / 6.0 : s - 1.5; }      // the seconds that count for something which gets going in three
// Where one is on the great wheel round us, uHub, d seconds from now, when it would else be at p. iLane: how far from us it circles, how high, where on the way round it began, how fast it goes. uBell is the last flower: in which direction, how wide, and how far out one is behind it.
vec3 wheel(vec3 p, float d, out float e) {
  vec4 o = fract(iOwn.yzwx * 17.31); vec3 q = p - uHub.xyz; float far = length(q), goal = iLane.z - 0.5 * cos(iLane.z), mid = iRoom.x > 0.0 ? -1.57 : goal, from = mid + mod(atan(q.z, q.x) - mid + 3.1416, 6.2832) - 3.1416, t = uHub.w + d, s = max(t - 1.8 * o.x * o.x - 0.003 * max(min(far, 400.0) - 100.0, 0.0), 0.0);      // the near ones rise first
  e = min(s / (2.8 + 1.6 * o.z + 0.8 * abs(goal - from)), 1.0); e = iRoom.x > 0.0 ? e * e * (3.0 - 2.0 * e) : e * (2.0 - e);
  float ph = iLane.z - iLane.w * slow(s) + 0.14 * e * sin(0.31 * t + 40.0 * o.w), round_ = ph - 0.5 * cos(ph);      // it is before us for longer than behind us
  float up = iLane.y - (iLane.x < 19.0 ? -0.5 : 0.42 * smoothstep(-0.1, 0.5, iLane.y + 0.6)) * cos(round_) + 0.07 * sin(0.43 * t + 50.0 * o.x) + 0.05 * sin(0.97 * t + 70.0 * o.y), wide = iLane.x * (1.0 - (iLane.x < 30.0 ? 0.15 : 0.5) * sin(round_)) * (1.0 + 0.09 * sin(0.37 * t + 60.0 * o.z) + 0.05 * sin(0.83 * t + 30.0 * o.x));
  float a = mix(from, round_, e), h = mix(asin(clamp(q.y / max(far, 1.0), -1.0, 1.0)), up, e), r = mix(far, wide, e) * (1.0 + 7.0 * uFlee * uFlee) + 60.0 * uFlee * uFlee; h += uFlee * uFlee * (0.4 + 0.8 * o.w);
  r = mix(r, max(r, uBell.z), (1.0 - smoothstep(uBell.y, uBell.y + 0.25, abs(mod(a - uBell.x + 3.1416, 6.2832) - 3.1416))) * smoothstep(-0.32, -0.14, h));      // nobody flies through the flower
  return uHub.xyz + r * vec3(cos(h) * cos(a), sin(h), cos(h) * sin(a)) + e * 2.6 * sin(vec3(5.3, 7.1, 4.7) * (0.8 + 0.5 * o.xyz) * t + 90.0 * o.zxy);
}
vec3 sines(vec3 k, float t) { return 0.56 * sin(k * t * (1.1 + 1.2 * fract(iOwn.xyz * 7.1)) + iOwn.xyz * 40.0) + 0.30 * sin(k.yzx * t * (3.1 + 2.1 * fract(iOwn.yzx * 5.3)) + iOwn.zxy * 60.0); }`,
  vertex: /* glsl */ `
  float t = uWorld + iOwn.w * 50.0, big = iHome.w; vec3 k = sign(iOwn.xyz - 0.5), flutter = 0.14 * sin(k.zxy * t * 9.5 + iOwn.yzx * 80.0);
  vec3 a = sines(k, t - 0.12), b = sines(k, t + 0.12), here = iHome.xyz + iRoom.xyz * (0.5 * (a + b) + flutter), go = (b - a) / 0.24 * iRoom.xyz + vec3(cos(iOwn.w * 6.283), 0.0, sin(iOwn.w * 6.283)) * 60.0, top = vec3(0.0, 1.0, 0.0);
  float beat = 6.2832 * (13.5 - 12.0 * big) * t;
  if (uFilm < 0.5) {
    float since = uWorld - iCome.w; if (since < 0.0) { big = 0.0; since = 0.0; }      // still on its way
    if (since < 4.0) { float e = smoothstep(0.0, 1.0, since / 3.6), k = exp(-1.1 * since); vec3 p = iCome.xyz + iWay.xyz * (1.0 - k) / 1.1; go = mix(iWay.xyz * k, go, e) + (here - p) * 6.0 * e * (1.0 - e) / 3.6; here = mix(p, here, e); }
    beat *= mix(1.0, 0.4, uCalm);
    if (uHub.w >= 0.0) {
      float e; vec3 p0 = wheel(here - 0.12 * go, -0.12, e), p1 = wheel(here + 0.12 * go, 0.12, e); here = 0.5 * (p0 + p1); go = mix(go, (p1 - p0) / 0.24, e); top += 0.8 * e * normalize(uHub.xyz - here); beat -= 6.2832 * (13.5 - 12.0 * big) * 0.4 * slow(uHub.w) - 60.0 * uFlee * uFlee;
      big *= iRoom.x > 0.0 ? 1.0 : smoothstep(0.0, 0.25, e);
    }
  }
  vec3 ahead = normalize(vec3(go.x, 0.45 * length(go.xz) * (0.2 + iOwn.x * 0.5) + 0.35 * go.y, go.z)), right = normalize(cross(ahead, top)), up = cross(right, ahead);
  float turn = beat + 0.7 * sin(2.3 * t + iOwn.y * 6.0), work = mix(0.10, 1.0, smoothstep(-0.85, -0.35, sin(t * (1.6 + 1.8 * iOwn.z) + iOwn.y * 9.0))), angle = mix(0.24, 0.42, work) + work * (0.90 * sin(turn) + 0.15 * sin(2.0 * turn + 0.6));
  here.y -= 0.7 * big * work * sin(turn - 0.9); vHere = p * uExtent;
  limbs(at, n, vHere, apart(here), ahead, right, up, big, angle, (1.0 - uFilm) * work * 0.5 * cos(turn), iRoom.w, iOwn.x);
  if (uHub.w >= 0.0) at.xyz = mix(cameraPosition, at.xyz, mix(0.45, 1.0, smoothstep(14.0, 24.0, distance(here, cameraPosition))));      // half as large and half as far away is the same picture, only softer: this eye hardly blurs what is near`,
  sheet: WINGS,
}

// Those that are on their way: where they are and how they lie in the air is reckoned below, one by one.
const SENT = {
  vertexHead: /* glsl */ `in vec4 iAt, iGo, iTop; in vec2 iKind; ${LIMBS}`,
  vertex: /* glsl */ `
  vec3 right = normalize(cross(iGo.xyz, iTop.xyz)), up = cross(right, iGo.xyz); vHere = p * uExtent;
  limbs(at, n, vHere, apart(iAt.xyz), iGo.xyz, right, up, iAt.w, iGo.w, iTop.w, iKind.x, iKind.y);`,
  sheet: WINGS,
}

/**
 * A small butterfly in one piece: its wings and a body with head and feelers. few: so many points are left of the outline of each wing, for those that are only seen from afar; without it the wings are the model's own, light ones.
 */
function whole({ attributes, levels, extent }, few = 0) {
  const { position: P, normal: N, uv: U } = attributes, index = Array.from(levels[1].array), at = (i) => [0, 1, 2].map((k) => (P.array[i * 4 + k] / 32767) * extent), out = { p: [], n: [], uv: [], index: [] }
  const point = (p, n, uv, part) => { out.p.push(...p.map((v) => Math.round((v / extent) * 32767)), Math.round((part / 4) * 32767)); out.n.push(...n.map((v) => Math.round(v * 127)), 0); out.uv.push(...uv.map((v) => Math.round(v * 65535))); return out.p.length / 4 - 1 }
  // which corners hang together: the fore wing and the hind wing
  const up = new Map(index.map((i) => [i, i])), top = (i) => { while (up.get(i) !== i) i = up.get(i); return i }; for (let t = 0; t < index.length; t += 3) for (const k of [1, 2]) up.set(top(index[t + k]), top(index[t]))
  const wings = [...new Set(index.map(top))].map((id) => { const all = [...up.keys()].filter((i) => top(i) === id); return { id, z: all.reduce((s, i) => s + at(i)[2], 0) / all.length } }).sort((a, b) => a.z - b.z)
  wings.forEach(({ id }, w) => {
    let own = index.filter((i) => top(i) === id)
    if (few) {
      // its outline, of which the corners that say least go one after the other, and a fan from the root
      const next = new Map(), edges = new Set(); for (let t = 0; t < own.length; t += 3) for (let k = 0; k < 3; k++) edges.add(`${own[t + k]} ${own[t + ((k + 1) % 3)]}`)
      for (const e of edges) { const [a, b] = e.split(' ').map(Number); if (!edges.has(`${b} ${a}`)) next.set(a, b) }
      const rim = [...next.keys()].slice(0, 1); while (rim.length < next.size && next.get(rim.at(-1)) !== rim[0]) rim.push(next.get(rim.at(-1)))
      const says = (i) => { const [a, b, c] = [rim.at(i - 1), rim[i], rim[(i + 1) % rim.length]].map(at), [x, z, X, Z] = [b[0] - a[0], b[2] - a[2], c[0] - a[0], c[2] - a[2]]; return Math.abs(x * Z - z * X) }
      while (rim.length > few) rim.splice(rim.map((_, i) => says(i)).reduce((best, v, i, all) => (v < all[best] ? i : best), 0), 1)
      const root = rim.reduce((best, i, k) => (at(i)[0] < at(rim[best])[0] ? k : best), 0); own = rim.slice(2).flatMap((_, k) => [0, k + 1, k + 2].map((j) => rim[(root + j) % rim.length]))
    }
    for (const side of [1, -1]) {
      const made = new Map(), of = (i) => { if (!made.has(i)) made.set(i, point(at(i), [0, 1, 2].map((k) => N.array[i * 4 + k] / 127), [0, 1].map((k) => U.array[i * 2 + k] / 65535), side * (w + 1))); return made.get(i) }
      for (let t = 0; t < own.length; t += 3) out.index.push(...(side > 0 ? [0, 1, 2] : [0, 2, 1]).map((k) => of(own[t + k])))      // mirrored, a face turns its back
    }
  })
  // the body, a tube from the tail to the head, and two feelers
  const tube = few ? [[2.2, 0.02, -0.05], [-0.1, 0.24, 0.03], [-0.95, 0.05, 0.03]] : [[2.3, 0.06, -0.10], [1.5, 0.21, -0.02], [0.45, 0.24, 0.03], [-0.15, 0.36, 0.03], [-0.62, 0.21, 0.03], [-0.82, 0.23, 0.04], [-1.05, 0.09, 0.03]], round = few ? 3 : 6
  const rings = tube.map(([z, r, y]) => Array.from({ length: round }, (_, k) => { const a = (k / round) * TAU, n = [Math.cos(a), Math.sin(a), 0]; return point([n[0] * r, y + n[1] * r, z], n, [0, 0], 0) }))
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < round; k++) { const q = (k + 1) % round, [a, b, c, d] = [rings[i][k], rings[i][q], rings[i + 1][k], rings[i + 1][q]]; out.index.push(a, c, b, b, c, d) }
  if (!few) for (const s of [1, -1]) for (const flat of [[1, 0, 0], [0, 1, 0]]) {
    const row = [[0.05, 0.08, -0.95], [0.55, 0.45, -2.0], [0.92, 0.36, -2.85]].map((q, i) => [-1, 1].map((e) => point([s * q[0], q[1], q[2]].map((v, k) => v + flat[k] * e * [0.025, 0.02, 0.05][i]), [0, 1, 0], [0, 0], 0)))
    for (let i = 0; i < 2; i++) out.index.push(row[i][0], row[i][1], row[i + 1][0], row[i][1], row[i + 1][1], row[i + 1][0])
  }
  return { position: new THREE.BufferAttribute(new Int16Array(out.p), 4, true), normal: new THREE.BufferAttribute(new Int8Array(out.n), 4, true), uv: new THREE.BufferAttribute(new Uint16Array(out.uv), 2, true), index: new THREE.BufferAttribute(new Uint16Array(out.index), 1) }
}

/** Where the bird hangs still again after the move it is in, and what it sees from there. half and high: how far the picture reaches to the side and up, beside a length of one, as far as we use it. left: the seconds until then, less the last moment, when those who wait for it set off. */
function rest(bird, { fov, aspect }) {
  const tall = Math.tan((fov * Math.PI) / 360), m = bird.move, more = m ? 1 - m.seen : 0, yaw = bird.yaw + (m ? m.dYaw * more : 0), pitch = bird.pitch + (m ? m.dPitch * more : 0), ahead = forward(yaw, pitch), right = [Math.cos(yaw), 0, Math.sin(yaw)]
  return { at: m ? m.to : bird.at, ahead, right, up: cross(right, ahead), half: Math.min(0.75, tall * aspect), high: Math.max(0.42, 0.6 * tall), left: m?.kind === 'zip' ? Math.max(0, m.seconds - m.t - 0.16) : 0 }
}

/** How free the air is for those who want to be seen. The air's own grid leaves out the flowers that we drink from, so the last one is a ball behind its mouth here. */
function sight({ air, last }) { if (!last) return air.clear; const { mouth, out, size } = last, q = add(mouth, scale(out, -0.4 * size)); return (p) => Math.min(air.clear(p), distance(p, q) - 0.75 * size + 2.5) }

/** A place in that picture: in its upper half and at its sides, some near and some further out, and if possible no leaf and no flower is before it. */
function place({ side, wide, near, deep }, { at, ahead, right, up, half, high }, clear, r) {
  let best, most = -1
  for (let k = 0; k < 8 && most < 2.5; k++) {      // the more often in vain, the nearer to us
    const x = (k % 4 < 3 ? side : -side) * lerp(wide, 0.88, r()), p = add(at, scale(add(ahead, add(scale(right, x * half), scale(up, high * lerp(0.05, 0.88, r())))), Math.max(17, lerp(near, deep, r()) * (1 - 0.1 * k)))), free = narrowest(at, null, p, clear, 8)
    if (free > most) { most = free; best = p }
  }
  return best
}

export class Butterflies {
  static async open(base, places, shared, { quality }) {
    const [models, map, relief] = await Promise.all([loadModels(base, ['morpho']), ...['morpho_wing.jpg', 'morpho_relief.jpg'].map((name) => loadMap(base + name, [false, false]))])
    return new Butterflies(models.morpho, map, relief, places, shared, quality)
  }

  constructor(model, map, relief, places, shared, quality) {
    const u = (value) => ({ value }); this.scene = new THREE.Scene()
    // wings, body and the hairs at the wings' roots are one shader
    const great = () => skin(shared, GREAT, { ...model.geos.find((g) => g.look === 'morpho_wing') }, null, { spec: 0.1, keep: [0.42, 0.42, 0.42], defines: { PLUMAGE: '' }, uniforms: { uMap: u(map), uRelief: u(relief) } })
    this.guide = assemble(model, (look) => (look === 'morpho_wing' ? great() : null))
    this.right = this.guide.node('wing_R'); this.left = this.guide.node('wing_L'); this.root = this.right.position.x; this.wings = this.guide.meshes().filter((m) => m.name === 'morpho_wing')
    const coat = great(), hang = (node, fur) => { const m = new THREE.Mesh(fur.geometry, coat); m.userData = fur; node.add(m); return m }, fur = body(), locks = mane(); coat.uniforms.uExtent.value = 1; coat.uniforms.uUv.value.set(0, 0, 1, 1)
    this.fur = [hang(this.guide.root.children[0], fur), hang(this.right, locks), hang(this.left, locks)]; this.guide.root.traverse((m) => { m.frustumCulled = false })
    this.scene.add(this.guide.root); this.phase = 0; this.turn = new THREE.Quaternion()
    // the small ones
    const geo = model.geos.find((g) => g.look === 'morpho_wing'), r = seeded(14), list = [], kind = (least) => { const k = lerp(least, 1, r()); return k < 0.32 ? 0 : k < 0.59 ? 1 : k < 0.81 ? 2 : 3 }, span = [[7.4, 9], [4.6, 7.2], [4, 6.4], [3, 5.4]]
    const one = (x, y, z, room, least = 0) => { const k = kind(least), size = lerp(...span[k], r()) / 13; list.push([[x, y, z, size], [...room.map((v) => v * lerp(0.6, 1.4, r())), k], [r(), r(), r(), r()]]) }
    for (let i = 0; i < MOST; i++) { const d = lerp(75, 420, r() ** 0.8); one(4 + d * lerp(-0.78, 0.78, r()), 24 + d * lerp(-0.26, 0.27, r()), -1003 - d, [28, 11, 28]) }
    // in the forest none of them is blue: whatever is blue there leads the way
    for (const f of places.flowers) if (f[3] > -940 && f[2] > -30 && r() < 0.2 && list.length < MOST + 34) one(f[1] + lerp(-16, 16, r()), f[2] + lerp(0, 16, r()), f[3] + lerp(-6, 18, r()), [13, 7, 13], 0.32)
    // those of the forest first, because the valley's are drawn only near the valley; then those that live there, and last those that we send, of whom none is blue either
    const all = list.splice(0, MOST), blue = all.filter((q) => q[1][3] === 0), other = all.filter((q) => q[1][3] > 0); this.first = list.length
    list.push(...blue.splice(0, LIVE / 2), ...other.splice(0, LIVE / 2), ...other, ...blue)
    const n = list.length, fine = whole(geo), light = whole(geo, 10), four = (rows, Kind = THREE.InstancedBufferAttribute) => new Kind(new Float32Array(rows.flat()), 4)
    const shape = (from, own) => { const g = new THREE.InstancedBufferGeometry(); g.setIndex(from.index); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, from[k]); for (const [k, a] of Object.entries(own)) g.setAttribute(k, a); return g }
    const all_ = this.all = { uFilm: u(0), uCalm: u(0), uFlee: u(0), uHub: u(new THREE.Vector4(0, 0, 0, -1)), uBell: u(new THREE.Vector3(0, 0, 1)), uMap: u(map), uRelief: u(relief) }, coat_ = (kind, keep = 0.5) => skin(shared, kind, { ...geo, morphs: [], attributes: { uv: fine.uv } }, null, { spec: 0.1, keep: [keep, keep, keep], uniforms: all_ })
    const put = (g, material) => { const m = new THREE.Mesh(g, material); m.frustumCulled = false; this.scene.add(m); return m }, live = coat_(SMALL)
    this.filmed = { iHome: four(list.map((q) => q[0])), iRoom: four(list.map((q) => q[1])) }
    // in the game those that we send fly nearer than in the film, and rather before the mist and the hills than before the meadow or behind the last flower: they are to be seen
    for (const [at, room, own] of list.slice(this.first + LIVE)) { const d = lerp(80, 300, r() ** 1.3); at.splice(0, 3, 4 + d * lerp(-0.85, 0.45, 0.5 * (r() + r())), 24 + d * lerp(-0.14, 0.34, r()), -1003 - d); if (room[3] === 0) { room[3] = 1 + Math.floor(3 * own[0]); at[3] = lerp(...span[room[3]], own[1]) / 13 } }
    this.home = list.slice(this.first).map((q) => ({ at: q[0], kind: q[1][3], own: q[2] }))
    const empty = (m) => Array.from({ length: m }, () => [0, 0, 0, -99])
    this.small = put(shape(fine, this.game = { iHome: four(list.map((q) => q[0])), iRoom: four(list.map((q) => q[1])), iOwn: four(list.map((q) => q[2])), iCome: four(empty(n)), iWay: four(empty(n)), iLane: four(empty(n)) }), live); this.small.geometry.instanceCount = n
    // more of them, who sit in the meadow until all of them rise, and never come near
    const many = Math.round(CROWD * (0.5 + 0.5 * quality.detail)), rest = Array.from({ length: many }, () => { const k = kind(0.2); return [[0, 0, 0, lerp(...span[k], r()) / 13], [0, 0, 0, k], [r(), r(), r(), r()]] })
    this.crowd = put(shape(light, { iHome: four(rest.map((q) => q[0])), iRoom: four(rest.map((q) => q[1])), iOwn: four(rest.map((q) => q[2])), iCome: four(empty(many)), iWay: four(empty(many)), iLane: four(empty(many)) }), live); this.crowd.geometry.instanceCount = many; this.crowd.visible = false
    // those on their way
    const own = { iAt: four(empty(POOL)), iGo: four(empty(POOL)), iTop: four(empty(POOL)), iKind: new THREE.InstancedBufferAttribute(new Float32Array(2 * POOL), 2) }; for (const a of Object.values(own)) a.setUsage(THREE.DynamicDrawUsage)
    this.sent = put(shape(fine, own), coat_(SENT, 0.85)); this.sent.visible = false; this.span = span; this.random = r
    this.pool = Array.from({ length: POOL }, () => ({ on: false, p: [0, 0, 0], v: [0, 0, 0], dir: [0, 0, -1], to: [0, 0, 0] })); this.z = 0
    this.reset()
  }

  /** The further away, the fewer hairs: they never get thinner than a point, so all of them together would be a cloud of dust. */
  hairs(far) { for (const m of this.fur) { const { solid, all } = m.userData; m.geometry.setDrawRange(0, solid + 9 * Math.round(((all - solid) / 9) * Math.min(1, (9 / far) ** 1.5))) } }

  pose(at, turn, phase, depth, flat = 0) {
    const { root } = this.guide, b = beat(phase, depth), d = Math.PI / 180, lift = lerp(b.lift, 5, flat) * d, s = lerp(b.sweep, 0, flat) * d, t = lerp(b.twist, 0, flat) * d
    root.position.fromArray(at); root.quaternion.copy(turn)
    this.right.rotation.set(t, s, lift, 'YZX'); this.left.rotation.set(t, -s, -lift, 'YZX'); this.right.position.x = this.root - 0.2 * flat; this.left.position.x = 0.2 * flat - this.root
    for (const m of this.wings) m.material.uniforms.uMorph.value = b.bend * (1 - flat)
  }

  update(dt, story, events, stage) {
    const { camera, lens } = stage
    const { guide } = story, own = dt * story.pace, [x, y, z] = guide.way, at = new THREE.Vector3(...guide.at), far = at.distanceTo(camera.position)
    this.guide.root.visible = story.running && far > 5; this.hairs(far)
    // when it has opened its wings it comes so near for a second that there is nothing but blue, and the eye follows it
    const near = guide.open > 0 ? smooth(0.95, 1.45, guide.show) * (1 - smooth(2.35, 3.0, guide.show)) * (guide.off ? 1 - smooth(0, 0.2, guide.gone) : 1) : 0; if (near > 0) { const by = lerp(far, Math.min(far, 5.6), near), to = camera.getWorldDirection(new THREE.Vector3()); at.sub(camera.position).normalize().lerp(to, 0.85 * near).normalize().multiplyScalar(by).add(camera.position); lens.glass.uFocus.value = lerp(lens.glass.uFocus.value, by, near); lens.glass.uOpening.value *= 1 - 0.8 * near }
    this.phase += own * lerp(6.2, 1.4, guide.open)
    // while it opens its wings before us, its back is turned to us and its head is up
    const flying = facing(Math.atan2(x, -z), 0.30 + 0.6 * Math.asin(Math.max(-1, Math.min(1, y))), 0.25 * Math.sin(guide.t * 1.7)), shown = facing(Math.atan2(at.x - camera.position.x, camera.position.z - at.z) + 0.10 * Math.sin(guide.t * 1.9), 1.28, 0.08)
    const to = new THREE.Quaternion(...flying), up = new THREE.Vector3(0, 1, 0).applyQuaternion(to), eye = camera.position.clone().sub(at).normalize()
    // it leans its back towards us, the further away the more: seen from behind, wings that lie flat would be a dark line, and it has to be the one blue thing ahead
    to.premultiply(new THREE.Quaternion().setFromUnitVectors(up, up.clone().addScaledVector(eye, lerp(0.35, 1.5, smooth(12, 60, far))).normalize())).slerp(new THREE.Quaternion(...shown), smooth(0, 1, guide.open)); this.turn.slerp(to, toward(9, own))
    this.pose(at.toArray(), this.turn, this.phase, 1, guide.open * (0.85 + 0.15 * Math.sin(guide.t * 5)))
    for (const e of events) if (e.name === 'begin' || e.name === 'end') this.reset(); else if (e.name === 'sent') this.send(e, story, stage); else if (e.name === 'dive' && this.risen >= 0) this.fled = 0
    this.fly(own, story, stage); this.gather(own, story, stage); this.z = camera.position.z
  }

  /** As at the start of a flight: nobody is on the way, and over the valley there are only those that live there. */
  reset() { for (const b of this.pool) b.on = false; for (let i = 0; i < LIVE; i++) this.arrive(i); this.shown = LIVE; this.risen = this.fled = -1; this.all.uHub.value.w = -1; this.all.uFlee.value = 0; this.crowd.visible = false }

  /** The i-th over the valley comes at a time from a place with a speed. Without them it has been there for long. */
  arrive(i, when = -99, p = null, v = null) { const { iCome, iWay } = this.game, k = 4 * (this.first + i); if (p) { iCome.array.set(p, k); iWay.array.set(v, k) } iCome.array[k + 3] = when; iCome.needsUpdate = iWay.needsUpdate = true }

  /** n of them leave: out of the flower whose nectar we drink, or from where we met somebody. */
  send({ n, at, why }, story, { camera }) {
    const r = this.random, { mode, calm } = story, eye = camera.position.toArray(), sip = mode === 'sip', end = rest(story.bird, camera), near = this.z < SEEN, next = story.rows[0]?.to.mouth, turn = next ? Math.sign(dot(sub(next, eye), end.right)) || 1 : 1, first = r(), free = sight(story), there = mode === 'zip' && why !== 'found' && distance(at, end.at) < 45      // we are flying to that very place: they burst out before our eyes
    for (let k = 0; k < n; k++) {
      const b = this.pool.find((q) => !q.on), i = this.shown < MOST ? this.shown++ : -1; if (i >= 0) this.arrive(i, near && b ? 1e6 : -99); if (!b) continue
      const who = this.home[i < 0 ? LIVE + Math.floor(r() * (MOST - LIVE)) : i], side = r() < (n < 4 ? 0.85 : 0.6) ? turn : -turn
      b.on = true; b.i = near ? i : -1; b.kind = who.kind; b.size = who.at[3]; b.own = who.own[0]; b.phase = r(); b.t = b.free = 0; b.seed = 100 * r(); b.at = 0
      // its place round us while we drink, as an angle from straight up, and where it then goes in the picture we have when we hang still again: the more there are, the wider and deeper the swarm
      b.round = n < 4 ? turn * lerp(0.5, 1.1, r()) + k * 2.1 : TAU * (first + k * 0.618); b.spin = side * lerp(0.25, 0.8, r()); b.edge = lerp(0.72, 1.02, r()); b.far = lerp(calm ? 20 : 16, 42, r()); b.quick = lerp(8, 12, r()) * (calm ? 0.6 : 1)
      b.side = side; b.wide = there ? 0.5 : 0.15; b.near = calm ? 23 : 19; b.deep = b.near + 9 + 0.9 * n; b.speed = lerp(85, 150, r()) * (calm ? 0.65 : 1); b.lane = [side * lerp(6, 30, r()), lerp(2, 26, r())]; b.stay = lerp(1.3, 1.8, r()); b.off = 0.3 * r() * Math.min(1, n / 12); b.left = lerp(1.4, 2.1, r()); b.linger = lerp(0.5, 1, r()); b.go = end.ahead
      b.wait = there ? 0.12 * (k / n) : sip ? (k / n) ** 1.4 * (0.08 + 0.014 * n) : end.left + 0.4 * (k / n) + 0.1 * r(); b.v = there ? [80 * r() - 40, 30 + 50 * r(), 80 * r() - 40] : [0, 0, 0]; b.way = sip ? 0 : 1
      if (sip) b.p = add(at, add(scale(unit(sub(at, eye)), lerp(7, 11, r())), [2 * r() - 1, 2 * r() - 1, 2 * r() - 1]))
      else if (!there && (mode === 'zip' || why === 'found')) { b.p = add(end.at, add(scale(end.ahead, mode === 'zip' ? lerp(-24, -6, r()) : lerp(2, 12, r())), add(scale(end.right, side * lerp(16, 26, r())), [0, lerp(-12, 5, r()), 0]))); b.v = add(scale(end.ahead, mode === 'zip' ? 90 : 25), [0, 30, 0]) }      // they come from beside and behind us
      else b.p = add(at, [3 * r() - 1.5, 2 * r() - 1, 3 * r() - 1.5])
      if (b.way) b.to = place(b, end, free, r)
      b.dir = unit([b.p[0] - eye[0], Math.abs(b.p[1] - eye[1]), b.p[2] - eye[2]])
    }
  }

  /** One step of all that are on their way. own: seconds of the bird's own clock. */
  fly(own, story, { camera }) {
    const { path } = story.places, { air } = story, { iAt, iGo, iTop, iKind } = this.sent.geometry.attributes, e = camera.matrixWorld.elements, { x: ex, y: ey, z: ez } = camera.position, th = Math.tan((camera.fov * Math.PI) / 360), tw = th * camera.aspect, sip = story.mode === 'sip', ease = story.calm ? 0.6 : 1, shy = this.shy ??= [{ wide: 8, past: 4 }, { wide: 5, past: 4 }, { wide: 12, past: 24, last: add(story.final.mouth, [2, 3, -4]) }]
    shy[0].at = story.guide.at; shy[1].at = story.rows[0]?.to.mouth; shy[2].at = story.visit === story.final ? shy[2].last : null
    let n = 0
    for (const b of this.pool) {
      if (!b.on || (b.wait -= own) > 0) continue
      b.t += own; const { p, v, dir, t } = b
      if (b.way === 0 && (t > b.stay || (!sip && (b.off -= own) < 0))) { const end = rest(story.bird, camera); b.way = 1; b.to = place(b, end, sight(story), this.random); b.go = end.ahead }
      if (sip && b.way === 1 && b.free < b.linger) { const x = (p[0] - ex) * e[0] + (p[1] - ey) * e[1] + (p[2] - ez) * e[2], y = (p[0] - ex) * e[4] + (p[1] - ey) * e[5] + (p[2] - ez) * e[6]; b.way = 0; b.round = Math.atan2(x / tw, y / th) - b.spin * t; b.stay += t }      // we drink where they just came out: they stay with us
      if (b.way === 0) {      // round us, at the edge of the picture
        const a = b.round + b.spin * t, x = Math.sin(a) * b.edge * tw, y = Math.cos(a) * b.edge * th, far = b.far + 3 * Math.sin(1.7 * t + b.seed), w = b.quick, d = 1.7 * w * own, f = w * w * own
        for (let i = 0; i < 3; i++) v[i] += f * ((i ? (i > 1 ? ez : ey) : ex) + far * (e[i] * x + e[4 + i] * y - e[8 + i]) - p[i]) - d * v[i]
      } else {
        b.free += own; let gx = b.to[0], gy = b.to[1], gz = b.to[2]
        if (b.way === 1 && b.free > b.linger) { b.way = 2; b.at = nearest(path, p).at }
        if (b.way === 1) { const on = air.clear(b.to) > 4 ? 24 : 0; for (let i = 0; i < 3; i++) b.to[i] += (on * b.go[i] + (i === 1 ? 6 : 0)) * own }      // the swarm drifts up, and on where there is room
        else {
          if (b.i >= 0) [gx, gy, gz] = this.home[b.i].at
          else {      // along the way, beside it and above it
            const j = Math.min(path.length - 2, Math.floor(b.at)), q = path[j], w = path[j + 1], sx = w[0] - q[0], sy = w[1] - q[1], sz = w[2] - q[2], u = ((p[0] - q[0]) * sx + (p[1] - q[1]) * sy + (p[2] - q[2]) * sz) / (sx * sx + sy * sy + sz * sz); b.at = Math.max(b.at, j + clamp(u, 0, 1))
            const s = Math.min(path.length - 1.01, b.at + 2), o = path[Math.floor(s)], g = path[Math.floor(s) + 1], f = s % 1; gx = lerp(o[0], g[0], f) + b.lane[0]; gy = lerp(o[1], g[1], f) + b.lane[1]; gz = lerp(o[2], g[2], f); b.left -= own
          }
        }
        const dx = gx - p[0], dy = gy - p[1], dz = gz - p[2], d = Math.hypot(dx, dy, dz) || 1, fast = (b.way === 1 ? ease * (45 + 5 * d) : b.speed * lerp(0.6, 1.5, smooth(0, 1.9, b.free))) / d, k = toward(b.way === 1 ? 8 : 4.5, own)      // first quick, then finding the way
        v[0] += (dx * fast - v[0]) * k; v[1] += (dy * fast - v[1]) * k; v[2] += (dz * fast - v[2]) * k
      }
      let ox = p[0] - ex, oy = p[1] - ey, oz = p[2] - ez, gap = Math.hypot(ox, oy, oz) || 1, mx = 0, my = 0, mz = 0
      // manners: not too near to the eye, not before the blue one or the next flower, not through the last one, and round the leaves
      if (gap < 17) { const f = (14 * (17 - gap)) / gap; mx += ox * f; my += oy * f; mz += oz * f }
      if (b.way > 0) for (const { at: q, wide: w, past } of shy) if (q) {
        const qx = q[0] - ex, qy = q[1] - ey, qz = q[2] - ez, l = Math.hypot(qx, qy, qz) || 1, on = (ox * qx + oy * qy + oz * qz) / l, sx = ox - (qx / l) * on, sy = oy - (qy / l) * on, sz = oz - (qz / l) * on, wide = Math.hypot(sx, sy, sz) || 1, room = 3 + (w * on) / l
        if (on > 0 && on < l + past && wide < room) { const f = (170 * (1 - wide / room)) / wide; mx += sx * f; my += sy * f; mz += sz * f }
      }
      if (b.way > 0) { const room = air.clear(p); if (room > 0 && room < 4) { const o = air.out(p), f = 26 * (4 - room); mx += o[0] * f; my += o[1] * f; mz += o[2] * f } }
      const wild = 24 * ease * Math.min(1, 4 * t); p[0] += (v[0] + mx + wild * Math.sin(5.1 * t + b.seed)) * own; p[1] += (v[1] + my + wild * Math.sin(6.7 * t + 2 * b.seed)) * own; p[2] += (v[2] + mz + wild * Math.sin(8.3 * t + 3 * b.seed)) * own
      ox = p[0] - ex; oy = p[1] - ey; oz = p[2] - ez; gap = Math.hypot(ox, oy, oz) || 1
      if (b.i >= 0 && b.way === 2 && gap > 45) { this.arrive(b.i, story.world, p, v); b.on = false; continue }      // over the valley it joins the others there
      if (b.left <= 0) { b.on = false; continue }
      const speed = Math.hypot(v[0], v[1], v[2]) || 1, turn = toward(8, own); dir[0] += (v[0] / speed - dir[0]) * turn; dir[1] += (clamp(v[1] / speed + 0.22, -0.4, 0.75) - dir[1]) * turn; dir[2] += (v[2] / speed - dir[2]) * turn
      // it leans its back towards us, as the blue one does, because wings that are seen from behind are a line
      const l = Math.hypot(dir[0], dir[1], dir[2]) || 1, lean = lerp(0.5, 1.6, smooth(15, 80, gap)) / gap, out = smooth(0, 0.22, t); b.phase += own * (13.5 - 12 * b.size) * (story.calm ? 0.45 : 1); const ph = TAU * b.phase, angle = lerp(1.35, 0.40 + 0.90 * Math.sin(ph) + 0.15 * Math.sin(2 * ph + 0.6), out)
      iAt.setXYZW(n, p[0], p[1] - 0.7 * b.size * Math.sin(ph - 0.9), p[2], b.size * lerp(0.3, 1, out) * smooth(0, 0.4, b.left)); iGo.setXYZW(n, dir[0] / l, dir[1] / l, dir[2] / l, angle); iTop.setXYZW(n, -lean * ox, 1 - lean * oy, -lean * oz, 0.5 * Math.cos(ph)); iKind.setXY(n++, b.kind, b.own)
    }
    this.sent.visible = n > 0; this.sent.geometry.instanceCount = n; if (n) iAt.needsUpdate = iGo.needsUpdate = iTop.needsUpdate = iKind.needsUpdate = true
  }

  /** Over the valley: as many as live there and as we sent, and when enough came, the great wheel. */
  gather(own, story, { camera }) {
    const { uHub, uFlee, uCalm } = this.all, near = this.z < SEEN; this.dress(0); uCalm.value = story.calm ? 1 : 0
    // who has no one to bring it flies in from our side
    for (let k = 0; this.shown < Math.min(MOST, LIVE + story.sent); k++) { const a = this.random() * TAU; if (near) this.arrive(this.shown++, story.world + 0.12 * k, [camera.position.x + 30 * Math.cos(a), camera.position.y + 12 * Math.sin(a), camera.position.z + 20], [0, 20, -120]); else this.arrive(this.shown++) }
    if (story.won >= 0 && this.risen < 0) this.rise(story, camera)
    if (this.risen >= 0) { this.risen += own; const h = uHub.value, k = toward(0.6, own), [x, y, z] = story.bird.at; if (this.fled < 0) h.set(lerp(h.x, x, k), lerp(h.y, y, k), lerp(h.z, z, k), this.risen); else { this.fled += own; h.w = this.risen; uFlee.value = Math.min(1, this.fled / 0.5) } }
    this.crowd.visible = this.risen >= 0 && near; this.small.geometry.instanceCount = camera.position.z < -660 ? this.first + this.shown : this.first
  }

  /** Enough of them came: every one gets a lane on the great wheel round the place where we hang. */
  rise(story, { fov, position }) {
    const r = seeded(31), [x, y, z] = story.final.hover.at, tall = Math.min(0.75, (fov * Math.PI) / 360), slim = smooth(0.4, 0.75, tall), low = lerp(-0.2, -0.45, slim), high = lerp(0.52, 0.6, slim), by = lerp(1, 0.6, slim), still = story.calm ? 0.5 : 1; this.risen = 0; this.all.uHub.value.set(position.x, position.y, position.z, 0); this.crowd.visible = true
    const { mouth } = story.final, bx = mouth[0] + 2 - position.x, bz = mouth[2] - 4 - position.z, off = Math.hypot(bx, bz); this.all.uBell.value.set(Math.atan2(bz, bx), Math.asin(Math.min(0.9, 11 / off)), off + 21)
    for (const { geometry: { attributes: { iHome, iLane } } } of [this.small, this.crowd]) {
      const crowd = iHome !== this.game.iHome
      for (let i = 0; i < iLane.count; i++) {
        // the wheel has three arms, in which most of them fly, and turns quicker further in. Those who live here swing round to their places, the others come up right below theirs
        const far = by * lerp(55, 220, r() ** 1.3), slip = r(); let ph = TAU * Math.floor(3 * r()) / 3 - 1.7 + 1.3 * (r() + r() - 1), a = ph - 0.5 * Math.cos(ph); const wrap = TAU * Math.round(a / TAU); ph -= wrap; a -= wrap
        if (crowd) { const d = lerp(80, 260, r()); iHome.setXYZ(i, x + d * Math.cos(a), y - 0.5 * d, z + d * Math.sin(a)) } else ph = Math.atan2(iHome.getZ(i) - z, iHome.getX(i) - x) + TAU * (r() - 0.8)
        // some come near, and a few so near that they are soft: those sweep in above us and down on our left
        const k = i - this.first, close = !crowd && !story.calm && k >= 0 && k % 6 === 4, brush = close && k % 18 === 4
        iLane.setXYZW(i, brush ? lerp(14, 17, r()) : close ? lerp(20, 25, r()) : crowd ? far : Math.max(story.calm ? 45 : 31, by * lerp(31, 100, r())), brush ? lerp(0.85, 1.1, r()) * tall : close ? lerp(0.02, 0.36, r()) : lerp(low, high, r()), ph, still * (close ? lerp(0.6, 0.9, r()) : crowd ? lerp(0.32, 0.21, (far / by - 55) / 165) + 0.03 * slip : lerp(0.2, 0.32, r())))
      }
      iHome.needsUpdate = iLane.needsUpdate = true
    }
  }

  /** As in the film, 1, or as in the game, 0, where those that we send have places of their own. */
  dress(film) { const { uFilm } = this.all; if (uFilm.value === film) return; uFilm.value = film; for (const [name, a] of Object.entries(film ? this.filmed : this.game)) this.small.geometry.setAttribute(name, a) }

  film(k, f, { camera }) {
    const g = this.small.geometry; this.dress(1); g.instanceCount = g.attributes.iHome.count; this.sent.visible = this.crowd.visible = false
    this.guide.root.visible = k > 434 && k < 454; this.hairs(20); const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); this.pose(new THREE.Vector3(-0.49, -0.66, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(20).add(camera.position).toArray(), new THREE.Quaternion(...facing(-e.y - 0.33, 1.30, 0.03)), 0.135, 1)
  }
}
