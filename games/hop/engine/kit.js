// What the sets are carpentered from. A Build gathers shapes of all kinds into one thing to draw; every point knows its colour, what it is made of, and where it sits in its own piece of wood.
import * as THREE from './three.js'
import { EXACT, light, noise } from './light.js'
import { MAPS } from './surfaces.js'
import { TAU, seeded } from './maths.js'

export const KIND = { paint: 0, wood: 1, bark: 2, cloth: 3, leaf: 4, clay: 5, grass: 6, metal: 7, gloss: 8, card: 9, glow: 10, rings: 11 }
const M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3(), e = new THREE.Euler(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1)
export const place = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : one.clone().multiplyScalar(s))
export const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }

// ---- shapes, made once and used often
const kept = new Map(), once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key) }
/** A box with round edges, as a carpenter leaves it. */
export const box = (w, h, d, r = 0.04) => once(`b${w},${h},${d},${r}`, () => {
  r = Math.min(r, w / 2, h / 2, d / 2); const g = new THREE.BoxGeometry(1, 1, 1, 6, 6, 6), p = g.attributes.position, m = g.attributes.normal, half = [w / 2, h / 2, d / 2], step = (H, u) => [0, H - r, H - 0.35 * r, H][Math.abs(u)] * Math.sign(u)
  for (let i = 0; i < p.count; i++) { const at = [p.getX(i), p.getY(i), p.getZ(i)].map((x, k) => step(half[k], Math.round(x * 6))), core = at.map((x, k) => Math.min(half[k] - r, Math.max(r - half[k], x))), o = at.map((x, k) => x - core[k]), l = Math.hypot(...o) || 1; p.setXYZ(i, ...core.map((x, k) => x + (o[k] / l) * r)); m.setXYZ(i, ...o.map((x) => x / l)) }
  return g
})
export const ball = (r = 1, a = 22, b = 14) => once(`s${r},${a}`, () => new THREE.SphereGeometry(r, a, b))
/** Turned on the lathe: pairs of how wide and how high. */
export const lathe = (points, n = 28) => once(`l${points}|${n}`, () => { const g = new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), n); g.userData.turned = true; return g })
export const drum = (r1, r2, h, bevel = 0.04, n = 28) => lathe([[0, 0], [Math.max(0.001, r1 - bevel), 0], [r1, bevel], [r2, h - bevel], [Math.max(0.001, r2 - bevel), h], [0, h]], n)
export const ring = (R, r, a = 40, b = 12) => once(`t${R},${r},${a}`, () => new THREE.TorusGeometry(R, r, b, a))
export const tube = (points, r, n = 40, m = 12) => { const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, n, 1, m), p = g.attributes.position, k = new THREE.Vector3(); for (let i = 0; i <= n; i++) { c.getPointAt(i / n, k); const w = typeof r === 'function' ? r(i / n) : r; for (let j = 0; j <= m; j++) { const o = i * (m + 1) + j; p.setXYZ(o, k.x + (p.getX(o) - k.x) * w, k.y + (p.getY(o) - k.y) * w, k.z + (p.getZ(o) - k.z) * w) } } g.userData.along = true; return g }
export const sheet = (w, h, a = 1, b = 1, bend = null) => { const g = new THREE.PlaneGeometry(w, h, a, b), p = g.attributes.position; if (bend) { for (let i = 0; i < p.count; i++) { const [x, y, z] = bend(p.getX(i), p.getY(i)); p.setXYZ(i, x, y, z) } g.computeVertexNormals() } return g }
/** A leaf: pointed, folded along its rib, tip hanging. */
export const leaf = (long = 1, wide = 0.42, droop = 0.25, n = 5) => once(`f${long},${wide},${droop},${n}`, () => { const pos = [], idx = []; for (let i = 0; i <= n; i++) { const t = i / n, w = wide * 0.5 * Math.sin(Math.PI * t ** 0.72) ** 0.9, y = -droop * t * t; pos.push(-w, y + w * 0.28, t * long, 0, y, t * long, w, y + w * 0.28, t * long); if (i < n) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5) } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g })
/** A flat shape cut from a board. */
export const cut = (shape, thick, bevel = 0.02) => new THREE.ExtrudeGeometry(shape, { depth: thick - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 28 })
export const star = (R = 0.5, r = 0.24, n = 5) => { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = (i / n) * Math.PI + Math.PI / 2, k = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k) } s.closePath(); return s }

export class Build {
  constructor() { this.chunks = []; this.n = 0; this.m = 0 }
  /** colour null: something built before, which keeps its own paint. at: a matrix, or several from the outside in. dark: how much is left of the sky here; a function of the finished place, if it changes. */
  put(geometry, at, colour, kind = KIND.paint, { dark = 1, seed = this.n * 0.37, vary = 0 } = {}) {
    const g = geometry, m = Array.isArray(at) ? at.reduce((a, b) => a.multiply(b), new THREE.Matrix4()) : at, own = colour === null, c = own ? [255, 255, 255] : typeof colour === 'string' ? rgb(colour) : colour, k = vary ? 1 + vary * (((seed * 7.31) % 1) * 2 - 1) : 1
    this.chunks.push({ g, m: m.clone(), c: c.map((x) => Math.min(255, x * k)), kind, dark, seed: seed % 97, from: this.n, own }); this.n += g.attributes.position.count; this.m += g.index ? g.index.count : g.attributes.position.count; return this
  }
  geometry() {
    const { n, m } = this, P = new Float32Array(n * 3), Q = new Int8Array(n * 4), T = new Uint8Array(n * 4), G = new Float32Array(n * 4), I = new Uint32Array(m); let at = 0
    for (const { g, m: mat, c, kind, dark, seed, from, own } of this.chunks) {
      const p = g.attributes.position, o = g.attributes.normal, uv = g.userData.along && g.attributes.uv; N.getNormalMatrix(mat); const flip = mat.determinant() < 0
      for (let i = 0; i < p.count; i++) {
        const j = from + i, x = p.getX(i), y = p.getY(i), z = p.getZ(i); v.set(x, y, z).applyMatrix4(mat); P[j * 3] = v.x; P[j * 3 + 1] = v.y; P[j * 3 + 2] = v.z; const d = typeof dark === 'function' ? dark(v.x, v.y, v.z, x, y, z) : dark
        v.set(o.getX(i), o.getY(i), o.getZ(i)).applyMatrix3(N).normalize(); Q[j * 4] = v.x * 127; Q[j * 4 + 1] = v.y * 127; Q[j * 4 + 2] = v.z * 127; T.set([c[0], c[1], c[2], 255 * Math.min(1, Math.max(0, d))], j * 4)
        if (own) { T.set(g.attributes.tint.array.subarray(i * 4, i * 4 + 4), j * 4); G.set(g.attributes.grain.array.subarray(i * 4, i * 4 + 4), j * 4) } else if (uv) { const a = uv.getY(i) * TAU; const far = uv.getX(i) * 6 + seed, c1 = Math.cos(a) * 0.4 + seed, s1 = Math.sin(a) * 0.4; G.set(kind === KIND.bark ? [c1, far, s1, kind] : [far, c1, s1, kind], j * 4) } else { const s = [mat.elements[0], mat.elements[1], mat.elements[2]], k = Math.hypot(...s); if (g.userData.turned && kind === KIND.wood) G.set([y * k + seed * 3.1, x * k + seed, z * k, kind], j * 4); else { const fine = kind === KIND.wood ? 0.5 : 1; G.set([x * k * fine + seed * 3.1, y * k * fine + seed, z * k * fine, kind], j * 4) } }
      }
      const add = (a, b, c2) => { I[at++] = from + a; I[at++] = from + (flip ? c2 : b); I[at++] = from + (flip ? b : c2) }
      if (g.index) for (let i = 0; i < g.index.count; i += 3) add(g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2)); else for (let i = 0; i < p.count; i += 3) add(i, i + 1, i + 2)
    }
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(Q, 4, true)); out.setAttribute('tint', new THREE.BufferAttribute(T, 4, true)); out.setAttribute('grain', new THREE.BufferAttribute(G, 4)); out.setIndex(new THREE.BufferAttribute(I, 1)); out.computeBoundingSphere(); this.chunks = null; return out
  }
  mesh(material, casts = true) { const m = new THREE.Mesh(this.geometry(), material); m.userData.casts = casts; return m }
}

const stuff = /* glsl */ `
float plank(vec3 g) { float w = noise(g * vec3(0.7, 3.0, 3.0)) * 2.2, r = noise4(vec3(g.x * 0.55, (g.y + g.z) * 5.0 + w, g.y * 2.0 - g.z)).r; return 0.6 * r + 0.4 * noise4(vec3(g.x * 3.0, g.y * 46.0 + w * 3.0, g.z * 46.0)).g; }
float bark(vec3 g) { float w = noise(g * vec3(0.7, 1.6, 1.6) + 3.0), r = 1.0 - pow(1.0 - abs(noise4(vec3(g.x * 0.42 + w * 0.5, g.y * 8.5 + w * 2.6, g.z * 8.5)).r * 2.0 - 1.0), 2.4); return 0.72 * r + 0.28 * noise4(g * vec3(3.0, 22.0, 22.0)).g; }
Skin made(int k, vec3 c, vec3 g, vec3 p) {
  float big = clouds(p * 0.42);
  if (k == 1) { float r = plank(g); c *= mix(vec3(0.60, 0.50, 0.42), vec3(1.16, 1.12, 1.05), smoothstep(0.22, 0.78, r)) * (0.88 + 0.24 * big); coat = 0.75 * smoothstep(0.30, 0.62, big + 0.25 * r); return Skin(c, 0.34 + 0.24 * r, 1.0, 0.12, 0.0, 0.06); }
  if (k == 2) { float r = bark(g.yxz); c *= mix(vec3(0.42, 0.34, 0.30), vec3(1.18, 1.12, 1.05), smoothstep(0.05, 0.75, r)) * (0.85 + 0.3 * big); return Skin(c, 0.8, 0.35, 0.15, 0.0, 0.10); }
  if (k == 3) { c *= 0.92 + 0.16 * clouds(g * 3.0); return Skin(c, 0.8, 0.25, 0.35, 0.18, 0.55); }
  if (k == 4) { c *= 0.80 + 0.42 * clouds(g * 1.7); coat = 0.35; return Skin(c, 0.36, 1.0, 0.25, 0.9, 0.10); }
  if (k == 5) { c *= 0.86 + 0.20 * clouds(p * 1.3) + 0.10 * noise(p * 23.0); return Skin(c, 0.9, 0.3, 0.2, 0.0, 0.12); }
  if (k == 6) { c *= mix(vec3(0.72, 0.80, 0.55), vec3(1.25, 1.12, 0.9), clouds(p * 0.9)) * (0.82 + 0.36 * noise(p * vec3(19.0, 3.0, 19.0))); return Skin(c, 0.85, 0.3, 0.35, 0.2, 0.30); }
  if (k == 7) { coat = 0.6; return Skin(c * 0.9, 0.27, 9.0, 0.05, 0.0, 0.1); }
  if (k == 8) { coat = 1.0; return Skin(c * (0.95 + 0.1 * big), 0.26, 1.2, 0.35, 0.08, 0.05); }
  if (k == 9) { c *= 0.95 + 0.08 * noise(g * vec3(3.0, 60.0, 3.0)); return Skin(c, 0.85, 0.3, 0.3, 0.12, 0.10); }
  if (k == 11) { float r = length(g.xz), w = sin(r * 70.0 + noise(g * 3.0) * 4.0); c *= 0.9 + 0.13 * w; return Skin(c, 0.6, 0.6, 0.15, 0.0, 0.08); }
  return Skin(c * (0.93 + 0.14 * big), 0.6, 0.7, 0.3, 0.0, 0.12);
}`

/** The one material of every set. leaves: things that sway and let light through; each instance may bring a place and a colour of its own. */
export function boards(shared, { many = false, sway = 0, spin = false } = {}) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...shared }, side: sway ? THREE.DoubleSide : THREE.FrontSide, defines: { ...(many && { MANY: '' }), ...(sway && { SWAY: sway.toFixed(3) }), ...(spin && { SPIN: '' }) },
    vertexShader: /* glsl */ `${EXACT} uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uTime; in vec3 position; in vec4 normal, tint, grain;
#ifdef MANY
in mat4 instanceMatrix; in vec4 aHue;
#endif
out vec3 vAt, vNormal, vGrain; out vec4 vTint; flat out int vKind;
void main() {
  vec4 at = vec4(position, 1.0); vec3 n = normal.xyz; vTint = vec4(tint.rgb * tint.rgb, tint.a); vGrain = grain.xyz; vKind = int(grain.w + 0.5);
  #ifdef MANY
  at = instanceMatrix * at; n = mat3(instanceMatrix) * n; vTint *= vec4(aHue.rgb * aHue.rgb, aHue.a); vGrain += vec3(float(gl_InstanceID) * 0.71, 0.0, 0.0);
  #endif
  at = modelMatrix * at; vNormal = mat3(modelMatrix) * n;
  #ifdef SWAY
  float f = dot(at.xyz, vec3(0.9, 0.6, 1.1)), tip = length(position); at.xyz += SWAY * min(tip, 1.2) * vec3(sin(uTime * 1.7 + f) + 0.4 * sin(uTime * 4.1 + f * 2.7), 0.35 * sin(uTime * 2.3 + f * 1.7), cos(uTime * 1.3 + f * 1.3));
  #endif
  vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at;
}`,
    fragmentShader: /* glsl */ `${EXACT} in vec3 vAt, vNormal, vGrain; in vec4 vTint; flat in int vKind; out vec4 colour; uniform vec3 cameraPosition; uniform float uTime; ${noise}${light()}${MAPS}${stuff}
void main() {
  vec3 v = cameraPosition - vAt, n = normalize(vNormal); float far = length(v); v /= far; if (!gl_FrontFacing) n = -n; if (vKind == 10) { colour = vec4(vTint.rgb * (1.0 + 3.0 * vTint.a), 1.0); return; }
  Skin s = made(vKind, vTint.rgb, vGrain, vAt); Fine f = fineOf(vKind, vGrain, vAt, n, 1.0); s.rough = clamp(s.rough * mix(1.0, f.rough, 0.8), 0.06, 1.0); s.c *= mix(1.0, f.sees, 0.45); n = f.n;
  const float gloss[12] = float[12](0.10, 0.62, 0.10, 0.0, 0.0, 0.0, 0.0, 0.75, 0.80, 0.05, 0.0, 0.55);      // what is polished mirrors the picture itself: how much, for the lens, is one minus alpha
  colour = vec4(lit(s, vAt, n, v, vTint.a * vTint.a * mix(1.0, f.sees, 0.5)), 1.0 - gloss[clamp(vKind, 0, 11)]);
}`,
  })
}
/** Many of one thing. spots: [{ m: matrix, c: colour as a factor from 0 to 1, dark }] */
export function many(geometry, material, spots, casts = true) {
  const m = new THREE.InstancedMesh(geometry, material, spots.length), hue = new Uint8Array(spots.length * 4); spots.forEach((s, i) => { m.setMatrixAt(i, s.m); const c = s.c ?? [1, 1, 1]; hue.set([c[0] * 255, c[1] * 255, c[2] * 255, (s.dark ?? 1) * 255], i * 4) })
  m.geometry = geometry.clone(); m.geometry.setAttribute('aHue', new THREE.InstancedBufferAttribute(hue, 4, true)); m.computeBoundingSphere(); m.userData.casts = casts; return m
}
export const single = (geometry, colour, kind) => new Build().put(geometry, new THREE.Matrix4(), colour, kind, { seed: 1.7 }).geometry()

/** The sky with its slow clouds, far behind everything. */
export function dome(shared) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 20), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: { ...shared, uTop: { value: new THREE.Vector3(0.07, 0.30, 0.86) }, uLow: { value: new THREE.Vector3(0.40, 0.70, 0.98) }, uBright: { value: 1.25 } },
    vertexShader: `${EXACT} uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position; out vec3 vWay; void main() { vWay = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }`,
    fragmentShader: /* glsl */ `${EXACT} in vec3 vWay; out vec4 colour; uniform vec3 uTop, uLow, uSun, uSunRgb; uniform float uTime, uBright; ${noise}
void main() { vec3 d = normalize(vWay); float h = max(d.y, 0.0); vec3 c = mix(uLow, uTop, pow(h, 0.6)); vec3 p = vec3(d.x * 5.0, d.y * 9.0, d.z * 5.0) + vec3(uTime * 0.01, 0.0, 0.0); float a = clouds(p) + 0.35 * clouds(p * 0.45 + 5.0), k = smoothstep(0.66, 0.86, a) * smoothstep(-0.05, 0.12, d.y); float lit = smoothstep(0.62, 1.0, clouds(p + vec3(0.0, 0.35, 0.0)) + 0.35 * clouds(p * 0.45 + 5.0)); c = mix(c, mix(vec3(1.05, 1.02, 0.98), vec3(0.72, 0.78, 0.90), lit * 0.6), k); c += uSunRgb * 0.12 * pow(max(dot(d, uSun), 0.0), 24.0); colour = vec4(c * uBright, 1.0); }` }))
  m.frustumCulled = false; m.userData.casts = false; return m
}
export { seeded }
