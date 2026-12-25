// Dust in the air, which only the sunbeams make visible, and pollen: the golden burst from the red flower's column as the film throws it (../src/assets/bloom.py, pollen_cloud), and the grains that run through the forest with the wave of light when a flower has got it.
import * as THREE from 'three'
import { EXACT, light } from './glsl.js'
import { TAU, add, clamp, distance, facing, lerp, mix, scale, seeded, smooth, turn, unit } from './maths.js'
import { late, lateUniforms } from './water.js'

const BOX = [96, 64, 96], MOTES = 1500, POLLEN = 2100, LASTS = 11        // cm around us that hold dust; grains; seconds a cloud of pollen lives
const COLUMN = [[-0.075, -0.35, 3.03], [-0.045, -0.15, 3.06], [0.13, 0.08, 3.16], [0.44, 0.28, 3.35]]      // the red flower's column from its tip, in cm to the right, above and ahead of our eye when the beak has just left it
const TOUCHED = 8.13, SHUT = 1 / 210                                       // the film's second; half the time the shutter is open for a grain: so long are its streaks in the film's picture

/** Grains too fine for the forest's picture, four numbers and four and four for each: a is where one starts and its radius. move sets where it is when the shutter opens and when it closes (from, to), its radius r, its colour (tint) and how round and solid it looks (solid). */
export function grains(shared, lens, rows, { head = '', move, uniforms = {} }) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3])
  for (const [k, name] of ['iA', 'iB', 'iC'].entries()) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap((row) => row.slice(k * 4, k * 4 + 4))), 4)); g.instanceCount = rows.length
  const mesh = new THREE.Mesh(g, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, defines: { LATE: '' }, uniforms: { ...shared, ...lateUniforms(lens), ...uniforms },
    vertexShader: `${EXACT} ${light}
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float uPixel, uFocus, uOpening, uFocal, uWorld, uGlow;
in vec2 corner; in vec4 iA, iB, iC; out vec2 vP; out vec3 vMiddle; flat out vec3 vLight, vSun; flat out vec4 vSize; ${head}
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vec3 from, to, tint = vec3(1.0); float r = iA.w, solid = 0.0;
  ${move}
  if (r <= 0.0) return;
  vec3 c = 0.5 * (from + to), v = cameraPosition - c; float d = length(v), px = uPixel * d; v /= d;
  float blur = 0.5 * uFocal * uOpening * abs(1.0 / uFocus - 1.0 / d) * px, big = sqrt(pow(max(r, 0.75 * px), 2.0) + blur * blur);
  vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), v)), y = cross(v, x); vec2 w = 0.5 * vec2(dot(to - from, x), dot(to - from, y)); float l = length(w); w = l > 1e-5 ? w / l : vec2(0.0, 1.0);
  vec3 X = x * w.y - y * w.x, Y = x * w.x + y * w.y;          // along the way it takes while the shutter is open, and across it
  float seen = r * r / (big * big + 0.9 * big * l), against = max(dot(-v, SUN), 0.0); if (seen < 0.004) return;
  vP = corner * vec2(1.05, 1.05 + l / big); vMiddle = c; vSun = vec3(dot(SUN, X), dot(SUN, Y), dot(SUN, v)); vSize = vec4(l / big, min(seen, 1.0), blur / (blur + r), solid);
  vLight = tint * smoothstep(1.2, 2.8, d) * (SUN_RGB * SUN_E * mix(sunAt(c), 1.0, 0.25 * solid) * mix(0.30 + 3.4 * pow(against, 5.0), 0.16 + 0.9 * pow(against, 5.0), solid) * mix(0.6, 1.0, min(uGlow, 1.0)) + vec3(0.02, 0.024, 0.014) * (1.0 + 9.0 * solid));
  gl_Position = projectionMatrix * viewMatrix * vec4(c + (X * vP.x + Y * vP.y) * big, 1.0);
}`,
    fragmentShader: `${EXACT} uniform vec2 uScreen; uniform mat4 viewMatrix; in vec2 vP; in vec3 vMiddle; flat in vec3 vLight, vSun; flat in vec4 vSize; out vec4 colour;
${late}
void main() {
  vec2 p = vec2(vP.x, vP.y - clamp(vP.y, -vSize.x, vSize.x)); float q = dot(p, p), free = q > 1.0 ? 0.0 : open(vMiddle); if (free < 0.01) discard;
  float shape = mix(1.0, 0.55 + 0.75 * max(dot(vec3(p, sqrt(1.0 - q)), vSun) * 0.5 + 0.5, 0.0), vSize.w * (1.0 - vSize.z));      // a ball in the sun
  float run = vP.y / (1.05 + vSize.x), a = vSize.y * free * mix(1.0, 1.25 * (1.0 - run * run), min(vSize.x * 0.5, 1.0)) * smoothstep(1.0, mix(0.70, 0.15, vSize.z) - 0.40 * vSize.w * (1.0 - vSize.z), q); if (a < 0.003) discard;
  colour = vec4(vLight * shape, a);
}`,
  }))
  mesh.frustumCulled = false; return mesh
}

export class Dust {
  static async open(base, places, shared, stage) { return new Dust(places.poses.anther, shared, stage) }

  constructor(anther, shared, { lens, quality }) {
    this.anther = anther
    const u = (value) => ({ value }), r = seeded(31), many = (n) => Array.from({ length: Math.round(n * quality.detail) }), [x, y, z] = BOX.map((v) => v.toFixed(1))
    const bell = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r()), ball = () => unit([bell(), bell(), bell()])
    this.motes = grains(shared, lens, many(MOTES).map(() => [...BOX.map((s) => s * r()), 0.007 * (0.026 / 0.007) ** (r() ** 2.0), r() * TAU, r() * TAU, r() * TAU, r(), 0, 0, 0, 0]), { move: /* glsl */ `
  const vec3 BOX = vec3(${x}, ${y}, ${z}); float t = uWorld;
  vec3 p = iA.xyz + vec3(1.3, -0.3, 0.7) * t + vec3(sin(t * 0.31 + iB.x), sin(t * 0.23 + iB.y), sin(t * 0.27 + iB.z)) * 5.0 + vec3(sin(t * 1.3 + iB.y), sin(t * 1.1 + iB.z), sin(t * 1.7 + iB.x)) * 0.5;
  p = mod(p - cameraPosition + BOX * 0.5, BOX) - BOX * 0.5; vec3 e = smoothstep(BOX * 0.5, BOX * 0.36, abs(p)); float edge = e.x * e.y * e.z; r *= step(0.02, edge);
  tint = vec3(1.0, 0.74, 0.34) * edge * (mix(0.30, 0.75, iB.w) + 2.2 * pow(0.5 + 0.5 * sin(t * (0.5 + 1.4 * iB.w) + iB.x * 3.0), 10.0)) * smoothstep(6.0, 26.0, length(p));      // flakes that turn, each flashes up now and then
  from = to = p + cameraPosition;` })
    this.fine = lens.fine ??= new THREE.Scene(); this.fine.add(this.motes)

    // The burst at the column. What the film says in the directions of its picture (right, up, ahead) is turned as our head is.
    const q = facing(anther.yaw, anther.pitch, anther.roll), there = ([a, b, c]) => turn(q, [a, b, -c]), born = () => (r() < 0.8 ? -0.018 * Math.log(1 - r()) : (1.6 * r()) ** 1.5)
    const back = (l) => { let k = 1; for (; k < COLUMN.length - 1 && l > distance(COLUMN[k - 1], COLUMN[k]); k++) l -= distance(COLUMN[k - 1], COLUMN[k]); return mix(COLUMN[k - 1], COLUMN[k], Math.min(1, l / distance(COLUMN[k - 1], COLUMN[k]))) }
    const burst = many(POLLEN).map((_, i) => {
      const off = ball(), at = add(back(0.0165 * Math.min(1 + Math.abs(13 * bell()), 60)), scale(off, 0.8 * lerp(0.10, 0.20, r()))), size = 0.0038 + 0.0052 * r() ** 1.8
      if (i % 5 === 4) {                                      // the finest are carried on, past us and into the light
        const far = lerp(2.5, 24, r() ** 1.4), way = unit([-0.6 + 0.7 * bell(), 0.5 + 0.5 * bell(), 0.8 + 0.6 * bell()]); return [...there(at), size * (1 + far / 16), ...there(scale(way, far)), lerp(0.18, 0.45, r()), born(), r() * TAU, 2 + far * 0.2, r()]
      }
      const lump = r() < 0.09, falls = r() < 0.10, way = falls ? [-0.5 + 0.25 * bell(), -1 - r(), -0.3 * r()] : [-1 - 0.2 * r(), 0.10 + 0.42 * bell(), 0.05 + 0.40 * bell()]
      const far = clamp(0.60 * Math.exp(0.72 * bell()), 0.05, 2.7) * (falls ? 0.7 : 1) * (lump ? 0.75 : 1)
      return [...there(at), size * (lump ? 1.7 : 1), ...there(scale(add(unit(way), scale(off, 0.25)), far)), lerp(0.07, 0.13, r()) * (lump ? 1.5 : 1), born(), r() * TAU, lerp(0.5, 1.5, r()) * (lump ? 0.5 : 1), r()]
    })
    // The gold that a flower gets: half of it hangs around its mouth, the other half runs out with the wave.
    const wave = many(1200).map((_, i) => {
      const way = ball(), far = i % 2 ? lerp(22, 170, r()) : 1.2 * Math.exp(1.1 + 0.8 * bell()); if (i % 2) way[1] = way[1] * 0.45 + 0.05
      return [...scale(ball(), 0.3), i % 2 ? lerp(0.028, 0.070, r() ** 1.5) : 0.006 + 0.012 * r() ** 1.6, ...scale(way, Math.min(far, 170)), i % 2 ? lerp(0.6, 1.1, r()) : lerp(0.10, 0.30, r()), born() * (i % 2 ? 0.3 : 1), r() * TAU, i % 2 ? 6 : 1.5 + Math.min(far, 20) * 0.2, r()]
    })
    this.clouds = [burst, wave, wave].map((rows) => {      // two waves in turn: a second one may come before the grains of the first have gone
      const own = { uFrom: u(new THREE.Vector3()), uSince: u(99), uShut: u(SHUT) }, mesh = grains(shared, lens, rows, { uniforms: own, head: /* glsl */ `uniform vec3 uFrom; uniform float uSince, uShut;
// Where a grain is t seconds after it has left: thrown, held by the air at once, then in the slow eddies of our wings, and at last it slides away in the sunbeam.
vec3 grainAt(float t) {
  t = max(t, 0.0); vec3 p = iA.xyz + iB.xyz * (1.0 - exp(-t / iB.w)), q = p * 2.1 + iC.y * 0.35; float hold = (1.0 - exp(-2.2 * t)) * iC.z;
  vec3 eddy = sin(vec3(q.y + t * 1.7 + 0.4, q.z + t * 1.3 + 2.2, q.x + t * 1.5 + 4.0)) + 0.6 * sin(vec3(q.z + t * 2.3 + 1.9, q.x + t * 2.0 + 0.3, q.y + t * 1.9 + 5.1));
  return uFrom + p + eddy * 0.16 * hold + vec3(-0.18, 0.035, -0.10) * t * min(hold, 2.0);
}`, move: /* glsl */ `
  float t = uSince - iC.x, own = iC.w; from = grainAt(t - uShut); to = grainAt(t + uShut); solid = 1.0; t += uShut;          // it is there as soon as the shutter still sees it
  r *= smoothstep(0.0, 0.012, t) * mix(1.0, mix(0.2, 1.0, 1.0 - exp(-t / iB.w)), step(0.5, iB.w));
  tint = (own < 0.4 ? mix(vec3(0.74, 0.33, 0.008), vec3(0.83, 0.45, 0.010), own / 0.4) : mix(vec3(0.83, 0.45, 0.010), vec3(0.91, 0.58, 0.012), (own - 0.4) / 0.6)) * mix(0.70, 1.0, smoothstep(0.02, 0.03, iA.w)) * mix(0.55, 1.05, fract(own * 9.7)) * (0.80 + 0.20 * sin(t * (1.5 + 4.0 * own) + iC.y * 7.0));
  r *= smoothstep(${LASTS}.0, ${LASTS - 5}.0, uSince + 2.0 * own);` })
      mesh.visible = false; this.fine.add(mesh); return { mesh, own }
    })
    this.wave = shared.uWave; this.waved = 99
  }

  burst(k, at) { const { own } = this.clouds[k]; own.uFrom.value.fromArray(at); own.uSince.value = 0 }

  update(dt, story, events) {
    for (const e of events) {
      if (e.name === 'pollen') this.burst(0, e.at)
      if (e.name === 'pollinated') { this.burst(this.clouds[1].own.uSince.value > this.clouds[2].own.uSince.value ? 1 : 2, e.at); this.wave.value.set(...e.at, 0); this.waved = 0 }
      if (e.name === 'begin') for (const c of this.clouds) c.own.uSince.value = 99
    }
    const own = dt * story.rate
    for (const c of this.clouds) { c.own.uSince.value += own; c.own.uShut.value = story.rate * SHUT; c.mesh.visible = c.own.uSince.value < LASTS }
    this.waved += own; this.wave.value.w = this.waved < 2.6 ? 190 * smooth(0, 1, (this.waved / 2.6) ** 0.7) + 1 : -1
  }

  film(k) {
    const [c] = this.clouds, t = k / 24 - TOUCHED; c.mesh.visible = t > -SHUT * 2 && t < 3.4
    if (c.mesh.visible) { this.burst(0, this.anther.at); c.own.uSince.value = t }
  }
}
