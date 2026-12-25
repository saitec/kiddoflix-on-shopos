// How much the picture may cost: as much as this machine can draw in time.
//   too slow for a second or more --> fewer pixels, up to three times. It helped: go on from there. It did not: less detail in the plants on top of it, because some machines need both.
//   in time with both --> perhaps the plants alone were to blame: all pixels again and the fewest leaves. If that is too slow, back to both.
//   nothing helped --> it was not us (a phone that saves power shows 30 pictures a second whatever we do), so the picture may as well be sharp; asked again later, less and less often.
//   in time again --> pixels and detail come back bit by bit. The bit that was too much goes again at once, and the next one is a longer time coming.
// "In time" is what this screen can show: some large screens, and phones that save power, show 30 pictures a second and no more. beat() hears that before we draw anything.
import { toward } from './maths.js'

const BEAT = 16.7, FILM = 41.7                               // milliseconds between two pictures: what we wish for, and the slowest a screen can be, 24 a second
const SLOW = 1.23, EASY = 1.045, HELPS = 0.94                 // how many of the screen's beats are too slow (50 pictures a second are not) and in time; what each step must leave of them to count as a help
const LEVERS = { share: { by: 0.86, least: 0.42, back: 1 }, detail: { by: 0.7, least: 0.4, back: 0.4 } }      // back: fewer leaves are hardly seen, so there is no hurry

/** How long this screen shows one picture, in milliseconds, from the times of pictures in which we drew nothing. The page is busy loading meanwhile, so half of the gaps may be too long: the quarter mark of them counts. */
export function beat(times) { const gaps = times.slice(1).map((t, k) => t - times[k]).sort((a, b) => a - b); return gaps.length < 4 ? BEAT : Math.min(FILM, Math.max(BEAT, gaps[gaps.length >> 2])) }

export class Pace {
  /** share: of the pixels' sides, detail: of the plants' triangles, both 0 to 1. most: how much of each may come back by now, back: how fast that grows. gave: what we had before we tried to do with more. */
  constructor(share = 1) { Object.assign(this, { share, detail: 1, most: { share: 1, detail: 1 }, back: 0.01, ms: BEAT, beat: BEAT, last: 0, since: 0, slow: 0, patience: 0, wait: 45, trial: null, tried: false, gave: null }) }

  /** ms: what beat() heard. */
  on(ms) { this.beat = this.ms = ms }

  /** dt: seconds since the last picture. True when share or detail has changed. */
  step(dt) {
    const alone = dt > 0.09 && this.last <= 0.09; this.last = dt; if (dt > 2 || alone) return false      // the page was away, or something held up a single picture: that says nothing
    this.ms += (dt * 1000 - this.ms) * toward(2.4, dt); this.since += dt; this.patience = Math.max(0, this.patience - dt)
    if (this.ms < 0.93 * this.beat) this.beat = BEAT      // quicker than this screen can: it is another one now
    this.slow = this.ms < SLOW * this.beat ? 0 : this.slow + dt
    for (const [what, l] of Object.entries(LEVERS)) this.most[what] = Math.min(1, this.most[what] + dt * this.back * l.back)
    if (this.since > 12) this.gave = null
    if (this.since < 1 || (this.slow && this.slow < 1 && !this.trial)) return false
    if (!this.slow) {
      const held = this.trial?.held; this.trial = null; if (held) return this.more({ share: held.from, detail: LEVERS.detail.least })
      if (this.ms > EASY * this.beat || this.since < 5) return false
      const what = ['share', 'detail'].find((k) => this[k] < 1 && this.most[k] >= Math.min(1, this[k] * 1.06)); return Boolean(what) && this.more({ [what]: Math.min(this.most[what], this[what] * 1.1) })
    }
    if (this.gave) { for (const [k, v] of Object.entries(this.gave)) { if (this[k] > v) this.most[k] = v; this[k] = v } this.back = Math.max(1e-4, this.back / 3); this.gave = null; this.since = this.slow = 0; return true }
    if (this.patience) return false
    if (!this.trial) { if (this.tried) this.back = Math.max(1e-4, this.back / 3); this.tried = true; this.trial = this.try('share') }
    let t = this.trial; this.since = 0
    if (t.tries && this.ms < t.ms * HELPS ** t.tries) Object.assign(t, { from: this[t.what], ms: this.ms, tries: 0, helped: true })
    if (this.less(t)) return true
    if (t.what === 'share') { if (t.helped) this.share = t.from; t = this.trial = { ...this.try('detail'), held: t.helped ? null : t }; if (this.less(t)) return true }
    for (const q of [t, t.held]) if (q) { this[q.what] = q.from; if (!q.helped) this.most[q.what] = q.most }
    this.trial = null; this.patience = this.wait; this.wait *= 2; return true
  }
  try(what) { return { what, from: this[what], most: this.most[what], ms: this.ms, tries: 0, helped: false } }
  less(t) { const { by, least } = LEVERS[t.what], had = this[t.what]; if (t.tries === 3 || had <= least) return false; t.tries++; this[t.what] = Math.max(least, had * by); this.most[t.what] = Math.max(0.5, this[t.what] * 1.1); return true }
  more(to) { this.gave = { share: this.share, detail: this.detail }; for (const [k, v] of Object.entries(to)) { this[k] = v; this.most[k] = Math.max(this.most[k], v) } this.since = 0; return true }
}
