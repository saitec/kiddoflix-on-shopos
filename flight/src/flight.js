// The bird we are. Plain numbers only, so the same code flies in the browser and in the tests.
// The film's rule: a zip starts violently, and while we hang still the world keeps moving. The camera is a steady one: it lands softly and hangs quite still.
import { TAU, add, clamp, cross, distance, dot, length, lerp, mix, scale, smooth, sub, toward, unit, zipEase, zipWay } from './maths.js'

export const FEEL = {
  reach: 112,          // cm, the longest zip
  shortest: 16,        // cm, less is not worth a zip
  attack: 0.62,        // how hard a zip starts, as in the film
  drift: 62,           // cm/s, shifting while we hover
  steep: 1.35,         // rad, how far up and down we can look
  glide: 24,           // 1/s, how closely the lens follows the bird: it catches up in a tenth of a second and never swings past
  margin: 6,           // cm of air a zip wants around itself
}

/** Film: 99 cm in 0.30 s, 91 cm in 0.23 s, 109 cm in 0.30 s. */
export const zipSeconds = (cm) => 0.12 + 0.0018 * cm

export const forward = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]
const rightOf = (yaw) => [Math.cos(yaw), 0, Math.sin(yaw)]
export const wrap = (a) => a - TAU * Math.round(a / TAU)

/** Yaw (right is plus) and pitch (up is plus) that look from one place to another. */
export function anglesTo(from, to) {
  const d = unit(sub(to, from))
  return [Math.atan2(d[0], -d[2]), Math.asin(clamp(d[1], -1, 1))]
}

/** A way from a to b that passes over via halfway. */
export const along = (a, via, b, s) => (via ? add(add(scale(a, (1 - s) * (1 - 2 * s)), scale(via, 4 * s * (1 - s))), scale(b, s * (2 * s - 1))) : mix(a, b, s))

/** The narrowest place on a way. clear(p) is the distance in cm from p to the nearest thing. */
export function narrowest(a, via, b, clear, steps = 14) {
  let least = Infinity
  for (let k = 1; k < steps; k++) least = Math.min(least, clear(along(a, via, b, k / steps)))
  return least
}

/** Bend a zip around what stands in its way: the smallest bend that leaves enough air, or the best one there is. */
export function route(a, b, clear, margin = FEEL.margin) {
  const straight = narrowest(a, null, b, clear)
  if (straight >= margin) return { via: null, air: straight }
  const ahead = unit(sub(b, a)), side = unit(Math.abs(ahead[1]) > 0.95 ? [1, 0, 0] : cross(ahead, [0, 1, 0])), up = cross(side, ahead), far = distance(a, b)
  let best = { via: null, air: straight }
  for (const share of [0.09, 0.17, 0.27]) {
    for (let k = 0; k < 10; k++) {
      const w = (k / 10) * TAU, push = Math.min(30, share * far), via = add(mix(a, b, 0.5), add(scale(side, Math.cos(w) * push), scale(up, Math.sin(w) * push))), air = narrowest(a, via, b, clear)
      if (air > best.air + 0.5) best = { via, air }
    }
    if (best.air >= margin) break
  }
  return best
}

/** Where a zip with no goal ends: as far as we can see along the look, but never inside something. */
export function landing(from, dir, clear, inside, reach = FEEL.reach) {
  for (let cm = reach; cm >= FEEL.shortest; cm -= 4) {
    const p = add(from, scale(dir, cm))
    if (inside(p) && clear(p) >= FEEL.margin) return p
  }
  return null
}

export class Bird {
  constructor() {
    this.at = [0, 0, 0]; this.yaw = 0; this.pitch = 0; this.roll = 0
    this.v = [0, 0, 0]; this.move = null; this.since = 9; this.way = [0, 0, -1]; this.over = 0
    this.t = 0; this.effort = 0; this.turning = 0; this.lean = 0; this.eye = [0, 0, 0]
  }

  get speed() { return length(this.v) }
  get ahead() { return forward(this.yaw, this.pitch) }

  put(at, yaw = this.yaw, pitch = this.pitch) { this.at = [...at]; this.eye = [...at]; this.yaw = yaw; this.pitch = pitch; this.v = [0, 0, 0]; this.move = null; this.since = 9 }

  /** Fly to a place. yaw and pitch, when given, are where the head ends up unless the player turns it. */
  fly({ to, via = null, seconds, attack = FEEL.attack, yaw = null, pitch = null, over = 0.5, kind = 'zip' }) {
    const far = distance(this.at, to)
    this.move = { from: [...this.at], via, to: [...to], seconds: seconds ?? zipSeconds(far), attack, over, kind, t: 0, seen: 0, dYaw: yaw === null ? 0 : wrap(yaw - this.yaw), dPitch: pitch === null ? 0 : pitch - this.pitch }
    return this.move
  }

  /** turn: radians the player turned the head; drift: right, up, ahead, each -1 to 1. Returns the kind of move that ended, if one did. */
  update(dt, { turn = [0, 0], drift = [0, 0, 0] } = {}) {
    let ended = null
    this.t += dt
    const before = this.yaw
    this.yaw += turn[0]
    this.pitch = clamp(this.pitch + turn[1], -FEEL.steep, FEEL.steep)
    if (this.move) {
      const m = this.move
      m.t += dt
      const u = Math.min(1, m.t / m.seconds), next = along(m.from, m.via, m.to, m.kind === 'zip' ? zipWay(u, m.attack) : zipEase(u, m.attack)), head = smooth(0, 0.8, u)          // the head arrives before the body
      this.yaw += m.dYaw * (head - m.seen)
      this.pitch = clamp(this.pitch + m.dPitch * (head - m.seen), -FEEL.steep, FEEL.steep)
      m.seen = head
      const go = sub(next, this.at)
      if (length(go) > 1e-4) this.way = unit(go)
      this.v = dt > 0 ? scale(go, 1 / dt) : this.v
      this.at = next
      if (u >= 1) { this.at = [...m.to]; this.move = null; this.since = 0; this.over = m.over; this.v = [0, 0, 0]; ended = m.kind }
    } else {
      this.since += dt
      const want = scale(add(add(scale(rightOf(this.yaw), drift[0]), [0, drift[1], 0]), scale(this.ahead, drift[2])), FEEL.drift)
      this.v = mix(this.v, want, toward(length(want) > 1 ? 9 : 14, dt))
      if (length(this.v) < 0.05) this.v = [0, 0, 0]
      this.at = add(this.at, scale(this.v, dt))
    }
    const rate = dt > 0 ? wrap(this.yaw - before) / dt : 0
    this.turning = lerp(this.turning, rate, toward(12, dt))
    // a hint of a bank, slow enough that a nervous hand on the mouse does not rock the horizon
    const lean = clamp(-this.turning * 0.018 - dot(this.v, rightOf(this.yaw)) * 0.0004, -0.07, 0.07)
    this.lean = lerp(this.lean, lean, toward(3.5, dt))
    this.eye = distance(this.eye, this.at) > 60 ? [...this.at] : mix(this.eye, this.at, toward(FEEL.glide, dt))
    this.effort = lerp(this.effort, clamp(this.speed / 420 + (this.move ? 0.25 : 0)), toward(this.move ? 26 : 7, dt))
    return ended
  }

  /** What the lens sees: it glides after the bird along the way the bird took, and leans a little into a bend. Nothing trembles and nothing rings: what moves while we hover is the forest. calm 0 leaves only the flight. */
  pose(calm = 1, tilt = 0) {
    return { eye: calm ? [...this.eye] : [...this.at], yaw: this.yaw, pitch: this.pitch, roll: this.lean * calm + tilt }
  }
}
