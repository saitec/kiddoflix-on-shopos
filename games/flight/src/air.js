// Where there is room to fly: the distance to the nearest leaf, wood or flower on a 10 cm grid, measured in the film's own forest.
import { clamp } from './maths.js'

export const START = 72                                                    // the z of the last air behind the first flower; the flight goes towards -z

export class Air {
  /** bytes: tenths of a cm, 255 is 25.5 cm or more, in the order x, then up, then along the flight (-z). */
  constructor(bytes, { low, step, count }) { this.d = bytes; this.low = low; this.step = step; this.count = count }

  /** Free distance around p in cm, blended between the eight nearest measurements. Outside the grid there is none. */
  clear = (p) => {
    const [nx, ny, nz] = this.count, x = (p[0] - this.low[0]) / this.step, y = (p[1] - this.low[1]) / this.step, z = (this.low[2] - p[2]) / this.step
    if (x < 0 || y < 0 || z < 0 || x > nx - 1 || y > ny - 1 || z > nz - 1) return 0
    const i = Math.min(nx - 2, x | 0), j = Math.min(ny - 2, y | 0), k = Math.min(nz - 2, z | 0), u = x - i, v = y - j, w = z - k
    let s = 0
    for (let c = 0; c < 8; c++) {
      const a = c & 1, b = (c >> 1) & 1, e = c >> 2
      s += (a ? u : 1 - u) * (b ? v : 1 - v) * (e ? w : 1 - w) * this.d[i + a + nx * (j + b + ny * (k + e))]
    }
    return s / 10
  }

  /** p, or the nearest place to it that was measured and from which the way leads on: behind the first flower there is nothing to fly to. */
  inside(p) { const { low: [x, y, z], step: s, count: [i, j, k] } = this; return [clamp(p[0], x + s, x + s * (i - 2)), clamp(p[1], y + 2 * s, y + s * (j - 2)), clamp(p[2], z - s * (k - 2), START)] }

  /** The way out of the nearest thing: where the free distance grows fastest. */
  out(p, h = 5) {
    const g = [0, 1, 2].map((k) => { const a = [...p], b = [...p]; a[k] -= h; b[k] += h; return this.clear(b) - this.clear(a) }), n = Math.hypot(...g) || 1
    return g.map((x) => x / n)
  }
}

/** The bird stays within sight of the film's flight: a soft tube around it. path: points [x, y, z] along the flight, 25 cm or so apart. */
export function nearest(path, p) {
  let at = 0, far = Infinity
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], u = clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1))
    const q = Math.hypot(p[0] - a[0] - d[0] * u, p[1] - a[1] - d[1] * u, p[2] - a[2] - d[2] * u)
    if (q < far) { far = q; at = i + u }
  }
  return { at, far }
}
