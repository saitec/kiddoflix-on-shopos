// Hoppy, who flies through the forest with his ears. He keeps just ahead of the camera, in a small set of his own: the same sun, the light of the place where he is, and a picture of the forest for all that shines on him.
// He is painted there and laid over the finished picture, before the bloom: in flight he is nearer than everything, so nothing hides him and the lens keeps him sharp.
// At a flower he is a part of the forest: he looks for a place on a petal, lands on it and stays there whatever the camera does; stamens stand before him, he shades what is under him (lens.js, compose), and the lens focuses on him.
import * as THREE from 'three'
import { CAST, figure, partsOf } from '../engine/figures.js'
import { PLACED, sharedLight } from '../engine/light.js'
import { Rabbit } from '../engine/pose.js'
import { Probe } from '../engine/probe.js'
import { SunMap } from '../engine/sunmap.js'
import { surfaces } from '../engine/surfaces.js'
import { EXACT, SUN, light, surface } from './glsl.js'
import { grab } from './load.js'
import { GOLD } from './gold.js'
import { clamp, lerp, toward } from './maths.js'

const FLAPS = 42.98                        // what the sound of the wings counts in a second
const GLITTER = 48
const V = (...a) => new THREE.Vector3(...a)
const sun = V(...SUN).normalize()

// How much of the sun and of the sky reaches the place where he flies: nine looks around him, and a little of the last answer, so that it never jumps.
const place = /* glsl */ `${EXACT} in vec2 vUv; out vec4 colour; uniform vec3 uAt, uSide, uUpward; uniform vec4 uSeen; uniform sampler2D uBehind; uniform float uQuick; ${light}${surface}
void main() {
  int i = int(gl_FragCoord.x);
  if (i > 0) { vec2 o = i == 1 ? vec2(-1.0, 0.0) : i == 2 ? vec2(1.0, 0.0) : i == 3 ? vec2(0.0, -1.0) : i == 4 ? vec2(0.0, 1.0) : vec2(0.0); colour = vec4(min(textureLod(uBehind, clamp(uSeen.xy + o * uSeen.zw, 0.03, 0.97), 5.0).rgb, 4.0), uQuick); return; }      // the colours that stand around him (engine/light.js, neighbours)
  float s = 0.0, o = 0.0;
  for (int k = 0; k < 9; k++) { vec3 p = uAt + uSide * (float(k % 3) - 1.0) * 0.9 + uUpward * (float(k / 3) - 1.0) * 0.9; s += sunAt(p); o += openness(p); }
  colour = vec4(s / 9.0, clamp(o / 9.0, 0.42, 1.25), 0.0, uQuick);
}`

/** The gold he carries runs round him; and wherever he flies, a little glitter falls from his ears. */
const gold = (shared) => {
  const g = new THREE.BufferGeometry(), n = GOLD.full + GLITTER; g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => (i % 3 ? Math.random() : i / 3)), 3))
  const uniforms = { ...shared, uLoad: { value: 0 }, uTall: { value: 600 }, uRush: { value: 0 }, uFull: { value: 0 } }
  const p = new THREE.Points(g, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */ `${EXACT} uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uLoad, uTime, uTall, uRush, uFull; in vec3 position; out vec4 vInk;
void main() {
  float k = position.x, r; vec3 p, c = vec3(1.0, 0.62, 0.16); float a;
  if (k < ${GOLD.full.toFixed(1)}) { float t = uTime * 1.5 + k * 2.399963, up = sin(uTime * 0.9 + k * 1.7); p = vec3(cos(t) * (0.62 + 0.10 * position.y), 0.10 + 0.34 * up, sin(t) * 0.62); r = 0.032 + 0.012 * position.z; a = step(k + 0.5, uLoad) * (5.0 + 4.0 * uFull + 2.0 * sin(uTime * 7.0 + k * 3.0)); }
  else { float t = fract(uTime * (0.42 + 0.3 * position.y) + position.z * 7.3), s = sign(position.y - 0.5); p = vec3(s * (0.34 + 0.55 * abs(position.y - 0.5)) + 0.12 * sin(uTime * 3.0 + k), 0.42 - 0.85 * t, -0.25 - t * (0.9 + 2.2 * uRush) - 0.2 * position.z); r = 0.014 * (1.0 - 0.6 * t); a = (1.0 - t) * smoothstep(0.0, 0.12, t) * (0.7 + 0.6 * sin(uTime * 19.0 + k * 5.0)) * 3.6; c = mix(c, vec3(1.0, 0.85, 0.6), position.z); }
  vec4 at = viewMatrix * modelMatrix * vec4(p, 1.0); vInk = vec4(c * max(a, 0.0), 1.0); gl_Position = projectionMatrix * at; gl_PointSize = clamp(r * uTall * projectionMatrix[1][1] / -at.z * 3.2, 1.0, 64.0);
}`,
    fragmentShader: /* glsl */ `${EXACT} in vec4 vInk; out vec4 colour; void main() { float d = length(gl_PointCoord - 0.5) * 2.0, k = max(1.0 - d, 0.0); colour = vec4(vInk.rgb * (smoothstep(0.34, 0.20, d) + 0.16 * k * k * k), 0.0); }`,
  })); p.frustumCulled = false; p.userData.casts = false; p.uniforms = uniforms; return p
}

// What the lens sees at 40 by 24 places of a part of the picture: where it is, from the eye.
const FEEL = [40, 24], feel = /* glsl */ `${EXACT} in vec2 vUv; out vec4 colour; uniform sampler2D uDepth; uniform mat4 uUnproject; uniform vec4 uPart; uniform vec3 uEye;
void main() { vec2 uv = uPart.xy + (vUv - 0.5) * uPart.zw; float d = texture(uDepth, uv).r; vec4 p = uUnproject * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); colour = vec4(p.xyz / p.w - uEye, d); }`
const UP = V(0, 1, 0)

export class Self {
  static async open(base, shared, stage) { return new Self(partsOf(await grab(`${base}hoppy.bin`)), shared, stage) }
  constructor(parts, forest, stage) {
    const own = this.own = sharedLight(), { renderer, quality } = stage, low = quality.detail < 0.6; this.low = low; this.renderer = renderer; this.forest = forest; PLACED.on = true; own.uFar.value = forest.uSunMap.value; own.uFarMatrix.value = forest.uSunMatrix.value
    this.scene = new THREE.Group(); this.mouth = V(0, -0.7, -3); this.beat = 0                 // scene: he has nothing among the things of the forest; mouth: where gold flies to, seen from the eye
    this.sun = new SunMap(low ? 512 : 1024); renderer.setRenderTarget(this.sun.target); renderer.clear(); renderer.setRenderTarget(null); own.uSunMap.value = this.sun.target.depthTexture; own.uSunMatrix.value = this.sun.matrix; own.uSun.value.copy(sun)
    this.probe = new Probe(renderer, own); this.bake()
    // the light: the sun as strong as in the forest, and the forest's own green shade
    own.uSunRgb.value.set(3.3, 2.45, 1.50); own.uSky.value.set(0.34, 0.40, 0.29); own.uHorizon.value.set(0.22, 0.24, 0.14); own.uFloor.value.set(0.09, 0.10, 0.05); own.uFillRgb.value.set(0.22, 0.20, 0.165)
    this.here = new THREE.WebGLRenderTarget(6, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); own.uPlace.value = this.here.texture; own.uPlaced.value = 1
    const three = new THREE.BufferGeometry(); three.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.asks = { ...forest, uAt: { value: V() }, uSide: { value: V() }, uUpward: { value: V() }, uQuick: { value: 1 }, uSeen: { value: new THREE.Vector4(0.5, 0.5, 0.2, 0.2) } }
    const ask = new THREE.Mesh(three, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.asks, transparent: true, depthTest: false, depthWrite: false, vertexShader: `${EXACT} in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`, fragmentShader: place })); ask.frustumCulled = false; this.ask = new THREE.Scene(); this.ask.add(ask)
    this.feels = { uDepth: { value: null }, uUnproject: { value: new THREE.Matrix4() }, uPart: { value: new THREE.Vector4(0.5, 0.5, 1, 1) }, uEye: { value: V() } }; const touch = new THREE.Mesh(three, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.feels, depthTest: false, depthWrite: false, vertexShader: ask.material.vertexShader, fragmentShader: feel })); touch.frustumCulled = false; this.touch = new THREE.Scene(); this.touch.add(touch)
    this.felt = renderer.extensions.has('EXT_color_buffer_float') ? new THREE.WebGLRenderTarget(...FEEL, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }) : null; this.read = new Float32Array(FEEL[0] * FEEL[1] * 4); this.perches = new Map(); this.perch = null; this.sit = 0; this.reading = false; this.wait = 0
    this.shades = { uHero: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 0.1)) }, uHeroOn: { value: 0 }, uHeroSun: { value: this.here.texture } }      // three balls that stand for him where he shades others

    const cast = CAST.hoppy; this.fig = figure(parts, own, { ...cast, fur: 0.023, many: low ? 10 : quality.detail < 0.9 ? 18 : 26, smooth: true }); PLACED.on = false; this.rabbit = new Rabbit(this.fig)
    this.inner = new THREE.Scene(); this.holder = new THREE.Group(); this.body = new THREE.Group(); this.body.add(this.fig.root); this.fig.root.position.y = -0.52; this.gold = gold(own); this.body.add(this.gold); this.holder.add(this.body); this.inner.add(this.holder)
    this.eye = new THREE.PerspectiveCamera(45, 1, 0.3, 40); this.inner.add(this.eye)
    this.target = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthTexture: new THREE.DepthTexture(8, 8, THREE.UnsignedIntType) }); this.fine = quality.detail < 0.9 ? 1 : 1.5      // fine: how much larger than the picture he is painted
    this.box = new THREE.Vector4(-1, -1, 1, 1); const g = new THREE.PlaneGeometry(1, 1); g.translate(0.5, 0.5, 0)
    this.sheet = new THREE.Mesh(g, new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, uniforms: { uFrom: { value: this.target.texture }, uBox: { value: this.box }, uShare: { value: 1 }, uOwn: { value: this.target.depthTexture }, uDepth: { value: null }, uHide: { value: 0 }, uFars: { value: new THREE.Vector4(0.3, 40, 0.4, 3000) } },
      vertexShader: `${EXACT} uniform vec4 uBox; in vec3 position; out vec2 vUv; void main() { vUv = position.xy; gl_Position = vec4(mix(uBox.xy, uBox.zw, position.xy), 0.0, 1.0); }`,
      fragmentShader: `${EXACT} in vec2 vUv; out vec4 colour; uniform sampler2D uFrom, uOwn, uDepth; uniform float uShare, uHide; uniform vec4 uFars;
float away(float d, vec2 r) { return r.x * r.y / (r.y - d * (r.y - r.x)); }
void main() {
  colour = texture(uFrom, vUv) * uShare;
  if (uHide > 0.0 && colour.a > 0.0) {      // a stamen or the rim of a petal may stand before him
    vec2 px = 1.0 / vec2(textureSize(uDepth, 0)), at = gl_FragCoord.xy * px, own = 2.0 / vec2(textureSize(uOwn, 0)); float mine = away(min(texture(uOwn, vUv).r, min(min(texture(uOwn, vUv + own).r, texture(uOwn, vUv - own).r), min(texture(uOwn, vUv + vec2(own.x, -own.y)).r, texture(uOwn, vUv + vec2(-own.x, own.y)).r))), uFars.xy), s = 0.0;
    for (int k = 0; k < 4; k++) s += smoothstep(0.03, 0.16, mine - away(texture(uDepth, at + (vec2(k & 1, k >> 1) - 0.5) * px).r, uFars.zw)); colour *= 1.0 - uHide * s * 0.25;
  }
}`,
    })); this.sheet.frustumCulled = false; this.front = new THREE.Scene(); this.front.add(this.sheet)
    // where he is, seen from the eye, and how he holds himself; all of it follows what it should be, a little late
    this.now = { x: 1.2, y: -0.7, z: -3.6, yaw: 0, pitch: 0, roll: 0, size: 1 }; this.turn = 0; this.lift = 0; this.spin = 0; this.joy = 0; this.hurt = 0; this.clock = 0; this.first = true
  }
  bake() { this.own.uMaps.value = surfaces(this.renderer, this.low ? 256 : 512) }
  /** A ball of the forest's light around him, photographed once for everything on him that shines. */
  photograph() {
    const ball = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(20, 48, 32), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, uniforms: { uAround: this.forest.uAround }, vertexShader: `${EXACT} uniform mat4 modelViewMatrix, projectionMatrix; in vec3 position; out vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: `${EXACT} uniform sampler2D uAround; in vec3 vWay; out vec4 colour; void main() { vec3 d = normalize(vWay); colour = vec4(textureLod(uAround, vec2(atan(d.z, d.x) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5), 0.0).rgb, 1.0); }` })); ball.add(m)
    this.probe.take(ball, V()); m.geometry.dispose(); m.material.dispose()
  }

  /** What he does, from what the rules say. */
  aim(story, stage) {
    const phase = document.documentElement.dataset.phase, tall = Math.tan((stage.camera.fov * Math.PI) / 360), wide = tall * stage.camera.aspect, slim = clamp((1.15 - stage.camera.aspect) / 0.5), { mode, bird } = story, at = (x, y, z, yaw, pitch, more) => ({ x, y, z, yaw, pitch, size: 1, mode: 'glide', ...more })
    // on the first page and on the last he stands in front of us: on the right, or in the upper half of an upright picture
    if (phase !== 'flying' && phase !== 'paused') { const far = lerp(2.9, 3.3, slim), won = phase === 'results'; return at(lerp(0.52, 0, slim) * wide * far, lerp(-0.10, won ? 0.62 : 0.42, slim) * tall * far, -far, lerp(-0.34, 0.12, slim), 0.04, { mode: won ? 'cheer' : 'glide', wave: !won, look: [0.05, 0.02], shown: won ? 'cheer' : 'menu' }) }
    const low = -0.56 * tall, side = story.stranger.faces ? 0.62 : 0
    if (mode === 'inside' || mode === 'leaves') return at(0, low * 4.4, -4.4, Math.PI + 0.35, 0.35)
    if (mode === 'sip' || mode === 'back') return at(-0.40 * wide * 4.0, -0.30 * tall * 4.0, -4.0, Math.PI * 0.62, 0.30, { arms: 0.5, nod: 0.12 })                // beside the flower, his face towards it
    if (mode === 'zip') { const k = clamp(bird.speed / 420); return at(0, low * 4.9 * (1 - 0.18 * k), -4.6 - 1.5 * k, Math.PI + 0.10, 0.75 + 0.55 * k, { v: 2, arms: 1.35 }) }
    if (mode === 'caught') return at(0, low * 0.5 * 4.6, -4.6, Math.PI + 0.9, -0.1, { mode: 'hurt', shake: 1 })
    if (mode === 'thrown') return at(0, low * 4.2, -4.2, Math.PI, 0.2, { mode: 'hurt' })
    if (mode === 'faint') return at(0, low * 2.3 * 4.6, -4.6, Math.PI + 0.7, -0.5, { mode: 'hurt' })
    if (mode === 'dives') return at(0, low * 0.35 * 9, -9, Math.PI, 1.0, { v: 2, arms: 1.35 })
    if (story.guide.blue) return at(-0.55 * wide * 4.6, low * 1.15 * 4.6, -4.6, Math.PI - 0.8, 0.2)
    return at(-side * wide * 4.4, low * 4.4, -4.4, Math.PI + 0.55, 0.62 + clamp(bird.speed / 60) * 0.22)
  }

  update(dt, story, events, stage) {
    const { camera } = stage, { now, own, rabbit } = this, calm = Boolean(story.calm), want = this.aim(story, stage), jump = this.first || (this.shown === undefined) !== (want.shown === undefined) && calm; this.first = false; this.shown = want.shown; this.clock += dt; own.uTime.value = this.clock; this.beat += dt * FLAPS * story.rate
    const quick = toward(jump ? 1e3 : story.mode === 'zip' ? 7 : 4.2, dt); for (const k of ['x', 'y', 'z', 'pitch', 'size']) now[k] = lerp(now[k], want[k], quick); now.yaw += Math.atan2(Math.sin(want.yaw - now.yaw), Math.cos(want.yaw - now.yaw)) * quick
    // when the eye turns he leans into the bend and is a moment late
    const e = camera.matrixWorld.elements, yaw = Math.atan2(-e[8], e[10]), pitch = Math.asin(clamp(-e[9], -1, 1)), by = Math.atan2(Math.sin(yaw - (this.yaw ?? yaw)), Math.cos(yaw - (this.yaw ?? yaw))) / Math.max(dt, 1e-3), up = (pitch - (this.pitch ?? pitch)) / Math.max(dt, 1e-3); this.yaw = yaw; this.pitch = pitch
    this.turn = lerp(this.turn, clamp(Math.abs(by) > 12 ? 0 : by, -3, 3), toward(7, dt)); this.lift = lerp(this.lift, clamp(Math.abs(up) > 12 ? 0 : up, -2, 2), toward(7, dt))
    for (const q of events) { if (q.name === 'rich' || q.name === 'enough' || (q.name === 'stranger' && q.what === 'caught')) { this.spin = calm ? 0 : 1; this.joy = 1.4 } if (q.name === 'sent') this.joy = Math.max(this.joy, 0.9); if (q.name === 'sip') rabbit.squash(0.9); if (q.name === 'lost') this.hurt = 0.7; if (q.name === 'zip') rabbit.squash(-1.4) }
    this.spin = Math.max(0, this.spin - dt / 0.75); this.joy = Math.max(0, this.joy - dt); this.hurt = Math.max(0, this.hurt - dt)
    const t = this.clock, sway = calm ? 0.25 : 1, s = 1 - this.spin, roll = this.spin ? (s * s * (3 - 2 * s)) * Math.PI * 2 : 0, shake = want.shake && !calm ? 0.05 * Math.sin(t * 38) : 0, ahead = want.shown ? 0 : 1
    this.body.position.set(now.x - this.turn * 0.16 * ahead + 0.018 * sway * Math.sin(t * 1.3) + shake, now.y + this.lift * 0.10 * ahead + 0.022 * sway * Math.sin(t * 2.1), now.z); this.body.scale.setScalar(now.size)
    this.body.rotation.set(0, 0, 0); this.body.rotateZ(-this.turn * 0.16 * ahead + roll); this.body.rotateY(now.yaw - this.turn * 0.10 * ahead); this.body.rotateX(now.pitch)
    this.settleOn(dt, story, stage, want); const sits = this.sit > 0.5
    rabbit.step(dt * (want.shown ? 1 : 0.35 + 0.65 * story.rate), { mode: this.hurt > 0 ? 'hurt' : sits ? 'sip' : want.mode, pace: 0, v: want.v ?? 1.2 * Math.sin(t * 2.1), flutter: want.mode === 'hurt' || sits ? 0 : 1, arms: sits ? undefined : this.joy > 0 ? 1.1 : want.arms, wave: want.wave, nod: sits ? 0.16 : (want.nod ?? 0) - now.pitch * 0.62, turn: want.shown ? 0 : -this.turn * 0.12 - (this.joy > 0 ? 0.35 : 0), look: want.look ?? [clamp(this.turn * 0.12, -0.3, 0.3), 0.05], happy: this.joy > 0 })
    const f = own.uFillRgb.value, stand = toward(3, dt), lamp = want.shown ? 1 : 0.36 - 0.04 * this.sit; f.x = lerp(f.x, 0.62 * lamp, stand); f.y = lerp(f.y, 0.57 * lamp, stand); f.z = lerp(f.z, 0.50 * lamp, stand)      // where he greets us there is a lamp beside the camera
    const wings = want.mode === 'glide' && !sits ? 1.22 : 1, { earUp, earDown } = this.fig.joints; for (const j of [earUp, earDown]) j.scale.setScalar(lerp(j.scale.x, wings, toward(6, dt)))      // in the air they are wings
    const k = Math.min(1, story.load / GOLD.full); this.gold.uniforms.uLoad.value = want.shown ? 0 : story.load; this.gold.uniforms.uFull.value = k >= 1 ? 1 : 0; this.gold.uniforms.uRush.value = story.mode === 'zip' ? 1 : 0
    this.mouth.copy(this.body.position).multiplyScalar(-3 / this.body.position.z)
    // the balls that stand for him where he takes light from others: his feet, his belly, his head
    const { uHero, uHeroOn } = this.shades; uHeroOn.value = this.sit; if (this.sit > 0) for (const [k, y, r] of [[0, -0.44, 0.20], [1, -0.20, 0.25], [2, 0.20, 0.30]]) { const p = V(0, y, 0).multiplyScalar(this.body.scale.x).applyQuaternion(this.body.quaternion).add(this.body.position).applyQuaternion(camera.quaternion).add(camera.position); uHero.value[k].set(p.x, p.y, p.z, r * this.body.scale.x) }
  }

  /** While we drink he sits on the flower. perch: a place on a petal and the way it faces, in the forest. */
  settleOn(dt, story, stage, want) {
    const at = story.mode === 'sip' && story.deep && story.visit, { camera } = stage, { body } = this
    if (at && this.on !== at.id) { this.on = at.id; this.perch = this.perches.get(at.id) ?? null; this.goal = at; this.wait = 0 }
    if (!at) { if (this.on && this.sit > 0.5) this.rabbit.squash(-1.2); this.on = null }
    const had = this.sit; this.sit = clamp(this.sit + (at && this.perch ? dt / 0.42 : -dt / 0.30)); if (had < 1 && this.sit === 1) this.rabbit.squash(-1.9)
    if (!this.sit || !this.perch) { this.sit = 0; return }
    const back = camera.quaternion.clone().invert(), p = this.perch, k = this.sit * this.sit * (3 - 2 * this.sit), size = p.size, n = p.n.clone().applyQuaternion(back), up = p.up.clone().applyQuaternion(back), face = p.face.clone().applyQuaternion(back)
    const goal = p.at.clone().sub(camera.position).applyQuaternion(back).addScaledVector(up, 0.50 * size).addScaledVector(n, 0.17 * size * (1 - Math.max(0, n.dot(up)))), turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(up, face), up, face))
    body.position.lerp(goal, k).addScaledVector(up, 0.30 * Math.sin(k * Math.PI)); body.quaternion.slerp(turn, k); body.scale.setScalar(lerp(body.scale.x, size, k))
  }

  /** Ask the depth of the picture just drawn: first where on this flower one could sit, then, as petals move in the air, where that place is now. */
  feelOut(renderer, camera, lens) {
    if (!this.on || !this.felt || this.reading || --this.wait > 0) return
    const { uDepth, uUnproject, uPart, uEye } = this.feels, seek = !this.perch, goal = this.goal; uDepth.value = lens.view.uDepth.value; uEye.value.copy(camera.position); uUnproject.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert()
    if (seek) uPart.value.set(0.5, 0.5, 1, 1); else { const q = this.perch.at.clone().project(camera); uPart.value.set(q.x * 0.5 + 0.5, q.y * 0.5 + 0.5, 0.03, 0.03) }
    const eye = camera.position.clone(), turn = camera.quaternion.clone(); renderer.setRenderTarget(this.felt); renderer.render(this.touch, this.eye); this.reading = true; this.wait = 5
    renderer.readRenderTargetPixelsAsync(this.felt, 0, 0, ...FEEL, this.read).then(() => { if (this.on !== goal.id) return; if (seek) { this.perch = choosePerch(this.read, eye, turn, V(...goal.mouth), camera); if (this.perch) this.perches.set(goal.id, this.perch); else this.wait = 30 } else follow(this.perch, this.read, eye) }, () => {}).finally(() => { this.reading = false })
  }

  /** Before the lens lays him over the picture. */
  paint(renderer, camera, lens) {
    const { w, h } = lens
    const { eye, holder, box, own } = this, p = this.body.position, f = 1 / Math.tan((camera.fov * Math.PI) / 360), r = 0.98 * Math.max(1, this.body.scale.x), aspect = w / h, cx = (p.x * f) / aspect / -p.z, cy = ((p.y + 0.10) * f) / -p.z, ry = (r * f) / (-p.z - 0.5), rx = ry / aspect
    // only the part of the picture that he is in; its size changes in steps, so that a moving hero does not cost a new target every time
    const snap = (v, n) => Math.round((v * 0.5 + 0.5) * n), x0 = clamp(snap(cx - rx, w), 0, w), x1 = clamp(snap(cx + rx, w), 0, w), y0 = clamp(snap(cy - ry, h), 0, h), y1 = clamp(snap(cy + ry, h), 0, h), W = x1 - x0, H = y1 - y0; this.sheet.visible = W > 4 && H > 4; if (!this.sheet.visible) return
    const tw = Math.ceil((W * this.fine) / 64) * 64, th = Math.ceil((H * this.fine) / 64) * 64; if (this.target.width < tw || this.target.height < th || this.target.width > tw * 2 || this.target.height > th * 2) this.target.setSize(tw, th)
    box.set((x0 / w) * 2 - 1, (y0 / h) * 2 - 1, (x1 / w) * 2 - 1, (y1 / h) * 2 - 1); eye.quaternion.copy(camera.quaternion); holder.quaternion.copy(camera.quaternion); eye.fov = camera.fov; eye.aspect = aspect; eye.setViewOffset(w, h, x0, h - y1, W, H); eye.updateProjectionMatrix()
    this.inner.updateMatrixWorld(true); const middle = p.clone().applyQuaternion(camera.quaternion); own.uFill.value.set(0.25, 0.45, 1).normalize().applyQuaternion(camera.quaternion); this.gold.uniforms.uTall.value = this.target.height * 0.5
    const { uAt, uSide, uUpward, uQuick } = this.asks; uSide.value.set(1, 0, 0).applyQuaternion(camera.quaternion); uUpward.value.set(0, 1, 0).applyQuaternion(camera.quaternion); uAt.value.copy(middle).add(camera.position); uQuick.value = this.asked ? 0.16 : 1; this.asked = true; this.asks.uSeen.value.set(cx * 0.5 + 0.5, cy * 0.5 + 0.5, rx * 0.42, ry * 0.42); own.uFarEye.value.copy(camera.position); own.uSideward.value.copy(uSide.value); own.uUpward.value.copy(uUpward.value)
    const s = this.sheet.material.uniforms; s.uHide.value = this.sit; s.uDepth.value = lens.view.uDepth.value; s.uFars.value.set(eye.near, eye.far, camera.near, camera.far); this.feelOut(renderer, camera, lens)
    renderer.setRenderTarget(this.here); renderer.render(this.ask, eye); this.sun.aim(sun, middle, 1.15); this.sun.draw(renderer, this.inner)
    renderer.setRenderTarget(this.target); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(this.inner, eye); eye.clearViewOffset()
  }

  /** His own face as the big drop shows it, painted once (drops.js bends it). Also after the graphics chip was away. */
  async settle(stage) {
    const { renderer, shared } = stage, { own, body, holder, fig } = this; if (this.settled) this.bake(); this.settled = true; this.asked = false; this.photograph()
    const target = this.portrait ??= new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, samples: 4 }), camera = new THREE.PerspectiveCamera(31, 1, 0.5, 20), was = [body.position.clone(), body.quaternion.clone(), body.scale.clone(), holder.quaternion.clone()], fill = own.uFillRgb.value.clone(), sunRgb = own.uSunRgb.value.clone()
    holder.quaternion.identity(); body.position.set(0, 0.52, 0); body.rotation.set(0, 0.12, 0); body.scale.setScalar(1); this.gold.visible = false; camera.position.set(0.02, 0.53, 2.25); camera.updateMatrixWorld(); this.inner.updateMatrixWorld(true)
    own.uPlaced.value = 0; own.uFill.value.set(-0.3, 0.5, 1).normalize(); own.uFillRgb.value.set(1.0, 0.92, 0.8); own.uSunRgb.value.multiplyScalar(0.3); this.sun.aim(sun, body.position, 1.15); this.sun.draw(renderer, this.inner)
    renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(this.inner, camera); renderer.setRenderTarget(null)
    shared.uEyes.value.set(...fig.balls.flatMap((b) => { const e = b.getWorldPosition(V()).add(V(-0.02, 0.03, 0.07)).project(camera); return [e.x * 0.5 + 0.5, e.y * 0.5 + 0.5] })); shared.uPortrait.value = target.texture
    own.uPlaced.value = 1; own.uFillRgb.value.copy(fill); own.uSunRgb.value.copy(sunRgb); this.gold.visible = true; body.position.copy(was[0]); body.quaternion.copy(was[1]); body.scale.copy(was[2]); holder.quaternion.copy(was[3])
  }
  /** Beside the film there is nobody but the camera. */
  film() { this.sheet.visible = false; this.away = true }
}

/** The best place to sit in what the lens saw: a petal that faces up, on the left of the picture, with nothing thin about it. */
function choosePerch(read, eye, turn, mouth, { fov, aspect }) {
  const ahead = V(0, 0, -1).applyQuaternion(turn), tall = Math.tan((fov * Math.PI) / 360)
  // how much of a body this large, standing there, one would see
  const seen = (foot, up, n, size) => { let s = 0; for (const [y, x] of [[0.2, 0], [0.4, 0.15], [0.4, -0.15], [0.65, 0], [0.65, 0.2], [0.65, -0.2], [0.8, 0], [0.8, 0.2], [0.8, -0.2], [0.95, 0], [0.95, 0.2], [0.95, -0.2], [1.2, -0.1], [1.42, -0.1], [1.5, 0]]) { const q = foot.clone().addScaledVector(up, y * size).addScaledVector(right, x * size).addScaledVector(n, 0.17 * size), z = q.dot(ahead), i = Math.floor((q.dot(right) / (z * tall * aspect) * 0.5 + 0.5) * w), j = Math.floor((q.dot(above) / (z * tall) * 0.5 + 0.5) * h); if (i < 0 || j < 0 || i >= w || j >= h) continue; const face = y > 0.6 && y < 1; if ((face ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0]]).every(([u, v]) => at(Math.min(w - 1, Math.max(0, i + u)), Math.min(h - 1, Math.max(0, j + v))).dot(ahead) > z - 0.12)) s += face ? 2 : 1 } return s / 24 }
  const [w, h] = FEEL, right = V(1, 0, 0).applyQuaternion(turn), above = V(0, 1, 0).applyQuaternion(turn), level = Math.max(0, above.y), up = above.clone().multiplyScalar(1 - level).addScaledVector(UP, level).normalize(), at = (i, j) => { const k = (j * w + i) * 4; return V(read[k], read[k + 1], read[k + 2]) }; let best = null, most = -2.6
  for (let j = 2; j < h - 6; j++) for (let i = 2; i < w - 2; i++) {
    const p = at(i, j), far = p.length(), x = ((i + 0.5) / w) * 2 - 1, y = ((j + 0.5) / h) * 2 - 1; if (far < 2.4 || far > 15 || x > 0.35 || x < -0.85 || y > 0.35 || p.clone().add(eye).distanceTo(mouth) > 13) continue
    const a = at(i + 1, j).sub(at(i - 1, j)), b = at(i, j + 1).sub(at(i, j - 1)), wide = far * 0.16; if (a.length() > wide * 1.6 || b.length() > wide * 1.6) continue
    if ([[2, 0], [-2, 0], [0, 2], [0, -2]].some(([u, v]) => at(i + u, j + v).distanceTo(p) > wide * 2.2)) continue      // the edge of something, or a thread
    const n = a.cross(b).normalize(); if (n.dot(p) > 0) n.negate(); if (n.dot(up) < 0.38) continue      // too steep to sit on: at such a flower he stays in the air
    const good = 1.3 * n.dot(up) - 0.9 * Math.abs(x + 0.36) - 0.8 * Math.abs(y + 0.22) - 0.06 * Math.abs(far - 4.4); if (good < most) continue
    const stand = up.clone().addScaledVector(n, 0.45).normalize(), size = clamp(far / 4.1, 0.95, 2.6), all = good - 5 * (1 - seen(p, stand, n, size)); if (all > most) { most = all; best = { p, n, stand, size } }
  }
  if (!best) return null
  const { p, n, stand, size } = best, flat = (v) => v.addScaledVector(stand, -v.dot(stand)).normalize(), place = p.clone().add(eye), face = flat(mouth.clone().sub(place)).multiplyScalar(0.7).addScaledVector(flat(p.clone().negate()), 1.2)      // a little to the nectar, mostly to us
  if (flat(face.clone()).dot(flat(p.clone().negate())) < 0.7) face.copy(flat(right.clone()).multiplyScalar(0.6)).addScaledVector(flat(p.clone().negate()), 0.9)
  return { at: place, n, up: stand, face: flat(face), size }
}
/** The petal has moved a little: the middle of what lies under him now, as long as it is still the petal. */
function follow(perch, read, eye) {
  const far = []; for (let k = 0; k < read.length; k += 4) far.push(Math.hypot(read[k], read[k + 1], read[k + 2])); far.sort((a, b) => a - b)
  const way = perch.at.clone().sub(eye), now = far[far.length >> 1] - way.length(); if (Math.abs(now) < 0.7) perch.at.addScaledVector(way.normalize(), now * 0.35)
}
