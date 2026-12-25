// How the cast moves. Everything here is a function of time and of what is going on; nothing is a recorded clip.
import { TAU, clamp, lerp, toward } from './maths.js'

const wave = (x) => Math.sin(x * TAU)
/** A thing on a spring: ears, tails, bellies. */
export class Spring { constructor(k = 90, d = 9) { this.k = k; this.d = d; this.x = 0; this.v = 0 } step(to, dt) { const n = Math.ceil(dt / 0.008); for (let i = 0; i < n; i++) { this.v += ((to - this.x) * this.k - this.v * this.d) * (dt / n); this.x += this.v * (dt / n) } return this.x } }

/** Blinks at times of its own, looks where it is told, a little late. */
export class Face {
  constructor(fig, seed = 0, rest = 0.93) { this.fig = fig; this.next = 1 + seed; this.shut = 0; this.rest = rest; this.want = [0, 0]; this.squeeze = 0; this.asleep = false }
  step(dt) { const { look, lid } = this.fig; this.next -= dt; if (this.next < 0) { this.shut = 0.17; this.next = 1.6 + 3.2 * Math.random() } this.shut = Math.max(0, this.shut - dt); const b = this.asleep ? 1 : Math.max(this.squeeze, this.shut > 0 ? Math.sin((this.shut / 0.17) * Math.PI) : 0); lid.x = lerp(this.rest, -0.25, b); lid.y = lerp(-0.97, -0.42, b); look.x += (this.want[0] - look.x) * toward(13, dt); look.y += (this.want[1] - look.y) * toward(13, dt) }
}

/** Hoppy. how: { mode: 'stand' | 'sip' | 'run' | 'air' | 'glide' | 'carried' | 'cheer' | 'hurt', pace, v, t } */
export class Rabbit {
  constructor(fig) { this.fig = fig; this.face = new Face(fig); this.phase = 0; this.flat = new Spring(260, 15); this.up = new Spring(120, 8); this.down = new Spring(70, 6); this.side = new Spring(80, 7); this.lean = new Spring(120, 14); this.t = 0; this.arms = [0, 0]; this.spin = 0; this.dizzy = 0; this.wing = 0; this.beat = 0 }
  squash(v) { this.flat.v += v }
  step(dt, how) {
    const { joints: j, root } = this.fig, m = how.mode, run = m === 'run' ? clamp(how.pace / 6) : 0, t = (this.t += dt); this.phase += dt * (run ? 2.0 + 0.5 * run : 0); const p = this.phase, air = m === 'air' || m === 'glide', rest = (n) => j[n].userData.rest
    // he hops even when he runs: both feet push, one a little before the other
    const lift = run * Math.abs(wave(p * 0.5)) ** 0.8, sip = m === 'sip' ? 1 : 0, breath = m === 'stand' || sip ? 0.5 + 0.5 * wave(t * 0.42) : 0, cheer = m === 'cheer' ? Math.abs(wave(t * 0.9)) : 0, sq = this.flat.step((air ? clamp(how.v * 0.012, -0.05, 0.14) : 0) + run * 0.08 * (lift - 0.55) + breath * 0.012, dt)
    root.scale.set(1 - 0.55 * sq, 1 + sq, 1 - 0.55 * sq); j.hop ??= { y: 0 }; j.hop.y = run * 0.14 * lift + cheer * 0.42
    const lean = this.lean.step(run * 0.17 + (air ? clamp(-how.v * 0.018, -0.2, 0.16) : 0) + (m === 'glide' ? 0.22 : 0) + sip * (0.30 + 0.035 * wave(t * 1.3)) - (m === 'hurt' ? 0.4 : 0), dt); j.body.rotation.set(lean + 0.05 * wave(p) * run, 0.10 * wave(p * 0.5) * run, 0); j.head.position.set(rest('head').x, rest('head').y + breath * 0.008 - 0.012 * run * wave(p), rest('head').z + Math.sin(lean) * 0.34); j.head.rotation.set((how.nod ?? 0) + sip * 0.05 * wave(t * 1.3 + 0.15) - lean * 0.35 - 0.05 * run * wave(p + 0.2), how.turn ?? 0, (how.tilt ?? 0) + 0.035 * wave(p * 0.5) * run)
    for (const [k, n] of [[-1, 'footL'], [1, 'footR']]) { const q = p * 0.5 + (k > 0 ? 0.11 : 0), z = run * 0.20 * wave(q + 0.25), y = run * 0.13 * Math.max(0, wave(q)), a = air ? clamp(0.5 - how.v * 0.05, 0.1, 1.0) : 0; j[n].position.set(rest(n).x, rest(n).y + y + (air ? 0.05 : 0), rest(n).z + z - (air ? 0.09 : 0) + (m === 'carried' ? 0.05 : 0)); j[n].rotation.set(run * 0.9 * Math.max(-0.2, wave(q - 0.1)) + a, 0, 0) }
    const reach = how.arms ?? (air ? (m === 'glide' ? 0.15 : clamp(how.v * 0.05, -0.2, 0.7)) : m === 'cheer' ? 1.0 + 0.25 * wave(t * 2.4) : m === 'hurt' ? 0.9 : sip ? 0.12 : run ? -0.55 : -0.75 + 0.05 * breath); for (const [k, n] of [[-1, 'armL'], [1, 'armR']]) { const i = k < 0 ? 0 : 1; this.arms[i] += (reach - this.arms[i]) * toward(14, dt); const waving = how.wave && k > 0 ? 1 : 0; j[n].rotation.set(0, sip * -k * 1.15 + run * 0.75 * wave(p * 0.5 + (k > 0 ? 0.5 : 0)), k * (waving ? 0.95 + 0.38 * wave(t * 1.9) : this.arms[i])) }
    // the ears are late for everything; when he flutters they beat like wings
    const g = m === 'glide' || how.flutter > 0 ? 1 : 0; this.wing += (g - this.wing) * toward(18, dt); this.beat += dt * 9; const beat = this.wing * wave(this.beat); const v = clamp((how.v ?? 0) * 0.045, -0.75, 0.75), e1 = this.up.step(air ? -v * 0.9 : run * (0.24 - 0.35 * lift) + 0.02 * breath, dt), e2 = this.down.step(air ? -v : run * (0.35 - 0.6 * lift), dt), s = this.side.step(j.head.rotation.z, dt)
    j.earUp.rotation.set(-0.05 - e1 * 0.6, 0, (s - j.head.rotation.z) * 0.6 + 0.02 * wave(t * 0.3) + this.wing * (0.75 + 0.55 * beat)); j.earDown.rotation.set(-e2 * 0.35, 0, (s - j.head.rotation.z) * 0.8 + e2 * 0.9 - this.wing * (-0.65 + 0.6 * beat)); j.tail.rotation.set(0, 0.35 * wave(t * 1.7) * (cheer ? 1 : 0.15), 0); j.tail.scale.setScalar(1 + 0.05 * wave(p) * run)
    j.bow.rotation.set(0.06 * run * wave(p + 0.3), 0, 0.03 * wave(t * 0.7)); const smile = m === 'hurt' ? 0.4 : 1; j.teeth.visible = true; j.browL.position.y = rest('browL').y + (air ? 0.012 : 0) + (how.brow ?? 0); j.browR.position.y = rest('browR').y + (air ? 0.012 : 0) + (how.brow ?? 0) * 0.6; void smile
    this.face.squeeze += ((m === 'hurt' ? 1 : how.happy ? 0.0 : 0) - this.face.squeeze) * toward(20, dt); if (how.look) this.face.want = how.look; this.face.step(dt)
  }
}

/** A friend beside the way: breathes, watches, and shows what she thinks of it. */
export class Friend {
  constructor(fig, name, seed) { this.fig = fig; this.name = name; this.t = seed * 1.7; this.face = new Face(fig, seed, name === 'monkey' ? 0.9 : 0.93); this.joy = 0; this.toss = new Spring(150, 9); this.belly = new Spring(140, 6); this.yaw = 0; if (name === 'bear') this.face.asleep = true }
  /** to: where the hero is, seen from the friend: { yaw, pitch }. */
  step(dt, to, { joy = 0, toss = 0 } = {}) {
    const { joints: j, root } = this.fig, t = (this.t += dt), b = wave(t * 0.36), size = this.size ?? 1; this.joy += (joy - this.joy) * toward(6, dt); const { joy: J, name } = this, clap = wave(t * 2.6), bounce = J * Math.abs(wave(t * 1.3)); root.position.y = (this.y ?? 0) + bounce * 0.10; const flat = 0.012 * b + (bounce - 0.4 * J) * 0.05; root.scale.set(size * (1 - flat * 0.5), size * (1 + flat), size * (1 - flat * 0.5))
    if (name === 'bear') { const q = this.belly.step(0, dt), z = 0.5 + 0.5 * wave(t * 0.22); j.vest.scale.set(1 + 0.025 * z - q * 0.35, 1 + 0.02 * z + q, 1 + 0.035 * z - q * 0.35); j.chain.scale.copy(j.vest.scale); j.head.rotation.set(0.20 + 0.07 * z, 0, 0.16 + 0.03 * wave(t * 0.11)); j.armL.rotation.x = -0.03 * z; j.armR.rotation.x = -0.03 * z; this.face.step(dt); return }
    this.yaw += (clamp(to.yaw, -0.95, 0.95) - this.yaw) * toward(6, dt); const neck = j.neck ?? j.head, pitch = clamp(to.pitch, -0.45, 0.45); neck.rotation.y = this.yaw * (j.neck ? 0.35 : 0.8); if (j.neck) { j.head.rotation.y = this.yaw * 0.5; j.neck.rotation.z = 0.05 * wave(t * 0.21) } j.head.rotation.x = -pitch * 0.6 + 0.03 * b - J * 0.1 * clap * 0.3; j.head.rotation.z = 0.05 * wave(t * 0.17 + 0.3); this.face.want = [clamp(to.yaw - this.yaw * 0.8, -0.5, 0.5), clamp(pitch * 0.6, -0.35, 0.4)]; this.face.step(dt)
    if (name === 'elephant') { const q = this.toss.step(toss, dt); j.head.rotation.x += -q; for (const [k, n] of [[-1, 'earL'], [1, 'earR']]) j[n].rotation.y = k * (0.28 + 0.16 * wave(t * 0.5) + 0.35 * J * Math.max(0, clap) + 0.5 * Math.abs(q)) }
    const armUp = J * (1.5 + 0.35 * clap); if (j.armL) { j.armL.rotation.set(-0.08 * b - armUp * 0.5, 0, -armUp); j.armR.rotation.set(-0.08 * b - armUp * 0.5, 0, name === 'monkey' && !J ? 2.3 + 0.3 * wave(t * 1.4) : armUp) } if (j.tail) j.tail.rotation.set(0, 0.25 * wave(t * 0.5), 0.12 * wave(t * 0.37)); if (j.earL && name === 'monkey') { j.earL.rotation.y = 0.12 * clap * J; j.earR.rotation.y = -0.12 * clap * J }
  }
}
