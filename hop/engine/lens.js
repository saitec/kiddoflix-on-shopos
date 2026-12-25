// Everything between the lit scene and the screen, in the order in which the light meets it:
//   mist      shade in corners and under feet (SSAO, contact shadows), sunbeams, fog that lies low and drifts
//   mirror    what polished floors show of the picture (screen space reflections)
//   focus     depth of field · smear: motion blur of the world behind the hero
//   shrink, grow   bloom, and the diffusion of a mist filter in front of the glass
//   flare     ghosts and a streak from what is very bright
//   pupil     the eye gets used to the light (auto exposure)
//   last      halation, colour fringes at the rim, sharpening, film curve, split toning, vignette, grain
import * as THREE from './three.js'
import { EXACT, hash, noise } from './light.js'

const vertex = /* glsl */ `${EXACT} in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`
const head = /* glsl */ `${EXACT} in vec2 vUv; out vec4 colour;
uniform highp sampler2D uDepth; uniform mat4 uUnproject; uniform vec3 uEye; uniform vec2 uNearFar, uSize; uniform float uFrame;
float away(float d) { float n = uNearFar.x, f = uNearFar.y; return n * f / (f - d * (f - n)); }      // along the view axis
vec3 placeOf(vec2 uv, float d) { vec4 p = uUnproject * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
`

// Air: haze that thickens with distance, and the sun gathered along the line of sight through its own picture, which draws the beams. In the same looks, the shade that near things throw on each other.
// What a surface keeps of its light is in alpha.
const mist = /* glsl */ `${head}
uniform highp sampler2DShadow uSunMap; uniform mat4 uSunMatrix; uniform vec3 uSun, uSunRgb, uHaze, uFogRgb; uniform vec4 uFog; uniform float uThick, uBeams, uTime, uShade, uFocal; uniform mat4 uProject; uniform int uSteps; ${noise}
float sunAt(vec3 p) { vec3 q = (uSunMatrix * vec4(p, 1.0)).xyz; if (min(q.x, q.y) < 0.0 || max(q.x, max(q.y, q.z)) > 1.0) return uOutside; return texture(uSunMap, q); }
// uFog: how thick it is on the ground, how fast it thins out above it, where the ground is, how far from the eye it begins
float fogAt(vec3 p) { float h = max(p.y - uFog.z, 0.0); if (h * uFog.y > 5.0) return 0.0; vec3 q = p * vec3(0.30, 0.55, 0.30) + vec3(uTime * 0.10, -uTime * 0.03, uTime * 0.04); return uFog.x * exp(-h * uFog.y) * smoothstep(0.30, 0.72, clouds(q)) * 1.8; }
float hg(float g, float c) { float k = max(1.0 + g * g - 2.0 * g * c, 1e-3); return (1.0 - g * g) / (k * sqrt(k)); }
void main() {
  float z = texture(uDepth, vUv).r; vec3 at = placeOf(vUv, z), v = at - uEye; float d = length(v), front = away(z); v /= d;
  ivec2 g = ivec2(gl_FragCoord.xy) & 3; int o = (g.x ^ g.y) & 1, w = (g.x ^ g.y) >> 1; float j = fract((float(o * 8 + (g.y & 1) * 4 + w * 2 + (g.y >> 1)) + 0.5) / 16.0 + uFrame * 0.61803399);      // sixteen starts in every four by four points: the next pass takes the mean of exactly these
  float far = min(d, 46.0), step_ = far / float(uSteps), sum = 0.0, left = 1.0, c = dot(v, uSun), toSun = 0.30 + 0.9 * hg(0.55, c); vec3 fog = vec3(0.0);
  for (int k = 0; k < uSteps; k++) { vec3 p = uEye + v * (float(k) + j) * step_; float thick = 0.65 + 0.7 * noise(p * 0.55 + vec3(uTime * 0.12, -uTime * 0.05, 0.0)); float s = sunAt(p), way = (float(k) + j) * step_; sum += s * thick * exp(-0.018 * way);
    float stops = 1.0 - exp(-fogAt(p) * step_ * smoothstep(uFog.w, uFog.w + 5.0, way)); fog += left * stops * (uFogRgb + uSunRgb * s * 0.16 * toSun); left *= 1.0 - stops; }
  float beams = sum * step_ * uBeams * (0.75 * hg(0.62, c) + 0.25), keep = exp(-uThick * max(d - 9.0, 0.0) * (z >= 1.0 ? 0.35 : 1.0)), ao = 0.0;
  if (z < 1.0 && uShade > 0.0) {
    vec2 px = 1.0 / uSize; vec3 a = placeOf(vUv + vec2(px.x * 2.0, 0.0), texture(uDepth, vUv + vec2(px.x * 2.0, 0.0)).r) - at, b = at - placeOf(vUv - vec2(px.x * 2.0, 0.0), texture(uDepth, vUv - vec2(px.x * 2.0, 0.0)).r), e = placeOf(vUv + vec2(0.0, px.y * 2.0), texture(uDepth, vUv + vec2(0.0, px.y * 2.0)).r) - at, f = at - placeOf(vUv - vec2(0.0, px.y * 2.0), texture(uDepth, vUv - vec2(0.0, px.y * 2.0)).r);
    vec3 n = normalize(cross(dot(a, a) < dot(b, b) ? a : b, dot(e, e) < dot(f, f) ? e : f)); float reach = 0.55, r = clamp(uFocal * reach / front, 3.0, 0.16 * uSize.y);
    for (int k = 0; k < 9; k++) { float t = (float(k) + j) * 2.3999632, s = sqrt((float(k) + 0.6) / 9.0) * r; vec2 q = vUv + vec2(cos(t), sin(t)) * s * px; vec3 to = placeOf(q, texture(uDepth, q).r) - at; float l = length(to) + 1e-4; ao += max(dot(n, to / l) - 0.12, 0.0) * smoothstep(reach * 1.6, 0.0, l); }
    ao = clamp(ao / 9.0 * 2.6 * uShade, 0.0, 0.75);
    #ifdef CONTACT
    // a few steps towards the sun: the thin dark line where a foot meets the floor, too fine for the sun's own picture
    if (dot(n, uSun) > 0.05 && front < 24.0) { float hit = 0.0; for (int k = 0; k < 8; k++) { vec3 p = at + n * 0.012 * front * 0.12 + uSun * (float(k) + 0.3 + j) * 0.030; vec4 q = uProject * vec4(p, 1.0); vec2 uv = q.xy / q.w * 0.5 + 0.5; float gap = q.w - away(texture(uDepth, uv).r); if (gap > 0.012 && gap < 0.20) { hit = 1.0 - float(k) / 9.0; break; } } ao = max(ao, hit * 0.42 * uShade); }
    #endif
  }
  colour = vec4(((uHaze * (1.0 - keep)) * left + fog) + uSunRgb * beams, keep * left * (1.0 - ao));
}`
const calm = /* glsl */ `${head} uniform sampler2D uFrom;
void main() {
  vec2 px = 1.0 / vec2(textureSize(uFrom, 0)); float z = away(texture(uDepth, vUv).r), w = 0.0; vec4 s = vec4(0.0);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec2 at = vUv + (vec2(x, y) - 1.5) * px; float k = exp(-abs(away(texture(uDepth, at).r) - z) / (z * 0.02 + 0.05)) + 1e-4; s += texture(uFrom, at) * k; w += k; }
  colour = s / w;
}`
const compose = /* glsl */ `${head} uniform sampler2D uScene, uMist;
void main() {
  vec4 s = texture(uScene, vUv); if (any(isnan(s)) || any(isinf(s))) s = vec4(0.0); float z = away(texture(uDepth, vUv).r), w = 0.0; vec4 m = vec4(0.0);
  vec2 size = vec2(textureSize(uMist, 0)), f = fract(vUv * size - 0.5), base = (floor(vUv * size - 0.5) + 0.5) / size;
  for (int k = 0; k < 4; k++) { vec2 o = vec2(k & 1, k >> 1), uv = base + o / size; float b = mix(1.0 - f.x, f.x, o.x) * mix(1.0 - f.y, f.y, o.y) + 1e-3; b *= exp(-abs(away(texture(uDepth, uv).r) - z) / (z * 0.03 + 0.05)) + 1e-4; m += texture(uMist, uv) * b; w += b; }
  m /= w; colour = vec4(max(s.rgb, 0.0) * m.a + m.rgb, 1.0);
}`

// Polished things mirror the picture. For every such place a look walks along the mirrored way until it is behind something that was drawn, then halves its last step.
const mirror = /* glsl */ `${head} uniform sampler2D uFrom, uScene; uniform mat4 uProject;
void main() {
  float gloss = 1.0 - texture(uScene, vUv).a, z = texture(uDepth, vUv).r; colour = vec4(0.0); if (gloss < 0.04 || z >= 1.0) return;
  vec2 px = 2.0 / uSize; vec3 at = placeOf(vUv, z); if (length(at - uEye) > 30.0) return;
  vec3 a = placeOf(vUv + vec2(px.x, 0.0), texture(uDepth, vUv + vec2(px.x, 0.0)).r) - at, b = at - placeOf(vUv - vec2(px.x, 0.0), texture(uDepth, vUv - vec2(px.x, 0.0)).r), e = placeOf(vUv + vec2(0.0, px.y), texture(uDepth, vUv + vec2(0.0, px.y)).r) - at, f = at - placeOf(vUv - vec2(0.0, px.y), texture(uDepth, vUv - vec2(0.0, px.y)).r);
  vec3 n = normalize(cross(dot(a, a) < dot(b, b) ? a : b, dot(e, e) < dot(f, f) ? e : f)), v = normalize(at - uEye); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), flat_ = smoothstep(0.55, 0.92, n.y); if (flat_ <= 0.0) return;
  vec3 r = reflect(v, normalize(n + (vec3(j, fract(j * 7.3), fract(j * 13.7)) - 0.5) * 0.045)); float t = 0.06 + 0.05 * j, was = 0.0, hit = 0.0; vec2 uv = vUv;
  for (int k = 0; k < 26; k++) {
    vec4 q = uProject * vec4(at + r * t, 1.0); uv = q.xy / q.w * 0.5 + 0.5; if (q.w <= 0.0 || any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) break;
    float gap = q.w - away(texture(uDepth, uv).r); if (gap > 0.0) {
      float lo = was, hi = t; for (int i = 0; i < 5; i++) { float m = 0.5 * (lo + hi); q = uProject * vec4(at + r * m, 1.0); if (q.w > away(texture(uDepth, q.xy / q.w * 0.5 + 0.5).r)) hi = m; else lo = m; }
      q = uProject * vec4(at + r * hi, 1.0); uv = q.xy / q.w * 0.5 + 0.5; if (abs(q.w - away(texture(uDepth, uv).r)) < 0.10 + 0.05 * hi) { hit = 1.0; t = hi; break; }
    }
    was = t; t += 0.09 + 0.16 * t;
  }
  vec2 rim = smoothstep(vec2(0.0), vec2(0.10), uv) * smoothstep(vec2(0.0), vec2(0.10), 1.0 - uv); float w = hit * rim.x * rim.y * exp(-t * 0.22) * gloss * flat_ * (0.10 + 0.90 * pow(1.0 - max(dot(-v, n), 0.0), 3.0));
  colour = vec4(min(texture(uFrom, uv).rgb, vec3(6.0)) * w, w);
}`
const varnish = /* glsl */ `${head} uniform sampler2D uFrom, uAdd; void main() { vec4 r = texture(uAdd, vUv); colour = vec4(texture(uFrom, vUv).rgb * (1.0 - r.a) + r.rgb, 1.0); }`

// Focus. The blur of a point is the lens opening seen from there: opening * |1/distance - 1/focus|.
const blurOf = /* glsl */ `uniform float uFocus, uOpening, uFocal; float blurAt(float z) { return clamp(uFocal * uOpening * (1.0 / uFocus - 1.0 / z), -0.03 * uSize.y, 0.03 * uSize.y) * 0.5; }`   // radius in full pixels: far is plus, near is minus
// At half the size every place says how far it is out of focus (side) and shows the colour of just what is out of focus there, times how much it is (colour.a).
// So nothing of a bright sharp petal gets into the softness behind it, not even in the smaller copies: it would glow.
const prepare = /* glsl */ `${head.replace('out vec4 colour;', 'layout(location = 0) out vec4 colour; layout(location = 1) out vec4 side;')}${blurOf} uniform sampler2D uFrom;
void main() {
  vec2 px = 0.5 / uSize; vec3 s[4], c = vec3(0.0); float r[4], far = 0.0, near = 0.0, w = 0.0;
  for (int k = 0; k < 4; k++) { vec2 uv = vUv + (vec2(k & 1, k >> 1) * 2.0 - 1.0) * px; s[k] = texture(uFrom, uv).rgb; r[k] = blurAt(away(texture(uDepth, uv).r)); far = max(far, r[k]); near = min(near, r[k]); }
  float at = -near > far ? near : far;
  for (int k = 0; k < 4; k++) { float g = (max(r[k] * at, 0.0) + 0.001) / (1.0 + max(s[k].r, max(s[k].g, s[k].b)) * 0.15); c += min(s[k], vec3(12.0)) * g; w += g; }
  side = vec4(at); colour = vec4(c / w, 1.0) * (abs(at) + 0.04);
}`
const gather = /* glsl */ `${head} uniform sampler2D uFrom, uSide; uniform int uTaps; uniform float uLargest;
void main() {
  vec2 px = 1.0 / vec2(textureSize(uFrom, 0)); vec4 m = texture(uFrom, vUv); float here = texture(uSide, vUv).r, a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  float reach = uLargest * 0.5, mine = abs(here) * 0.5, lod = max(log2(reach * sqrt(3.1416 / float(uTaps))) - 0.5, 0.0), soft = exp2(lod) * 0.5 + 0.5, w = 0.02 + smoothstep(0.5, 1.2, mine), cover = 0.0; vec3 sum = m.rgb / m.a * w;
  for (int k = 0; k < uTaps; k++) {
    float r = sqrt((float(k) + 0.5) / float(uTaps)) * reach, t = a + float(k) * 2.3999632; vec2 at = vUv + vec2(cos(t), sin(t)) * r * px;
    vec4 s = textureLod(uFrom, at, lod); float there = textureLod(uSide, at, lod).r, theirs = abs(there) * 0.5, behind = step(here + 0.5, there);
    theirs = mix(theirs, min(theirs, mine), behind);                     // what lies further back does not spill over what is sharp in front of it
    float k1 = smoothstep(r - soft, r + soft, theirs) * min(max(mine * mine, 0.6) / max(theirs * theirs, 0.6), 6.0);
    k1 += behind * 0.05 * smoothstep(1.2, 0.5, mine) * exp(-r / soft);      // a sharp place is drawn elsewhere: here it holds what lies behind it, for its neighbours
    sum += s.rgb / s.a * k1; w += k1; if (there < 0.0) cover += smoothstep(r - soft, r + soft, abs(there) * 0.5);
  }
  colour = vec4(sum / w, clamp(cover / float(uTaps) * 2.2, 0.0, 1.0));
}`
// The taps of neighbours were turned against each other; a small ring evens that out.
const even = /* glsl */ `${head} uniform sampler2D uFrom, uSide; uniform float uRing;
void main() {
  vec2 px = 1.0 / vec2(textureSize(uFrom, 0)); float mine = abs(texture(uSide, vUv).r) * 0.5, r = min(uRing, mine * 0.35); vec4 m = texture(uFrom, vUv), s = m; float w = 1.0;
  for (int k = 0; k < 8; k++) { float t = float(k) * 0.7853982 + 0.3; vec2 at = vUv + vec2(cos(t), sin(t)) * r * (k % 2 == 0 ? 1.0 : 0.55) * px; float b = 1.0 - min(abs(abs(texture(uSide, at).r) * 0.5 - mine) / (mine + 0.5), 1.0); s += texture(uFrom, at) * b; w += b; }
  colour = s / w;
}`
const focus = /* glsl */ `${head}${blurOf} uniform sampler2D uFrom, uSoft;
void main() {
  float here = blurAt(away(texture(uDepth, vUv).r)), r = abs(here), w = 1.0; vec4 s = texture(uSoft, vUv), own = texture(uFrom, vUv); vec3 c = own.rgb;
  // for a blur of a few pixels the picture of half the size is too coarse: a thin bright stem became a row of beads
  if (r > 0.4 && r < 5.0) for (int k = 0; k < 8; k++) {
    float t = float(k) * 2.3999632, far = sqrt((float(k) + 0.5) / 8.0) * min(r, 3.2); vec2 at = vUv + vec2(cos(t), sin(t)) * far / uSize;
    float k1 = clamp(abs(blurAt(away(texture(uDepth, at).r))) - far + 1.0, 0.0, 1.0); c += min(texture(uFrom, at).rgb, vec3(12.0)) * k1; w += k1;      // what is sharp does not spill
  }
  colour = vec4(mix(c / w, s.rgb, max(smoothstep(2.6, 4.8, r), s.a)), 1.0);
  // on the outline of something sharp only the share of what lies behind it is exchanged, sharp for soft
  if (own.a < 1.0) {
    float front = here, back = here; vec2 by = vUv;
    for (int k = 0; k < 9; k++) { vec2 at = vUv + vec2(k % 3 - 1, k / 3 - 1) / uSize; float q = blurAt(away(texture(uDepth, at).r)); front = min(front, q); if (q > back) { back = q; by = at; } }
    vec3 mixed = clamp(own.rgb + (1.0 - own.a) * (s.rgb - texture(uFrom, by).rgb), min(own.rgb, s.rgb), max(own.rgb, s.rgb));
    colour.rgb = mix(colour.rgb, mix(mixed, s.rgb, s.a), smoothstep(2.6, 4.8, back) * smoothstep(3.0, 1.0, abs(front)));
  }
}`

// How far every point went across the picture since the last one. What stands still in the world: from its depth and the two cameras. What moves by itself has drawn its own way into uMoves (moves below).
const went = /* glsl */ `uniform sampler2D uMoves; uniform mat4 uNow, uWas;
vec2 wentAt(vec2 uv) { vec4 m = textureLod(uMoves, uv, 0.0); if (m.a > 0.5) return m.xy; vec4 p = vec4(placeOf(uv, min(texture(uDepth, uv).r, 0.99999)), 1.0), a = uNow * p, b = uWas * p; return b.w <= 0.0 ? vec2(0.0) : (a.xy / a.w - b.xy / b.w) * 0.5; }`
const moves = (of) => { const q = Boolean(of.uniforms.uSize); return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...(q && { uLow: of.uniforms.uLow, uSize: of.uniforms.uSize }), uGrow: { value: 0 }, uWasModel: { value: new THREE.Matrix4() }, ...moves.own }, defines: q ? { PACKED: '' } : {},
  vertexShader: /* glsl */ `${EXACT} uniform mat4 modelMatrix, viewMatrix, projectionMatrix, uNow, uWas, uWasModel; uniform float uGrow; in vec3 position, normal; out vec4 vNow, vWas;
#ifdef PACKED
uniform vec3 uLow; uniform float uSize;
#endif
void main() { vec3 own = position;
#ifdef PACKED
  own = own * uSize + uLow;
#endif
  own += normal * uGrow; vec4 at = modelMatrix * vec4(own, 1.0); vNow = uNow * at; vWas = uWas * uWasModel * vec4(own, 1.0); gl_Position = projectionMatrix * viewMatrix * at; }`,
  fragmentShader: /* glsl */ `${EXACT} in vec4 vNow, vWas; out vec4 colour; uniform sampler2D uDepth; uniform vec2 uNearFar; float away(float d) { float n = uNearFar.x, f = uNearFar.y; return n * f / (f - d * (f - n)); }
void main() { if (away(gl_FragCoord.z) > away(texelFetch(uDepth, ivec2(gl_FragCoord.xy), 0).r) + 0.12) discard; colour = vec4((vNow.xy / vNow.w - vWas.xy / vWas.w) * 0.5, 0.0, 1.0); }` }) }

// Temporal anti-aliasing: every picture is taken a part of a point aside, and what the last ones showed of the same place is carried along with its movement and mixed in. What can no longer be true is cut back to what stands around it now.
const settle = /* glsl */ `${head}${went} uniform sampler2D uFrom, uPast; uniform float uKeepOn;
vec3 toY(vec3 c) { return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); } vec3 toRgb(vec3 y) { return vec3(y.x + y.y - y.z, y.x + y.z, y.x - y.y - y.z); }
vec3 squeeze(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); } vec3 loosen(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-3); }      // a glint must not outvote its neighbours
vec3 past(vec2 uv) {      // Catmull and Rom in five looks: plain filtering would make the picture softer with every step
  vec2 p = uv * uSize, c = floor(p - 0.5) + 0.5, f = p - c, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2, a = (c - 1.0) / uSize, b = (c + 2.0) / uSize, m = (c + w2 / w12) / uSize; vec4 s = vec4(0.0);
  s += vec4(texture(uPast, vec2(m.x, a.y)).rgb, 1.0) * w12.x * w0.y; s += vec4(texture(uPast, vec2(a.x, m.y)).rgb, 1.0) * w0.x * w12.y; s += vec4(texture(uPast, m).rgb, 1.0) * w12.x * w12.y; s += vec4(texture(uPast, vec2(b.x, m.y)).rgb, 1.0) * w3.x * w12.y; s += vec4(texture(uPast, vec2(m.x, b.y)).rgb, 1.0) * w12.x * w3.y; return max(s.rgb / s.a, 0.0);
}
void main() {
  vec2 px = 1.0 / uSize, by = vUv; vec3 c = squeeze(texture(uFrom, vUv).rgb), m1 = vec3(0.0), m2 = vec3(0.0); float least = 2.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 uv = vUv + vec2(x, y) * px; vec3 q = toY(squeeze(texture(uFrom, uv).rgb)); m1 += q; m2 += q * q; float d = texture(uDepth, uv).r; if (d < least) { least = d; by = uv; } }
  m1 /= 9.0; vec3 wide = sqrt(max(m2 / 9.0 - m1 * m1, 0.0)) * 1.2 + 0.002; vec2 go = wentAt(by), uv = vUv - go; if (uKeepOn <= 0.0 || any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) { colour = vec4(loosen(c), 1.0); return; }
  vec3 h = toY(squeeze(past(uv))), d = h - m1, k = abs(d / wide); float over = max(k.x, max(k.y, k.z)); if (over > 1.0) h = m1 + d / over;
  float keep = mix(0.92, 0.80, clamp(length(go * uSize) / 24.0, 0.0, 1.0)) * uKeepOn; colour = vec4(loosen(max(toRgb(mix(toY(c), h, keep)), 0.0)), 1.0);
}`

// Movement: every point is smeared along the way it took across the picture while the shutter was open.
const smear = /* glsl */ `${head}${went} uniform sampler2D uFrom; uniform float uShutter;
void main() {
  vec2 go = wentAt(vUv) * uShutter; float l = length(go * uSize), most = 0.035 * uSize.y, here = away(texture(uDepth, vUv).r); if (l > most) { go *= most / l; l = most; }
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * mod(uFrame, 64.0), vec2(0.06711056, 0.00583715)))) - 0.5, w = 0.0; vec3 c = vec3(0.0); int n = l < 0.8 ? 1 : int(min(l * 0.8 + 3.0, float(LOOKS)));
  for (int k = 0; k < n; k++) {
    vec2 at = vUv - go * ((float(k) + 0.5 + j) / float(n) - 0.5) * (n == 1 ? 0.0 : 1.0); float b = 1.0;
    if (n > 1) { float gap = here - away(texture(uDepth, at).r); if (gap > 0.35) b = mix(0.02, 1.0, clamp(length(wentAt(at) * uShutter * uSize) / l, 0.0, 1.0)); }      // he keeps pace with the camera: the world that goes by behind him does not take his colours along
    c += textureLod(uFrom, at, 0.0).rgb * b; w += b;
  }
  colour = vec4(c / w, 1.0);
}`

const shrink = /* glsl */ `${EXACT} in vec2 vUv; out vec4 colour; uniform sampler2D uFrom; uniform float uKeep, uMilk;      // uMilk: how much of all light, bright or not, the diffusion filter spreads
void main() {
  vec2 p = 1.0 / vec2(textureSize(uFrom, 0)); vec3 s = texture(uFrom, vUv).rgb * 4.0;
  for (int k = 0; k < 4; k++) { vec2 o = (vec2(k & 1, k >> 1) * 2.0 - 1.0) * p; s += texture(uFrom, vUv + o).rgb; }
  s /= 8.0; if (uKeep > 0.0) { float l = max(s.r, max(s.g, s.b)), x = max(l - uKeep, 0.0); s *= max(x * x / (x + 0.6) / max(l, 1e-4), uMilk); s = min(s, vec3(40.0)); }
  colour = vec4(s, 1.0);
}`
const grow = /* glsl */ `${EXACT} in vec2 vUv; out vec4 colour; uniform sampler2D uFrom, uAdd; uniform float uSpread;
void main() {
  vec2 p = 1.0 / vec2(textureSize(uFrom, 0)); vec3 s = vec3(0.0);
  for (int k = 0; k < 4; k++) { vec2 o = (vec2(k & 1, k >> 1) * 2.0 - 1.0) * p; s += texture(uFrom, vUv + o * 0.5).rgb * 2.0; vec2 q = k == 0 ? vec2(p.x, 0.0) : k == 1 ? vec2(-p.x, 0.0) : k == 2 ? vec2(0.0, p.y) : vec2(0.0, -p.y); s += texture(uFrom, vUv + q).rgb; }
  colour = vec4(texture(uAdd, vUv).rgb + s / 12.0 * uSpread, 1.0);
}`

// Light that goes back and forth between the lenses: a few pale copies of what is very bright, turned about the middle, and a thin streak across.
const flare = /* glsl */ `${EXACT} in vec2 vUv; out vec4 colour; uniform sampler2D uFrom;
vec3 hot(vec2 uv, float lod) { vec2 e = smoothstep(vec2(0.0), vec2(0.12), uv) * smoothstep(vec2(0.0), vec2(0.12), 1.0 - uv); vec3 c = texture(uFrom, uv).rgb; float l = max(c.r, max(c.g, c.b)); return c * smoothstep(0.7, 2.6, l) * e.x * e.y; }
void main() {
  vec2 p = 1.0 - vUv, d = (0.5 - p); vec3 c = vec3(0.0);
  c += hot(p + d * 0.42, 0.0) * vec3(1.0, 0.55, 0.30) * 0.30; c += hot(p + d * 0.74, 0.0) * vec3(0.35, 0.75, 1.0) * 0.22; c += hot(p + d * 1.45, 0.0) * vec3(0.75, 0.45, 1.0) * 0.20; c += hot(0.5 + (vUv - 0.5) * 0.62, 0.0) * vec3(0.5, 1.0, 0.6) * 0.10;
  vec3 s = vec3(0.0); float w = 0.0, px = 1.0 / float(textureSize(uFrom, 0).x); for (int k = -12; k <= 12; k++) { float a = exp(-abs(float(k)) * 0.17); s += hot(vUv + vec2(float(k) * px * 2.0, 0.0), 0.0) * a; w += a; } c += s / w * vec3(0.75, 0.88, 1.0) * 0.55;
  colour = vec4(min(c, vec3(4.0)), 1.0);
}`
// How bright the picture is, as a mean of log2 over 160 places; half of what is missing or too much is made up for, slowly.
const pupil = /* glsl */ `${EXACT} in vec2 vUv; out vec4 colour; uniform sampler2D uFrom, uHad; uniform float uExposure, uQuick;
void main() { float s = 0.0; for (int k = 0; k < 160; k++) s += log2(max(dot(texture(uFrom, (vec2(k % 16, k / 16) + 0.5) / vec2(16.0, 10.0)).rgb, vec3(0.2126, 0.7152, 0.0722)) * uExposure, 0.0) + 0.004); float want = clamp((-2.05 - s / 160.0) * 0.45, -0.35, 0.40); colour = vec4(mix(texelFetch(uHad, ivec2(0), 0).r, want, uQuick), 0.0, 0.0, 1.0); }`

const last = /* glsl */ `${EXACT} in vec2 vUv; out vec4 colour; uniform sampler2D uFrom, uGlow, uWide, uFlare, uPupil; uniform float uExposure, uGlowing, uGrain, uFrame, uFade, uRich, uWarmth, uMilky, uFringe, uCrisp, uFlaring; uniform vec3 uFadeTo, uShadeTone, uLightTone; ${hash}
#ifdef EDGES
// Phones draw one look a pixel; steps along edges are found by their brightness and blended along the edge (after Timothy Lottes' FXAA).
float bright(vec3 c) { return sqrt(dot(c / (c + 0.35), vec3(0.299, 0.587, 0.114))); }
vec3 sharp(vec2 uv) {
  vec2 p = 1.0 / vec2(textureSize(uFrom, 0)); vec3 m = texture(uFrom, uv).rgb;
  float l = bright(m), a = bright(texture(uFrom, uv + vec2(-p.x, -p.y)).rgb), b = bright(texture(uFrom, uv + vec2(p.x, -p.y)).rgb), c = bright(texture(uFrom, uv + vec2(-p.x, p.y)).rgb), d = bright(texture(uFrom, uv + p).rgb);
  float lo = min(l, min(min(a, b), min(c, d))), hi = max(l, max(max(a, b), max(c, d))); if (hi - lo < max(0.03, hi * 0.12)) return m;
  vec2 go = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float least = 1.0 / (min(abs(go.x), abs(go.y)) + max((a + b + c + d) * 0.03125, 0.0078125)); go = clamp(go * least, -8.0, 8.0) * p;
  vec3 near = 0.5 * (texture(uFrom, uv - go / 6.0).rgb + texture(uFrom, uv + go / 6.0).rgb), wide = near * 0.5 + 0.25 * (texture(uFrom, uv - go * 0.5).rgb + texture(uFrom, uv + go * 0.5).rgb); float w = bright(wide);
  return w < lo || w > hi ? near : wide;
}
#else
vec3 sharp(vec2 uv) { return texture(uFrom, uv).rgb; }
#endif
// A film's curve, kept gentle: bright colours stay colours for as long as they can (after Stephen Hill's fit of ACES).
vec3 film(vec3 c) {
  c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c; c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
  return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
}
void main() {
  vec2 size = vec2(textureSize(uFrom, 0)); float wide = size.x / size.y; vec2 mid = vUv - 0.5, out_ = mid * dot(mid, mid) * uFringe; vec3 c = sharp(vUv); if (uFringe > 0.0) { c.r = mix(c.r, texture(uFrom, vUv - out_).r, 1.0); c.b = mix(c.b, texture(uFrom, vUv + out_).b, 1.0); }      // the glass bends red less than blue, and only towards the rim
  if (uCrisp > 0.0) { vec2 p = 1.0 / size; vec3 a = texture(uFrom, vUv + vec2(p.x, 0.0)).rgb, b = texture(uFrom, vUv - vec2(p.x, 0.0)).rgb, d = texture(uFrom, vUv + vec2(0.0, p.y)).rgb, e = texture(uFrom, vUv - vec2(0.0, p.y)).rgb, lo = min(c, min(min(a, b), min(d, e))), hi = max(c, max(max(a, b), max(d, e))); vec3 k = sqrt(clamp(min(lo, 1.6 - min(hi, 1.6)) / max(hi, 1e-3), 0.0, 1.0)) * -uCrisp; c = clamp((c + (a + b + d + e) * k) / (1.0 + 4.0 * k), lo * 0.9, hi * 1.1); }      // sharper where there is room for it (after AMD's CAS)
  vec3 glow = texture(uGlow, vUv).rgb, wide_ = texture(uWide, vUv).rgb; c = c * (1.0 - uMilky) + glow * uGlowing + wide_ * wide_ / (wide_ + 1.5) * vec3(0.090, 0.022, 0.006) + texture(uFlare, vUv).rgb * uFlaring;      // the diffusion filter, and the red ring that film draws around a bright window
  c *= uExposure * exp2(texelFetch(uPupil, ivec2(0), 0).r);
  c *= mix(vec3(1.0), vec3(1.06, 1.0, 0.90), uWarmth); c = film(c); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, uRich), 0.0); c = c * mix(vec3(1.0), uLightTone, smoothstep(0.25, 0.9, l)) + uShadeTone * (1.0 - smoothstep(0.0, 0.35, l)) * 0.02; c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.30); vec2 q = (vUv * 2.0 - 1.0) * vec2(wide, 1.0); float r2 = dot(q, q) / (wide * wide + 1.0); c *= exp2(-0.30 * r2 * r2);
  float g = hash(gl_FragCoord.xy + fract(uFrame * 0.618034) * 961.0) - 0.5; c += g * uGrain * (0.4 + 2.0 * l * (1.0 - l)); colour = vec4(mix(c, uFadeTo, uFade) + (hash(gl_FragCoord.xy * 1.7 + 31.0) + hash(gl_FragCoord.yx * 1.3 + 7.0) - 1.0) / 255.0, 1.0);      // no steps in soft skies
}`

const triangle = new THREE.BufferGeometry(); triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
class Pass {
  constructor(fragmentShader, uniforms, defines = {}) {
    this.uniforms = uniforms; this.scene = new THREE.Scene(); const m = new THREE.Mesh(triangle, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false })); m.frustumCulled = false; this.scene.add(m)
  }
  draw(renderer, target) { renderer.setRenderTarget(target); renderer.render(this.scene, flat) }
}
const picture = (w, h, extra = {}) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...extra })

export class Lens {
  constructor(renderer, shared, quality) {
    Object.assign(this, { renderer, quality, fresh: true, count: 0 }); const u = (value) => ({ value })
    const v = this.view = { uDepth: u(null), uUnproject: u(new THREE.Matrix4()), uEye: u(new THREE.Vector3()), uNearFar: u(new THREE.Vector2()), uSize: u(new THREE.Vector2()), uFrame: u(0) }
    this.air = { uHaze: u(new THREE.Vector3(0.6, 0.7, 0.8)), uThick: u(0.01), uBeams: u(0.01), uShade: u(1), uSteps: u(quality.steps), uTime: shared.uTime, uNoise: shared.uNoise, uFog: u(new THREE.Vector4(0, 1, 0, 6)), uFogRgb: u(new THREE.Vector3(0.6, 0.6, 0.6)) }; this.project = u(new THREE.Matrix4()); this.pupils = [0, 1].map(() => picture(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }))
    this.glass = { uFocus: u(10), uOpening: u(0.05), uFocal: u(1280) }; this.was = new THREE.Matrix4(); this.now = new THREE.Matrix4(); this.way = { uMoves: u(null), uNow: u(this.now), uWas: u(this.was) }; moves.own = { uNow: this.way.uNow, uWas: this.way.uWas, uDepth: v.uDepth, uNearFar: v.uNearFar }; this.movers = []; const old = { samples: quality.samples }
    this.passes = {
      mist: new Pass(mist, { ...v, ...this.air, uFocal: this.glass.uFocal, uSunMap: shared.uSunMap, uSunMatrix: shared.uSunMatrix, uSun: shared.uSun, uSunRgb: shared.uSunRgb, uProject: this.project }, { uOutside: '0.35', ...(quality.fine && { CONTACT: '' }) }), mirror: new Pass(mirror, { ...v, uFrom: u(null), uScene: u(null), uProject: this.project }), varnish: new Pass(varnish, { ...v, uFrom: u(null), uAdd: u(null) }), settle: new Pass(settle, { ...v, ...this.way, uFrom: u(null), uPast: u(null), uKeepOn: u(0) }), flare: new Pass(flare, { uFrom: u(null) }), pupil: new Pass(pupil, { uFrom: u(null), uHad: u(null), uExposure: u(1), uQuick: u(1) }), calm: new Pass(calm, { ...v, uFrom: u(null) }), compose: new Pass(compose, { ...v, uScene: u(null), uMist: u(null) }),
      prepare: new Pass(prepare, { ...v, ...this.glass, uFrom: u(null) }), gather: new Pass(gather, { ...v, uFrom: u(null), uSide: u(null), uTaps: u(quality.taps), uLargest: u(20) }), even: new Pass(even, { ...v, uFrom: u(null), uSide: u(null), uRing: u(2) }), focus: new Pass(focus, { ...v, ...this.glass, uFrom: u(null), uSoft: u(null) }),
      smear: new Pass(smear, { ...v, uFrom: u(null), ...this.way, uShutter: u(0) }, { LOOKS: old.samples ? 16 : 8 }), shrink: new Pass(shrink, { uFrom: u(null), uKeep: u(0), uMilk: u(0.22) }), grow: new Pass(grow, { uFrom: u(null), uAdd: u(null), uSpread: u(1) }),
      last: new Pass(last, { uFrom: u(null), uGlow: u(null), uExposure: u(1), uWide: u(null), uFlare: u(null), uPupil: u(null), uMilky: u(0.07), uFringe: u(quality.fine ? 0.004 : 0), uCrisp: u(0.16), uFlaring: u(quality.fine ? 0.10 : 0), uShadeTone: u(new THREE.Vector3(0.05, 0.12, 0.34)), uLightTone: u(new THREE.Vector3(1.035, 1.0, 0.95)), uGlowing: u(0.06), uGrain: u(0.016), uFrame: v.uFrame, uFade: u(0), uFadeTo: u(new THREE.Vector3(0.02, 0.01, 0.03)), uRich: u(1.12), uWarmth: u(0) }, {}),
    }
  }
  size(w, h) {
    for (const t of this.all ?? []) t.dispose()
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType)
    this.scene = picture(w, h, { depthBuffer: true, depthTexture: depth, samples: this.quality.samples }); this.mistA = picture(hw, hh); this.mistB = picture(hw, hh); this.a = picture(w, h); this.b = picture(w, h); this.moves = picture(w, h, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.pasts = [picture(w, h), picture(w, h)]; this.way.uMoves.value = this.moves.texture
    this.halfA = picture(hw, hh, { count: 2, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.halfA.textures[1].format = THREE.RedFormat; this.halfB = picture(hw, hh); this.halfC = picture(hw, hh); this.small = []; this.large = []; this.ghosts = picture(Math.ceil(w / 8), Math.ceil(h / 8))
    for (let k = 1, x = hw, y = hh; k <= 6; k++) { x = Math.ceil(x / 2); y = Math.ceil(y / 2); this.small.push(picture(x, y)); this.large.push(picture(x, y)) }
    this.all = [this.scene, this.mistA, this.mistB, this.a, this.b, this.moves, ...this.pasts, this.halfA, this.halfB, this.halfC, this.ghosts, ...this.small, ...this.large]; this.view.uSize.value.set(w, h); this.view.uDepth.value = depth; this.w = w; this.h = h; this.fresh = true
  }
  /** Before the scene is drawn: move the picture by a part of a point, another one every time (Halton 2, 3). calm() takes it back. */
  shift(camera) {
    this.now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b) } return r }, k = (this.view.uFrame.value % 8) + 1, e = camera.projectionMatrix.elements; this.held = [e[8], e[9]]; if (this.alone) return; e[8] += ((halton(k, 2) - 0.5) * 2) / this.w; e[9] += ((halton(k, 3) - 0.5) * 2) / this.h
  }
  still(camera) { const e = camera.projectionMatrix.elements; [e[8], e[9]] = this.held }
  /** Everything that moves by itself draws the way it went. movers: groups or meshes. */
  went(camera) {
    const { renderer: r } = this, list = []; r.setRenderTarget(this.moves); r.setClearColor(0x000000, 0); r.clear()
    for (const o of this.movers) { if (!o.visible) continue; const kept = []; o.traverseVisible((m) => { if (!m.isMesh) return; const u = m.userData; if (m.geometry.isInstancedBufferGeometry || m.isInstancedMesh) { kept.push([m, null]); return } u.move ??= moves(m.material); u.move.uniforms.uGrow.value = u.grow ?? 0; u.move.uniforms.uWasModel.value.copy(this.fresh || !u.was || u.seenAt !== this.count - 1 ? m.matrixWorld : u.was); (u.was ??= new THREE.Matrix4()).copy(m.matrixWorld); u.seenAt = this.count; kept.push([m, m.material]); m.material = u.move })
      for (const [m, a] of kept) if (!a) m.visible = false; r.render(o, camera); for (const [m, a] of kept) if (a) m.material = a; else m.visible = true; list.push(o) }
    this.count++
  }

  /** After the scene is drawn into this.scene: finish the picture on target (null is the screen). */
  finish(camera, target = null) {
    this.before?.()      // the bench may hold something back (panel.js)
    const { renderer: r, passes: p, view: v, glass: g } = this; v.uEye.value.copy(camera.position); v.uNearFar.value.set(camera.near, camera.far)
    const now = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), first = this.fresh; v.uUnproject.value.copy(now).invert(); this.project.value.copy(now); if (first) this.was.copy(this.now); this.went(camera); p.pupil.uniforms.uQuick.value = this.fresh ? 1 : 0.03; this.fresh = false      // after a jump nothing is smeared, and nothing is carried along
    g.uFocal.value = this.h / 2 / Math.tan((camera.fov * Math.PI) / 360)
    p.mist.draw(r, this.mistA); p.calm.uniforms.uFrom.value = this.mistA.texture; p.calm.draw(r, this.mistB); p.compose.uniforms.uScene.value = this.scene.texture; p.compose.uniforms.uMist.value = this.mistB.texture; p.compose.draw(r, this.a)
    let from = this.a, to = this.b; const swap = () => { from = to; to = to === this.a ? this.b : this.a }
    if (this.quality.fine && !this.dull && this.seen !== 'Occlusion and air') {      // the floor's mirror, at half the size, evened out as the mist is
      p.mirror.uniforms.uFrom.value = from.texture; p.mirror.uniforms.uScene.value = this.scene.texture; p.mirror.draw(r, this.mistA); p.calm.uniforms.uFrom.value = this.mistA.texture; p.calm.draw(r, this.mistB); p.varnish.uniforms.uFrom.value = from.texture; p.varnish.uniforms.uAdd.value = this.mistB.texture; p.varnish.draw(r, to); swap()
    }
    p.settle.uniforms.uFrom.value = from.texture; p.settle.uniforms.uPast.value = this.pasts[0].texture; p.settle.uniforms.uKeepOn.value = first || this.alone ? 0 : 1; p.settle.draw(r, this.pasts[1]); this.pasts.reverse(); from = this.pasts[0]; to = this.a
    p.pupil.uniforms.uFrom.value = from.texture; p.pupil.uniforms.uHad.value = this.pupils[0].texture; p.pupil.uniforms.uExposure.value = p.last.uniforms.uExposure.value; p.pupil.draw(r, this.pupils[1]); this.pupils.reverse()
    if (this.quality.taps && g.uOpening.value > 0) {
      const z = 1 / g.uFocus.value, most = Math.min(0.03 * this.h, Math.max(2, g.uFocal.value * g.uOpening.value * Math.max(z, 1 / 2.4 - z) * 0.5)); p.prepare.uniforms.uFrom.value = from.texture; p.prepare.draw(r, this.halfA)
      p.gather.uniforms.uLargest.value = most; p.gather.uniforms.uFrom.value = this.halfA.texture; p.gather.uniforms.uSide.value = this.halfA.textures[1]; p.gather.draw(r, this.halfB)
      p.even.uniforms.uFrom.value = this.halfB.texture; p.even.uniforms.uSide.value = this.halfA.textures[1]; p.even.uniforms.uRing.value = most * 0.5 * Math.sqrt(Math.PI / this.quality.taps) * 1.1; p.even.draw(r, this.halfC)
      p.focus.uniforms.uFrom.value = from.texture; p.focus.uniforms.uSoft.value = this.halfC.texture; p.focus.draw(r, to); swap()
    }
    if (p.smear.uniforms.uShutter.value > 0) { p.smear.uniforms.uFrom.value = from.texture; p.smear.draw(r, to); swap() }
    let source = from; this.small.forEach((s, k) => { p.shrink.uniforms.uFrom.value = source.texture; p.shrink.uniforms.uKeep.value = k ? 0 : 1.1; p.shrink.draw(r, s); source = s })
    for (let k = this.small.length - 2, up = this.small[k + 1]; k >= 0; k--) { p.grow.uniforms.uFrom.value = up.texture; p.grow.uniforms.uAdd.value = this.small[k].texture; p.grow.draw(r, this.large[k]); up = this.large[k] }
    p.last.uniforms.uFrom.value = from.texture; if (p.last.uniforms.uFlaring.value > 0) { p.flare.uniforms.uFrom.value = this.small[1].texture; p.flare.draw(r, this.ghosts) } p.last.uniforms.uFlare.value = this.ghosts.texture; p.last.uniforms.uWide.value = this.large[2].texture; p.last.uniforms.uPupil.value = this.pupils[0].texture; p.last.uniforms.uGlow.value = this.large[0].texture; p.last.draw(r, target); this.was.copy(this.now); v.uFrame.value = (v.uFrame.value + 1) % 1024
  }
}
