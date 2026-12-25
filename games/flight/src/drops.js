// Water that hangs: the drop in which we see ourselves, and the rain that stops in the air. Every drop holds the whole forest upside down.
import * as THREE from 'three'
import { assemble, loadMap, loadModels } from './models.js'
import { EXACT, light, surface } from './glsl.js'
import { film, map, skin } from './skin.js'
import { crisp, droplets, each, late, lateUniforms, rain, water } from './water.js'
import { TAU, lerp, seeded, smooth, toward } from './maths.js'

const HEIGHT = 150, FLOOR = -62, SPEED = 640                  // every drop falls in a column of its own, which repeats
const FROM = -468, TO = -906, SPLASH = 112
// Beside the drops of the rules hangs the film's own rain, which only the eye meets: small drops all along the way, and thousands of sparks close to us. Both keep to a box that travels with the eye, so they are as dense wherever we fly.
const BETWEEN = 20000, ACROSS = 160, SPARKS = 15000, NEAR = [110, 75, 110]      // drops, and cm of a box; its height goes into HEIGHT without a rest

const RAIN = {
  start: 'uniform float uFallen, uFalls, uSink;',
  move: `if (iDrop.w > 0.0) { c.y = ${FLOOR}.0 + mod(c.y + ${-FLOOR}.0 - uFallen, ${HEIGHT}.0) - uSink * (0.6 + 0.4 * sin(c.x * 3.1)); l = uFalls * 0.006; }      // below 0: it flies its own way`,
}
const around = (v, eye, wide) => `mod(${v} - ${eye} + ${(wide / 2).toFixed(1)}, ${wide}.0) - ${(wide / 2).toFixed(1)} + ${eye}`
const CROWDS = {
  between: `c.x = ${around('c.x', 'cameraPosition.x', ACROSS)}; ${RAIN.move} float far = distance(c, cameraPosition); r *= smoothstep(300.0, 120.0, far) * smoothstep(5.0, 16.0, far);`,
  sparks: `c.xz = vec2(${around('c.x', 'cameraPosition.x', NEAR[0])}, ${around('c.z', 'cameraPosition.z', NEAR[2])}); c.y = ${around('c.y - uFallen', 'cameraPosition.y', NEAR[1])}; l = uFalls * 0.006;
  vec3 rim = smoothstep(vec3(${NEAR.map((v) => (v / 2).toFixed(1)).join(', ')}), vec3(${NEAR.map((v) => (v * 0.34).toFixed(1)).join(', ')}), abs(c - cameraPosition)); r *= rim.x * rim.y * rim.z * smoothstep(${FROM}.0, ${FROM - 50}.0, c.z) * smoothstep(${TO}.0, ${TO + 40}.0, c.z) * smoothstep(1.5, 4.0, distance(c, cameraPosition)) * smoothstep(3.0, 0.6, l);      // at full speed they are too thin to see`,
}

// The drop on the leaf: a pear that swings, with our face in its middle. Its numbers are those of the film's drop (../src/assets/droplet.py, drop_mat).
const PEAR = {
  vertexHead: 'uniform float uWobble, uWobbled; in vec4 aMorph1;',
  vertex: 'p += aMorph1.xyz * uWobble * uWobbled; at = modelMatrix * vec4(p, 1.0);',
  fragment: /* glsl */ `${water}
uniform sampler2D uPortrait; uniform vec4 uFace, uEyes; uniform vec3 uUp; uniform float uFocus; uniform vec2 uNearFar;                   // our face: how large it is, how it is tilted, and how far the head has just turned
vec4 dice(vec3 p) { return fract(sin(vec4(dot(p, vec3(12.99, 78.23, 37.72)), dot(p, vec3(39.35, 11.14, 83.15)), dot(p, vec3(73.16, 52.24, 9.15)), dot(p, vec3(26.65, 61.31, 47.76)))) * 43758.5); }
// Whatever shines in the forest is drawn out along the pear: threads of light that run like its outline from the neck to the bottom, and slide when we move.
vec3 threads(float way, float y, float px) {
  vec3 sum = vec3(0.0);
  for (int k = 0; k < 3; k++) {
    float many = 9.0 + 8.0 * float(k), s = way * many + 3.7 * float(k), i = floor(s), t = y / (0.95 - 0.22 * float(k)) + fract(sin(i * 91.7 + float(k) * 17.3) * 4375.5), j = floor(t); vec4 h = dice(vec3(i, j, float(k)));
    if (h.y * 0.5 + fract(h.x * 7.0) * 0.5 > mix(0.38, 0.66, smoothstep(-0.6, 1.1, y))) continue;
    float fine = mix(0.0025, 0.0095, h.z * h.z), w = sqrt(fine * fine + 0.35 * px * px), d = (s - i - mix(0.2, 0.8, h.x)) / many, e = (t - j - 0.5) * 2.0 / mix(0.22, 0.98, fract(h.y * 5.0));
    sum += (h.w < 0.56 ? vec3(1.0, 0.62, 0.18) : h.w < 0.72 ? vec3(0.86, 0.88, 0.78) : h.w < 0.95 ? vec3(0.42, 0.62, 0.10) : vec3(0.9, 0.14, 0.04)) * exp(-d * d / (w * w)) * fine / w * max(1.0 - e * e, 0.0) * mix(0.5, 4.2, h.z * fract(h.w * 13.0));
  }
  return sum;
}
// A convex mirror: the middle swells. Our head fills half of the drop, a touch soft.
vec4 us(vec2 q) {
  q /= uFace.x; float rr = dot(q, q); vec2 f = (mat2(cos(uFace.y), sin(uFace.y), -sin(uFace.y), cos(uFace.y)) * (q * (1.0 + rr * (1.9 + 0.7 * rr)) - vec2(-0.075, 0.18))) * 0.333 + uFace.zw; vec4 s = vec4(0.0); f = vec2(0.52 - f.x, 0.71 + f.y);
  for (int k = 0; k < 5; k++) s += textureLod(uPortrait, f + 0.0045 * (k == 4 ? vec2(0.0) : vec2(k < 2 ? 1.0 : -1.0, k % 2 == 0 ? 0.6 : -0.6)), 0.0);
  vec2 a = f - uEyes.xy, b = f - uEyes.zw; s.rgb *= mix(0.60, 1.75, smoothstep(0.48, 0.64, f.y));      // the head in the light, the throat in the depth of the drop
  s.rgb += vec3(1.0, 0.95, 0.85) * 22.0 * (exp(-dot(a, a) * 26000.0) + exp(-dot(b, b) * 26000.0)) * s.a;
  return s * 0.2 * step(max(abs(f.x - 0.5), abs(f.y - 0.5)), 0.5);
}
void main() {
  vec3 to = cameraPosition - vAt, v = normalize(to), w = normalize(to + vHere), n = normalize(vNormal), x = normalize(cross(uUp, w)), y = cross(w, x); float c = max(dot(n, v), 0.0), turn = 1.0 - c, sun = max(sunAt(vAt), 0.25), band = ease(0.36, 0.56, turn) * ease(0.74, 0.62, turn);
  vec3 rel = mix(vHere / 0.6, n, 0.22); vec2 q = vec2(dot(rel, x), dot(rel, y)); float rr = dot(q, q), aside = abs(q.x), low = ease(0.05, -0.55, q.y);
  // the forest on its head
  float neck = smoothstep(-0.2, 1.2, vHere.y); vec3 m = n; m.xz += (grain(vec3(vHere.x * 2.6, vHere.y * 0.35, vHere.z * 2.6), 1.0) - 0.5) * vec2(0.50, 0.42) * mix(0.7, 1.5, neck); m = normalize(m);
  vec3 o = throughBall(m, v), r = reflect(-v, n), h = normalize(vec3(w.x, 0.0, w.z)), body = seen(o, 1.6) * vec3(1.05, 0.985, 0.80);
  float way = atan(dot(n, vec3(h.z, 0.0, -h.x)), dot(n, h)), px = fwidth(way), bright = 0.35 + 9.0 * dot(seen(o, 4.0), vec3(0.3, 0.6, 0.1)); vec2 g = vec2(dFdx(way), dFdy(way)), up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xy); float runs = smoothstep(0.90, 0.55, abs(dot(g, up)) / max(length(g), 1e-5)); way += 0.16 * (grain(vec3(way * 1.4, vHere.y * 1.1, 3.0), 1.0) - 0.5);      // where the skin folds at the leaf nothing runs down
  body = (body + threads(way + 2.0 * atan(w.x, w.z), vHere.y / 0.6 + 2.0 * w.y, px) * min(bright, 1.8) * runs) * (1.0 - 0.60 * band) * mix(1.0, 0.55, ease(-0.45, -0.90, q.y));
  // a breath of amber on both sides of us: our wings
  vec2 wing = vec2(aside - 0.27, q.y + 0.20); float rho = length(wing), th = atan(wing.y, wing.x), fan = ease(-0.95, -0.40, th) * ease(1.25, 0.72, th) * ease(0.04, 0.26, rho) * ease(0.70, 0.34, rho) * mix(0.45, 1.35, ease(0.32, 0.68, grain(vec3(rho * 21.0, th * 0.9, sign(q.x) * 3.0), 1.0)));
  body = mix(body, vec3(0.36, 0.225, 0.090), 0.24 * fan);
  // we ourselves: the throat, not the shoulders, and here and there the light of the forest wins
  float line = q.x / sqrt(max(1.05 - q.y * q.y, 0.05)), across = mix(1.0, 0.5, ease(0.54, 0.68, grain(vec3(line * 13.0, q.y * 1.5, 11.4), 1.0)) * ease(0.09, 0.19, abs(q.x + 0.10)) * mix(0.15, 1.0, low)), show = 0.95 * across * ease(0.93, 0.62, rr) * ease(-0.90, -0.52, q.y) * mix(1.0, ease(0.50, 0.31, aside), low);
  vec4 me = us(q); vec3 own = me.rgb * vec3(0.62, 0.56, 0.50) * mix(1.0, 0.55, low); body = body * (1.0 - me.a * show) + own * 1.6 / (1.0 + 1.5 * max(own.r, max(own.g, own.b))) * show;
  // the edge, where the water gathers light from far around, broken where branches stand
  float broken = grain(vec3(q / max(sqrt(rr), 1e-3) * 4.5, turn * 2.0), 1.0), ft = min(fwidth(turn), 0.25), rim = ease(0.77 - ft, 0.88, turn) * ease(1.01 + ft, 0.96 - ft, turn) * (0.20 / (0.20 + ft)) * mix(0.05, 1.7, ease(0.40, 0.66, broken)) * mix(0.10, 1.0, ease(0.35, -0.55, q.y));
  colour = vec4(mix(body, seen(r, 2.0) * 1.3 + panel(vAt, r, 6.0), fresnel(c, 1.333)) + mix(vec3(0.34, 0.40, 0.05), vec3(1.0, 0.62, 0.18), line01(0.40, 0.62, broken)) * rim + SUN_RGB * sun * (glintOf(n, v, 1500.0, 40.0, 14.0) + glintOf(n, v, 170.0, 0.9, 0.0)), gl_FragCoord.w); ${crisp.write}
}`,
}

// The sun caught at the wet tip of that leaf, as the film draws it: rays of constant width round a small hot core. For lens.fine.
const star = (shared, lens, at) => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, defines: { LATE: '' }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, ...lateUniforms(lens), uAt: { value: at } },
    vertexShader: `${EXACT} uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition, uAt; uniform float uPixel, uFocus, uOpening, uFocal, uWorld; in vec3 position; out vec2 vP; out vec3 vMiddle; flat out vec4 vStar; ${light}
void main() {
  vec3 to = cameraPosition - uAt; float d = length(to), size = (1.0 + 0.16 * sin(14.45 * uWorld) + 0.10 * sin(32.04 * uWorld)) * max(pow(d / 3.2, 0.6), 1.0), blur = 0.5 * uFocal * uOpening * abs(1.0 / uFocus - 1.0 / d) * uPixel * d; to /= d;
  vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), to)); vP = position.xy * (0.30 * size + 1.1 * blur); vMiddle = uAt; vStar = vec4(size, blur, uPixel * d, max(sunAt(uAt), 0.6) * smoothstep(0.35, -0.25, dot(to, SUN)) * smoothstep(170.0, 60.0, d)); gl_Position = projectionMatrix * viewMatrix * vec4(uAt + x * vP.x + cross(to, x) * vP.y, 1.0);
}`,
    fragmentShader: `${EXACT} uniform vec3 cameraPosition; in vec2 vP; in vec3 vMiddle; flat in vec4 vStar; out vec4 colour; ${light}${surface}${film}${water}${late}
void main() {
  float free = open(vMiddle) * vStar.w; if (free < 0.01) discard;
  vec2 p = vP / vStar.x; float r = length(p), a = atan(p.y, p.x), thin = min(330.0, 0.8 * vStar.x / vStar.z), s = 0.0; const vec3 RAY[3] = vec3[3](vec3(0.30, 0.075, 1.0), vec3(1.0854, 0.048, 0.65), vec3(0.6927, 0.032, 0.4));
  for (int k = 0; k < 3; k++) s += exp(-abs(sin(2.0 * (a - RAY[k].x))) * r * thin) * thin / 330.0 * exp(-r * 2.6 / RAY[k].y) * RAY[k].z;
  float soft = vStar.y / (0.02 * vStar.x), sharp = 1.0 / (1.0 + soft * soft), e = (9.0 * s + 30.0 * exp(-5200.0 * r * r) + 0.855 * exp(-19.0 * r)) * smoothstep(0.30, 0.20, r) * sharp + (1.0 - sharp) * 0.020 * vStar.x * vStar.x / (PI * vStar.y * vStar.y + 1e-5) * smoothstep(1.08, 0.25, length(vP) / max(vStar.y, 1e-4));      // out of focus a soft light, no coin
  colour = vec4(mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.80, 0.48), max(exp(-26.0 * r), 0.8 * (1.0 - sharp))) * e * free, 1.0);
}` }))
  mesh.frustumCulled = false; mesh.renderOrder = 7; return mesh
}

// The leaf it hangs from: thin, the light in its cells and dark veins, under a skin of rain that mirrors three gaps in the canopy, which the film hangs above it for nothing else.
const LEAF = {
  sheet: /* glsl */ `${map}
const vec3 GAP[9] = vec3[9](vec3(2.9, 9.4, -1.0), vec3(-1.4733, 0.3168, -2.4274), vec3(-0.5974, 0.2757, 0.3985), vec3(1.0, 9.6, -2.6), vec3(-2.1733, -0.603, -3.3035), vec3(-1.2698, 0.4245, 0.7579), vec3(4.8, 8.2, 0.2), vec3(-2.6636, 2.0313, -2.921), vec3(-0.6864, 0.4534, 0.9412));
uniform float uFocus; uniform vec2 uNearFar;
float swell(vec2 uv, vec2 ux, vec2 uy) { return dot(textureGrad(uMap, uv, ux, uy).rgb, vec3(1.0, 0.35, -0.5)) * uVeins; }
// The veins under a skin of water: their slopes are taken over two texels and more, or every fault of the small map would glitter.
vec3 pressed(inout vec3 n, float way) {
  vec2 ux = dFdx(vUv), uy = dFdy(vUv), size = vec2(textureSize(uMap, 0)), k = max(vec2(1.5), 2.0 / max(vec2(length(ux * size), length(uy * size)), vec2(1e-4))), a = ux * k.x, b = uy * k.y;
  n = bump(vAt, n, 0.0, way * (swell(vUv + a, a, b) - swell(vUv - a, a, b)) / (2.0 * k.x), way * (swell(vUv + b, a, b) - swell(vUv - b, a, b)) / (2.0 * k.y)); return textureGrad(uMap, vUv, ux, uy).rgb;
}
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  ${crisp.write} vec3 flat3 = n; vec4 f = under ? vBack : vFront, g = under ? vBackThrough : vThrough; vec3 m = pressed(n, under ? -1.0 : 1.0);
  const float E = 0.07; vec3 slope = vec3(grain(vHere + vec3(E, 0.0, 0.0), 2.3) - grain(vHere - vec3(E, 0.0, 0.0), 2.3), grain(vHere + vec3(0.0, E, 0.0), 2.3) - grain(vHere - vec3(0.0, E, 0.0), 2.3), grain(vHere + vec3(0.0, 0.0, E), 2.3) - grain(vHere - vec3(0.0, 0.0, E), 2.3)) * 0.030 / (2.0 * E);
  vec3 skin = normalize(mix(flat3, n, 0.34) - slope + flat3 * dot(slope, flat3)), r = reflect(-v, skin); float s = 0.0;
  for (int k = 0; k < 9; k += 3) { vec3 N = normalize(cross(GAP[k + 1], GAP[k + 2])); float up = dot(r, N); if (up > 0.05) { vec3 h = vHere + r * (dot(GAP[k] - vHere, N) / up) - GAP[k]; float q = length(vec2(dot(h, GAP[k + 1]), dot(h, GAP[k + 2]))), soft = 0.25 + min(fwidth(q), 6.0); s += smoothstep(1.0 + soft, 1.0 - soft, q) / (1.0 + max(soft - 1.0, 0.0)); } }
  return Sheet(f.rgb * f.rgb * mix(0.6, 1.35, m.b), g.rgb * g.rgb * exp(-vec3(1.2, 0.9, 1.4) * m.r) * mix(0.7, 1.25, m.b), f.a, g.a, uWet, 0.10, vec3(33.0, 33.0, 30.7) * s * fresnel(dot(v, skin), 1.38) * mix(0.7, 1.0, smoothstep(0.34, 0.50, grain(vHere, 2.1))) * (under ? 0.55 : 1.0));
}`,
}

/** What the rain left on that leaf: beads in loose crowds on its upper side, and on some of its lowest teeth a drop that is about to fall. */
function dewOn(mesh) {
  const { position: p, normal: n } = mesh.geometry.attributes, index = mesh.geometry.index, r = seeded(5), out = [], at = (i) => new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld), a = new THREE.Vector3(), low = []
  const home = new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld), many = index.count / 3, tip = new THREE.Vector3(0.46, 0.365, 0.30).add(home)
  for (let tries = 0; tries < 9000 && out.length < 260 * 4; tries++) {
    const t = Math.floor(r() * many) * 3, [i, j, k] = [0, 1, 2].map((q) => index.getX(t + q)), u = r(), v = r() * (1 - u), c = at(i).multiplyScalar(1 - u - v).addScaledVector(at(j), u).addScaledVector(at(k), v), far = c.distanceTo(tip)
    a.fromBufferAttribute(n, i); if (a.y < 0.3 || far < 0.9 || far > 6) continue
    const crowd = Math.sin(3.1 * c.x + 2.3 * c.y - 1.7 * c.z) + Math.sin(-2.2 * c.x + 1.1 * c.y - 3.9 * c.z + 2); if (r() > 0.05 + smooth(0.1, 1.5, crowd)) continue
    const size = 0.006 + 0.032 * r() ** 2.2; out.push(c.x + a.x * size * 0.5, c.y + a.y * size * 0.5, c.z + a.z * size * 0.5, size)
  }
  // the margin: sides that belong to one triangle only
  const sides = new Map(); for (let t = 0; t < index.count; t += 3) for (let q = 0; q < 3; q++) { const i = index.getX(t + q), j = index.getX(t + ((q + 1) % 3)), key = i < j ? i * 65536 + j : j * 65536 + i; sides.set(key, (sides.get(key) ?? 0) + 1) }
  for (const [key, times] of sides) if (times === 1) low.push(at(Math.floor(key / 65536)))
  const hang = []; low.sort((x, y) => x.y - y.y); for (const c of low) if (c.distanceTo(tip) > 1.2 && c.distanceTo(tip) < 5 && !hang.some((h) => h.distanceTo(c) < 0.42) && !low.some((o) => o.y < c.y - 0.004 && o.distanceTo(c) < 0.14)) { hang.push(c); if (r() < 0.45) { const size = 0.022 + 0.05 * r() ** 1.6; out.push(c.x, c.y - size * 0.8, c.z, size) } }
  return new Float32Array(out)
}

export class Drops {
  static async open(base, places, shared, stage) {
    const [models, veins] = await Promise.all([loadModels(base, ['great_drop']), loadMap(base + 'drop_leaf.jpg')])
    return new Drops(models.great_drop, veins, places, shared, stage)
  }

  constructor(model, veins, places, shared, stage) {
    const u = (value) => ({ value })
    this.scene = new THREE.Scene(); this.clear = new THREE.Scene(); this.casts = true
    // the mirror
    this.face = new THREE.Vector4(1, 0, 0, 0); this.nod = [0, 0, 0]; this.still = 0; this.up = new THREE.Vector3(0, 1, 0); this.wobble = 0; this.wobbling = 0
    const pear = assemble(model, (look, geo) => (look === 'water' ? skin(shared, PEAR, geo, null, { side: THREE.FrontSide, uniforms: { uFace: u(this.face), uUp: u(this.up), uWobble: u(0), uWobbled: u(geo.morphs[1].extent / geo.extent), uFocus: stage.lens.glass.uFocus, uNearFar: stage.lens.view.uNearFar } }) : null))
    const leaf = assemble(model, (look, geo) => (look === 'drop_leaf' ? skin(shared, LEAF, geo, null, { wet: 0.95, spec: 0.6, uniforms: { uMap: u(veins), uVeins: u(0.03), uFocus: stage.lens.glass.uFocus, uNearFar: stage.lens.view.uNearFar } }) : null))
    this.at = new THREE.Vector3(...places.heroes.hanging_drop.at)
    for (const q of [pear, leaf]) { q.root.position.copy(this.at); q.root.updateMatrixWorld(true) }
    this.clear.add(pear.root); this.scene.add(leaf.root); this.pear = pear.meshes()[0]; this.mirror = pear.root; (stage.lens.fine ??= new THREE.Scene()).add(this.star = star(shared, stage.lens, new THREE.Vector3(0.438, 0.367, 0.390).add(this.at)), this.beads = droplets(shared, stage.lens, dewOn(leaf.meshes()[0]), { order: 6, deep: crisp.DEEP, glint: [420, 30, 12] }))
    // the rain
    this.own = { uFallen: u(0), uFalls: u(SPEED), uSink: u(0) }; this.lens = stage.lens
    this.fallen = 0; this.tears = []
    const r = seeded(23), crowd = (many, one) => new Float32Array(Array.from({ length: Math.round(many * stage.quality.detail) }, one).flat())
    const between = () => { let z; do z = FROM + (TO - FROM) * r(); while (r() > Math.max((FROM - z) / 55, 0.05)); return [ACROSS * r(), FLOOR + HEIGHT * r(), z, 0.075 * (0.33 / 0.075) ** (r() ** 1.9)] }, spark = () => [...NEAR.map((v) => v * r()), 0.020 * (0.052 / 0.020) ** (r() ** 1.6)]
    this.rain = [rain(shared, this.lens, new Float32Array(4), { ...RAIN, move: `${RAIN.move} r *= mix(1.0, smoothstep(4.0, 14.0, distance(c, cameraPosition)), smoothstep(0.05, 0.5, l));`, uniforms: this.own, cells: 3 }), ...[[BETWEEN, between, 'between'], [SPARKS, spark, 'sparks']].map(([n, one, k]) => rain(shared, this.lens, crowd(n, one), { ...RAIN, move: CROWDS[k], uniforms: this.own, order: 4 }))]
    this.lens.fine.add(...this.rain); this.fill([])
  }

  /** The drops of this run. */
  fill(list) {
    const n = list.length, all = this.drops = new Float32Array((n + SPLASH) * 4), rain = this.rain[0]; this.list = list; this.n = n
    list.forEach((d, i) => all.set(d, i * 4)); rain.geometry.dispose(); rain.geometry = each(all, {}, 3); this.buffer = rain.geometry.attributes.iDrop; this.seenBurst = 0
  }

  update(dt, story, events, stage) {
    const eye = stage.camera.position, { rain: law } = story
    if (this.list !== law.drops) this.fill(law.drops)
    // the mirror
    const near = eye.distanceTo(this.at); this.scene.visible = this.mirror.visible = near < 260; this.star.visible = near < 170; this.beads.visible = near < 60
    if (this.mirror.visible) {
      this.wobbling += (-this.wobble * 190 - this.wobbling * 2.4) * dt; this.wobble += this.wobbling * dt
      for (const e of events) if (e.name === 'arrive' && near < 40) this.wobbling += 9
      const w = stage.shared.uWorld.value; this.pear.material.uniforms.uMorph.value = 0.25 + 0.22 * Math.sin(1.9 * w) + 0.12 * Math.sin(3.1 * w); this.pear.material.uniforms.uWobble.value = this.wobble
      // a hummingbird never holds its head still for long: a quick small turn, a pause, another one
      if ((this.still -= dt) < 0) { this.still = 0.22 + 0.7 * Math.random() ** 2; this.nod = [0.11, 0.030, 0.022].map((k) => k * (Math.random() - 0.5)) }
      const go = toward(26, dt), h = this.face; h.set(Math.min(1, 9 / near), lerp(h.y, this.nod[0], go), lerp(h.z, this.nod[1], go), lerp(h.w, this.nod[2], go)); this.up.set(0, 1, 0).applyQuaternion(stage.camera.quaternion)
    }
    // the rain: it falls until time stops, and comes to rest where the rules say each drop hangs
    const z = eye.z, about = z < -230 && z > -960; for (const m of this.rain) m.visible = about
    if (!about) return
    const free = SPEED * story.rate ** 0.5
    if (story.slow > 0.02 && !this.leaving) { this.goal ??= Math.ceil((this.fallen + 40) / HEIGHT) * HEIGHT; const go = Math.min((this.goal - this.fallen) * toward(5.5, dt), SPEED * dt); this.fallen += go; this.falls = go / Math.max(dt, 1e-4) } else { this.goal = null; this.falls = free * (1 - story.slow); this.fallen += this.falls * dt }
    this.leaving = story.slow > 0 && story.slow < (this.was ?? 0) ? true : story.slow === 0 ? false : this.leaving; this.was = story.slow
    this.own.uFallen.value = this.fallen % HEIGHT; this.own.uFalls.value = this.falls; this.own.uSink.value = 0.5 * Math.sin(story.clock * 0.5) * story.slow
    if (law.burst.size !== this.seenBurst) { this.seenBurst = law.burst.size; for (const i of law.burst) { this.drops[i * 4 + 3] = 0; this.buffer.addUpdateRange(i * 4, 4) } this.buffer.needsUpdate = true }
    for (const e of events) if (e.name === 'splash') this.burst(e, stage)
    if (this.tears.length) this.scatter(dt, story.rate)
  }

  burst({ at, r }, stage) {
    const go = new THREE.Vector3(0, 0, -1).applyQuaternion(stage.camera.quaternion)
    for (let k = 0; k < 56; k++) {
      const a = Math.random() * TAU, h = Math.random() * 2 - 1, s = Math.sqrt(1 - h * h), v = 40 + 90 * Math.random(), d = [Math.cos(a) * s, h, Math.sin(a) * s]
      this.tears.push({ p: [at[0] + d[0] * r, at[1] + d[1] * r, at[2] + d[2] * r], v: [d[0] * v + go.x * 130, d[1] * v + go.y * 130 + 30, d[2] * v + go.z * 130], r: r * (0.09 + 0.36 * Math.random() ** 2.4), t: 0, age: 0 })
    }
    if (this.tears.length > SPLASH) this.tears.splice(0, this.tears.length - SPLASH)
  }
  /** They burst out as fast as they would, and then time catches them as well: a crown of drops that hangs in front of us. */
  scatter(real, rate) {
    const from = this.n; let dt = 0
    this.tears = this.tears.filter((q) => { q.age += real; dt = real * lerp(1, Math.max(rate, 0.05), smooth(0.04, 0.26, q.age)); return (q.t += dt) < 0.42 })
    for (let i = 0; i < SPLASH; i++) {
      const q = this.tears[i]
      if (!q) { this.drops[(from + i) * 4 + 3] = 0; continue }
      for (let k = 0; k < 3; k++) { q.v[k] *= Math.exp(-dt * 2.2); q.p[k] += q.v[k] * dt }
      q.v[1] -= 500 * dt; this.drops.set([...q.p, -q.r * Math.min(1, (0.42 - q.t) * 6)], (from + i) * 4)      // minus: it flies its own way
    }
    this.buffer.addUpdateRange(from * 4, SPLASH * 4); this.buffer.needsUpdate = true      // three.js empties the list of ranges when it has sent them
  }

  film(k, f, stage) {
    if (this.list !== window.game.story.rain.drops) this.fill(window.game.story.rain.drops)
    this.face.set(1, 0, 0, 0); this.pear.material.uniforms.uMorph.value = 0.25 + 0.35 * smooth(4.8, 6.1, k / 24); this.scene.visible = this.mirror.visible = this.star.visible = this.beads.visible = k > 60 && k < 190; this.up.set(0, 1, 0).applyQuaternion(stage.camera.quaternion)
    for (const m of this.rain) m.visible = k > 309 && k < 430; const [clock, rate] = f.rain; this.own.uFallen.value = ((((clock - 14.18469) * SPEED) % HEIGHT) + HEIGHT) % HEIGHT; this.own.uFalls.value = SPEED * rate      // the composed drops stand in their places at 15.6 s
  }
}
