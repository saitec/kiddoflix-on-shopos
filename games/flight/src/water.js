import * as THREE from 'three'
import { EXACT, light, surface } from './glsl.js'
import { film } from './skin.js'

// What water shows: the forest upside down through a drop, its bright rim and dark band, and the sun as a point in it. No rays are followed; the picture of the forest itself is looked up.

const where = /* glsl */ `// Where the forest in direction d is found: what stands in the picture as it is, what lies beside it squeezed in at the border and folded back.
vec2 whereSeen(vec3 d) { vec3 q = mat3(viewMatrix) * d; float s = length(q.xy), b = 0.60 * (1.0 - exp(-atan(s, -q.z) / 0.60)); vec2 uv = 0.5 + 0.5 * (s > 1e-4 ? q.xy / s : vec2(0.0)) * tan(b) * vec2(projectionMatrix[0][0], projectionMatrix[1][1]); return 1.0 - abs(mod(uv, 2.0) - 1.0); }
`
export const water = /* glsl */ `
uniform sampler2D uBehind; uniform vec2 uScreen; uniform mat4 viewMatrix, projectionMatrix; uniform float uGlow;
vec3 throughBall(vec3 n, vec3 v) { vec3 i = refract(-v, n, 1.0 / 1.333); return refract(i, 2.0 * dot(n, i) * i - n, 1.333); }
// A thread of water is a lens only to the side: what stands to the left of it shows on its right.
vec3 throughThread(vec3 n, vec3 v, vec3 along) { vec3 i = refract(-v, n, 1.0 / 1.333), p = i - along * dot(i, along); return refract(i, p * (2.0 * dot(n, p) / max(dot(p, p), 1e-5)) - n, 1.333); }
${where}#ifdef AIRY
in vec4 vBack;                                                // the air in the direction in which this place of the drop looks (airAt)
vec3 seen(vec3 d, float lod) { return textureLod(uBehind, whereSeen(d), lod).rgb * vBack.a + vBack.rgb; }
#else
// The bright air around the sun is not in that picture yet.
vec3 seen(vec3 d, float lod) { float c = max(dot(d, SUN), 0.0); return textureLod(uBehind, whereSeen(d), lod).rgb + vec3(1.0, 0.76, 0.42) * uGlow * (0.012 * c * c + 0.16 * pow(c, 22.0)); }
#endif
// Drops too fine or too fast to be seen as drops: how bright the sun makes them on the average. A ball of water sends its light on by up to 83 degrees, most of it straight ahead (two refractions, followed ray by ray).
vec3 sprayed(vec3 v) { return SUN_RGB * SUN_E * 1.27 * exp(-5.45 * pow(max(1.0 - dot(-v, SUN), 0.0), 0.75)); }
float glintOf(vec3 n, vec3 v, float lobe, float peak, float skin) { return peak * exp((dot(throughBall(n, v), SUN) - 1.0) * lobe) + skin * exp((dot(reflect(-v, n), SUN) - 1.0) * 2.0 * lobe); }
/** A drop of water. cm: how large it is on the screen in pixels, so that the picture in it is as fine as it can be and never flickers. */
vec3 drop(vec3 n, vec3 v, float pixels, float glint) {
  vec3 o = throughBall(n, v), r = reflect(-v, n); float c = abs(dot(n, v)), turn = 1.0 - c, band = ease(0.36, 0.56, turn) * ease(0.74, 0.62, turn), lod = max(log2(uScreen.y * 0.42 / max(pixels, 1.0)), 0.0);
  return mix(seen(o, lod) * vec3(1.0, 0.985, 0.90) * (1.0 - 0.60 * band), seen(r, lod + 1.5) * 1.3, fresnel(c, 1.333)) + SUN_RGB * glint;
}
// The film hangs one broad soft light above the lens that only wet things mirror. It draws the bright line along the upper edge of every drop.
vec3 panel(vec3 at, vec3 r, float soft) {
  const vec3 P = vec3(-26.0, 92.0, -128.0), N = vec3(0.1628, -0.5760, 0.8014), X = vec3(0.9800, 0.0, -0.1991);
  vec3 c = (viewMatrix * vec4(at, 1.0)).xyz, d = mat3(viewMatrix) * r; float down = dot(d, N); if (down > -0.02) return vec3(0.0);
  vec3 h = c + d * (dot(P - c, N) / down) - P; vec2 a = abs(vec2(dot(h, X), dot(h, cross(N, X))));
  return vec3(4.2, 3.53, 2.27) * smoothstep(80.0 + soft, 80.0 - soft, a.x) * smoothstep(40.0 + soft, 40.0 - soft, a.y) * min(40.0 / soft, 1.0);
}
// The other drops around it, small in its picture: each only a bright edge and a point of light. They stay in their places in the forest while we fly.
vec3 crowd(vec3 at, vec3 o) {
  vec2 p = (at + o * 64.0).xy / 8.5, j = floor(p); vec3 k = fract(sin(vec3(dot(j, vec2(12.99, 78.23)), dot(j, vec2(39.35, 11.14)), dot(j, vec2(73.16, 52.24)))) * 43758.5); vec2 f = (p - j - 0.5 - (k.xy - 0.5) * 0.62) / (0.05 + 0.15 * k.z * k.z); float q = dot(f, f);
  return q > 1.0 ? vec3(0.0) : vec3(1.0, 0.92, 0.62) * (0.34 * smoothstep(0.35, 0.95, q) * (0.35 + 0.65 * smoothstep(-0.4, 0.9, f.y)) + 0.9 * exp(-22.0 * dot(f - vec2(0.35, -0.45), f - vec2(0.35, -0.45))));
}
/** A ball of water that hangs in the air, as clear as the film's glass: the forest on its head, the sun in it with its glow, and the broad light above. pixels: its radius on the screen; what is finer than a pixel keeps its light and gets wider. */
vec3 hanging(vec3 n, vec3 v, vec3 at, float pixels, float sun) {
  vec3 o = throughBall(n, v), r = reflect(-v, n); float c = abs(dot(n, v)), lod = max(log2(uScreen.y * 0.20 / max(pixels, 1.0)), 0.0), off = dot(o, -v), to = degrees(acos(clamp(dot(o, SUN), -1.0, 1.0)));
  float lobe = min(900.0, 1.8 * pixels * pixels), skin = min(900.0, pixels * pixels / 14.0), a = max(2.4, 34.0 / pixels), b = max(7.0, 34.0 / pixels);
  float glint = sun * 3.0 * lobe / 900.0 * exp((dot(o, SUN) - 1.0) * lobe) + mix(0.40, 1.0, sun) * (5.0 / (a * a) * exp(-to / a) + 36.0 / (b * b) * exp(-to / b)), f = fresnel(c, 1.333);
  return mix(seen(o, lod) * vec3(1.20, 1.26, 1.10) * mix(0.55, 1.0, smoothstep(0.15, 0.80, off)) + crowd(at, o) * smoothstep(9.0, 40.0, pixels) * smoothstep(0.2, 0.7, off), seen(r, lod + 1.0) + panel(at, r, 2.0 + 500.0 / pixels), f) + SUN_RGB * (glint * (1.0 - f) + sun * 34.0 * f * skin / 900.0 * exp((dot(r, SUN) - 1.0) * skin));
}
`

// Round things drawn on small squares that face us: exact outlines at any size for four corners each.
const facing = /* glsl */ `
${EXACT}
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float uPixel;
in vec2 corner; out vec2 vP; out vec3 vMiddle, vX, vY; out float vSeen, vPixels, vSoft;
#ifdef LATE
uniform float uFocus, uOpening, uFocal;
#endif
// c: middle, r: radius
void face(vec3 c, float r) {
  vec3 to = cameraPosition - c; float d = length(to), big = max(r, 0.75 * uPixel * d), blur = 0.0; to /= d;
  #ifdef LATE
  blur = 0.5 * uFocal * uOpening * abs(1.0 / uFocus - 1.0 / d) * uPixel * d; big = sqrt(big * big + blur * blur);
  #endif
  vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), to)), y = cross(to, x);
  vP = corner * 1.05; vMiddle = c; vX = x; vY = y; vSoft = blur / (blur + r); vPixels = r / (uPixel * d); vSeen = min(r * r / (big * big), 1.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(c + (x * vP.x + y * vP.y) * big, 1.0);
}`

/** For what is painted after the lens has put the air in: the light of the air behind a place and in front of it, in a few steps of the lens's own mist (lens.js). Once a corner is enough. Needs light, and lens.air as uniforms. */
export const airy = /* glsl */ `
uniform float uMist, uExposure, uReach, uAir; uniform int uShafts; uniform vec4 uShaft[14]; uniform float uShaftLight[14];
// The shafts laid by hand: how much of their light lies on a line of sight up to two distances.
vec2 shafts(vec3 v, vec2 d) {
  float b = dot(v, SUN), s2 = max(1.0 - b * b, 0.0144), sn = sqrt(s2), a = 0.5 / max(sn, 0.17); vec3 side = normalize(cross(v, SUN)); vec2 sum = vec2(0.0);
  for (int k = 0; k < uShafts; k++) { vec3 q = cameraPosition - uShaft[k].xyz; float off = dot(q, side) / uShaft[k].w, near = (b * dot(q, SUN) - dot(q, v)) / s2, w = sn / uShaft[k].w * 1.2; sum += exp(-off * off) * max(0.5 * (tanh(clamp((d - near) * w, -20.0, 20.0)) + tanh(clamp(near * w, -20.0, 20.0))), 0.0) * uShaftLight[k] * a * a; }
  return sum;
}
// far: how far away the forest is in that direction. back and front: rgb is the light the air adds there, a what it leaves of the light behind it.
void airAt(vec3 at, float far, out vec4 back, out vec4 front) {
  vec3 v = at - cameraPosition; float d = length(v), end = clamp(far, d + 1.0, 620.0); v /= d; vec2 whole = vec2(0.0), near = vec2(0.0);
  for (int k = 0; k < 8; k++) { float s = (float(k) + 0.5) / 8.0 * end; vec2 l = airSun(cameraPosition + v * s) * vec2(s < uReach ? 0.0005 : 0.0, 0.0016) * exp(-vec2(0.0005, 0.0016) * s) * end / 8.0; whole += l; near += l * clamp((d - s) / end * 8.0 + 0.5, 0.0, 1.0); }
  float c = dot(v, SUN), g = 0.78 * 0.0795775 * 0.4524 / pow(1.5476 - 1.48 * c, 1.5) + 0.22 * 0.077; vec2 m = 1.15 * pow(1.0 - exp(-0.0016 * vec2(far, d)), vec2(1.35)), q = 1.0 - exp(-0.0005 * vec2(far, d)), s = vec2(whole.y, near.y) * pow(max(vec2(whole.y, near.y), 1e-6) / 0.12, vec2(0.3)), thin = 1.0 - 0.6 * uMist * m, keep = thin * (1.0 - q), beams = shafts(v, vec2(far, d)) * thin;
  mat2x3 l; for (int k = 0; k < 2; k++) l[k] = vec3(0.00828, 0.02208, 0.01196) * q[k] * (0.85 + 0.55 * v.y) + vec3(2.3184, 1.3910, 0.3478) * (k == 0 ? whole.x : near.x) * g * uAir + vec3(1.0, 0.76, 0.35) * beams[k] + uMist * (m[k] * vec3(0.031, 0.043, 0.025) + s[k] * vec3(0.180, 0.133, 0.065)) / uExposure;
  front = vec4(l[1], keep.y); back = vec4(max(l[0] - l[1], 0.0) / keep.y, keep.x / keep.y);
}`

/** For what is painted after the lens has focused: is there something of the forest in front of it? */
export const late = /* glsl */ `
#ifdef LATE
uniform sampler2D uDepth, uNearer; uniform vec2 uNearFar; uniform float uFocus;
#ifndef DEEP
#define DEEP(z) z - 0.05
#endif
float behind() { float d = texture(uDepth, gl_FragCoord.xy / uScreen).r, n = uNearFar.x, f = uNearFar.y; return n * f / (f - d * (f - n)); }      // how far away the forest is here
bool hidden(vec3 p) { float z = -(viewMatrix * vec4(p, 1.0)).z; return behind() < DEEP(z); }
// How much of a place is not covered: a leaf close to the lens is a blur wider than itself, and hides what is behind it as softly.
float open(vec3 p) { return hidden(p) ? 0.0 : 1.0 - texture(uNearer, gl_FragCoord.xy / uScreen).a * smoothstep(0.5, 0.9, -(viewMatrix * vec4(p, 1.0)).z / uFocus); }
#endif
`
/** The film keeps the great drop and its leaf sharp from the front to the outline. So these two tell the lens that they lie closer to where it looks than they do; whatever sits on them is told the same as DEEP. */
export const crisp = { DEEP: '(z) z - clamp(z - uFocus, -0.9, 0.9) * 0.85', write: 'if (gl_FragCoord.w != 1.0) { float z = 1.0 / gl_FragCoord.w; z -= clamp(z - uFocus, -0.9, 0.9) * 0.85; gl_FragDepth = uNearFar.y * (z - uNearFar.x) / (z * (uNearFar.y - uNearFar.x)); } else gl_FragDepth = gl_FragCoord.z;' }
/** What everything needs that is painted after the lens has focused. */
export const lateUniforms = (lens) => ({ ...lens.glass, ...lens.view, ...lens.air, uNearer: lens.passes.focus.uniforms.uSoft })

/** Many small squares, one for each four numbers of data. */
export const each = (data, more, cells) => {
  const g = new THREE.InstancedBufferGeometry(), at = [], index = [], list = new THREE.InstancedBufferAttribute(data, 4)
  for (let j = 0; j <= cells; j++) for (let i = 0; i <= cells; i++) { at.push((i / cells) * 2 - 1, (j / cells) * 2 - 1); if (i && j) { const k = j * (cells + 1) + i, b = k - cells - 1; index.push(b - 1, b, k, b - 1, k, k - 1) } }
  g.setAttribute('corner', new THREE.Float32BufferAttribute(at, 2)); g.setIndex(index); list.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iDrop', list)
  for (const [name, own] of Object.entries(more)) g.setAttribute(name, new THREE.InstancedBufferAttribute(own, 4)); g.instanceCount = data.length / 4; return g
}
const painted = (g, lens, defines, uniforms, vertexShader, fragmentShader, order) => {
  const mesh = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, defines: { LATE: '', ...defines }, uniforms: { ...lateUniforms(lens), ...uniforms }, vertexShader, fragmentShader }))
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.userData.list = g.attributes.iDrop; return mesh
}
const head = `${EXACT}
uniform vec3 cameraPosition; in vec2 vP; in vec3 vMiddle, vX, vY; out vec4 colour;
${light}
${surface}
${film}
${water}
${late}`

/** Small drops that sit on something, for lens.fine: four numbers each, middle and radius. glint: the sun in them, as lobe, peak and shine on the skin. move: GLSL that may shift the middle c and the radius r. clings: they hang on something that shows through them. */
export function droplets(shared, lens, data, { start = '', move = '', uniforms = {}, order = 5, glint = [60, 9, 3], deep = null, clings = false } = {}) {
  return painted(each(data, {}, 1), lens, clings ? { CLINGS: '' } : {}, { ...shared, ...uniforms }, `${facing}
in vec4 iDrop; ${start}
void main() { vec3 c = iDrop.xyz; float r = iDrop.w; ${move} if (r < 1e-4) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } face(c, r); }`, `${deep ? `#define DEEP${deep}\n` : ''}${head}
in float vSeen, vPixels, vSoft;
void main() {
  float free = open(vMiddle), q = length(vP), px = fwidth(q), a = 1.0 - smoothstep(1.0 - px, 1.0 + 0.2 * px, q); if (min(free, a) < 0.01) discard;
  vec3 v = normalize(cameraPosition - vMiddle), n = normalize(vX * vP.x + vY * vP.y + v * sqrt(max(1.0 - q * q, 0.0))); float sun = max(sunAt(vMiddle), 0.12);
  float fine = smoothstep(6.0, 40.0, vPixels), glint = mix(glintOf(n, v, ${glint.map((x) => x.toFixed(1)).join(', ')}), glintOf(n, v, 420.0, 30.0, 12.0), fine) * sun;
  #ifdef CLINGS
  // It hangs on something: what stands close behind it is what it shows, turned about and a little darker; where nothing does, the ground on top and the sky below
  vec4 m = projectionMatrix * viewMatrix * vec4(vMiddle, 1.0); float R = vPixels * m.w * 2.0 / (uScreen.y * projectionMatrix[1][1]), gap = behind() - m.w, c = max(dot(n, v), 0.0), turn = 1.0 - c, f = fresnel(c, 1.333), sky = min(openness(vMiddle), 1.6), on = smoothstep(1.0 + 40.0 * R, 8.0 * R, gap);
  vec3 o = throughBall(n, v), r = reflect(-v, n); vec4 s = projectionMatrix * viewMatrix * vec4(vMiddle + o * (max(gap, 0.0) + R) / max(dot(o, -v), 0.35), 1.0);
  vec3 w = mix(around(o, 0.10) * sky * 1.2, textureLod(uBehind, s.xy / s.w * 0.5 + 0.5, 0.0).rgb * vec3(0.84, 0.90, 0.88), on) * (1.0 - 0.7 * ease(0.55, 0.80, turn));
  colour = vec4(mix(mix(w, around(r, 0.15) * sky, f) + SUN_RGB * glint * (1.0 - 0.9 * on), textureLod(uBehind, gl_FragCoord.xy / uScreen, 2.0).rgb * 0.9 + SUN_RGB * sun * 0.3 * (1.0 - on) * smoothstep(0.05, 0.5, dot(-v, SUN)), vSoft * vSoft), a * vSeen * free);
  #else
  colour = vec4(mix(drop(n, v, vPixels, glint), seen(-v, 4.0) + SUN_RGB * sun * ${(glint[1] * 0.02).toFixed(2)} * smoothstep(0.05, 0.5, dot(-v, SUN)), vSoft * vSoft), a * vSeen * free);      // out of focus only its light is left
  #endif
}`, order)
}

/** Drops in the air, for lens.fine: four numbers each, middle and radius. They know how far they are out of focus and how far they move across the picture while the shutter is open: what hangs is a ball of water, what falls is stretched, and at full speed a thread of light. cells: how finely the air that a drop shows is laid over it. more: four more numbers a drop, by name. move: GLSL that may shift the middle c, the radius r and set l, half the way it falls while the shutter is open. */
export function rain(shared, lens, data, { start = '', move = '', uniforms = {}, order = 5, more = {}, cells = 1 } = {}) {
  const { uWas, uShutter } = lens.passes.smear.uniforms
  return painted(each(data, more, cells), lens, { AIRY: '' }, { ...shared, ...uniforms, uWas, uShutter }, `${EXACT}
uniform mat4 viewMatrix, projectionMatrix, uWas; uniform vec3 cameraPosition; uniform float uPixel, uFocus, uOpening, uFocal, uShutter; uniform sampler2D uBehind;
in vec2 corner; in vec4 iDrop; ${Object.keys(more).map((name) => `in vec4 ${name};`).join(' ')} out vec2 vP; out vec3 vMiddle, vX, vY; out vec4 vBack, vFront; flat out vec4 vSize; flat out float vSun; flat out vec3 vThread; ${light} ${airy} ${where} ${start}
void main() {
  vec3 c = iDrop.xyz; float r = abs(iDrop.w), l = 0.0;
  ${move}
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (r < 1e-4) return;
  vec3 to = cameraPosition - c; float d = length(to), px = uPixel * d, blur = 0.5 * uFocal * uOpening * abs(1.0 / uFocus - 1.0 / d) * px; to /= d;
  vec4 m = projectionMatrix * viewMatrix * vec4(c, 1.0), was = uWas * vec4(c, 1.0); vec2 flat2 = vec2(projectionMatrix[0][0], projectionMatrix[1][1]); if (m.w < 0.6 || max(abs(m.x) - m.w - (l + r + blur) * flat2.x, abs(m.y) - m.w - (l + r + blur) * flat2.y) > 0.0) return;
  // the way it takes across the picture: its fall and our own flight
  vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), to)), y = cross(to, x), go = vec3(0.0, l, 0.0); if (was.w > 0.6) { vec2 s = clamp((m.xy / m.w - was.xy / was.w) * uShutter * 0.5, -0.2, 0.2) * m.w / flat2; go += transpose(mat3(viewMatrix)) * vec3(s, 0.0) * (l > 0.0 ? 1.0 : step(0.0, r)); }
  vec2 w = vec2(dot(go, x), dot(go, y)); float L = length(w), own, big, seen; vec3 X = x, Y = y; bool runs = L > 0.12 * r + 0.5 * blur;
  if (runs) {                                                 // drawn as the film draws falling rain: a ball of glass, as much thinner as it is longer
    r = mix(r, min(r, 0.20 + 0.1 * r), smoothstep(3.0, 9.0, l / r)); own = r * pow(r / (r + l), 0.70); big = sqrt(pow(max(own, 0.75 * px), 2.0) + blur * blur); w /= L; Y = x * w.x + y * w.y; X = x * w.y - y * w.x;
    seen = min(own / big, 1.0) * min((r + l) / (r + L), 1.0); float soft = min(sqrt(blur * blur + 0.36 * px * px) / big, 1.0); vSize = vec4(big / (big + L), own / px, seen, soft);
    vP = corner * (1.0 + soft * vec2(1.0, vSize.x)); gl_Position = projectionMatrix * viewMatrix * vec4(c + X * vP.x * big + Y * (big + L) * vP.y, 1.0);
  } else {
    float b = sqrt(blur * blur + 0.36 * px * px) / r; seen = min(1.0 / (b * b), 1.0); vSize = vec4(0.0, r / px, seen, b);
    vP = corner * (1.0 + b); gl_Position = projectionMatrix * viewMatrix * vec4(c + (X * vP.x + Y * vP.y) * r, 1.0);
  }
  vMiddle = c; vX = X; vY = Y; vSun = max(sunAt(c), 0.12); if (seen < 0.012) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  // a drop looks to the other side, the further out the wider
  vec3 e = -to; ${cells > 1 ? 'float q = min(length(corner), 0.97), a = runs ? 0.0 : 2.0 * (asin(q) - asin(q / 1.333)); if (a > 0.0) e = e * cos(a) - normalize(X * corner.x + Y * corner.y) * sin(a);' : ''}
  vec4 s = projectionMatrix * vec4(mat3(viewMatrix) * e, 1.0); vec2 uv = 1.0 - abs(mod(s.xy / max(s.w, 0.2) * 0.5 + 0.5, 2.0) - 1.0);
  vec4 back, front; airAt(cameraPosition + e * d, textureLod(uBehind, uv, 3.0).a, back, front); vBack = back; vFront = front;
  // A long thread bends light only sideways: it shows the mean of all that stands at its height, and the sun only where we look up as steeply as the sun stands
  if (runs) { vec3 mean = vec3(0.0); for (int k = 0; k < 5; k++) { float w = float(k - 2) * 0.42; mean += textureLod(uBehind, whereSeen(vec3(cos(w) * e.x + sin(w) * e.z, e.y, cos(w) * e.z - sin(w) * e.x)), 5.0).rgb * 0.2; }
    float up = (e.y - SUN.y) / 0.26; vThread = (mean * back.a + back.rgb) * 0.94 + SUN_RGB * vec3(1.0, 0.86, 0.60) * SUN_E * smoothstep(0.15, 0.9, vSun) * 0.028 * exp(-up * up) * smoothstep(-0.1, 0.7, dot(normalize(e.xz), normalize(SUN.xz))); }
}`, `${head}
in vec4 vFront; flat in vec4 vSize; flat in float vSun; flat in vec3 vThread;
void main() {
  float free = open(vMiddle); if (free < 0.01) discard;
  vec3 v = normalize(cameraPosition - vMiddle), c; float sun = vSun, a;
  if (vSize.x > 0.0) {
    // a thread, drawn out to a point at both ends; where it is wide enough to see into, glass
    float glass = smoothstep(1.2, 3.2, vSize.y) * smoothstep(0.9, 0.4, vSize.w), s = length(vP), soft = vSize.w * length(vP * vec2(1.0, vSize.x)) / max(s, 1e-3);
    a = max(1.0 - vP.y * vP.y, 0.0) * sqrt(max(1.0 - vP.x * vP.x, 0.0)); c = vThread;
    if (glass > 0.0) { vec2 q = vP * min(1.0, 0.985 / max(s, 1e-3)); a = mix(a, 1.0 - smoothstep(1.0 - soft, 1.0 + soft, s), glass); c = mix(c, hanging(normalize(vX * q.x + vY * q.y * vSize.x + v * sqrt(1.0 - dot(q, q))), v, vMiddle, vSize.y, sun), glass); }
  } else {
    float s = length(vP), b = vSize.w, q = min(s / (1.0 + b), 0.985); a = 1.0 - smoothstep(abs(1.0 - b), 1.0 + b, s); if (a < 0.01) discard;
    vec3 n = normalize((vX * vP.x + vY * vP.y) * (q / max(s, 1e-4)) + v * sqrt(1.0 - q * q));
    c = b > 2.0 ? vec3(0.0) : hanging(n, v, vMiddle, 1.0 / sqrt(1.0 / (vSize.y * vSize.y) + 0.35 * b * b), sun); c = mix(c, seen(-v, 4.0) * 0.94 + sprayed(v) * vec3(1.0, 0.88, 0.66) * sun * mix(0.12, 0.26, smoothstep(0.2, 0.9, q)), smoothstep(0.7, 2.0, b));      // far out of focus only its light is left
  }
  if ((a *= vSize.z * free) < 0.004) discard;
  colour = vec4(c * vFront.a + vFront.rgb, a);
}`, order)
}
