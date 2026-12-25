// The flowering slope before the valley and the bushes where it ends: the film's own clearing (height, _clearing, _meadow, _thicket and _hedge in ../../src/assets/valley.py),
// grown again from its formulas with far fewer leaves. It is a quarter as large and that much nearer, so from the film's place it looks the same, and every drift of flowers lies where the film has it.
import * as THREE from 'three'
import { EXACT, SUN, backdrop } from './glsl.js'
import { TAU, clamp, cross, lerp, seeded, unit } from './maths.js'

const EYE = [4.08, 24.08, -1002.66], CM = 25, AHEAD = 0.64      // where the film sees it from; cm for a metre of the film; how far that place is from the middle of its map. Metres here: right, ahead, up.
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const along = (x, xs, ys) => { let i = 0; while (i < xs.length - 2 && x > xs[i + 1]) i++; return lerp(ys[i], ys[i + 1], clamp((x - xs[i]) / (xs[i + 1] - xs[i]))) }
const hash = (x, y, k) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(k, 1442695041)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) & 0xffffff) / 0xffffff }
/** The film's noise (src/veins.py), number for number: that is why the drifts are the film's. */
export function noise(x, y, k = 0) {
  const X = Math.floor(x), Y = Math.floor(y), s = (t) => t * t * t * (t * (t * 6 - 15) + 10), u = s(x - X), v = s(y - Y)
  return lerp(lerp(hash(X, Y, k), hash(X + 1, Y, k), u), lerp(hash(X, Y + 1, k), hash(X + 1, Y + 1, k), u), v) * 2 - 1
}
function ground(x, y) {
  const d = Math.hypot(x, y), bank = (x < 0 ? 4.4 * step(5, 25, -x + 2.5 * noise(y / 9, 1, 41)) : 3 * step(8, 28, x + 2.5 * noise(y / 8, 2, 42))) * step(5, 15, y)
  return along(y - 0.16 * Math.abs(x), [-60, 0, 12, 24, 33, 40, 50], [-1.2, -2, -4.4, -6.9, -9, -13.8, -20]) + 0.35 * step(3, 12, d) * noise(x / 5, y / 5, 6) + bank + step(5, 10, d) * (0.6 * noise(x / 4.6 + 3, y / 6.4, 43) + 0.28 * noise(x / 1.9, y / 2.7, 44)) -
    0.75 * (1 - step(1, 6, d)) - 1.3 * Math.max(0, -2 - y) * (1 + 0.2 * noise(x / 2, y / 2, 45))      // under us it lies lower than in the film, which never looks down, and behind us it falls to the floor of the forest
}
const inside = (x, y) => {                                  // 1 in the clearing, 0 among the bushes
  const half = along(y, [0, 6, 16, 28, 40], x < 0 ? [9, 9.5, 11.5, 12, 9] : [9, 10, 13, 16, 13]) * (1 + 0.26 * noise(y / 6 + 3, Math.sign(x), 77) + 0.10 * noise(y / 2.2, Math.sign(x), 79))
  return (1 - step(0.90, 1.05, Math.abs(x + 1) / half)) * (1 - step(-1.5, 1.5, y - 31 - 0.25 * x - 6 * noise(x / 6, 0, 78) - 2 * noise(x / 1.9, 0, 80) + 8 * Math.exp(-(((x + 6) / 5) ** 2))))
}
const AZ = (32 * Math.PI) / 180, bands = (x, y) => { const a = x * Math.cos(AZ) + y * Math.sin(AZ), w = y * Math.cos(AZ) - x * Math.sin(AZ); return noise(a / 3.1 + 5, w / 15, 760) + 0.45 * noise(a / 1.2, w / 5.5, 761) }      // long lights that the low sun lays over the clearing between the trees

const BLOOM = { red: [0.72, 0.022, 0.020], pink: [0.80, 0.16, 0.34], magenta: [0.66, 0.035, 0.30], coral: [0.88, 0.150, 0.085], yellow: [0.90, 0.56, 0.03], violet: [0.25, 0.115, 0.54], white: [0.86, 0.83, 0.74], orange: [0.92, 0.27, 0.04] }
const KINDS = [['star', 0.18, 1.00, 'white magenta pink coral'], ['spike', -0.34, 0.85, 'violet magenta violet pink'], ['cushion', 0.40, 1.10, 'pink magenta red coral'], ['bract', -0.62, 0.72, 'red coral red orange'], ['lily', -0.02, 0.95, 'yellow orange coral pink'], ['cloud', 0.12, 0.90, 'violet pink magenta white']].map(([name, more, size, c]) => ({ name, more, size, colours: c.split(' ').map((k) => BLOOM[k]) }))
const GREENS = [[0.032, 0.066, 0.019], [0.043, 0.082, 0.021], [0.058, 0.088, 0.024], [0.078, 0.098, 0.028], [0.069, 0.078, 0.026], [0.028, 0.060, 0.031], [0.088, 0.112, 0.058]]

const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const ring = (a, z = 0) => [Math.cos(a), Math.sin(a), z]
const UP = [0, 0, 1]

/** Collects leaves and petals: place, side they show, colour, light. A petal takes the colour of its plant, a leaf its tint. near: they are seen large, so the shader rounds them off. */
class Bunch {
  constructor(seed, near = false) { this.near = near; this.at = []; this.out = []; this.tone = []; this.lit = []; this.card = []; this.index = []; this.n = 0; this.r = seeded(seed); this.normal = (s = 1) => s * 1.732 * (this.r() + this.r() + this.r() + this.r() - 2); this.any = (a, b) => lerp(a, b, this.r()) }
  dot(p, n, c, petal, sun, sky) { this.at.push(...p); this.out.push(...n); this.tone.push(...c, petal); this.lit.push(sun, sky); this.card.push(0, 0, 0); return this.n++ }
  /** What the shader draws on it: how far to the side, how far along, and which shape (see its end). */
  mark(i, u, v, shape) { this.card[i * 3] = u; this.card[i * 3 + 1] = v; this.card[i * 3 + 2] = shape; return i }
  /** A bent strip that ends in a point, with as many pairs of corners between its ends as asked for: twice as many triangles. nrm: its upper side. bend: how far it turns down on its way. */
  blade(p, way, nrm, l, w, bend, pairs, c, { petal = 0, sun = 1, sky = 1, foot = 0.75, wide = 0.55, fold = 0.35 } = {}) {
    way = unit(way); const x = unit(cross(way, nrm)); nrm = cross(x, way)
    // rounded off, a strip loses its corners: it is that much wider before
    const round = this.near && (pairs > 1 || wide > 0.4), shape = pairs > 1 ? -1 : -wide, more = !round ? 1 : pairs > 1 ? 1.18 : 1.2, mark = (i, u, v) => (round ? this.mark(i, u, v, shape) : i)
    let q = p, last = mark(this.dot(p, nrm, c.map((v) => v * foot), petal, sun * 0.8, sky * 0.7), 0, 0), other = last, t0 = 0
    for (let k = 1; k <= pairs + 1; k++) {
      const t = k > pairs ? 1 : pairs === 1 ? wide : k / (pairs + 0.6), a = bend * (t + t0) * 0.5, b = bend * t, go = plus(way.map((v) => v * Math.cos(a)), nrm, -Math.sin(a)), up = plus(way.map((v) => v * Math.sin(b)), nrm, Math.cos(b)), tone = c.map((v) => v * lerp(foot, petal ? 0.92 : 1.2, t))
      q = plus(q, go, l * (t - t0)); t0 = t
      if (k > pairs) { const e = mark(this.dot(q, up, tone, petal, sun, sky), 0, 1); this.index.push(last, other, e); break }
      const part = pairs === 1 ? 1 : Math.sin(Math.PI * t ** 0.75), h = 0.5 * w * part * more, L = mark(this.dot(plus(plus(q, x, h), up, h * fold), unit(plus(up, x, -fold)), tone, petal, sun, sky), part, t), R = mark(this.dot(plus(plus(q, x, -h), up, h * fold), unit(plus(up, x, fold)), tone, petal, sun, sky), -part, t)
      if (k === 1) this.index.push(last, L, R); else this.index.push(last, L, other, other, L, R)
      last = L; other = R
    }
  }
  /** A twig full of leaves: two triangles that meet along it, on which the shader draws the leaves. For bushes, where many thousands stand together. */
  twig(p, way, nrm, l, c, sun, sky) {
    const x = unit(cross(way, nrm)), q = plus(p, way, l * 0.42), own = this.r(), corner = (at, n, k, u, v) => { return this.mark(this.dot(at, n, c.map((t) => t * k), 0, sun * k, sky * k), u, v, 0.1 + 0.9 * own) }
    const foot = corner(p, nrm, 0.85, 0, 0), a = corner(plus(q, x, l * 0.48), unit(plus(nrm, x, -0.3)), 1, 1, 0.42), tip = corner(plus(p, way, l), nrm, 1.12, 0, 1), b = corner(plus(q, x, -l * 0.48), unit(plus(nrm, x, 0.3)), 0.94, -1, 0.42); this.index.push(foot, a, tip, foot, tip, b)
  }
  /** The smallest petal there is, a single triangle. */
  bit(p, way, nrm, l, w, c, sun, sky) { const x = cross(way, nrm), q = plus(p, way, l * 0.42); this.index.push(this.dot(plus(p, x, -w * 0.12), nrm, c.map((v) => v * 0.85), 1, sun, sky), this.dot(plus(q, x, w * 0.62), nrm, c, 1, sun, sky), this.dot(plus(p, way, l), nrm, c.map((v) => v * 1.15), 1, sun, sky)) }
  rosette(n, l, w, { base = 0, lift = [0.5, 1.3], bend = [0.5, 1.5], spread = 0.08, c = [0.042, 0.095, 0.022], pairs = 2, tall = 0.6 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + this.normal(0.4), o = ring(a), e = this.any(...lift), long = l * this.any(0.6, 1.2), t = this.any(0.7, 1.35), s = this.r()
      this.blade(plus([0, 0, base], o, this.any(0, spread)), [o[0] * Math.cos(e), o[1] * Math.cos(e), Math.sin(e)], plus(UP, o, -0.2), long, w * this.any(0.7, 1.2), this.any(...bend), pairs, c.map((v) => v * t), { sun: 0.25 + 0.75 * s * step(0, 0.5, (long * Math.sin(e)) / tall), sky: 0.45 + 0.4 * s })
    }
  }
  tops(n, spread, low, high) { return Array.from({ length: n }, (_, i) => { const a = i * 2.39996 + this.normal(0.5), d = Math.sqrt(this.r()) * spread, o = ring(a); return { foot: [o[0] * d * 0.45, o[1] * d * 0.45, 0], top: [o[0] * d, o[1] * d, this.any(low, high)], way: unit([o[0] * (d / spread) * 0.6 + this.normal(0.22), o[1] * (d / spread) * 0.6 + this.normal(0.22), 1]) } }) }
  stem(a, b, w, c = [0.05, 0.09, 0.03]) { this.blade(a, plus(b, a, -1), [this.normal(), this.normal() - 1, 0.2], Math.hypot(...plus(b, a, -1)), w, 0, 1, c, { sun: 0.4, sky: 0.5, wide: 0.1 }) }
  /** An open flower. fine 2: petals with a shape, 1: a star of plain triangles, 0: a patch of colour. */
  head(p, axis, rad, petals, fine, { cup = 0.3, wide = 0.95, eye = [0.55, 0.36, 0.03], throat = 0.62, round = 0 } = {}) {
    const x = unit(cross(axis, [this.normal(), this.normal(), this.normal()])), y = cross(axis, x), t = this.any(0.78, 1.1), f = this.any(0, TAU)
    if (!fine) { const s = rad * 1.25, k = [1, 1, 1].map((v) => v * t * 0.92), i = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b]) => this.dot(plus(plus(p, x, a * s), y, b * s), axis, k, 1, 1, 1)); this.index.push(i[0], i[1], i[2], i[0], i[2], i[3]); return }
    for (let i = 0; i < petals; i++) {
      const a = f + (i * TAU) / petals, o = plus(x.map((v) => v * Math.cos(a)), y, Math.sin(a)), k = t * this.any(0.85, 1.1), w = (rad * wide * TAU) / petals
      if (fine > 1) this.blade(p, plus(o, axis, cup), plus(axis, o, -cup), rad * 1.06, w * 1.2, 0.6 + 0.4 * round, 2 + round, [k, k, k], { petal: 1, foot: throat, fold: 0.16 })
      else this.blade(p, plus(o, axis, cup * 0.7), plus(axis, o, -cup), rad, w * 1.1, 0, 1, [k, k, k], { petal: 1, foot: throat, wide: 0.72, fold: 0.1 })
    }
    if (eye) this.index.push(...[0, 2.1, 4.2].map((a) => this.dot(plus(plus(p, axis, rad * 0.2), plus(x.map((v) => v * Math.cos(a)), y, Math.sin(a)), rad * 0.26), axis, eye, 0, 1, 1)))
  }
}

// One plant of each kind, drawn for a place near us (2), in the middle (1) and far away (0). Fewer leaves are wider ones.
const GROW = {
  star(b, f) { b.rosette([4, 8, 26][f], 0.32, [0.15, 0.11, 0.075][f], { base: 0.04, lift: [0.5, 1.4], bend: [0.4, 1.4], spread: 0.22, pairs: f + 1 >> 1 || 1 }); for (const { foot, top, way } of b.tops([10, 9, 8][f], 0.38, 0.42, 0.78)) { if (f) b.stem(foot, top, 0.012); b.head(top, way, b.any(0.055, 0.082), [0, 6, 8][f], f, { cup: 0.25, eye: f ? undefined : null }) } },
  spike(b, f, v) {
    b.rosette([4, 6, 22][f], 0.36, [0.17, 0.13, 0.09][f], { base: 0.05, lift: [0.4, 1.3], spread: 0.16, pairs: f ? 2 : 1 })
    for (const { foot, top } of b.tops([5, 5, 5][f] - v, 0.34, v ? 0.85 : 0.6, v ? 1.6 : 1.1)) {
      const go = plus(top, foot, -1), m = [0, 18, 92][f], from0 = plus(foot, go, v ? 0.52 : 0.38); if (f) { b.stem(foot, top, 0.014); for (let i = 0; i < 2; i++) b.blade(from0, go, ring(0.4 + i * 1.57), Math.hypot(...plus(top, from0, -1)) * 1.04, 0.058, 0, 1, [0.32, 0.32, 0.32], { petal: 1, foot: 0.7, wide: 0.22, fold: 0 }) }
      if (!f) { const from = plus(foot, go, 0.42); b.blade(from, go, [0.2, -1, 0.3], Math.hypot(...go) * 0.6, 0.10, 0, 1, [0.85, 0.85, 0.85], { petal: 1, wide: 0.3 }); continue }
      for (let i = 0; i < m; i++) { const s = lerp(v ? 0.56 : 0.42, 1, i / (m - 1)), o = ring(i * 2.39996 + b.normal(0.2)), k = (Math.sin(Math.PI * Math.min(1, 1.06 - s) ** 0.6) * 0.045 + 0.012) * (f > 1 ? 0.95 : 1.6), t = b.any(0.55, 1.2); b.blade(plus(foot, go, s), plus(o, UP, 0.25), plus(UP, o, -0.3), k * 1.35, k * 0.95, 0.9, 1, [t, t, t], { petal: 1, foot: 0.35 }) }      // many small bells, dark where they meet the stem
    }
  },
  cushion(b, f, v) {
    const n = [6, 14, 64][f], m = [14, 16, 24][f], high = (x, y) => 0.20 + 0.16 * noise(x * 4 + 9 * v, y * 4, 625) - 0.35 * (x * x + y * y)
    for (let i = 0; i < n; i++) { const a = b.any(0, TAU), d = Math.sqrt(b.r()) * 0.58, o = ring(a), x = o[0] * d, y = o[1] * d, t = b.any(0.7, 1.35), k = [2.1, 1.6, 1.25][f]; b.blade([x, y, high(x, y) - 0.05], [o[0] + b.normal(0.6), o[1] + b.normal(0.6), 0.5 + b.normal(0.4)], plus(UP, o, 0.3), 0.17 * k, 0.075 * k, 0.8, f > 1 ? 2 : 1, [0.045 * t, 0.1 * t, 0.022 * t], { sun: b.any(0.3, 1), sky: 0.8 }) }
    for (let i = 0; i < m; i++) { const a = b.any(0, TAU), d = Math.sqrt(b.r()) * 0.58, o = ring(a), x = o[0] * d, y = o[1] * d; b.head([x, y, high(x, y) + b.any(0.02, 0.11)], unit([o[0] * 0.4 + b.normal(0.3), o[1] * 0.4 + b.normal(0.3), 1]), b.any(0.030, 0.054) * [1.1, 1.15, 1.1][f], 5, Math.min(f, 1), { cup: 0.08, wide: 1, eye: f > 1 ? undefined : null }) }
  },
  bract(b, f) {
    b.rosette([3, 5, 9][f], 0.60, [0.22, 0.18, 0.14][f], { base: 0.10, lift: [0.8, 1.4], bend: [0.5, 1.2], spread: 0.14, c: [0.045, 0.105, 0.020], pairs: f ? 2 : 1, tall: 1 })
    for (const { foot, top } of b.tops([5, 6, 6][f], 0.30, 0.85, 1.45)) {
      const go = unit(plus(top, foot, -1)), long = b.any(0.22, 0.34), a0 = b.any(0, TAU), m = [1, 9, 18][f]; if (f) b.stem(foot, top, 0.02, [0.08, 0.10, 0.03])
      if (f) for (let i = 0; i < 2; i++) { const o = ring(a0 + 0.8 + i * 1.57); b.blade(top, go, o, long * 1.08, 0.075, 0, 1, [0.62, 0.62, 0.62], { petal: 1, foot: 0.45, wide: 0.28, fold: 0 }) }
      for (let i = 0; i < [0, 2, 5][f]; i++) { const o = ring(a0 + i * Math.PI); b.blade(plus(foot, plus(top, foot, -1), lerp(0.2, 0.8, i / [1, 1, 4][f])), plus(o, UP, 0.8), plus(UP, o, -0.6), 0.32, 0.085, 1.2, 1, [0.046, 0.104, 0.022], { sun: b.any(0.3, 1), sky: 0.7 }) }
      for (let i = 0; i < m; i++) { const s = m > 1 ? i / (m - 1) : 0, o = ring(i * 2.4 + a0), t = b.any(0.75, 1.15); if (!f) b.blade(top, plus(go, o, 0.12), o, long * 1.2, 0.085, 0, 1, [0.8, 0.8, 0.8], { petal: 1, wide: 0.3 }); else { const k = f > 1 ? 1.05 : 1.25; b.blade(plus(top, go, s * long * 0.94), plus(o.map((q) => q * (1.05 - 0.75 * s)), UP, 0.75), plus(UP, o, -0.7), 0.085 * (1.1 - 0.55 * s) * k, 0.046 * (1.1 - 0.45 * s) * k, -0.5, 1, [t, t, t], { petal: 1, foot: 0.42 }) } }
    }
  },
  lily(b, f) { b.rosette([4, 7, 22][f], 0.48, [0.12, 0.09, 0.07][f], { base: 0.03, lift: [0.7, 1.4], bend: [0.5, 1.6], spread: 0.12, pairs: f ? 2 : 1 }); for (const { foot, top, way } of b.tops([6, 7, 8][f], 0.30, 0.50, 0.85)) { if (f) b.stem(foot, top, 0.014); b.head(top, unit([way[0] + b.normal(0.4), way[1] + b.normal(0.4), way[2]]), b.any(0.058, 0.088), 6, f, { cup: 0.6, wide: 1.0, eye: f > 1 ? undefined : null, throat: 0.5, round: 1 }) } },
  cloud(b, f) {
    b.rosette([4, 6, 24][f], 0.34, [0.14, 0.11, 0.07][f], { base: 0.04, lift: [0.5, 1.4], spread: 0.18, pairs: f ? 2 : 1 })
    for (const { foot, top, way } of b.tops([22, 10, 10][f], [0.42, 0.36, 0.34][f], 0.45, 0.85)) {
      if (f) b.stem(foot, top, 0.012); if (!f) { b.head(top, way, b.any(0.030, 0.052), 0, 0); continue }
      const m = [0, 7, 12][f], x = unit(cross(way, [b.normal(), b.normal(), b.normal()])), y = cross(way, x), R = b.any(0.075, 0.115), k = f > 1 ? 0.046 : 0.062
      for (let i = 0; i < m; i++) { const d = Math.sqrt((i + 0.5) / m) * R, a = i * 2.4, t = b.any(0.75, 1.15), o = plus(x.map((v) => v * Math.cos(a)), y, Math.sin(a)); b.blade(plus(plus(top, o, d - k / 2), way, -d * d * 2.2), plus(o, way, 0.1), plus(way, [b.normal(0.3), b.normal(0.3), 0]), k, k * 0.95, 0, 1, [t, t, t], { petal: 1, foot: 0.9, wide: 0.5 }) }
    }
  },
  broad(b, f) { b.rosette([6, 10, 18][f], 0.48, [0.24, 0.21, 0.17][f], { base: 0.04, lift: [0.5, 1.35], bend: [0.6, 1.7], spread: 0.16, c: [0.040, 0.098, 0.020], pairs: [1, 2, 3][f] }) },
  fern(b, f) {
    for (let i = 0; i < [7, 6, 8][f]; i++) {
      const o = ring(i * 2.39996 + b.normal(0.3)), t = b.any(0.7, 1.35), c = [0.050 * t, 0.112 * t, 0.022 * t]; if (!f) { b.blade([0, 0, 0.05], plus(o, UP, 0.9), plus(UP, o, -0.5), 0.72, 0.2, 1.5, 1, c, { sun: b.any(0.3, 1), sky: 0.8 }); continue }
      const m = f > 1 ? 9 : 5; for (let k = 0; k < m; k++) { const s = lerp(0.15, 0.97, k / (m - 1)), p = plus(o.map((v) => v * s * 0.62), UP, Math.sin(s * 2.3) * 0.42), way = unit(plus(o, UP, Math.cos(s * 2.3) * 1.5)), side = cross(way, UP), l = (0.17 * Math.sin(Math.PI * s ** 0.7) + 0.04) * 1.15; for (const g of [1, -1]) b.blade(p, plus(way.map((v) => v * 0.5), side, g), plus(UP, o, -0.2), l, f > 1 ? 0.085 : 0.14, 0.5, 1, c, { sun: b.any(0.4, 1), sky: 0.85 }) }
    }
  },
  grass(b, f) { b.rosette([9, 18, 34][f], 0.62, [0.045, 0.034, 0.024][f], { lift: [0.8, 1.5], bend: [0.3, 1.7], spread: 0.16, c: [0.062, 0.110, 0.026], pairs: [1, 1, 2][f] }) },
  seed(b, f) {
    b.rosette([7, 14, 26][f], 0.95, [0.045, 0.032, 0.022][f], { lift: [0.9, 1.5], bend: [0.6, 2], spread: 0.18, c: [0.060, 0.112, 0.028], pairs: [1, 1, 2][f], tall: 0.9 })
    for (let i = 0; i < [0, 5, 9][f]; i++) { const o = ring(i * 2.4), h = b.any(0.85, 1.35), p = [o[0] * 0.2, o[1] * 0.2, h * 0.8]; b.stem(plus(o.map((v) => v * 0.05), UP, 0), p, 0.008, [0.075, 0.105, 0.035]); b.blade(p, plus(UP, o, 0.9), plus(UP, o, -0.9), 0.3, 0.03, 1.4, 1, [0.17, 0.135, 0.070], { sun: 1, sky: 1 }) }
  },
  arum(b, f) { for (let i = 0; i < [5, 7, 9][f]; i++) { const o = ring(i * 2.4 + b.normal(0.3)), e = b.any(0.65, 1.3), tip = plus(o.map((v) => v * 0.42 * Math.cos(e)), UP, b.any(0.55, 0.95) * Math.sin(e)), t = b.any(0.7, 1.3); if (f) b.stem(o.map((v) => v * 0.05), tip, 0.024, [0.07, 0.12, 0.04]); b.blade(tip, plus(o.map((v) => v * 0.9), UP, b.any(-0.5, 0.1)), plus(UP, o, 0.3), b.any(0.42, 0.66), b.any(0.27, 0.38), b.any(0.4, 1), [1, 2, 3][f], [0.040 * t, 0.096 * t, 0.024 * t], { sun: b.any(0.3, 1), sky: 0.9 }) } },
}
const LEAFY = ['broad', 'fern', 'grass', 'seed', 'arum']

/** A piece of the forest's edge: twigs at every height of an uneven front, broad leaves below, red heads at the ends of some twigs, dark behind. The sun stands behind it, so its roof shines and its front is dark. */
function thicket(seed, twigs, per, tufts) {
  const b = new Bunch(seed), wide = 9, tall = 7, deep = 3.2, grown = Math.sqrt(2600 / (twigs * per))
  const roof = (x) => tall * clamp(0.60 + 0.42 * noise(x / 2, 0, seed) + 0.20 * noise(x / 0.7, 0, seed + 1), 0.22, 1.25) * (1 - 0.6 * Math.abs((2 * x) / wide) ** 2.5), face = (x, u) => -deep * (0.62 + 0.42 * noise(x / 1.7, (u * tall) / 1.5, seed + 2)) * Math.sqrt(clamp(1 - u * u, 0.03, 1))
  for (let i = 0; i < twigs; i++) {
    const x = b.any(-0.5, 0.5) * wide, u = b.r() ** 0.72, h = roof(x), kind = clamp(Math.floor(clamp(0.5 + 0.62 * noise(x / 2.4 + 5, (u * tall) / 2.2, seed + 3), 0, 0.999) * 4 + b.normal(0.25)), 0, 3), size = [0.17, 0.27, 0.36, 0.23][kind] * grown, tone = [[1.25, 1.12, 0.75], [0.85, 0.95, 1], [0.72, 0.88, 0.95], [1.55, 1.30, 0.70]][kind]
    const way = unit([b.normal(0.75) + (1.2 * x) / wide, -0.62 - 0.5 * b.r() + 0.9 * u ** 3, b.any(-0.25, 0.85) + 0.9 * u ** 3]), long = b.any(0.7, 1.7) * (1 + 0.5 * (u > 0.9 ? 1 : 0)), side = unit(cross(way, plus(UP, [b.normal(0.4), b.normal(0.4), 0]))), from = [x, face(x, u) + 1.1 * b.r() ** 2, h * u]
    const lit = step(0.62, 1.02, u + 0.16 * noise(x / 1.1, u * 5, seed + 5) + 0.05), t = b.any(0.75, 1.25)
    for (let k = 0; k < per; k++) {
      const s = (k + 0.7) / (per - 0.3), g = k === per - 1 ? 0 : k & 1 ? -1 : 1, p = plus(plus(from, way, long * s), UP, -0.4 * long * s * s), l = size * b.any(0.72, 1.28), a = unit(plus(plus(side.map((v) => v * g), way, 0.62), [b.normal(0.2), b.normal(0.2), b.normal(0.2) - 0.22]))
      const z = clamp(p[2] / Math.max(h, 0.5) + 0.1, 0, 1.2), up = unit(plus(cross(side, way), [b.normal(0.32), b.normal(0.32), b.normal(0.32)])), n = t * b.any(0.75, 1.25) * lerp(0.8, 1.2, s)
      b.twig(p, a, up, l * 1.25, tone.map((v) => v * n), clamp(lit * b.any(0.2, 1) + 0.12 * b.r() ** 2, 0, 1), lerp(0.30, 1, step(0.1, 1, z)) * b.any(0.7, 1.1))
    }
    if (i < tufts && u > 0.15) { const p = plus(from, way, long * 1.05), q = 0.75 * grown; for (let k = 0; k < 6; k++) { const t = b.any(0.6, 1.15); b.bit(p, unit([b.normal(), b.normal() - 0.5, b.normal() + 0.4]), unit([b.normal(0.6), -0.6, 0.8]), b.any(0.13, 0.25) * q, 0.13 * q, [t, t, t], clamp(0.8 * lit + 0.15), 0.8) } }
  }
  for (let i = 0; i < 6; i++) { const a = b.normal(1), e = b.any(0.6, 1.3), o = [Math.sin(a), -Math.cos(a), 0], l = b.any(1.1, 2.4), t = b.any(0.65, 1.15); b.blade([b.any(-0.42, 0.42) * wide, -deep * 0.55, b.any(0, 1)], plus(o.map((v) => v * Math.cos(e)), UP, Math.sin(e)), plus(UP, o, -0.5), l, l * 0.25, b.any(1, 2.2), 4, [1.10 * t, 1.12 * t, 0.85 * t], { sun: 0.3 * b.r(), sky: 0.6 }) }
  // the dark inside: a lump that nobody sees, only its blackness between the leaves
  const m = 7, core = []; for (let j = 0; j < 4; j++) for (let k = 0; k < m; k++) { const e = lerp(-0.25, 1.35, j / 3), a = (k / m) * TAU, o = [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)], x = o[0] * wide * 0.40; core.push(b.dot([x, o[1] * deep * 0.34 + 0.35, Math.max(0, o[2]) * roof(x) * 0.78], o, [0.45, 0.60, 0.40], 0, 0.02, 0.34)) }
  for (let j = 0; j < 3; j++) for (let k = 0; k < m; k++) { const a = core[j * m + k], c = core[j * m + ((k + 1) % m)], d = core[(j + 1) * m + k], e = core[(j + 1) * m + ((k + 1) % m)]; b.index.push(a, c, d, d, c, e) }
  return b
}

/** The outermost corners of many points, looked for in 26 directions: enough to tell whether any of them is in view. */
function hull(at) {
  const ways = []; for (let i = 0; i < 27; i++) if (i !== 13) ways.push([(i % 3) - 1, (Math.floor(i / 3) % 3) - 1, Math.floor(i / 9) - 1])
  return ways.map(([a, b, c]) => { let best = -Infinity, k = 0; for (let i = 0; i < at.length; i += 3) { const d = at[i] * a + at[i + 1] * b + at[i + 2] * c; if (d > best) { best = d; k = i } } return new THREE.Vector3(at[k], at[k + 1], at[k + 2]) })
}

/** Many plants in one thing to draw. */
class Bed {
  constructor() { this.bits = []; this.dots = 0; this.corners = 0 }
  /** kit: a Bunch. at in metres, yaw, size [x, y, z], tint for its leaves, bloom for its petals, sun: how much the place gets, lean: how it leans. */
  put(kit, at, yaw, size, tint, bloom, sun, sway, lean = [0, 0], shine = 1) { this.bits.push([kit, at, yaw, size, tint, bloom, sun, sway, lean, shine]); this.dots += kit.n; this.corners += kit.index.length }
  mesh(material) {
    const at = new Float32Array(this.dots * 3), out = new Int8Array(this.dots * 4), tone = new Uint8Array(this.dots * 4), lit = new Uint8Array(this.dots * 4), card = new Int8Array(this.dots * 4), index = new Uint32Array(this.corners), root = (v) => Math.min(255, Math.sqrt(Math.max(0, v)) * 255); let n = 0, m = 0
    for (const [kit, [X, Y, Z], yaw, [sx, sy, sz], tint, bloom, sun, sway, [lx, ly], shine] of this.bits) {
      const c = Math.cos(yaw), s = Math.sin(yaw), phase = hash(Math.round(X * 90), Math.round(Y * 90), 3) * 255
      for (let i = 0; i < kit.n; i++) {
        const x = kit.at[i * 3] * sx, y = kit.at[i * 3 + 1] * sy, z = kit.at[i * 3 + 2] * sz, u = kit.out[i * 3], v = kit.out[i * 3 + 1], w = kit.out[i * 3 + 2], j = n + i, petal = kit.tone[i * 4 + 3], k = petal ? bloom : tint
        at[j * 3] = EYE[0] + CM * (X + x * c - y * s + z * lx); at[j * 3 + 1] = EYE[1] + CM * (Z + z); at[j * 3 + 2] = EYE[2] - CM * (Y + x * s + y * c + z * ly - AHEAD)
        out[j * 4] = (u * c - v * s) * 126; out[j * 4 + 1] = w * 126; out[j * 4 + 2] = -(u * s + v * c) * 126; out[j * 4 + 3] = clamp(z * sway, 0, 1) * 126
        for (let q = 0; q < 3; q++) tone[j * 4 + q] = root(kit.tone[i * 4 + q] * k[q]); tone[j * 4 + 3] = petal * 255
        lit[j * 4] = clamp((kit.lit[i * 2] * sun) / 2) * 255; lit[j * 4 + 1] = clamp(kit.lit[i * 2 + 1]) * 255; lit[j * 4 + 2] = phase; lit[j * 4 + 3] = shine * 255; for (let q = 0; q < 3; q++) card[j * 4 + q] = kit.card[i * 3 + q] * 126
      }
      for (let i = 0; i < kit.index.length; i++) index[m + i] = n + kit.index[i]
      n += kit.n; m += kit.index.length
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.BufferAttribute(out, 4, true)); g.setAttribute('tone', new THREE.BufferAttribute(tone, 4, true)); g.setAttribute('lit', new THREE.BufferAttribute(lit, 4, true)); g.setAttribute('card', new THREE.BufferAttribute(card, 4, true)); g.setIndex(new THREE.BufferAttribute(index, 1)); g.computeBoundingBox()
    const mesh = new THREE.Mesh(g, material); mesh.matrixAutoUpdate = mesh.frustumCulled = false; mesh.userData.hull = hull(at); this.bits = []; return mesh
  }
}

// The film's light on the plants of its valley (_shade), for every corner instead of every point: these leaves are a few points large. Petals and leaves let the sun through.
const look = (shared, soft) => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, side: THREE.DoubleSide, alphaToCoverage: soft, defines: soft ? { SOFT: '' } : {}, uniforms: { uDoor: shared.uDoor, uWorld: shared.uWorld },
  vertexShader: /* glsl */ `${EXACT} uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform float uWorld, uDoor;
in vec3 position; in vec4 normal, tone, lit, card; out vec3 vColour, vCard; out float vPetal;
const vec3 SUN = vec3(${SUN.join(', ')}), LOW = vec3(0.10, 0.12, 0.05), SKY = vec3(0.34, 0.42, 0.46), E = 2.2282 * vec3(1.0, 0.80, 0.54);
${backdrop}
void main() {
  vec3 p = position; float f = lit.z * 6.283 + p.x * 0.03; p.xz += normal.w * vec2(sin(1.7 * uWorld + f) + 0.3 * sin(5.3 * uWorld + 2.0 * f), 0.6 * cos(1.3 * uWorld + 1.7 * f)); p.y -= (1.0 - uDoor) * 60.0 * smoothstep(-1030.0, -960.0, p.z);      // what lies under us comes up as the last leaves open
  vec3 v = normalize(cameraPosition - p), n = normalize(normal.xyz); if (dot(n, v) < 0.0) n = -n;
  vec3 refl = tone.rgb * tone.rgb, trans = refl * mix(vec3(1.42, 1.16, 0.55), vec3(1.05), tone.a); float d = dot(n, SUN), glint = pow(abs(dot(n, normalize(v + SUN))), 34.0) * 0.16 * lit.w * (1.0 - 0.75 * tone.a), edge = pow(1.0 - abs(dot(n, v)), 4.0);
  vColour = (refl * (max(d, 0.0) * 0.88 + 0.12) + trans * (max(-d, 0.0) * 0.88 + 0.12) + glint) * E * lit.x * 2.0 + (refl + 0.35 * trans) * mix(LOW, SKY, n.y * 0.5 + 0.5) * lit.y + SKY * edge * lit.y * 0.08;
  vCard = card.xyz; vPetal = tone.a; vColour = mix(behind(-v), vColour, uDoor); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
  fragmentShader: /* glsl */ `${EXACT} in vec3 vColour, vCard; in float vPetal; out vec4 colour;
void main() {
  float on = 1.0, tone = 1.0;
  if (vCard.z > 0.05) {      // a twig: leaves in five pairs and one at its end, each with a tone of its own
    float x = abs(vCard.x), side = step(0.0, vCard.x), v = (vCard.y - 0.40 * x) * 5.0, g = length(vec2(dFdx(v), dFdy(v))) + 1e-4, c = v + 0.5 * side, row = floor(c), foot = (row + 0.5 - 0.5 * side) / 5.0;
    float t = x / clamp((1.0 - foot) / 1.0, 0.12, 0.96), own = fract(sin(dot(vec3(row, side, vCard.z), vec3(12.99, 78.23, 37.72))) * 4375.85); c = fract(c) - 0.5;
    float leaf = 1.22 * sqrt(t) * (1.0 - t) - abs(c), e = (vCard.y - 0.74) / 0.26, end = e > 0.0 && e < 1.0 ? (0.62 * sqrt(e) * (1.0 - e) - x) * 2.4 : -1.0;
    on = clamp(max(leaf, end) / g + 0.5, 0.0, 1.0); tone = mix(0.62 + 0.80 * own, 1.0, smoothstep(0.4, 1.4, g)) * (1.0 + 0.16 * sign(c) * smoothstep(0.5, 0.1, g)) * (1.0 + 0.35 * smoothstep(0.09, 0.02, abs(c)) * smoothstep(0.14, 0.05, g));
  } else if (vCard.z < -0.05) {      // a single leaf or petal: the strip's corners make way for a round outline, and close up it has a middle rib with veins beside it
    float x = abs(vCard.x), v = clamp(vCard.y, 0.0, 1.0), w = -vCard.z, wide = w > 0.98 ? sin(3.1416 * pow(v, 0.75)) / 1.18 : pow(pow(max(v / w, 1e-3), -3.0) + pow(max((1.0 - v) / (1.0 - w), 1e-3), -3.0), -0.3333), d = wide - x;
    float g = length(vec2(dFdx(d), dFdy(d))) + 1e-4, near = smoothstep(0.12, 0.03, g), veins = sin((v - 0.45 * x) * mix(46.0, 62.0, vPetal));
    on = mix(clamp(d / g + 0.5, 0.0, 1.0), 1.0, smoothstep(0.6, 1.6, g));
    tone = 1.0 + near * mix(0.12 * sign(vCard.x) + 0.30 * smoothstep(0.10, 0.02, x) + 0.09 * veins * smoothstep(0.02, 0.2, x), 0.10 * smoothstep(0.35, 0.0, x) - 0.05 * veins - 0.12 * smoothstep(0.25, 0.0, d), vPetal);
  }
#ifdef SOFT
  if (on < 0.03) discard;
#else
  if (on < 0.5) discard;
#endif
  colour = vec4(vColour * tone, on);
}`,
})

/** detail: 1 as in the film, 0.5 for a phone. Returns the things to draw: what is near our feet, and the rest in slices, so that only what we look at is drawn. */
export function meadow(shared, detail = 1, soft = true) {
  const material = look(shared, soft), small = detail < 0.7; let r = seeded(5); const normal = (s) => s * 1.732 * (r() + r() + r() + r() - 2), gumbel = (s) => -s * Math.log(-Math.log(clamp(r(), 1e-6, 1 - 1e-6)))
  const kits = Object.fromEntries(Object.keys(GROW).map((k, i) => [k, [0, 1].map((v) => [0, 1, 2].map((f) => { const b = new Bunch(600 + 10 * i + v, f > 0); GROW[k](b, f, v); return b }))]))
  const beds = new Map(), bed = (x, y) => { const d = Math.hypot(x, y), far = d > 15, a = Math.atan2(x, y), k = d < 5.5 ? Math.floor((a + 5.5) / (TAU / 4)) % 4 : (far ? 20 : 10) + clamp(Math.floor((a + (far ? 0.9 : Math.PI)) / (far ? 0.6 : 0.9)), 0, far ? 2 : 6); if (!beds.has(k)) beds.set(k, new Bed()); return beds.get(k) }      // slices: one for each stretch of the view
  for (const [d0, d1, gap] of [[0, 5.5, 0.47], [5.5, 9, 0.40], [9, 16, 0.42], [16, 38, 0.56]]) {
    const g = gap * (small ? 1.4 : 1), m = Math.ceil(d1 / g)
    for (let i = -m; i <= m; i++) for (let j = -Math.min(m, Math.ceil(5 / g)); j <= m; j++) {
      const x = (i + r() - 0.5) * g, y = (j + r() - 0.5) * g, d = Math.hypot(x, y); if (d < d0 || d >= d1 || y < -4.6 || (y < -0.5 && r() < 0.45)) continue
      const open = y < 1 ? 1 - step(8, 10, Math.abs(x)) : inside(x, y); if (open < 0.02 + 0.5 * r()) continue
      const band = bands(x, y), rich = band + 0.55 * noise(x / 3.4 + 60, y / 7.5, 770) + 0.35 * noise(x / 1.3, y / 2.6, 771), leafy = y < -1.6 || r() > 0.09 + 0.74 * step(-0.5, 0.6, rich) + (d < 9 ? 0.12 : 0), far = d < (small ? 3.5 : 5.5) ? 2 : d < (small ? 9 : 13.5) ? 1 : 0
      let kind, bloom = [1, 1, 1], size
      if (leafy) {
        const a = noise(x / 2.8 + 11, y / 5, 780), b = noise(x / 1.9, y / 3.6, 781), f = [a - 0.4 * b + 0.20, -0.6 * a + b + 0.25, -0.2 * a + 0.2 * b + 0.10, 0.5 * a - 0.8 * b - 0.42, 0.9 * a + 0.3 * b - 0.22].map((v) => v + gumbel(0.22)); kind = LEAFY[f.indexOf(Math.max(...f))]; size = 1.1
      } else {
        const f = KINDS.map((k, i) => noise(x / 2.6 + 17 * i, y / 6.8, 700 + i) + 0.4 * noise(x + 9 * i, y / 2.2, 720 + i) + k.more + gumbel(0.13)), i = f.indexOf(Math.max(...f)), k = KINDS[i], t = lerp(0.5, 0.92, r()); kind = k.name; size = k.size
        bloom = k.colours[clamp(Math.floor((noise(x / 3.6 + 31 * i, y / 8, 740 + i) * 0.62 + 0.42) * 3.99 + normal(0.3)), 0, 3)].map((v) => v * t)
      }
      size *= Math.exp(normal(0.22)) * along(d, [3, 12, 60], [0.82, 1, 1.3]) * (small ? 1.12 : 1); const t = lerp(0.65, 1.3, r()), s = d < 5 ? Math.min(size, 0.8) : size
      bed(x, y).put(kits[kind][r() < 0.5 ? 0 : 1][far], [x, y, ground(x, y) - 0.03], r() * TAU, [s, s, s], [t * lerp(0.85, 1.45, r()), t, t * lerp(0.7, 1.2, r())], bloom, 0.13 + 1.35 * step(-0.3, 0.45, band), 0.5, [normal(0.16), normal(0.16)])
    }
  }
  // what stands foremost in the film's own picture of the valley: degrees right, metres away, how many, how wide the group
  for (const [kind, colour, a, d, n, wide, tall] of [['spike', 'violet', -9.6, 5.6, 2, 0.10, 1.15], ['spike', 'violet', -12.2, 5.8, 1, 0.1, 0.95], ['lily', 'yellow', 14, 7.0, 3, 0.30, 1.3], ['lily', 'yellow', 17.5, 7.7, 5, 0.45, 1.3], ['lily', 'yellow', 21, 8.4, 3, 0.4, 1.3], ['spike', 'magenta', 17.3, 6.3, 2, 0.12, 0.95], ['cloud', 'violet', 23.5, 8.8, 4, 0.4, 1.2], ['cloud', 'magenta', -5.2, 9.0, 4, 0.5, 1.25], ['cloud', 'magenta', -6, 7.7, 6, 0.42, 1.25], ['star', 'pink', -13.5, 7.5, 4, 0.36, 1.3], ['star', 'pink', -10, 7.0, 3, 0.26, 1.3], ['cushion', 'coral', -8, 11, 5, 0.9, 1.3],
    ['bract', 'red', 2, 7.6, 2, 0.26, 0.85], ['bract', 'red', 4.8, 7.3, 2, 0.26, 0.8], ['bract', 'red', 9.8, 8.3, 5, 0.36, 1.0], ['bract', 'red', 13, 9.2, 3, 0.4, 1.0], ['bract', 'red', 19, 12.5, 4, 0.9, 1.1], ['bract', 'red', 26.5, 9.0, 3, 0.6, 0.75]]) for (let i = 0; i < n; i++) {
    const x = Math.sin((a * Math.PI) / 180) * d + normal(wide), y = Math.cos((a * Math.PI) / 180) * d + normal(wide * 0.8), t = colour === 'red' ? lerp(0.22, 0.85, r()) : lerp(0.5, 0.8, r()), s = tall * lerp(0.88, 1.12, r()); bed(x, y).put(kits[kind][kind === 'spike' ? 1 : i & 1][small ? 1 : 2], [x, y, ground(x, y) - 0.03], r() * TAU, [s, s, s], [1, 1, 1], BLOOM[colour === 'red' && i % 3 === 1 ? 'coral' : colour].map((v) => v * t), lerp(0.55, 1.05, r()), 0.5, [normal(0.07), normal(0.07)])
  }
  for (const [x, y, s] of [[-9, 15, 2.2], [7.5, 21, 2.6], [-3, 24, 2.2], [12, 14, 2.4], [3.5, 29, 2.8], [2.6, 7.4, 1.5], [6.8, 8.6, 1.7], [-5.6, 9.2, 1.6]]) for (let i = 0; i < 3; i++) { const X = x + normal(0.5) * s, Y = y + normal(0.5) * s, t = lerp(0.8, 1.3, r()); bed(X, Y).put(kits[i ? 'broad' : 'arum'][i & 1][2], [X, Y, ground(X, Y) - 0.05], r() * TAU, [s * 0.8, s * 0.8, s], [t, t, t], [1, 1, 1], lerp(0.5, 1.2, r()), 0.3) }      // stools of broad leaves
  r = seeded(3)      // of eight ways they can grow the one that is most like the film: dark in the middle, golden to the right, red heads at the left
  // the bushes round it: low where the valley opens, so that its picture begins behind their tops, high walls at both sides
  const bush = [0, 1, 2, 3, 4].map((i) => [[170, 80, 0], [170, 80, 40], [330, 120, 60]].map(([a, b, c]) => thicket(31 + 7 * i, small ? b : a, 5, small ? c >> 1 : c)))
  const plant = (x, y, top, near) => {
    const z = ground(x, y) - 0.25, i = Math.floor(r() * 5), s = clamp((top - z) / 6.2, 0.16, 1.25), face = Math.atan2(x, y) + normal(0.35), g = GREENS[Math.floor(r() ** 1.3 * 7)], k = Math.exp(0.1 + normal(0.26)), red = r()
    bed(x, y).put(bush[i][near ? 2 : r() < 0.62 ? 1 : 0], [x, y, z], -face, [s * lerp(0.85, 1.25, r()) * 1.1, s, s], g.map((v) => v * k), BLOOM[red < 0.46 ? 'red' : red < 0.66 ? 'coral' : red < 0.84 ? 'pink' : red < 0.92 ? 'orange' : 'magenta'].map((v) => v * 0.85), lerp(0.4, 1.15, r()), 0.06)
  }
  for (let a = -44; a <= 44; a += small ? 4.4 : 3.4) for (const row of [0, 1]) {
    const w = ((a + normal(0.9) + row * 1.5) * Math.PI) / 180; let d = 9; while (d < 40 && inside(Math.sin(w) * d, Math.cos(w) * d) > (row ? 0.05 : 0.45)) d += 0.4
    d += row ? lerp(1.2, 3.4, r()) : 0.4; const e = row ? along(a, [-44, -38, -33, -28, 28, 33, 38, 44], [9, 4, 0, -5.6, -5.6, 0, 4, 9]) + 1.3 * noise(a / 5, 2, 90) : along(a, [-44, -34, -28, 28, 34, 44], [1, -4, -8.6, -8.6, -4, 1]) + 1.2 * noise(a / 4, 7, 91); plant(Math.sin(w) * d, Math.cos(w) * d, Math.tan((e * Math.PI) / 180) * d, d < 14)
  }
  for (const s of [-1, 1]) for (let y = -4.5; y < 10; y += small ? 2.4 : 1.9) for (const row of [0, 1]) { const x = s * (lerp(8.6, 9.8, r()) + row * 2.6 + 0.10 * Math.max(0, y)); plant(x, y + normal(0.4), row ? lerp(2.4, 4.6, r()) : lerp(0.2, 1.8, r()), !row) }
  // low leaves over the soil between them, whole twigs that lie on the ground
  const cover = [0, 1, 2].map((i) => { const b = new Bunch(71 + i); for (let k = 0; k < 18; k++) { const a = b.any(0, TAU), d = Math.sqrt(b.r()) * 0.6, c = a + b.normal(0.9), e = b.any(0.05, 0.6), t = b.any(0.55, 1.3); b.twig([Math.cos(a) * d, Math.sin(a) * d, b.any(0.02, 0.15)], [Math.cos(c) * Math.cos(e), Math.sin(c) * Math.cos(e), Math.sin(e)], [b.normal(0.3), b.normal(0.3), 1], b.any(0.26, 0.44), [0.034 * t, 0.072 * t, 0.018 * t], b.any(0.1, 0.8), b.any(0.35, 0.75)) } return b })
  for (let g = small ? 1 : 0.78, i = -Math.ceil(13 / g); i <= 13 / g; i++) for (let j = -Math.ceil(5 / g); j <= 13 / g; j++) { const x = (i + r() * 0.8) * g, y = (j + r() * 0.8) * g; if (Math.hypot(x, y) > 13.5 || Math.abs(x) > 10 || y < -4.6) continue; const t = lerp(0.7, 1.3, r()); bed(x, y).put(cover[Math.floor(r() * 3)], [x, y, ground(x, y)], r() * TAU, [1, 1, 1], [t * lerp(0.9, 1.4, r()), t, t], [1, 1, 1], 0.2 + 1.1 * step(-0.3, 0.45, bands(x, y)), 0.2, [0, 0], 0.3) }
  // the soil between the plants
  const rings = [0, 1.2, 2.4, 3.6, 5, 6.5, 8, 10, 12, 14, 16.5, 19, 22, 25, 28, 31, 34, 37, 41, 46], m = 56, soil = new Bunch(9)
  for (const d of rings) for (let k = 0; k < m; k++) { const a = (k / m) * TAU, x = Math.sin(a) * d, y = Math.max(Math.cos(a) * d, -7), h = 0.4, z = ground(x, y), t = 0.6 + 0.5 * noise(x / 1.3, y / 1.3, 88), g = step(-0.2, 0.5, noise(x / 2.7, y / 4, 89)); soil.dot([x, y, z], unit([ground(x - h, y) - ground(x + h, y), ground(x, y - h) - ground(x, y + h), 2 * h]), [lerp(0.016, 0.022, g) * t, lerp(0.024, 0.044, g) * t, lerp(0.010, 0.012, g) * t], 0, 0.2 + 0.5 * step(-0.3, 0.45, bands(x, y)), 0.35) }
  for (let j = 0; j + 1 < rings.length; j++) for (let k = 0; k < m; k++) { const a = j * m + k, b = j * m + ((k + 1) % m); soil.index.push(a, b, a + m, a + m, b, b + m) }
  const floor = new Bed(); floor.put(soil, [0, 0, 0], 0, [1, 1, 1], [1, 1, 1], [1, 1, 1], 1, 0, [0, 0], 0)
  return [...beds.values(), floor].map((b) => b.mesh(material))
}
