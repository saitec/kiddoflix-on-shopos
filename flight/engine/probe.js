// Light from a picture. When a set stands, it is photographed from its middle in all directions with its full range of brightness: an HDR environment of its very own.
// From that the graphics card works out what a surface of any roughness mirrors (GGX, by importance sampling) and what a dull one receives (a cosine), and every material reads its light there.
// All of it lies side by side in one flat picture: seven squares, each the whole sphere folded out as an octahedron, with a rim that wraps so that no seam shows.
import * as THREE from './three.js'
import { EXACT } from './exact.js'

const SIDE = 128, RIM = 3, LEVELS = 6
const filter = /* glsl */ `${EXACT} precision highp samplerCube; in vec2 vUv; out vec4 colour; uniform samplerCube uCube; uniform vec3 uMean, uKeyRgb; uniform float uLod;
#define PI 3.14159265
vec3 unfold(vec2 p) { if (abs(p.x) > 1.0) p = vec2(sign(p.x) * (2.0 - abs(p.x)), -p.y); if (abs(p.y) > 1.0) p = vec2(-p.x, sign(p.y) * (2.0 - abs(p.y))); vec3 d = vec3(p.x, 1.0 - abs(p.x) - abs(p.y), p.y); if (d.y < 0.0) d.xz = (1.0 - abs(d.zx)) * vec2(d.x < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0); return normalize(d); }
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float gain;
vec3 seen(vec3 d, float lod) {      // the set, brought to the brightness it was lit for, and two soft boxes on the side where the camera stands, where a set has no wall
  float w = 0.03 + 0.05 * lod, key = smoothstep(0.40 + w, 0.40 - w, abs(d.x + 0.42)) * smoothstep(0.28 + w, 0.28 - w, abs(d.y - 0.52)) * smoothstep(0.1, 0.5, d.z), rim = smoothstep(0.16 + w, 0.16 - w, abs(d.x - 0.80)) * smoothstep(0.5 + w, 0.5 - w, abs(d.y - 0.25)) * step(0.0, d.z);
  return min(textureLod(uCube, d, lod).rgb * gain, vec3(24.0)) + uKeyRgb * (key * 1.5 + rim * 0.6);
}
float ring(uint b) { b = (b << 16u) | (b >> 16u); b = ((b & 0x55555555u) << 1u) | ((b & 0xAAAAAAAAu) >> 1u); b = ((b & 0x33333333u) << 2u) | ((b & 0xCCCCCCCCu) >> 2u); b = ((b & 0x0F0F0F0Fu) << 4u) | ((b & 0xF0F0F0F0u) >> 4u); b = ((b & 0x00FF00FFu) << 8u) | ((b & 0xFF00FF00u) >> 8u); return float(b) * 2.3283064365386963e-10; }
void main() {
  float x = vUv.x * ${(LEVELS + 1).toFixed(1)}, tile = floor(x); vec2 p = ((vec2(fract(x), vUv.y) * ${SIDE.toFixed(1)} - ${RIM.toFixed(1)}) / ${(SIDE - 2 * RIM).toFixed(1)}) * 2.0 - 1.0; vec3 n = unfold(p), sum = vec3(0.0), mean = vec3(0.0); float w = 0.0;
  for (int k = 0; k < 3; k++) { vec3 a = vec3(k == 0, k == 1, k == 2); mean += textureLod(uCube, a, uLod).rgb + textureLod(uCube, -a, uLod).rgb; } gain = clamp(lum(uMean) / max(lum(mean / 6.0), 1e-3), 0.2, 5.0);
  if (tile < 0.5) { colour = vec4(seen(n, 0.0), 1.0); return; }
  vec3 up = abs(n.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), t = normalize(cross(up, n)), b = cross(n, t); const uint N = 128u; float rough = tile / ${(LEVELS - 1).toFixed(1)}, a = rough * rough;
  for (uint i = 0u; i < N; i++) {
    vec2 e = vec2((float(i) + 0.5) / float(N), ring(i)); float f = 2.0 * PI * e.x;
    if (tile > ${(LEVELS - 0.5).toFixed(1)}) { float s = sqrt(e.y); vec3 l = t * cos(f) * s + b * sin(f) * s + n * sqrt(1.0 - e.y); sum += seen(l, uLod - 2.0); w += 1.0; }
    else { float c = sqrt((1.0 - e.y) / (1.0 + (a * a - 1.0) * e.y)), s = sqrt(1.0 - c * c); vec3 h = t * cos(f) * s + b * sin(f) * s + n * c, l = 2.0 * dot(n, h) * h - n; float nl = dot(n, l); if (nl <= 0.0) continue;
      float d = c * c * (a * a - 1.0) + 1.0, pdf = a * a / (PI * d * d) * 0.25, lod = clamp(0.5 * log2(6.0 * 128.0 * 128.0 / (4.0 * PI) / (float(N) * pdf + 1e-4)) + 0.5, 0.0, uLod); sum += seen(l, lod) * nl; w += nl; }
  }
  colour = vec4(sum / max(w, 1e-4), 1.0);
}`
export const PROBE = /* glsl */ `
uniform sampler2D uProbe; uniform float uImage;
vec2 foldOut(vec3 d) { d /= abs(d.x) + abs(d.y) + abs(d.z); vec2 p = d.xz; if (d.y < 0.0) p = (1.0 - abs(p.yx)) * vec2(d.x < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0); return p * 0.5 + 0.5; }
vec3 tileOf(vec2 p, float k) { return textureLod(uProbe, vec2((k + (p.x * ${(SIDE - 2 * RIM).toFixed(1)} + ${RIM.toFixed(1)}) / ${SIDE.toFixed(1)}) / ${(LEVELS + 1).toFixed(1)}, (p.y * ${(SIDE - 2 * RIM).toFixed(1)} + ${RIM.toFixed(1)}) / ${SIDE.toFixed(1)}), 0.0).rgb; }
vec3 mirrored(vec3 d, float rough) { float l = clamp(rough, 0.0, 1.0) * ${(LEVELS - 1).toFixed(1)}, k = min(floor(l), ${(LEVELS - 2).toFixed(1)}); vec2 p = foldOut(d); return mix(tileOf(p, k), tileOf(p, k + 1.0), l - k); }
vec3 received(vec3 n) { return tileOf(foldOut(n), ${LEVELS.toFixed(1)}); }`

export class Probe {
  constructor(renderer, shared) {
    this.renderer = renderer; this.shared = shared; const soft = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }
    this.cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.eyes = new THREE.CubeCamera(0.2, 180, this.cube); this.flat = new THREE.WebGLRenderTarget(SIDE * (LEVELS + 1), SIDE, soft); this.blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.blank.needsUpdate = true; shared.uProbe.value = this.blank
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.own = { uCube: { value: this.cube.texture }, uMean: { value: new THREE.Vector3() }, uKeyRgb: { value: new THREE.Vector3() }, uLod: { value: 7 } }; this.scene = new THREE.Scene()
    const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: this.own, vertexShader: `${EXACT} in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`, fragmentShader: filter })); m.frustumCulled = false; this.scene.add(m)
  }
  /** Photograph scene from at. hidden: what has no place in the picture. behind: the colour of the side that has no wall. */
  take(scene, at, { hidden = [], behind = null } = {}) {
    const { renderer: r, shared, own } = this, was = hidden.map((o) => o.visible), mean = (n) => { const m = shared[n].value; return m }; hidden.forEach((o) => { o.visible = false }); shared.uProbe.value = this.blank; shared.uImage.value = 0; if (behind) r.setClearColor(behind, 1); this.eyes.position.copy(at); const auto = r.autoClear; r.autoClear = true; this.eyes.update(r, scene); r.autoClear = auto; hidden.forEach((o, i) => { o.visible = was[i] })
    own.uMean.value.copy(mean('uSky')).multiplyScalar(0.30).addScaledVector(mean('uHorizon'), 0.40).addScaledVector(mean('uFloor'), 0.30); own.uKeyRgb.value.copy(mean('uSky')).lerp(mean('uSunRgb'), 0.3); r.setRenderTarget(this.flat); r.render(this.scene, this.eyes.children[0]); r.setRenderTarget(null); shared.uProbe.value = this.flat.texture; shared.uImage.value = 1
  }
}
