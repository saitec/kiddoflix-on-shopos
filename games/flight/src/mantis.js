// The flower that is none: a young orchid mantis (Hymenopus coronatus). The lobes on its thighs and its raised belly are the petals, its folded arms the lip, its head hangs aside like a bud. Then the head turns.
import * as THREE from 'three'
import { SUN } from './glsl.js'
import { TAU, clamp, facing, lerp, seeded, smooth, toward, unit } from './maths.js'
import { DEW, fine, gloss } from './petals.js'
import { skin } from './skin.js'
import { MANTIS } from './story.js'

const LOBE = 0, BELLY = 1, LIMB = 2, CHEST = 2.3, FACE = 3, TWIG = 4

// vData: how much sky it sees on its face and on its back (what has no back says there how pink it is), what it is (the numbers above), and how far it goes along when the animal leans. uLean: how far that is.
const lean = { vertexHead: 'uniform vec3 uLean;', vertex: 'p += uLean * aData.w; at = modelMatrix * vec4(p, 1.0);' }
const HIDE = {
  ...lean,
  sheet: /* glsl */ `${fine}
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float along = vUv.x, s = vUv.y * 2.0 - 1.0, a = abs(s), what = vData.z, open = under && what < 0.5 ? vData.y : vData.x, dye = vData.y, tone = grain(vHere + 5.0, 1.5), fleck = grain(vHere, 7.0), skinny = cells(vHere, 52.0);
  vec3 white = vec3(0.80, 0.735, 0.680), pink = vec3(0.76, 0.335, 0.415), front = white, trans; float t = 0.28, rough = 0.44, wet = 0.10, glow = 0.17, h = 0.0; SUNNY = ownSun(vAt + SUN * (what > 1.5 && what < 2.2 ? 0.17 : 0.0), n);      // a leg is too thin to stand in its own shadow
  if (what < 0.5) {      // a petal that is skin: white at the thigh, a blush that comes and goes towards its hem, and vessels that run out from the thigh and bend to the knee
    float edge = ease(0.30, 1.05, a + 0.45 * (tone - 0.5)), tip = ease(0.55, 1.10, along + 0.3 * (tone - 0.5)), blush = sat(0.80 * max(edge, 0.8 * tip) + 0.10);
    float off = s * (s > 0.0 ? 0.56 : 0.26) * pow(max(sin(PI * min(along * 0.96 + 0.02, 0.99)), 0.0), 0.56), from = length(vec2(along + 0.10, off)), q = atan(off, along + 0.10) + 0.05 * (grain(vHere, 1.7) - 0.5) * ease(0.1, 0.6, from);      // the angle about the hip
    vec2 vessel = ribs(q * 8.0 + 0.5, 60.0) * (1.0 - 0.45 * a * a), twigs = ribs(q * 24.0, 30.0) * ease(0.25, 0.75, from);
    float mesh = netLine(vec2(q * 15.0, from * 11.0) + 0.7 * vec2(tone, fleck), 0.05) * ease(0.15, 0.4, from), bone = ease(0.22, 0.0, a), hem = ease(0.90, 1.0, a), th = max(0.62 * vessel.x + 0.34 * twigs.x + 0.30 * mesh + 0.6 * (0.60 - fleck) + 0.3 * (skinny - 0.34), 0.0);
    front = beer(mix(white, pink, blush), vec3(0.18, 0.62, 0.42), th); trans = beer(mix(vec3(0.94, 0.80, 0.69), vec3(0.93, 0.37, 0.43), blush), vec3(0.32, 1.05, 0.75), th + 0.55 * bone + 0.5 * hem);
    float slope = (vessel.y * 8.0 * 0.0060 + twigs.y * 24.0 * 0.0008) * (under ? 1.0 : -1.0); n = sided(bump(vAt, n, 0.0, dFdx(q) * slope, dFdy(q) * slope), n); t = mix(0.42, 0.60, a * a); glow = 0.10;
    SKY *= sees(open, front); return Sheet(front, trans, t, 0.52, 0.06, 0.30, front * glow);
  }
  if (what < 1.5) {      // the belly: eight plates that lie over one another, each darker where the next comes out from under it
    float plate = along * 8.0, f = fract(plate), last = ease(8.0, 7.0, plate), seam = ease(0.84, 0.98, f) * last, deep = ease(0.16, 0.0, f) * step(1.0, plate), streak = ribs(vUv.y * 22.0 + 0.4 * (tone - 0.5), 5.0).x * ease(0.2, 0.7, grain(vHere * vec3(3.0, 0.7, 1.0), 3.0));
    float blush = sat(0.10 + 0.40 * seam * (0.4 + 1.2 * fleck) + 0.34 * ease(0.62, 1.0, along) + 0.22 * streak + 0.7 * (tone - 0.5));
    front = beer(mix(white, pink, blush), vec3(0.34, 0.70, 0.62), 0.30 * seam + 0.70 * deep + 0.18 * streak); t = 0.34; h = 0.010 * (skinny + 0.7 * streak); rough = 0.46; SKY *= 1.0 - 0.45 * deep;
  } else if (what < 2.5) {      // legs, arms and chest: pale, a little brown where they bend
    float bend = max(ease(0.10, 0.0, along), ease(0.92, 1.0, along)); front = mix(mix(white, pink, sat(dye * (0.75 + 1.1 * (tone - 0.4)) + 0.5 * (tone - 0.5))), vec3(0.50, 0.29, 0.20), 0.35 * bend); h = 0.008 * skinny; t = 0.36; rough = 0.38; wet = 0.16;
    if (what > 2.2) front = mix(front, vec3(0.23, 0.24, 0.10), 0.62 * ease(0.40, 0.47, along + 0.05 * (fleck - 0.5)) * ease(0.60, 0.54, along + 0.05 * (fleck - 0.5)));      // a green belt, which cuts the outline of the animal in two
  } else if (what < 3.5) {      // the face: its shield is set off by fine seams, and it blushes round the mouth
    float y = vHere.y, x = abs(vHere.x), seam = max(0.6 * ease(0.012, 0.003, abs(y + 0.13 - 0.10 * x)) * ease(0.17, 0.10, x), ease(0.012, 0.003, abs(y - 0.075 - 0.10 * cos(x * 9.0)))) * ease(0.24, 0.16, x) * step(0.1, vHere.z), mouth = ease(-0.20, -0.36, y);
    front = beer(mix(mix(white, pink, sat(dye + 0.6 * (tone - 0.45))), vec3(0.60, 0.40, 0.31), 0.55 * mouth), vec3(0.35, 0.8, 0.7), 0.40 * seam); h = 0.007 * skinny - 0.008 * seam; t = 0.30; rough = 0.38; wet = 0.18; glow = 0.13;
  } else {      // bark
    float bark = grain(vec3(vUv.x * 40.0, vUv.y * 5.0, 0.2), 3.0); front = mix(vec3(0.030, 0.026, 0.012), vec3(0.115, 0.105, 0.045), bark) * mix(vec3(1.0), vec3(0.85, 1.15, 0.7), tone); h = 0.05 * bark; t = 0.0; glow = 0.0; rough = 0.6; wet = 0.35;
  }
  n = sided(bump(vAt, n, 0.0, dFdx(h), dFdy(h)), n); trans = front * vec3(1.10, 0.74, 0.66) * (what > 3.5 ? 0.0 : 0.42); SKY *= sees(open, front);
  return Sheet(front, trans, t, rough, wet, 0.18, front * vec3(1.0, 0.80, 0.76) * glow);
}`.replace('TAU2', TAU.toFixed(5)),
}
// The eye of a mantis is a cone, striped from its foot to its tip, and out of the depth of it a small dark spot always looks at you: there we see down into the facets that see us. vSight: which way the facets of a place look.
const EYE = {
  vertexHead: 'in vec3 aSight; out vec3 vSight;', vertex: 'vSight = mat3(modelMatrix) * aSight;',
  sheet: /* glsl */ `${fine}${gloss}
in vec3 vSight;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float c = dot(normalize(vSight), v), spot = smoothstep(0.9890, 0.9968, c), smoke = smoothstep(0.80, 0.985, c), foot = vUv.x, line = ribs(vUv.y * 24.0 + 0.5 * grain(vHere, 4.0), 7.0).x * smoothstep(0.05, 0.35, foot), net = cells(vHere, 64.0), round = clamp(dot(n, v), 0.0, 1.0);
  vec3 f = mix(mix(vec3(0.72, 0.56, 0.62), vec3(0.42, 0.20, 0.31), 0.55 * line), vec3(0.40, 0.19, 0.18), 0.8 * ease(0.36, 0.0, foot)) * (0.84 + 0.45 * net) * (1.0 - 0.34 * smoke) * mix(0.42, 1.0, ease(0.05, 0.75, round)); f = mix(f, vec3(0.012, 0.007, 0.012), spot);      // seen aslant, the clear skin hides what is below it
  vec3 r = reflect(-v, n), over = normalize(vec3(-0.30, 0.86, 0.0) + 0.42 * v); SUNNY = ownSun(vAt, n); SKY *= sees(mix(0.40, 1.0, ease(1.0, 0.55, foot)), f);
  return Sheet(f, f * vec3(1.0, 0.7, 0.75), 0.30, 0.30, 0.9, 0.05, f * 0.10 + vec3(0.54, 0.47, 0.45) * (0.6 * window(r) + 0.75 * smoothstep(0.90, 0.985, dot(r, over)) * (0.4 + 0.6 * ease(0.40, 0.55, grain(r, 7.0)))));      // the light between the crowns stands in it
}`,
}

const vec = (a) => new THREE.Vector3(...a), some = seeded(19)
const WET = { ...DEW, vertexHead: `${DEW.vertexHead} uniform vec3 uLean;`, vertex: `${DEW.vertex} at.xyz += mat3(modelMatrix) * uLean * iAt.w;` }

/** A sheet of nu by nv points: at(u, v) gives the place. A closed one comes round to where it began. */
function sheet(at, nu, nv, closed = false) {
  const p = [], uv = [], index = [], g = new THREE.BufferGeometry()
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { p.push(...at(i / nu, j / nv)); uv.push(i / nu, j / nv) }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j; index.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2) }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals()
  if (closed) { const n = g.attributes.normal; for (let i = 0; i <= nu; i++) { const a = i * (nv + 1), b = a + nv, m = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z) } }
  return g
}

/** A line through all the numbers of a list, evenly spaced from 0 to 1. */
function through(list, u) {
  const x = u * (list.length - 1), i = Math.min(Math.floor(x), list.length - 2), t = x - i, b = list[i], c = list[i + 1], a = list[i - 1] ?? 2 * b - c, d = list[i + 2] ?? 2 * c - b
  return Math.max(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3), 0)
}

/** A limb or a body along a curve. wide and deep: how far it reaches along its side and across it, at points evenly on the way; form changes that place by place. */
function limb(points, wide, deep = wide, { side = [1, 0, 0], nu = 14, nv = 8, form = () => 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(vec)), w = vec(side)
  return sheet((u, v) => {
    const c = curve.getPointAt(u), t = curve.getTangentAt(u), x = w.clone().addScaledVector(t, -w.dot(t)).normalize(), y = new THREE.Vector3().crossVectors(t, x), a = v * TAU, f = form(u, a)
    return c.addScaledVector(x, Math.cos(a) * through(wide, u) * f).addScaledVector(y, -Math.sin(a) * through(deep, u) * f).toArray()
  }, nu, nv, true)
}

/** The lobe of a thigh: a petal behind the bone and a narrow hem before it. rear: which way is behind. */
function lobe(hip, knee, rear, wide, narrow, phase, rain) {
  const y = vec(knee).sub(vec(hip)), long = y.length(), x = vec(rear); y.normalize(); x.addScaledVector(y, -x.dot(y)).normalize(); const z = new THREE.Vector3().crossVectors(x, y); if (z.z < 0) z.negate()
  const at = (u, v) => {
    const s = v * 2 - 1, k = Math.abs(s), e = Math.min(u * 0.985 + 0.012, 0.997), w = s > 0 ? wide * Math.sin(Math.PI * e ** 0.95) ** 0.56 : narrow * Math.sin(Math.PI * e ** 1.1) ** 0.62
    const along = lerp(0.03, 1.02, u) + (w / wide) * k * (s > 0 ? 0.20 * smooth(0.30, 0.9, u) - 0.06 * smooth(0.4, 0, u) : 0.14 * smooth(0.4, 0.9, u)), deep = wide * (0.20 * k * k - 0.10 * k) + 0.045 * wide * k ** 3 * (Math.sin(u * 10 + phase) + 0.6 * Math.sin(u * 23 + 2 * phase)) - 0.22 * u * u * k
    return vec(hip).addScaledVector(y, along * long).addScaledVector(x, s * w).addScaledVector(z, deep).toArray()
  }
  for (let i = 0; i < 7; i++) { const u = lerp(0.22, 0.90, some()), v = some() < 0.7 ? lerp(0.62, 0.94, some()) : lerp(0.10, 0.36, some()), p = vec(at(u, v)), n = vec(at(u + 0.01, v)).sub(p).cross(vec(at(u, v + 0.01)).sub(p)).normalize(); if (n.z < 0) n.negate(); rain.push({ at: p, up: n, r: 0.028 + 0.075 * some() ** 2.2, goes: 0.8 * (1 - u) }) }
  return sheet(at, 34, 22)
}

/** The drops that lie on it. */
function drops(rain) {
  const half = new THREE.SphereGeometry(1, 14, 7, 0, TAU, 0, Math.PI / 2), g = new THREE.InstancedBufferGeometry(), up = new THREE.Vector3(0, 1, 0), put = (name, list) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), 4))
  g.setIndex(half.index); g.setAttribute('position', half.attributes.position); g.setAttribute('normal', half.attributes.normal); g.instanceCount = rain.length
  put('iAt', rain.flatMap((d) => [...d.at.toArray(), d.goes])); put('iTurn', rain.flatMap((d) => new THREE.Quaternion().setFromUnitVectors(up, d.up).toArray())); put('iSize', rain.flatMap((d) => [d.r, d.r * 0.62, d.r, 1])); return g
}

/** Many parts in one thing to draw. A part: its shape, what it is, how far it goes along when the animal leans, its name, and how pink it is. balls: what stands around and takes sky away, as [x, y, z, how wide, whose]. */
function join(parts, balls = [], open = 1) {
  const all = { position: [], normal: [], uv: [], aData: [], aSight: [] }, index = [], g = new THREE.BufferGeometry(); let n = 0
  for (const [q, what, goes = 0, own, dye = 0.2] of parts) {
    const { position: P, normal: N, uv: V, aSight } = q.attributes
    for (let i = 0; i < P.count; i++) {
      const p = [P.getX(i), P.getY(i), P.getZ(i)], m = [N.getX(i), N.getY(i), N.getZ(i)], sees = [1, 1]
      for (const [x, y, z, r, whose] of balls) if (whose !== own) { const d = [x - p[0], y - p[1], z - p[2]], far = Math.max(Math.hypot(...d), 0.6 * r), c = (d[0] * m[0] + d[1] * m[1] + d[2] * m[2]) / far, k = Math.min(1.25 * r * r / (far * far), 1); sees[0] *= 1 - k * clamp(0.85 * c + 0.15); sees[1] *= 1 - k * clamp(0.15 - 0.85 * c) }
      all.position.push(...p); all.normal.push(...m); all.uv.push(V.getX(i), V.getY(i)); all.aData.push(sees[0] * (open.call ? open(p, m) : open), what === LOBE ? sees[1] : dye.call ? dye(p, m) : dye, what, goes.call ? goes(p, V.getX(i)) : goes)
      if (aSight) all.aSight.push(aSight.getX(i), aSight.getY(i), aSight.getZ(i))
    }
    for (const i of q.index.array) index.push(i + n); n += P.count
  }
  for (const [name, a] of Object.entries(all)) if (a.length) g.setAttribute(name, new THREE.Float32BufferAttribute(a, name === 'uv' ? 2 : name === 'aData' ? 4 : 3))
  g.setIndex(index); return g
}

/** A thorn from a place along a way. */
const thorn = (at, way, wide = 0.02) => limb([at, at.map((v, k) => v + way[k] * 0.55), at.map((v, k) => v + way[k])], [wide, wide * 0.6, 0.001], undefined, { side: [1, 0.01, 0], nu: 2, nv: 4 })

// ---------------------------------------------------------------- the animal, in cm: x across, y up, z towards us
const TORSO = [[0, -0.32, -1.25], [0, -0.16, -0.55], [0, 0.22, 0.20], [0, 0.66, 0.74], [0, 0.94, 0.98]]
const BACK = [[0, -0.2, -1.1], [0, 0.35, -1.95], [0, 1.6, -2.45], [0, 3.1, -2.35], [0, 4.35, -1.75], [0, 4.85, -1.2]]
const STEM = [[-12, -8.6, -4.4], [-6.5, -6.1, -3.0], [-3.35, -4.98, -2.3], [0.2, -4.72, -2.35], [3.35, -5.0, -2.3], [7.5, -5.7, -3.2], [13, -5.4, -5.5]]
const HIDING = [[0, 0, -0.9, 0.34, 'chest'], [0, 0.2, 0.1, 0.34, 'chest'], [0, 0.7, 0.75, 0.24, 'chest'], [0, 0.6, -2.05, 0.55, 'belly'], [0, 1.7, -2.4, 0.95, 'belly'], [0, 3.0, -2.35, 0.9, 'belly'], [0, 4.0, -1.9, 0.5, 'belly'], [0, 1.25, 1.2, 0.5, 'head'], [0.45, -0.2, 1.1, 0.28, 'arm'], [-0.45, -0.2, 1.1, 0.28, 'arm'], [0.5, -0.1, 1.6, 0.26, 'arm'], [-0.5, -0.1, 1.6, 0.26, 'arm']]

function animal(rain) {
  const parts = [], balls = [...HIDING], follow = (p) => clamp(0.95 + 0.12 * p[1]), leg = (k) => (p, u) => k * (1 - u)
  const plates = 8, wide = [0.24, 0.62, 0.98, 1.06, 0.98, 0.74, 0.40, 0.05], deep = [0.20, 0.34, 0.42, 0.42, 0.36, 0.26, 0.15, 0.03]
  const back = new THREE.CatmullRomCurve3(BACK.map(vec)), steps = [0, 0.3, 0.6, 0.84, 0.96], rings = [...Array(plates)].flatMap((_, k) => steps.map((s) => (k + s) / plates)).concat(1)
  // every plate widens a little towards its end and lies over the next one
  const belly = sheet((i, v) => { const u = rings[Math.round(i * (rings.length - 1))], f = (u * plates) % 1, over = 1 + (u < 1 ? 0.075 * f - 0.03 : 0), c = back.getPointAt(u), t = back.getTangentAt(u), y = new THREE.Vector3().crossVectors(t, new THREE.Vector3(1, 0, 0)), a = v * TAU, keel = 1 + 0.10 * Math.max(0, -Math.sin(a)) ** 6; return [c.x + Math.cos(a) * through(wide, u) * over, c.y - y.y * Math.sin(a) * through(deep, u) * over * keel, c.z - y.z * Math.sin(a) * through(deep, u) * over * keel] }, rings.length - 1, 28, true)
  { const V = belly.attributes.uv; for (let i = 0; i < V.count; i++) V.setX(i, rings[Math.round(V.getX(i) * (rings.length - 1))]) }
  parts.push([belly, BELLY, (p) => 0.85 - 0.06 * p[1], 'belly'])
  parts.push([limb(TORSO, [0.26, 0.36, 0.33, 0.21, 0.13], [0.22, 0.28, 0.22, 0.17, 0.12], { nu: 26, nv: 16, form: (u, a) => 1 + 0.10 * Math.max(0, -Math.sin(a)) ** 8 }), CHEST, follow, 'chest', 0.34])
  for (const s of [1, -1]) {
    const m = (a) => [a[0] * s, a[1], a[2]]
    for (const [name, hip, knee, shin, foot, toes, rear, big, small, phase] of [
      ['mid', [0.26, -0.12, -0.60], [3.0, 1.28, -0.60], [1.95, 0.30, -1.5], [0.40, -0.80, -2.0], [[0.12, -1.0, -1.93], [-0.08, -1.05, -1.75]], [0.35, -1, 0.05], 1.95, 0.78, 1],
      ['hind', [0.22, -0.34, -1.0], [2.42, -2.42, -0.80], [3.05, -3.55, -1.25], [3.32, -4.72, -2.02], [[3.36, -4.86, -2.10], [3.52, -4.82, -2.26]], [-0.72, -0.70, 0.05], 1.42, 0.86, 3],
    ]) {
      const own = name + s; for (const u of [0.35, 0.7]) balls.push([...m([0, 1, 2].map((k) => lerp(hip[k], knee[k], u) + rear[k] * 0.45)), 0.5, own])
      parts.push([lobe(m(hip), m(knee), m(rear), big, small, phase + s, rain), LOBE, leg(0.8), own])
      parts.push([limb([m(hip), m(hip.map((v, k) => lerp(v, knee[k], 0.5) + [0, 0.05, 0.02][k])), m(knee)], [0.075, 0.080, 0.062, 0.046, 0.054], [0.070, 0.075, 0.060, 0.046, 0.052], { nu: 12 }), LIMB, leg(0.8), own])
      parts.push([limb([m(knee), m(shin), m(foot)], [0.058, 0.040, 0.034, 0.030, 0.036], undefined, { nu: 16, nv: 7 }), LIMB, 0, own])
      parts.push([limb([m(foot), ...toes.map(m)], [0.032, 0.026, 0.030, 0.022, 0.026, 0.010], undefined, { nu: 10, nv: 6 }), LIMB, 0, own])
    }
  }
  // the twig it has sat down on, and on it the stalk whose flower it plays
  parts.push([limb(STEM, [0.24, 0.20, 0.17, 0.16, 0.15, 0.12, 0.08], undefined, { side: [0, 1, 0.01], nu: 60, nv: 9, form: (u, a) => 1 + 0.10 * Math.sin(u * 60 + a) * Math.sin(u * 23) }), TWIG, 0, 'twig'])
  parts.push([limb([[0.9, -4.75, -2.4], [0.55, -3.2, -2.55], [0.10, -1.2, -2.15], [0, -0.5, -1.7]], [0.10, 0.075, 0.07, 0.09], undefined, { nu: 18, nv: 7 }), TWIG, 0, 'twig'])
  return join(parts, balls)
}

/** Coxa, thigh and shin of an arm, each hanging from its joint. The thigh is a leaf with thorns on the edge that the shin shuts against. */
const ARM = [1.05, 1.42, 1.02]
function arm(s) {
  const [a, b, c] = ARM, side = [0, 0, 1], leaf = [0.080, 0.20, 0.275, 0.25, 0.155, 0.075], within = (p, m) => 0.30 + 0.75 * clamp(-m[0] * s) + 0.35 * smooth(-0.05, -0.25, p[2])
  const upper = join([[limb([[0, 0, 0], [0.04 * s, -a / 2, 0.03], [0, -a, 0]], [0.10, 0.15, 0.13, 0.085], [0.085, 0.10, 0.09, 0.075], { side, nu: 10 }), LIMB, 0, 'arm', 0.40]], [], 0.75)
  const thorns = [...Array(9)].flatMap((_, i) => [1, -1].map((k) => { const u = 0.24 + i * 0.078; return [thorn([k * 0.040, -u * b, -through(leaf, u) * 0.95], [k * 0.012, -0.035, (i % 2 ? -0.055 : -0.105) * (k > 0 ? 1 : 0.7)], 0.015), LIMB, 0, 'arm', 0.9] }))
  const thigh = join([[limb([[0, 0, 0], [0.02 * s, -0.5 * b, -0.02], [0, -b, 0]], leaf, [0.070, 0.085, 0.085, 0.075, 0.065, 0.055], { side, nu: 18, nv: 14 }), LIMB, 0, 'arm', within], ...thorns], [], 0.85)
  const teeth = [...Array(11)].map((_, i) => { const u = 0.14 + i * 0.068; return [thorn([i % 2 ? 0.018 : -0.018, -u * c, 0.05 * Math.sin(u * 3) - 0.045], [0, -0.03, -0.035 - 0.035 * u], 0.010), LIMB, 0, 'arm', 0.9] })
  const shin = join([[limb([[0, 0, 0], [0, -0.5 * c, 0.05], [0, -0.88 * c, -0.02], [0, -1.02 * c, -0.13]], [0.062, 0.070, 0.055, 0.038, 0.004], [0.052, 0.045, 0.038, 0.028, 0.003], { side, nu: 14, nv: 7 }), LIMB, 0, 'arm', 0.6], ...teeth, [limb([[0.03 * s, -0.84 * c, 0.03], [0.09 * s, -1.05 * c, 0.10], [0.11 * s, -1.34 * c, 0.05]], [0.022, 0.016, 0.018, 0.006], undefined, { nu: 8, nv: 5 }), LIMB]], [], 0.9)
  return [upper, thigh, shin]
}

/** The head: a small shield with a narrow mouth, and at its upper corners the eyes. */
function face() {
  const skull = sheet((a, b) => {
    const t = lerp(0.02, 0.985, a) * Math.PI, f = -b * TAU, y = Math.cos(t), w = Math.sin(t) ** 0.8, flat = Math.sin(f) > 0 ? 0.20 : 0.24
    return [Math.cos(f) * w * lerp(0.135, 0.39, smooth(-0.95, 0.75, y)), y * 0.37 - 0.02, Math.sin(f) * w * lerp(0.14, flat, smooth(-1, 0.1, y)) + 0.10 + 0.05 * smooth(0.1, -0.9, y)]
  }, 26, 26, true)
  const parts = [[skull, FACE], [limb([[0, 0.34, 0.12], [0, 0.50, 0.13], [0, 0.63, 0.10]], [0.085, 0.045, 0.004], [0.05, 0.03, 0.003], { nu: 6, nv: 7 }), FACE]]
  // upper lip, feelers of the mouth and three small eyes between the antennae
  parts.push([limb([[0, -0.27, 0.250], [0, -0.34, 0.262], [0, -0.41, 0.235]], [0.070, 0.074, 0.02], [0.03, 0.035, 0.01], { nu: 6, nv: 8 }), FACE])
  for (const s of [1, -1]) {
    parts.push([limb([[0.105 * s, -0.24, 0.215], [0.105 * s, -0.33, 0.225], [0.045 * s, -0.42, 0.215]], [0.045, 0.048, 0.012], [0.04, 0.04, 0.01], { nu: 6, nv: 7 }), FACE])
    parts.push([limb([[0.09 * s, -0.33, 0.20], [0.17 * s, -0.42, 0.25], [0.15 * s, -0.54, 0.27], [0.12 * s, -0.61, 0.24]], [0.016, 0.014, 0.017, 0.006], undefined, { nu: 9, nv: 5 }), LIMB])
    parts.push([limb([[0.085 * s, 0.22, 0.29], [0.10 * s, 0.27, 0.36]], [0.036, 0.026], undefined, { nu: 3, nv: 7 }), FACE])
    parts.push([limb([[0.10 * s, 0.27, 0.36], [0.24 * s, 0.70, 0.72], [0.52 * s, 1.18, 0.88], [0.86 * s, 1.48, 0.74]], [0.017, 0.013, 0.011, 0.009, 0.007, 0.003], undefined, { nu: 26, nv: 5 }), LIMB, (p, u) => u * u])
  }
  return join(parts, [[0.40, 0.30, 0.10, 0.20, 'eye'], [-0.40, 0.30, 0.10, 0.20, 'eye']], (p, m) => lerp(0.55, 1, smooth(-0.55, 0.0, p[1])) * lerp(0.6, 1, smooth(-0.5, 0.4, m[2])))
}
function eyes() {
  const high = 0.54, wide = 0.235, parts = [1, -1].map((s) => {
    const axis = vec(unit([0.52 * s, 0.84, 0.10])), foot = vec([0.315 * s, 0.105, 0.115]), x = new THREE.Vector3(0, 0, 1).addScaledVector(axis, -axis.z).normalize(), z = new THREE.Vector3().crossVectors(axis, x), sight = []
    const g = sheet((a, b) => {
      const t = a * 0.93 * Math.PI, f = -b * TAU, y = Math.cos(t) + 0.10 * smooth(0.30, 0, t), w = Math.sin(t), r = y > 0 ? w ** 1.5 : w, look = clamp(Math.PI / 2 + (t - 1.32) * 1.75, 0, Math.PI); sight.push(...new THREE.Vector3().addScaledVector(axis, Math.cos(look)).addScaledVector(x, Math.cos(f) * Math.sin(look)).addScaledVector(z, Math.sin(f) * Math.sin(look)).toArray())
      return foot.clone().addScaledVector(axis, y * (y > 0 ? high : 0.20)).addScaledVector(x, Math.cos(f) * r * wide * 0.92).addScaledVector(z, Math.sin(f) * r * wide).toArray()
    }, 24, 26, true)
    g.setAttribute('aSight', new THREE.Float32BufferAttribute(sight, 3)); return [g, 0]
  })
  return join(parts)
}

/** Its own shadows, as the great flowers have them, but taken anew while it moves. */
class Shade {
  constructor(renderer, root, scene, lit, lean, rain, size = 768, reach = 5.8) {
    const t = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter
    this.target = new THREE.WebGLRenderTarget(size, size, { depthTexture: t, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false })
    this.skin = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, colorWrite: false, uniforms: { uLean: lean }, vertexShader: 'precision highp float; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 uLean; in vec3 position; in vec4 aData; void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position + uLean * aData.w, 1.0); }', fragmentShader: 'precision highp float; out vec4 colour; void main() { colour = vec4(1.0); }' })
    const eye = this.eye = new THREE.OrthographicCamera(-reach, reach, reach, -reach, 0, 2 * reach), at = root.localToWorld(new THREE.Vector3(0, 0, -0.4)); eye.position.copy(at).addScaledVector(vec(SUN), reach); eye.lookAt(at); eye.updateMatrixWorld(true)
    this.renderer = renderer; this.scene = scene; this.rain = rain; this.on = lit.uOwn.value; this.on.set(0, 2.2, 1 / size, 0.045 / (2 * reach)); lit.uOwnMap.value = t
    lit.uOwnMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse); this.take()
  }
  take() { const r = this.renderer, was = r.getRenderTarget(); this.scene.overrideMaterial = this.skin; this.rain.visible = false; r.setRenderTarget(this.target); r.clear(); r.render(this.scene, this.eye); r.setRenderTarget(was); this.scene.overrideMaterial = null; this.rain.visible = true }
}

export class Predator {
  // a spray of true orchids for it to hide in
  static plants = (() => {
    const { at, out } = MANTIS, r = seeded(77), yaw = Math.atan2(out[0], -out[2]), side = unit([out[2], 0, -out[0]]), all = []
    for (const [x, y, z, s] of [[-7.6, 2.6, -2, 1.05], [7.2, -3.2, -2.6, 0.95], [-6.4, -6.2, -1, 1.1], [6.6, 6.4, -5, 0.9], [-1.5, 9.4, -5, 0.85], [12.6, 1.4, -4, 0.8], [1.8, -9.6, -2, 0.9]]) all.push({ kit: 'blossoms_kit_orchid', at: at.map((v, k) => v + side[k] * x + out[k] * z + (k === 1 ? y : 0)), turn: facing(yaw + lerp(-0.4, 0.4, r()), lerp(-0.35, 0.2, r()), lerp(-0.5, 0.5, r())), scale: s, sway: 0.03 })
    for (const [x, y, z, pitch, roll, s] of [[-13, -15, -6, 0.75, 0.2, 0.8], [10, -17, -7, 0.95, -0.4, 0.75]]) all.push({ kit: 'foliage_sprig_1', at: at.map((v, k) => v + side[k] * x + out[k] * z + (k === 1 ? y : 0)), turn: facing(yaw + Math.PI + x * 0.02, pitch, roll), scale: s, sway: 0.012 })
    return all
  })()

  static async open(base, places, shared, stage) { return new Predator(shared, stage) }

  constructor(shared, stage) {
    const u = (value) => ({ value }), geo = { attributes: { uv: true, aData: true }, extent: 1 }, lit = { uOwnMap: u(null), uOwnMatrix: u(new THREE.Matrix4()), uOwn: u(new THREE.Vector4()) }, keep = [0.16, 0.14, 0.14]
    this.lean = u(new THREE.Vector3()); this.flick = u(new THREE.Vector3())
    const hide = (lean) => skin(shared, HIDE, geo, null, { keep, spec: 0.7, uniforms: { ...lit, uLean: lean } }), body = hide(this.lean), head = hide(this.flick), eye = skin(shared, EYE, geo, null, { keep, uniforms: lit })
    const put = (to, g, m) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; to.add(q); return q }, group = (to, at) => { const g = new THREE.Group(); g.position.fromArray(at); to.add(g); return g }
    this.scene = new THREE.Scene(); this.casts = true
    const root = this.root = group(this.scene, MANTIS.at), out = vec(MANTIS.out).normalize(), x = new THREE.Vector3(0, 1, 0).cross(out).normalize()
    root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(out, x), out))
    const rain = []; put(root, animal(rain), body)
    this.rain = put(root, drops(rain), skin(shared, WET, geo, { extent: 1, size: 1 }, { emit: [0.62, 0.34, 0.33], transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.FrontSide, uniforms: { ...lit, uLean: this.lean } })); this.rain.userData.copies = true
    const front = this.front = group(root, [0, 0, 0]); this.head = group(front, [0, 1.12, 1.10]); this.head.scale.setScalar(1.4); put(this.head, face(), head); put(this.head, eyes(), eye)
    this.arms = [1, -1].map((s) => { const [a, b, c] = arm(s), upper = group(front, [0.22 * s, 0.42, 0.52]), fore = group(upper, [0, -ARM[0], 0]), saw = group(fore, [0, -ARM[1], 0]); put(upper, a, head); put(fore, b, head); put(saw, c, head); return { s, upper, fore, saw } })
    this.gaze = { at: [0, 0], to: [0, 0], roll: 0 }; this.struck = null; this.aim = [0, 0, 0]; this.pose(0, 0, 0, [0, 0, 8], 0, 1)
    this.scene.updateMatrixWorld(true); this.shade = new Shade(stage.renderer, root, this.scene, lit, this.lean, this.rain, stage.quality.detail > 0.6 ? 768 : 512)
  }

  /** head: 0 hangs aside like a bud, 1 looks at us; shot: 0 the arms are folded, 1 stretched out; grip: 1 their shins are shut. to: where we are, as it sees it. */
  pose(head, shot, grip, to, t, dt) {
    const g = this.gaze, yaw = Math.atan2(to[0], to[2]), pitch = -Math.atan2(to[1] - 1.1, Math.hypot(to[0], to[2])), away = (yaw < 0 ? 1 : -1) * 1.15
    // it holds its head still, then turns it in one small quick step
    if (Math.hypot(yaw - g.to[0], pitch - g.to[1]) > 0.05) g.to = [yaw, pitch]
    const k = toward(28, dt); g.at[0] += (g.to[0] - g.at[0]) * k; g.at[1] += (g.to[1] - g.at[1]) * k; g.roll += (0.15 * Math.sin(2.4 * Math.floor(t * 1.15)) - g.roll) * k
    this.head.rotation.set(lerp(0.95, g.at[1], head), lerp(away, clamp(g.at[0], -1.2, 1.2), head), lerp(0.42, g.roll, head), 'YXZ')
    for (const { s, upper, fore, saw } of this.arms) {
      const a = lerp(lerp(-0.50, -0.62, head), -1.78, shot); upper.rotation.set(a, 0, s * lerp(0.30, 0.27, shot)); fore.rotation.set(lerp(-2.42, -1.62, shot) - a, s * lerp(0.62, 0.30, shot), s * lerp(-0.18, -0.02, shot)); saw.rotation.set(lerp(0.30, 2.86, grip), 0, 0)
    }
  }

  update(dt, story, events, { camera }) {
    const m = story.mantis, near = camera.position.distanceTo(this.root.position)
    this.root.visible = near < 420; if (!this.root.visible) return
    // Its arms need a moment to get here, so they start just before the story says whether they hit. Then the story stands still for it while we are thrown back, and they go on by their own clock.
    const said = events.some((e) => e.name === 'mantis' && (e.what === 'hit' || e.what === 'miss'))
    if (this.struck === null && (said || (m.state === 'turns' && m.t > 1.068))) { this.struck = said ? 0.065 : 0; const e = this.root.worldToLocal(camera.position.clone()); this.aim = [clamp(Math.atan2(e.x, e.z), -0.7, 0.7), clamp(-Math.atan2(e.y - 0.75, Math.hypot(e.x, e.z) - 3.5), -0.5, 0.5), clamp(near - 6.9, 0.8, 3.4)] }
    const t = this.struck ?? 9, shot = t < 0.065 ? 1 - (1 - t / 0.065) ** 2 : 1 - smooth(0.26, 0.95, t), grip = 1 - smooth(0, 0.030, t) * (1 - smooth(0.075, 0.125, t)); if (this.struck !== null && (this.struck += dt) > 1.2) this.struck = null
    // It sways like the blossoms around it. When it has seen us it rises, rocks from side to side to tell how far we are, and draws back before it strikes.
    const w = story.world, turned = m.state === 'turns' ? m.t : 9, rock = smooth(0.30, 0.55, turned) * smooth(1.15, 0.95, turned), coil = turned < 1.2 ? smooth(0.80, 1.06, turned) * (1 - shot) : 0, calm = 1 - m.head, [round, down, far] = this.aim
    this.lean.value.set((calm + 0.25) * (0.17 * Math.sin(w * 2.1) + 0.06 * Math.sin(w * 3.7 + 1)) + 0.26 * rock * Math.sin((turned - 0.3) * TAU * 1.5), 0.16 * m.head - 0.10 * coil + 0.35 * shot, 0.05 * calm * Math.sin(w * 1.7) + 0.20 * m.head - 0.60 * coil + far * shot)
    this.front.position.copy(this.lean.value); this.front.rotation.set(down * shot - 0.12 * coil, round * shot, 0, 'YXZ'); this.front.updateMatrixWorld(true)
    this.pose(m.head, shot, grip, this.front.worldToLocal(camera.position.clone()).toArray(), w, dt)
    const swing = Math.sin(w * 5.3) * 0.05 + 0.5 * m.head * (1 - m.head); this.flick.value.set(0.06 * Math.sin(w * 3.1), swing, 0.05 * Math.sin(w * 4.1 + 2))
    const on = smooth(60, 40, near); this.shade.on.x = on; if (on) this.shade.take(); this.rain.visible = near < 70
  }
}
