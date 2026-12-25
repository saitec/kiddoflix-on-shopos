// The floor of the forest and its depth, which the film never shows: dark soil, moss and fallen leaves under everything that grows. Rises and hollows are those of the film's own ground (foliage.py).
import * as THREE from 'three'
import { EXACT, SUN, light, surface } from './glsl.js'
import { noise } from './meadow.js'

const LOW = -135                                            // where the film's trunks stand

export function floor(shared, path) {
  const near = (x, z) => Math.min(...path.map((p) => Math.hypot(p[0] - x, p[2] - z))), nx = 34, nz = 54, at = new Float32Array((nx + 1) * (nz + 1) * 3), index = []
  for (let j = 0, i = 0; j <= nz; j++) for (let k = 0; k <= nx; k++) { const x = -442 + k * 26, z = 380 - j * 24, g = near(x, z); at[i++] = x; at[i++] = LOW + 15 * noise(x / 130, -z / 130, 2) + 5 * noise(x / 37, -z / 37, 3) + 0.17 * Math.max(g - 80, 0); at[i++] = z; if (j < nz && k < nx) { const a = j * (nx + 1) + k, b = a + nx + 1; index.push(a, a + 1, b, b, a + 1, b + 1) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setIndex(index); g.computeVertexNormals(); g.computeBoundingSphere()
  const mesh = new THREE.Mesh(g, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: shared,
    vertexShader: 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; in vec3 position, normal; out vec3 vAt, vNormal; void main() { vAt = position; vNormal = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `${EXACT}
uniform vec3 cameraPosition; uniform highp sampler3D uNoise; in vec3 vAt, vNormal; out vec4 colour;
${light}
${surface}
vec4 chance(vec2 p) { uvec2 q = uvec2(ivec2(p) + 4096); uint n = q.x * 374761393u + q.y * 668265263u; n = (n ^ (n >> 13u)) * 1274126177u; n ^= n >> 16u; return vec4(uvec4(n, n >> 8u, n >> 16u, n >> 24u) & 255u) / 255.0; }
// Fallen leaves: one in every square of a net, turned by chance. Lays them over what is there.
void leaves(vec2 p, float size, inout vec3 c, inout vec3 n) {
  vec2 q = p / size; for (int k = 0; k < 4; k++) {
    vec2 cell = floor(q - 0.5) + vec2(k & 1, k >> 1); vec4 r = chance(cell + size); vec2 d = q - cell - 0.5 - (r.xy - 0.5) * 0.7; float a = r.z * 6.283, l = mix(0.42, 0.66, r.w); d = vec2(cos(a) * d.x + sin(a) * d.y, cos(a) * d.y - sin(a) * d.x) / l;
    float edge = abs(d.y) - 0.40 * (1.0 - d.x * d.x) * (1.0 - 0.35 * d.x), on = smoothstep(0.04, -0.02, edge) * step(abs(d.x), 1.0); c *= mix(1.0, 0.45, smoothstep(0.16, 0.0, edge) * step(abs(d.x), 1.05));
    vec3 leaf = r.w < 0.35 ? vec3(0.105, 0.052, 0.020) : r.w < 0.6 ? vec3(0.050, 0.030, 0.016) : r.w < 0.8 ? vec3(0.150, 0.095, 0.030) : vec3(0.075, 0.100, 0.018);
    c = mix(c, leaf * (0.65 + 0.7 * r.x) * (1.0 - 0.35 * smoothstep(0.05, 0.0, abs(d.y))) * (1.0 - 0.25 * abs(sin(d.x * 16.0 + abs(d.y) * 9.0))), on); n = mix(n, normalize(vec3(r.y - 0.5 + 0.5 * sign(d.y) * sin(a), 1.6, r.z - 0.5 + 0.5 * sign(d.y) * cos(a))), on * 0.8);
  }
}
void main() {
  vec3 n = normalize(vNormal), v = normalize(cameraPosition - vAt), p = vAt * 0.05; float big = texture(uNoise, p * 0.23).r, fine = texture(uNoise, vec3(p.xz * 1.7, 0.3)).r, moss = smoothstep(0.50, 0.66, big * 0.6 + texture(uNoise, p * 0.9).r * 0.4);
  vec3 c = mix(vec3(0.022, 0.016, 0.010), vec3(0.050, 0.036, 0.022), fine); leaves(vAt.xz, 7.0, c, n); leaves(vAt.xz + 31.0, 11.0, c, n);
  c = mix(c, mix(vec3(0.020, 0.046, 0.006), vec3(0.070, 0.130, 0.012), fine), moss * smoothstep(0.35, 0.6, fine + moss * 0.4)); SPEC = 0.4;
  colour = vec4(tissue(c, vec3(0.0), 0.0, 0.8, 0.12 * (1.0 - moss), 0.35, vec3(0.0), vAt, n, v, gl_FragCoord.xy), gl_FragCoord.w);
}`,
  }))
  mesh.matrixAutoUpdate = false; mesh.renderOrder = 8       // last of the solid things: most of it is hidden
  return mesh
}

/** Where nothing stands any more: the leaves of a forest that goes on, out of focus, on a tunnel six metres away that goes on far enough past the last tree for its end never to show. The film has only its haze there, and ahead and round the sun, where it looks, that stays; higher up, where it never looks, crowns stand against the light. */
export function deep(shared) {
  const rows = [[900, 0.01], [885, 0.45], [820, 0.8], [690, 1], ...Array.from({ length: 27 }, (_, i) => [630 - i * 90, 1])], m = 64, at = [], index = []
  rows.forEach(([z, s], j) => { for (let k = 0; k <= m; k++) { const a = (k / m) * Math.PI * 2; at.push(620 * s * Math.cos(a), 180 + 345 * s * Math.sin(a), z); if (j && k) { const i = j * (m + 1) + k; index.push(i, i - 1, i - m - 1, i - 1, i - m - 2, i - m - 1) } } })
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); g.instanceCount = 3
  const seen = /* glsl */ `const vec3 SUN = vec3(${SUN.join(', ')});
float seen(vec3 d) { return max(smoothstep(0.44, 0.74, d.y), smoothstep(0.38, -0.12, -d.z)) * max(smoothstep(0.932, 0.74, dot(d, SUN)), 0.8 * smoothstep(0.64, 0.80, d.y)) * (1.0 - uDoor); }`
  const mesh = new THREE.Mesh(g, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: shared,
    vertexShader: /* glsl */ `${EXACT} uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float uDoor; in vec3 position; out vec3 vAt; flat out int vLayer;
${seen}
// The wall: what is seen less of it stands further away, so that it goes over into the haze without an edge. Then two rows of crowns with gaps between them, for the lens to lay its mist before each.
void main() {
  vLayer = gl_InstanceID; vAt = position; if (vLayer > 0) { float k = vLayer == 1 ? 0.97 : 1.65; vAt = vec3(vAt.x * k, (vAt.y - 180.0) * k + 180.0, vAt.z); }
  vec3 d = vAt - cameraPosition; float l = length(d); gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + d * (vLayer > 0 ? 1.0 : mix(2900.0 / l, 1.0, pow(seen(d / l), 0.5))), 1.0);
}`,
    fragmentShader: /* glsl */ `${EXACT} uniform vec3 cameraPosition; uniform float uDoor, uGlow; uniform highp sampler3D uNoise; in vec3 vAt; flat in int vLayer; out vec4 colour;
${seen}
float lumps(float size) { return texture(uNoise, vAt / (16.0 * size) + size).r; }
float leaves(float size) { return texture(uNoise, vAt / (12.0 * size) + size).g * 0.62 - 0.34; }
float hg(float g, float c) { return (1.0 - g * g) / (12.566 * pow(1.0 + g * g - 2.0 * g * c, 1.5)); }
void main() {
  vec3 d = normalize(vAt - cameraPosition); float on = vLayer > 0 ? 1.0 : seen(d); if (on < 0.002) discard;
  float c = dot(d, SUN), mass = 0.45 * lumps(110.0) + 0.33 * lumps(38.0) + 0.22 * lumps(13.0), lit = 0.36 * lumps(61.0) + 0.34 * lumps(19.0) + 0.30 * lumps(8.0) + 0.30 * leaves(11.0) + 0.24 * leaves(5.0);
  if (vLayer > 0 && mass + 0.22 * leaves(9.0) + 0.12 * leaves(4.0) > (0.60 - 0.40 * smoothstep(0.86, 0.985, c)) * (1.0 - uDoor)) discard;
  vec3 haze = vec3(0.00828, 0.02208, 0.01196) * (0.85 + 0.55 * d.y) + vec3(2.3184, 1.3910, 0.3478) * 0.45 * (0.78 * hg(0.74, c) + 0.22 * hg(-0.18, c)) * uGlow;      // as in lens.js, for a place without end
  vec3 leaf = mix(vec3(0.005, 0.009, 0.002), vec3(0.075, 0.120, 0.012), pow(smoothstep(0.34, 0.72, lit), 1.5)) * (0.8 + 3.0 * pow(max(c, 0.0), 6.0)) * (0.45 + 0.55 * smoothstep(-0.3, 0.5, d.y));
  colour = vec4(vLayer > 0 ? leaf : mix(haze, mix(leaf, haze, 0.7 * smoothstep(0.54, 0.66, mass)), on), gl_FragCoord.w);
}`,
  }))
  mesh.matrixAutoUpdate = mesh.frustumCulled = false; mesh.renderOrder = 9
  return mesh
}
