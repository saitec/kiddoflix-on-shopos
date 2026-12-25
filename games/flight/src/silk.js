// The web: threads as thin as they are, never thinner than a pixel but fainter instead, and dew on every one of them. It shows when the sun runs along it.
import * as THREE from 'three'
import { assemble, loadModels } from './models.js'
import { PLAIN, skin } from './skin.js'
import { droplets, late, lateUniforms } from './water.js'

// How it moves: a wave runs out from its middle; where we hang in it, it is drawn along with us, and tears there.
const moves = /* glsl */ `
uniform vec4 uHeld; uniform vec3 uPull; uniform float uShake, uTorn, uWorld;       // where we hang in it (and how far it gives), which way
vec3 swing(vec3 p) {
  float r = length(p), d = distance(p, uHeld.xyz), near = exp(-d * d / 30.0);
  p.z += uShake * 0.9 * sin(r * 0.8 - uWorld * 24.0) * exp(-r * 0.045) + 0.10 * sin(uWorld * 1.3 + p.x * 0.15) * exp(-r * 0.04);
  return p + uPull * uHeld.w * near + vec3(0.4 * sin(p.y * 1.7), -1.0, 1.2 * sin(p.x * 2.3)) * uTorn * 2.6 * exp(-(d - 5.5) * (d - 5.5) / 9.0);
}
float hole(vec3 p) { return 1.0 - uTorn * smoothstep(7.0, 5.0, distance(p, uHeld.xyz) + 0.9 * sin(p.x * 5.1) * sin(p.y * 4.3)); }`

const THREAD = {
  vertexHead: `uniform float uPixel, uFocus, uOpening, uFocal; uniform vec3 cameraPosition; in vec4 aAlong; out vec3 vAlong; out float vShare; ${moves}`,
  vertex: /* glsl */ `
  vec3 way = normalize(mat3(modelMatrix) * aAlong.xyz), here = (modelMatrix * vec4(swing(vHere) / uExtent, 1.0)).xyz, to = normalize(cameraPosition - here);
  float far = distance(cameraPosition, here), thick = aData.y * 0.01, wide = length(vec3(thick, 0.62 * uPixel * far, 0.4 * uFocal * uOpening * abs(1.0 / uFocus - 1.0 / far) * uPixel * far));
  at = vec4(here + normalize(cross(way, to)) * (aData.x * 2.0 - 1.0) * wide, 1.0); vAlong = way; vShare = thick / wide * hole(vHere);`,
  fragment: /* glsl */ `
in vec3 vAlong; in float vShare; uniform vec2 uScreen; uniform mat4 viewMatrix; ${late}
void main() {
  float free = open(vAt); if (free < 0.01) discard;
  vec3 v = normalize(cameraPosition - vAt), way = normalize(vAlong), h = normalize(v + SUN); float sun = sunAt(vAt), k = dot(way, h), a = free * vShare * (0.35 + 0.65 * (1.0 - abs(vData.x * 2.0 - 1.0))) * 1.6;
  if (a < 0.02) discard;
  vec3 lit = vec3(0.68, 0.72, 0.64) * (skyOn(vec3(0.0, 1.0, 0.0)) * openness(vAt) + SUN_RGB * SUN_E * 0.34 * sun) / PI;
  colour = vec4(lit + SUN_RGB * 1.9 * exp(-60.0 * k * k) * max(sun, 0.05) + around(-v, 0.5) * 0.3, min(a, 1.0));
}`,
}

export class Silk {
  static async open(base, places, shared, stage) { return new Silk((await loadModels(base, ['web'])).web, places.heroes.web, shared, stage.lens) }

  constructor(model, { at, turn }, shared, lens) {
    this.scene = new THREE.Scene(); lens.fine ??= new THREE.Scene(); this.casts = true
    const u = (value) => ({ value }), own = this.own = { uHeld: u(new THREE.Vector4(0, 0, 0, 0)), uPull: u(new THREE.Vector3()), uShake: u(0), uTorn: u(0) }, dew = model.geos.find((g) => g.look === 'dew')
    const bough = assemble(model, (look, geo) => (look === 'bough' ? skin(shared, PLAIN, geo, null, { keep: [0, 0, 0], wet: 0.3 }) : null)), web = assemble(model, (look, geo) => (look === 'silk' ? skin(shared, THREAD, geo, null, { transparent: true, depthTest: false, depthWrite: false, defines: { LATE: '' }, uniforms: { ...lateUniforms(lens), ...own } }) : null))
    const P = dew.attributes.position, D = dew.attributes.aData, all = new Float32Array(dew.n * 4)
    for (let i = 0; i < dew.n; i++) all.set([P.getX(i) * dew.extent, P.getY(i) * dew.extent, P.getZ(i) * dew.extent, D.getX(i) * 0.1], i * 4)
    this.web = web.root; this.dew = droplets(shared, lens, all, { start: `uniform mat4 modelMatrix; ${moves}`, move: 'r *= step(0.5, hole(c)); c = (modelMatrix * vec4(swing(c), 1.0)).xyz;', uniforms: own, order: 4, glint: [42, 34, 5] })
    this.web.add(this.dew)
    for (const q of [bough.root, web.root]) { q.position.fromArray(at); q.quaternion.fromArray(turn); q.updateMatrixWorld(true) }
    this.scene.add(bough.root); lens.fine.add(web.root); this.middle = new THREE.Vector3(...at); this.back = web.root.matrixWorld.clone().invert()
  }

  update(dt, story, events, { camera }) {
    const { web } = story, { uHeld, uPull, uShake, uTorn } = this.own, near = camera.position.distanceTo(this.middle)
    this.web.visible = near < 320
    if (!this.web.visible) return
    if (web.stuck && web.stuck !== this.stuck) { this.stuck = web.stuck; const p = new THREE.Vector3(...web.stuck).applyMatrix4(this.back); uHeld.value.set(p.x, p.y, p.z, 0) }
    if (web.caught > 0) {                                     // it gives as we pull, and we pull three times
      uPull.value.set(0, 0, -1).applyQuaternion(camera.quaternion).transformDirection(this.back); const t = web.holds - web.caught; uHeld.value.w = 2.5 + 0.7 * Math.sin(t * 11) * Math.min(1, t * 4)
    } else uHeld.value.w *= Math.exp(-dt * 9)
    uShake.value = web.shake; uTorn.value = web.torn ? Math.min(1, uTorn.value + dt * 4) : 0
    if (!web.torn && web.caught === 0) this.stuck = null
  }
  film() { this.web.visible = true }
}
