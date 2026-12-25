// Every plant the film planted, read from one small binary.
import { grab, grabJSON } from './load.js'
import * as THREE from 'three'
import { turn, add, scale } from './maths.js'

export const REGION = { low: [-150, -110, -1150], high: [160, 130, 90] }          // where the bird may fly and the sun map reaches
export const CURTAIN = { low: [-345, -125, -965], high: [355, 250, -900] }         // where the last leaves before the valley hang

// Parts of the game may ask for more plants: static plants = [{ kit: 'foliage_paddle_0', at: [x, y, z], turn: [x, y, z, w], scale, sway, hue, quiet }] on their class. hue: 1 to 4 gives a blossom another colour; quiet: it throws no shadow.
/** Three plants reached into hanging bells we drink from. Where they stand, and by how much they are turned about the upright so that the bells are free, also in the wind. */
const ASIDE = [[[92.2, 62.4, -35.8], -0.40], [[78.9, 88.5, -492.9], 0.105], [[-123.2, 85.6, 50.3], -0.30]]
function aside({ n, at, turn }) {
  for (const [[x, y, z], by] of ASIDE) for (let i = 0; i < n; i++) if (Math.abs(at[i * 3] - x) + Math.abs(at[i * 3 + 1] - y) + Math.abs(at[i * 3 + 2] - z) < 0.3) {
    const c = Math.cos(by / 2), s = Math.sin(by / 2), [a, b, d, w] = turn.subarray(i * 4, i * 4 + 4); turn.set([c * a + s * d, c * b + s * w, c * d - s * a, c * w - s * b], i * 4)
  }
}

/** Plants the film set by hand, which are not in the packed list: its wet leaves near the lens and the doors of the valley. */
function byHand({ wet_leaves, doors, stems }, kits) {
  const of = (name) => kits.findIndex((k) => k.name === name), list = wet_leaves.map((w) => ({ kit: of(w.kit), at: w.at, turn: w.turn, scale: w.scale, sway: 0.006, shaded: w.shaded }))
  doors.forEach((d, k) => list.push({ kit: of(d.kit), at: d.at, turn: d.closed, scale: d.scale, door: k + 1 }))
  for (const s of stems) list.push({ kit: of('stem'), at: s.slice(0, 3), turn: s.slice(3, 7), scale: s[7], sway: 0, quiet: 1 })
  return list
}

const STEM = { name: 'stem', species: 'stem', min: [-4, -398, -4], max: [4, 1.6, 4], reach: 398 }          // plants.js makes it

export async function loadSet(base, places, more = []) {
  const [info, bytes, deep, sight] = await Promise.all([grabJSON(base + 'set.json'), grab(base + 'set.bin'), grab(base + 'set_deep.bin'), grab(base + 'set_seen.bin')])
  info.kits.push(STEM)
  const own = [...byHand(places, info.kits), ...more.map((m) => ({ ...m, kit: info.kits.findIndex((k) => k.name === m.kit) }))], first = info.count + own.length, n = first + deep.byteLength / 20
  const plants = { n, at: new Float32Array(n * 3), turn: new Float32Array(n * 4), scale: new Float32Array(n), kit: new Uint8Array(n), phase: new Float32Array(n), sway: new Float32Array(n), quiet: new Uint8Array(n) }
  const unpack = (bytes, i, quiet) => {                       // rows of 20 bytes, from plant number i on
    const short = new Int16Array(bytes), ushort = new Uint16Array(bytes), byte = new Uint8Array(bytes)
    for (let s = 0; s < short.length; s += 10, i++) {
      for (let k = 0; k < 3; k++) plants.at[i * 3 + k] = short[s + k] / 24
      for (let k = 0; k < 4; k++) plants.turn[i * 4 + k] = short[s + 3 + k] / 32767
      plants.scale[i] = ushort[s + 7] / 4096
      plants.kit[i] = byte[s * 2 + 16]
      plants.phase[i] = (byte[s * 2 + 18] / 255) * Math.PI * 2
      plants.sway[i] = byte[s * 2 + 19] / 2000
      plants.quiet[i] = quiet
    }
  }
  unpack(bytes, 0, 0)
  unpack(deep, first, 1)                                       // these close the gaps the film never looked at (tools/fill_deep.mjs). Quiet: they throw no shadow and take no light, so the film's own plants look as they did
  own.forEach((o, k) => { const i = info.count + k; plants.at.set(o.at, i * 3); plants.turn.set(o.turn, i * 4); plants.scale[i] = o.scale; plants.kit[i] = o.kit; plants.phase[i] = k; plants.sway[i] = o.door ? -o.door : o.sway; plants.quiet[i] = o.quiet ? 1 : 0 })
  aside(plants)
  // how much of each plant can be seen from each of 32 stretches of the way, two bits for each (tools/seen.mjs). Made for exactly these plants: if they have changed since, all are drawn everywhere
  let sum = n; for (let i = 0; i < n; i++) { sum = Math.imul(sum ^ plants.kit[i], 16777619); for (let k = 0; k < 3; k++) sum = Math.imul(sum ^ Math.round(plants.at[i * 3 + k]), 16777619) }
  const seen = sight.byteLength === 4 + n * 8 && new Uint32Array(sight)[0] === sum >>> 0 ? new Uint32Array(sight, 4) : null
  return { kits: info.kits, plants, seen, sum: sum >>> 0, path: places.path, doors: places.doors.map((d) => d.open), last: Uint8Array.from({ length: n }, (_, i) => (i < info.curtain ? 1 : own[i - info.count]?.door ? 2 : 0)), shaded: new Set(own.flatMap((o, k) => (o.shaded ? [info.count + k] : []))), hues: new Map(own.flatMap((o, k) => (o.hue ? [[info.count + k, o.hue]] : []))), wet: own.flatMap((o, k) => (k < places.wet_leaves.length ? [info.count + k] : [])) }
}

const WOOD = new Set(['trunk', 'mossy_branch', 'smooth_branch', 'arch'])
const FLOWERS = new Set(['stem', 'heliconia', 'rostrata', 'fuchsia', 'hibiscus', 'orchid', 'passionflower', 'tiny', 'trumpet'])      // the film lights them a little even in the shade

/** The same rows as a picture the vertex shader can read: three texels a plant. extents: how many cm a coordinate of 1 is in each shape. */
export function plantTexture({ plants, kits, last, shaded, hues }, extents) {
  const width = 1023, height = Math.ceil((plants.n * 3) / width), data = new Float32Array(width * height * 4)
  for (let i = 0; i < plants.n; i++) {
    const o = i * 12, tint = ((i * 2654435761) >>> 0) / 4294967296, kind = kits[plants.kit[i]].species, keep = last[i] ? -1.5 : hues.has(i) ? -2 - hues.get(i) : FLOWERS.has(kind) ? 0.42 : WOOD.has(kind) ? -1 : shaded.has(i) ? -2 : 0
    data.set([plants.at[i * 3], plants.at[i * 3 + 1], plants.at[i * 3 + 2], plants.scale[i] * extents[plants.kit[i]]], o)
    data.set(plants.turn.subarray(i * 4, i * 4 + 4), o + 4)
    data.set([plants.phase[i], plants.sway[i], tint, keep], o + 8)
  }
  const t = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType)
  t.needsUpdate = true
  return t
}

const AREA = { glossy: 0.2, paddle: 0.2, split: 0.3, fern: 0.2, sprig: 0.22, undergrowth: 1.0, heliconia: 0.12, rostrata: 0.12, bromeliad: 1.0, vine: 0.03, trunk: 0.16, mossy_branch: 0.09, arch: 0.05, smooth_branch: 0.03 }

/** How open to the sky each 10 cm of the region is, from the leaf area standing around it. */
export function openness({ kits, plants }, cell = 10) {
  const { low, high } = REGION, size = low.map((v, k) => Math.round((high[k] - v) / cell)), [nx, ny, nz] = size
  const thick = new Float32Array(nx * ny * nz), index = (x, y, z) => x + nx * (y + ny * z)
  for (let i = 0; i < plants.n; i++) {
    if (plants.quiet[i]) continue
    const kit = kits[plants.kit[i]], len = kit.reach * plants.scale[i], area = (AREA[kit.species] ?? 0.2) * len * len, steps = Math.max(1, Math.ceil(len / cell))
    const q = plants.turn.subarray(i * 4, i * 4 + 4), dir = turn(q, [0, 0, -1]), at = plants.at.subarray(i * 3, i * 3 + 3)
    for (let k = 0; k < steps; k++) {
      const p = add(at, scale(dir, ((k + 0.5) / steps) * len)), x = Math.floor((p[0] - low[0]) / cell), y = Math.floor((p[1] - low[1]) / cell), z = Math.floor((p[2] - low[2]) / cell)
      if (x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz) thick[index(x, y, z)] += (0.5 * area) / steps / cell ** 3
    }
  }
  const dirs = []
  for (let i = 0; i < 24; i++) {
    const y = 0.06 + (0.94 * (i + 0.5)) / 24, r = Math.sqrt(1 - y * y), a = i * 2.3999632
    const ways = []                                            // the same steps from every cell
    for (let s = 0.7; s < 22; s += 1) { const w = [Math.cos(a) * r, y, Math.sin(a) * r].map((d) => Math.floor(0.5 + d * s)); ways.push(...w, index(...w)) }
    dirs.push([y, ways])
  }
  const out = new Uint8Array(nx * ny * nz)
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    let sum = 0, weight = 0; const here = index(x, y, z)
    for (const [up, w] of dirs) {
      let depth = 0
      for (let s = 0; s < w.length && depth <= 5; s += 4) {
        const px = x + w[s], py = y + w[s + 1], pz = z + w[s + 2]
        if (px < 0 || py < 0 || pz < 0 || px >= nx || py >= ny || pz >= nz) break
        depth += thick[here + w[s + 3]] * cell
      }
      sum += Math.exp(-depth * 0.8) * (0.3 + up)
      weight += 0.3 + up
    }
    out[index(x, y, z)] = Math.round(255 * Math.min(1, sum / weight))
  }
  const t = new THREE.Data3DTexture(out, nx, ny, nz)
  t.format = THREE.RedFormat
  t.type = THREE.UnsignedByteType
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.unpackAlignment = 1
  t.needsUpdate = true
  let sum = 0, cells = 0                                       // what a leaf by the way of the bird sees: the film's light was measured there
  for (let z = 6; z < nz - 12; z++) for (let y = 8; y < 15; y++) for (let x = 11; x < 21; x++) { sum += out[index(x, y, z)]; cells++ }
  t.userData.usual = sum / cells / 255
  return t
}
