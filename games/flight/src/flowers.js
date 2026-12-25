// The film's great flowers: the pink one the game begins and ends in, then the passionflower, the fuchsias, the red one with the pollen and the one that waits for it.
import * as THREE from 'three'
import { SUN } from './glsl.js'
import { finer, giveWay, swing, threads } from './finer.js'
import { assemble, far, loadMap, loadModels } from './models.js'
import { ANTHER, BELL, COLUMN, CORAL, CROWN, DEW, GRAIN, HEART, LEAF, LOBE, RED, STALK, STYLE, SYRUP, TEPAL, VIOLET, WAX } from './petals.js'
import { PLAIN, skin } from './skin.js'
import { TAU, add, clamp, distance, scale, smooth, sub, turn } from './maths.js'
import { droplets } from './water.js'

const u = (value) => ({ value }), veined = (m, deep) => ({ uMap: u(m), uVeins: u(deep) }), clear = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.FrontSide }

const BEAK = new THREE.Vector3(0, -0.455, -3)
// The two pools, in their flowers' own frames: right, up and out as the drinking bird sees them, how high they stand and how much that rises downwards, how wide they are, and what they show.
const POOLS = {
  pink: { right: [0.66913, 0, 0.74314], up: [-0.74314, 0, 0.66913], out: [0, -1, 0], level: 5.25, lean: -0.36, wide: 0.76, cup: [4.50, 0.63, 0.36], air: 1, gaps: [[0.066, 0.708, 0.0330, 0.0120], [0.101, 0.700, 0.0290, 0.0110], [0.126, 0.686, 0.0160, 0.0130], [-0.094, 0.694, 0.0330, 0.0085]], gleam: [0.144, 0.070, 0.040], glow: [1, 1, 1] },
  red: { right: [1, 0, 0], up: [0, 0, -1], out: [0, 1, 0], level: 1.85, lean: -0.10, wide: 0.53, cup: [1.45, 0.50, 0], air: 0, gaps: [[0.018, 0.440, 0.0110, 0.0050], [0.034, 0.428, 0.0080, 0.0040], [-0.030, 0.480, 0.0070, 0.0040], [-0.100, 0.418, 0.0130, 0.0040]], gleam: [0.324, 0.120, 0.050], glow: [1, 1, 1] },
}
const syrup = ({ right, up, out, wide, cup, air, gaps, gleam, glow }) => ({
  uTurn: u(new THREE.Matrix4()), uPool: u(new THREE.Matrix3().set(right[0], up[0], out[0], right[1], up[1], out[1], right[2], up[2], out[2])), uCup: u(new THREE.Vector4(wide, ...cup)), uGap: u(gaps.map((g) => new THREE.Vector4(...g))),
  uRing: u([0, 1, 2].map(() => new THREE.Vector4(0, 0, 9, 0))), uTip: u(new THREE.Vector3()), uAir: u(air), uGlow: u(new THREE.Vector3(...glow)), uGleam: u(new THREE.Vector3(...gleam)),
})

const STYLES = [0, 1, 2].map((i) => -((126 + 120 * i) * Math.PI) / 180 - 0.16 * Math.sin(1.5 + i))      // where the passionflower's styles point, as angles about its axis

/** The shadows a flower throws on itself, forty times finer than the forest's picture of the sun has them. One small picture for the flower that is nearest, in the flower's own space, so it is right while the flower sways and is taken once. */
const own = {
  size: 1024, flower: null, map: u(null), renderer: null,
  shade: new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, colorWrite: false, vertexShader: 'precision highp float; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position; void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }', fragmentShader: 'precision highp float; out vec4 colour; void main() { colour = vec4(1.0); }' }),
  open(renderer) {
    if (this.target) return
    const t = new THREE.DepthTexture(this.size, this.size, THREE.UnsignedIntType); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter
    this.target = new THREE.WebGLRenderTarget(this.size, this.size, { depthTexture: t, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); this.map.value = t; this.renderer = renderer
    this.clear(); renderer.domElement.addEventListener('webglcontextrestored', () => { this.flower = null })
  },
  clear() { const r = this.renderer, was = r.getRenderTarget(); r.setRenderTarget(this.target); r.clear(); r.setRenderTarget(was) },
  /** What a flower needs to have its own shadows: its parts seen from the sun, and the numbers its materials read. reach: cm from its foot that count. */
  prepare(f, reach, soft) {
    f.root.updateMatrixWorld(true)
    const back = new THREE.Matrix4().copy(f.root.matrixWorld).invert(), scene = new THREE.Scene(), w = new THREE.Vector3(...SUN).transformDirection(back), eye = new THREE.OrthographicCamera(-reach, reach, reach, -reach, 0, 2 * reach)
    for (const m of f.meshes()) if (!m.userData.copies) { const q = new THREE.Mesh(m.userData.shapes[0], this.shade); q.frustumCulled = false; q.matrixAutoUpdate = false; q.matrix.multiplyMatrices(back, m.matrixWorld); scene.add(q) }
    eye.position.copy(w).multiplyScalar(reach); eye.up.set(Math.abs(w.y) > 0.9 ? 1 : 0, Math.abs(w.y) > 0.9 ? 0 : 1, 0); eye.lookAt(0, 0, 0); eye.updateMatrixWorld(true)
    f.sun = { scene, eye, see: new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse) }
    f.lit.uOwn.value.set(0, soft, 1 / this.size, 0.05 / (2 * reach))
  },
  /** What hangs between a flower and the sun close to it, the leaves of its own vine, throws its shadow there too. */
  hang(f, { set: { plants: p }, shapes, ball }) {
    const back = new THREE.Matrix4().copy(f.root.matrixWorld).invert(), all = new THREE.Vector3()
    for (let i = 0; i < p.n; i++) if (!p.quiet[i] && distance(ball.subarray(i * 4, i * 4 + 3), f.at) < f.vine + ball[i * 4 + 3] && ball[i * 4 + 3] < f.vine) {
      const { extent, attributes: { position }, levels } = shapes[p.kit[i]], g = new THREE.BufferGeometry(); g.setAttribute('position', position); g.setIndex(levels[1] ?? levels[0])
      const q = new THREE.Mesh(g, this.shade); q.frustumCulled = false; q.matrixAutoUpdate = false
      q.matrix.compose(new THREE.Vector3().fromArray(p.at, i * 3), new THREE.Quaternion().fromArray(p.turn, i * 4), all.setScalar(p.scale[i] * extent)).premultiply(back); f.sun.scene.add(q)
    }
    f.vine = 0
  },
  /** The nearest flower gets the picture. */
  give(list, eye, forest) {
    let near = null, best = 150
    for (const f of list) if (f.sun) { const d = distance(eye, f.at); if (d < best) { best = d; near = f } }
    if (near?.vine && forest) this.hang(near, forest)
    if (near && near !== this.flower) { const r = this.renderer, was = r.getRenderTarget(); r.setRenderTarget(this.target); r.clear(); r.render(near.sun.scene, near.sun.eye); r.setRenderTarget(was); if (this.flower) this.flower.lit.uOwn.value.x = 0; this.flower = near }
    if (this.flower) this.flower.lit.uOwn.value.x = smooth(150, 100, distance(eye, this.flower.at))
  },
}

/** A stalk that gives way, as the film lets its flowers swing (ring() in ../src/film.py): a knock turns the flower about its foot, and it swings back. */
class Stalk {
  constructor() { this.at = new THREE.Vector3(); this.v = new THREE.Vector3(); this.due = []; this.hz = 1; this.fade = 1 }
  /** way: about which line it turns; how: how often it swings in a second, in how many seconds a third is left, and how far it goes in degrees; wait: seconds until then. */
  knock(way, [hz, fade, far], wait = 0) { this.due.push({ wait, hz, fade, v: way.clone().multiplyScalar(((far * Math.PI) / 180) * TAU * hz) }) }
  /** The swing is worked out and not added up, so a long picture cannot make it jump. */
  step(dt) {
    const { at, v } = this
    this.due = this.due.filter((d) => { if ((d.wait -= dt) > 0) return true; this.hz = d.hz; this.fade = d.fade; v.add(d.v); return false })
    if (at.lengthSq() + v.lengthSq() < 1e-9) { at.setScalar(0); v.setScalar(0); return this }
    const w = TAU * this.hz, g = 1 / this.fade, c = Math.cos(w * dt), s = Math.sin(w * dt) / w, e = Math.exp(-g * dt), was = at.clone()
    at.multiplyScalar(e * (c + g * s)).addScaledVector(v, e * s); v.multiplyScalar(e * (c - g * s)).addScaledVector(was, -e * s * (g * g + w * w))
    return this
  }
  turn(q) { const a = this.at.length(); return a ? q.setFromAxisAngle(this.at.clone().divideScalar(a), a) : q.identity() }
}
/** About which line a flower turns when it is pushed along a way: r leads from its foot to its mouth. It always dips a little as well. */
const bend = (r, way) => new THREE.Vector3(...r).cross(way.clone().add(new THREE.Vector3(0, -0.6, 0))).normalize()

// Where the mouth of every light flower of the forest is in its plant, in the film's axes (MOUTH in tools/film/measure_set.py).
const MOUTHS = { fuchsia: [0, 7.6, 0], heliconia: [0, 41, 1], hibiscus: [0, 4.5, 0], orchid: [0, 6.5, 0], passionflower: [0, 2.5, 0], rostrata: [0, 28, 1], tiny: [0, 7.5, 0], trumpet: [0, 0, -22] }
const WASH = { arrive: 0.5, touch: 0.24, back: -0.65 }      // how many cm it goes when we come, touch it and leave
/** What the wind does to a plant of the forest just now (placePlant in glsl.js): up to 0.7 cm at a flower, more than its throat is wide. */
const wind = ({ phase, sway }, i, t) => { const f = phase[i], a = Math.sin(2.1 * t + f), b = Math.sin(3.7 * t + 1.7 * f), c = Math.sin(9.3 * t + 2.9 * f); return new THREE.Vector3(a + 0.18 * c, 0.35 * b, -(b + 0.14 * c)).multiplyScalar(sway[i]) }

class Bed {
  constructor(places, shared) { this.places = places; this.shared = shared; this.scene = new THREE.Scene(); this.casts = true; this.all = [] }

  /** One flower at its place in the film. looks: for each of its materials what it is made of; what is not named there has its colour in its corners. give: how its stalk gives way when we come, touch it and leave; after: parts of it that swing on in their own time, and how much. */
  plant(id, model, looks, { sway = 0.01, reach = 0, soft = 1.5, vine = false, pool = null, give = {}, after = {} } = {}) {
    const { shared, places } = this, h = places.heroes[id], lit = { uOwnMap: own.map, uOwnMatrix: u(new THREE.Matrix4()), uOwn: u(new THREE.Vector4()) }
    const f = assemble(model, (look, geo, node) => {
      const extra = model.looks[look] ?? {}, [kind, { uniforms, ...more } = {}] = looks[look] ?? (look === 'water' ? [DEW, { emit: looks.bead, ...clear }] : [PLAIN])
      return skin(shared, kind, geo, node.copies, { wet: (extra.coat ?? 0) * 0.8, ...(kind === PLAIN && extra.emit && { emit: [0.05, 0.05, 0.05] }), ...more, uniforms: { ...lit, ...uniforms } })
    })
    Object.assign(f, { id, at: h.at, turn: new THREE.Quaternion(...h.turn), sway, phase: this.all.length * 1.7, lit, give, stalk: new Stalk(), after: Object.entries(after).map(([name, [hz, fade, share]]) => ({ node: f.node(name), hz, fade, share, stalk: new Stalk() })) })
    f.root.position.fromArray(h.at); f.root.quaternion.copy(f.turn); this.scene.add(f.root); f.root.updateMatrixWorld(true)
    f.pool = f.meshes().find((m) => m.material.uniforms.uRing)?.material.uniforms; f.level = pool; f.was = null; f.aside = f.meshes().find((m) => m.material.uniforms.uAside)?.material.uniforms.uAside.value; f.lane = f.meshes().find((m) => m.material.uniforms.uLane)?.material.uniforms.uLane.value; f.push = [0, 0, 0]; f.ring = { lane: [0, 0, 8], push: [0, 0] }; f.fine = f.meshes().filter((m) => /water|gold|cream/.test(m.name)); f.round = []
    for (const m of f.meshes()) if (m.material.uniforms.uTurn) m.onBeforeRender = () => m.material.uniforms.uTurn.value.copy(m.matrixWorld)
    if (reach) { own.prepare(f, reach, soft); f.vine = vine && reach; this.shaded = true }
    this.all.push(f); return f
  }

  update(dt, story, events, stage) {
    const eye = stage.camera.position.toArray(), w = stage.shared.uWorld.value, lap = this.lap = clamp(w - (this.world ?? w), 0.35 * dt, 0.1); this.world = w      // where the rain hangs in the air they swing more slowly too, but they do answer us
    for (const e of events) {
      const f = this.all.find((q) => q.id === (e.target?.id ?? { begin: 'trumpet_1', pollen: 'red_flower' }[e.name]))
      if (f?.give[e.name]) this.knock(f, e, story, stage)
      if (f?.pool && (e.name === 'touch' || e.name === 'sip')) this.ring(f, 0.8)
    }
    for (const f of this.all) {
      const away = distance(eye, f.at)
      f.root.visible = away < 900
      if (!f.root.visible) continue
      const light = away > 60; if (light !== f.light) { f.light = light; far(f.root, light) }
      this.near(f, away)
      // it hangs in the wind, gives way when we touch it, and swings back
      const a = f.sway * (Math.sin(2.1 * w + f.phase) + 0.18 * Math.sin(9.3 * w + 2.9 * f.phase)), b = f.sway * 0.8 * Math.sin(3.7 * w + 1.7 * f.phase)
      f.root.quaternion.setFromEuler(new THREE.Euler(a, 0, b)).premultiply(f.stalk.step(lap).turn(new THREE.Quaternion())).multiply(f.turn)
      for (const p of f.after) p.stalk.step(lap).turn(p.node.quaternion)
      if (f.pool && away < 30) this.stir(f, stage.camera, dt)
      if (f.aside && away < 30) this.part(f, stage.camera, dt)
    }
    this.light(eye, stage.forest)
  }

  /** The wash of our wings, the beak or its leaving pushes a flower: it gives way along our line of sight, or comes after us. The beak needs a moment to get there. */
  knock(f, e, story, stage) {
    const [hz, fade, far, wait = 0] = f.give[e.name], t = e.target, mouth = t ? sub(t.mouth, f.at) : [0, 0, 0], r = Math.hypot(...mouth) > 1 ? mouth : t?.out ?? [0, -1, 0]
    const way = bend(r, stage.camera.getWorldDirection(new THREE.Vector3())), late = e.name === 'touch' ? 0.6 * (story.bird.move?.seconds ?? 0.25) : wait, own = way.clone().applyQuaternion(f.turn.clone().invert())
    f.stalk.knock(way, [hz, fade, far], late)
    for (const p of f.after) p.stalk.knock(own, [p.hz, p.fade, far * (p.share[e.name] ?? p.share.all)], late + 0.04)
  }

  /** The flower in front of us gets its own shadows, wherever it has swung to. */
  light(eye, forest) {
    if (!this.shaded) return
    own.give(this.all, eye, forest)
    const f = own.flower; if (f) { f.root.updateMatrixWorld(true); f.lit.uOwnMatrix.value.copy(f.root.matrixWorld).invert().premultiply(f.sun.see) }
  }

  /** What is too small to be seen from afar, and the round shapes for the closest look. Those have a light of their own (uClose in petals.js): it comes up only when they are in place, or else one would see them change. */
  near(f, away) {
    for (const m of f.fine) m.visible = away < (m.name === 'water' ? 150 : 90)
    for (const m of f.round) { const s = m.userData.shapes, on = m.geometry === s[2], { uClose } = m.material.uniforms; if (away < (on ? 8 : 7)) m.geometry = s[2]; else if (on) m.geometry = s[0]; if (uClose) uClose.value = smooth(7, 5, away) }
  }

  film(k, frame, stage) { this.light(frame.eye, stage.forest); for (const f of this.all) this.near(f, distance(frame.eye, f.at)); for (const f of this.all) if (f.pool && distance(frame.eye, f.at) < 30) this.stir(f, stage.camera, 0) }

  /** The three styles of the passionflower and the short threads round its nectar make room for the beak and spring back behind it. */
  part(f, camera, dt) {
    const back = new THREE.Matrix4().copy(f.root.matrixWorld).invert().multiply(camera.matrixWorld), tip = new THREE.Vector3(0, -0.455, -3).applyMatrix4(back), foot = new THREE.Vector3(0, -0.40, -0.7).applyMatrix4(back)
    const p = foot.lerp(tip, clamp((foot.y - 2.2) / (foot.y - tip.y || 1))), inside = smooth(2.9, 1.7, tip.y) * smooth(1.9, 1.3, Math.hypot(p.x, p.z)), way = Math.atan2(p.z, p.x)
    STYLES.forEach((at, i) => {
      let d = (at - way) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU
      const goal = inside * Math.sign(d || 1) * Math.max(0, 0.46 - Math.abs(d)), [off, v] = swing(f.aside.getComponent(i) - goal, f.push[i], 340, 13, dt)
      f.push[i] = v; f.aside.setComponent(i, goal + off)
    })
    f.lane.fromArray(giveWay(f.ring, tip.toArray(), new THREE.Vector3(0, -0.508, -2.6).applyMatrix4(back).toArray(), dt))
  }

  /** The beak in the nectar: the liquid climbs it, and rings run out when it dips in, is drawn out or moves. */
  stir(f, camera, dt) {
    f.root.updateMatrixWorld(true)
    const { uTip, uRing, uPool } = f.pool, { level, lean, wide } = f.level, m = uPool.value.elements, tip = BEAK.clone().applyMatrix4(camera.matrixWorld).applyMatrix4(new THREE.Matrix4().copy(f.root.matrixWorld).invert())
    const [x, y, z] = [0, 3, 6].map((k) => tip.x * m[k] + tip.y * m[k + 1] + tip.z * m[k + 2]), deep = level + lean * y - z, within = Math.hypot(x, y) < wide
    for (const r of uRing.value) r.z += dt
    const quiet = Math.min(...uRing.value.map((r) => r.z)), was = f.was, fast = was && dt ? Math.hypot(x - was[0], y - was[1], deep - was[2]) / dt : 0, wet = within && deep > (was?.[3] ? -0.05 : 0.0)      // it holds on to the beak a little longer than it took to reach it
    f.was = [x, y, deep, wet]; uTip.value.x = x; uTip.value.y = y; uTip.value.z += ((wet ? clamp(0.35 + 8 * (deep + 0.05)) : 0) - uTip.value.z) * (dt ? 1 - Math.exp(-14 * dt) : 1)
    if (!dt) return
    if (wet !== (was?.[3] ?? false)) this.ring(f, clamp(0.55 + 0.3 * fast)); else if (wet && fast > 0.35 && quiet > 0.28) this.ring(f, clamp(0.3 * fast, 0, 0.8))
  }

  /** One more ring from where the beak stands, in the place of the oldest. */
  ring(f, strength) { const [oldest] = [...f.pool.uRing.value].sort((a, b) => b.z - a.z), { x, y } = f.pool.uTip.value; oldest.set(x, y, 0, strength * 0.16) }
}

/** The pink flower and its twin over the valley: all that the first picture needs. */
export class Flowers extends Bed {
  static async open(base, places, shared, { lens }) {
    const [models, bell, petal] = await Promise.all([loadModels(base, ['pink_flower']), loadMap(base + 'pink_flower_bell.jpg', [true, false]), loadMap(base + 'pink_flower_petal.jpg', [true, 'mirror'])])
    shared.uBell.value = bell; return new Flowers(models.pink_flower, { bell, petal }, places, shared, lens)
  }

  constructor(model, maps, places, shared, lens) {
    super(places, shared)
    const red_light = { keep: [0.29, 0.062, 0.062], inside: [0.09, 0.013, 0.012], sky: [0.85, 0.27, 0.26] }      // what the petals of a hanging bell let through to each other
    const pink = () => ({ bead: [0.5, 0.09, 0.12], trumpet_bell: [BELL, { ...red_light, spec: 0.3, uniforms: veined(maps.bell, 0.016) }], trumpet_petals: [LOBE, { ...red_light, spec: 0.7, uniforms: veined(maps.petal, 0.014) }], trumpet_nectar: [SYRUP, { ...clear, depthWrite: true, side: THREE.DoubleSide, uniforms: syrup(POOLS.pink) }], trumpet_bowl: [PLAIN, red_light], trumpet_stamen: [PLAIN, red_light], trumpet_calyx: [PLAIN, { keep: [0.04, 0.04, 0.04] }] })
    this.plant('trumpet_1', model, pink(), { sway: 0.006, pool: POOLS.pink, give: { begin: [1.05, 0.95, 5.5, 0.3] } }); this.plant('trumpet_2', model, pink(), { sway: 0.010, pool: POOLS.pink, reach: 26, vine: true })
    for (const f of this.all) this.hang(f, model.nodes.find((q) => q.name === 'hem').copies, lens)
  }

  /** The drops along its hem, where the rain has run together (hanging in tools/film/models_export.py). They swing with it. */
  hang(f, { n, extent, size, attributes: { iAt, iSize } }, lens) {
    const all = new Float32Array(n * 4); for (let i = 0; i < n; i++) all.set([iAt.getX(i) * extent, iAt.getY(i) * extent, iAt.getZ(i) * extent, iSize.getX(i) * size], i * 4)
    const hem = droplets(this.shared, lens, all, { start: 'uniform mat4 uRoot;', move: 'c = (uRoot * vec4(c, 1.0)).xyz;', uniforms: { uRoot: u(f.root.matrixWorld) }, glint: [26, 15, 6], clings: true })
    hem.name = 'water'; hem.visible = false; lens.fine.add(hem); f.fine.push(hem)
  }
}

const ARMS = [[0.16, 1.40], [0.45, 1.50], [0.78, 1.46], [1.05, 1.31]]      // how far out and how high the film leads the passionflower's green arms (_passion_centre() in ../../src/assets/blossoms.py)
/** Straight from one of these points to the next they have elbows, and from 3 cm one sees them. For the closest look a soft curve runs through the same points, and the skin moves and turns with it. */
function softened({ position, normal, aData }, extent) {
  const p = position.slice(), n = normal.slice(), unit = extent / 32767, far = ARMS.slice(1).map((q, i) => q[0] - ARMS[i][0]), way = far.map((h, i) => (ARMS[i + 1][1] - ARMS[i][1]) / h), lean = ARMS.map((_, i) => (i % 3 ? (way[i - 1] * far[i] + way[i] * far[i - 1]) / (far[i - 1] + far[i]) : way[Math.min(i, 2)]))
  for (let i = 0; i < p.length; i += 4) {
    const r = Math.hypot(p[i], p[i + 2]) * unit, k = ARMS.findIndex((q) => q[0] > r) - 1; if (aData[i] || k < 0) continue
    const t = (r - ARMS[k][0]) / far[k], s = 1 - t, a = lean[k] - way[k], b = lean[k + 1] - way[k], elbow = Math.max(0, 1 - (far[k] * Math.min(s, t)) / 0.05) / 2, was = way[k] + ((way[k + (t < 0.5 ? -1 : 1)] ?? way[k]) - way[k]) * elbow
    const turn = Math.atan(way[k] + a * s * (1 - 3 * t) + b * t * (3 * t - 2)) - Math.atan(was), out = ((n[i] * p[i] + n[i + 2] * p[i + 2]) * unit) / r, more = out * (Math.cos(turn) - 1) - n[i + 1] * Math.sin(turn)
    n[i + 1] = out * Math.sin(turn) + n[i + 1] * Math.cos(turn); n[i] += (more * p[i] * unit) / r; n[i + 2] += (more * p[i + 2] * unit) / r; p[i + 1] += (far[k] * s * t * (a * s - b * t)) / unit
  }
  return { position: p, normal: n, aData }
}

/** The four on the way. They arrive while the player reads the first line. */
export class Blooms extends Bed {
  static async open(base, places, shared, stage) {
    const [models, red, coral] = await Promise.all([loadModels(base, ['passionflower', 'fuchsia', 'red_bloom', 'second_flower']), loadMap(base + 'red_petals.jpg'), loadMap(base + 'coral_petals.jpg')])
    own.open(stage.renderer)
    shared.uPetals.value = coral; return new Blooms(models, { red, coral }, places, shared)
  }

  constructor(models, maps, places, shared) {
    super(places, shared)
    const solid = { side: THREE.FrontSide }, sun = { keep: [0, 0, 0], sky: [1.05, 0.93, 1.10], most: 2.5 }, grains = (many, cover = 1) => ({ uMany: u(many), uCrust: u(cover), uTurn: u(new THREE.Matrix4()) }), loose = (pale, cream) => ({ uPale: u(new THREE.Vector3(...pale)), uCream: u(cream) })
    // sky: the light that a white and lilac flower throws about in itself
    this.plant('passionflower', models.passionflower, {
      bead: [0.5, 0.42, 0.5], tepals: [TEPAL, { ...sun, spec: 0.35, wet: 0.06 }], corona: [CROWN, { ...sun, spec: 0.9, ...solid, uniforms: { uLane: u(new THREE.Vector3(0, 0, 8)), uClose: u(0) } }], heart: [HEART, { ...sun, spec: 0.6, uniforms: { uAside: u(new THREE.Vector3()), uClose: u(0) } }], anthers: [ANTHER, { ...sun, spec: 0.3, uniforms: grains(36), ...solid }], gold: [GRAIN, { ...sun, spec: 0.1, uniforms: loose([1, 1, 1], 0), ...solid }],
      green: [STALK, { ...sun, ...solid }], leaf: [LEAF, sun],
    }, { sway: 0.008, reach: 8, give: { arrive: [1.7, 0.6, 3], touch: [2.0, 0.5, 2.6], back: [1.1, 0.8, -4] } })
    const wax = (most = 1.4) => [WAX, { ...sun, most, spec: 0.8, uniforms: { uTurn: u(new THREE.Matrix4()) } }], silk = [VIOLET, { ...sun, spec: 0.6, uniforms: veined(maps.coral, 0.007) }], cream = [GRAIN, { ...sun, spec: 0.1, uniforms: loose([0.74, 0.62, 0.20], 1), ...solid }]
    this.plant('fuchsia', models.fuchsia, { bead: [0.26, 0.05, 0.20], flesh_0: wax(), flesh_1: wax(), skirt_0: silk, skirt_1: silk, cream_0: cream, cream_1: cream, twig: wax(0.9), leaf: [LEAF, sun] }, {
      sway: 0.012, reach: 11, give: { arrive: [1.9, 0.55, 6], touch: [1.9, 0.55, 2.4], back: [1.2, 0.8, -6] }, after: { swing_0: [1.15, 1.2, { all: 0.8 }], swing_1: [1.3, 1.0, { all: 0.6, touch: 0.2 }] },
    })
    this.plant('red_flower', models.red_bloom, {
      bead: [0.24, 0.066, 0.056], red_petals: [RED, { ...sun, spec: 0.26, uniforms: veined(maps.red, 0.012) }], column: [COLUMN, { ...sun, most: 0.9, spec: 0.2, uniforms: grains(46), ...solid }], gold: [GRAIN, { ...sun, most: 0.9, spec: 0.1, uniforms: loose([0.84, 0.64, 0.40], 0), ...solid }], green: [STALK, sun], bowl: [STALK, { ...sun, inside: [0.17, 0.08, 0.04] }],
      nectar: [SYRUP, { ...clear, depthWrite: true, side: THREE.DoubleSide, uniforms: syrup(POOLS.red) }],
    }, { reach: 9, pool: POOLS.red, give: { arrive: [1.6, 0.4, 1.4], touch: [1.8, 0.4, 1.2], back: [2.2, 0.4, -1.6], pollen: [2.2, 0.4, 0.5] }, after: { pivot: [5, 0.18, { all: 0.5, pollen: 3.4 }] } })
    this.plant('second_flower', models.second_flower, {
      bead: [0.26, 0.066, 0.060], coral_petals: [CORAL, { ...sun, spec: 0.44, uniforms: veined(maps.coral, 0.012) }], style: [STYLE, { ...sun, spec: 0.4, uniforms: grains(52, 0.45), ...solid }], papillae: [GRAIN, { ...sun, most: 0.24, spec: 0.1, uniforms: loose([0.77, 0.62, 0.24], 1), ...solid }], gold: [GRAIN, { ...sun, spec: 0.1, uniforms: loose([0.84, 0.70, 0.40], 0), ...solid }],
      green: [STALK, sun], leaf: [LEAF, sun],
    }, { reach: 16, give: { arrive: [2.1, 0.45, 1.7], touch: [2.1, 0.45, 0.7], back: [1.2, 0.8, -3] }, after: { pivot: [3.2, 0.4, { all: 0.3, touch: 1.3 }] } })
    this.brushed = []
  }

  /** The first flower of the way is the one we drink from with our eye 3 cm before it. What is near then gets a rounder shape, in the forest's small bites and before the forest does. */
  settle(stage) {
    const { forest, lens, quality: { detail } } = stage, f = this.all[0]; if (f.rounds) return; f.rounds = true
    const ROUND = { anthers: (all, extent, index) => finer(all, extent, index, 0.0020 / detail, 2), heart: (all, extent, index) => finer(softened(all, extent), extent, index, 0.0014 / detail, 3), corona: (all, extent, index) => threads(all, extent, index, Math.round(14 * Math.sqrt(detail)), 0.0012 / detail) }
    for (const [name, work] of Object.entries(ROUND)) {
      const m = f.meshes().find((q) => q.name === name), { geo: { attributes, extent }, shapes } = m.userData
      forest.coarse.push({ work: work(Object.fromEntries(Object.entries(attributes).map(([k, a]) => [k, a.array])), extent, shapes[0].index.array), give: ({ index, ...more }) => {
        const g = shapes[2] = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(index, 1)); for (const [k, a] of Object.entries(more)) g.setAttribute(k, new THREE.BufferAttribute(a, 4, true))
        f.round.push(m); stage.prepare(lens.scene, new THREE.Mesh(g, m.material))      // drawn once into a single point, so that its numbers are on the chip before we need them
      } })
    }
  }

  update(dt, story, events, stage) {
    super.update(dt, story, events, stage)
    for (const e of events) if (/^f\d/.test(e.target?.id) && WASH[e.name]) this.brush(e, story, stage)
    this.brushed.forEach((b, k) => {
      const sips = story.mode === 'sip' && story.visit === b.target; b.held += ((sips ? 0.92 : 0) - b.held) * (1 - Math.exp(-(sips ? 14 : 3) * this.lap))      // the beak in it holds it still
      const { x, y, z } = b.stalk.step(this.lap).at.clone().addScaledVector(wind(stage.forest.set.plants, b.plant, stage.shared.uWorld.value), -b.held); stage.shared.uNudge.value[k].set(x, y, z, b.plant)
    })
  }

  /** A light flower of the forest gives way too. Its plant is told apart in the shader, two at a time, so that the last one may swing on while we are at the next. */
  brush({ name, target }, story, stage) {
    let b = this.brushed.find((q) => q.target === target)
    if (!b) {
      const { plants, kits } = stage.forest.set
      for (let i = 0, near = 4; i < plants.n; i++) {
        const m = MOUTHS[kits[plants.kit[i]].species]; if (!m) continue
        const q = plants.turn.subarray(i * 4, i * 4 + 4), r = scale(turn(q, [m[0], m[2], -m[1]]), plants.scale[i]), far = distance(add(plants.at.subarray(i * 3, i * 3 + 3), r), target.mouth)
        if (far < near) { near = far; b = { target, plant: i, r, back: new THREE.Quaternion(...q).invert(), stalk: new Stalk(), held: 0 } }
      }
      if (!b) return
      this.brushed = [b, ...this.brushed].slice(0, 2)
    }
    const long = Math.hypot(...b.r), far = clamp((WASH[name] / long) * (180 / Math.PI), -6, 6) * (name === 'touch' && target.kind === 'hibiscus' ? 0.4 : 1)      // the longer the stalk, the slower it swings; a hibiscus holds its column right before our eye
    b.stalk.knock(bend(b.r, stage.camera.getWorldDirection(new THREE.Vector3())).applyQuaternion(b.back), [clamp(4.6 / Math.sqrt(long), 0.85, 2.2), 0.5 + 0.012 * long, far], name === 'touch' ? 0.6 * (story.bird.move?.seconds ?? 0.25) : 0)
  }
}
