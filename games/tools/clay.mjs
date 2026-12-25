// Digital clay: shapes are distance fields melted together, then skinned with surface nets. Everything a vertex needs is baked here,
// so the game only loads finished meshes. A point's colour is mixed where shapes melt; its shade is how much sky the clay around it hides.
export const V = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: (a) => Math.hypot(...a) }
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t)
export const rgb = (hex) => [16, 8, 0].map((s) => (((parseInt(hex.slice(1), 16) >> s) & 255) / 255) ** 2.2)
const turn = ([x, y, z], [a, b, c]) => {                      // undo a rotation given as x, then y, then z
  let s = Math.sin(-c), k = Math.cos(-c); [x, y] = [x * k - y * s, x * s + y * k]
  s = Math.sin(-b); k = Math.cos(-b); [x, z] = [x * k + z * s, z * k - x * s]
  s = Math.sin(-a); k = Math.cos(-a); return [x, y * k - z * s, y * s + z * k]
}
// ---- shapes: each gives a distance. c: colour, k: how softly it melts into what came before, fur: length of the fur
export const ball = (at, r, o = {}) => { const R = Array.isArray(r) ? r : [r, r, r], rot = o.rot; return { ...o, d: (p) => { let q = V.sub(p, at); if (rot) q = turn(q, rot); const a = Math.hypot(q[0] / R[0], q[1] / R[1], q[2] / R[2]), b = Math.hypot(q[0] / R[0] ** 2, q[1] / R[1] ** 2, q[2] / R[2] ** 2); return b < 1e-9 ? -Math.min(...R) : (a * (a - 1)) / b } } }
export const limb = (a, b, ra, rb, o = {}) => ({ ...o, d: (p) => { const pa = V.sub(p, a), ba = V.sub(b, a), h = clamp(V.dot(pa, ba) / V.dot(ba, ba)); return V.len(V.sub(pa, V.mul(ba, h))) - (ra + (rb - ra) * h) } })
export const tube = (pts, radii, o = {}) => { const fine = [], n = 28, at = (arr, t) => { const m = (arr.length - 1) * t, i = Math.min(arr.length - 2, Math.floor(m)), f = m - i, g = (j) => arr[clamp(j, 0, arr.length - 1)], P = [g(i - 1), g(i), g(i + 1), g(i + 2)], c = (a, b, c2, d) => 0.5 * (2 * b + (c2 - a) * f + (2 * a - 5 * b + 4 * c2 - d) * f * f + (3 * b - a - 3 * c2 + d) * f ** 3); return Array.isArray(P[0]) ? [0, 1, 2].map((k) => c(P[0][k], P[1][k], P[2][k], P[3][k])) : c(...P) }
  for (let i = 0; i <= n; i++) fine.push([at(pts, i / n), at(radii, i / n)])
  return { ...o, line: fine, d: (p) => { let m = 1e9; for (let i = 0; i < n; i++) { const [a, ra] = fine[i], [b, rb] = fine[i + 1], pa = V.sub(p, a), ba = V.sub(b, a), h = clamp(V.dot(pa, ba) / V.dot(ba, ba)); m = Math.min(m, V.len(V.sub(pa, V.mul(ba, h))) - (ra + (rb - ra) * h)) } return m } } }
export const brick = (at, half, r, o = {}) => ({ ...o, d: (p) => { let q = V.sub(p, at); if (o.rot) q = turn(q, o.rot); const e = q.map((v, k) => Math.abs(v) - half[k] + r); return V.len(e.map((v) => Math.max(v, 0))) + Math.min(Math.max(...e), 0) - r } })
export const hoop = (at, R, r, o = {}) => ({ ...o, d: (p) => { let q = V.sub(p, at); if (o.rot) q = turn(q, o.rot); return Math.hypot(Math.hypot(q[0], q[1]) - R, q[2]) - r } })
export const form = (d, o = {}) => ({ ...o, d })
/** Where a surface lies, looked at from the front. */
export const front = (f, x, y, from = 1.2) => { let z = from; for (let k = 0; k < 90; k++) { const d = f([x, y, z]); if (d < 0.0005) break; z -= Math.max(d * 0.7, 0.0008) } return z }
/** Melt shapes into one. A shape with cut: true is taken away, softly. */
export function melt(shapes) {
  return (p, colour) => {
    let d = 1e3, c = null, fur = 0
    for (const s of shapes) {
      const e = s.d(p), k = s.k ?? 0.03
      if (s.cut) { const h = clamp(0.5 - (0.5 * (d + e)) / k); d = d + (-e - d) * h + k * h * (1 - h); if (colour && s.c) c = mix(c, s.c, h); if (colour) fur *= 1 - h; continue }
      const h = c || d < 900 ? clamp(0.5 + (0.5 * (d - e)) / k) : 1; d = d > 900 ? e : d + (e - d) * h - k * h * (1 - h)
      if (colour) { c = c ? mix(c, s.c, h) : s.c; fur += ((s.fur ?? 0) - fur) * h } else c = 1
    }
    return colour ? { d, c, fur } : d
  }
}
/** paint: [{ d, soft, c, fur }] laid over the finished clay. around: what else throws shade. */
export function skin(shapes, { cell, paint = [], around = [], shade = 0.16, bump, move } = {}) {
  const f0 = melt(shapes), f = bump ? (p, col) => { const r = f0(p, col), b = bump(p); if (col) { r.d += b; return r } return r + b } : f0, all = around.length ? (p) => Math.min(f(p), ...around.map((g) => g(p))) : f
  const lo = [9, 9, 9], hi = [-9, -9, -9]                      // find where the clay is with a coarse look first
  { const s = 0.08, R = 2.2; for (let x = -R; x < R; x += s) for (let y = -0.4; y < 4.4; y += s) for (let z = -R; z < R; z += s) if (f0([x, y, z]) < s) [x, y, z].forEach((v, k) => { lo[k] = Math.min(lo[k], v - s); hi[k] = Math.max(hi[k], v + s) }) }
  const n = lo.map((v, k) => Math.ceil((hi[k] - v) / cell) + 1), at = (i, j, k) => [lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell], id = (i, j, k) => i + n[0] * (j + n[1] * k)
  const val = new Float32Array(n[0] * n[1] * n[2]).fill(1), B = 6, near = B * cell * 0.87 + cell * 2      // blocks that are nowhere near the surface are not looked at closely
  for (let K = 0; K < n[2]; K += B) for (let J = 0; J < n[1]; J += B) for (let I = 0; I < n[0]; I += B) {
    const m = f(at(I + B / 2, J + B / 2, K + B / 2)), full = Math.abs(m) < near * 1.7
    for (let k = K; k < Math.min(n[2], K + B); k++) for (let j = J; j < Math.min(n[1], J + B); j++) for (let i = I; i < Math.min(n[0], I + B); i++) val[id(i, j, k)] = full ? f(at(i, j, k)) : m
  }
  const vert = new Int32Array(val.length).fill(-1), pos = [], tri = []
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let m = 0; const s = [0, 0, 0], v = []; for (let c = 0; c < 8; c++) v.push(val[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))])
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) { if (a & bit) continue; const b = a | bit; if (v[a] < 0 === v[b] < 0) continue; const t = v[a] / (v[a] - v[b]); [0, 1, 2].forEach((x) => { const u = (a >> x) & 1, w = (b >> x) & 1; s[x] += u + (w - u) * t }); m++ }
    if (m) { vert[id(i, j, k)] = pos.length; pos.push([lo[0] + (i + s[0] / m) * cell, lo[1] + (j + s[1] / m) * cell, lo[2] + (k + s[2] / m) * cell]) }
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? tri.push(a, c, b, a, d, c) : tri.push(a, b, c, a, c, d) }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const o = val[id(i, j, k)] < 0
    if (o !== val[id(i + 1, j, k)] < 0) quad(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], !o)
    if (o !== val[id(i, j + 1, k)] < 0) quad(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], !o)
    if (o !== val[id(i, j, k + 1)] < 0) quad(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], !o)
  }
  const e = cell * 0.35, slope = (p) => { const g = [0, 1, 2].map((k) => { const a = [...p], b = [...p]; a[k] += e; b[k] -= e; return f(a) - f(b) }), l = V.len(g) || 1; return g.map((v) => v / l) }
  const N = pos.length, out = { n: N, position: new Float32Array(N * 3), normal: new Int8Array(N * 4), tint: new Uint8Array(N * 4), extra: new Uint8Array(N * 4), index: new Uint32Array(tri) }
  pos.forEach((p, i) => {
    for (let r = 0; r < 3; r++) p = V.sub(p, V.mul(slope(p), clamp(f(p), -cell, cell) * 0.9))
    const g = slope(p), s = f(p, true); let { c, fur } = s, dark = 0, w = 1
    for (const q of paint) { const t = clamp(0.5 - q.d(p) / (q.soft ?? 0.02)); const a = t * t * (3 - 2 * t) * (q.a ?? 1); c = mix(c, q.c, a); if (q.fur !== undefined) fur += (q.fur - fur) * a }
    for (let r = 1; r <= 5; r++) { const h = (shade * r) / 5; dark += (w * Math.max(0, h - all(V.add(p, V.mul(g, h))))) / h; w *= 0.72 }
    out.position.set(move ? move(p) : p, i * 3); out.normal.set(g.map((v) => Math.round(v * 127)), i * 4); out.tint.set([...c.map((v) => Math.round(255 * clamp(v) ** (1 / 2.2))), Math.round(255 * clamp(1 - dark * 0.42))], i * 4); out.extra.set([Math.round(255 * clamp(fur)), 0, 0, 0], i * 4)
  })
  return out
}
/** One file for a whole figure: a JSON head, then the numbers. */
export function pack(parts) {
  const head = [], blobs = []; let at = 0
  const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), from = at; blobs.push(b); at += b.length; const pad = (4 - (at % 4)) % 4; if (pad) { blobs.push(Buffer.alloc(pad)); at += pad } return from }
  for (const [name, { mesh, ...rest }] of Object.entries(parts)) {
    const lo = [0, 1, 2].map((k) => { let m = 9; for (let i = k; i < mesh.position.length; i += 3) m = Math.min(m, mesh.position[i]); return m }), size = Math.max(...[0, 1, 2].map((k) => { let m = -9; for (let i = k; i < mesh.position.length; i += 3) m = Math.max(m, mesh.position[i]); return m - lo[k] }))
    const q = new Uint16Array(mesh.n * 4); for (let i = 0; i < mesh.n; i++) for (let k = 0; k < 3; k++) q[i * 4 + k] = Math.round(((mesh.position[i * 3 + k] - lo[k]) / size) * 65535)
    const small = mesh.n < 65536; head.push({ name, ...rest, n: mesh.n, lo, size, count: mesh.index.length, wide: !small, at: { position: put(q), normal: put(mesh.normal), tint: put(mesh.tint), extra: put(mesh.extra), index: put(small ? new Uint16Array(mesh.index) : mesh.index) } })
  }
  const json = Buffer.from(JSON.stringify(head)); const pad = Buffer.alloc((4 - ((json.length + 4) % 4)) % 4, 32), size = Buffer.alloc(4); size.writeUInt32LE(json.length + pad.length)
  return Buffer.concat([size, json, pad, ...blobs])
}
