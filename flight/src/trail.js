// The gold that shows the way: balls of pollen in rows from flower to flower, with fine dust that drifts along them to where they lead. And all that becomes of it: it flies to our beak, falls off, is carried away by the other bird, and rises from the golden flowers.
import * as THREE from 'three'
import { grains } from './dust.js'
import { GOLD, row as places } from './gold.js'
import { TAU, add, lerp, mix, scale, seeded, smooth, sub, toward, unit } from './maths.js'

const SLOTS = 6, POINTS = GOLD.row + 2, RICH = 3               // rows in the picture at once, with those that fade; places of each: where its dust begins, its grains, the flower; golden flowers in a flight
const BALL = 0.55, LEAST = 4.4                                // cm: the radius of a ball of pollen; CSS pixels: no smaller in the picture
const SPARKS = 420                                            // loose grains at once
const GILT = /* glsl */ `mix(vec3(0.66, 0.29, 0.002), vec3(0.80, 0.45, 0.004), own)`

export class Trail {
  static async open(base, places, shared, stage) { return new Trail(shared, stage) }

  constructor(shared, { lens, quality }) {
    const r = seeded(77), u = (value) => ({ value }), bell = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r()), ball = () => unit([bell(), bell(), bell()]), rows = [], many = (n, make) => { for (let k = 0; k < Math.round(n * quality.detail); k++) rows.push(make()) }
    for (let i = 0; i < SLOTS * POINTS; i++) if (i % POINTS > 0 && i % POINTS < POINTS - 1) {
      rows.push([0, 0, 0, 0.40, i, 0, 0.0, 0, 0, 0, 0, 0])      // its heart, and the grains it is made of
      many(70, () => [...scale(ball(), lerp(0.36, 0.52, r())), lerp(0.05, 0.10, r() ** 1.5), i, r() * TAU, r(), 0, 0, 0, 0, 0])
      many(16, () => [...scale(ball(), lerp(0.62, 1.5, r() ** 1.4)), lerp(0.022, 0.05, r()), i, r() * TAU, r(), 0, 0, 0, 0, 0])
    }
    for (let i = 0; i < SLOTS; i++) many(170, () => [r(), r() ** 2, r() * TAU, lerp(0.022, 0.055, r() ** 2), i, r() * TAU, r(), 1, 0, 0, 0, 0])
    for (let i = 0; i < RICH; i++) many(110, () => [r(), r() * TAU, r(), lerp(0.03, 0.085, r() ** 1.6), i, r() * TAU, r(), 2, 0, 0, 0, 0])
    const own = this.own = { uPoint: u(Array.from({ length: SLOTS * POINTS }, () => new THREE.Vector4(0, 0, 0, -1))), uPull: u(Array.from({ length: SLOTS * POINTS }, () => new THREE.Vector3())), uRow: u(Array.from({ length: SLOTS }, () => new THREE.Vector4())), uRich: u(Array.from({ length: RICH }, () => new THREE.Vector4())), uBeak: u(new THREE.Vector3()), uLeast: u(0.004), uOwn: u(0) }
    // uPoint: a place, and the seconds since we took what hung there (-1: it still does, -2: nothing hangs there). uPull: where it was from our eye when we took it. uRow: seconds since the row was hung up, how much of it is left, and how much it matters now.
    this.rows = grains(shared, lens, rows, { uniforms: own, head: /* glsl */ `uniform vec4 uPoint[${SLOTS * POINTS}], uRow[${SLOTS}], uRich[${RICH}]; uniform vec3 uPull[${SLOTS * POINTS}], uBeak; uniform float uLeast, uOwn;`, move: /* glsl */ `
  int i = int(iB.x + 0.5), kind = int(iB.w + 0.5); float t = uOwn, own = iB.z;
  if (kind == 0) {
    int s = i / ${POINTS}; vec4 g = uPoint[i], row = uRow[s]; if (g.w < -1.5 || row.y <= 0.0) return;
    float k = float(i - s * ${POINTS} - 1), come = clamp((row.x - 0.07 * k) / 0.32, 0.0, 1.0), taken = clamp(g.w / 0.2, 0.0, 1.0), a = iB.y + t * (0.35 + 0.3 * own), c = cos(a), q = sin(a);
    vec3 at = g.w < 0.0 ? g.xyz + 0.28 * sin(vec3(0.9, 1.3, 0.7) * t + vec3(1.7, 2.9, 4.1) * float(i)) : cameraPosition + mix(uPull[i], uBeak - cameraPosition, taken * taken * (3.0 - 2.0 * taken));
    float d = length(at - cameraPosition), big = clamp(1.0, uLeast * d / ${BALL.toFixed(2)}, 6.0 * uLeast * d / ${BALL.toFixed(2)}) * mix(0.62, 1.0, row.z) * (come * (1.0 + 0.5 * sin(3.1416 * come))) * row.y * (1.0 - 0.75 * taken); if (g.w > 0.2) return;
    vec3 o = vec3(iA.x * c - iA.z * q, iA.y, iA.x * q + iA.z * c); float out_ = length(o), day = out_ < 0.01 ? 0.45 : mix(0.42, 1.25, smoothstep(-0.9, 0.9, dot(o / out_, SUN)));      // the side away from the sun is darker: a ball and not a disc
    from = to = at + o * big; r = max(iA.w * big, 0.6 * uPixel * d); solid = 1.0;
    tint = ${GILT} * day * mix(0.42, 1.0, row.z) * mix(2.6, 1.15, sunAt(at)) * (0.86 + 0.14 * sin(t * (2.0 + 3.0 * own) + iB.y));
  } else if (kind == 1) {
    vec4 row = uRow[i]; float s = fract(iA.x + t * 0.10), x = s * ${(POINTS - 1).toFixed(1)}; int j = i * ${POINTS} + int(x); vec3 way = uPoint[j + 1].xyz - uPoint[j].xyz, p = mix(uPoint[j].xyz, uPoint[j + 1].xyz, fract(x));
    vec3 x1 = normalize(cross(way, vec3(0.0, 1.0, 0.0))), y1 = normalize(cross(x1, way)); float a = iA.z + t * 0.8 + s * 9.0, wide = 0.10 + 1.3 * iA.y;
    from = to = p + (x1 * cos(a) + y1 * sin(a)) * wide + 0.2 * sin(vec3(1.7, 2.3, 1.1) * t + iB.y);
    float d = length(p - cameraPosition), here = row.y * smoothstep(0.55 * s, 0.55 * s + 0.25, row.x) * smoothstep(0.0, 0.08, s) * smoothstep(1.0, 0.86, s) * step(0.001, dot(way, way)); if (here < 0.01) return;
    r = max(iA.w, 0.30 * uLeast * d) * sqrt(here); solid = 0.8;
    tint = ${GILT} * mix(0.30, 1.0, row.z) * mix(2.8, 1.2, sunAt(p)) * (0.55 + 1.5 * pow(0.5 + 0.5 * sin(t * (1.2 + 2.4 * own) + iB.y * 3.0), 4.0));
  } else {
    vec4 g = uRich[i]; if (g.w <= 0.0) return; float s = fract(iA.x + t * 0.21), a = iA.y + 4.5 * s; vec3 p = g.xyz + vec3(cos(a), 0.0, sin(a)) * (0.5 + (1.2 + 3.4 * iA.z) * s) + vec3(0.0, 19.0 * s * (0.6 + 0.4 * iA.z), 0.0);
    from = to = p; float d = length(p - cameraPosition), here = g.w * smoothstep(0.0, 0.06, s) * smoothstep(1.0, 0.55, s); r = max(iA.w, 2.6 * uPixel * d) * sqrt(here); solid = 0.8;
    tint = ${GILT} * mix(2.4, 1.0, sunAt(p)) * (0.55 + 1.1 * pow(0.5 + 0.5 * sin(t * (1.4 + 2.0 * own) + iB.y * 3.0), 4.0));
  }` })
    // loose grains, each thrown from a place at a moment: held by the air at once, then they sink, or are drawn to our beak
    this.loose = grains(shared, lens, Array.from({ length: SPARKS }, () => [0, 0, 0, 0, 0, 0, 0, -99, 1, 0, 0, 0]), { uniforms: { uBeak: own.uBeak, uOwn: own.uOwn }, head: 'uniform vec3 uBeak; uniform float uOwn;', move: /* glsl */ `
  float t = uOwn - iB.w, own = fract(iC.w), life = iC.x; if (t < 0.0 || t > life) return;
  vec3 p = iA.xyz + iB.xyz * (1.0 - exp(-5.0 * t)) / 5.0 + vec3(0.0, -iC.y * t * t, 0.0) + 0.25 * sin(vec3(2.1, 1.7, 2.6) * t + iC.w * vec3(9.0, 5.0, 7.0)) * min(t, 1.0);
  from = to = mix(p, uBeak, iC.z * smoothstep(0.12, life, t)); r = max(iA.w, 0.9 * uPixel * length(from - cameraPosition)) * smoothstep(life, 0.6 * life, t + iC.z * 0.3 * life); solid = 0.8;
  tint = ${GILT} * mix(2.3, 1.0, sunAt(from)) * (0.7 + 0.6 * sin(t * (4.0 + 5.0 * own) + iC.w * 20.0));` })
    for (const m of [this.rows, this.loose]) { m.visible = false; (lens.fine ??= new THREE.Scene()).add(m) }
    this.slots = Array.from({ length: SLOTS }, () => ({ row: null, age: 0, left: 0, weight: 0, since: new Float32Array(POINTS).fill(-2) })); this.random = r; this.bell = bell; this.next = 0; this.last = -99; this.stolen = new Set(); this.owed = 0
  }

  /** Throw a loose grain: v in cm/s; fall: how fast it sinks; pull: 1 when it flies to our beak. */
  spark(at, v, { r = lerp(0.03, 0.09, this.random() ** 2), life = 1, fall = 0, pull = 0 } = {}) {
    const g = this.loose.geometry.attributes, i = 4 * (this.next++ % SPARKS), now = this.own.uOwn.value
    g.iA.array.set([...at, r], i); g.iB.array.set([...v, now], i); g.iC.array.set([life, fall, pull, this.random() + Math.floor(this.random() * 40)], i); this.fresh = true; this.last = Math.max(this.last, now + life)
  }
  burst(n, at, speed, how) { for (let k = 0; k < n; k++) this.spark(add(at, scale([this.bell(), this.bell(), this.bell()], 0.25)), scale([this.bell(), this.bell(), this.bell()], speed * (0.4 + 0.6 * this.random())), typeof how === 'function' ? how() : how) }

  /** Which slot shows this row; a new one gets the slot that has been empty for longest. */
  seat(row, air) {
    const was = this.slots.find((q) => q.row === row); if (was) return was
    const q = this.slots.reduce((a, b) => (b.left < a.left ? b : a)), i = this.slots.indexOf(q) * POINTS, all = places(row.from, row.via, row.to, air.clear, { at: row.at }), first = add(all[0], scale(sub(all[0], all[1]), 0.7)), end = row.to.kind === 'air' ? add(all.at(-1), scale(sub(all.at(-1), all.at(-2)), 0.4)) : row.to.mouth
    Object.assign(q, { row, age: 0, left: 1, weight: 0 }); q.since.fill(-2);
    [first, ...all, end].forEach((p, k) => { this.own.uPoint.value[i + k].set(...p, -2) }); row.grains.forEach((g, k) => { q.since[POINTS - 1 - row.grains.length + k] = g.taken ? -2 : -1 })
    return q
  }

  update(dt, story, events, stage) {
    const { own, slots } = this, step = dt * story.pace, eye = stage.camera.position.toArray(), self = stage.parts.find((p) => p.mouth), { stranger } = story; own.uOwn.value += step; own.uLeast.value = LEAST / stage.scaleAt(1)
    if (self) own.uBeak.value.copy(self.mouth).applyMatrix4(stage.camera.matrixWorld)
    for (const e of events) {
      if (e.name === 'begin') { for (const q of slots) { q.left = 0; q.row = null } this.stolen.clear(); this.owed = 0 }
      if (e.name === 'stolen') this.stolen.add(e.at)
      if (e.name === 'lost') this.burst(14 + 5 * e.n, own.uBeak.value.toArray(), 9, () => ({ life: 0.7 + 0.7 * this.random(), fall: 9 }))
      if (e.name === 'rich') this.burst(90, e.at, 26, () => ({ life: 0.5 + 0.5 * this.random(), pull: 1 }))
      if (e.name === 'stranger' && e.what === 'caught') this.burst(24 + 5 * Math.min(e.loot, 20), e.at, 34, () => (e.loot ? { life: 0.35 + 0.45 * this.random(), pull: 1 } : { life: 0.8, fall: 6 }))
    }
    // the rows
    const at = story.running ? story.rows : []; at.forEach((row) => this.seat(row, story.air)); let shown = false
    slots.forEach((q, s) => {
      const k = at.indexOf(q.row); q.age += step; if (k < 0) q.left = Math.max(0, q.left - dt / 0.3)
      if (k >= 0) { const want = [1, 0.42, 0.16][k] ?? 0.1; q.weight = q.age <= step ? want : lerp(q.weight, want, toward(5, dt)) }
      own.uRow.value[s].set(q.age - 0.3 * Math.max(k, 0), smooth(0, 1, q.left), q.weight, 0); if (q.left <= 0) { q.row = null; return }
      shown = true
      q.row?.grains.forEach((g, n) => {
        const j = POINTS - 1 - q.row.grains.length + n, i = s * POINTS + j
        if (g.taken && q.since[j] === -1) { if (this.stolen.delete(g.at)) { q.since[j] = -2; this.burst(7, g.at, 12, () => ({ life: 0.5 + 0.5 * this.random(), fall: 3 })) } else { q.since[j] = 0; own.uPull.value[i].set(...sub(g.at, eye)) } }
        if (q.since[j] >= 0) q.since[j] += step
        own.uPoint.value[i].w = q.since[j]
      })
    })
    // the golden flowers
    let k = 0; for (const id of story.running ? story.rich : []) if (k < RICH) { const t = story.targets.find((q) => q.id === id), far = Math.hypot(...sub(t.mouth, eye)); own.uRich.value[k++].set(...t.mouth, 1 - smooth(230, 300, far)); if (far < 300) shown = true }
    for (; k < RICH; k++) own.uRich.value[k].w = 0
    // what the other bird has taken trickles off it
    if (stranger.here && stranger.loot > 0 && this.was) {
      const go = sub(stranger.at, this.was), n = this.owed += step * (stranger.state === 'races' ? 150 : 26); this.owed %= 1
      for (let i = 0; i < Math.min(Math.floor(n), 12); i++) this.spark(add(mix(this.was, stranger.at, this.random()), [this.bell() * 0.7, -0.6 + this.bell() * 0.7, this.bell() * 0.7]), add(scale(go, 0.6), scale([this.bell(), this.bell(), this.bell()], 3)), { life: 0.7 + 0.8 * this.random(), fall: 2.5 })
    }
    this.was = stranger.here ? [...stranger.at] : null
    this.rows.visible = shown; this.loose.visible = own.uOwn.value < this.last
    if (this.fresh) { this.fresh = false; for (const n of ['iA', 'iB', 'iC']) this.loose.geometry.attributes[n].needsUpdate = true }
  }

  film() { this.rows.visible = this.loose.visible = false }
}
