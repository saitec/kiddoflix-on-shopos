// The picture: the forest, everything that lives in it, the light at the place where we are, and the lens.
import * as THREE from 'three'
import { aroundTexture } from './around.js'
import { Beads } from './beads.js'
import { OtherBird } from './bird.js'
import { Butterflies } from './butterflies.js'
import { Drops } from './drops.js'
import { Dust } from './dust.js'
import { Cascade } from './falls.js'
import { Blooms, Flowers } from './flowers.js'
import { Forest } from './forest.js'
import { Lens } from './lens.js'
import { grab } from './load.js'
import { Self } from './hoppy.js'
import { noiseCube } from './models.js'
import { Predator } from './mantis.js'
import { loadShapes } from './plants.js'
import { CURTAIN, REGION, loadSet, openness, plantTexture } from './set.js'
import { Silk } from './silk.js'
import { bench } from '../engine/panel.js'
import { tier } from '../engine/tier.js'
import { SunMap } from './sunmap.js'
import { Trail } from './trail.js'
import { Valley } from './valley.js'
import { clamp, lerp, smooth, toward } from './maths.js'
import { Pace } from './pace.js'

const LEVELS = {
  ultra: { samples: 0, fine: true, steps: 20, taps: 64, map: 4096, detail: 1, pixels: 8.3e6, first: 3.7e6 },
  high: { samples: 0, fine: true, steps: 14, taps: 48, map: 4096, detail: 1, pixels: 3.3e6, first: 2.1e6 },
  middle: { samples: 0, fine: true, steps: 10, taps: 32, map: 4096, detail: 0.8, pixels: 2.1e6, first: 1.5e6 },
  low: { samples: 0, steps: 6, taps: 16, map: 2048, detail: 0.5, pixels: 0.95e6, first: 0.95e6 },
}

const REST = [Blooms, OtherBird, Predator, Drops, Silk, Cascade, Beads, Valley, Butterflies, Dust, Trail]

export class Stage {
  static async open(canvas, base, places) {
    const stage = new Stage(canvas, base), [set, look, curve] = await Promise.all([places.then((p) => loadSet(base, p, REST.flatMap((P) => P.plants ?? []))), loadShapes(base), grab(base + 'colour.bin')])
    stage.places = await places; stage.plant(set, look, new Uint8Array(curve)); return stage
  }

  /** What needs no file: the light, the lens and their programs, which are made while the forest is on its way. */
  constructor(canvas, base) {
    this.canvas = canvas; this.base = base
    this.level = tier()
    this.quality = { ...(LEVELS[this.level] ?? LEVELS.high) }
    if (devicePixelRatio > 1.4) this.quality.samples = Math.min(2, this.quality.samples)      // where pixels are small, two looks an edge are enough
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' })
    renderer.autoClear = false
    this.camera = new THREE.PerspectiveCamera(45.7476, 16 / 9, 0.4, 3000)
    const sun = new SunMap(Math.min(this.quality.map, renderer.capabilities.maxTextureSize)), last = this.last = new SunMap(this.quality.map / 2, CURTAIN, 0)
    const shared = this.shared = {
      uSunMap: { value: sun.target.depthTexture }, uSunMatrix: { value: sun.matrix }, uLastMap: { value: last.target.depthTexture }, uLastMatrix: { value: last.matrix }, uWorld: { value: 0 }, uDoor: { value: 0 }, uDoors: { value: null }, uNear: { value: 1 }, uNudge: { value: [0, 1].map(() => new THREE.Vector4(0, 0, 0, -1)) }, uAmbient: { value: null }, uOpen: { value: 1 }, uAround: { value: aroundTexture() }, uNoise: { value: noiseCube() }, uBehind: { value: null }, uScreen: { value: new THREE.Vector2() }, uPortrait: { value: empty() }, uEyes: { value: new THREE.Vector4() }, uPetals: { value: null }, uBell: { value: null }, uPixel: { value: 0.001 }, uGlow: { value: 1 }, uWave: { value: new THREE.Vector4(0, 0, 0, -1) }, uLamp: { value: new THREE.Vector4(0, 0, 0, 8100) },
      uAmbientLow: { value: new THREE.Vector3(...REGION.low) }, uAmbientSize: { value: new THREE.Vector3(...REGION.high.map((v, k) => v - REGION.low[k])) },
    }
    this.sun = sun; this.solid = new THREE.Scene(); this.clear = new THREE.Scene(); this.casters = []
    this.lens = new Lens(renderer, shared, this.quality); this.slow = true
    this.pacer = new Pace(Math.min(1, Math.sqrt(this.quality.first / Math.min(this.quality.pixels, innerWidth * innerHeight * Math.min(devicePixelRatio, 2) ** 2)))); this.parts = []; this.undrawn = 0
    this.size(); addEventListener('resize', () => this.size())
    // a browser may take the graphics chip away and give it back: everything returns by itself but the pictures that are painted only once
    this.lost = false
    const { passes: { last: end, ...passes }, scene, world, a } = this.lens; for (const t of [sun.target, last.target, scene, world, a]) { renderer.setRenderTarget(t); renderer.clear() }      // pictures that others look into have to be there
    this.turn = Promise.all([this.prepare(a, ...Object.values(passes).map((p) => p.scene)), this.prepare(null, end.scene)])
    canvas.addEventListener('webglcontextlost', () => { this.lost = true })
    canvas.addEventListener('webglcontextrestored', async () => { this.lost = false; this.lens.fresh = true; this.shadows(); for (const p of this.parts) await p.settle?.(this); this.changed = true })
  }

  plant(set, look, curve) {
    const { shared } = this, open = openness(set)
    shared.uDoors.value = set.doors.map((q) => new THREE.Vector4(...q)); shared.uAmbient.value = open; shared.uOpen.value = 1 / open.userData.usual; this.lens.passes.last.uniforms.uCurve.value = cube(curve)
    this.forest = new Forest(set, look, plantTexture(set, look.shapes.map((s) => s.extent)), shared, this.quality.detail > 0.6); this.solid.add(this.forest.scene)
  }

  add(part) { this.parts.push(part); if (part.scene) this.solid.add(part.scene); if (part.clear) this.clear.add(part.clear); if (part.casts) this.casters.push(part.scene) }

  /** The flower we wake up in, and we ourselves: enough for the first picture. The rest is called at the same time, because on a first visit programs take longer to make than files to arrive, but steps back while the first picture is being made ready. */
  async wake() {
    const { base, places, shared, lens, forest } = this, first = Promise.all([Flowers.open(base, places, shared, this), Self.open(base, shared, this)])
    let made = 0; this.rest = REST.map(async (P) => { const part = await P.open(base, places, shared, this); await this.turn; await this.prepare(lens.scene, part.scene, part.clear); this.told?.(++made / (REST.length + 2)); return part })      // told: how much of the forest is ready; the last steps in furnish() count as two parts
    for (const r of this.rest) r.catch(() => {})              // whoever waits for them in furnish() hears of it
    const [flowers, self] = await first, sun = new THREE.Scene(); sun.add(new THREE.Mesh(forest.scene.children[0].geometry, forest.depthMaterial)); lens.front.add(self.front)
    await (this.turn = Promise.all([this.turn, this.prepare(lens.scene, forest.scene, flowers.scene, self.scene), this.prepare(this.sun.target, sun), this.prepare(lens.a, self.front), this.prepare(self.here, self.ask), this.prepare(self.target, self.inner)])); this.self = self; Object.assign(lens.passes.compose.uniforms, self.shades); await self.settle(this)
    this.add(flowers); this.add(self); this.shadows()
    this.bench = bench(this, { switches: (hold, each) => ({ 'Sunbeams': each(lens.air.uAir), Mist: each(lens.air.uMist) }), buffers: { 'Hoppy by himself': () => [self.target.texture, 6, 2] } })
  }

  /** Everything else that lives in the forest arrives while the player reads the first line. */
  async furnish() {
    const { lens } = this, rest = await Promise.all(this.rest); await this.prepare(lens.a, lens.fine, lens.front)
    for (const part of rest) await part.settle?.(this)
    for (const part of rest) this.add(part)
    lens.whole = true; this.shadows()
  }

  /** Make everything in these scenes ready to be drawn while the page goes on: first the programs, side by side, then every thing once into a single point of a picture of the same kind, because a driver finishes a program only at its first use. */
  async prepare(into, ...scenes) {
    const { renderer, camera } = this, gl = renderer.getContext(), known = new Set(), all = scenes.filter(Boolean), things = []
    const drawn = () => new Promise((yes) => {
      const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), ask = () => { if (!gl.isContextLost() && gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED) return void setTimeout(ask, 3); gl.deleteSync(f); yes() }
      gl.flush(); setTimeout(ask)
    })
    const point = (on) => { if (into) { into.scissorTest = on; into.scissor.set(0, 0, ...(on ? [1, 1] : [into.width, into.height])) } else { renderer.setScissorTest(on); renderer.setScissor(0, 0, 1, 1) } }
    for (const s of all) s.traverse((o) => { if (o.material) things.push(o) })
    await Promise.all([...all.map((s) => renderer.compileAsync(s, camera)), ...things.map((o) => o.userData.within && this.prepare(...o.userData.within))])      // within: a picture the thing draws for itself
    let since = performance.now(), n = 0
    for (const o of things) {
      const g = o.geometry, { visible, frustumCulled } = o, none = g.instanceCount === 0, kind = o.material.uuid + Object.keys(g.attributes)
      o.visible = true; o.frustumCulled = false; if (none) g.instanceCount = 1
      point(true); renderer.setRenderTarget(into); renderer.render(o, camera); point(false); renderer.setRenderTarget(null)
      o.visible = visible; o.frustumCulled = frustumCulled; if (none) g.instanceCount = 0
      const fresh = !known.has(kind); known.add(kind)
      if ((fresh && this.slow) || ++n >= 12 || performance.now() - since > 6) { const t = performance.now(); await drawn(); since = performance.now(); if (fresh) this.slow = since - t > 25; n = 0 }      // a driver that knows the programs from an earlier visit takes many at a time
    }
  }

  /** The sun's picture is taken again when something new stands in its way. */
  shadows() {
    const { forest, sun, renderer } = this
    forest.all(2, 1); this.last.draw(renderer, [[forest.scene, forest.depthMaterial]]); forest.all(2); this.solid.updateMatrixWorld(true)      // the third of four levels: half the time and a quarter less memory than the second, and the same picture
    const own = [[forest.scene, forest.depthMaterial]]
    for (const g of this.casters) own.push([g, this.shade ??= new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, colorWrite: false, vertexShader: 'precision highp float; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position; void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }', fragmentShader: 'precision highp float; out vec4 colour; void main() { colour = vec4(1.0); }' })])
    const beads = []; for (const g of this.casters) g.traverse((m) => { if (m.visible && (m.userData.copies || m.isPoints)) { m.visible = false; beads.push(m) } })
    sun.draw(renderer, own)
    for (const m of beads) m.visible = true
  }

  size() {
    const w = innerWidth, h = innerHeight, { canvas, lens } = this, sharp = Math.min(devicePixelRatio, 2, Math.sqrt(this.quality.pixels / (w * h))), most = [w, h].map((n) => Math.round(n * sharp)), [W, H] = most.map((n) => Math.round(n * this.pacer.share)), other = canvas.width !== most[0] || canvas.height !== most[1]
    if (W === lens.w && H === lens.h && !other) return
    // A canvas that gets another size makes the browser wait for every picture still under way, up to 80 ms. So it always has the size of the sharpest picture; a less sharp one fills
    // its lower left corner, and the page stretches that corner over the window, less the outermost line, which would mix with the emptiness beside it.
    if (other) this.renderer.setSize(...most, false)
    this.renderer.setViewport(0, 0, W, H); lens.size(W, H); [canvas.style.width, canvas.style.height] = [[most[0], W], [most[1], H]].map(([all, part]) => (part < all ? `${(100 * all) / (part - 1)}%` : ''))
    this.shared.uBehind.value = lens.world.texture; this.shared.uScreen.value.set(W, H)
    this.camera.aspect = w / h; this.changed = lens.fresh = true
    // the film shows 74 degrees across; an upright phone keeps at least 52
    this.field = Math.max(45.7476, (Math.atan(Math.tan((52 * Math.PI) / 360) / this.camera.aspect) * 360) / Math.PI); this.fieldOfView()
  }

  fieldOfView() {
    const fov = this.field * (this.wide ?? 1)
    if (Math.abs(fov - this.camera.fov) < 1e-3 && this.pixels === this.lens.h) return
    this.camera.fov = fov; this.pixels = this.lens.h; this.camera.updateProjectionMatrix(); this.shared.uPixel.value = (2 * Math.tan((fov * Math.PI) / 360)) / this.lens.h      // cm a pixel at one cm
  }

  /** Keep the picture smooth. While things are still being made ready its speed says nothing. */
  /** dt: seconds since the last picture, uncut. */
  pace(dt) { if (this.lens.whole && this.pacer.step(dt)) this.size() }

  rayAt([x, y]) { return new THREE.Vector3(x, y, 0.5).unproject(this.camera).sub(this.camera.position).normalize().toArray() }

  /** Half of the picture's width, as an angle. */
  get half() { return Math.atan(Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect) }
  /** Where a place in the forest stands in the picture, in CSS pixels, and how far away it is. behind: it is not in front of us. */
  spot(p) {
    const v = new THREE.Vector3(...p), far = v.distanceTo(this.camera.position); v.project(this.camera)
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight, far, behind: v.z > 1 }
  }
  /** How many CSS pixels a cm is at this distance. */
  scaleAt(far) { return innerHeight / 2 / Math.tan((this.camera.fov * Math.PI) / 360) / far }

  update(dt, story, events, calm) {
    const { camera, shared, lens } = this, v = story.view(calm), jump = camera.position.distanceTo(new THREE.Vector3(...v.eye)) > 60
    camera.position.fromArray(v.eye); camera.quaternion.fromArray(v.quat); camera.updateMatrixWorld()
    shared.uWorld.value = story.world; shared.uDoor.value = story.door
    const sit = this.self?.sit ?? 0, focus = v.focus + (sit ? (-this.self.body.position.z - v.focus) * sit * 0.85 : 0); lens.glass.uFocus.value = focus      // at a flower the lens looks at him
    // blur is the disc of something far away as a share of the picture's width; the opening that makes it is blur * focus * width / focal length
    lens.glass.uOpening.value = v.blur * focus * 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect
    this.light({ air: story.light('air'), reach: story.light('reach'), mist: story.light('mist'), soft: story.light('soft'), exposure: v.exposure, reveal: story.light('reveal'), face: story.light('face'), chase: story.light('chase'), hang: story.light('hang') })
    if (jump) lens.fresh = true
    if (lens.whole) this.forest.refine(3, this.quality.detail)
    const gone = this.undrawn += dt                          // a slow picture comes after several steps
    lens.passes.pupil.uniforms.uQuick.value.set(toward(1.4, gone), toward(4, gone))      // the eye opens slowly and closes fast
    lens.passes.smear.uniforms.uShutter.value = calm * 0.5 * Math.min(1, 1 / 24 / gone)      // open for half the time between two pictures, as in the film, and never longer than there
    const last = lens.passes.last.uniforms; last.uFade.value = story.dark; last.uWet.value = calm ? story.wet : 0; last.uFaint.value += (clamp(story.mode === 'faint' ? 1 : story.thirst / 4) - last.uFaint.value) * toward(5, dt); last.uWorldly.value = story.clock
    // a zip opens the view a little, and stopping closes it again
    const wide = 1 + 0.05 * calm * smooth(90, 420, story.mode === 'zip' || story.mode === 'thrown' ? story.bird.speed : 0); this.wide = lerp(this.wide ?? 1, wide, toward(wide > (this.wide ?? 1) ? 11 : 5, dt)); this.fieldOfView()
    for (const p of this.parts) p.update(dt, story, events, this)
  }

  light({ air, reach, mist, soft, exposure, ...shares }) {
    const { camera, shared, lens } = this, lamp = new THREE.Vector3(22, 34, 62).applyQuaternion(camera.quaternion).add(camera.position), a = lens.air
    shared.uLamp.value.set(...lamp, 8100 * soft); shared.uGlow.value = air
    a.uAir.value = air; a.uReach.value = reach; a.uMist.value = mist; lens.passes.last.uniforms.uExposure.value = 2 ** (0.5 + exposure)
    let n = 0
    for (const [k, share] of [['reveal', shares.reveal], ['reveal_mist', shares.reveal * 0.035], ['face', shares.face], ['chase', shares.chase], ['hang', shares.hang]]) for (const s of this.places.shafts[k]) if (share > 0.001 && n < 14) { a.uShaft.value[n].set(...s.at, s.radius_cm); a.uShaftLight.value[n++] = s.strength * share }
    a.uShafts.value = n
  }

  draw() {
    this.undrawn = 0; if (this.lost) return
    const { renderer, lens, camera, forest } = this
    forest.choose(camera, 1400, this.quality.detail * this.pacer.detail)
    lens.shift(camera); renderer.setRenderTarget(lens.scene); renderer.setClearColor(0x000000, 0); renderer.clear()
    renderer.render(this.solid, camera)
    if (this.clear.children.some((o) => o.visible)) { lens.keep(camera); renderer.render(this.clear, camera) }
    if (!this.self.away) this.self.paint(renderer, camera, lens)
    lens.finish(camera); lens.still(camera)
  }

  // ---------------------------------------------------------------- for comparing with the film
  async loadFilm() { this.filmed = await fetch('./film.json').then((r) => r.json()) }
  film(k) {
    const f = this.filmed.frames[k], { camera, shared, lens } = this
    camera.position.fromArray(f.eye); camera.quaternion.fromArray(f.quat); camera.updateMatrixWorld(); shared.uWorld.value = f.world; shared.uDoor.value = clamp((k - 420) / 2)
    lens.glass.uFocus.value = f.focus; lens.glass.uOpening.value = 2.4 / f.fstop / 100; lens.passes.smear.uniforms.uShutter.value = 0
    for (const p of this.parts) p.film?.(k, f, this)
    this.light({ air: f.boost, reach: f.reach, mist: f.mist, soft: f.soft, exposure: f.exposure, reveal: f.reveal, face: f.face, chase: f.chase, hang: f.hang })
  }
  look(eye, yaw, pitch, focus = 9, fstop = 0.12, exposure = 0) {
    const { camera, lens } = this
    camera.position.fromArray(eye); camera.rotation.set(pitch, -yaw, 0, 'YXZ'); camera.updateMatrixWorld()
    lens.glass.uFocus.value = focus; lens.glass.uOpening.value = 2.4 / fstop / 100; lens.passes.smear.uniforms.uShutter.value = 0
    this.light({ air: 1, reach: 520, mist: 0.8, soft: 1, exposure, reveal: 0, face: 0, chase: 0, hang: 0 })
  }
}

/** A picture with nothing in it, until someone paints one. */
function empty() { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t }

/** The film's colours as a cube: 40 steps of light in each direction, 16 stops wide. */
function cube(bytes, n = 40) {
  const data = new Uint8Array(n ** 3 * 4)
  for (let i = 0; i < n ** 3; i++) data.set([bytes[i * 3], bytes[i * 3 + 1], bytes[i * 3 + 2], 255], i * 4)
  const t = new THREE.Data3DTexture(data, n, n, n)
  t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true
  return t
}
