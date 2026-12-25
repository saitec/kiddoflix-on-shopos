// Small maths shared by everything that moves. No dependencies, so the tests run it in Node.
export const TAU = Math.PI * 2
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
export const lerp = (a, b, u) => a + (b - a) * u

/** The film's soft step: no speed and no push at either end. */
export function smooth(a, b, x) {
  const u = clamp((x - a) / (b - a))
  return u * u * u * (u * (6 * u - 15) + 10)
}

/** Share of the way flown after the share u of the time: a violent start and a long hard stop. A lower attack starts harder. */
export const zipEase = (u, attack = 0.62) => smooth(0, 1, clamp(u) ** attack)

/** The way of a zip as measured in the film: the ease above on a path that rushes through its middle. */
export function zipWay(u, attack = 0.62) {
  const e = zipEase(u, attack), o = 1 - e
  return 3 * o * o * e * 0.22 + 3 * o * e * e * 0.924 + e * e * e
}

/** The tiny overshoot after a stop, in cm along the last direction of flight, d seconds after it. */
export const settle = (d, amp) => (d <= 0 ? 0 : amp * Math.sin(TAU * 8.5 * d) * Math.exp(-d / 0.075))

/** Share of the remaining way to go in dt seconds, the same at any frame rate. */
export const toward = (rate, dt) => 1 - Math.exp(-rate * dt)

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s]
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const length = (a) => Math.hypot(a[0], a[1], a[2])
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
export const mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]
export function unit(a) {
  const n = length(a) || 1
  return [a[0] / n, a[1] / n, a[2] / n]
}

/** Turn v by the unit quaternion q = [x, y, z, w]. */
export function turn(q, v) {
  const u = [q[0], q[1], q[2]]
  const t = scale(cross(u, v), 2)
  return add(add(v, scale(t, q[3])), cross(u, t))
}

/** A turn of the head as a unit quaternion [x, y, z, w]: yaw (right is plus), pitch (up is plus), roll (plus drops the right side). */
export function facing(yaw, pitch, roll) {
  const [a, b, c] = [-yaw / 2, pitch / 2, -roll / 2], sy = Math.sin(a), cy = Math.cos(a), sx = Math.sin(b), cx = Math.cos(b), sz = Math.sin(c), cz = Math.cos(c)
  return [cy * sx * cz + sy * cx * sz, sy * cx * cz - cy * sx * sz, cy * cx * sz - sy * sx * cz, cy * cx * cz + sy * sx * sz]
}

/** Between two turns, the short way. */
export function slerp(a, b, u) {
  let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
  const s = c < 0 ? -1 : 1
  c = Math.min(1, c * s)
  const w = Math.acos(c), k = Math.sin(w), p = k < 1e-5 ? 1 - u : Math.sin((1 - u) * w) / k, q = (k < 1e-5 ? u : Math.sin(u * w) / k) * s
  const out = [0, 1, 2, 3].map((i) => a[i] * p + b[i] * q), n = Math.hypot(...out)
  return out.map((x) => x / n)
}

/** A small random number generator with a seed, so a run can be played again exactly. */
export function seeded(seed) {
  let s = seed >>> 0
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
