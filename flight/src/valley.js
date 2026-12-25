// What opens behind the last leaves: the film's valley as a picture far away, a meadow in front of it, and at the other end of the way the green behind the first flower.
import * as THREE from 'three'
import { EXACT, backdrop, hash } from './glsl.js'
import { TAU, facing, lerp, seeded } from './maths.js'
import { loadMap } from './models.js'
import { meadow } from './meadow.js'
import { deep, floor } from './floor.js'

const PLATE = { at: [-498.1, 2521.9, -15903.1], right: [0.9994, -0.001, -0.0338], up: [0.0024, 0.9991, 0.0416], size: [22500, 8906.2] }

/** The film never looks back. Here the forest goes on behind the first flower. */
function green() {
  const r = seeded(8), all = [], pick = (a) => a[Math.floor(r() * a.length)], put = (kit, at, yaw, pitch, scale, sway = 0.008) => all.push({ kit, at, turn: facing(yaw, pitch, lerp(-0.5, 0.5, r())), scale, sway })
  for (let i = 0; i < 6; i++) put(pick(['foliage_trunk_0', 'foliage_trunk_1', 'foliage_trunk_2']), [lerp(-210, 210, (i + 0.5) / 6) + lerp(-20, 20, r()), -141, lerp(135, 250, r())], r() * TAU, Math.PI / 2, lerp(0.7, 1.05, r()), 0)
  for (let i = 0; i < 300; i++) {
    const a = lerp(-1.75, 1.75, r()), far = lerp(95, 230, r() ** 0.7), x = far * Math.sin(a), z = 34 + far * Math.cos(a), y = lerp(-110, 150, r()), low = y < -40
    if (z < 55 && Math.abs(x) < 95) continue
    const yaw = Math.PI - a + Math.PI + lerp(-1.1, 1.1, r()), k = r()
    if (low) put(pick(['foliage_paddle_0', 'foliage_paddle_2', 'foliage_paddle_4', 'foliage_undergrowth_0', 'foliage_undergrowth_2', 'foliage_fern_0', 'foliage_fern_1', 'foliage_split_0']), [x, y - 30, z], r() * TAU, lerp(0.6, 1.35, r()), lerp(0.9, 1.4, r()))
    else if (k < 0.52) put(pick(['foliage_sprig_0', 'foliage_sprig_2', 'foliage_sprig_3', 'foliage_sprig_4']), [x, y, z], yaw, lerp(-0.7, 0.8, r()), lerp(1.0, 1.9, r()), 0.014)
    else if (k < 0.76) put(pick(['foliage_glossy_0', 'foliage_glossy_1', 'foliage_glossy_3', 'foliage_glossy_5']), [x, y, z], yaw, lerp(-0.9, 0.3, r()), lerp(1.0, 1.9, r()), 0.014)
    else if (k < 0.88) put(pick(['foliage_split_0', 'foliage_split_2', 'foliage_split_1']), [x, y, z], yaw, lerp(-0.5, 0.5, r()), lerp(0.9, 1.5, r()), 0.01)
    else if (k < 0.93) put(pick(['foliage_vine_0', 'foliage_vine_1', 'foliage_vine_3']), [x, 190, z], r() * TAU, -Math.PI / 2, lerp(0.8, 1.4, r()), 0.01)
    else put(pick(['trumpet_kit_open', 'trumpet_kit_half']), [x, y, z], r() * TAU, 0, 1, 0.012)
  }
  return all
}

/** At both sides of the end of the way the forest reaches forward to us, beyond the edges of the film's picture. */
function walls() {
  const r = seeded(21), all = [], pick = (a) => a[Math.floor(r() * a.length)]
  for (const s of [-1, 1]) for (let i = 0; i < 52; i++) {
    const far = lerp(-50, 235, r()), x = 4 + s * (178 + 78 * r() ** 0.8 + 0.12 * Math.max(0, far)), y = lerp(-78, 105, r()), k = r(), low = y < -30, kit = low ? pick(['foliage_fern_0', 'foliage_fern_1', 'foliage_undergrowth_0', 'foliage_undergrowth_2', 'foliage_paddle_0', 'foliage_paddle_2']) : k < 0.6 ? pick(['foliage_sprig_0', 'foliage_sprig_2', 'foliage_sprig_3', 'foliage_sprig_4']) : pick(['foliage_glossy_0', 'foliage_glossy_1', 'foliage_glossy_3', 'foliage_split_0'])
    all.push({ kit, at: [x, low ? y - 20 : y, -1002 - far], turn: facing(low ? r() * TAU : -s * 1.57 + lerp(-0.9, 0.9, r()), low ? lerp(0.7, 1.3, r()) : lerp(-0.5, 0.6, r()), lerp(-0.5, 0.5, r())), scale: lerp(0.9, 1.5, r()), sway: 0.012, quiet: 1 })
  }
  return all
}

const PICTURE = {
  vertexShader: /* glsl */ `${EXACT} uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; in vec3 position; out vec3 vWay;
void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position * 2250.0, 1.0); }`,
  fragmentShader: /* glsl */ `${EXACT} uniform sampler2D uPlate; uniform vec3 cameraPosition; uniform float uDoor; in vec3 vWay; out vec4 colour;
const vec3 SUN = vec3(-0.467894, 0.469472, -0.748785), C = vec3(${PLATE.at.join(', ')}), R = vec3(${PLATE.right.join(', ')}), U = vec3(${PLATE.up.join(', ')}); const vec2 SIZE = vec2(${PLATE.size.join(', ')});
${backdrop}
${hash}
void main() {
  vec3 d = normalize(vWay), N = cross(R, U), to = C - cameraPosition; float deep = -dot(to, N); vec2 mid = vec2(dot(to, R), dot(to, U)) / deep, half_ = SIZE / deep * 0.5;
  vec3 q = vec3(dot(d, R), dot(d, U), -dot(d, N)); float a = atan(q.x, q.z), most = atan(q.x > 0.0 ? mid.x + half_.x : half_.x - mid.x), b = min(abs(a), most);
  // beside the picture it goes on, mirrored and in more and more haze; above it is cloud, below it green
  float tx = sign(a) * (tan(b) + (abs(a) - b) / (cos(most) * cos(most))), ty = q.y / max(length(q.xz) * cos(b), 0.05); vec2 uv = (vec2(tx, ty) - mid) / (2.0 * half_) + 0.5;
  float out_ = max(uv.y - 1.0, 0.0), under = max(-uv.y, 0.0), beside = max(abs(a) - most, 0.0); vec2 at = 1.0 - abs(mod(vec2(uv.x, uv.y < 0.0 ? -uv.y * 0.6 : 1.0 - abs(uv.y - 1.0) * (uv.y > 1.0 ? 0.35 : 1.0)), 2.0) - 1.0);
  vec3 c = exp2(12.0 * (textureLod(uPlate, vec2(at.x, 1.0 - at.y), min(out_ * 5.0 + beside * 3.0 + under * 4.0, 6.0) + 0.0).rgb + (hash(gl_FragCoord.xy) - 0.5) / 255.0) - 9.0);
  vec3 sky = vec3(0.60, 0.60, 0.54); c = mix(c, sky, smoothstep(0.0, 1.6, out_) * 0.7); c = mix(c, vec3(0.030, 0.045, 0.010), smoothstep(0.0, 0.22, under)); c = mix(c, vec3(0.34, 0.33, 0.24), smoothstep(0.0, 1.1, beside) * 0.55);
  float r = degrees(acos(clamp(dot(d, SUN), -1.0, 1.0))); c += vec3(1.0, 0.78, 0.46) * (0.9 * exp(-r / 5.0));
  float back = smoothstep(1.25, 1.75, abs(a)); colour = vec4(mix(behind(d), mix(c, behind(d), back), uDoor), gl_FragCoord.w);
}`,
}

export class Valley {
  static plants = [...green(), ...walls()]
  static async open(base, places, shared, stage) { return new Valley(await loadMap(base + 'valley.jpg', ['mirror', 'mirror']), places, shared, stage.quality) }

  constructor(plate, places, shared, quality) {
    this.scene = new THREE.Scene()
    this.picture = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, uniforms: { uPlate: { value: plate }, uDoor: shared.uDoor }, ...PICTURE }))
    this.picture.frustumCulled = false; this.picture.renderOrder = 9
    this.slices = meadow(shared, quality.detail, quality.detail > 0.6); this.view = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.open = new THREE.Group(); this.open.add(this.picture, ...this.slices); this.open.visible = false; this.scene.add(this.open, floor(shared, places.path), deep(shared))
  }
  /** Only the slices of the meadow that we look at are drawn: hidden is what lies outside one side of the view with all its corners. */
  look(camera) { this.view.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); for (const m of this.slices) m.visible = !this.view.planes.some((p) => m.userData.hull.every((q) => p.distanceToPoint(q) < -4)) }
  update(dt, story, events, stage) { if ((this.open.visible = story.door > 0)) this.look(stage.camera) }
  film(k, f, stage) { if ((this.open.visible = k > 418 && k < 474)) this.look(stage.camera) }
}
