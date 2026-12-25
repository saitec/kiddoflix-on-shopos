// The picture. Stage asks the rules where everybody is and draws it: who, on which set, in which light, through which lens.
import * as THREE from '../engine/three.js'
import { CAST, figure, loadFigure } from '../engine/figures.js'
import { Friend, Rabbit } from '../engine/pose.js'
import { Lens } from '../engine/lens.js'
import { bench } from '../engine/panel.js'
import { tier } from '../engine/tier.js'
import { Pace } from '../engine/pace.js'
import { SunMap } from '../engine/sunmap.js'
import { boards } from '../engine/kit.js'
import { clamp, lerp, smooth, toward } from '../engine/maths.js'
import { sharedLight } from '../engine/light.js'
import { Probe } from '../engine/probe.js'
import { surfaces } from '../engine/surfaces.js'
import { Bubbles, Sparks } from './sparks.js'
import { LIGHTS, Set3D } from './sets.js'
import { Path } from './path.js'
import { look } from './props.js'

export const LEVELS = {
  ultra: { samples: 0, steps: 28, taps: 48, map: 4096, shells: 24, leaves: 1, round: 8, fine: true, pixels: 8.3e6, first: 3.0e6 },
  high: { samples: 0, steps: 20, taps: 32, map: 3072, shells: 18, leaves: 1, round: 6, fine: true, pixels: 3.0e6, first: 1.6e6 },
  middle: { samples: 0, steps: 14, taps: 20, map: 2048, shells: 12, leaves: 0.8, round: 4, fine: true, pixels: 2.1e6, first: 1.3e6 },
  low: { samples: 0, steps: 8, taps: 12, map: 1536, shells: 8, leaves: 0.55, pixels: 1.1e6, first: 0.8e6 },
}
// Who stands where: episode, who, in the middle of which stretch of the way (0 to 1), how far back.
const AUDIENCE = { 'sports-day': [['tiger', 0.16, -3.6], ['monkey', 0.52, -3.7], ['giraffe', 0.80, -4.3]], 'bubble-trouble': [['monkey', 0.10, -2.9], ['giraffe', 0.42, -3.3], ['elephant', 0.78, -3.2]], lunchbox: [['giraffe', 0.12, -3.1], ['tiger', 0.40, -2.8], ['elephant', 0.74, -3.1]], 'sleeping-principal': [['tiger', 0.10, -2.8], ['monkey', 0.55, -2.9]], 'show-and-tell': [['giraffe', 0.07, -3.0], ['monkey', 0.34, -2.8], ['tiger', 0.84, -2.8]] }
const V = (a) => new THREE.Vector3(...a)

export class Stage {
  constructor(canvas, base) {
    this.level = tier(); this.quality = { ...(LEVELS[this.level] ?? LEVELS.high) }; if (devicePixelRatio > 1.4) this.quality.samples = Math.min(2, this.quality.samples)
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); r.autoClear = false; Object.assign(this, { canvas, base, figures: new Map(), files: new Map(), calm: false, clock: 0, lost: false })
    this.shared = sharedLight(); this.sun = new SunMap(Math.min(this.quality.map, r.capabilities.maxTextureSize)); this.shared.uSunMap.value = this.sun.target.depthTexture; this.shared.uSunMatrix.value = this.sun.matrix; this.shared.uMaps.value = surfaces(r, this.level === 'low' ? 256 : 512); this.probe = new Probe(r, this.shared); this.lens = new Lens(r, this.shared, this.quality)
    this.camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.3, 220); this.scene = new THREE.Scene(); this.stuff = boards(this.shared); this.sparks = new Sparks(this.shared); this.bubbles = new Bubbles(this.shared); this.scene.add(this.sparks.points); this.pacer = new Pace(Math.min(1, Math.sqrt(this.quality.first / Math.min(this.quality.pixels, innerWidth * innerHeight * Math.min(devicePixelRatio, 2) ** 2))))
    this.eye = { s: 0, y: 1.6, far: 1, turn: 0 }; this.size(); addEventListener('resize', () => this.size()); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.lens.fresh = true })
  }
  size() {
    const w = innerWidth, h = innerHeight, { canvas, lens } = this, sharp = Math.min(devicePixelRatio, 2, Math.sqrt(this.quality.pixels / (w * h))), most = [w, h].map((n) => Math.max(2, Math.round(n * sharp))), [W, H] = most.map((n) => Math.round(n * this.pacer.share)), other = canvas.width !== most[0] || canvas.height !== most[1]; if (W === lens.w && H === lens.h && !other) return
    // the canvas keeps the size of the sharpest picture; a less sharp one fills its lower left corner, and the page stretches that corner over the window: a canvas that changes makes the browser wait
    if (other) this.renderer.setSize(...most, false); this.renderer.setViewport(0, 0, W, H); lens.size(W, H); [canvas.style.width, canvas.style.height] = [[most[0], W], [most[1], H]].map(([all, part]) => (part < all ? `${(100 * all) / (part - 1)}%` : '100%')); this.camera.aspect = w / h; this.tall = clamp((1.25 - w / h) / 0.75); this.camera.fov = lerp(30, 40, this.tall); this.camera.updateProjectionMatrix()
  }
  file(name) { if (!this.files.has(name)) this.files.set(name, loadFigure(`${this.base}assets/${name}.bin.json`)); return this.files.get(name) }
  async figure(name) { const hero = name === 'hoppy', f = figure(await this.file(name), this.shared, { ...CAST[name], many: hero ? this.quality.shells : Math.ceil(this.quality.shells * 0.6) }); return f }
  async wake() { this.hero = await this.figure('hoppy'); this.rabbit = new Rabbit(this.hero); this.scene.add(this.hero.root); const { lens } = this; this.bench = bench(this, { switches: (hold, each) => ({ Sunbeams: each(lens.air.uBeams), 'Haze and fog': { list: [each(lens.air.uThick)] }, 'Mirror in the floor': { off() { lens.dull = true }, on() { lens.dull = false } } }), buffers: { 'Occlusion and air': () => [lens.mistB.texture, 3], 'Mirror in the floor': () => [lens.mistB.texture, 0], 'Own movement': () => [lens.moves.texture, 0, 20] } }) }

  /** Build an episode's set and call its cast. told: how far that is, from 0 to 1. */
  async open(level, told = () => {}) {
    const names = [...new Set([...AUDIENCE[level.id].map((a) => a[0]), ...level.things.filter((t) => t.toss).map(() => 'elephant'), ...level.things.filter((t) => t.look === 'bear').map(() => 'bear')])]; let n = 0; const files = await Promise.all(names.map((w) => this.file(w).then((f) => { told((0.6 * ++n) / names.length); return f }))); void files
    this.set?.dispose(); for (const f of this.friends ?? []) this.scene.remove(f.fig.root); this.scene.remove(this.table); await new Promise((yes) => setTimeout(yes))
    this.episode = level; this.path = new Path(level.length, level.path); this.set = new Set3D(level, this.path, this.shared, this.quality); this.scene.add(this.set.scene); told(0.8); this.mood(LIGHTS[level.room === 'office' ? 'office' : level.room === 'stage' ? 'stage' : level.set]); await new Promise((yes) => setTimeout(yes))
    this.friends = []; const call = async (name, s, z, yaw, more = {}) => { const fig = await this.figure(name), f = new Friend(fig, name, this.friends.length); Object.assign(f, { s, z, turn: yaw, ...more }); const [x, y, q] = this.path.spot(s, 0, z); fig.root.position.set(x, y, q); f.y = y; fig.root.rotation.y = this.path.at(s)[3] + yaw; this.scene.add(fig.root); this.friends.push(f); return f }
    this.table = new THREE.Group(); this.scene.add(this.table); this.items = new Map(); this.springs = new Map()
    for (const [i, t] of level.things.entries()) {
      if (t.look === 'elephant') { this.springs.set(i, await call('elephant', t.s + 1.5, -0.12, -1.25, { does: 'toss' })); continue }
      if (t.look === 'bear') { const f = await call('bear', t.s, -1.05, 0.12, { does: 'belly' }); this.springs.set(i, f); const chair = new THREE.Mesh(armchair(), this.stuff); chair.userData.casts = true; const [x, y, z] = this.path.spot(t.s, 0, -1.05); chair.position.set(x, y, z); chair.rotation.y = this.path.at(t.s)[3] + 0.12; this.table.add(chair); f.fig.root.position.y += 0.35; f.y += 0.35; f.fig.root.scale.setScalar(1); continue }
      const kind = t.kind === 'star' ? 'star' : t.kind === 'mango' ? 'mango' : t.look, m = t.kind === 'bubble' ? this.bubbles.one() : new THREE.Mesh(look(kind, t.kind === 'star' || t.kind === 'mango' ? null : { w: t.w, h: t.h }), this.stuff); m.userData.casts = t.kind !== 'bubble'; const [x, y, z] = this.path.spot(t.s, t.y ?? 0); m.position.set(x, y, z); m.rotation.y = this.path.at(t.s)[3]; this.table.add(m); this.items.set(i, m)
    }
    for (const [name, u, z] of AUDIENCE[level.id]) { let s = u * level.length; const busy = (q) => level.things.some((t) => (t.toss || t.look === 'bear' || t.kind === 'solid') && Math.abs(t.s - q) < 2.6 + (t.w ?? 1) / 2); for (let k = 0; k < 14 && busy(s); k++) s += 1.3; await call(name, s, z, 0.0) }
    this.photograph(); told(0.95); this.lens.fresh = true; await this.renderer.compileAsync(this.scene, this.camera).catch(() => {}); told(1)
  }
  /** The set lights its cast: a picture of it in all directions, taken from where the way begins. */
  photograph() {
    const inside = level => level.set !== 'field', [x, y, z] = this.path.spot(6, 1.7, 0.4), h = this.shared.uHorizon.value; this.scene.updateMatrixWorld(true); this.sun.aim(this.shared.uSun.value, new THREE.Vector3(x, 2, z), this.reach); this.sun.draw(this.renderer, this.scene)
    this.probe.take(this.scene, new THREE.Vector3(x, y, z), { hidden: [this.hero.root, this.table, this.sparks.points, ...this.friends.map((f) => f.fig.root)], behind: inside(this.episode) ? new THREE.Color(h.x * 0.7, h.y * 0.7, h.z * 0.7) : null })
  }
  mood(l) { const s = this.shared, p = this.lens.passes.last.uniforms, a = this.lens.air; s.uSun.value.copy(V(l.sun).normalize()); s.uSunRgb.value.set(...l.sunRgb); s.uSky.value.set(...l.sky); s.uHorizon.value.set(...l.horizon); s.uFloor.value.set(...l.floor); s.uFillRgb.value.set(...l.fill); a.uHaze.value.set(...l.haze); a.uThick.value = l.thick; a.uBeams.value = l.beams; this.fog = l.fog; a.uFog.value.set(...l.fog, 0, 5); a.uFogRgb.value.set(...l.fogRgb); this.sparks.air(l.air); p.uExposure.value = l.exposure; p.uWarmth.value = l.warmth; this.reach = l.reach }

  /** view: { kind: 'play' | 'menu' | 'pose', focus } ; run: the rules. */
  update(dt, run, events, view = 'play') {
    const { path, rabbit, hero, eye, camera, shared } = this; this.clock += dt; shared.uTime.value = this.clock; const m = run.state === 'carried' ? 'carried' : run.safe > RUN_HURT && run.clock > 0.5 && run.v !== 0 && run.last === 9 && this.ouch > 0 ? 'hurt' : run.gliding ? 'glide' : !run.ground ? 'air' : view === 'cheer' ? 'cheer' : run.pace > 0.6 ? 'run' : 'stand'; this.ouch = Math.max(0, (this.ouch ?? 0) - dt); this.flap = Math.max(0, (this.flap ?? 0) - dt)
    const [x, y, z, turn] = path.at(run.s), facing = view === 'play' ? 1.02 : view === 'cheer' ? 0.25 : 0.42; this.facing = (this.facing ?? facing) + (facing - (this.facing ?? facing)) * toward(5, dt)
    hero.root.position.set(x, y + run.y, z); this.tumble = Math.max(0, (this.tumble ?? 0) - dt / 0.55); hero.root.rotation.set(0, turn + this.facing, 0); if (this.tumble > 0) hero.root.rotation.z = Math.sin(this.tumble * 6.28) * 0.35
    rabbit.step(dt, { mode: this.ouch > 0 ? 'hurt' : m, pace: run.pace, v: run.v, flutter: this.flap, turn: view === 'play' ? -0.38 : 0, tilt: view === 'menu' ? 0.09 : 0, wave: view === 'menu' && this.clock % 7 < 2.6, look: view === 'play' ? [0.12, clamp(run.v * 0.03, -0.25, 0.25)] : this.gaze ?? [0, 0] }); hero.root.position.y += hero.joints.hop.y; const wink = run.safe > 0 && run.state === 'run' && view === 'play' && run.clock > 1 && Math.sin(this.clock * 34) > 0.35; hero.root.visible = !(wink && this.ouch <= 0)
    this.happen(run, events); this.move(dt, run, view)
    // ---- the camera: a little ahead of him, steady as on a rail, and it only follows him up when he stays up
    const wide = 1 + this.tall * 0.42, goal = view === 'play' ? { s: 1.95 - this.tall * 1.0, y: 1.42 + Math.max(0, run.y - 1.0) * 0.66 + this.tall * 0.5, far: 8.6 * wide, side: 0.16, high: 0.62 } : view === 'cheer' ? { s: 0.5 * (1 - this.tall), y: this.low ? 0.95 - 1.15 - this.tall * 0.9 : 0.95, far: (this.low ? 7 : 5.4) * wide, side: 0.12, high: 0.35 } : { s: this.tall > 0.4 ? 0 : -1.15, y: this.tall > 0.4 ? 0.52 : 0.28, far: this.tall > 0.4 ? 6.4 : 5.2, side: 0.34, high: 0.28 }
    if (this.lens.fresh || this.jump) { Object.assign(eye, goal, { at: run.s }); this.jump = false; this.lens.fresh = true } const k = toward(view === 'play' ? 3.2 : 2.6, dt); eye.at = lerp(eye.at, run.s, toward(run.state === 'carried' ? 5 : 16, dt)); for (const n of ['s', 'far', 'side', 'high']) eye[n] += (goal[n] - eye[n]) * k; eye.y += (goal.y - eye.y) * toward(goal.y > eye.y ? 5.5 : 3.2, dt)
    const at = path.spot(eye.at + eye.s, eye.y), from = path.spot(eye.at + eye.s + eye.far * eye.side, eye.y + eye.high, eye.far); camera.position.set(...from); this.shake = (this.shake ?? 0) * Math.exp(-dt * 9); if (!this.calm) camera.position.y -= this.shake * this.shake * Math.sin(Math.min(1, (1 - this.shake) * 1.6) * Math.PI) * 0.14; camera.lookAt(...at); camera.updateMatrixWorld()
    const glass = this.lens.glass; glass.uFocus.value = camera.position.distanceTo(hero.root.position) - 0.15; const blur = view === 'play' ? 0.0062 : 0.012; glass.uOpening.value = blur * glass.uFocus.value * 2 * Math.tan((camera.fov * Math.PI) / 360); this.lens.passes.smear.uniforms.uShutter.value = view === 'play' && !this.calm ? 0.5 * Math.min(1, 1 / 45 / Math.max(dt, 1e-3)) : 0; this.lens.air.uFog.value.z = y - 0.1; shared.uFill.value.copy(camera.position).sub(hero.root.position).normalize().add(V([0, 0.35, 0])).normalize()
    this.sparks.step(dt, this.clock, camera, this.lens.h); this.bubbles.step(this.clock)
  }
  move(dt, run, view) {
    for (const [i, m] of this.items) { const t = run.things[i]; m.visible = !t.gone; if (t.gone || Math.abs(t.at - run.s) > 34) continue
      if (t.kind === 'star' || t.kind === 'mango') { const [x, y, z, a] = this.path.at(t.s); m.position.set(x, y + t.y + 0.06 * Math.sin(this.clock * 2.4 + t.s), z); m.rotation.y = a + (t.kind === 'star' ? 0.75 * Math.sin(this.clock * 1.8 - t.s * 0.45) + 0.2 : this.clock * 1.4) }
      else if (t.roll) { const p = this.path.spot(t.at, t.h / 2); m.position.set(...p); m.rotation.set(0, this.path.at(t.at)[3], -t.off / (t.w / 2), 'YXZ'); if (t.look === 'duck') m.rotation.z = 0.18 * Math.sin(t.off * 3), m.position.y = p[1] - 0.05 + 0.05 * Math.abs(Math.sin(t.off * 3)) }
      else if (t.kind === 'bubble') { m.position.y = this.path.at(t.s)[1] + t.y + t.h / 2 + (t.lift ?? 0); m.scale.setScalar(0.66 * (1 + 0.03 * Math.sin(this.clock * 3 + i))) }
      else if (t.kind === 'spring') { const u = run.t - t.hit; m.scale.y = u > 0 && u < 0.8 ? 1 - 0.35 * Math.exp(-u * 6) * Math.cos(u * 26) : 1 } else if (t.kind === 'trap') { const u = run.t - t.hit; m.rotation.z = u > 0 && u < 0.9 ? -0.35 * Math.exp(-u * 4) * Math.cos(u * 18) : t.look === 'clock' ? 0.05 * Math.sin(this.clock * 40) * (Math.sin(this.clock * 2.3 + i) > 0.6 ? 1 : 0) : 0 } }
    const h = this.hero.root.position; this.friends.forEach((f) => { const d = f.fig.root.position, near = h.distanceTo(d); f.fig.root.visible = near < 26; if (near > 26) return; const yaw = Math.atan2(h.x - d.x, h.z - d.z) - f.fig.root.rotation.y, wrapped = Math.atan2(Math.sin(yaw), Math.cos(yaw)), tall = f.name === 'giraffe' ? 3 : f.name === 'elephant' ? 1.6 : 1; const held = run.state === 'carried' && f === this.springs.get(run.carry.id); f.step(dt, { yaw: wrapped, pitch: Math.atan2(h.y + 0.6 - d.y - tall, near) }, { joy: view === 'cheer' ? 1 : f.does ? (this.joy > 0 ? 0.6 : 0) : near < 5.5 || this.joy > 0 ? 1 : 0, toss: held ? -0.32 * Math.sin(clamp(run.t2 / 0.52) * 3.14) + 0.6 * clamp((run.t2 - 0.34) / 0.18) : 0 }) }); this.joy = Math.max(0, (this.joy ?? 0) - dt)
    const blob = this.shared.uBlob.value; blob[0].set(h.x, h.y + 0.26, h.z, 0.3); let n = 1; for (const f of this.friends) if (n < 6 && f.fig.root.visible) blob[n++].set(f.fig.root.position.x, f.fig.root.position.y + 0.5, f.fig.root.position.z, 0.5); while (n < 6) blob[n++].set(0, -99, 0, 0)
  }
  happen(run, events) {
    const p = this.hero.root.position, r = this.rabbit; for (const e of events) {
      if (e.name === 'hop') { r.squash(3.4); this.sparks.dust(p, 5) } if (e.name === 'flutter') { this.flap = 0.42; r.squash(2); this.sparks.puff(p, 8) } if (e.name === 'land') { r.squash(-Math.min(5, e.hard * 0.42)); if (e.hard > 5) this.sparks.dust(p, 9) } if (e.name === 'spring') { r.squash(5); this.shake = 0.5; this.springs.get(e.thing.id)?.belly && (this.springs.get(e.thing.id).belly.v = -4.2); this.joy = 1.6; this.sparks.puff(p, 10) }
      if (e.name === 'tossed') { r.squash(5.5); this.shake = 0.8; this.joy = 2; this.sparks.puff(p, 14) } if (e.name === 'star') this.sparks.glitter(this.items.get(e.thing.id).position, 9) ; if (e.name === 'mango') { this.sparks.glitter(this.items.get(e.thing.id).position, 26); this.joy = 1.6 } if (e.name === 'pop') { r.squash(4); this.sparks.drops(this.items.get(e.thing.id).position, 22) } if (e.name === 'bump') { this.ouch = 0.55; this.tumble = 1; this.shake = 1; this.sparks.stars(p, 8) } if (e.name === 'done') { this.sparks.confetti(p, 160); this.joy = 9 } if (e.name === 'gate') this.sparks.confetti(p, 40)
    }
  }
  pace(dt) { if (this.pacer.step(dt)) this.size() }
  draw() {
    if (this.lost) return; const { renderer: r, scene, camera, lens, sun } = this, h = this.hero.root.position; scene.updateMatrixWorld(true); lens.movers = [this.hero.root, ...this.friends.filter((f) => f.fig.root.visible).map((f) => f.fig.root)]; for (const [i, m] of this.items) { const q = this.episode.things[i]; if (m.visible && q.kind !== 'bubble' && (q.kind !== 'solid' || q.roll) && m.position.distanceTo(h) < 13) lens.movers.push(m) } const t = this.path.at(this.eye.at)[3]; sun.aim(this.shared.uSun.value, new THREE.Vector3(h.x + Math.cos(t) * 2.5, 2, h.z - Math.sin(t) * 2.5 - (this.episode.set === 'field' ? 3 : 0)), this.reach); sun.draw(r, scene)
    r.setRenderTarget(lens.scene); r.setClearColor(0x87b7dd, 1); r.clear(); lens.shift(camera); r.render(scene, camera); lens.finish(camera); lens.still(camera)
  }
}
const RUN_HURT = 1.2
let chairMade = null
import { Build, KIND as K, ball, box, place as at } from '../engine/kit.js'
/** The principal's armchair, red and worn. */
function armchair() { if (chairMade) return chairMade; const b = new Build(), red = '#A81F2C'; b.put(box(2.2, 0.5, 1.7, 0.2), at(0, 0.42, 0.05), red, K.cloth).put(box(2.3, 2.5, 0.55, 0.26), at(0, 1.45, -0.72, -0.12), red, K.cloth); for (const s of [-1, 1]) { b.put(box(0.5, 1.15, 1.75, 0.24), at(s * 1.12, 0.68, 0.0), red, K.cloth).put(ball(0.2, 16, 10), at(s * 1.12, 1.1, 0.87), '#8E1622', K.cloth); for (const z of [-0.7, 0.7]) b.put(ball(0.13, 12, 8), at(s * 1.0, 0.1, z), '#6B3F20', K.wood) } return (chairMade = b.geometry()) }
