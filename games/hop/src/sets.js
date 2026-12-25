// The places of the show: the sports field in the morning, and the great hollow tree the school lives in, furnished as the wash room, the classroom, the principal's office and the stage.
import * as THREE from '../engine/three.js'
import { Build, KIND as K, ball, boards, box, cut, dome, drum, lathe, leaf, many, place as at, rgb, ring, seeded, sheet, single, star, tube } from '../engine/kit.js'
import { TAU, clamp, lerp } from '../engine/maths.js'
import { PAINTS as C, look } from './props.js'

const WOOD = { wall: '#B8733C', rib: '#9A5A2B', floor: '#D28A45', frame: '#B06B30', deep: '#7C4521' }
export const LIGHTS = {
  field: { sun: [0.46, 0.60, 0.62], sunRgb: [4.0, 3.2, 2.2], sky: [0.42, 0.58, 0.86], horizon: [0.50, 0.56, 0.52], floor: [0.36, 0.25, 0.14], fill: [0.22, 0.20, 0.18], haze: [0.42, 0.66, 0.92], thick: 0.0055, beams: 0.0008, exposure: 0.80, warmth: 0.15, reach: 24, fog: [0.030, 0.90], fogRgb: [0.50, 0.58, 0.60], air: 'field' },
  school: { sun: [0.30, 0.66, -0.69], sunRgb: [9.0, 6.8, 4.0], sky: [0.76, 0.62, 0.48], horizon: [0.62, 0.46, 0.33], floor: [0.52, 0.28, 0.13], fill: [1.6, 1.42, 1.2], haze: [0.9, 0.56, 0.28], thick: 0.0022, beams: 0.0052, exposure: 0.80, warmth: 0.1, reach: 19, fog: [0.022, 0.95], fogRgb: [0.50, 0.36, 0.20], air: 'school' },
  office: { sun: [0.42, 0.45, -0.79], sunRgb: [10.5, 5.6, 2.4], sky: [0.56, 0.44, 0.44], horizon: [0.52, 0.33, 0.24], floor: [0.44, 0.22, 0.11], fill: [1.6, 1.32, 1.12], haze: [0.9, 0.45, 0.2], thick: 0.003, beams: 0.0075, exposure: 0.82, warmth: 0.25, reach: 19, fog: [0.032, 0.80], fogRgb: [0.46, 0.27, 0.15], air: 'school' },
  stage: { sun: [0.25, 0.75, -0.61], sunRgb: [7.0, 5.2, 3.2], sky: [0.62, 0.45, 0.44], horizon: [0.58, 0.34, 0.27], floor: [0.46, 0.22, 0.14], fill: [1.7, 1.46, 1.26], haze: [0.9, 0.48, 0.34], thick: 0.0025, beams: 0.0065, exposure: 0.84, warmth: 0.1, reach: 19, fog: [0.045, 1.00], fogRgb: [0.48, 0.30, 0.26], air: 'stage' },
}

export class Set3D {
  constructor(level, path, shared, quality) {
    Object.assign(this, { level, path, shared, quality, scene: new THREE.Group(), solid: boards(shared), leaves: boards(shared, { many: true, sway: 0.035 }), hang: boards(shared, { sway: 0.03 }), lots: boards(shared, { many: true }), lot: seeded(level.id.length * 977 + 5), long: level.length + 34 })
    this.scene.add(dome(shared)); this.piece = 26
    if (level.set === 'field') this.field(); else this.school(level.room)
  }
  m(s, y = 0, z = 0, ...rest) { const [x, h, w] = this.path.spot(s, y, z), t = this.path.at(s)[3]; return [at(x, h, w, 0, t), at(0, 0, 0, ...rest)] }
  one(s, y, z, rx = 0, ry = 0, rz = 0, k = 1) { const [a, b] = this.m(s, y, z, rx, ry, rz, k); return a.multiply(b) }
  /** Work that is cut into pieces along the way, so that only what is in the picture is drawn. */
  along(write, { from = -30, to = this.long, piece = this.piece, casts = true, material = this.solid } = {}) { for (let s = from; s < to; s += piece) { const b = new Build(); write(b, s, Math.min(to, s + piece)); if (b.n) this.scene.add(b.mesh(material, casts)) } }
  /** A strip of floor. */
  strip(b, a, e, z0, z1, y, colour, kind, { step = 1.5, edge = 1, seed = 0 } = {}) {
    const n = Math.max(1, Math.ceil((e - a) / step)), rows = edge < 1 ? [z0, z0 + 0.03, z1 - 0.03, z1] : [z0, z1], pos = [], idx = [], g = new THREE.BufferGeometry(), w = rows.length
    for (let i = 0; i <= n; i++) for (const z of rows) pos.push(...this.path.spot(a + ((e - a) * i) / n, y, z)); for (let i = 0; i < n; i++) for (let k = 0; k < w - 1; k++) { const p = i * w + k; idx.push(p, p + 1, p + w, p + 1, p + w + 1, p + w) }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); let k = 0; b.put(g, new THREE.Matrix4(), colour, kind, { seed, dark: edge < 1 ? () => { const q = k++ % w; return q === 0 || q === w - 1 ? edge : 1 } : 1 })
  }
  scatter(geometry, material, spots, { casts = true, piece = 34 } = {}) { const by = new Map(); for (const q of spots) { const k = Math.floor(q.s / piece); if (!by.has(k)) by.set(k, []); by.get(k).push(q) } for (const list of by.values()) this.scene.add(many(geometry, material, list, casts)) }

  // ---------------------------------------------------------------- outside
  /** A tree: its trunk goes to b, its leaves to spots. */
  tree(b, spots, s, z, size, thick = 1) {
    const { lot } = this, root = this.one(s, 0, z, 0, lot() * TAU), high = 3.4 * size, top = [0.5 * (lot() - 0.5) * size, high, 0.3 * size], greens = [[0.36, 0.60, 0.20], [0.27, 0.50, 0.17], [0.50, 0.70, 0.22], [0.22, 0.42, 0.18]]
    b.put(tube([[0, -0.3, 0], [0.12, high * 0.3, 0.05], [-0.1, high * 0.65, 0], top], (t) => size * (0.55 - 0.30 * t + 0.45 * (1 - t) ** 8) * thick, 22, 14), root.clone(), WOOD.deep, K.bark, { vary: 0.12 }); for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; b.put(tube([[Math.cos(a) * 0.35 * size, 0.55 * size, Math.sin(a) * 0.35 * size], [Math.cos(a) * 0.75 * size, 0.18 * size, Math.sin(a) * 0.75 * size], [Math.cos(a) * 1.25 * size, -0.08, Math.sin(a) * 1.25 * size]], (t) => 0.2 * size * (1 - 0.75 * t), 9, 8), root.clone(), WOOD.deep, K.bark) }
    const clumps = 9; for (let i = 0; i < clumps; i++) {
      const a = i * 2.4 + lot(), far = i ? (0.9 + 0.9 * lot()) * size : 0, c = [top[0] + Math.cos(a) * far, high + (0.35 + 1.4 * lot()) * size * (i ? 0.7 : 1.4), top[2] + Math.sin(a) * far], r = (0.95 + 0.5 * lot()) * size; if (i && i < 5) b.put(tube([[top[0] * 0.8, high * 0.72, 0], [(c[0] + top[0]) / 2, (c[1] + high * 0.75) / 2, c[2] / 2], c], (t) => size * 0.15 * (1 - 0.6 * t), 8, 8), root.clone(), WOOD.deep, K.bark)
      const n = Math.round(this.quality.leaves * (z < -13 ? 62 : 130)); for (let k = 0; k < n; k++) { const y = 1 - 2 * ((k + 0.5) / n) * 0.86, h = Math.sqrt(1 - y * y), t = k * 2.39996, d = [Math.cos(t) * h, y, Math.sin(t) * h], q = 0.74 + 0.3 * lot(), g = greens[(i + (lot() < 0.25 ? 1 : 0)) % 4], bright = 0.78 + 0.5 * lot(), p = [c[0] + d[0] * r * q, c[1] + d[1] * r * q * 0.78, c[2] + d[2] * r * q]; spots.push({ s, m: root.clone().multiply(at(...p, 0.35 - y * 0.5 + 0.5 * lot(), Math.atan2(d[0], d[2]) + 0.7 * (lot() - 0.5), (lot() - 0.5) * 0.7, (z < -13 ? 1.12 : 0.78) * (0.8 + 0.45 * lot()) * Math.sqrt(size))), c: g.map((v) => Math.min(1, v * bright)), dark: clamp(0.52 + 0.36 * y + 0.35 * (q - 0.74)) }) }
    }
  }
  bush(spots, flowers, s, z, r, big = 1) { const { lot } = this, n = Math.round((150 * r * r * this.quality.leaves + 30) / (big * big)), g = lot() < 0.5 ? [0.26, 0.50, 0.18] : [0.36, 0.60, 0.22], root = this.one(s, 0, z); for (let k = 0; k < n; k++) { const y = 1 - (k + 0.5) / n, h = Math.sqrt(1 - y * y), t = k * 2.39996, q = 0.85 + 0.25 * lot(), p = [Math.cos(t) * h * r * q * 1.15, y * r * 1.05 * q, Math.sin(t) * h * r * q * 0.8], b = 0.75 + 0.5 * lot(); spots.push({ s, m: root.clone().multiply(at(...p, 0.3 - 0.8 * y, Math.atan2(p[0], p[2]) + lot() - 0.5, 0.5 * (lot() - 0.5), big * (0.4 + 0.25 * lot()))), c: g.map((v) => Math.min(1, v * b)), dark: 0.45 + 0.55 * y }); if (flowers && lot() < 0.10) flowers.push({ s, m: root.clone().multiply(at(p[0] * 1.08, p[1] * 1.08 + 0.05, p[2] * 1.08, 0.9 - 0.9 * y, Math.atan2(p[0], p[2]), 0, 0.8 + 0.5 * lot())), c: flowers.hue }) } }
  field() {
    const { lot, long, quality } = this, half = 2.9, green = '#6FA83A', leaves = [], tufts = [], flowers = Object.assign([], { hue: [1, 0.45, 0.70] }), card = single(leaf(0.62, 0.36, 0.14, quality.round ?? 3), '#FFFFFF', K.leaf)
    this.along((b, a, e) => { this.strip(b, a, e, -half, half + 0.5, 0, '#D9793C', K.clay); this.strip(b, a, e, -34, -half, -0.02, green, K.grass, { step: 2 }); this.strip(b, a, e, half + 0.5, 16, -0.02, green, K.grass, { step: 2 }); for (const z of [-half + 0.12, -1.35, 0.32, 1.95, half + 0.36]) this.strip(b, a, e, z - 0.055, z + 0.055, 0.008, '#FFF6EA', K.paint) }, { casts: false })
    this.along((b, a, e) => {
      for (let s = a; s < e; s += 6.5) {
        const [t1, t2] = [s, s + 6.5].map((q) => this.path.spot(q, 0, -3.9)); b.put(drum(0.13, 0.1, 3.5, 0.03, 12), this.one(s, 0, -3.9), WOOD.rib, K.wood).put(ball(0.17, 14, 10), this.one(s, 3.55, -3.9), C.gold, K.gloss)
        const rope = Array.from({ length: 7 }, (_, i) => { const u = i / 6; return [lerp(t1[0], t2[0], u), lerp(t1[1], t2[1], u) + 3.4 - 0.75 * 4 * u * (1 - u), lerp(t1[2], t2[2], u)] }); b.put(tube(rope, 0.022, 20, 6), new THREE.Matrix4(), C.white, K.cloth)
      }
    })
    const flag = new THREE.Shape([[-0.24, 0], [0.24, 0], [0, -0.56]].map((p) => new THREE.Vector2(...p))), hues = [[1, 0.42, 0.25], [1, 0.75, 0.25], [1, 0.90, 0.62], [0.96, 0.38, 0.55], [0.35, 0.72, 0.85]], flags = []; for (let s = -30; s < long; s += 6.5) for (let i = 1; i < 11; i++) { const u = i / 11, h = lerp(this.path.at(s)[1], this.path.at(s + 6.5)[1], u) - this.path.at(s + u * 6.5)[1]; flags.push({ s, m: this.one(s + u * 6.5, h + 3.4 - 3 * u * (1 - u), -3.9, 0.08, 0, 0.2 * (u - 0.5)), c: hues[(i + Math.round(s) + 500) % 5] }) }
    this.scatter(single(new THREE.ShapeGeometry(flag), '#FFFFFF', K.cloth), this.leaves, flags)
    // what stands behind the track: benches, bushes in flower, great old trees with mangoes in them, and a fence far off
    this.along((b, a, e) => {
      for (let s = a; s < e; s += 1.5) for (const y of [0.5, 0.95]) b.put(box(1.52, 0.1, 0.07, 0.02), this.one(s + 0.75, y, -17.5), WOOD.floor, K.wood); for (let s = a; s < e; s += 0.75) b.put(box(0.13, 1.35, 0.06, 0.03), this.one(s, 0.62, -17.4), WOOD.floor, K.wood, { vary: 0.15 })
      for (let s = a; s < e; s++) if (((s * 13 + 700) % 41) < 1.5) for (let k = 0; k < 4; k++) { b.put(box(6.5, 0.1, 0.72, 0.03), this.one(s, 0.5 + k * 0.5, -5.9 - k * 0.85, 0, 0.0), WOOD.rib, K.wood, { vary: 0.1 }); for (const x of [-2.9, 0, 2.9]) b.put(box(0.13, 0.5 + k * 0.5, 0.13, 0.02), this.one(s + x, 0.25 + k * 0.25, -5.9 - k * 0.85), WOOD.deep, K.wood) }
      for (let k = 0; k < 9; k++) { const s = a + lot() * (e - a), z = lot() < 0.7 ? -3.6 - lot() * 7 : 3.8 + lot() * 3, r = 0.12 + 0.3 * lot() ** 2; b.put(ball(1, 14, 9), this.one(s, r * 0.25, z, lot(), lot() * 6, lot(), [r * 1.3, r * 0.75, r]), '#8D8B93', K.clay) }
    })
    const seat = (s) => Array.from({ length: 9 }, (_, i) => i - 4).some((d) => (((Math.round(s) + d) * 13 + 700) % 41) < 1.5)
    this.along((b, a, e) => { for (let s = a; s < e; s += 8.7) { const q = s + 2 * lot(); if (!seat(q) ) this.tree(b, leaves, q, -9 - 2.5 * lot(), 1.15 + 0.35 * lot()); this.tree(b, leaves, q + 4.2, -14.5 - 3 * lot(), 1.6 + 0.5 * lot()); if (lot() < 0.7) this.tree(b, leaves, q + 1.5, -22 - 4 * lot(), 2.3 + 0.6 * lot()) } })
    for (let s = -28; s < long; s += 1.9) { if (!seat(s)) this.bush(leaves, flowers, s + lot(), -5.8 - 1.4 * lot(), 0.75 + 0.55 * lot()); this.bush(leaves, null, s + lot(), -12 - 3 * lot(), 1.3 + 0.9 * lot(), 1.5); this.bush(leaves, null, s + lot(), -20 - 4 * lot(), 2.6 + 1.6 * lot(), 2.6); if (lot() < 0.13) this.bush(leaves, flowers, s, 5.6 + lot(), 0.55 + 0.25 * lot()) }
    this.scatter(card, this.leaves, leaves)
    const f = new Build(); for (let i = 0; i < 5; i++) f.put(ball(1, 8, 6), at(Math.cos(i * 1.257) * 0.085, Math.sin(i * 1.257) * 0.085, 0, 0, 0, 0, [0.07, 0.07, 0.03]), '#FFFFFF', K.paint); f.put(ball(0.045, 8, 6), at(0, 0, 0.03), '#FFE07A', K.paint); this.scatter(f.geometry(), this.leaves, flowers, { casts: false })
    const g = new Build(); for (let i = 0; i < 5; i++) g.put(leaf(0.30, 0.05, 0.10, 3), at(0.05 * Math.cos(i * 2.1), 0, 0.05 * Math.sin(i * 2.1), -1.15 + 0.25 * Math.sin(i * 3), i * 1.26), '#FFFFFF', K.leaf); const nTuft = Math.round(long * 26 * this.quality.leaves); for (let i = 0; i < nTuft; i++) { const s = -28 + lot() * (long + 26), z = lot() < 0.72 ? -2.95 - 5 * lot() ** 1.5 : 3.45 + 4 * lot() ** 1.3, b = 0.7 + 0.5 * lot(); tufts.push({ s, m: this.one(s, -0.03, z, 0, lot() * 6, 0, 0.7 + 0.7 * lot()), c: [0.44 * b, 0.68 * b, 0.22 * b], dark: 0.85 }) } this.scatter(g.geometry(), this.leaves, tufts, { casts: false })
  }

  // ---------------------------------------------------------------- the school in the tree
  school(room) {
    const { lot, long, quality } = this, back = -5.2, bay = 7.5, high = 7.6, green = [], ivy = [], card = single(leaf(0.62, 0.40, 0.16, quality.round ?? 3), '#FFFFFF', K.leaf)
    const tint = room === 'office' ? { wall: '#A36336', floor: '#B27640' } : room === 'stage' ? { wall: '#B06C3C', floor: '#C58449' } : room === 'wash' ? { wall: '#C27C40', floor: '#C98E55' } : WOOD
    // the floor: boards of the same width, each with a life of its own
    this.along((b, a, e) => { for (let k = 0; k < 17; k++) { const z = back - 0.4 + k * 0.72; for (let s = a - ((k * 1.7) % 3.4); s < e; s += 3.4) this.strip(b, Math.max(a, s), Math.min(e, s + 3.4), z, z + 0.72, 0, tint.floor, K.wood, { step: 1.7, edge: 0.45, seed: k * 5.3 + s * 0.71 }) } this.strip(b, a, e, -40, back - 0.4, -1.5, '#6FA83A', K.grass, { step: 3 }) }, { casts: false })
    if (room !== 'office') this.along((b, a, e) => { for (let s = a; s < e; s++) if ((Math.round(s) + 300) % 30 === 0) b.put(drum(6.6, 6.6, 0.03, 0.01, 60), this.one(s, 0.004, -0.4, 0, 0, 0, [1, 1, 0.36]), room === 'stage' ? '#5F9E3A' : room === 'wash' ? '#59B7B9' : '#76AE43', K.cloth).put(ring(6.5, 0.07, 60, 6), this.one(s, 0.02, -0.4, Math.PI / 2, 0, 0, [1, 0.36, 0.6]), C.white, K.cloth) }, { casts: false })
    // walls with a round or an arched window in every bay but a few
    const windows = []; for (let s = -30, i = 0; s < long; s += bay, i++) windows.push({ s: s + bay / 2, kind: room === 'stage' ? (i % 3 === 1 ? 'curtain' : 'arch') : i % 4 === 3 ? 'board' : room === 'office' ? 'arch' : 'round', i })
    for (const w of windows) {
      const b = new Build(), shape = new THREE.Shape([[-bay / 2 - 0.1, -0.2], [bay / 2 + 0.1, -0.2], [bay / 2 + 0.1, high + 2], [-bay / 2 - 0.1, high + 2]].map((p) => new THREE.Vector2(...p))), hole = new THREE.Path(), R = 1.62, cy = 3.35
      if (w.kind === 'round') hole.absarc(0, cy, R, 0, TAU); else if (w.kind === 'arch') { hole.moveTo(-1.5, 1.75); hole.lineTo(1.5, 1.75); hole.lineTo(1.5, 3.6); hole.absarc(0, 3.6, 1.5, 0, Math.PI); hole.lineTo(-1.5, 1.75) }
      if (w.kind === 'round' || w.kind === 'arch') shape.holes.push(hole)
      const wall = new THREE.ShapeGeometry(shape, 40), dark = (x, y, z, lx, ly) => clamp(0.55 + 0.18 * ly) * clamp(1.25 - 0.05 * ly); b.put(wall, this.one(w.s, 0, back), tint.wall, K.wood, { dark, seed: w.i * 3.7 })
      b.put(wall, this.one(w.s, 0, back - 0.35), tint.wall, K.wood)      // it is as thick as a tree
      const on = (y, z = 0, ...r) => this.one(w.s, y, back + z, ...r)
      if (w.kind === 'round') { b.put(ring(R + 0.1, 0.24, 56, 14), on(cy, 0.02), WOOD.frame, K.wood).put(ring(R - 0.05, 0.09, 56, 10), on(cy, 0.12), '#E0A45C', K.wood); for (const s of [-1, 1]) b.put(box(0.07, 2.9, 0.09, 0.02), this.one(w.s, cy, back - 0.1, 0, 0, s > 0 ? 0 : Math.PI / 2), WOOD.frame, K.wood) }
      if (w.kind === 'arch') { b.put(tube([[-1.55, 1.7, 0], [-1.6, 2.7, 0], [-1.55, 3.7, 0], [-1.1, 4.7, 0], [0, 5.18, 0], [1.1, 4.7, 0], [1.55, 3.7, 0], [1.6, 2.7, 0], [1.55, 1.7, 0]], 0.2, 48, 12), on(0, 0.05), WOOD.frame, K.wood).put(box(3.8, 0.2, 0.75, 0.06), on(1.68, 0.2), '#E0A45C', K.wood).put(box(0.09, 3.4, 0.09, 0.02), on(3.4, -0.1), WOOD.frame, K.wood).put(box(3.0, 0.09, 0.09, 0.02), on(3.5, -0.1), WOOD.frame, K.wood); for (const s of [-1, 1]) for (let k = 0; k < 7; k++) b.put(box(1.1, 0.3, 0.07, 0.02), this.one(w.s, 2.02 + k * 0.36, back, 0, 0, 0).multiply(at(s * 1.72, 0, 0.12, 0, s * -0.55)).multiply(at(s * 0.55, 0, 0, 0.35)), '#C8843F', K.wood) }
      this.scene.add(b.mesh(this.solid)); this.furnish(w, room, back, green)
    }
    // ribs of the living tree between the bays, the great beam, and a roof that keeps the sun to the windows
    this.along((b, a, e) => {
      for (let s = a; s < e - 0.01; s += bay) { b.put(tube([[0, -0.3, 0.15], [0.12, 1.6, 0.05], [-0.1, 3.8, 0.0], [0.05, 5.8, 0.35], [0, 7.3, 1.4], [0, 8.2, 3.2]], (t) => 0.5 - 0.10 * Math.sin(t * Math.PI) + 0.35 * (1 - t) ** 6, 34, 14), this.one(s, 0, back + 0.05), WOOD.rib, K.bark, { vary: 0.1 }); for (const k of [-1, 1]) b.put(tube([[k * 0.3, 0.5, 0.35], [k * 0.75, 0.16, 0.55], [k * 1.35, -0.05, 0.6]], (t) => 0.2 * (1 - 0.7 * t), 10, 8), this.one(s, 0, back), WOOD.rib, K.bark) }
      const line = (y, z) => Array.from({ length: 13 }, (_, i) => { const s = a - 0.3 + ((e - a + 0.6) * i) / 12; return this.path.spot(s, y(s), z) }), beam = line((s) => 5.95 + 0.12 * Math.sin(s * 0.7), back + 0.42); b.put(tube(beam, 0.3, 26, 12), new THREE.Matrix4(), WOOD.rib, K.bark); b.put(tube(line(() => 0.16, back + 0.16), 0.2, 26, 10), new THREE.Matrix4(), WOOD.frame, K.wood)
      this.strip(b, a, e, back - 0.5, 2.2, 8.4, WOOD.deep, K.wood, { step: 3 }); const lid = b.chunks.at(-1).g, i = lid.index.array; for (let k = 0; k < i.length; k += 3) [i[k + 1], i[k + 2]] = [i[k + 2], i[k + 1]]; lid.computeVertexNormals()
    }, { piece: bay * 3, from: -30 })
    // garlands of leaves from rib to rib, ivy over the beam
    const hues = [[0.50, 0.74, 0.24], [0.98, 0.76, 0.20], [0.32, 0.60, 0.22], [0.95, 0.58, 0.18]], garland = []; this.along((b, a, e) => { for (let s = a; s < e - 0.01; s += bay) { const rope = Array.from({ length: 9 }, (_, i) => { const u = i / 8; return this.path.spot(s + u * bay, 5.3 - 1.15 * 4 * u * (1 - u) * 0.8, back + 1.5) }); b.put(tube(rope, 0.02, 24, 6), new THREE.Matrix4(), '#E9D3A2', K.cloth); for (let i = 1; i < 12; i++) { const u = i / 12; garland.push({ s, m: this.one(s + u * bay, 5.3 - 1.15 * 3.2 * u * (1 - u), back + 1.52, 1.45, 0.3 * Math.sin(i * 5), 0, 0.92), c: hues[i % 4] }) } } }, { piece: bay * 3 })
    this.scatter(card, this.leaves, garland)
    for (let s = -30; s < long; s += 0.62) { if (lot() < 0.35) continue; const n = 3 + Math.floor(lot() * (lot() < 0.25 ? 16 : 7)), z = back + 0.65 + 0.3 * lot(), y = 6.2 + 0.2 * lot(); for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const b = 0.75 + 0.5 * lot(); ivy.push({ s, m: this.one(s + 0.12 * Math.sin(k * 1.3 + s) + 0.25 * (lot() - 0.5), y - k * 0.2, z + 0.14 * lot(), 0.9 + 0.5 * lot(), (lot() - 0.5) * 2.2, lot() - 0.5, 0.45 + 0.25 * lot()), c: [0.32 * b, 0.60 * b, 0.20 * b], dark: clamp(0.75 + 0.02 * k) }) } }
    this.scatter(card, this.leaves, ivy); this.scatter(card, this.leaves, green)
    // outside the windows it is summer
    const leaves = []; this.along((b, a, e) => { for (let s = a; s < e; s += 6.5) this.tree(b, leaves, s + 2 * lot(), -15.5 - 4 * lot(), 1.35 + 0.4 * lot()) }, { casts: false }); this.scatter(card, this.leaves, leaves, { casts: false })
  }
  plant(b, green, s, y, z, k = 1, pot = '#D8A06A') { const { lot } = this; b.put(lathe([[0, 0], [0.24, 0], [0.31, 0.12], [0.33, 0.34], [0.36, 0.36], [0.36, 0.44], [0.3, 0.44], [0.28, 0.38], [0, 0.38]]), this.one(s, y, z, 0, 0, 0, k), pot, K.clay); for (let i = 0; i < 22; i++) { const a = i * 2.4, u = i / 22, c = 0.75 + 0.5 * lot(); green.push({ s, m: this.one(s, y + 0.4 * k, z, 0, a, 0).multiply(at(0, 0.05 * k, 0.05, -1.15 + u * 1.05, 0, 0, k * (1.0 + 0.5 * lot()))), c: [0.30 * c, 0.58 * c, 0.20 * c] }) } }
  shelf(b, green, s, y, z, w) { const { lot } = this, hues = [C.red, C.blue, C.yellow, C.green, C.purple, C.teal, C.orange, C.pink]; b.put(box(w, 0.11, 0.52, 0.03), this.one(s, y, z), '#D8984F', K.wood); let x = -w / 2 + 0.15; while (x < w / 2 - 0.85) { const t = 0.08 + 0.07 * lot(), h = 0.42 + 0.24 * lot(); if (lot() < 0.1) x += 0.25; b.put(box(t, h, 0.34, 0.015), this.one(s + x + t / 2, y + 0.06 + h / 2, z, 0, 0, lot() < 0.12 ? 0.18 : 0), hues[Math.floor(lot() * 8)], K.cloth); x += t + 0.012 } this.plant(b, green, s + w / 2 - 0.38, y + 0.05, z, 0.62) }
  furnish({ s, kind, i }, room, back, green) {
    const b = new Build(), { lot } = this, z = back + 0.5
    if (kind === 'board') {
      if (room === 'wash') { b.put(box(5.6, 0.3, 1.1, 0.12), this.one(s, 1.35, back + 0.75), '#F7F4EE', K.gloss).put(box(5.2, 1.2, 0.9, 0.05), this.one(s, 0.6, back + 0.7), WOOD.floor, K.wood); for (const x of [-1.8, 0, 1.8]) { b.put(tube([[0, 1.4, 0], [0, 2.0, 0], [0, 2.18, 0.16], [0, 2.1, 0.36], [0, 1.96, 0.4]], 0.075, 20, 10), this.one(s + x, 0, back + 0.42), C.steel, K.metal).put(ring(0.62, 0.09), this.one(s + x, 3.3, back + 0.12), C.gold, K.metal).put(drum(0.6, 0.6, 0.05, 0.01, 36), this.one(s + x, 3.3, back + 0.06, Math.PI / 2), '#CFE4EE', K.metal); b.put(look('soap'), this.one(s + x + 0.75, 1.5, back + 0.7, 0, 0, 0, 0.85), null) } }
      else { b.put(box(4.9, 2.6, 0.12, 0.04), this.one(s, 3.1, back + 0.14), WOOD.frame, K.wood).put(box(4.5, 2.2, 0.06, 0.02), this.one(s, 3.1, back + 0.2), room === 'office' ? '#2C4F7C' : '#2F6B4A', K.card).put(box(4.4, 0.1, 0.3, 0.03), this.one(s, 1.85, back + 0.3), '#E0A45C', K.wood); for (let k = 0; k < 5; k++) b.put(cut(star(0.2, 0.09), 0.02, 0.004), this.one(s - 1.7 + k * 0.85, 3.1 + 0.55 * Math.sin(k * 2.1), back + 0.24, 0, 0, k), [C.yellow, C.white, C.pink, C.white, '#9BD8F2'][k], K.card); for (let k = 0; k < 9; k++) b.put(box(0.75 + 0.6 * lot(), 0.035, 0.01, 0.004), this.one(s - 1.3 + (k % 3) * 1.3, 2.45 + 0.18 * Math.floor(k / 3), back + 0.235), '#E9F2EA', K.card); this.shelf(b, green, s, 0.95, z, 5) }
    } else if (kind === 'curtain') {
      const red = '#C21F2B', folds = (w, h) => sheet(w, h, 60, 10, (x, y) => [x, y, 0.13 * Math.sin(x * 9.5) + 0.04 * Math.sin(x * 23 + y)]); b.put(folds(6.6, 6.2), this.one(s, 3.0, back + 0.55), red, K.cloth, { dark: (x, y, zz, lx) => 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(lx * 9.5)) }); for (let k = 0; k < 4; k++) b.put(sheet(1.8, 1.0, 22, 12, (x, y) => { const u = x / 0.9; return [x, y * (1 - 0.35 * u * u) + 0.42 * u * u, 0.24 * Math.cos(u * 1.4) + 0.05 * Math.sin((y + 0.5 * u * u) * 26)] }), this.one(s - 2.5 + k * 1.65, 5.55, back + 0.85), '#D42A35', K.cloth, { dark: 0.95 }).put(tube([[-0.88, 0.3, 0], [-0.5, -0.18, 0.18], [0, -0.42, 0.26], [0.5, -0.18, 0.18], [0.88, 0.3, 0]], 0.045, 24, 8), this.one(s - 2.5 + k * 1.65, 5.5, back + 0.88), C.gold, K.cloth)
      for (const k of [-1, 1]) b.put(ring(0.36, 0.05), this.one(s + k * 2.9, 2.4, back + 0.75, Math.PI / 2, 0, 0, [1, 0.7, 1]), C.gold, K.cloth)
    }
    if (kind !== 'curtain' && lot() < 0.75) this.plant(b, green, s + (lot() < 0.5 ? -2.9 : 2.9), 0, back + 1.1, 1.25 + 0.5 * lot(), lot() < 0.5 ? '#D9A675' : '#E9D9BE')
    if (kind === 'round' && lot() < 0.8) this.shelf(b, green, s, 1.05, z, 3.6)
    if (room === 'office' && kind === 'arch' && i % 2) { b.put(drum(0.95, 0.95, 0.14, 0.04, 48), this.one(s + bayHalf, 4.4, back + 0.5, Math.PI / 2), WOOD.frame, K.wood).put(drum(0.82, 0.82, 0.02, 0.005, 48), this.one(s + bayHalf, 4.4, back + 0.64, Math.PI / 2), '#F3DCAE', K.card).put(box(0.06, 0.55, 0.03, 0.01), this.one(s + bayHalf, 4.62, back + 0.68), WOOD.deep, K.paint).put(box(0.4, 0.06, 0.03, 0.01), this.one(s + bayHalf + 0.16, 4.4, back + 0.68), WOOD.deep, K.paint); for (let k = 0; k < 12; k++) b.put(ball(0.05, 8, 6), this.one(s + bayHalf + Math.sin(k * 0.5236) * 0.68, 4.4 + Math.cos(k * 0.5236) * 0.68, back + 0.67), WOOD.deep, K.paint) }
    if (room === 'office') { const q = s + 2.2, n = 5 + Math.floor(12 * lot()); if (lot() < 0.7) for (let k = 0; k < n; k++) b.put(box(0.72, 0.05, 0.95, 0.01), this.one(q, 0.04 + k * 0.058, back + 1.5, 0, 0.12 * Math.sin(k * 2.7)), '#FBF3E2', K.card) }
    if (room === 'class' && lot() < 0.55) { b.put(look('stump', { w: 1.5, h: 0.7 }), this.one(s + 1.5, 0, 4.2), null) }
    if (room === 'stage') for (const x of [-2.4, 0.6]) b.put(look('stump', { w: 1.6, h: 0.7 }), this.one(s + x, 0, 4.5), null)
    if (b.n) this.scene.add(b.mesh(this.solid))
  }
  dispose() { this.scene.traverse((m) => { if (m.isMesh) { m.geometry.dispose() } }); this.scene.removeFromParent() }
}
const bayHalf = 3.75
