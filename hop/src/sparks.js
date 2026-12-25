// Small things in the air: dust under his feet, glitter from a star, confetti, and the motes that hang in every beam of light. One cloud of points that is used again and again. And the soap bubbles.
import * as THREE from '../engine/three.js'
import { EXACT, light, noise } from '../engine/light.js'
import { TAU } from '../engine/maths.js'

const N = 1500, MOTES = 520, NEAR = 26, DRIFT = 90,      // of the motes the first are close to the glass and out of focus, the next are leaves, petals or paper on the wind
  rnd = () => Math.random() * 2 - 1
export class Sparks {
  constructor(shared) {
    this.at = new Float32Array(N * 3); this.hue = new Float32Array(N * 4); this.big = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.life = new Float32Array(N).fill(0); this.full = new Float32Array(N).fill(1); this.fall = new Float32Array(N); this.next = MOTES; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.at, 3)); g.setAttribute('hue', new THREE.BufferAttribute(this.hue, 4)); g.setAttribute('big', new THREE.BufferAttribute(this.big, 3))
    for (let i = 0; i < MOTES; i++) { this.at.set([rnd() * 12, Math.random() * 6, rnd() * 5], i * 3); this.hue.set([1, 0.88, 0.6, 0.5], i * 4); this.big.set([0.012 + 0.018 * Math.random(), 0, Math.random() * 6], i * 3) }
    this.air('school')
    this.points = new THREE.Points(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, uniforms: { ...shared, uTall: { value: 720 } },
      vertexShader: `${EXACT} uniform mat4 viewMatrix, projectionMatrix; uniform float uTall; in vec3 position, big; in vec4 hue; out vec4 vHue; out vec2 vKind; out vec3 vAt; void main() { vHue = hue; vKind = big.yz; vAt = position; vec4 p = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = clamp(big.x * 2.0 * projectionMatrix[1][1] * uTall * 0.5 / -p.z, 0.0, 90.0); if (hue.a <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: /* glsl */ `${EXACT} in vec4 vHue; in vec2 vKind; in vec3 vAt; out vec4 colour; ${light()}
void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float a; vec3 c = vHue.rgb; int k = int(vKind.x + 0.5); float r = length(p);
  if (k == 0) { a = smoothstep(1.0, 0.2, r); c *= 0.25 + 1.3 * sunAt(vAt); }                             // a mote
  else if (k == 1) { a = smoothstep(1.0, 0.1, r) * 0.45; c *= uSunRgb * 0.28 * sunAt(vAt) + skyOn(vec3(0.0, 1.0, 0.0)) * 0.7; }      // dust
  else if (k == 2) { float t = atan(p.y, p.x) + vKind.y; a = smoothstep(1.0, 0.75, r / (0.55 + 0.45 * pow(abs(cos(t * 2.5)), 1.5))); c *= 2.6; }      // a small star
  else if (k == 3) { float t = vKind.y; mat2 m = mat2(cos(t), sin(t), -sin(t), cos(t)); p = m * p; p.y /= 0.25 + 0.75 * abs(sin(t * 1.7)); a = step(max(abs(p.x), abs(p.y)), 0.7); c *= 0.8 + 0.6 * abs(cos(t * 1.7)); }      // paper
  else if (k == 5) { float t = vKind.y; mat2 m = mat2(cos(t), sin(t), -sin(t), cos(t)); p = m * p; p.x /= 0.25 + 0.75 * abs(sin(t * 1.3)); float w = 0.52 * (1.0 - p.y * p.y) * (1.0 + 0.35 * p.y); a = smoothstep(w, w - 0.12, abs(p.x)); float s = sunAt(vAt); c = c * c * (uSunRgb * s * (0.35 + 0.5 * abs(cos(t * 1.3))) + skyOn(vec3(0.0, 1.0, 0.0)) * 0.7) * (0.8 + 0.3 * smoothstep(0.0, 0.1, abs(p.x))) + uSunRgb * s * 0.05 * pow(abs(cos(t * 1.3 + 0.6)), 24.0); }      // a petal or a leaf that turns, and shines when it faces the light
  else if (k == 6) { a = smoothstep(1.0, 0.86, r) * (0.55 + 0.45 * smoothstep(0.55, 0.92, r)); c *= 0.5 + 1.2 * sunAt(vAt); }      // a mote right before the glass: a pale disc
  else { a = smoothstep(1.0, 0.8, r) * (0.25 + 0.75 * smoothstep(0.5, 0.95, r)); c *= 1.2; }                 // a drop
  a *= vHue.a; if (a < 0.01) discard; colour = vec4(c, a); }` })); this.points.frustumCulled = false; this.points.userData.casts = false; this.points.renderOrder = 5
  }
  /** What hangs in the air of a set. */
  air(kind) {
    const drift = { field: [[1, 0.42, 0.62], [1, 0.62, 0.75], [0.55, 0.72, 0.16], [0.95, 0.66, 0.14]], school: [[0.42, 0.62, 0.14], [0.95, 0.62, 0.12], [0.85, 0.36, 0.10]], stage: [[1, 0.72, 0.12], [0.95, 0.20, 0.36], [0.10, 0.48, 0.95], [0.10, 0.72, 0.66]] }[kind], n = { field: DRIFT, school: 22, stage: 54 }[kind]
    for (let i = 0; i < MOTES; i++) {
      const near = i < NEAR, leaf = !near && i < NEAR + DRIFT
      this.hue.set(near ? [1, 0.80, 0.48, 0.10] : leaf ? [...drift[i % drift.length], i - NEAR < n ? 1 : 0] : [1, 0.86, 0.58, 0.55], i * 4); this.big.set([near ? 0.05 + 0.07 * Math.random() : leaf ? 0.055 + 0.035 * Math.random() : 0.010 + 0.022 * Math.random() ** 2, near ? 6 : leaf ? 5 : 0, Math.random() * 6], i * 3)
    }
  }
  one(p, v, hue, size, kind, life, fall) { const i = this.next; this.next = i + 1 >= N ? MOTES : i + 1; this.at.set([p.x, p.y, p.z], i * 3); this.v.set(v, i * 3); this.hue.set([...hue, 1], i * 4); this.big.set([size, kind, Math.random() * TAU], i * 3); this.life[i] = this.full[i] = life; this.fall[i] = fall }
  dust(p, n) { for (let i = 0; i < n; i++) this.one({ x: p.x + rnd() * 0.2, y: p.y + 0.06, z: p.z + rnd() * 0.2 }, [rnd() * 1.1, 0.3 + Math.random() * 0.6, rnd() * 0.8], [0.92, 0.74, 0.56], 0.16 + 0.14 * Math.random(), 1, 0.7, -0.4) }
  puff(p, n) { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; this.one({ x: p.x, y: p.y + 0.1, z: p.z }, [Math.cos(a) * 1.8, -0.4, Math.sin(a) * 1.2], [1, 0.97, 0.92], 0.12, 1, 0.45, 0) } }
  glitter(p, n) { for (let i = 0; i < n; i++) this.one(p, [rnd() * 2.4, rnd() * 2.4 + 1, rnd() * 1.4], [1, 0.72, 0.16], 0.05 + 0.05 * Math.random(), 2, 0.55 + 0.3 * Math.random(), 4) }
  stars(p, n) { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; this.one({ x: p.x + Math.cos(a) * 0.4, y: p.y + 1.25, z: p.z + Math.sin(a) * 0.4 }, [Math.cos(a) * 1.4, 1.4, Math.sin(a) * 1.4], [1, 0.85, 0.35], 0.10, 2, 0.8, 3) } }
  drops(p, n) { for (let i = 0; i < n; i++) { const a = i * 2.4, y = rnd(), h = Math.sqrt(1 - y * y), d = [Math.cos(a) * h, y, Math.sin(a) * h]; this.one({ x: p.x + d[0] * 0.55, y: p.y + d[1] * 0.55, z: p.z + d[2] * 0.55 }, d.map((v) => v * 1.7), [0.75, 0.92, 1], 0.045, 4, 0.5, 5) } }
  confetti(p, n) { const hues = [[0.95, 0.16, 0.3], [0.09, 0.42, 0.95], [1, 0.72, 0.1], [0.3, 0.72, 0.2], [0.5, 0.25, 0.85], [0.04, 0.72, 0.68]]; for (let i = 0; i < n; i++) this.one({ x: p.x + rnd() * 3, y: p.y + 2.6 + Math.random() * 2.2, z: p.z + rnd() * 2 }, [rnd() * 1.6, 1.5 + Math.random() * 2, rnd() * 1.2], hues[i % 6], 0.075, 3, 3 + Math.random() * 1.5, 2.2) }
  step(dt, t, camera, tall) {
    const { at, v, hue, life, full, fall, big } = this, c = camera.position; this.points.material.uniforms.uTall.value = tall; const f = camera.getWorldDirection(new THREE.Vector3()); c.x += 0; const mid = [c.x + f.x * 10, 3, c.z + f.z * 10]
    for (let i = 0; i < MOTES; i++) {
      const near = i < NEAR, leaf = !near && i < NEAR + DRIFT, w = leaf ? 1 : 0; at[i * 3] += dt * (0.10 * Math.sin(t * 0.3 + i) + w * (-0.55 + 0.35 * Math.sin(t * 0.9 + i))); at[i * 3 + 1] += dt * (0.07 * Math.sin(t * 0.4 + i * 1.7) - w * (0.34 + 0.16 * Math.sin(t * 1.7 + i * 2.1))); if (leaf) big[i * 3 + 2] += dt * (1.1 + 0.9 * Math.sin(i))
      const half = near ? [1.7, 1.3, 0.7] : [11, 3.5, 6], m = near ? [c.x + f.x * 2.6, c.y + f.y * 2.6, c.z + f.z * 2.6] : mid; for (let k = 0; k < 3; k++) { const d = at[i * 3 + k] - m[k]; if (Math.abs(d) > half[k]) at[i * 3 + k] -= 2 * half[k] * Math.round(d / (2 * half[k])) }
    }
    for (let i = MOTES; i < N; i++) { if (life[i] <= 0) { hue[i * 4 + 3] = 0; continue } life[i] -= dt; const u = Math.max(0, life[i] / full[i]), kind = big[i * 3 + 1], drag = Math.exp(-dt * (kind === 3 ? 1.8 : 2.4)); v[i * 3 + 1] -= fall[i] * dt; for (let k = 0; k < 3; k++) { v[i * 3 + k] *= drag; at[i * 3 + k] += v[i * 3 + k] * dt } if (kind > 1.5 && kind < 3.5) big[i * 3 + 2] += dt * 5; hue[i * 4 + 3] = Math.min(1, u * 2.2) } const a = this.points.geometry.attributes; a.position.needsUpdate = a.hue.needsUpdate = a.big.needsUpdate = true
  }
}

/** A soap bubble: hardly there, but for its rim, the window in it, and the colours that run over it. */
export class Bubbles {
  constructor(shared) {
    this.geometry = new THREE.SphereGeometry(1, 40, 28); this.material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...shared },
      vertexShader: `${EXACT} uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uTime; in vec3 position; out vec3 vAt, vNormal; void main() { vec3 p = position * (1.0 + 0.022 * sin(uTime * 3.1 + position.y * 4.0) + 0.018 * sin(uTime * 2.3 + position.x * 5.0)); vNormal = mat3(modelMatrix) * position; vec4 at = modelMatrix * vec4(p, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }`,
      fragmentShader: /* glsl */ `${EXACT} in vec3 vAt, vNormal; out vec4 colour; uniform vec3 cameraPosition; uniform float uTime; ${noise}${light()}
void main() { vec3 n = normalize(vNormal), v = normalize(cameraPosition - vAt), r = reflect(-v, n); float nv = max(dot(n, v), 0.0), rim = pow(1.0 - nv, 2.4), film = clouds(n * 1.6 + vec3(0.0, -uTime * 0.12, uTime * 0.05)) * 2.4 + n.y * 0.9 + nv; vec3 rainbow = 0.5 + 0.5 * cos(6.2831853 * (film + vec3(0.0, 0.33, 0.67)));
  vec3 c = around(r, 0.04) * (0.10 + 0.8 * rim) + rainbow * (0.10 + 0.75 * rim) * skyOn(n); vec2 w = vec2(dot(n, normalize(vec3(-0.55, 0.62, 0.56))), 0.0); c += vec3(1.0) * smoothstep(0.955, 0.985, w.x) * 1.8 + vec3(1.0) * smoothstep(0.985, 0.995, dot(n, normalize(vec3(0.5, -0.45, 0.72)))) * 0.8; float a = 0.05 + 0.55 * rim; colour = vec4(c, a); }` })
  }
  one() { const m = new THREE.Mesh(this.geometry, this.material); m.renderOrder = 4; return m }
  step() {}
}
