// What the game tells the sound: the one file that knows both sides. Written against game/src/story.js as it was on 24 December.
//
//   const ears = new Ears(sound)
//   after every story.step(dt, input), also when a long frame is cut into several:     ears.hear(story, story.view(calm), dt, ours, other)
//   ours, other: the numbers that draw the wings, Self.beat in game/src/self.js and OtherBird.beat in game/src/bird.js. Without them the sound counts by itself, and in slow time its strokes may not meet the picture's.
//
// Everything is heard from the eye of the picture, not from the bird's rules, so the ways in and out of the flowers sound right too.
import { clamp, dot, sub } from './maths.js'
import { inBloom, inTrumpet } from './sound.js'

// The film knows three flowers with room for a head: two long pink ones and the red one. P.MOUTH, P.BLOOM and P.BLOOM_AXIS in its src/performance.py, with y up.
const MOUTH = [0.0425, -0.9135, 0.4045], BLOOM = [43, 15, -319], BLOOM_AXIS = [-0.1815, 0.2219, 0.958]
/** v as the head sees it: right, up, ahead. */
const seen = ([x, y, z, w], v) => {
  const t = [2 * (z * v[1] - y * v[2]), 2 * (x * v[2] - z * v[0]), 2 * (y * v[0] - x * v[1])]
  return { right: v[0] + w * t[0] + z * t[1] - y * t[2], up: v[1] + w * t[1] + x * t[2] - z * t[0], ahead: -(v[2] + w * t[2] + y * t[0] - x * t[1]) }
}
/** Along an axis and beside it, in cm. */
const from = (p, at, axis) => { const d = sub(p, at), along = dot(d, axis); return [along, Math.sqrt(Math.max(0, dot(d, d) - along * along))] }
const far = (a, b) => Math.hypot(...sub(a, b))
/** How deep we are in a flower. In an ordinary one only the beak is: nothing where we hang in front of it, a part that grows with its size where we drink. That part is new. */
function depth({ places: { heroes }, visit: t }, eye) {
  const small = t?.drink && t.kind !== 'red' ? clamp(1 - far(eye, t.drink.at) / far(t.hover.at, t.drink.at)) : 0
  return Math.max(inTrumpet(...from(eye, heroes.trumpet_1.at, MOUTH)), inTrumpet(...from(eye, heroes.trumpet_2.at, MOUTH)), inBloom(...from(eye, BLOOM, BLOOM_AXIS)), small && 0.62 * clamp(t.size / 8) * small * small * (3 - 2 * small))
}

export class Ears {
  constructor(sound, { random = Math.random } = {}) { Object.assign(this, { sound, random, eye: null, long: 0, beat: 0, beat2: 0, leaf: 0, drip: 1.5, ring: 0, rang: new Set(), dash: null, full: false }) }

  /** Sound must never stop the game: if something is wrong here, it says so once and stays quiet. */
  hear(...args) { if (this.broken) return; try { this.listen(...args) } catch (e) { this.broken = true; this.sound.volume(0); console.error('the sound stopped', e) } }

  listen(story, { eye, quat }, dt, beat = (this.beat += 42.98 * story.rate * dt), beat2 = (this.beat2 += 56.6 * story.rate * dt)) {
    const { sound } = this, go = this.eye ? sub(eye, this.eye) : [0, 0, 0], cm = Math.hypot(...go), jumped = cm > 60          // the film steps from the last flower into the first
    const speed = jumped ? 0 : cm / dt, side = speed > 1 ? seen(quat, go).right / cm : 0, z = -eye[2], at = (p) => seen(quat, sub(p, eye)), inside = depth(story, eye)
    this.long += ((story.slow >= 1 ? 1 : 0) - this.long) * (1 - Math.exp(-dt / (story.slow >= 1 ? 4 : 0.2)))
    this.eye = [...eye]; this.inside = inside
    const now = this.now = {
      rate: story.rate, beat, speed, side, inside, long: this.long, close: story.mode === 'dives' ? 3.1 : 1,          // the last dive is slow, but between petals
      raining: clamp((z - 428) / 40) * (1 - clamp((z - 906) / 24)), open: clamp((z - 905) / 35),
      hunger: 0.4 * clamp(1 - story.tank / 0.2) + 0.6 * clamp(story.thirst / 4),
    }
    sound.update(now)

    // the other bird, and the two sheets of water of the tunnel. A large thing sounds like a small one three times nearer.
    const bird = story.stranger, falls = story.falls, across = dot(sub(eye, falls.at), falls.side), deep = dot(sub(eye, falls.at), falls.axis)
    sound.place('other', bird.state === 'away' || bird.state === 'gone' ? null : at(bird.at), { rate: story.rate, beat: beat2, dt })
    for (const s of [-1, 1]) {
      const x = s * clamp(s * across, falls.gap / 2, falls.gap / 2 + falls.wide), p = [falls.at[0] + falls.side[0] * x, eye[1], falls.at[2] + falls.side[2] * x], v = at(p)
      sound.place(`fall${s}`, Math.hypot(deep, across - x) < 260 ? { right: v.right * 0.35, up: v.up * 0.35, ahead: v.ahead * 0.35 } : null, { name: 'stream', rate: story.rate, dt })
    }

    // leaves we brush, drops that go by in slow time, a drip now and then when we hang still
    this.leaf -= dt; this.drip -= dt; this.ring -= dt
    if (this.leaf < 0 && story.mode !== 'leaves' && speed > 120 && inside < 0.1 && story.air.clear(eye) < 4.5) { this.leaf = 0.14; sound.play('leaf', { gain: clamp(speed / 500, 0.3, 1), pan: clamp(-0.8 * seen(quat, story.air.out(eye)).right, -1, 1) }) }
    if (story.slow > 0.5 && this.ring < 0) for (let i = 0; i < story.rain.drops.length; i++) {
      const [x, y, dz, r] = story.rain.drops[i]
      if (r < 0.35 || Math.abs(dz - eye[2]) > 90 || this.rang.has(i) || story.rain.burst.has(i)) continue
      const v = at([x, y, dz]), far = Math.hypot(v.right, v.up, v.ahead)
      if (v.ahead < 0 || v.ahead > Math.max(6, speed * 0.42) || Math.hypot(v.right, v.up) > 24) continue          // the note is loudest 0.42 s after it starts
      this.rang.add(i); this.ring = 0.16; sound.play('drop_pass', { pitch: 72 / (196 * r), gain: (r / 0.36) * Math.min(1.5, 15 / far), pan: clamp((1.15 * v.right) / (far + 4), -1, 1) }); break
    }
    if (this.drip < 0) { this.drip = 1.2 + 4 * this.random(); if (speed < 40 && story.slow === 0 && now.open === 0 && inside < 0.3) sound.play('drip', { gain: 0.3 + 0.5 * this.random(), pan: 1.6 * this.random() - 0.8 }) }
    this.plucked = 0; for (const e of story.events) this.happens(e, story)
  }

  /** A gain over 1 is louder than in the film, where the picture tells it too: here the ear has to know that a sip counted. */
  happens(e, story) {
    const { sound } = this, own = story.pace ** 0.5, play = (what, how) => sound.play(what, { pitch: own, ...how }), end = () => { this.dash?.stop(); this.dash = null }, wide = () => 1.4 * this.random() - 0.7
    const flutter = (n, gain, apart) => { for (let k = 0; k < n; k++) sound.play('flap', { pitch: 1.6 + 0.5 * this.random(), gain: gain * (0.6 + 0.4 * this.random()), pan: wide(), after: apart * (k + 0.5 * this.random()) }) }
    switch (e.name) {
      case 'begin': this.rang.clear(); play('zip', { gain: 0.45 }); break
      case 'zip': this.dash = sound.zip(e.seconds, e.cm, { inside: this.inside, pitch: own }); break
      case 'arrive': this.dash = null; if (e.target?.kind === 'mirror') play('drop_wobble'); break
      case 'touch': this.full = false; play('touch', { gain: 0.6, after: 0.18 }); break
      case 'sip': play('sip', { gain: 1.5 }); if (story.tank >= 1 && !this.full) { this.full = true; play('swallow', { gain: 1.3, after: 0.16 }) } break
      case 'back': play('zip', { gain: 0.35 }); break
      case 'pollen': play('pollen'); break
      // the gold: every grain on the ring is a note higher, so one hears how full it is. They come a little late, when the rush of the dash is over
      case 'grain': sound.note(e.n + 2, { gain: 2, after: 0.07 + 0.05 * this.plucked++ }); if (e.full) play('success', { gain: 1.2, pitch: 1.335, after: 0.2 + 0.05 * this.plucked }); break
      case 'rich': play('pollen', { gain: 0.8 }); for (let k = 0; k < 6; k++) sound.note(12 + k, { gain: 2, after: 0.1 + 0.06 * k }); break
      case 'sent': if (e.why === 'found') for (const k of [8, 10]) sound.note(k, { gain: 1.6, after: 0.35 + 0.05 * (k - 8) }); else if (e.n) flutter(Math.min(e.n, 12), 1, 0.05); break
      case 'lost': if (e.by !== 'faint') play('fail', { gain: 0.6, pitch: 1.25, after: 0.1 }); break
      case 'enough': for (const [k, after] of [[5, 0], [7, 0.09], [8, 0.18], [10, 0.27]]) sound.note(k, { gain: 2.4, after: 0.25 + after }); break
      case 'won': flutter(26, 1.1, 0.07); for (const [pitch, after] of [[0.6, 0], [0.9, 0.2], [1.2, 0.45]]) sound.play('success', { pitch, after, gain: 1 }); break
      case 'pollinated': play('pollen', { gain: 0.5 }); play('success', { gain: 1.6, after: 0.08 }); break
      case 'splash': end(); play('drop_hit', { gain: clamp(e.r / 0.5, 0.7, 1.4) }); break
      case 'soaked': play('drop_hit'); break
      case 'through': play('success', { gain: 0.6 }); break
      case 'caught': end(); play('web', { gain: 1.4 }); break
      case 'missed': play('drip', { gain: 0.6, pitch: 1.3 }); break
      case 'mantis': if (e.what === 'hit') end(); if (e.what === 'turns') play('mantis_turn'); else if (e.what !== 'escaped') play('mantis_strike', { gain: e.what === 'hit' ? 2 : 1.3 }); break
      case 'stranger': { const call = { comes: ['chirp_1', 0.5, 0.45], answered: ['chirp_1', 1, 0], races: ['chirp_2', 1, 0.06], caught: ['chirp_1', 1, 0], stays: ['chirp_1', 0.7, 0], jab: ['chirp_3', 1, 0] }[e.what]; if (call) sound.play(call[0], { gain: call[1], after: call[2], at: 'other' }); break }
      case 'leaves': sound.play('burst'); break
      case 'butterfly': for (const [after, gain, pan] of [[0, 1.8, 0.2], [0.3, 1.4, -0.3], [0.46, 1, -0.6]]) sound.play('flap', { after, gain, pan }); break
      case 'found': if (e.what === 'mirror') play('success', { gain: 0.6 }); break
      case 'blocked': play('fail', { gain: 0.35 }); break
      case 'faint': play('fail'); break
      case 'calls': for (const [after, gain, pan] of [[0.1, 0.5, 1], [0.34, 0.6, 0.75], [0.6, 0.5, 0.65], [1.25, 0.45, 0.9]]) sound.play('flap', { after: after / story.pace, gain, pan: pan * e.side }); break      // the butterfly comes to fetch us: one hears on which side
      // petals and leaves close behind us, and then one long low bell, a fuller one when all the butterflies came that were asked for
      case 'dive': sound.play('burst', { gain: 0.5, pitch: 0.75 }); sound.play('leaf', { gain: 0.8, pitch: 0.7, after: 0.3 }); break
      case 'end': for (const [pitch, after, gain] of e.won ? [[0.6, 0, 1.3], [0.9, 0.22, 1], [1.2, 0.5, 0.8]] : [[0.6, 0, 1.2]]) sound.play('success', { pitch, after, gain }); break
    }
  }
}
