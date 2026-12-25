// What the great flowers are made of, beyond the petals in skin.js: the passionflower and the fuchsia, pollen in crusts and grains, and the rain that lies on petals.
// The numbers are the film's (../src/assets/blossoms.py and bloom.py). Everything finer than a triangle is worked out here for each pixel, from the attributes the film gave its vertices.
import { PINK_BELL, PINK_PETAL, RED_PETAL, SILK_PETAL, map } from './skin.js'

// Lines, nets and balls that stay calm far away: where a pixel holds several of them only their mean is left.
// SOLID: what a stalk or an anther gives of the light behind it; that light would have to pass its skin twice.
export const fine = /* glsl */ `
#define SOLID 0.12
uniform highp sampler2DShadow uOwnMap; uniform mat4 uOwnMatrix; uniform vec4 uOwn;                   // the flower's own shadow: 1 when there is one, how soft (texels), one texel, how far off the skin (share of its depth)
vec3 some(ivec3 i) { uvec3 q = uvec3(i) * uvec3(1597334673U, 3812015801U, 2798796415U); uint h = q.x ^ q.y ^ q.z; h = (h ^ (h >> 15)) * 2246822519U; h ^= h >> 13; return vec3((uvec3(h) * uvec3(1U, 1664525U, 22695477U)) >> 8) / 16777216.0; }
// x: evenly spaced lines, one a unit, each as wide as cos to that power; y: their slope. A line thinner than a pixel gets as wide as one and paler by as much.
vec2 ribs(float x, float power) {
  float w = min(fwidth(x), 4.0), q = power / (1.0 + 2.4 * w * w * power), c = cos(PI * x), a = max(abs(c), 1e-4), h = sqrt(q / power) * pow(a, q), sharp = 1.0 - smoothstep(0.45, 0.9, w);
  return vec2(mix(sqrt(0.6366 / power), h, sharp), -q * PI * sin(PI * x) * sign(c) * h / a * sharp);
}
// veins that meet in a net: how far the nearest one is, in cells
float net(vec2 p) {
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p), near = vec2(0.0); float best = 9.0, edge = 9.0; ivec2 at = ivec2(0);
  for (int k = 0; k < 9; k++) { ivec2 o = ivec2(k % 3, k / 3) - 1; vec2 d = vec2(o) + 0.5 + 0.8 * (some(ivec3(i + o, 7)).xy - 0.5) - f; float l = dot(d, d); if (l < best) { best = l; near = d; at = o; } }
  for (int k = 0; k < 9; k++) { ivec2 o = at + ivec2(k % 3, k / 3) - 1; if (o == at) continue; vec2 d = vec2(o) + 0.5 + 0.8 * (some(ivec3(i + o, 7)).xy - 0.5) - f; edge = min(edge, dot(0.5 * (near + d), normalize(d - near))); }
  return edge;
}
float netLine(vec2 p, float wide) { float w = max(fwidth(p.x), fwidth(p.y)), e = (1.0 - smoothstep(wide * 0.4, wide + w, net(p))) * wide / (wide + 0.35 * w); return mix(e, wide * 1.6, smoothstep(0.4, 1.0, w)); }
// a crust of balls: xyz from the middle of the nearest ball to p, w a number of its own
vec4 balls(vec3 p) {
  ivec3 i = ivec3(floor(p)); vec3 f = fract(p), way = vec3(0.0); float best = 9.0, own = 0.0;
  for (int k = 0; k < 27; k++) { ivec3 o = ivec3(k % 3, (k / 3) % 3, k / 9) - 1; vec3 h = some(i + o), d = f - vec3(o) - 0.5 - 0.62 * (h - 0.5); float l = dot(d, d); if (l < best) { best = l; way = d; own = h.y; } }
  return vec4(way, own);
}
// Bumps may not turn a skin across the edge of the sun's light: g is the way it faces without them.
vec3 sided(vec3 n, vec3 g) { float a = dot(n, SUN); return a * dot(g, SUN) < 0.0 ? normalize(n - a * SUN) : n; }
// Light from all sides between the petals: what stands around a place takes most of it away and gives a little back in its own colour (the curve is by Jimenez and others, 2016).
vec3 sees(float open, vec3 c) { return max(vec3(open), ((open * (2.0404 * c - 0.3324) + 0.6417 - 4.7951 * c) * open + 2.7552 * c + 0.6903) * open); }
float within(float open) { return 0.28 + 0.72 * open; }                              // threads and petals here are thin: some light comes through what stands around
// the sun as the flower itself lets it pass, from a small picture of its own
float ownSun(vec3 p, vec3 n) {
  if (uOwn.x < 0.5) return 1.0;
  float side = dot(n, SUN); p += n * sign(side) * (1.0 - abs(side)) * 0.10 * uOwn.z / uOwn.w;                  // two texels off the skin where the sun only brushes it, or a thread would lie in its own shadow
  vec3 q = (uOwnMatrix * vec4(p, 1.0)).xyz; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return 1.0;
  q.z -= uOwn.w * (1.0 + 1.5 * (1.0 - abs(side))); float a = dither(gl_FragCoord.xy) * 6.2832, s = 0.0, c = cos(a), k = sin(a); mat2 turn = mat2(c, k, -k, c);
  for (int i = 0; i < 6; i++) { float r = sqrt((float(i) + 0.5) / 6.0), t = float(i) * 2.39996; s += texture(uOwnMap, vec3(q.xy + turn * vec2(cos(t), sin(t)) * r * uOwn.y * uOwn.z, q.z)); }
  return s / 6.0;
}
`

const gold = /* glsl */ `
vec3 goldOf(float own) { return mix(mix(vec3(0.80, 0.44, 0.0), vec3(0.89, 0.60, 0.0), sat(own * 2.5)), vec3(0.96, 0.75, 0.0), sat(own * 1.67 - 0.67)); }      // the film's, a little redder: there the petals around light it
`

// ---------------------------------------------------------------- the nectar
// A calm mirror of syrup that leans towards us, as the film has it (../src/assets/trumpet.py, nectar_material). What is seen in it: through it, bent, the amber cup and the soaked wall round it;
// on it a few gaps between the leaves, small and white as windows, and the lit rim of the flower's mouth, which only a slope can show. So everything that stirs the liquid shows at once.
// All of it is worked out in the pool's own frame: right and up as we see it, and out towards us.
export const SYRUP = {
  fragment: /* glsl */ `
uniform float uWorld; uniform mat4 uTurn; uniform mat3 uPool; uniform vec4 uCup, uGap[4], uRing[3]; uniform vec3 uTip, uGlow, uGleam; uniform float uAir;          // uCup: how wide the pool is, the level of the cup's rim, how wide that is and how far below the middle; uRing: from where, seconds ago, how strong; uTip: where the beak stands and how much of it is in
const vec3 AIR[10] = vec3[10](vec3(-0.13, -0.09, 0.034), vec3(-0.06, -0.16, 0.022), vec3(0.10, -0.14, 0.040), vec3(0.17, -0.09, 0.020), vec3(0.05, 0.06, 0.017), vec3(-0.21, -0.02, 0.015), vec3(0.24, 0.03, 0.026), vec3(-0.27, -0.20, 0.019), vec3(-0.02, -0.28, 0.012), vec3(0.36, 0.09, 0.018));
// xy: the slope of the rings that run out from the beak and come back from the wall, z: how much their crests gather the light on the floor. Four lengths of wave, each at the speed that weight and skin of nectar give it, on the film's slowed clock, slowed once more so that one can follow them
vec3 rings(vec2 p) {
  vec3 all = vec3(0.0);
  for (int j = 0; j < 3; j++) {
    float t = uRing[j].z * 0.55; if (uRing[j].w * exp(-t) < 0.008) continue;
    vec2 d = p - uRing[j].xy, s = vec2(0.0); float r = length(d);
    for (int i = 0; i < 4; i++) {
      float k = 21.0 + 11.0 * float(i), w = sqrt(k * (1.09 + 0.069 * k * k)), run = (1.09 + 0.207 * k * k) * 0.5 / w * t, life = exp(-t * (0.6 + 0.0026 * k * k)), a = (r - run) * 6.5, b = (2.0 * uCup.x - r - run) * 6.5, u = k * r - w * t, back = k * (2.0 * uCup.x - r) - w * t;
      a = life * exp(-a * a); b = 0.6 * life * exp(-b * b); s += vec2(a * sin(u) - b * sin(back), (a * cos(u) + b * cos(back)) * k * 0.04);
    }
    s *= uRing[j].w * smoothstep(0.0, 0.08, r) * smoothstep(0.0, 0.07, t) / sqrt(1.0 + 4.0 * r); all += vec3(d / max(r, 0.03) * s.x, s.y);
  }
  return all;
}
float gap(vec3 r, vec4 g, float turn) {
  vec3 w = vec3(g.xy, sqrt(1.0 - dot(g.xy, g.xy))), e = vec3(cos(turn), sin(turn), 0.0); e = normalize(e - w * dot(e, w)); vec2 f = vec2(dot(r, e), dot(r, cross(w, e))) / g.zw; float far = length(f), wide = max(length(vec2(dFdx(far), dFdy(far))), 0.02);
  return r.z > 0.0 ? ease(1.35 + 0.5 * wide, 0.55 - 0.5 * wide, far) / (1.0 + wide * wide) : 0.0;                       // what is smaller than a pixel gets as wide as one and paler by as much
}
void main() {
  float cloud = vData.x, film = vData.z, warm = vData.w;
  vec3 q = vHere * uPool, v = normalize(cameraPosition - vAt) * mat3(uTurn) * uPool, n = normalize(vNormal * mat3(uTurn) * uPool);
  vec2 way = q.xy - uTip.xy; float off = length(way), climb = uTip.z * 0.85 * exp(-off * 14.0);       // the syrup climbs the beak
  vec3 wave = rings(q.xy); n = normalize(vec3(n.xy / max(n.z, 0.05) - wave.xy + way / max(off, 0.01) * climb, 1.0));
  // through it
  vec3 d = refract(-v, n, 1.0 / 1.40); float down = max(q.z - uCup.y, 0.0) / max(-d.z, 0.25); vec2 bed = q.xy + d.xy * down + vec2(0.0, uCup.w);
  float far = length(bed) / uCup.z, soft = 0.012 + fwidth(far), cup = smoothstep(1.0 + soft, 1.0 - soft, far), a = ease(0.28, 0.72, 0.65 * grain(vec3(bed, uWorld * 0.03), 3.0) + 0.35 * grain(vec3(bed, 4.0), 9.0)), b = grain(vec3(bed / max(length(bed), 0.05), 0.35 * far), 5.0);
  float path = down + cup * 0.75 * (1.0 - far * far * far);
  vec3 body = mix(beer(vec3(0.116, 0.0060, 0.0), vec3(0.45, 0.60, 1.0), path) * (0.66 + 0.68 * a), vec3(0.056, 0.0020, 0.0) * (0.90 + 0.25 * b - 0.45 * ease(0.035, 0.0, abs(b - 0.42)) * ease(1.02, 1.2, far)), 1.0 - cup) * (1.0 - 0.14 * dot(q.xy, vec2(0.8, 0.35)) / uCup.x) + cloud * vec3(0.008, 0.0005, 0.0);
  body *= max(1.0 + wave.z * 2.8, 0.35);
  if (uAir > 0.0) for (int i = 0; i < 10; i++) { vec2 o = (q.xy - AIR[i].xy) / AIR[i].z; float e = length(o); if (e < 1.3) body *= 1.0 - 0.46 * ease(0.74, 0.95, e) * ease(1.12, 1.0, e) + 0.18 * ease(0.5, 0.8, e) * ease(0.93, 0.8, e) * max(dot(o, vec2(-0.6, 0.8)), 0.0); }      // air in it: a ball whose margin is a mirror
  // on it
  vec3 r = reflect(-v, n); float leaf = mix(1.0, ease(0.40, 0.60, grain(r, 9.0)), 0.4), win = max(max(gap(r, uGap[0], 1.25), 0.9 * gap(r, uGap[1], 1.45)), 0.8 * max(gap(r, uGap[2], 1.9), gap(r, uGap[3], 2.1))) * leaf;
  float thin = fwidth(r.z), rim = (ease(0.8829 - thin, 0.9171 + 0.5 * thin, r.z) * ease(0.9563 + thin, 0.9205 - 0.5 * thin, r.z) * 0.05 / (0.05 + thin) * mix(0.25, 1.0, ease(-0.8, 0.9, -dot(r.xy, vec2(2.03, 1.52)))) * 0.8 + 0.02 * ease(0.777, 0.906, r.z)) * (1.0 - film);
  float shore = ease(0.25, 0.5, film) * ease(0.80, 0.55, film) * ease(-0.10, 0.35, q.y);                                   // where it climbs the wall away from us a pale line stands on it
  vec3 shine = vec3(0.034, 0.010, 0.004) * shore + mix(vec3(0.62, 0.66, 0.86), vec3(0.90, 0.66, 0.40), warm) * win * mix(0.25, 1.0, ease(0.12, 0.60, vData.y)) + uGleam * rim + vec3(0.0030, 0.0001, 0.00004) * (1.0 + 20.0 * fresnel(max(dot(n, v), 0.0), 1.40));
  colour = vec4(body * uGlow * (1.0 - film) + vec3(0.03, 0.002, 0.0001) * film * (1.0 - film) + shine, 1.0 - 0.85 * film);
}`,
}

// ---------------------------------------------------------------- the passionflower
// White-green at the foot, lilac, violet at the tips, no two alike, with parallel veins that finer ones join; the back of a sepal is green.
export const TEPAL = {
  sheet: /* glsl */ `${fine}
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float across = vData.x * 2.0 - 1.0, along = vData.y, sepal = step(0.5, vData.z), own = (vData.z - 0.502 * sepal) / 0.498, warp = (grain(vHere, 1.1) - 0.5) * 0.16, a = across + warp;
  vec2 par = ribs(a * 5.5, 26.0), thin = ribs((a + 0.6 * warp) * 16.5, 9.0); float c = cells(vHere, 48.0), tone = grain(vHere + 2.3, 1.5), cm = along * 4.8;
  float strip = floor(a * 5.5 + 0.5), rung = ribs(cm * 2.3 + 7.0 * some(ivec3(strip, 3, 1)).x + 3.0 * warp, 60.0).x * step(0.45, some(ivec3(strip, floor(cm * 2.3), 5)).y);
  float tip = ease(mix(0.44, 0.20, own), 1.04, along + 0.22 * abs(across * across * across) + 0.5 * (tone - 0.5)) * mix(1.0, 0.8, sepal), foot = ease(0.52, 0.10, along + 0.35 * (tone - 0.5)) * 0.85, green = under ? sepal : 0.0;
  float th = max(0.95 * par.x + 0.22 * thin.x + 0.36 * rung + 0.7 * (0.62 - tone) + 0.35 * (c - 0.34), 0.0);
  vec3 front = mix(mix(mix(vec3(0.78, 0.73, 0.75), vec3(0.72, 0.61, 0.75), own), vec3(0.345, 0.168, 0.605), tip), vec3(0.68, 0.76, 0.50), foot);
  vec3 trans = mix(mix(mix(mix(vec3(0.96, 0.91, 0.93), vec3(0.92, 0.79, 0.95), own), vec3(0.61, 0.315, 0.905), tip), vec3(0.82, 0.92, 0.56), foot), vec3(0.62, 0.74, 0.36), sepal * 0.55);
  front = beer(mix(front, vec3(0.16, 0.26, 0.06), green), vec3(0.55, 0.70, 0.30), 0.8 * th); trans = beer(trans, vec3(0.75, 0.95, 0.42), 0.62 * th) * 0.96;      // against the sun its veins are pale
  float slope = (par.y * 5.5 + 0.35 * thin.y * 16.5) * 0.030 * (under ? 1.0 : -1.0); n = sided(bump(vAt, n, 0.0, dFdx(a) * slope, dFdy(a) * slope), n);
  SUNNY = ownSun(vAt, n); SKY *= sees(under ? 1.0 : vData.w, front);
  return Sheet(front, trans, 0.55, 0.56, uWet, 0.40, front * vec3(1.0, 0.94, 0.90) * 0.24);
}`,
}

// The crown of threads: dark violet at the foot, then white, then blue; the short row within is violet with a white ring.
// uLane: the beak goes in between two of the short ones, and this is by what angle about the axis those on either side of it lean away, and in which gap it is (giveWay in finer.js). Their heads push the next ones, so far as they touch.
// uClose: how far the light for the closest look has come up, 0 to 1 (near() in flowers.js). near: we drink with the eye 3 cm before them. There they are round: the light that goes about in the flower comes to them from above and is lost where they stand close, the lamp lies on them as on wax, fine lines run along them, and the skin of the heads is made of cells.
export const CROWN = {
  vertexHead: 'uniform vec3 uLane; uniform float uClose; out vec3 vSide;',
  vertex: `vSide = n; vData.w += normal.w * uClose; if (aData.z > 0.5) {
    const float EACH = 0.18479957; float k = floor(atan(p.z, p.x) / EACH + 0.75) - uLane.z - 0.5; k -= 34.0 * round(k / 34.0);      // which one it is, counted from the gap: 0.5, 1.5 and so on, and below 0 on the other side
    float lean = k < 0.0 ? uLane.y : uLane.x, a = sign(k * lean) * max(abs(lean) - 0.042 * (abs(k) - 0.5), 0.0) * pow(clamp((vHere.y - 0.10) / 0.48, 0.0, 2.0), 1.5), c = cos(a), s = sin(a); mat2 m = mat2(c, s, -s, c); p.xz = m * p.xz; n.xz = m * n.xz; at = modelMatrix * vec4(p, 1.0);      // it bends at the foot
  }`,
  sheet: /* glsl */ `${fine}
in vec3 vSide; uniform float uClose;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float r = vData.x * 1.25, l = vData.y, near = uClose * (1.0 - smoothstep(5.0, 8.0, distance(cameraPosition, vAt))), knob = line01(0.95, 1.0, l), skin = grain(vHere, 26.0); vec3 c = mix(vec3(0.030, 0.0020, 0.032), vec3(0.075, 0.0040, 0.085), line01(0.0, 0.375, r));
  c = mix(c, vec3(0.62, 0.52, 0.62), line01(0.375, 0.400, r)); c = mix(c, vec3(0.80, 0.76, 0.79), line01(0.400, 0.420, r)); c = mix(c, vec3(0.17, 0.12, 0.60), line01(0.525, 0.560, r));
  c = mix(c, vec3(0.090, 0.075, 0.52), line01(0.560, 0.75, r)); c = mix(c, vec3(0.13, 0.12, 0.62), line01(0.75, 0.90, r)); c = mix(c, vec3(0.34, 0.32, 0.78), line01(0.90, 1.0, r));
  vec3 w = mix(vec3(0.055, 0.004, 0.060), vec3(0.085, 0.006, 0.095), line01(0.0, 0.52, l)); w = mix(w, vec3(0.74, 0.70, 0.74), line01(0.52, 0.60, l)); w = mix(w, vec3(0.095, 0.010, 0.11), line01(0.74, 0.84, l)); w = mix(w, vec3(0.16, 0.030, 0.20), line01(0.84, 1.0, l));
  if (uClose > 0.0) { float dome = 0.34 - cells(vHere, 70.0), h = near * knob * 0.006 * dome; skin = mix(skin, mix(grain(vSide * 2.4 + vHere * 5.0, 1.0), 0.5 + 0.6 * dome, knob), near); n = bump(vAt, n, 0.0, dFdx(h), dFdy(h)); }      // not near > 0.0: slopes (dFdx) are only defined where all pixels go the same way
  c = mix(c, w, vData.z) * mix(0.82, 1.15, line01(0.3, 0.7, skin));
  SUNNY = ownSun(vAt, n); SKY *= sees(within(vData.w), c); CLOSE = vData.w;
  float white = line01(0.375, 0.42, r) * line01(0.56, 0.52, r) * (1.0 - vData.z), thin = line01(0.56, 0.70, r) * (1.0 - vData.z);                                              // where the threads are blue they are thin and the light goes through
  vec3 glow = c * (0.10 + 0.08 * thin + 0.10 * white);
  if (near > 0.0) {
    vec3 way = uLamp.xyz - vAt, dye = c / max(c.r, max(c.g, c.b)); float lamp = uLamp.w / dot(way, way), edge = 1.0 - abs(dot(n, v)); way = normalize(way); SKY *= mix(1.0, 0.80 + 0.40 * n.y, near);
    glow *= mix(1.0, mix(0.20, 0.45, white) + 1.6 * ease(-0.5, 1.0, dot(n, normalize(way + vec3(0.0, 1.2, 0.0)))) * vData.w, near);
    glow += near * within(vData.w) * (mix(vec3(0.86, 1.0, 0.92), dye, mix(0.60, 0.35, knob)) * mix(0.095, 0.050, knob) * lamp * pow(max(dot(n, normalize(v + way)), 0.0), mix(20.0, 12.0, knob)) + c * (0.4 + dye) * 0.5 * edge * edge);      // and at its edge, where it is thin, the light behind it comes through
  }
  return Sheet(c * (1.0 + 0.22 * thin), c * vec3(1.0, 0.92, 1.0) * (1.0 + 0.7 * thin), 0.42, 0.36, mix(uWet, 0.20, near), 0.24, glow);
}`,
}

// Column, styles and the disc between the threads, in one draw. The three styles turn aside about the column when the beak comes in between them.
// We drink with all this 2 cm before our eye: its skin is made of cells, each a small dome with a light of its own, and at its edge, where a stalk is thin, the light behind it comes through.
export const HEART = {
  vertexHead: 'uniform vec3 uAside;',
  vertex: 'if (aData.x > 0.3 && aData.x < 0.75) { float a = uAside[int((aData.x - 0.35) * 10.0)], c = cos(a), s = sin(a); mat2 m = mat2(c, s, -s, c); p.xz = m * p.xz; n.xz = m * n.xz; at = modelMatrix * vec4(p, 1.0); }',
  sheet: /* glsl */ `${fine}
uniform mat4 modelMatrix; uniform float uClose;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float which = vData.x, r = vData.y, near = 1.0 - smoothstep(0.0035, 0.0100, length(dFdx(vHere))), dome = near * (0.34 - cells(vHere, which < 0.25 ? 62.0 : 40.0)), edge = 1.0 - abs(dot(n, v)); vec3 c, d, more = vec3(0.0); float lake = 0.0, by = 0.0, t = 0.35, wet = 0.36, film = 0.10, glow = 0.08, h = 0.012 * grain(vHere, 22.0);
  if (which < 0.25) {
    float f1 = cells(vHere, 11.0), speck = ease(0.186, 0.124, f1) * ease(0.42, 0.56, grain(vHere + 4.1, 3.0)) * line01(1.95, 1.60, vHere.y);
    c = mix(mix(vec3(0.20, 0.31, 0.050), vec3(0.42, 0.50, 0.125), grain(vHere, 5.0)), vec3(0.080, 0.006, 0.070), speck); d = c * vec3(1.1, 1.15, 0.6); t = 0.40; wet = 0.40; film = 0.14; glow = 0.09;
    c *= 1.0 + 0.9 * dome; h += 0.0045 * dome; more = c * vec3(1.25, 1.10, 0.45) * 0.55 * edge * edge;
  } else if (which < 0.75) {
    float spot = mix(ease(0.112, 0.211, cells(vHere, 16.0)), 0.25 + 0.75 * ease(0.10, 0.20, cells(vHere, 27.0)), near); vec3 skin = mix(vec3(0.050, 0.004, 0.050), vec3(0.21, 0.050, 0.23), spot);
    c = mix(skin * (1.0 + 2.2 * dome) + max(dome, 0.0) * vec3(0.060, 0.010, 0.075), vec3(0.115, 0.075, 0.045) * (1.0 + 2.0 * dome), r); d = c * vec3(1.2, 0.8, 1.0); wet = 0.45; film = 0.12; glow = 0.10; h = 0.012 * grain(vHere, 34.0) * (1.0 - 0.6 * near) + mix(0.0075, 0.014, r) * dome;
    more = c * vec3(1.35, 0.75, 1.30) * 0.9 * edge * edge;
  } else {
    c = mix(vec3(0.22, 0.30, 0.055), vec3(0.30, 0.36, 0.080), line01(0.0, 0.22, r)); c = mix(c, vec3(0.12, 0.010, 0.085), line01(0.22, 0.29, r)); c = mix(c, vec3(0.36, 0.40, 0.10), line01(0.37, 0.44, r));
    c = mix(c, vec3(0.42, 0.44, 0.14), line01(0.44, 0.60, r)); c = mix(c, vec3(0.11, 0.012, 0.085), line01(0.60, 0.74, r)); c = mix(c, vec3(0.07, 0.006, 0.060), line01(0.74, 1.0, r));
    float R = length(vHere.xz), way = atan(vHere.z, vHere.x); vec2 foot = vec2((fract(way / 0.18479957 + 0.75) - 0.5) * 0.18479957 * R, R - 0.60); by = uClose * (1.0 - smoothstep(5.0, 8.0, distance(cameraPosition, vAt)));
    c *= mix(1.0, (1.0 - 0.85 * exp(-160.0 * dot(foot, foot))) * (1.0 - 0.90 * smoothstep(0.62, 0.78, R)), by); d = c * vec3(1.0, 1.0, 0.7);      // for the closest look: shade round the foot of each of the crown's short threads, and under the long ones
    float pool = ease(0.285, 0.31, r) * ease(0.40, 0.375, r); wet = mix(wet, 1.0, pool); film = mix(film, 0.05, pool); h *= 1.0 - pool;             // nectar stands in the groove
    float shore = (r - 0.3425) / 0.0475; h += pool * 0.016 * shore * shore * shore * shore * (1.0 - by); c *= mix(vec3(1.0), vec3(0.80, 0.72, 0.40), pool);                // it climbs both walls, so its margins show the light between the leaves
    lake = pool;
    if (by > 0.0) {      // in the file the frilled lid has five points to a pleat; for the closest look its slopes come from the film's own formula instead, and the nectar lies calm over them
      vec3 o = vec3(vHere.x, 0.0, vHere.z) / R, m = vec3(0.0, 1.0, 0.0) - (clamp((0.29 - r) * 18.0, -1.3, 1.1) + 1.2 * pool * shore * shore * shore) * o + 1.02 * exp(-400.0 * (r - 0.30) * (r - 0.30)) * (1.0 - 0.8 * pool) * sin(34.0 * way) / R * vec3(-o.z, 0.0, o.x);
      n = normalize(mix(n, normalize(mat3(modelMatrix) * m), by * line01(0.18, 0.23, r) * line01(0.47, 0.42, r)));
    }
  }
  n = bump(vAt, n, 0.0, dFdx(h), dFdy(h)); SUNNY = ownSun(vAt, n); SKY *= sees(within(vData.z), c); CLOSE = vData.z;
  if (which < 0.75) { vec3 way = reflect(-v, n); float top = max(way.y * 0.86 + dot(way, v) * 0.35, 0.0); SKY *= 0.72 + 0.40 * n.y; more += vec3(0.95, 1.0, 0.84) * (0.055 + 0.16 * near) * pow(top, 9.0) * (0.75 + 1.2 * dome); }      // the opening in the leaves above lies on it as a soft light: that makes it round
  float a = 1.0 - max(dot(n, v), 0.0), gap = grain(reflect(-v, n), 4.5); if (lake > 0.0) { more = lake * vec3(0.95, 0.97, 0.78) * ease(0.53 - 0.11 * by, 0.66 + 0.12 * by, gap) * (0.05 + 0.95 * a * a * a * a * a) * 2.6; }      // the bright gaps in the forest, seen in it
  return Sheet(c, d, t, 0.35, wet, film, c * glow + more * within(vData.z));
}`,
}

// ---------------------------------------------------------------- pollen
// A cushion covered with pollen: balls that touch, each with its own gold, dark where they meet. The loose grains that stand on it are GRAIN.
const crust = (sheet, round = 0.80) => ({
  sheet: /* glsl */ `${fine}${gold}
uniform float uMany, uCrust;                                  // grains a cm; how much of the ground they cover
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  vec3 p = vHere * uMany; float w = max(max(fwidth(p.x), fwidth(p.y)), fwidth(p.z)), sharp = 1.0 - smoothstep(0.45, 1.25, w); vec4 b = balls(p); float far = length(b.xyz), pit = smoothstep(0.30, 0.78, far);
  vec3 up = n; if (far > 1e-3) n = normalize(mix(n, normalize(mat3(uTurn) * b.xyz) + 0.55 * n, ${round.toFixed(2)} * sharp)); if (dot(n, v) < 0.0) n = normalize(n - 1.05 * dot(n, v) * v);
  SUNNY = ownSun(vAt, up);
  ${sheet}
}`,
})
export const ANTHER = crust(/* glsl */ `
  vec3 c = mix(mix(vec3(0.78, 0.40, 0.006), vec3(0.88, 0.56, 0.018), grain(vHere, 30.0)), goldOf(b.w), 0.75) * mix(0.96, mix(1.20, 0.36, pit * pit), sharp) * mix(0.86, 1.10, grain(vHere, 14.0)); SKY *= sees(OPEN, c);
  return Sheet(c, c * vec3(1.05, 0.85, 0.6), 0.35, 0.75, 0.0, 0.3, c * vec3(1.0, 0.55, 0.0) * 0.34);`)
ANTHER.sheet = 'uniform mat4 uTurn;\n#define OPEN vData.y\n' + ANTHER.sheet

// The red flower's column: waxy orange flesh, and towards its end the coat of pollen that the beak runs into.
export const COLUMN = crust(/* glsl */ `
  float on = mix(vData.x, step(b.w, vData.x), sharp), k = 0.7 * grain(vHere, 9.0) + 0.3 * grain(vHere + 3.1, 24.0); n = normalize(mix(up, n, on));
  vec3 flesh = mix(mix(mix(vec3(0.70, 0.110, 0.0015), vec3(0.78, 0.165, 0.0020), line01(0.30, 0.52, k)), vec3(0.84, 0.250, 0.0040), line01(0.52, 0.74, k)), vec3(0.62, 0.34, 0.002), vData.z);
  vec3 dusty = goldOf(fract(b.w * 7.31)) * RED_GOLD * mix(0.97, mix(1.06, 0.76, pit), sharp) * mix(0.78, 1.14, grain(vHere, 13.0)), c = mix(flesh, dusty, on); SKY *= sees(vData.y, c);
  return Sheet(c, c * SOLID, 0.40, mix(0.36, 0.75, on), 0.30 * (1.0 - on), 0.14, mix(flesh * 0.03, dusty * vec3(1.0, 0.55, 0.0) * 0.34, on) + flesh * vec3(0.30, 0.13, 0.06) * (0.2 + 0.8 * ease(-0.8, 0.8, dot(n, SUN))) * (1.0 - vData.y) * (1.0 - vData.y));`, 0.55)          // down in the throat the lit petals around it light it
COLUMN.sheet = 'uniform mat4 uTurn;\n#define RED_GOLD vec3(0.84, 0.64, 0.40)\n' + COLUMN.sheet          // between red petals the pollen is a deeper gold

// The second flower's style, a clear cream that turns rosy towards the throat, its threads, and anthers that carry their own gold on orange flesh.
export const STYLE = crust(/* glsl */ `
  float part = vData.z, k = 0.7 * grain(vHere, 11.0) + 0.3 * grain(vHere + 3.1, 40.0);
  if (part > 0.75) {
    float on = mix(uCrust, step(b.w, uCrust), sharp); n = normalize(mix(up, n, 0.6 * on)); vec3 flesh = vec3(0.62, 0.30, 0.010) * mix(0.75, 1.25, line01(0.3, 0.7, grain(vHere, 30.0))), c = mix(flesh, goldOf(fract(b.w * 7.31)) * vec3(0.84, 0.70, 0.40), on) * mix(1.0, mix(1.05, 0.78, pit), sharp); SKY *= sees(vData.y, c);
    return Sheet(c, c * 0.3, 0.35, 0.62, 0.0, 0.3, c * mix(0.16, 0.28, on));
  }
  n = up; vec3 c = mix(mix(mix(vec3(0.61, 0.470, 0.175), vec3(0.71, 0.590, 0.250), line01(0.30, 0.50, k)), vec3(0.78, 0.680, 0.335), line01(0.50, 0.72, k)), vec3(0.72, 0.36, 0.20), 0.75 * vData.x), d = c * vec3(1.0, 0.86, 0.50); SKY *= sees(vData.y, c) * vec3(1.30, 0.95, 0.60);
  return Sheet(c, d * 0.34, 0.46, 0.38, 0.22, 0.16, d * 0.10);`)
STYLE.sheet = 'uniform mat4 uTurn;\n' + STYLE.sheet

// One loose grain of pollen, or a clump: lumpy, matte, never a marble.
export const GRAIN = {
  vertexHead: 'flat out float vOwn;',
  vertex: 'vOwn = fract(sin(dot(iAt.xyz, vec3(127.1, 311.7, 74.7))) * 43758.5453);',
  sheet: /* glsl */ `${fine}${gold}
flat in float vOwn; uniform vec3 uPale; uniform float uCream;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float a = grain(vHere, 70.0); n = normalize(n + 0.55 * (vec3(a, grain(vHere + 7.1, 70.0), grain(vHere + 13.3, 70.0)) - 0.5)); SUNNY = ownSun(vAt, n);
  vec3 c = uPale * mix(goldOf(vOwn), vec3(mix(0.92, 1.05, vOwn)), uCream) * mix(0.82, 1.10, a);
  return Sheet(c, c * vec3(1.0, 0.86, 0.62), 0.38, 0.75, 0.0, 0.3, c * mix(vec3(1.0, 0.55, 0.0) * 0.34, vec3(0.14), uCream));
}`,
}

// ---------------------------------------------------------------- the red petals
// Those of skin.js, in the shadows of their own flower. open, shut: where their data say how much sky each of their sides sees; wet: how much of their wetness is left.
const shaded = (kind, open, shut, wet, more = '') => ({ sheet: `${fine}${kind.sheet.replace('Sheet sheet(', 'Sheet petal(')}
Sheet sheet(bool under, inout vec3 n, vec3 v) { Sheet s = petal(under, n, v); SUNNY = ownSun(vAt, n); SKY *= sees(under ? ${shut} : ${open}, s.front); s.wet *= ${wet}; ${more} return s; }` })
// The pink bells hang in the shade of their own vine. Near us they and its leaves stand in the fine picture of the sun, and the forest's, whose cells are as wide as a leaf's shadow here, is asked from beyond them.
const hung = (kind) => ({ sheet: `${fine}${kind.sheet.replace('Sheet sheet(', 'Sheet petal(')}
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  Sheet s = petal(under, n, v); float near = 2.0 * uOwn.x - 1.0;
  if (near > 0.0) { float far = near < 1.0 ? sunSoft(vAt, dot(n, SUN) > 0.0 ? n : -n, gl_FragCoord.xy) : 1.0; SUNNY = mix(far, ownSun(vAt, n), near); HOME = SUN * 45.0; }
  return s;
}` })
export const BELL = hung(PINK_BELL), LOBE = hung(PINK_PETAL)
// The red one's picture of its veins is too small for the net between them, so that is drawn here.
export const RED = shaded(RED_PETAL, 'vData.z', 'vData.w', '1.0', 'float mesh = 0.85 * netLine(vHere.xy * 2.2 + vHere.yz * vec2(1.1, 1.4) + 0.5 * grain(vHere, 1.3), 0.035); s.trans *= exp(-mesh * vec3(0.95, 1.7, 1.3)); s.front *= exp(-mesh * vec3(0.44, 0.77, 0.51));'), CORAL = shaded(SILK_PETAL, 'vData.w', '1.0', '0.5')

// ---------------------------------------------------------------- the fuchsia
// Waxy flesh with parallel veins, some of which fade out: tube and sepals. Threads and pistil have none, the anthers are red under a crust of cream, stalks carry their green in their corners.
export const WAX = {
  vertex: 'if (aData.z > 0.5 && aData.z < 0.83) { p += n * 0.012 / uExtent; at = modelMatrix * vec4(p, 1.0); vHere = p * uExtent; }',
  sheet: /* glsl */ `${fine}
uniform mat4 uTurn;
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float across = vData.x * 2.0 - 1.0, along = vData.y, which = vData.z, open = under ? 1.0 : vData.w;
  if (which > 0.83) { vec3 f = vFront.rgb * vFront.rgb; float twig = step(f.g, f.r); f *= mix(vec3(1.0), vec3(0.62, 0.40, 0.55), twig); SUNNY = ownSun(vAt, n); SKY *= sees(open, f); return Sheet(f, vThrough.rgb * vThrough.rgb * SOLID * (1.0 - 0.5 * twig), vFront.a, vThrough.a, mix(0.14, 0.55, twig), mix(0.20, 0.36, twig), f * 0.04); }      // a stalk is brown with a gloss, its caps are green
  if (which > 0.5) {
    vec3 p = vHere * 40.0; float w = max(max(fwidth(p.x), fwidth(p.y)), fwidth(p.z)), sharp = 1.0 - smoothstep(0.45, 1.25, w); vec4 b = balls(p); float far = length(b.xyz), pit = smoothstep(0.32, 0.70, far), bare = step(0.72, b.w) * sharp;
    SUNNY = ownSun(vAt, n); if (far > 1e-3) n = normalize(mix(n, normalize(mat3(uTurn) * b.xyz) + 0.55 * n, 0.8 * sharp)); if (dot(n, v) < 0.0) n = normalize(n - 1.05 * dot(n, v) * v);
    vec3 c = mix(vec3(0.74, 0.62, 0.20) * mix(0.86, 1.04, b.w), vec3(0.46, 0.10, 0.045), max(bare, pit * sharp * 0.45)) * mix(vec3(0.94, 0.80, 0.80), vec3(1.10, 1.0, 0.85) * mix(1.06, 0.72, pit), sharp); SKY *= sees(open, c); return Sheet(c, c * SOLID, 0.35, 0.70, 0.0, 0.3, c * 0.16);
  }
  bool thread = which > 0.17; float warp = (grain(vHere, 1.6) - 0.5) * 0.30, a = across + warp, tone = grain(vHere + 5.2, 2.2), c = cells(vHere, 60.0), e = ease(0.55, 1.05, along + 0.5 * (tone - 0.5));
  SUNNY = ownSun(vAt, n);
  vec2 par = ribs(a * 4.5, 18.0) * (thread ? 0.0 : 0.20 + 0.80 * line01(0.36, 0.62, grain(vHere + 9.0, 1.3)));
  float mesh = thread ? 0.0 : netLine(vec2(a * 0.55, along * 3.6) * vec2(9.0, 5.5) + 0.8 * vec2(tone, grain(vHere + 1.7, 2.2)), 0.05), th = max(1.15 * par.x + 0.45 * mesh + 1.0 * (0.62 - tone) + 0.5 * (c - 0.34), 0.0);
  vec3 front = beer(thread ? mix(vec3(0.40, 0.0060, 0.090), vec3(0.58, 0.16, 0.20), e) : mix(vec3(0.36, 0.0050, 0.085), vec3(0.46, 0.060, 0.090), e), vec3(0.45, 0.9, 0.6), th);
  vec3 trans = beer(thread ? mix(vec3(0.62, 0.012, 0.14), vec3(0.58, 0.16, 0.20), 0.6 * e) : mix(vec3(0.60, 0.0090, 0.150), vec3(0.46, 0.060, 0.090), 0.6 * e), vec3(0.70, 1.3, 0.9), th);
  float slope = par.y * 4.5 * 0.0098 * (under ? 1.0 : -1.0); n = sided(bump(vAt, n, 0.0, dFdx(a) * slope, dFdy(a) * slope), n); SKY *= sees(open, front);
  return Sheet(front, trans * (thread ? 0.3 : 1.0), 0.42, 0.44, thread ? 0.14 : 0.09, 0.30, front * (thread ? 0.20 : 0.16));
}`,
}

// The violet skirt: wet silk like the coral petals, with the same painted veins.
export const VIOLET = {
  sheet: /* glsl */ `${map}${fine}
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  float along = vData.x, middle = vData.y, g = grain(vHere, 30.0), c = cells(vHere, 58.0), crepe = grain(vec3(vUv * vec2(140.0, 7.0), 0.7), 1.0); vec3 m = relief(n, under ? 1.0 : -1.0);
  float edge = ease(0.52, 1.10, along + 0.7 * (m.b - 0.5) + 0.22 * middle * middle * middle), th = 2.21 * pow(m.r, 1.1) + 0.55 * m.g + 1.35 * (0.60 - m.b) + 1.3 * (0.5 - crepe) + 0.35 * (0.5 - g) + 0.40 * (c - 0.34); th = max(th, 0.0);
  vec3 margin = mix(vec3(1.0), vec3(0.68, 0.42, 0.95), edge), front = beer(vec3(0.088, 0.0060, 0.175) * margin, vec3(0.50, 0.95, 0.60), 0.85 * th), trans = beer(vec3(0.230, 0.0130, 0.430) * margin, vec3(0.62, 1.30, 1.0), th);
  SUNNY = ownSun(vAt, n); SKY *= sees(under ? vData.w : vData.z, front);
  return Sheet(front, trans, 0.50, 0.55, 0.42, 0.15, front * (under ? 0.33 : 0.22));
}`,
}

// ---------------------------------------------------------------- leaves close to a flower
// Midrib, arching side veins and a fine net, waxy and wet.
export const LEAF = {
  sheet: /* glsl */ `${fine}
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  vec2 q = vec2(vUv.x * 2.0 - 1.0, 1.0 - vUv.y); float a = abs(q.x), arch = q.y * 8.0 - 1.5 * pow(max(a, 1e-3), 0.85) + 0.7 * (grain(vHere, 0.9) - 0.5), fade = line01(1.0, 0.6, a), tone = grain(vHere + 3.1, 1.6);
  vec2 side = ribs(arch, 40.0) * fade; float mid = line01(0.055, 0.015, a), rib = max(side.x, mid), mesh = netLine(vec2(q.x * 0.9, q.y * 4.6) * 6.5, 0.05), th = max(0.9 * rib + 0.40 * mesh + 0.9 * (0.65 - tone), 0.0);
  vec3 trans = beer(vec3(0.072, 0.175, 0.016), vec3(1.4, 0.9, 1.6), th), front = mix(mix(vec3(0.022, 0.066, 0.016), vec3(0.070, 0.150, 0.030), tone), vec3(0.17, 0.28, 0.085), rib);
  float slope = side.y * 0.012 * (under ? 1.0 : -1.0) * (1.0 - mid); n = sided(bump(vAt, n, 0.0, dFdx(arch) * slope, dFdy(arch) * slope), n); SUNNY = ownSun(vAt, n); SKY *= sees(vData.x, front);
  return Sheet(front, trans, 0.40, 0.36, uWet, 0.10, vec3(0.0));
}`,
}

/** What stands in its corners, with the flower's own shadow. vData.y: 1 where it is as thin as a leaf and the sun shines through, 0 in a stalk; x and z: how much sky its two sides see. */
export const STALK = {
  sheet: /* glsl */ `${fine}
Sheet sheet(bool under, inout vec3 n, vec3 v) {
  vec3 f = vFront.rgb * vFront.rgb; SUNNY = ownSun(vAt, n);
  SKY *= sees(under ? vData.z : vData.x, f);
  return Sheet(f, vThrough.rgb * vThrough.rgb * mix(SOLID, 1.0, vData.y), vFront.a, vThrough.a, uWet, 0.20, f * uEmit);
}`,
}

// ---------------------------------------------------------------- rain
// the wide bright gap in the canopy that rides with the film's camera (film.py, gloss), as something wet mirrors it: also in the mantis's eyes
export const gloss = /* glsl */ `
uniform mat4 viewMatrix;
float window(vec3 r) { vec3 q = (mat3(viewMatrix) * r) * mat3(-0.672, 0.0, 0.733, 0.489, 0.746, 0.449, -0.545, 0.667, -0.500); vec2 d = abs(q.xy) / max(q.z, 0.05), w = 0.07 + fwidth(d); return ease(0.38 + w.x, 0.38 - w.x, d.x) * ease(0.21 + w.y, 0.21 - w.y, d.y); }
`
// A drop that lies on a petal: what is under it shows through, so it is water and no pearl. On the side of the light it is a little darker, on the other it gathers that light into a soft patch on the petal.
// It mirrors what stands over the petal, above all the wide bright gap in the canopy that rides with the film's camera (film.py, gloss): a small soft window on its upper left, never a ball's hard white dot.
// The rim itself is thin water that shows nothing; seen from the side, as at a petal's margin, the forest stands upside down in it.
export const DEW = {
  vertexHead: 'out vec3 vUp;', vertex: 'vUp = mat3(modelMatrix) * turnBy(iTurn, vec3(0.0, 1.0, 0.0));',
  fragment: /* glsl */ `${fine}${gloss}
in vec3 vUp;
vec3 throughBall(vec3 n, vec3 v) { vec3 i = refract(-v, n, 1.0 / 1.333); return refract(i, 2.0 * dot(n, i) * i - n, 1.333); }
void main() {
  vec3 v = normalize(cameraPosition - vAt), n = normalize(vNormal), up = normalize(vUp), over = SUN - v * dot(SUN, v), r = reflect(-v, n); float c = clamp(dot(n, v), 0.0, 1.0), rim = ease(0.0, 0.20, c), sky = openness(vAt), all = sunSoft(vAt, up, gl_FragCoord.xy) * ownSun(vAt, up), s = dot(n, over) / max(length(over), 0.05);
  float beside = ease(0.55, 0.15, abs(dot(v, up))), pool = ease(-0.05, 0.85, -s) * ease(0.0, 0.36, c), dark = (0.03 + 0.24 * ease(-0.1, 0.9, s)) * rim, free = ease(-0.05, 0.30, dot(r, up)) * rim;
  vec3 lit = uEmit * (0.20 + (skyOn(-SUN) * sky + SUN_RGB * SUN_E * 0.35 * all) / PI), shine = (around(r, 0.35) * min(sky, 1.6) * fresnel(c, 1.333) + SUN_RGB * 4.0 * exp((dot(r, SUN) - 1.0) * 200.0) * all) * free + vec3(0.54, 0.45, 0.43) * window(r) * rim * mix(1.0, 0.4, smoothstep(15.0, 65.0, distance(cameraPosition, vAt)));
  colour = vec4(lit * pool * 1.2 + around(throughBall(n, v), 0.10) * min(sky, 1.6) * 0.40 * beside * ease(0.30, 0.85, -s) * rim + shine, dark + 0.25 * beside * rim);
}`,
}
