// The cast: finished clay from tools/sculpt.mjs, hung on joints, with fur in shells and eyes that look and blink.
import * as THREE from './three.js'
import { EXACT, light, noise } from './light.js'
import { MAPS } from './surfaces.js'

const head = /* glsl */ `${EXACT} uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float uTime;`
const SHELLS = 16

const clay = (shared, { shells = 0, long = 0.02, cloth = 0, rough = 0.62, spec = 1, lump = 1, soft = 0.45, sheen = 0.25, pores = 1, smooth = false } = {}) => new THREE.RawShaderMaterial({
  // smooth: the picture he is painted into has several looks a point, so a hair may cover a part of one. Where he is solid behind it, he stays solid.
  ...(shells && smooth && { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }),
  glslVersion: THREE.GLSL3, uniforms: { ...shared, uLong: { value: long }, uDrag: { value: new THREE.Vector3() }, uWarm: { value: 0 } }, defines: { ...(shells && { SHELLS: shells.toFixed(1) }), ...(smooth && { SMOOTH: '' }) },
  vertexShader: /* glsl */ `${head}
in vec3 position, normal; in vec4 tint, extra; uniform vec3 uLow; uniform float uSize, uLong; uniform vec3 uDrag; out vec3 vAt, vNormal, vOwn; out vec4 vTint; out float vShell, vFur;
void main() {
  vec3 own = position * uSize + uLow; vOwn = own; vec4 at = modelMatrix * vec4(own, 1.0); vNormal = mat3(modelMatrix) * normal; vec3 n = normalize(vNormal); vTint = vec4(tint.rgb * tint.rgb, tint.a); vFur = extra.r; vShell = 0.0;
  #ifdef SHELLS
  vShell = (float(gl_InstanceID) + 1.0) / SHELLS; vec3 lay = normalize(mat3(modelMatrix) * vec3(0.0, -0.55, -0.25) + uDrag); at.xyz += (n + lay * 0.75 * vShell) * vShell * uLong * extra.r * length(modelMatrix[1].xyz);
  #endif
  vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at;
}`,
  fragmentShader: /* glsl */ `${EXACT} in vec3 vAt, vNormal, vOwn; in vec4 vTint; in float vShell, vFur; out vec4 colour; uniform vec3 cameraPosition; uniform float uTime; uniform mat4 modelMatrix; ${noise}${light()}${shells ? '' : MAPS}
void main() {
  vec3 v = normalize(cameraPosition - vAt), n = normalize(vNormal), c = vTint.rgb; float dark = max(vTint.a, 0.36);      // where a joint hides something it is black for good, and an ear that spreads would show it
  #ifdef SHELLS
  if (vFur < 0.05) discard;
  vec3 bend = (noise4(vOwn * 34.0).rgb - 0.5) * 0.030 * vShell * vShell, q = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60) * (vOwn + bend + (noise4(vOwn * 95.0).gba - 0.5) * 0.012) * 270.0; float wide = max(length(dFdx(q)), length(dFdy(q))); 
  #ifdef SMOOTH
  float coarse = clamp(ceil(log2(max(wide * 2.2, 1.0))), 0.0, 2.0), fuzz = smoothstep(0.20, 0.75, wide * exp2(-coarse));      // tufts of up to four hairs; hairs finer than a point melt into one soft coat
  #else
  float coarse = ceil(max(log2(wide * 1.7), 0.0)), fuzz = 0.0;
  #endif
  q *= exp2(-coarse);      // from afar the hairs come in tufts, or they would only be noise
  vec3 cell = floor(q), f = fract(q) - 0.5; float tall = 0.45 + 0.55 * hash3(cell), off = length(f + 0.45 * (vec3(hash3(cell + 3.1), hash3(cell + 5.7), hash3(cell + 9.2)) - 0.5));
  float thick = 0.66 * (1.05 - vShell / tall), cover = 1.0;
  #ifdef SMOOTH
  float px = max(fwidth(off), 0.02); cover = smoothstep(thick + px * 0.5, thick - px * 0.5, off) * smoothstep(tall * vFur, tall * vFur - 0.12, vShell); cover = mix(cover, pow(clamp(1.0 - vShell / max(vFur, 0.05), 0.0, 1.0), 1.2) * 0.75, fuzz); if (cover < 0.06) discard;
  #else
  if (vShell > tall * vFur || off > thick) discard;
  #endif
  float tuft = clouds(vOwn * 26.0), one = hash3(cell + 1.7); c *= (0.84 + 0.20 * sqrt(vShell)) * (0.90 + 0.14 * tuft + 0.06 * mix(one, 0.5, fuzz)); n = normalize(n + bend * 14.0 + 0.30 * (1.0 - fuzz) * (vec3(hash3(cell + 2.3), hash3(cell + 4.9), hash3(cell + 8.1)) - 0.5) * vShell); dark *= 0.66 + 0.34 * vShell;      // deep down between the hairs it is darker and warmer, and every hair leans its own way
  c *= mix(vec3(1.0, 0.965, 0.93), vec3(1.0), vShell);
  Skin s = Skin(c, 0.62, 0.45, 0.55, 0.55, 0.42);
  #else
  float fuzzy = smoothstep(0.1, 0.6, vFur); vec3 q = vOwn; Fine f = fineOf(${cloth ? 13 : 12}, q, vAt, n, ${(cloth ? 1 : 0.55 * pores).toFixed(2)} * (1.0 - fuzzy)); n = f.n; dark *= mix(1.0, f.sees, ${(cloth ? 0.6 : 0.25 * Math.min(1, pores)).toFixed(2)});
  c *= 1.0 + ${(cloth ? 0.10 : 0.07).toFixed(2)} * (clouds(q * ${cloth ? '9.0' : '14.0'}) - 0.5) * 2.0;${rough < 0.4 ? ' coat = 0.8;' : ''}
  Skin s = Skin(c * mix(1.0, 0.82, fuzzy), clamp(${rough.toFixed(2)} * mix(1.0, f.rough, 0.7), 0.08, 1.0), ${spec.toFixed(2)} * (1.0 - 0.7 * fuzzy), ${soft.toFixed(2)}, 0.12, ${sheen.toFixed(2)});
  #endif
  colour = vec4(lit(s, vAt, n, v, dark), 1.0);
  #if defined(SHELLS) && defined(SMOOTH)
  colour.a = sqrt(cover);      // it counts twice, as the share of looks and as a mix
  #endif
}`,
})

/** Two eyes of one kind. The iris is drawn on the ball where it looks, and the lids are skin that slides over it. */
export const EYE = { hoppy: { ball: 0.6, iris: '#3E1C0E', light: '#8A4A24', lid: '#F6F0EC', lash: 0.75 }, elephant: { iris: '#1A55B8', light: '#57A8F2', lid: '#9C98A6', lash: 1 } }
const rgb = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b) }
const eyeball = (shared, state, { iris, light: bright, lid, lash }, side) => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, uniforms: { ...shared, ...state, uIris: { value: rgb(iris) }, uBright: { value: rgb(bright) }, uLidRgb: { value: rgb(lid) }, uSide: { value: side }, uLash: { value: lash } },
  vertexShader: `${head} in vec3 position; out vec3 vAt, vNormal, vOwn; void main() { vOwn = position; vec4 at = modelMatrix * vec4(position, 1.0); mat3 m = mat3(modelMatrix); vNormal = transpose(inverse(m)) * position; vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }`,
  fragmentShader: /* glsl */ `${EXACT} in vec3 vAt, vNormal, vOwn; out vec4 colour; uniform vec3 cameraPosition, uIris, uBright, uLidRgb; uniform vec2 uLook; uniform vec3 uLid; uniform float uSide, uWide, uLash; ${light()}
void main() {
  vec3 d = normalize(vOwn), n = normalize(vNormal), v = normalize(cameraPosition - vAt), gaze = normalize(vec3(uLook, 1.0)); float a = acos(clamp(dot(d, gaze), -1.0, 1.0)), px = max(fwidth(a), 1e-4), R = 0.70 * uWide, P = 0.40 * uWide;
  vec3 q = d - gaze * dot(d, gaze); float turn = atan(q.y, q.x), k = a / R, rays = 0.5 + 0.5 * sin(turn * 23.0 + 3.0 * sin(turn * 7.0));
  vec3 i = mix(uIris, uBright, smoothstep(0.3, -0.9, q.y / max(R, 1e-3)) * 0.85 * smoothstep(0.35, 0.8, k)) * (0.82 + 0.3 * rays * smoothstep(0.4, 0.9, k)); i *= mix(1.0, 0.28, smoothstep(0.80, 1.0, k));
  vec3 white = mix(vec3(0.90, 0.89, 0.90), vec3(0.62, 0.55, 0.58), smoothstep(0.75, 1.35, acos(clamp(d.z, -1.0, 1.0)))), c = mix(i, white, smoothstep(R - px, R + px, a)); c = mix(vec3(0.006, 0.004, 0.005), c, smoothstep(P - px * 1.5, P + px * 1.5, a));
  float up = d.y - (uLid.x + uLid.z * uSide * d.x) , low = uLid.y - d.y, e = max(fwidth(d.y), 1e-4) * 1.2, cover = smoothstep(-e, e, max(up, low)), near = smoothstep(0.30, 0.0, -up);
  c *= 1.0 - 0.42 * near;                                      // the lid throws its shade on the ball
  Skin s = Skin(c, 0.10, 1.0, 0.3, 0.0, 0.0); vec3 o = lit(s, vAt, n, v, 0.95);      // the cornea is as smooth as glass and mirrors the whole set
  vec3 g1 = normalize(vec3(-0.30, 0.42, 0.86)), g2 = normalize(vec3(0.28, -0.34, 0.90)); float one = smoothstep(0.215 + px, 0.215 - px, acos(clamp(dot(d, normalize(g1 + gaze * 0.6)), -1.0, 1.0))), two = smoothstep(0.09 + px, 0.09 - px, acos(clamp(dot(d, normalize(g2 + gaze * 0.6)), -1.0, 1.0)));
  o += vec3(1.0, 0.97, 0.92) * (one * 2.2 + two * 0.7);
  Skin l = Skin(uLidRgb * 0.92, 0.7, 0.3, 0.5, 0.0, 0.2); vec3 skin = lit(l, vAt, n, v, 0.8); float edge = smoothstep(0.075, 0.0, abs(up)) * uLash;
  o = mix(o, mix(skin, vec3(0.018, 0.010, 0.010), edge * step(low, up)), cover); o = mix(o, vec3(0.018, 0.010, 0.010), (1.0 - cover) * smoothstep(-0.05, 0.0, up) * uLash);
  colour = vec4(o, 1.0);
}`,
})

export async function loadFigure(url) {
  return partsOf(await unpack(await fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json() })))
}
async function unpack({ base64 }) { const s = atob(base64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() }
/** From the finished bytes: how long the list of parts is, the list, and then their points. */
export function partsOf(bytes) {
  const size = new DataView(bytes).getUint32(0, true), parts = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, size))), start = 4 + size
  return parts.map((p) => {
    const g = new THREE.BufferGeometry(), a = (T, at, many, n) => new THREE.BufferAttribute(new T(bytes, start + at, many * p.n), many, n)
    g.setAttribute('position', a(Uint16Array, p.at.position, 4, true)); g.setAttribute('normal', a(Int8Array, p.at.normal, 4, true)); g.setAttribute('tint', a(Uint8Array, p.at.tint, 4, true)); g.setAttribute('extra', a(Uint8Array, p.at.extra, 4, true))
    g.setIndex(new THREE.BufferAttribute(new (p.wide ? Uint32Array : Uint16Array)(bytes, start + p.at.index, p.count), 1)); return { ...p, geometry: g }
  })
}

/** Joints by name, and how the face feels. looks: what each part is made of; fur: its length, 0 for none. */
export function figure(parts, shared, { looks = {}, fur = 0, eyes = null, wide = 1, many = SHELLS, smooth = false } = {}) {
  const root = new THREE.Group(), joints = {}, meshes = [], state = { uLook: { value: new THREE.Vector2(0, 0) }, uLid: { value: new THREE.Vector3(0.93, -0.97, 0.0) }, uWide: { value: wide } }, drags = []
  for (const p of parts) { const j = joints[p.name] = new THREE.Group(); j.userData.pivot = p.pivot }
  for (const p of parts) {
    const j = joints[p.name], over = p.on ? joints[p.on] : root, from = p.on ? over.userData.pivot : [0, 0, 0]; j.position.set(...p.pivot.map((v, k) => v - from[k])); j.userData.rest = j.position.clone(); over.add(j)
    const own = { uLow: { value: new THREE.Vector3(...p.lo) }, uSize: { value: p.size } }, look = looks[p.name] ?? looks.all ?? {}, put = (geometry, material, first) => { Object.assign(material.uniforms, own); const m = new THREE.Mesh(geometry, material); m.position.set(...p.pivot.map((v) => -v)); m.userData.grow = fur * 0.9; m.frustumCulled = false; m.userData.casts = first; j.add(m); meshes.push(m); return m }
    put(p.geometry, clay(shared, look), true)
    if (fur && look.fur !== 0) { const g = new THREE.InstancedBufferGeometry(); g.instanceCount = many; g.setIndex(p.geometry.index); for (const [k, a] of Object.entries(p.geometry.attributes)) g.setAttribute(k, a); const m = clay(shared, { shells: many, long: fur, smooth }); drags.push(m.uniforms.uDrag.value); put(g, m, false) }
  }
  const balls = eyes ? eyes.at.map(([x, y, z], k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), eyeball(shared, state, eyes, k ? 1 : -1)), h = joints.head.userData.pivot; m.position.set(x - h[0], y - h[1], z - h[2]); m.scale.set(...eyes.size); m.rotation.y = (k ? 1 : -1) * (eyes.turn ?? 0.2); m.userData.casts = false; joints.head.add(m); meshes.push(m); return m }) : []
  return { root, joints, meshes, balls, look: state.uLook.value, lid: state.uLid.value, wide: state.uWide, drag: drags }
}

const small = { rough: 0.3, pores: 0, fur: 0 }, wool = (cloth, more) => ({ cloth, sheen: 0.45, rough: 0.72, fur: 0, ...more }), brown = { ...EYE.hoppy, lash: 1 }
export const CAST = {
  hoppy: { fur: 0.017, wide: 1.16, looks: { nose: small, teeth: { ...small, rough: 0.2 }, tongue: small, bow: wool(330, { rough: 0.5, sheen: 0.7 }), browL: { fur: 0 }, browR: { fur: 0 } }, eyes: { ...EYE.hoppy, at: [[-0.092, 0.722, 0.148], [0.092, 0.722, 0.148]], size: [0.068, 0.083, 0.07], turn: 0.22 } },
  elephant: { looks: { all: { rough: 0.55, pores: 2, soft: 0.5 }, shirt: wool(200), dress: wool(230), bib: wool(230), bow: wool(260), glasses: small, shoes: small, legs: wool(200), tuft: { rough: 0.45, sheen: 0.6 } }, eyes: { ...EYE.elephant, at: [[-0.2, 1.62, 0.365], [0.2, 1.62, 0.365]], size: [0.133, 0.15, 0.13], turn: 0.26 } },
  tiger: { fur: 0.015, looks: { cap: wool(220), nose: small, brows: small, body: wool(260), tie: wool(300), shoes: small }, eyes: { ...brown, lid: '#EF8A2B', at: [[-0.123, 1.1, 0.2], [0.123, 1.1, 0.2]], size: [0.084, 0.102, 0.086], turn: 0.24 } },
  monkey: { fur: 0.017, looks: { teeth: small, brows: { fur: 0 }, collar: wool(260), tie: wool(300) }, eyes: { ...brown, lid: '#F0B884', at: [[-0.113, 1.14, 0.192], [0.113, 1.14, 0.192]], size: [0.09, 0.11, 0.088], turn: 0.2 }, wide: 0.72 },
  giraffe: { fur: 0.012, looks: { crown: { fur: 0, rough: 0.6 }, pencil: small, glasses: small, hoops: { ...small, spec: 6 }, brows: small, scarf: wool(260), blouse: wool(220), vest: wool(240), skirt: wool(240), belt: { ...small, rough: 0.4 } }, eyes: { ...brown, lid: '#F2B968', at: [[-0.148, 3.05, 0.15], [0.148, 3.05, 0.15]], size: [0.093, 0.11, 0.088], turn: 0.3 } },
  bear: { fur: 0.026, looks: { nose: small, brows: { fur: 0 }, glasses: { ...small, spec: 6 }, vest: wool(150, { sheen: 0.6 }), chain: { ...small, spec: 7 }, shirt: wool(190), bow: wool(230) }, eyes: { ...brown, lid: '#7A4A30', at: [[-0.168, 2.36, 0.335], [0.168, 2.36, 0.335]], size: [0.083, 0.088, 0.075], turn: 0.2 } },
}
