// What happens, without a picture and without a sound: one hero, one button. The same file runs in Node, where the tests play every episode to its end.
import { clamp, toward } from '../engine/maths.js'

export const RULES = { speed: 6.3, fall: 31, hop: 10.9, cut: 0.45, flutter: 8.2, glide: 2.1, air: 0.75, late: 0.1, early: 0.14, tall: 0.95, wide: 0.26, hearts: 3, safe: 1.7, bubble: 12.2, step: 1 / 120 }

export class Run {
  constructor(level) { this.level = level; this.stars = 0; this.mangoes = 0; this.bumps = 0; this.clock = 0; this.from = -6; this.begin(-6) }

  begin(s) {
    const old = this.things; this.things = this.level.things.map((t, i) => ({ ...t, id: i, gone: old?.[i].gone && (t.kind === 'star' || t.kind === 'mango') ? true : false, at: t.s, off: 0, hit: -9, live: false }))
    Object.assign(this, { s, y: 0, v: 0, pace: 0, ground: true, since: 0, want: 9, flutters: 1, glided: 0, up: false, hearts: RULES.hearts, safe: 1, t: 0, state: 'run', carry: null, top: 0, last: 9 }); this.events = []
  }

  tell(name, data = {}) { this.events.push({ name, ...data }) }

  /** One picture's worth of time, in small equal steps, so that a slow machine plays the same game. */
  step(dt, input) { this.events = []; this.rest = (this.rest ?? 0) + Math.min(dt, 0.1); let first = input.pressed; while (this.rest >= RULES.step) { this.rest -= RULES.step; this.tick(RULES.step, first, input.held); first = false } if (first) this.want = 0; return this.events }

  tick(dt, pressed, held) {
    this.t += dt; this.safe = Math.max(0, this.safe - dt); this.want += dt; if (pressed) this.want = 0
    if (this.state === 'run') this.clock += dt
    if (this.state === 'carried') return this.carried(dt)
    const { level } = this, over = this.state === 'done', goal = over ? RULES.speed * clamp((level.length + 4.2 - this.s) / 2.4) : this.state === 'out' ? 0 : RULES.speed * (level.pace ?? 1)
    this.pace += (goal - this.pace) * toward(this.pace > goal && !over ? 1.6 : 4.5, dt); this.s += this.pace * dt
    this.since = this.ground ? 0 : this.since + dt
    if (this.state === 'run' && this.want < RULES.early) {
      if (this.ground || (this.since < RULES.late && this.v <= 0)) { this.v = RULES.hop; this.ground = false; this.since = RULES.late; this.up = true; this.want = 9; this.tell('hop') }
      else if (this.flutters > 0) { this.flutters--; this.v = Math.max(this.v, RULES.flutter); this.up = false; this.want = 9; this.tell('flutter') }
    }
    if (this.up && !held && this.v > 0) { this.v *= RULES.cut; this.up = false }
    if (this.v <= 0) this.up = false
    this.gliding = !this.ground && held && this.v < 0 && this.flutters === 0 && this.glided < RULES.air; if (this.gliding) this.glided += dt
    if (!this.ground) this.v -= RULES.fall * dt * (this.v < 0 && !this.gliding ? 1.12 : 1)
    if (this.gliding) this.v = Math.max(this.v, -RULES.glide)
    const was = this.y; this.y += this.v * dt; this.meet(was, dt)
    if (!over && this.state === 'run' && this.s > level.length) { this.state = 'done'; this.t = 0; this.tell('done') }
    const gate = level.gates?.filter((g) => g < this.s).at(-1); if (gate > this.from) { this.from = gate; this.tell('gate') }
  }

  /** What we stand on, run into and fly through. */
  meet(was, dt) {
    let floor = 0, on = null; const { s } = this
    for (const t of this.things) {
      if (t.gone || t.s > s + 26) continue
      if (t.roll) { if (!t.live && t.s - s < (t.wake ?? 15)) { t.live = true; this.tell('rolls', { thing: t }) } if (t.live) { t.off -= t.roll * dt; t.at = t.s + t.off } }
      if (t.kind === 'bubble') t.lift = 0.22 * Math.sin(this.t * 1.6 + t.id)
      const dx = Math.abs(t.at - s), y = t.y ?? 0; if (dx > (t.w ?? 1) / 2 + 2) continue
      if (t.kind === 'star' || t.kind === 'mango') { if (dx < 0.62 && Math.abs(y - this.y - 0.5) < 0.86) { t.gone = true; if (t.kind === 'star') this.stars++; else this.mangoes++; this.tell(t.kind, { thing: t }) } continue }
      const within = dx < t.w / 2 + RULES.wide, top = y + t.h + (t.lift ?? 0); if (!within) continue
      if (t.kind === 'bubble') { if (this.y < top + 0.1 && this.y + RULES.tall > y + (t.lift ?? 0)) { t.gone = true; this.bounce(RULES.bubble); this.tell('pop', { thing: t }) } continue }
      if (t.kind === 'spring') { if (this.v <= 0 && was >= top - 0.45 && this.y <= top) { this.y = top; t.hit = this.t; if (t.toss) { this.state = 'carried'; this.carry = t; this.t2 = 0; this.tell('caught', { thing: t }) } else { this.bounce(t.power); this.tell('spring', { thing: t }) } return } continue }
      if (t.kind === 'solid') {
        if (was >= top - 0.14 && this.v <= 0) { if (top > floor) { floor = top; on = t } } else if (this.y < top - 0.36 && this.y + RULES.tall > y && dx < t.w / 2 + 0.1 && t.at > s - 0.2) { this.hurt(t); this.y = Math.max(this.y, top); this.v = Math.max(this.v, 5) } else if (this.y < top && this.v <= 0 && this.y > top - 0.4) { this.y = top; floor = Math.max(floor, top); on = t }
        continue
      }
      if (t.kind === 'trap' && this.y < top - 0.08 && this.y + RULES.tall > y + 0.05 && dx < t.w / 2 + RULES.wide * 0.55) this.hurt(t)
    }
    if (this.y <= floor && this.v <= 0) { if (!this.ground) this.tell('land', { hard: -this.v, on }); this.y = floor; this.v = 0; this.ground = true; this.flutters = 1; this.glided = 0 } else if (this.y > floor + 0.02 && this.ground) { this.ground = false; this.since = 0 }
    this.top = floor
  }

  bounce(v) { this.v = v; this.ground = false; this.flutters = 1; this.glided = 0; this.up = false; this.since = 9 }
  hurt(thing) {
    if (this.safe > 0 || this.state !== 'run') return
    this.hearts--; this.bumps++; this.safe = RULES.safe; this.pace *= 0.35; this.v = 5.4; this.ground = false; this.since = 9; thing.hit = this.t; this.tell('bump', { thing }); if (this.hearts <= 0) { this.state = 'out'; this.t = 0; this.tell('out') }
  }
  /** On the elephant's trunk: down, and up we go. */
  carried(dt) { const c = this.carry; this.t2 += dt; const u = clamp(this.t2 / 0.52); this.s += (c.s - this.s) * toward(16, dt); this.y = (c.y ?? 0) + c.h - 0.55 * Math.sin(u * Math.PI) + 0.9 * u ** 4; if (u >= 1) { this.state = 'run'; this.pace = 8.4; this.bounce(c.power); this.tell('tossed', { thing: c }) } }
}

/** A player that looks ahead: a press now or none, and one more press at some time after it. For the tests, and for the picture behind the menu. */
export class Pilot {
  constructor() { this.wait = 0; this.hold = 0 }
  think(run, dt) {
    this.wait -= dt; this.hold -= dt; let pressed = false
    if (this.wait <= 0 && this.hold <= 0 && run.state === 'run') {
      this.wait = 1 / 15; let best = null
      for (const now of [0, 0.09, 0.32]) for (const later of [0, 0.3, 0.5, 0.7, 0.9, 1.15]) { const worth = this.play(run, now, later) - (now ? 0.3 : 0) - (later ? 0.1 : 0); if (!best || worth > best.worth + 0.01) best = { now, worth } }
      if (best.now) { pressed = true; this.hold = best.now }
    }
    return { pressed, held: this.hold > 0 }
  }
  play(run, now, later) {
    const c = Object.assign(Object.create(Run.prototype), run); c.things = run.things.filter((t) => !t.gone && t.at > run.s - 5 && t.at < run.s + 17).map((t) => ({ ...t })); c.level = { ...run.level, gates: [] }; c.tell = () => {}; const { stars, bumps, mangoes } = c, dt = 1 / 60, k2 = Math.round(later / dt)
    for (let k = 0; k < 108; k++) { const t = k * dt; c.tick(dt, (k === 0 && now > 0) || (k === k2 && later > 0), t < now || (later > 0 && k >= k2 && t < later + 0.34)); if (c.bumps > bumps) return -60 + t * 12 }
    return c.stars - stars + 4 * (c.mangoes - mangoes)
  }
}
