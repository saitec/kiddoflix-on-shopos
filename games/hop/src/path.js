// The way through an episode: a gently winding line that everything stands beside. s: how far along, y: above the floor, z: towards the camera.
import { clamp, lerp } from '../engine/maths.js'

export class Path {
  /** bend: how much it winds, hills: how high the floor swells. */
  constructor(length, { bend = 0, hills = 0 } = {}) {
    this.points = []; let x = 0, z = 0
    for (let s = -40; s <= length + 60; s++) { const turn = bend * (Math.sin(s * 0.021 + 0.6) + 0.5 * Math.sin(s * 0.047 + 2)), high = hills * (Math.sin(s * 0.09) + 0.6 * Math.sin(s * 0.17 + 1)) * clamp((s - 4) / 14) * clamp((length - 14 - s) / 12); this.points.push([x, high, z, turn]); x += Math.cos(turn); z -= Math.sin(turn) }
  }
  at(s) { const u = clamp(s + 40, 0, this.points.length - 1.001), i = Math.floor(u), f = u - i, a = this.points[i], b = this.points[i + 1]; return [0, 1, 2, 3].map((k) => lerp(a[k], b[k], f)) }
  /** A place beside the way, in the world. */
  spot(s, y = 0, z = 0) { const [px, py, pz, t] = this.at(s); return [px + Math.sin(t) * z, py + y, pz + Math.cos(t) * z] }
}
