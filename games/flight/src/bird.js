// The other hummingbird, feather by feather as in the film.
import * as THREE from 'three'
import { EXACT, SUN } from './glsl.js'
import { assemble, far, loadModels } from './models.js'
import { PLAIN, skin } from './skin.js'
import { RAMP, Veil, Wings } from './wings.js'
import { FEEL, along, wrap } from './flight.js'
import { TAU, clamp, distance, facing, lerp, seeded, settle, smooth, toward, zipEase, zipWay } from './maths.js'

const BEATS = 56.6                                            // wing beats a second: a little faster than ours
// One feather of the coat (../src/assets/bird.py, plume_mat). Its colour moves to shorter waves at a slant and goes out along the surface, where the brown barbs take the light.
// The film lights this bird with lamps of its own that the forest never shades: a sun at its back, the bright sky behind us, wide and lower, and a cool light from below for its face. The lamp that rides with us only softens.
const FEATHER = {
  vertexHead: 'uniform float uGorget; uniform vec3 cameraPosition; in vec4 iPlume, iPigment, iBody; out vec4 vPlume, vPig, vBody;',
  // no two feathers are alike: each has its own length, width and turn, and every corner of its outline sits a little out of place
  vertex: /* glsl */ `
  vPlume = iPlume; vPig = iPigment; vBody = vec4(mat3(modelMatrix) * iBody.xyz, iBody.w);
  vec3 r = fract(sin(vec3(dot(iAt.xyz, vec3(12.9, 78.2, 37.7)), dot(iAt.zxy, vec3(39.3, 11.1, 83.1)), dot(iAt.yzx, vec3(73.1, 52.2, 9.9)))) * 43758.5); vec2 out_ = fract(sin(vec2(3.7, 5.3) * float(gl_VertexID) + r.xy * 50.0) * 917.3) - 0.5;
  vec3 q = position.xyz * uExtent; if (aData.x > 0.9) q.xz *= 1.0 + 0.10 * out_; if (q.z < -0.95) q.z *= 0.93; q *= vec3(mix(0.84, 1.16, r.x), 1.0, mix(0.80, 1.18, r.y) * (1.0 - 0.12 * uGorget)); q.y -= 0.12 * (r.y - 0.5) * q.z;
  float turn = 0.55 * (r.z - 0.5), ct = cos(turn), st = sin(turn); q.xz = mat2(ct, st, -st, ct) * q.xz; vec3 m = normal.xyz; m.xz = mat2(ct, st, -st, ct) * m.xz;
  vHere = turnBy(iTurn, q * iSize.xyz * uCopy.y) + iAt.xyz * uCopy.x; n = turnBy(iTurn, m / max(iSize.xyz, 1e-3)); at = modelMatrix * vec4(vHere, 1.0);
  vec3 to = cameraPosition - (modelMatrix * vec4(iAt.xyz * uCopy.x, 1.0)).xyz; if (dot(vBody.xyz, to) < -0.35 * length(to) * length(vBody.xyz)) at = vec4(cameraPosition, 1.0);          // those on its far side are left out`,
  fragment: /* glsl */ `
in vec4 vPlume, vPig, vBody; uniform vec3 uRamp[24]; uniform vec4 uCoat, uHead; uniform vec2 uFace; uniform float uOwn, uGorget, uFrayed, uDown;      // uCoat: even, dark margin, lean, index; uHead: middle and size of the head, which stands in the light of the throat
uniform vec3 uLampWay[3], uLampLight[3];                      // sun, sky behind us, light from below; uOwn: our own face, with its own throat and quiet lamps
const float OWN_SKY = 0.18, OWN_GAIN = 8.0, BARBS = 0.13;                                     // a feather is no plate but rows of barbs, each turned a little: every glint is that much wider
vec3 structural(float nm, float c) { float p = sat((nm * sqrt(1.0 - (1.0 - c * c) / (uCoat.w * uCoat.w)) - 390.0) / 300.0) * 23.0; int i = min(int(p), 22); return mix(uRamp[i], uRamp[i + 1], p - float(i)); }
vec3 lamplight(vec3 way, float wide, vec3 front, vec3 through, float t, vec3 n, vec3 v, float a) {
  float nl = dot(n, way); vec3 c = ((1.0 - t) * front * max(nl, 0.0) + t * through * max(-nl, 0.0)) / PI; if (nl <= 0.0) return c;
  float nh = max(dot(n, normalize(v + way)), 0.0), k = 0.5 * a + 0.02, vis = 0.25 / ((nl * (1.0 - k) + k) * (max(dot(n, v), 0.03) * (1.0 - k) + k)); return c + nl * vis * (METAL * ggx(nh, sqrt(a * a + wide)) + FIRE * ggx(nh, sqrt(0.012 + wide)));
}
void main() {
  vec3 v = normalize(cameraPosition - vAt), n = normalize(vNormal), body = normalize(vBody.xyz); if (dot(n, v) < 0.0) n = -n;
  vec3 g = normalize(mix(n, body, uCoat.x)); if (dot(g, v) < 0.0) g = normalize(g - 1.02 * dot(g, v) * v);
  float edge = vData.x, along = vData.y, random = vPig.w, gain = 2.0 * vPlume.z, fire = 5.6 * vPlume.w, c = dot(g, v), side = abs(vHere.x); vec3 pig = vPig.rgb * vPig.rgb;
  // barbs run from the shaft to the margin and forwards; where they are finer than the picture, what is left of them is a quiet grain
  float barb = (along - 0.28 * edge) * 20.0, row = abs(fract(barb) - 0.5) * 2.0, ridge = mix(0.0, 0.5 - row * row, smoothstep(0.75, 0.30, fwidth(barb)));
  float fib = grain(vec3(barb * mix(0.9, 0.42, uFrayed) + random * 91.0, edge * 1.1, random * 37.0), 1.0), speck = grain(vec3(barb * 1.3, edge * 9.0, random * 71.0), 1.0), nm = 380.0 + 320.0 * vPlume.x;
  bool crown = uHead.w < 0.01;
  if (uOwn * uGorget > 0.5) {      // ruby glows low in the middle, blue on the side away from the sun, the rest sleeps (droplet.py, embers)
    nm = side < 0.54 ? 690.0 : mix(mix(424.0, 462.0, line01(0.54, 0.70, side)), 498.0, line01(0.70, 0.95, side)); float low = ease(0.55, -0.75, vHere.y + (crown ? 0.42 : 0.0));
    fire *= 4.3 * (side < 0.54 ? 0.030 + (crown ? 0.45 : 0.080) * low : 0.016 + (crown ? 0.18 : 0.065) * low * ease(-0.2, 0.7, vHere.x)); pig = vec3(0.018, 0.004, 0.012);
  }
  vec3 col = mix(structural(nm + 14.0 * (fib - 0.5) + 60.0 * (speck - 0.5), c), vec3(0.55, 0.47, 0.30), 0.09);
  float face = ease(uFace.x, uFace.y, c), margin = uFrayed > 0.5 ? ease(0.50, 1.02, edge * 0.92 + 0.62 * (fib - 0.5)) : ease(0.88 - 0.30 * uCoat.y, 0.97, edge + 0.10 * (fib - 0.5)), show = vPlume.y * (1.0 - mix(0.92, 0.74, uFrayed) * margin), tucked = max(mix(mix(0.54, 0.66, uFrayed), 1.0, ease(0.40, 0.74, along)), vBody.w);
  float tone = (0.86 + 0.12 * ridge) * mix(0.74, 1.04, line01(0.30, 0.70, fib)) * mix(0.80, 1.16, line01(0.30, 0.70, speck)) * mix(mix(0.62, 0.72, uFrayed), 1.14, random) * tucked; tone *= uFrayed < 0.5 ? mix(0.80, 1.14, line01(0.0, 0.86, edge)) + 0.22 * ease(0.70, 0.88, edge) : 1.22 - 0.34 * edge * edge;      // a small pad: lighter in the middle, and no line round it
  if (uGorget * (1.0 - uOwn) > 0.5) { tone *= 0.98 - 0.42 * edge * edge; col = mix(col, vec3(0.52, 0.12, 0.74) * dot(col, vec3(0.4)), 0.55 * ease(0.45, 0.90, fract(random * 7.3))); }      // the film's throat is deep violet, and a feather here and there is pink
  float pale = line01(0.006, 0.040, pig.g); vec3 shiny = col * tone * gain * mix(0.30, 1.0, face), f = mix(pig * tone, shiny, show * mix(0.06, 1.0, face));
  if (uFrayed < 0.5) f = mix(f, mix(pig * vec3(5.5, 4.8, 3.6), mix(shiny, vec3(0.24, 0.28, 0.12), 0.5), face), ease(0.80, 0.98, edge) * mix(0.70, 0.10, face) * pale);
  float t = max((0.05 + 0.60 * ease(0.93, 1.0, edge)) * mix(0.10, 1.0, pale), 0.45 * margin * uFrayed), metal = 0.90 * show * face, a = mix(0.62, 0.36, face); a *= a; vec3 through = mix(pig, vec3(0.84, 0.56, 0.22), 0.80);
  if (uDown > 0.5) { f = pig * mix(0.80, 1.0, along) * mix(0.85, 1.15, fib) * tucked; through = mix(f, vec3(0.95, 0.78, 0.50), 0.25); t = 0.52; metal = 0.0; fire = 0.0; show = 0.0; }
  // between two feathers lies shade; a frayed margin melts into it. And barbs shade each other: about half of the light is lost between them
  float gap = uFrayed > 0.5 ? 0.50 * ease(0.30, 1.10, edge + 0.4 * (fib - 0.5)) : 0.30 * ease(0.62, 1.05, edge + 0.5 * (fib - 0.5)); METAL = f * metal; FIRE = col * (show * face * face * face * fire * tone); f *= 1.0 - metal; f += vec3(1.0, 0.76, 0.42) * 0.05 * (1.0 - face) * pale;
  // the head hangs over the throat: it hides the sky behind us from what is under it, and some of all other light
  vec3 to = uHead.xyz - vAt; float d2 = dot(to, to), b = dot(to, uLampWay[1]), under = uHead.w > 0.0 && b > 0.0 ? smoothstep(uHead.w * 0.72, uHead.w * 1.25, sqrt(max(d2 - b * b, 0.0))) : 1.0, open = 1.0 - 0.8 * sat(dot(body, to) / sqrt(d2)) * min(uHead.w * uHead.w / d2, 1.0);
  vec3 l = uLamp.xyz - vAt; float far = dot(l, l), sky = openness(vAt) * mix(1.0, OWN_SKY, uOwn), with = uLamp.w * (1.0 - uOwn) / far; l /= sqrt(far);
  vec3 r = reflect(-v, g), s = lamplight(uLampWay[0], BARBS, f, through, t, g, v, a) * uLampLight[0] * smoothstep(-0.15, 0.25, dot(body, uLampWay[0])) + lamplight(uLampWay[1], BARBS + 0.02, f, through, t, g, v, a) * uLampLight[1] * under * smoothstep(-0.20, 0.20, dot(body, uLampWay[1])) + lamplight(uLampWay[2], BARBS + 0.03, f, through, t, g, v, a) * uLampLight[2];
  s += (((1.0 - t) * f * skyOn(g) + t * through * skyOn(-g)) * sky + (1.0 - t) * f * max(dot(g, l), 0.0) * vec3(0.86, 1.0, 0.92) * with) * open / PI + (around(r, 0.62) * METAL + around(r, 0.72) * FIRE) * min(sky, 1.6) * open;
  colour = vec4(s * 0.55 * (1.0 - gap) * mix(1.0, OWN_GAIN * (uGorget < 0.5 ? 1.0 : crown ? 2.2 : side < 0.54 ? 4.6 : 4.6 + 6.0 * ease(0.0, 0.6, vHere.x)), uOwn), 1.0);      // the drop swallows most of the light of our face
}`,
}

const COAT = { head_feathers: 0.70, head_gorget: 0.80, body_feathers: 0.74, body_gorget: 0.80 }      // where every feather has a brother, and how much smaller both are for it

/** A finer coat for nothing: every feather gets a brother half a row further on and half a feather to the side, and both are smaller for it. */
function brothers(model, names) {
  const nodes = model.nodes.map((node) => {
    if (!names.includes(node.name)) return node
    const { attributes: a, n, extent, size } = node.copies, q = new THREE.Quaternion(), at = new THREE.Vector3(), d = new THREE.Vector3(), double = Object.fromEntries(Object.entries(a).map(([k, s]) => { const all = new s.array.constructor(2 * s.array.length); all.set(s.array); all.set(s.array, s.array.length); return [k, new THREE.InstancedBufferAttribute(all, s.itemSize, s.normalized)] }))
    for (let i = 0; i < n; i++) {
      q.fromBufferAttribute(a.iTurn, i); at.fromBufferAttribute(a.iAt, i); d.set((i % 2 ? 0.26 : -0.26) * a.iSize.getX(i), 0, -0.21 * a.iSize.getZ(i)).multiplyScalar(size / extent).applyQuaternion(q); at.add(d).clampScalar(-1, 1); double.iAt.setXYZ(n + i, at.x, at.y, at.z)
    }
    return { ...node, copies: { ...node.copies, n: 2 * n, attributes: double } }
  })
  // what shows of the skin between them is shade, also where it is white
  for (const g of model.geos) if (g.look === 'bird_skin' && g.attributes.aFront) { const a = g.attributes.aFront.array; for (let i = 0; i < a.length; i++) if (i % 4 < 3) a[i] = Math.min(a[i], [54, 50, 40][i % 4]) }
  return { ...model, nodes }
}

/**
 * Loose ends of barbs all over its coat (bird.py, wisps): unseen from the front, a gold line along its outline where the sun behind it gets caught in them. Finer than any point of the picture, so each is drawn
 * one point wide and as faint as it is thin, into the picture of the wings. coat: [name of the feathers, share that has some, cm above them, length, longest, hairs]
 */
function wisps(model, shared, uniforms, name, many, lift, long, most) {
  const c = model.nodes.find((q) => q.name === name).copies, r = seeded(7), g = new THREE.InstancedBufferGeometry(), foot = [], tip = [], face = [], get = (k, i) => [0, 1, 2, 3].map((j) => c.attributes[k].getComponent(i, j)), q = new THREE.Quaternion(), HAIRS = 5
  for (let i = 0; i < c.n; i++) {
    const at = new THREE.Vector3(...get('iAt', i)).multiplyScalar(c.extent); if (r() > many || (/head/.test(name) && (at.z < -1.45 || Math.hypot(Math.abs(at.x) - 0.74, at.y - 0.57, at.z + 1.37) < 0.62))) continue      // none by the eyes and the beak
    const size = get('iSize', i)[2] * c.size, body = new THREE.Vector3(...get('iBody', i)).normalize(); q.set(...get('iTurn', i)); const along = new THREE.Vector3(0, 0, -1).applyQuaternion(q), side = along.clone().cross(body).normalize(), L = Math.min(size * long, most)
    at.addScaledVector(body, lift).addScaledVector(along, size * 0.5)
    for (let k = 0; k < HAIRS; k++) {
      const turn = (r() + r() + r() - 1.5) * 0.9, up = 0.28 + (r() + r() - 1) * 0.35, own = L * (0.45 + 0.65 * r()), way = along.clone().multiplyScalar(Math.cos(turn)).addScaledVector(side, Math.sin(turn)).addScaledVector(body, up).normalize(), p = at.clone().addScaledVector(side, (r() - 0.5) * 1.5 * L).addScaledVector(along, (r() - 0.6) * L)
      foot.push(...p); tip.push(...p.addScaledVector(way, own)); face.push(...body)
    }
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.instanceCount = foot.length / 3
  for (const [k, a] of Object.entries({ iFoot: foot, iTip: tip, iFace: face })) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), 3))
  const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...shared, ...uniforms, uThick: { value: 0.0065 * L0(name) * (13 / HAIRS) } },
    vertexShader: /* glsl */ `${EXACT} uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 cameraPosition, uEdgeWay, uEdge; uniform float uPixel, uThick; in vec3 position, iFoot, iTip, iFace; out vec4 vInk; out float vDeep;
const vec3 SUN = vec3(${SUN.join(', ')});
void main() {
  vec3 p = (modelMatrix * vec4(mix(iFoot, iTip, position.x), 1.0)).xyz, way = normalize(mat3(modelMatrix) * (iTip - iFoot)), body = normalize(mat3(modelMatrix) * iFace), v = cameraPosition - p; float d = length(v), wide = uThick * (1.0 - 0.75 * position.x), px = uPixel * d; v /= d;
  // the body hides the sun from all that lies on our side of it, and barbs that hang in shade do not show
  float a = smoothstep(0.0, 0.45, dot(body, uEdgeWay)), b = smoothstep(0.0, 0.45, dot(body, SUN)), pass = sqrt(max(1.0 - pow(dot(way, uEdgeWay), 2.0), 0.0)), far = sqrt(max(1.0 - pow(dot(way, SUN), 2.0), 0.0));
  vec3 c = vec3(1.0, 0.80, 0.46) * 0.052 * (uEdge * a * pass + vec3(11.0, 8.8, 5.94) * b * far); float cover = min(wide / px, 1.0) * max(a, 0.6 * b);
  vInk = vec4(c * cover, cover); vDeep = d; vec4 at = viewMatrix * vec4(p + normalize(cross(way, v)) * position.y * 0.5 * max(wide, px), 1.0); vDeep = -at.z; gl_Position = projectionMatrix * at;
}`,
    fragmentShader: /* glsl */ `${EXACT} uniform sampler2D uDepth; uniform vec2 uNearFar, uSheet; in vec4 vInk; in float vDeep; out vec4 colour;
void main() { float d = texture(uDepth, gl_FragCoord.xy * uSheet).r, n = uNearFar.x, f = uNearFar.y; colour = vInk * smoothstep(-0.12, 0.0, n * f / (f - d * (f - n)) - vDeep); }`,
  }))
  m.frustumCulled = false; m.renderOrder = 5; return m
}
const L0 = (name) => (/head/.test(name) ? 0.055 : 0.17)       // how long such a barb is, which says how thick it is

// A round, wet, black eye: brown iris in its depth, and on it the whole forest and the bright sky above. The lids are drawn on it: they meet a little below the middle, the lower one does most of the way.
const EYE = {
  vertexHead: 'out float vTall;', vertex: 'vTall = normalize(n).y;',
  sheet: /* glsl */ `
in float vTall; uniform float uBlink; uniform vec3 uGlint;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float shut = max(smoothstep(-0.05, 0.05, mix(-1.15, -0.02, uBlink) - vTall), smoothstep(-0.05, 0.05, vTall - mix(1.15, -0.06, uBlink)));
  if (shut > 0.5) { float fold = 0.5 + 0.5 * sin(vTall * 46.0); return Sheet(vec3(0.095, 0.076, 0.056) * (0.75 + 0.35 * fold), vec3(0.0), 0.0, 0.45, 0.35, 0.1, vec3(0.0)); }
  float r = vData.x, spin = vData.y; vec3 iris = mix(vec3(0.030, 0.014, 0.006), vec3(0.085, 0.036, 0.012), 0.5 + 0.5 * sin(spin * 160.0)) * ease(0.58, 0.64, r) * ease(0.90, 0.80, r);
  vec3 up = reflect(-v, n); float pane = smoothstep(0.55, 0.90, dot(up, normalize(vec3(-0.35, 0.85, 0.40)))), glint = smoothstep(0.955, 0.985, dot(up, uGlint));
  return Sheet(vec3(0.0034, 0.002, 0.0014) + iris, vec3(0.0), 0.0, 0.3, 1.0, 0.03, vec3(0.86, 0.95, 1.0) * (0.10 * pane + 1.1 * glint));
}`,
}

// Tail blades: brown with a blue green shine on their upper side.
const TAIL = {
    sheet: /* glsl */ `
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float rib = smoothstep(0.10, 0.02, vData.x), c = abs(dot(n, v)); vec3 f = vFront.rgb * vFront.rgb * mix(1.0, 0.4, rib), g = vThrough.rgb * vThrough.rgb; float green = smoothstep(0.02, 0.10, vFront.g - vFront.b);      // the small feathers on its root
  vec3 shine = mix(mix(vec3(0.010, 0.066, 0.27), vec3(0.014, 0.105, 0.205), c), vec3(0.02, 0.16, 0.05), green) * ease(0.25, 0.75, c) * (under ? 0.35 : 1.0) * (1.0 - rib); METAL = shine * 0.8; PLATES = 0.5; SPEC *= 0.25;
  return Sheet(f * 0.35 + shine * 0.25, g * vec3(0.35, 0.5, 0.9), min(vFront.a, 0.2), 0.45, 0.0, 0.2, vec3(0.0));
}`,
}

const KEY = new THREE.Vector3(-0.45, 0.43, 0.78).normalize()     // where the bright sky behind us stands while we look along the way
// The chase, in its own seconds. While it waits for us: how long it does a thing, and how much longer by chance; swing: cm to either side as it dances, and how long one swing takes; tired: how long before it leaves us it has had enough; near: cm, it does not let us come nearer slowly
const WAIT = { over: [0.6, 0.35], there: [0.24, 0.1], dance: [0.72, 0], swing: [4.2, 0.24], tired: 0.81, near: 24, turns: ['dance', 'there', 'over', 'dance', 'over', 'there'] }
// The fright: jump: it is thrown back; hang: until then it hangs before our eyes; off: then it needs so long to where it waits next; far: cm from our eyes, clear: and never nearer than this on its way off. Where that can be, to the side as a share of half the picture's width, and up as an angle, best first: beside the flower in a wide picture; above it in an upright one, but beside a heliconia, whose stalk climbs through the picture. blue: and so many cm it keeps from the blue butterfly, which dances above the flower
const FRIGHT = {
  jump: 0.1, hang: 0.28, off: 0.34, far: 23, clear: 14,
  wide: { blue: 5, to: [[0.72, 0.18], [0.72, 0.24], [0.6, 0.18], [0.6, 0.24], [0.6, 0.06], [0.72, 0.08], [0.45, 0.23], [0.72, -0.05]] },
  tall: { blue: 13, to: [[0.35, 0.65], [0, 0.65], [0.6, 0.65], [0.62, 0.5], [0.62, 0.35], [0.62, 0.2], [0.6, 0.05], [0.6, -0.35], [0.4, -0.5]] },
  stalk: { blue: 5.5, to: [[0.62, 0.2], [0.6, 0.08], [0.62, 0.35], [0.6, -0.3]] },
}
const turned = (f, roll) => { const z = f.clone().normalize().negate(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll)) }
const lineTo = (a, b, u) => [a[0] + (b.x - a[0]) * u, a[1] + (b.y - a[1]) * u, a[2] + (b.z - a[2]) * u]
const aim = (y, p) => new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p))

export class OtherBird {
  static async open(base, places, shared, stage) { return new OtherBird((await loadModels(base, ['other_bird'])).other_bird, shared, stage) }

  constructor(model, shared, stage) {
    const u = (value) => ({ value }), keep = [0.34, 0.34, 0.34], ramp = RAMP.map((c) => new THREE.Vector3(...c)); this.lid = u(0); this.skull = u(new THREE.Vector4(0, 0, 0, 1.15))
    this.way = [new THREE.Vector3(...SUN), KEY.clone(), new THREE.Vector3(0, -1, 0)]; this.sun = new THREE.Vector3(1, 0.8, 0.54).multiplyScalar(11); this.key = this.sun.clone(); this.chin = new THREE.Vector3(0.92, 0.88, 1).multiplyScalar(3)
    this.lamps = { head: [this.sun, this.key, this.chin], body: [this.sun, this.key, new THREE.Vector3()] }; const other = { way: [...this.way], head: [...this.lamps.head], body: [...this.lamps.body] }, V = (x, y, z, k = 1) => new THREE.Vector3(x, y, z).multiplyScalar(k)
    // our own face has lamps of its own (droplet.py, own_light): a soft one from above for the crown, a trace on the face, a cold breath on one side; the breast gets no more than an ember
    const ours = { way: [V(-3.4, 7.2, -3.4).normalize(), V(1.5, 2.5, -9).normalize(), V(6, -1, -6).normalize()], head: [V(1, 0.97, 0.82, 2.1), V(0.96, 1, 0.86, 0.42), V(0.62, 0.92, 1, 0.045)], body: [V(0, 0, 0), V(1, 0.86, 0.66, 0.05), V(0.62, 0.92, 1, 0.045)] }; let own = 0
    const wear = (v) => { own = v; const l = v ? ours : other; l.way.forEach((w, i) => { this.way[i] = w }); for (const k of ['head', 'body']) l[k].forEach((c, i) => { this.lamps[k][i] = c }) }
    this.own = { get value() { return own }, set value(v) { wear(v) } }
    this.bird = assemble(brothers(model, Object.keys(COAT)), (look, geo, node) => {
      const m = model.looks[look]
      if (/feathers|gorget|down/.test(look)) return skin(shared, FEATHER, geo, node.copies, { keep, uniforms: { uCopy: u(new THREE.Vector2(node.copies.extent, node.copies.size * (COAT[look] ?? 0.92))), uRamp: u(ramp), uCoat: u(new THREE.Vector4(m.even ?? 0.5, m.margin ?? 0.22, m.lean ?? 0, m.index ?? 2.55)), uFace: u(new THREE.Vector2(...(m.face ?? [0.3, 0.92]))), uOwn: this.own, uGorget: u(/gorget/.test(look) ? 1 : 0), uDown: u(look === 'down' ? 1 : 0), uFrayed: u(look === 'body_feathers' ? 1 : 0), uHead: /^head/.test(look) ? u(new THREE.Vector4()) : this.skull, uLampWay: { value: this.way }, uLampLight: { value: this.lamps[/^head/.test(look) ? 'head' : 'body'] } } })
      if (look === 'bird_eye') return skin(shared, EYE, geo, null, { keep: [0, 0, 0], side: THREE.FrontSide, uniforms: { uBlink: this.lid, uGlint: { value: this.way[1] } } })
      if (look === 'bird_tail') { const m = skin(shared, TAIL, geo, null, { keep, defines: { PLUMAGE: '' } }); this.fan = m.uniforms.uMorph; return m }
      if (/vane|covert/.test(look)) return null
      return skin(shared, PLAIN, geo, null, { keep, spec: look === 'bird_beak' ? 0.5 : 0.2 })
    })
    this.root = this.bird.root; this.head = this.bird.node('head'); this.tail = this.bird.node('tail'); this.neck = this.head.position.clone(); this.coat = this.bird.meshes().filter((o) => COAT[o.name])
    // it always flies with a sun of its own at its back, which no leaf shades (../src/film.py, StrangerSun)
    this.veil = new Veil({ lens: stage.lens, shared, order: -1, size: stage.quality.detail > 0.6 ? 1 : 0.66 }); stage.lens.front.add(this.veil.sheet); this.sharp = this.veil.size
    this.wings = new Wings(shared, model, {
      at: [1.62, 0.78, -1.4], pose: { front: [26, 62, 34], back: [14, 100, -46] }, real: 0, key: [SUN, [11, 8.8, 5.94]], hides: this.veil.hides,
      blur: { n: 13, cover: [0.070, 0.22, 0.34], gold: [[0.42, 0.27, 0.12], [1.0, 0.74, 0.36]], bare: [0.16, 0.5], glow: 0.05, arm: [0.46, 0.34, 0.5], ends: 1, tip: 0.1, warm: [1.15, 0.98, 0.76] },
    })
    this.edge = { uEdgeWay: u(new THREE.Vector3(0, 1, 0)), uEdge: u(new THREE.Vector3()) }
    this.wisps = [wisps(model, shared, { ...this.edge, ...this.veil.hides }, 'head_feathers', 0.45, 0.03, 0.42, 0.075), wisps(model, shared, { ...this.edge, ...this.veil.hides }, 'body_feathers', 0.16, 0.03, 0.46, 0.17)]
    this.scene = new THREE.Scene(); this.scene.add(this.root); this.veil.scene.add(this.wings.root, ...this.wisps); this.wisps.forEach((m) => { m.matrixAutoUpdate = false }); this.show(false)
    this.beat = 0; this.random = seeded(21); this.fresh = true; this.mood = Object.fromEntries(['eye', 'was', 'way', 'here', 'hop', 'goal', 'from', 'place', 'via', 'aside', 'nook', 'over', 'to', 'right', 'flee', 'end', 'sway'].map((k) => [k, new THREE.Vector3()])); this.mood.frame = new THREE.Quaternion(); this.mood.back = new THREE.Quaternion()
  }

  show(yes) { this.scene.visible = this.root.visible = this.veil.sheet.visible = yes }

  /** Stand so that the head is at a place: beak along nose, body along the other way, rolled by bank. */
  stand(at, nose, body, bank, turn = 0) { this.pose(at, turned(body, bank), turned(nose, bank + turn)) }
  pose(at, body, head) {
    this.root.quaternion.copy(body); this.head.quaternion.copy(body).invert().multiply(head)
    this.root.position.copy(at).sub(this.neck.clone().applyQuaternion(body)); this.root.updateMatrixWorld(true)
    this.wings.root.position.copy(this.root.position); this.wings.root.quaternion.copy(body); this.wings.root.updateMatrixWorld(true)
  }

  /** Its wings at this beat, and how the lens sees them from here. go: 1 when it flies off, with flatter and shorter strokes; load: how hard it flies; open: 1 when it flings them wide open in a fright and holds them there; shine: the sky behind us, times this. */
  fly(beat, rate, stage, go, load = 0, open = 0, shine = 1) {
    const hold = [8 * go - 14 * open, -38 * go + 10 * open, (1 - 0.35 * go) * lerp(1, 0.25, open), 26 * open]; this.wings.set(beat, rate, { hertz: BEATS, width: 0.9, load, hold: [hold, hold] }); this.wings.key.value.set(11, 8.8, 5.94).multiplyScalar(lerp(0.6, lerp(1, 0.46, go), smooth(0.1, 0.8, rate)))
    const at = this.wings.root.position.clone().applyMatrix4(stage.camera.matrixWorldInverse), p = stage.camera.projectionMatrix.elements, r = 11.5, z = -at.z, near = Math.max(z - r, 0.5)
    this.key.set(1, 0.8, 0.54).multiplyScalar((3.6 - 2 * go) * shine); this.way[2].set(0.05, -0.8, 0.6).normalize().applyQuaternion(stage.camera.quaternion); this.edge.uEdgeWay.value.set(-0.5, 0.6, -0.62).normalize().applyQuaternion(stage.camera.quaternion); this.edge.uEdge.value.set(1, 0.72, 0.36).multiplyScalar(90 - 60 * go); this.wisps.forEach((m, i) => { m.matrix.copy((i ? this.root : this.head).matrixWorld); m.matrixWorldNeedsUpdate = true })
    const c = this.head.localToWorld(new THREE.Vector3(0, 0.3, -0.75)); this.skull.value.set(c.x, c.y, c.z, 1.15)
    this.veil.from = [-1, 1].map((s) => new THREE.Vector3(this.wings.at[0] * s, this.wings.at[1], this.wings.at[2]).applyMatrix4(this.wings.root.matrixWorld).applyMatrix4(stage.camera.matrixWorldInverse).toArray()); this.veil.swing = 0.012
    this.veil.soft = this.veil.blur(stage, Math.max(z, 3), 0.06); this.veil.uniforms.uDeep.value = Math.max(z, 1); const side = (c, k) => [Math.max(-1, Math.min((c - r) / near, (c - r) / (z + r)) * k), Math.min(1, Math.max((c + r) / near, (c + r) / (z + r)) * k)]
    const [x0, x1] = z > r + 1 ? side(at.x, p[0]) : [-1, 1], [y0, y1] = z > r + 1 ? side(at.y, p[5]) : [-1, 1]; this.veil.box.set(x0, y0, x1, y1); this.root.visible = this.veil.sheet.visible = z > -r && x1 > x0 && y1 > y0      // it can wait for us for seconds where we do not look
  }

  /** It has got another place to wait for us. away: how its body stands there, as an angle from the way to us: turned to where it flees next, so that it looks back at us over its shoulder. */
  meet(story) {
    const m = this.mood, { stranger: { post }, trail, bird } = story; m.post = post; m.hop.add(m.nook); m.nook.set(0, 0, 0); if (!post) return
    const { at } = post, next = trail.next.get(post.t.id)?.hover.at ?? [at[0], at[1], at[2] - 60], from = bird.move ? (story.goal ? story.out(story.goal).at : bird.move.to) : bird.at, d = wrap(Math.atan2(next[0] - at[0], next[2] - at[2]) - Math.atan2(from[0] - at[0], from[2] - at[2]))
    m.aside.set(0, 0, 0); m.seat = null; this.peek(story, from); m.nook.copy(m.aside)
    Object.assign(m, { next, away: (d < 0 ? -1 : 1) * clamp(Math.abs(d), 2.1, 2.4), turn: 0, act: WAIT.turns[0], left: WAIT.dance[0] + 0.2, flick: 9, eyed: 0.06, shine: 1, looked: false })
  }

  /**
   * Leaves hang before many a place where it waits, and the blue butterfly dances there too. So it hangs a little aside, no more cm than it takes to be seen, and hops over when we look from somewhere else.
   * The air is measured on a coarse grid: how much of our line of sight runs close by something tells best what we see of it.
   */
  peek(story, from) {
    const m = this.mood, { post } = story.stranger, { clear } = story.air, V = (a) => new THREE.Vector3(...a), eye = V(from), at = V(post.at), to = at.clone().sub(eye).normalize(), right = to.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), up = right.clone().cross(to), blue = [0.5, 0.75, 1].map((u) => V(story.guide.at).lerp(V(story.beside(post.t)), u).sub(eye)), was = m.aside.clone(), stay = m.seat ? 1 : 0, p = new THREE.Vector3(), step = new THREE.Vector3(); let least = Infinity
    at.y += 1.5; for (const b of blue) b.y += 2; m.seat = [...from]      // the butterfly dances a little above its place, and it is still on its way there
    for (let i = 0; i < 26; i++) {
      const a = (i * Math.PI) / 4, cm = 6 * Math.ceil(i / 8); if (i < 25) step.copy(right).multiplyScalar(cm * Math.sin(a)).addScaledVector(up, cm * Math.cos(a)); else step.copy(was)
      const far = p.addVectors(at, step).distanceTo(eye), n = Math.max(far - 6, 0) / 26; if (i && clear(p.toArray()) < 4) continue
      let shut = 0.2 * step.length() - (i === 25 ? stay : 0); for (const b of blue) shut += (b === blue[2] ? 0.55 : 0.25) * Math.max(14 - to.subVectors(p, eye).cross(b).length() / far, 0)
      for (let k = 0; k < 26; k++) shut += Math.max(6 - clear(lineTo(from, p, (6 + k * n) / far)), 0)
      if (shut < least) { least = shut; m.aside.copy(step) }
    }
  }

  /** We are upon it. Where it is thrown to: beside what we fly to, where neither leaf nor butterfly is between, so that we have it before our eyes when we have stopped, and on the way there it never comes near them. From there it is off to the side. */
  scare(story, stage) {
    const m = this.mood, b = story.bird, v = b.move, V = (a) => new THREE.Vector3(...a), end = V(v ? v.to : b.at), left = 1 - (v?.seen ?? 1), { post } = story.stranger, p = new THREE.Vector3(), q = new THREE.Vector3()
    m.fright = 0; m.from.copy(m.here); m.hop.set(0, 0, 0); m.nook.set(0, 0, 0); m.frame.set(...facing(b.yaw + (v?.dYaw ?? 0) * left, clamp(b.pitch + (v?.dPitch ?? 0) * left, -FEEL.steep, FEEL.steep), 0)); m.back.copy(m.frame).invert()
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(m.frame), side = right.dot(V(post ? post.at : story.stranger.at).sub(end)) < 0 ? -1 : 1, cm = FRIGHT.far * (story.calm ? 1.35 : 1), eye = v ? v.to : b.at, goal = story.goal ?? story.visit, spots = stage.half > 0.52 ? FRIGHT.wide : goal?.kind === 'heliconia' ? FRIGHT.stalk : FRIGHT.tall, blue = goal && V(story.beside(goal)).sub(end), down = new THREE.Vector3(0, -2, 0).applyQuaternion(m.frame); let best = Infinity, to = side
    spots.to.forEach(([a, c], i) => {
      for (const k of [side, -side]) {
        p.set(Math.tan(a * stage.half) * k, Math.tan(c), -1).multiplyScalar(cm).applyQuaternion(m.frame).add(end); let least = 99
        if (v) for (let j = 0; j < 8; j++) least = Math.min(least, V(along(v.from, v.via, v.to, zipWay((v.t + j / 60) / v.seconds, v.attack))).distanceTo(q.lerpVectors(m.from, p, 1 - (1 - clamp(j / 60 / FRIGHT.jump)) ** 3)))
        let shut = 0.05 * i + (k === side ? 0 : 0.05) + 0.3 * Math.max(9 - least, 0); for (let j = 0; j < 13; j++) shut += Math.max(6 - story.air.clear(lineTo(eye, p, (5 + 1.5 * j) / cm)), 0) / 30
        if (blue) shut += 0.2 * Math.max(spots.blue - q.subVectors(p, end).add(down).normalize().cross(blue).length(), 0)      // its body hangs below its head
        if (shut < best) { best = shut; to = k; m.place.copy(p) }
      }
    })
    m.roll = 0.9 * to; m.via.set(0.85 * to, 0.3, -0.35).multiplyScalar(18).applyQuaternion(m.frame).add(m.place)
  }

  /**
   * The chase. It waits where we fly to next, and teases: it looks back at us over its shoulder, looks where it will flee to, dances from side to side with its throat to us, which is what one sees of it from afar, and flicks its tail.
   * Before it tires of us it stands ready to go. And when we are upon it, it is thrown back before our eyes, hangs there for a moment with all it has wide open, and is off like an arrow.
   */
  tease(dt, story, stage, at, share) {
    const s = story.stranger, m = this.mood, r = this.random, { calm } = story, { t } = s, eye = stage.camera.position, waits = s.state === 'waits', rad = Math.PI / 180, c = m.clock, { jump, hang, off, clear } = FRIGHT
    const quick = dt * lerp(1, story.pace, 0.6), pull = (v) => toward(calm ? 0.25 * v : v, quick), bump = (a, b, z, x) => smooth(a, b, x) * (1 - smooth(b, z, x)), f = m.fright += quick, x = clamp((f - hang) / off), scared = x < 1, way = m.goal
    const since = Math.min(t, f - hang - off), brake = !s.post ? 0 : scared ? smooth(0.5, 0.85, x) : waits ? 1 - smooth(0, 0.25, since) : smooth(0.62, 0.85, share)
    // where it is
    if (scared) {
      const w = zipEase(x), end = m.end.copy(at); at.lerpVectors(m.from, m.place, 1 - (1 - clamp(f / jump)) ** 3); if (!calm) at.addScaledVector(way.copy(m.place).sub(m.from).normalize(), settle(f - jump, 1.2))
      way.copy(m.via).sub(at).multiplyScalar(1 - w).addScaledVector(end, w).addScaledVector(m.via, -w); at.multiplyScalar((1 - w) ** 2).addScaledVector(m.via, 2 * w * (1 - w)).addScaledVector(end, w * w)      // aside first, and then after the place where the rules have it
    } else if (!waits) at.lerpVectors(m.end.set(s.leave[0], s.leave[1] + 1.5, s.leave[2]), at, smooth(m.jab && !s.caught && !s.vain ? 0.12 : 0.03, 0.34, t)).add(m.hop.multiplyScalar(1 - toward(9, quick)))
    const to = m.to.copy(eye).sub(at).normalize(), home = Math.atan2(to.x, to.z), up = Math.asin(to.y), right = m.right.set(Math.cos(home), 0, -Math.sin(home)), sign = Math.sign(m.away ?? 1)
    let yaw = m.yaw, pitch = 0, fan = 0.12, dip = -22 + 5 * Math.sin(TAU * 1.7 * c), lean = 0, face = home, nod = up, go = 0, open = 0
    if (scared && x < (s.post ? 0.6 : 1)) {
      // thrown on its back: chest, throat and open tail to us however we look at it, and it rolls. Then an arrow: stretched out along its way, tail shut
      const tumble = calm ? 0 : m.roll * Math.exp(-f / 0.2) * Math.cos(TAU * 2.4 * f), me = m.over.copy(to).applyQuaternion(m.back), h = Math.atan2(me.x, me.z), u = Math.asin(me.y); yaw = face = Math.atan2(way.x, way.z); pitch = Math.asin(way.y / way.length()) + 10 * rad; nod = pitch - 0.1; if (x === 0) { m.yaw = m.head = yaw; m.pitch = m.nod = pitch; m.bank = m.cock = 0 }
      m.throw = [h + 0.2 * Math.sign(m.roll), u + rad * (64 + (calm ? 0 : 22 * Math.exp(-f / 0.09) * Math.cos(TAU * 3 * f))), tumble, h, u + rad * (-8 + (calm ? 0 : 20 * Math.exp(-f / 0.08))), -0.5 * tumble]
      fan = x === 0 ? 1 : 0; dip = x === 0 ? 2 : -3; go = smooth(0, 0.15, x) * (1 - brake); open = calm ? 0 : smooth(0, 0.04, f) * (1 - smooth(hang - 0.02, hang + 0.05, f)); lean = m.roll * 0.6 * bump(0, 0.2, 0.6, x)
    } else {
      const comes = story.mode === 'zip', tired = waits && !comes && s.patience < WAIT.tired, dance = (m.act === 'dance' || comes) && !tired, low = smooth(0.1, 0.6, -up), swift = smooth(0.1, 0.8, story.rate)      // it sees us coming; low: we look up at it; swift: its wings are a blur. In the slow rain each of them would hide its head for half a beat, so there it turns less far away
      const looks = waits && story.mode === 'free'; if (looks && !m.looked) { m.turn = 0; m.act = WAIT.turns[0]; m.left = WAIT.dance[0] + 0.2 } m.looked = looks      // whenever we have come to rest and may look at it, it begins with its dance
      if (waits && !scared && !tired && (m.left -= quick) < 0) { m.turn = (m.turn + 1) % WAIT.turns.length; m.act = WAIT.turns[m.turn]; const [a, b] = WAIT[m.act]; m.left = (a + b * r()) * (calm ? 2.5 : 1); m.flick = m.act === 'over' ? -0.12 - 0.2 * r() : 9 }
      const next = m.flee.set(...m.next).sub(at).normalize(), us = tired ? Math.floor(s.patience / 0.27) % 2 === 1 : m.act !== 'there' || comes, swing = dance && !calm && !comes ? (Math.floor((WAIT.dance[0] - m.left) / WAIT.swing[1]) % 2 ? sign : -sign) : 0
      if (waits) {
        if (story.mode === 'free' && story.bird.speed < 3 && distance(story.bird.at, m.seat) > 6) this.peek(story, story.bird.at)
        const goal = m.goal.copy(right).multiplyScalar(WAIT.swing[0] * swing); if (calm) goal.set(0, 0, 0); else if (swing) goal.y += 0.6; else if (!us || tired) goal.copy(next).multiplyScalar(tired ? 3 * (1 - s.patience / WAIT.tired) : 1.8); if (tired && !calm) goal.y += 1.6 * Math.sin((TAU * s.patience) / 0.27)
        const over = m.over.subVectors(m.aside, m.nook); goal.sub(m.hop); lean = goal.dot(right) + over.dot(right); m.hop.addScaledVector(goal, pull(15)); m.nook.addScaledVector(over, pull(7)); if (!scared) at.add(m.hop)
      }
      const d = m.yaw - home, slip = clamp(lean, -5, 5); yaw = home + (dance ? 0.28 * swing : sign * lerp(lerp(1.2, Math.abs(m.away), swift), 1.35, low)); pitch = Math.min(up + rad * ((dance ? 50 : tired ? 22 : us ? lerp(36, 40, swift) : 28) + 3 * Math.sin(c * 1.9) + 28 * brake), 1.4) - 0.05 * slip * Math.sin(d); lean = 0.11 * slip * Math.cos(d) + s.tilt * 0.5
      const call = smooth(0, 0.04, m.call) * (1 - smooth(0.06, 0.22, m.call)), flick = calm ? 0 : tired ? 0.5 - 0.5 * Math.cos((TAU * s.patience) / 0.27) : bump(0, 0.07, 0.2, m.flick += quick); face = us ? home + (dance ? 0 : m.eyed * sign) : Math.atan2(next.x, next.z); nod = us ? up + rad * (dance ? 24 : lerp(lerp(28, 36, swift), 14, low)) + 0.2 * call : Math.asin(next.y) + 0.05
      if (m.till < 0) { m.till = (0.28 + 0.3 * r()) * (calm ? 3 : 1); m.eyed = m.eyed > 0.2 ? 0.06 : 0.36; m.lean = calm ? 0 : (r() < 0.5 ? -1 : 1) * (0.06 + 0.2 * r()) }      // now with one eye, now with the other
      fan = Math.max(brake, dance ? 0.8 : 0.12, 0.9 * flick); dip = lerp(dip, -8, dance ? 1 : 0) - 14 * brake - 16 * flick; go = scared || !waits ? 1 - brake : 0
      if (waits) at.add(m.sway.set(Math.sin(c * 2.9), Math.sin(c * 3.7), Math.sin(c * 2.3)).multiplyScalar(0.12 * smooth(0, 0.3, since))).addScaledVector(m.way, scared ? 0 : settle(since, 1.2))
    }
    const near = lerp(clear, WAIT.near, waits ? smooth(0, 0.15, since) : 0) - eye.distanceTo(at); if (near > 0) at.addScaledVector(to, -near * smooth(0, 0.2, x))
    m.faces = scared ? smooth(0, 0.06, f) * (1 - smooth(hang - 0.02, hang + 0.09, f)) : 0
    // body and head follow; the head turns by way of its breast, never by way of its back
    const quicker = scared ? 3 : 1, back = (y) => wrap(y - m.yaw); m.head += (back(face) - back(m.head)) * pull(42); m.yaw += wrap(yaw - m.yaw) * pull(14 * quicker); m.pitch = lerp(m.pitch, pitch, pull(11 * quicker)); m.bank = lerp(m.bank, lean, pull(16)); m.nod = lerp(m.nod, nod, pull(42)); m.cock = lerp(m.cock, scared ? 0 : m.lean, pull(42)); m.tail = lerp(m.tail, fan, pull(scared ? 60 : 26)); m.shine = lerp(m.shine, !waits || scared ? 1 : m.act === 'dance' ? 2.4 : 1.7, pull(9))
    return { go, shine: m.shine, load: scared ? 1 : Math.max(brake, 0.5 * clamp(Math.abs(lean) * 2)), open, dip }
  }

  /**
   * How it lives. The rules (encounters.js) say where it is and what it wants; all the rest is its own. It hangs in the air by itself, a little late when we move, and swings out after every dart. Its body leans into the way
   * while the head stays level and keeps an eye on us. And a small bird does not glide from look to look: the head jumps within a few hundredths of a second, holds still, and jumps again.
   */
  update(dt, story, events, stage) {
    const s = story.stranger, { here, t, side = 1 } = s; this.show(here)
    if (!here) { this.fresh = true; return }
    const own = dt * story.pace, m = this.mood, r = this.random, eye = stage.camera.position, racing = s.state === 'races', asks = s.state === 'asks', at = new THREE.Vector3(...s.at), rad = Math.PI / 180, rate = (v) => toward(v * (racing ? smooth(-0.02, 0.12, t) : 1), own)
    const turn = (d) => { d = Math.atan2(Math.sin(d), Math.cos(d)); return Math.abs(d) > 2.5 ? Math.abs(d) * side : d }, bump = (a, b, z) => smooth(a, b, t) * (1 - smooth(b, z, t))
    if (this.fresh) { this.fresh = false; this.light = null; this.veil.size = this.sharp; m.eye.copy(eye); m.was.copy(at); m.way.set(0, 0, 0); m.hop.set(0, 0, 0); m.nook.set(0, 0, 0); Object.assign(m, { yaw: null, pitch: 0.4, bank: 0, head: null, nod: -0.5, cock: 0, look: 0, tip: 0, lean: 0, till: 0.5, wink: 9, rest: 0.75, call: 9, tail: 0.4, jab: false, step: 0, clock: story.clock - own, post: null, fright: 9, faces: 0, lit: 0 }) }
    for (const e of events) if (e.name === 'stranger') { if (e.what === 'comes') m.call = -0.45; else if (e.what !== 'races') m.call = 0; m.jab ||= e.what === 'jab'; if (e.what === 'caught') this.scare(story, stage) }
    const way = at.clone().sub(m.was), c = m.clock += own; m.was.copy(at); if (way.length() > 0.03) m.way.lerp(way.normalize(), rate(24))
    if (s.post !== m.post) this.meet(story)
    if (s.post) { at.y += 1.5; at.add(m.nook) }
    const share = racing && s.post ? clamp(t / (0.22 + distance(s.leave, s.post.at) / 420)) : 1, first = !s.caught && !s.vain, up = new THREE.Vector3(0, 1.5, 0)      // it hangs a little higher than our beak points
    m.till -= own; m.rest -= own; m.wink += own; m.call += own; m.eye.lerp(eye, rate(7)); let go = 0, load = 1, open = 0, dip = 0, shine = 1
    if (s.state === 'waits' || (racing && s.post && share > 0.62) || m.fright < FRIGHT.hang + FRIGHT.off) ({ go, load, open, dip, shine } = this.tease(dt, story, stage, at, share))
    else {
      const jab = m.jab && first, e = racing ? smooth(jab ? 0.12 : 0.03, 0.34, t) : 0, wave = (a, b) => 0.10 * (Math.sin(c * a) + 0.6 * Math.sin(c * b + a))
      // where it hangs
      if (racing) at.lerpVectors(new THREE.Vector3(...(s.leave ?? s.at)).add(up), at, e).add(m.hop.multiplyScalar(1 - toward(9, own))); else at.add(up).addScaledVector(m.way, settle(t - (asks ? 0.2 : 0.38), asks ? 0.7 : 0.9))
      at.addScaledVector(m.eye.clone().sub(eye).clampLength(0, 1.1), 1 - e).add(new THREE.Vector3(wave(2.9, 6.1), wave(3.7, 7.3), wave(2.3, 5.2)).multiplyScalar(1 - e))
      const to = eye.clone().sub(at).normalize(); at.addScaledVector(to, racing ? (jab ? 3.2 * Math.sin(Math.PI * Math.min(t / 0.2, 1)) : 0) : 0.6 * smooth(0, 0.3, s.held))      // it leans in while we look at each other, and jabs when we would not
      // what the body does: upright and a little turned to one side; tail wide open to brake and to leave
      const home = Math.atan2(to.x, to.z), g = s.go ?? [0, 0, -1], flies = s.state === 'comes' && t < 0.25
      const yaw = racing ? Math.atan2(g[0], g[2]) : flies ? Math.atan2(m.way.x, m.way.z) : home + side * (0.30 + 0.05 * Math.sin(c * 1.3)), pitch = rad * (racing ? Math.asin(g[1]) / rad + 24 + 28 * Math.exp(-t / 0.18) + 8 * Math.sin(4.1 * t + 1) : flies ? 18 : 35 + 3 * Math.sin(c * 1.9) + 24 * (asks ? 0 : bump(0.2, 0.4, 0.8)))
      m.yaw ??= yaw; const step = turn(yaw - m.yaw) * rate(racing ? 13 : 10); m.yaw += step; m.step = lerp(m.step, own > 0 ? step / own : 0, rate(30))
      m.pitch = lerp(m.pitch, pitch, rate(racing ? 12 : 9)); m.bank = lerp(m.bank, s.tilt * (racing ? 1.1 : 0.7) + clamp(m.step * 0.06, -0.95, 0.95), rate(16))
      // what the head does
      if (asks && t < m.asked) { m.till = 0.16; m.rest = Math.min(m.rest, 0.02) } m.asked = asks ? t : 9      // a new dart: it closes its eyes for a moment, and the head answers after the body
      if (m.till < 0) {
        const glance = !(s.held > 0) && t > 0.7 && r() < 0.4; m.till = glance ? 0.14 + 0.16 * r() : 0.26 + 0.5 * r()
        m.look = glance ? (r() < 0.5 ? -1 : 1) * (0.16 + 0.14 * r()) : 0.06 * (r() - 0.5); m.tip = glance ? 0.14 * (r() - 0.4) : 0.05 * (r() - 0.5); m.lean = asks ? -side * (0.15 + 0.15 * r()) : (r() < 0.5 ? -1 : 1) * (0.05 + 0.2 * r())
      }
      if (s.held > 0) { m.look = m.tip = 0 }                  // we have found each other's eyes
      const call = smooth(0, 0.04, m.call) * (1 - smooth(0.06, 0.22, m.call)), quick = rate(racing ? 20 : 42), face = racing ? yaw : home + m.look
      m.head ??= face; m.head += turn(face - m.head) * quick; m.nod = lerp(m.nod, racing ? Math.asin(g[1]) - 0.06 - 0.5 * (1 - e) : -0.54 + m.tip + 0.20 * call, quick); m.cock = lerp(m.cock, racing ? m.bank * 0.35 : m.lean, quick)
      const wide = racing ? Math.max(1 - smooth(0.2, 0.6, t), 0.72 + 0.28 * Math.sin(9 * t)) : asks ? 0.12 + 0.5 * bump(0, 0.1, 0.42) : 0.12 + 0.88 * bump(0.1, 0.32, 0.8); m.tail = lerp(m.tail, wide, rate(26))
      dip = lerp(-22 + 5 * Math.sin(TAU * 1.7 * c), -3 + 5 * Math.sin(TAU * 1.7 * c), e) - 14 * (racing ? 1 - smooth(0.05, 0.3, t) : asks ? bump(0, 0.1, 0.42) : bump(0.1, 0.32, 0.8)); go = e; load = racing ? 1 : bump(0.05, 0.3, 0.7)
    }
    if (m.rest < 0) { m.rest = 1.3 + 2.2 * r(); m.wink = 0 }
    this.lid.value = smooth(0, 0.05, m.wink) * (1 - smooth(0.08, 0.17, m.wink)); this.fan.value = m.tail; this.tail.rotation.set(rad * dip, 0, 0); m.here.copy(at)
    const body = turned(aim(m.yaw, m.pitch), m.bank), head = turned(aim(m.head, m.nod), m.cock)
    if (m.faces > 0) { body.slerp(m.frame.clone().multiply(turned(aim(m.throw[0], m.throw[1]), m.throw[2])), m.faces); head.slerp(m.frame.clone().multiply(turned(aim(m.throw[3], m.throw[4]), m.throw[5])), m.faces) }
    this.pose(at, body, head)
    this.beat += dt * BEATS * story.rate; this.fly(this.beat, story.rate, stage, go, load, open, shine)
    m.lit = lerp(m.lit, first && (!s.post || t < 0.2) ? 0 : 1, toward(racing ? 12 : 5, own)); this.way[1].copy(KEY).applyQuaternion(new THREE.Quaternion().slerp(stage.camera.quaternion, m.lit))      // in the chase the sky behind us stays behind us, wherever we look: it is what its throat catches
    const light = eye.distanceTo(at) > (this.light && s.post ? 55 : 60); if (light === this.light) return
    // where it waits for us it stays before our eyes for seconds, a finger wide: there its feathers do without their brothers, as large as they were made, and its wings with a smaller picture
    const small = light && s.post; this.light = light; far(this.root, light); for (const w of this.wisps) w.visible = !light; if (small) this.veil.size = 0.5
    for (const o of this.coat) { const { n, size } = o.userData.copies; o.geometry.instanceCount = small ? n / 2 : n; o.material.uniforms.uCopy.value.y = size * (small ? 1 : COAT[o.name]) }
  }

  film(k, f, stage) {
    const o = f.other; this.show(Boolean(o)); if (!o) return
    this.pose(new THREE.Vector3(...o.head), new THREE.Quaternion(...o.quat), new THREE.Quaternion(...o.head_quat)); this.fly(o.beat, f.rate, stage, smooth(305.8, 310.8, k)); this.tail.rotation.set(THREE.MathUtils.degToRad(o.dip), 0, 0); this.fan.value = o.tail
  }
}
