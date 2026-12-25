// Draws the forest: one instanced draw per shape and level of detail, with only the plants in view uploaded, as a list of numbers.
// Flowers, ferns and moss have a fifth level for the closest look, which is made from the first one after the start (finer.js).
import * as THREE from 'three'
import { EXACT, light, surface, plant } from './glsl.js'
import { leaf } from './plants.js'
import { finer, leaflets } from './finer.js'
import { smooth, turn } from './maths.js'

const vertex = /* glsl */ `
${EXACT}
uniform mat4 viewMatrix, projectionMatrix;
in vec4 position, normal; in vec2 uv; in vec4 aFront, aThrough;
centroid out vec3 vAt, vNormal, vHome; centroid out vec2 vUv; centroid out vec4 vFront, vThrough; flat out int vLayer; flat out float vOwn, vKeep;
${plant}
void main() {
  vec3 p = position.xyz, n = normal.xyz;
  placePlant(p, n);
  vAt = p; vHome = resting - p; vNormal = n; vUv = uv; vFront = aFront; vThrough = aThrough;
  vLayer = int(normal.w * 127.0 + 0.5); vOwn = plantInfo.z + position.w; vKeep = plantInfo.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`

const fragment = /* glsl */ `
${EXACT}
uniform vec3 cameraPosition;
// centroid: at the rim of a leaf that we see almost from the side the middle of a pixel lies far beyond it
centroid in vec3 vAt, vNormal, vHome; centroid in vec2 vUv; centroid in vec4 vFront, vThrough; flat in int vLayer; flat in float vOwn, vKeep;
out vec4 colour;
${light}
${surface}
${leaf}
uniform highp sampler3D uNoise; uniform vec4 uWave;
uniform sampler2D uPetals, uBell;
const vec2 FIELD = vec2(6.6, 11.0); const float FOOT = 1.5;      // cm: how much of uPetals each of its five petals has, and how far below its foot the veins meet
float soft(vec3 p) { return texture(uNoise, p).r; }
// How many pixels to go for the next height: close up at least a texel and a half, because between two texels the slope is one flat facet.
vec2 strides(vec2 ux, vec2 uy, ivec2 size) { vec2 s = vec2(size); return max(vec2(1.0), 1.5 / max(vec2(length(ux * s), length(uy * s)), vec2(1e-4))); }
// The veins of petals (10), the ribs of bracts (11) and the net of the hanging bells (12) are finer than the points that carry their colour. t: how much more than usual lies in the
// way of the light, h: how high the surface stands, in cm. The recipes are the film's: _petal_material() in ../../src/assets/blossoms.py, _bract_material() in bloom.py, _kit_material() in trumpet.py.
void veins(inout Skin s, inout vec3 n, vec3 at, bool under) {
  float near = smoothstep(70.0, 25.0, distance(cameraPosition, at)), t, fold; if (near <= 0.0) return;
  vec3 h, dull = vec3(0.50, 0.95, 0.60);                       // here, one pixel to the right, one up
  if (vLayer == 11) {
    vec2 p = vec2((vUv.x - 0.5) * 16.0, vUv.y * 32.0); float side = abs(p.x), k = side * 46.0 + 9.0 * soft(vec3(side * 0.08, p.y * 0.022, vOwn)), fib = soft(vec3(p.x * 0.56, p.y * 0.019, vOwn));
    t = (0.5 - fib) * 1.7; fold = 0.0034 * sin(k) * smoothstep(2.4, 1.0, fwidth(k)) + 0.012 * fib; h = vec3(0.0); s.wet = 0.5; s.film = 0.10; dull = vec3(0.9, 1.3, 0.7);
  } else {
    bool bell = vLayer == 12; vec2 q = bell ? vec2(vUv.x * 2.0, 1.0 - vUv.y * 2.0) : vec2(vUv.x, 1.0 - vUv.y), ux = dFdx(q), uy = dFdy(q); mat3 m; vec3 mean;
    vec2 k = strides(ux, uy, bell ? textureSize(uBell, 0) : textureSize(uPetals, 0));
    if (bell) { m = mat3(textureGrad(uBell, q, ux, uy).rgb, textureGrad(uBell, q + ux * k.x, ux, uy).rgb, textureGrad(uBell, q + uy * k.y, ux, uy).rgb); mean = textureLod(uBell, q, 5.0).rgb; }
    else { m = mat3(textureGrad(uPetals, q, ux, uy).rgb, textureGrad(uPetals, q + ux * k.x, ux, uy).rgb, textureGrad(uPetals, q + uy * k.y, ux, uy).rgb); mean = textureLod(uPetals, q, 5.0).rgb; }
    m[1] = m[0] + (m[1] - m[0]) / k.x; m[2] = m[0] + (m[2] - m[0]) / k.y;
    float fan = atan((fract(vUv.x * 5.0) - 0.5) * FIELD.x, vUv.y * FIELD.y + FOOT), crepe = bell ? 0.5 : soft(vec3(fan * 5.75, vUv.y * FIELD.y * 0.094, floor(vUv.x * 5.0) * 0.17 + vOwn));      // fine wrinkles that run with the veins
    t = dot(m[0] - mean, vec3(1.7, 0.55, -1.2)) + (0.5 - crepe) * 0.7; if (bell) t *= mix(0.45, 1.0, smoothstep(0.04, 0.42, q.y));      // the net of a bell pales towards its rim
    h = 0.022 * vec3(0.55, 0.12, -0.25) * m; fold = 0.018 * crepe; s.wet = 0.25;
  }
  float bright = max(s.front.r, max(s.front.g, s.front.b)), pale = min(s.front.r, min(s.front.g, s.front.b)) / max(bright, 0.01);
  t *= near * mix(1.0, 0.3, pale); s.front *= exp(-dull * t); s.through *= exp(-vec3(0.62, 1.30, 1.0) * t);
  h = (h + vec3(fold, fold + dFdx(fold), fold + dFdy(fold))) * near * mix(1.0, 0.3, pale) * (under ? -1.0 : 1.0);      // white petals are thick and waxy
  float rim = vLayer == 10 ? smoothstep(0.62, 0.95, s.t) : 0.0, low = -0.020 * near * rim * rim; h += vec3(low, low + dFdx(low), low + dFdy(low));      // where one has a rim (tools/waxy.mjs) it is rounded off there, and more light comes through
  s.t = min(s.t, 0.42 + 0.10 * rim); s.through *= 1.0 + vec3(0.95, 0.90, 0.75) * rim; s.front *= 1.0 + 0.22 * rim;
  n = relief(at, n, h.x, h.y, h.z);
}
// The finest rain on the leaves, far more than beads.js can lay there one by one: small caps in a grid over the leaf, true to size in cm, each a lens with a dark rim whose side away from the sun lights up.
const vec2 GRID[7] = vec2[](vec2(26.0, 104.0), vec2(22.0, 52.0), vec2(40.0, 46.0), vec2(3.0, 5.0), vec2(12.0, 20.0), vec2(20.0, 38.0), vec2(6.0, 48.0));      // cells across and along a leaf of each kind
uvec3 dice(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
void rained(inout Skin s, inout vec3 n, vec3 at, vec3 flatly, vec2 ux, vec2 uy, bool under) {
  float det = ux.x * uy.y - ux.y * uy.x; if (abs(det) < 1e-14 || distance(cameraPosition, at) > 74.0) return;
  vec3 dx = dFdx(at), dy = dFdy(at), across = (dx * uy.y - dy * ux.y) / (det * GRID[vLayer].x), along = (dy * ux.x - dx * uy.x) / (det * GRID[vLayer].y), to = vec3(0.0);
  vec2 g = vUv * GRID[vLayer], i = floor(g - 0.5); float px = sqrt(length(cross(dx, dy))), most = 0.55 * min(length(across), length(along)), best = 0.0, many = under ? 0.3 : 0.5 + 0.45 * smoothstep(0.25, 0.8, abs(flatly.y));      // from a slope much of it has run off
  for (int k = 0; k < 4; k++) {
    vec2 c = i + vec2(k & 1, k >> 1); vec3 any = vec3(dice(uvec3(ivec3(c, int(vOwn * 4096.0)))) >> 8u) / 16777216.0; if (fract(any.z * 31.0) > many) continue;
    float R = min(0.034 * pow(5.0, any.z * any.z), most); vec3 t = across * (c.x + 0.5 + 0.8 * (any.x - 0.5) - g.x) + along * (c.y + 0.5 + 0.8 * (any.y - 0.5) - g.y);
    float f = length(t) / R, w = clamp(0.7 * px / R, 0.02, 1.0), a = (1.0 - smoothstep(1.0 - w, 1.0 + w, f)) * min(1.0, R / px); if (a > best) { best = a; to = -t / R * smoothstep(0.3, 2.6, R / px); }      // what is smaller than two pixels must not glitter
  }
  best *= smoothstep(74.0, 56.0, distance(cameraPosition, at)); if (best <= 0.0) return;
  float f = min(length(to), 0.98); vec3 N = normalize(flatly + 0.52 * to * pow(1.0 - f * f, -0.38)), side = SUN - flatly * dot(SUN, flatly);      // domes() in foliage.py
  float tone = clamp((0.2 + abs(dot(flatly, SUN))) / (0.2 + abs(dot(N, SUN))), 0.4, 2.2) * (1.0 - 0.5 * dot(to, normalize(side))) * mix(1.31, 0.57, pow(f, 2.5));
  n = normalize(mix(n, N, best)); s.front *= mix(1.0, tone, best); s.through *= mix(1.0, tone, best); s.wet = mix(s.wet, 1.0, best); s.film = mix(s.film, 0.05, best);
}
// How high the shoots of the moss stand at a place, 0 to 1: cones with ragged sides, two sizes of them.
float shoots(vec3 p, float lod) { vec2 a = textureLod(uNoise, p * 0.46, lod).rg, b = textureLod(uNoise, p * 1.37 + 0.31, lod).rg; return clamp(1.12 - 1.05 * a.g - 0.55 * b.g + 0.45 * (a.r - 0.5), 0.0, 1.0); }
// Close by moss is no painted skin but a turf: a short walk along the look into it finds the first shoot in the way. Gives how deep that was (0 at the tips, 1 on the wood).
float turf(vec3 at, vec3 n, vec3 v, float px, inout vec3 to) {
  const float DEEP = 0.42;                                     // cm
  #ifdef RAINED
  const int STEPS = 9;
  #else
  const int STEPS = 5;                                         // on small pictures
  #endif
  float slant = max(dot(n, v), 0.42), lod = clamp(log2(px * 0.46 * 64.0), 0.0, 3.0), q = 0.0, had = 0.0, over = 1.0; vec3 go = (n * 0.62 - v / slant) * DEEP;      // shoots stand upright: along them their shape changes slowly
  for (int k = 1; k <= STEPS; k++) {
    float f = float(k) / float(STEPS), gap = 1.0 - f - shoots(at + go * f, lod); if (gap < 0.0) { q = mix(had, f, over / (over - gap)); break; }
    had = f; over = gap; q = 1.0;
  }
  vec3 p = at + go * q; float e = max(0.018, px), h = shoots(p, lod); vec3 up = vec3(shoots(p + vec3(e, 0, 0), lod), shoots(p + vec3(0, e, 0), lod), shoots(p + vec3(0, 0, e), lod)) - h; up -= n * dot(up, n);
  to = normalize(n - up * (0.55 * DEEP / e)); return q;
}
// Bark and moss: furrows along the stem, cushions of moss on what looks up, both from noise in the wood itself.
void wood(inout Skin s, inout vec3 n, vec3 at, vec3 v) {
  float away = distance(cameraPosition, at), px = away * length(dFdx(v)) / sqrt(max(abs(dot(n, v)), 0.12)), blade = s.t, close = smoothstep(0.075, 0.035, px); Skin leaf = s; vec3 flatly = n;
  vec3 p = at * 0.11, dx = dFdx(at), dy = dFdy(at);
  float m = texture(uNoise, p * 0.32).r * 0.55 + texture(uNoise, p * 1.3).r * 0.45, green = smoothstep(0.30, 0.55, m + 0.22 * n.y);
  vec3 h; for (int k = 0; k < 3; k++) {
    vec3 o = at + (k == 1 ? dx : k == 2 ? dy : vec3(0.0)), b = vec3(o.x, o.y * 0.24, o.z);
    h[k] = mix(0.55 * texture(uNoise, b * 0.034).r + 0.30 * texture(uNoise, b * 0.11).g, 0.42 * texture(uNoise, o * 0.05).r + 0.24 * texture(uNoise, o * 0.21).r + 0.10 * texture(uNoise, o * 0.6).g, green);
  }
  float facing = smoothstep(0.06, 0.42, abs(dot(n, v))); n = relief(at, n, h.x * 0.9 * facing, h.y * 0.9 * facing, h.z * 0.9 * facing);      // almost from the side a flat pattern would only be drawn out into streaks
  float dark = mix(0.35, 1.25, smoothstep(0.22, 0.62, mix(0.40, h.x, facing)));
  s.front = mix(vec3(0.085, 0.066, 0.040), mix(vec3(0.036, 0.074, 0.008), vec3(0.125, 0.200, 0.018), texture(uNoise, at * 0.09).r), green) * dark; s.through = s.front * vec3(1.6, 1.9, 1.0); s.t = 0.22 * green; s.rough = mix(0.6, 0.85, green); s.wet = 0.10 * (1.0 - green); s.film = 0.2; SPEC = 0.35;
  if (close <= 0.0) return;
  vec3 hue = mix(vec3(0.060, 0.115, 0.008), vec3(0.190, 0.270, 0.020), texture(uNoise, at * 0.09).r);
  if (blade > 0.3) { n = normalize(mix(n, flatly, close)); 
    float y = vUv.y > 0.0 ? vUv.y : 0.6, x = abs(vUv.x * 2.0 - 1.0), rib = vUv.y > 0.0 ? smoothstep(0.30, 0.0, x) : 0.0; vec3 lit = mix(hue, leaf.front, 0.35) * mix(0.25, 1.2, y) * (1.0 - 0.32 * rib);
    float line = vUv.x * 11.0, fine = fwidth(line), vein = vUv.y > 0.0 ? smoothstep(0.55, 0.15, abs(fract(line) - 0.5) + fine) * smoothstep(0.45, 0.15, fine) : 0.0; lit *= 1.0 - 0.16 * vein;      // like grass: veins side by side
    s.front = mix(s.front, lit, close); s.through = mix(s.through, lit * vec3(1.45, 1.75, 0.9), close); s.t = mix(s.t, 0.5, close); s.rough = mix(s.rough, 0.5, close); s.wet = mix(s.wet, 0.35, close); s.film = mix(s.film, 0.16, close); return;
  }
  vec3 to; float q = turf(at, flatly, v, px, to), k = close * green, tip = 1.0 - q;
  vec3 lit = mix(vec3(0.016, 0.018, 0.005), hue, tip * tip * (3.0 - 2.0 * tip)) * (0.35 + 1.80 * tip); n = normalize(mix(n, to, k));
  s.front = mix(s.front, lit, k); s.through = mix(s.through, lit * vec3(1.6, 2.1, 1.1), k); s.t = mix(s.t, 0.45 * tip, k);
}
// The florets of the round pink head (tools/pink_head.mjs): waxy petals with a dark eye, a few fine veins and a thin bright rim. vUv is how far across and along the petal we are, and how open its
// two sides lie comes in the places of the share of light and the roughness: what lies deep in the head is dark, and light that comes through a petal has to get to its other side first.
void floret(inout Skin s, inout vec3 n, vec3 at, bool under) {
  float side = (vUv.x * 2.0 - 1.0) * 0.62, y = vUv.y * 1.08, own = fract(vOwn * 53.0) * 6.2832, far = smoothstep(40.0, 85.0, distance(cameraPosition, at));
  // veins fan out from the foot and fork on their way; each wanders a little
  float x = side / (y + 0.20) * 9.0 + 0.25 * sin(own) + 0.16 * sin(y * 8.0 + own + side * 7.0), w = fwidth(x), a = abs(fract(x) - 0.5) * 2.0, b = abs(fract(x * 2.0 + 0.5) - 0.5) * 2.0;
  float vein = 0.85 * smoothstep(0.80 - 2.0 * w, 1.0, a) * (1.0 - smoothstep(0.12, 0.50, w)) * (1.0 - 0.75 * y) + 0.32 * smoothstep(0.74 - 4.0 * w, 1.0, b) * (1.0 - smoothstep(0.06, 0.25, w)) * smoothstep(0.35, 0.65, y) * (1.0 - smoothstep(0.75, 1.05, y));
  float eye = mix(1.0 - smoothstep(0.20, 0.46, y + 0.25 * side * side - 0.10 * vein + 0.02 * sin(own * 3.0)), 0.16, far), rim = smoothstep(0.80, 1.0, length(vec2(side / 0.56, (y - 0.58) / 0.50))) * step(0.5, y) * (1.0 - far), heart = mix(1.0 - smoothstep(0.10, 0.17, y), 0.04, far);
  s.front *= exp(-vec3(0.25, 0.75, 0.50) * vein); s.through *= exp(-vec3(0.22, 0.95, 0.62) * vein);
  s.front = mix(mix(s.front, vec3(0.34, 0.008, 0.050), eye * 0.92), vec3(0.62, 0.36, 0.09), heart); s.through = mix(mix(s.through, vec3(0.62, 0.014, 0.095), eye * 0.85), vec3(0.66, 0.38, 0.08), heart);
  float mine = under ? vFront.a : vThrough.a, theirs = under ? vThrough.a : vFront.a; vec3 deep = mix(vec3(0.62, 1.05, 0.82), vec3(0.45, 0.62, 0.36), far);
  s.front *= pow(vec3(max(mine, 0.004)), deep) * mix(1.25, 1.15, far); s.through *= pow(vec3(max(theirs, 0.004)), deep) * mix(1.7, 1.45, far);
  s.t = mix(0.40, 0.58, rim); s.rough = 0.55; s.wet = 0.06; s.film = 0.20;
  vec3 q = at + vHome; float h = 0.0010 * (1.0 - smoothstep(0.004, 0.012, length(dFdx(q)))) * textureLod(uNoise, q * 5.0, 1.0).r - 0.0016 * vein;
  n = relief(at, n, h, h + dFdx(h), h + dFdy(h));
}
// Stems, stalks and twigs: fibres along them (nearly all of them stand or hang), here and there a paler or a browner place.
void stalk(inout Skin s, inout vec3 n, vec3 at) {
  vec3 q = at + vHome, k = vec3(0.62, 0.030, 0.62), dx = dFdx(q), dy = dFdy(q); float near = smoothstep(0.045, 0.012, length(dx)); if (near <= 0.0) return;
  float h = texture(uNoise, q * k).r, spot = texture(uNoise, q * 0.13).r, fibre = smoothstep(0.30, 0.72, h);
  s.front *= mix(1.0, (0.66 + 0.58 * fibre) * (0.72 + 0.56 * spot), near); s.through *= mix(1.0, 0.75 + 0.45 * fibre, near); s.front = mix(s.front, s.front.g * vec3(1.05, 0.82, 0.42), 0.55 * near * smoothstep(0.56, 0.72, spot));
  n = relief(at, n, 0.010 * near * h, 0.010 * near * texture(uNoise, (q + dx) * k).r, 0.010 * near * texture(uNoise, (q + dy) * k).r); s.rough = mix(s.rough, 0.42, near); s.wet = mix(s.wet, 0.4, near * smoothstep(0.45, 0.6, spot));
}
// Stamens and anthers carry pollen: grains of a fifth of a millimetre, seen only from where we drink.
void pollen(inout Skin s, inout vec3 n, vec3 at) {
  vec3 dx = dFdx(at), dy = dFdy(at); float near = smoothstep(0.016, 0.005, length(dx)); if (near <= 0.0) return;
  float h = texture(uNoise, at * 3.6).g, hx = texture(uNoise, (at + dx) * 3.6).g, hy = texture(uNoise, (at + dy) * 3.6).g;
  n = relief(vAt, n, -0.014 * near * h, -0.014 * near * hx, -0.014 * near * hy); s.front *= mix(1.0, mix(1.15, 0.45, h), near); s.rough = mix(s.rough, 0.85, near); s.film *= 1.0 - 0.7 * near;
}
void main() {
  vec3 v = normalize(cameraPosition - vAt), n = normalize(vNormal);
  bool under = !gl_FrontFacing;
  if (under) n = -n;
  Skin s;
  if (vLayer < 7) {
    vec2 ux = dFdx(vUv), uy = dFdy(vUv);
    vec3 map = textureGrad(uLeaves, vec3(vUv, vLayer), ux, uy).rgb;
    s = leafSkin(vLayer, map, vOwn, vFront.r, under);
    vec2 k = strides(ux, uy, textureSize(uLeaves, 0).xy);
    // the slope from three heights round this point, each as soft as they are apart: read any sharper, veins finer than a pixel turn into rows of dots
    vec2 a = ux * k.x, b = uy * k.y; float ha = textureGrad(uLeaves, vec3(vUv + b, vLayer), 1.6 * a, 1.6 * b).g, hb = textureGrad(uLeaves, vec3(vUv - 0.866 * a - 0.5 * b, vLayer), 1.6 * a, 1.6 * b).g, hc = textureGrad(uLeaves, vec3(vUv + 0.866 * a - 0.5 * b, vLayer), 1.6 * a, 1.6 * b).g;
    float hx = 0.57735 * (hc - hb) / k.x, hy = 0.66667 * (ha - 0.5 * (hb + hc)) / k.y, high = 0.12 * FILM[vLayer].y * (under ? -1.0 : 1.0);
    float close = smoothstep(95.0, 30.0, distance(cameraPosition, vAt)); vec2 slope = vec2(0.0);
    if (close > 0.0) { slope = (textureGrad(uPads, vec3(vUv, vLayer), ux, uy).rg - 128.0 / 255.0) * vec2(${(255 / 1270 / 2 * 256).toFixed(4)}, ${(255 / 1270 / 2 * 512).toFixed(4)}) * PADS[vLayer] * (under ? -close : close); CLOSE = close; }
    vec3 flatly = n; n = relief(vAt, n, 0.0, hx * high + dot(slope, ux), hy * high + dot(slope, uy));
    #ifdef RAINED
    rained(s, n, vAt, flatly, ux, uy, under);
    #endif
  } else {
    s.front = vFront.rgb * vFront.rgb; s.through = vThrough.rgb * vThrough.rgb; s.t = vFront.a; s.rough = vThrough.a; s.wet = 0.12; s.film = 0.14;
    if (vKeep == -1.0) wood(s, n, vAt, v); else if (vLayer == 8) floret(s, n, vAt, under); else if (vLayer > 9) veins(s, n, vAt, under); else if (vLayer == 7 && s.front.r > 0.3 && s.front.g > 0.5 * s.front.r && s.front.g < 1.05 * s.front.r && s.front.b < 0.3 * s.front.r) pollen(s, n, vAt + vHome); else if (vLayer == 7 && s.front.g > 0.9 * s.front.r) stalk(s, n, vAt);
    if (vKeep < -2.5) {                                       // the same blossom in yellow, violet, white or orange
      float bright = max(s.front.r, max(s.front.g, s.front.b)), lit = max(s.through.r, max(s.through.g, s.through.b)), green = step(s.front.r, s.front.g * 0.9);
      vec3 dye = vKeep > -3.5 ? vec3(0.95, 0.60, 0.03) : vKeep > -4.5 ? vec3(0.34, 0.16, 0.92) : vKeep > -5.5 ? vec3(0.95, 0.92, 0.86) : vec3(0.98, 0.22, 0.02);
      s.front = mix(dye * bright, s.front, green); s.through = mix(dye * lit, s.through, green);
    }
    if (vLayer == 9) { s.front = vec3(0.02); s.through = vec3(0.55, 0.60, 0.50); s.t = 0.9; s.rough = 0.05; s.wet = 1.0; s.film = 0.03; }
  }
  float wave = 0.0; if (uWave.w > 0.0 && (vKeep > 0.3 || vKeep < -2.5)) { float w = (distance(vAt, uWave.xyz) - uWave.w) / 17.0; wave = exp(-w * w) * smoothstep(200.0, 90.0, uWave.w) * smoothstep(-6.0, 30.0, distance(cameraPosition, vAt)); }      // pollen has come: a light runs through the flowers
  HOME = vHome; if (vKeep == -2.0) SUNNY = 0.0; else if (vKeep == -1.5) { LAST = true; SUNNY = 8.0 / 7.0; }      // the film's CurtainSun is a little stronger than the sun
  s.front = clamp(s.front, 0.0, 1.0); s.through = clamp(s.through, 0.0, 1.0);      // at the edge of a triangle some drivers go beyond its corners
  colour = vec4(tissue(s.front, s.through, s.t, s.rough, s.wet, s.film, vec3(vKeep < -2.5 ? 0.55 : max(vKeep, 0.0)), vAt, n, v, gl_FragCoord.xy), gl_FragCoord.w);
  if (wave > 0.0) { float rim = 1.0 - abs(dot(n, v)); colour.rgb = colour.rgb * (1.0 + wave * vec3(2.2, 1.6, 0.8)) + (s.front + 0.6 * s.through) * vec3(1.9, 1.25, 0.5) * wave * (0.12 + 0.88 * rim * rim); }
}`

const depthFragment = `${EXACT} out vec4 colour; void main() { colour = vec4(1.0); }`

// How big a plant must stand in the picture (its radius over its distance) to earn its finest, second and third shape, and a flower the rounded one.
const REACH = 60, STEPS = [0.42, 0.16, 0.065], CLOSE = 0.8, KEEN = { fiddlehead: 2.4, glossy: 1.35, paddle: 1.35, split: 1.35, passionflower: 3, tiny: 2.4, orchid: 2.2, fuchsia: 2 }, NEAR = 75      // spines, smooth broad leaves and the flowers with many small parts show a change of shape more than others. NEAR: so close, in cm, moss gets leaves with a shape

const FLAT = /glossy|paddle|split|sprig|undergrowth|bromeliad|vine/                     // leaves with a rim of their own

export class Forest {
  constructor(set, { shapes, ...look }, plantsTexture, shared, rained = true) {
    this.set = set; this.shapes = shapes
    this.scene = new THREE.Scene()
    this.scene.matrixWorldAutoUpdate = false
    const uniforms = { ...shared, uPlants: { value: plantsTexture }, uLeaves: { value: look.leaves }, uPads: { value: look.pads }, uRamps: { value: look.ramps } }
    const common = { glslVersion: THREE.GLSL3, uniforms, vertexShader: vertex, side: THREE.DoubleSide }
    this.material = new THREE.RawShaderMaterial({ ...common, fragmentShader: fragment, defines: rained ? { RAINED: '' } : {} })
    this.depthMaterial = new THREE.RawShaderMaterial({ ...common, fragmentShader: depthFragment, colorWrite: false, defines: { RESTING: '' } })
    const { plants, kits } = set, count = new Uint32Array(kits.length)
    for (let i = 0; i < plants.n; i++) count[plants.kit[i]]++
    // the middle and size of every plant, for culling
    this.ball = new Float32Array(plants.n * 4); this.keen = set.kits.map((k) => KEEN[k.species] ?? 1)
    for (let i = 0; i < plants.n; i++) {
      const k = kits[plants.kit[i]], s = plants.scale[i], c = [0, 1, 2].map((a) => (k.min[a] + k.max[a]) / 2), half = Math.hypot(...[0, 1, 2].map((a) => (k.max[a] - k.min[a]) / 2))
      const m = turn(plants.turn.subarray(i * 4, i * 4 + 4), [c[0] * s, c[2] * s, -c[1] * s])
      const at = plants.at.subarray(i * 3, i * 3 + 3), swings = set.last[i] === 2      // a last leaf that swings aside needs room for every way it can point
      this.ball.set(swings ? [...at, Math.hypot(...m) + half * s] : [at[0] + m[0], at[1] + m[1], at[2] + m[2], half * s], i * 4)
    }
    this.draws = shapes.map((shape, kit) => shape.levels.map((index) => this.draw(shape.attributes, index, count[kit])))
    this.coarse = shapes.flatMap(({ name }, kit) => (!/stem|smooth_|fiddle/.test(name) && count[kit] ? [{ kit, many: count[kit] }] : [])).sort((a, b) => FLAT.test(shapes[b.kit].name) - FLAT.test(shapes[a.kit].name))      // from the end on: flowers, ferns and moss before leaves
    // branches and trunks are long: sixty places on the wood of each tell how close it really comes
    this.wood = shapes.map(({ name, extent, attributes: { position: p, normal, aFront } }) => {
      if (!/_mossy_|_arch_|_trunk_/.test(name)) return null
      const on = Array.from({ length: p.count }, (_, i) => i).filter((i) => aFront.array[i * 4 + 3] < 10 && normal.array[i * 4 + 3] === 7), some = on.filter((_, k) => k % Math.ceil(on.length / 60) === 0)
      return some.map((i) => [0, 1, 2].map((c) => (p.array[i * 4 + c] / 32767) * extent))
    })
    this.frustum = new THREE.Frustum()
    this.m = new THREE.Matrix4()
    this.stats = { plants: 0, triangles: 0, draws: 0 }
  }

  draw(attributes, index, many) {
    const g = new THREE.InstancedBufferGeometry()
    g.index = index
    for (const name of Object.keys(attributes)) g.setAttribute(name, attributes[name])
    const list = new THREE.InstancedBufferAttribute(new Float32Array(many), 1)
    list.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('aPlant', list)
    g.instanceCount = 0
    const mesh = new THREE.Mesh(g, this.material)
    mesh.frustumCulled = false
    mesh.matrixAutoUpdate = false
    this.scene.add(mesh)
    return { mesh, list, n: 0, triangles: index.count / 3 }
  }

  /** Goes on rounding off the flowers and ferns for the closest look, for so many milliseconds. detail as in choose(). false: there is nothing left to do. */
  refine(ms = 3, detail = 1) {
    const until = performance.now() + ms, each = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v, k)]))
    while (this.coarse.length) {
      const next = this.coarse.at(-1)
      if (!next.work) {
        const { name, attributes, extent, levels } = this.shapes[next.kit], flat = FLAT.test(name), all = each(attributes, (a) => a.array)
        next.work = /_kit_/.test(name) || flat ? finer(all, extent, levels[0].array, (flat ? 0.015 : 0.004 * Math.max(1, extent / 20)) / detail) : leaflets(all, levels[0].array)
        next.give = ({ index, ...more }) => this.draws[next.kit].push(this.draw(each(more, (a, k) => new THREE.BufferAttribute(a, attributes[k].itemSize, true)), new THREE.BufferAttribute(index, 1), next.many))
      }
      const { done, value } = next.work.next()
      if (done) { this.coarse.pop(); next.give(value) }
      if (performance.now() > until) return true
    }
    return false
  }

  /** How many cm lie between a place and the wood of plant i. */
  reach(i, eye) {
    const { at, turn: q, scale } = this.set.plants, s = scale[i], [x, y, z] = turn([-q[i * 4], -q[i * 4 + 1], -q[i * 4 + 2], q[i * 4 + 3]], [eye.x - at[i * 3], eye.y - at[i * 3 + 1], eye.z - at[i * 3 + 2]])
    let best = Infinity; for (const p of this.wood[this.set.plants.kit[i]]) best = Math.min(best, Math.hypot(p[0] * s - x, p[1] * s - y, p[2] * s - z)); return best
  }

  /** How far along the way a place is, 0 to 1. -1: too far beside it to tell what can be seen. */
  place(eye) {
    const { path } = this.set; let best = REACH, at = -1
    for (let i = 0; i + 1 < path.length; i++) {
      const [a, b] = [path[i], path[i + 1]], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], t = Math.min(1, Math.max(0, ((eye.x - a[0]) * x + (eye.y - a[1]) * y + (eye.z - a[2]) * z) / (x * x + y * y + z * z)))
      const d = Math.hypot(eye.x - a[0] - x * t, eye.y - a[1] - y * t, eye.z - a[2] - z * t); if (d < best) { best = d; at = (i + t) / (path.length - 1) }
    }
    this.beside = best; return at
  }

  /** Choose what is seen. detail: size on screen at which a plant earns its finest shape. whole: also what is known to stand hidden from here. */
  choose(camera, far = 1200, detail = 1, whole = false) {
    this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.m, camera.coordinateSystem, camera.reversedDepth)
    const planes = this.frustum.planes.map((p) => [p.normal.x, p.normal.y, p.normal.z, p.constant]), eye = camera.position, { ball } = this, { kit, n } = this.set.plants, at = this.place(eye), seen = whole || at < 0 ? null : this.set.seen, w = Math.min(31, Math.floor(at * 32)), word = w >> 4, bit = (w & 15) * 2, lift = Math.min(1 / detail, 1.5 - 0.5 * smooth(0.5 * REACH, REACH, this.beside)), keen = this.keen.map((k) => (k > 1 ? k * Math.sqrt(detail) : detail))      // where fewer triangles must do, those there are go to what fills a good piece of the picture
    for (const levels of this.draws) for (const d of levels) d.n = 0
    next: for (let i = 0; i < n; i++) {
      const shows = seen ? (seen[i * 2 + word] >>> bit) & 3 : 2; if (!shows) continue
      const x = ball[i * 4], y = ball[i * 4 + 1], z = ball[i * 4 + 2], r = ball[i * 4 + 3]
      for (let k = 0; k < 6; k++) { const p = planes[k]; if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) continue next }
      const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z, away = Math.max(0.1, Math.sqrt(dx * dx + dy * dy + dz * dz) - r)      // Math.hypot leaves a quarter of a megabyte behind for each picture
      if (away > far) continue
      const size = (r / away) * keen[kit[i]] * (shows > 2 ? lift : 1), levels = this.draws[kit[i]], step = size > CLOSE && levels.length > 4 && !(this.wood[kit[i]] && this.reach(i, eye) > NEAR * Math.min(1, detail)) ? -1 : size > STEPS[0] ? 0 : size > STEPS[1] ? 1 : size > STEPS[2] ? 2 : 3, d = levels[step < 0 ? 4 : shows < 2 ? Math.min(3, step + 1) : step]      // what only looks through a gap shows no more than its colour
      d.list.array[d.n++] = i
    }
    this.upload()
  }

  /** Everything that can throw a shadow into the sun's picture: the forest (0), or the curtain of last leaves (1). The leaves that swing aside (2) throw none, so that the light finds the way through. */
  all(level = 3, which = 0) {
    const { plants: { kit, n, quiet }, last } = this.set
    for (const levels of this.draws) for (const d of levels) d.n = 0
    for (let i = 0; i < n; i++) if (last[i] === which && !quiet[i]) { const d = this.draws[kit[i]][level]; d.list.array[d.n++] = i }
    this.upload()
  }

  upload() {
    let plants = 0, triangles = 0, draws = 0
    for (const levels of this.draws) for (const d of levels) {
      d.mesh.visible = d.n > 0
      d.mesh.geometry.instanceCount = d.n
      if (!d.n) continue
      d.list.clearUpdateRanges(); d.list.addUpdateRange(0, d.n); d.list.needsUpdate = true
      plants += d.n; triangles += d.n * d.triangles; draws++
    }
    this.stats = { plants, triangles, draws }
  }
}
