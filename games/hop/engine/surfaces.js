// The surface maps. For every stuff a square of 512 points that repeats without a seam: its slope (a normal map), how rough it is, and how much sky its hollows see.
// They are worked out once on the graphics card when the page opens, so they cost no download, and are read with mip levels, so they do not shimmer in the distance.
import * as THREE from './three.js'
import { EXACT } from './exact.js'

export const STUFF = ['paint', 'plank', 'bark', 'cloth', 'leaf', 'track', 'grass', 'metal', 'gloss', 'card', 'glow', 'rings', 'skin', 'knit']
/** For GLSL: tile: how many units one square covers. depth: how strongly its slopes count. */
export const MAPS = /* glsl */ `
uniform highp sampler2DArray uMaps;
const float TILE[14] = float[14](1.5, 2.2, 2.4, 0.42, 0.8, 1.7, 1.6, 0.9, 1.6, 1.1, 1.0, 1.3, 0.34, 0.16);
const float DEEP[14] = float[14](0.30, 0.75, 1.30, 0.80, 0.45, 0.80, 1.10, 0.22, 0.10, 0.28, 0.0, 0.45, 0.42, 0.80);
struct Fine { vec3 n; float rough, sees; };      // n: the normal with the map's slope on it; rough: a factor about one; sees: how open to the sky
/** Which of the three sides of its own space a surface faces is read off how that space changes across the picture; so is the frame of the normal map, and no mesh has to bring one. */
Fine fineOf(int k, vec3 q, vec3 at, vec3 n, float deep) {
  vec3 qx = dFdx(q) / TILE[k], qy = dFdy(q) / TILE[k], ax = dFdx(at), ay = dFdy(at), side = abs(cross(qx, qy)); q /= TILE[k]; vec2 uv, a, b;
  if (side.z >= side.x && side.z >= side.y) { uv = q.xy; a = qx.xy; b = qy.xy; } else if (side.y >= side.x) { uv = q.xz + 0.37; a = qx.xz; b = qy.xz; } else { uv = q.zy + 0.71; a = qx.zy; b = qy.zy; }
  vec4 m = textureGrad(uMaps, vec3(uv, float(k)), a, b); vec2 slope = (m.xy - 0.5) * 4.0 * DEEP[k] * deep; vec3 r1 = cross(ay, n), r2 = cross(n, ax), T = r1 * a.x + r2 * b.x, B = r1 * a.y + r2 * b.y; float l = max(dot(T, T), dot(B, B));
  if (dot(ax, r1) < 0.0) { T = -T; B = -B; }
  return Fine(l > 0.0 ? normalize(n - (T * slope.x + B * slope.y) / sqrt(l)) : n, m.z * 2.0, m.w);
}`

const bake = /* glsl */ `${EXACT} in vec2 vUv; out vec4 colour; uniform int uKind;
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p, vec2 T) { vec2 c = floor(p), f = p - c; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(h2(mod(c, T)), h2(mod(c + vec2(1.0, 0.0), T)), f.x), mix(h2(mod(c + vec2(0.0, 1.0), T)), h2(mod(c + 1.0, T)), f.x), f.y); }
float f2(vec2 uv, vec2 T) { float s = 0.0, a = 0.5; for (int k = 0; k < 5; k++) { s += a * n2(uv * T + float(k) * 0.0, T); T *= 2.0; a *= 0.5; } return s / 0.97; }
vec2 cells(vec2 uv, float n) { vec2 p = uv * n, c = floor(p); float a = 9.0, b = 9.0; for (int j = 0; j < 9; j++) { vec2 k = c + vec2(j % 3, j / 3) - 1.0, o = vec2(h2(mod(k, n)), h2(mod(k, n) + 57.0)); float d = length(k + 0.15 + 0.7 * o - p); if (d < a) { b = a; a = d; } else b = min(b, d); } return vec2(a, b); }
float weave(vec2 u) { vec2 c = floor(u), f = fract(u); float odd = mod(c.x + c.y, 2.0), warp = sin(3.14159 * f.x), weft = sin(3.14159 * f.y); return mix(warp * (0.55 + 0.45 * weft), weft * (0.55 + 0.45 * warp), odd); }
// x: height, in shares of the square; y: rough, one half is as the stuff itself; z: open to the sky
vec3 of(vec2 uv) {
  int k = uKind;
  if (k == 1) { float w = n2(uv * vec2(2, 5), vec2(2, 5)), g = n2(vec2(uv.x * 3.0, uv.y * 34.0) + vec2(0.0, w * 2.0), vec2(3, 34)), f = n2(uv * vec2(7, 170), vec2(7, 170)), p = smoothstep(0.70, 0.90, n2(uv * vec2(11, 120), vec2(11, 120))); return vec3(0.0060 * g + 0.0012 * f - 0.0022 * p, 0.36 + 0.24 * (1.0 - g) + 0.10 * f + 0.20 * p, 1.0 - 0.45 * p - 0.15 * (1.0 - g)); }
  if (k == 2) { float w = f2(uv, vec2(4, 3)), r = 1.0 - abs(n2(uv * vec2(9, 3) + vec2(w * 3.0, 0.0), vec2(9, 3)) * 2.0 - 1.0), f = f2(uv, vec2(24, 10)), c = pow(r, 1.4); return vec3(0.030 * c + 0.010 * f, 0.52 + 0.20 * (1.0 - f), 0.45 + 0.55 * smoothstep(0.1, 0.7, c)); }
  if (k == 3) { float s = weave(uv * 26.0), f = f2(uv, vec2(64, 64)); return vec3(0.012 * s + 0.004 * f, 0.50 + 0.10 * f, 0.62 + 0.38 * s); }
  if (k == 4) { float v = cells(uv, 14.0).y - cells(uv, 14.0).x, r = smoothstep(0.0, 0.16, v), f = f2(uv, vec2(40, 40)); return vec3(0.0040 * r + 0.0012 * f, 0.42 + 0.16 * f + 0.08 * (1.0 - r), 0.86 + 0.14 * r); }
  if (k == 5) { vec2 c = cells(uv, 46.0), d = cells(uv + 0.31, 21.0); float a = 1.0 - smoothstep(0.0, 0.55, c.x), b = 1.0 - smoothstep(0.0, 0.32, d.x); float f = f2(uv, vec2(6, 6)); return vec3(0.0065 * a + 0.0070 * b * step(0.45, f) + 0.012 * f, 0.56 - 0.12 * b, 0.70 + 0.30 * a); }
  if (k == 6) { float a = f2(uv, vec2(60, 9)), b = f2(uv, vec2(10, 54)), f = f2(uv, vec2(5, 5)); return vec3(0.011 * max(a, b) + 0.02 * f, 0.55, 0.55 + 0.6 * max(a, b)); }
  if (k == 7) { float a = n2(uv * vec2(5, 230), vec2(5, 230)), b = f2(uv, vec2(5, 5)), s = smoothstep(0.80, 0.97, n2(uv * vec2(3, 97), vec2(3, 97))); return vec3(0.0010 * a - 0.0008 * s + 0.004 * b, 0.34 + 0.22 * a + 0.24 * b + 0.18 * s, 1.0); }
  if (k == 8) { float b = f2(uv, vec2(5, 5)), f = f2(uv, vec2(24, 24)), s = smoothstep(0.86, 0.98, n2(uv * vec2(60, 5), vec2(60, 5))); return vec3(0.010 * b, 0.30 + 0.34 * smoothstep(0.35, 0.75, b) + 0.10 * f + 0.14 * s, 1.0); }
  if (k == 9) { float a = f2(uv, vec2(30, 9)), b = f2(uv, vec2(12, 40)); return vec3(0.0030 * (a + b), 0.48 + 0.12 * a, 0.90 + 0.10 * b); }
  if (k == 11) { float a = f2(uv, vec2(48, 48)), c = cells(uv, 30.0).x; return vec3(0.003 * a + 0.002 * smoothstep(0.0, 0.2, c), 0.42 + 0.2 * a, 0.86 + 0.14 * smoothstep(0.0, 0.2, c)); }
  if (k == 12) { vec2 c = cells(uv, 34.0); float f = f2(uv, vec2(7, 7)), r = smoothstep(0.0, 0.22, c.y - c.x); return vec3(0.0042 * r + 0.011 * f, 0.42 + 0.20 * f - 0.05 * r, 0.80 + 0.20 * r); }      // clay that hands have pressed
  if (k == 13) { vec2 u = uv * vec2(18, 22), f = vec2(fract(u.x) - 0.5, fract(u.y + 0.9 * abs(fract(u.x) - 0.5) * 2.0)); float s = (1.0 - pow(abs(f.x) * 2.0, 3.0)) * (0.45 + 0.55 * sin(3.14159 * f.y)) * smoothstep(0.0, 0.10, abs(f.x)); return vec3(0.018 * s, 0.56, 0.45 + 0.55 * s); }      // stitches in rows
  float b = f2(uv, vec2(4, 4)), f = n2(uv * vec2(90, 14), vec2(90, 14)); return vec3(0.008 * b + 0.0010 * f, 0.38 + 0.18 * b + 0.10 * f, 1.0);      // paint, with the brush still in it
}
void main() { const float e = 1.0 / 512.0; vec3 m = of(vUv), x = of(vUv + vec2(e, 0.0)), y = of(vUv + vec2(0.0, e)); colour = vec4(clamp(vec2(x.x - m.x, y.x - m.x) / e * 0.25 + 0.5, 0.0, 1.0), clamp(m.y, 0.0, 1.0), clamp(m.z, 0.0, 1.0)); }`

export function surfaces(renderer, size = 512) {
  const n = STUFF.length, all = new Uint8Array(size * size * 4 * n), target = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false }), scene = new THREE.Scene(), g = new THREE.BufferGeometry(), camera = new THREE.Camera(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uKind: { value: 0 } }, vertexShader: `${EXACT} in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`, fragmentShader: bake }), o = new THREE.Mesh(g, m); o.frustumCulled = false; scene.add(o)
  for (let k = 0; k < n; k++) { m.uniforms.uKind.value = k; renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.readRenderTargetPixels(target, 0, 0, size, size, all.subarray(k * size * size * 4, (k + 1) * size * size * 4)) }
  renderer.setRenderTarget(null); target.dispose(); m.dispose(); g.dispose(); const t = new THREE.DataArrayTexture(all, size, size, n); Object.assign(t, { format: THREE.RGBAFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), needsUpdate: true }); return t
}
