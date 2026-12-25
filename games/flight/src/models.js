// The film's own models, read from the small files that tools/models_pack.mjs writes: numbers only, no loader needed.
import * as THREE from 'three'
import { grab, grabJSON, grabPicture } from './load.js'

const TYPE = { i8: Int8Array, u8: Uint8Array, i16: Int16Array, u16: Uint16Array }
const NAME = { position: 'position', normal: 'normal', uv: 'uv', along: 'aAlong', front: 'aFront', through: 'aThrough', back: 'aBack', backThrough: 'aBackThrough', data: 'aData', feather: 'aFeather', at: 'iAt', turn: 'iTurn', size: 'iSize', tint: 'iTint', plume: 'iPlume', pigment: 'iPigment', body: 'iBody' }

export async function loadModels(base, names) {
  const list = await grabJSON(base + 'models.json')
  return Object.fromEntries(await Promise.all(names.map(async (n) => [n, unpack(list[n], await grab(`${base}${n}.bin`))])))
}

function unpack({ geos, nodes, looks }, bytes) {
  const part = ([at, type, size], n, Kind = THREE.BufferAttribute) => new Kind(new TYPE[type](bytes, at, n * size), size, true)
  return {
    looks, nodes: nodes.map((q) => ({ ...q, copies: q.copies && { ...q.copies, attributes: Object.fromEntries(Object.entries(q.copies.streams).map(([k, s]) => [NAME[k], part(s, q.copies.n, THREE.InstancedBufferAttribute)])) } })),
    geos: geos.map((g) => ({
      ...g, attributes: Object.fromEntries(Object.entries(g.streams).map(([k, s]) => [NAME[k], part(s, g.n)])),
      morphs: g.morphs.map((m) => ({ name: m.name, extent: m.extent, at: part([m.at, 'i16', 4], g.n), turn: m.turn && part([m.turn[0], 'i8', 4], g.n) })),
      levels: (g.levels ?? []).map(([at, n]) => new THREE.BufferAttribute(new (g.wide ? Uint32Array : Uint16Array)(bytes, at, n), 1)),
    })),
  }
}

/**
 * A model as groups named like in the film. materialFor(look, geo, node) gives the material, or null to leave a part out; its uniforms learn how large the numbers are.
 * Every mesh keeps its lighter shape: far(group, true) shows it.
 */
export function assemble(model, materialFor) {
  const made = new Map(), root = new THREE.Group()
  for (const q of model.nodes) {
    const o = new THREE.Group()
    o.name = q.name
    if (q.at) o.position.fromArray(q.at)
    if (q.turn) o.quaternion.fromArray(q.turn)
    if (q.scale) o.scale.fromArray(q.scale)
    ;(made.get(q.parent) ?? root).add(o); made.set(q.name, o)
    for (const i of q.geos ?? []) {
      const g = model.geos[i], material = materialFor(g.look, g, q)
      if (!material) continue
      const shapes = (g.levels.length ? g.levels : [null]).map((index) => {
        const b = q.copies ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry()
        if (index) b.setIndex(index)
        for (const [k, a] of Object.entries(g.attributes)) b.setAttribute(k, a)
        g.morphs.forEach((m, k) => { b.setAttribute(`aMorph${k}`, m.at); if (m.turn) b.setAttribute(`aMorphTurn${k}`, m.turn) })
        if (q.copies) { for (const [k, a] of Object.entries(q.copies.attributes)) b.setAttribute(k, a); b.instanceCount = q.copies.n }
        return b
      })
      const mesh = g.levels.length ? new THREE.Mesh(shapes[0], material) : new THREE.Points(shapes[0], material)
      mesh.name = g.look; mesh.frustumCulled = false; mesh.userData = { shapes, geo: g, copies: q.copies }
      // plain parts carry their size in their matrix, so the sun can draw them all with one material
      if (!q.copies) mesh.scale.setScalar(g.extent)
      o.add(mesh)
    }
  }
  return { root, node: (name) => made.get(name), meshes: () => { const all = []; root.traverse((m) => m.geometry && all.push(m)); return all } }
}

export function far(group, yes) { group.traverse((m) => { const s = m.userData.shapes; if (s?.[1]) m.geometry = s[yes ? 1 : 0] }) }

/** A painted map as numbers: no colour conversion, upright as it was written. */
export async function loadMap(url, wrap = [true, true]) {
  const b = await grabPicture(url, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), t = new THREE.Texture(b)
  const of = { true: THREE.RepeatWrapping, false: THREE.ClampToEdgeWrapping, mirror: THREE.MirroredRepeatWrapping }
  t.wrapS = of[wrap[0]]; t.wrapT = of[wrap[1]]; t.flipY = false; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true
  return t
}

/** Noise in a cube that repeats: red is soft grain (16 lumps a side), green a pattern of cells (12 a side). Far away its mean remains, so nothing flickers. */
export function noiseCube(n = 64) {
  const data = new Uint8Array(n ** 3 * 2), hash = (x, y, z, k) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) + Math.imul(k, 2147483629); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
  const L = 16, C = 12, soft = new Float64Array(n ** 3), near = new Float64Array(n ** 3).fill(1), at = [0, 1, 2]
  // grain: random numbers on a coarse grid, drawn out to the fine one along one axis after the other
  const lattice = Float64Array.from({ length: L ** 3 }, (_, i) => hash(i % L, Math.floor(i / L) % L, Math.floor(i / L / L), 1)).map(Math.fround)
  const between = Array.from({ length: n }, (_, v) => { const f = (v / n) * L, i = Math.floor(f), u = f - i; return [i, (i + 1) % L, u * u * (3 - 2 * u)] })
  let from = lattice
  for (const axis of at) {
    const size = at.map((k) => (k <= axis ? n : L)), [w, h] = size, had = axis ? w : L, to = axis === 2 ? soft : new Float64Array(size[0] * size[1] * size[2]), hop = [1, had, had * (axis === 2 ? h : L)][axis]
    for (let z = 0; z < size[2]; z++) for (let y = 0; y < size[1]; y++) for (let x = 0; x < size[0]; x++) {
      const p = axis === 0 ? x : axis === 1 ? y : z, [a, b, u] = between[p], rest = axis === 0 ? L * (y + L * z) : axis === 1 ? x + had * L * z : x + had * y
      to[x + w * (y + h * z)] = from[rest + a * hop] * (1 - u) + from[rest + b * hop] * u
    }
    from = to
  }
  // cells: how far to the nearest of the random points, no further than one cell, so every point only needs to tell its surroundings
  const r = n / C, wrap = (v) => ((v % n) + n) % n
  for (let i = 0; i < C ** 3; i++) {
    const c = [i % C, Math.floor(i / C) % C, Math.floor(i / C / C)], [X, Y, Z] = c.map((v, k) => v + Math.fround(hash(...c, k + 2)))
    for (let z = Math.ceil((Z - 1) * r); z <= (Z + 1) * r; z++) for (let y = Math.ceil((Y - 1) * r); y <= (Y + 1) * r; y++) {
      const row = n * (wrap(y) + n * wrap(z)), dyz = (y / r - Y) ** 2 + (z / r - Z) ** 2
      if (dyz < 1) for (let x = Math.ceil((X - 1) * r); x <= (X + 1) * r; x++) { const o = row + wrap(x), d = (x / r - X) ** 2 + dyz; if (d < near[o]) near[o] = d }
    }
  }
  for (let o = 0; o < n ** 3; o++) { data[o * 2] = Math.round(255 * soft[o]); data[o * 2 + 1] = Math.round(255 * Math.sqrt(near[o])) }
  const t = new THREE.Data3DTexture(data, n, n, n)
  t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true
  return t
}
