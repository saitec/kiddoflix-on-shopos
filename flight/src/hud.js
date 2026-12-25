// What lies on top of the picture while we fly. Before our eyes one small ring that is look point, target and strength at once, with a bead for every grain of gold we carry and what they would come to; in the corner how many butterflies
// are on their way and how far it still is; below, a line of help the first time something is new.
import { ENCOUNTERS } from './encounters.js'
import { GOLD, worth } from './gold.js'
import { clamp, lerp, toward } from './maths.js'
import { HINTS, togo } from './words.js'

const FLIES = new Set(['free', 'zip', 'sip', 'back', 'caught', 'thrown']), NAMES = new Map(ENCOUNTERS)

export class Hud {
  constructor(root, story, store) {
    Object.assign(this, { root, story, store })
    this.ring = root.querySelector('#ring'); [this.shade, this.track, this.tank, this.under, this.pits, this.beads] = this.ring.children; this.line = root.querySelector('#line'); this.name = root.querySelector('#found')
    this.gain = root.querySelector('#gain'); this.tally = root.querySelector('#tally'); [this.sum, this.rest] = root.querySelector('#count').children; this.way = root.querySelector('#way'); this.far = root.querySelector('#far')
    this.at = [innerWidth / 2, innerHeight / 2]; this.r = 9; this.hint = null; this.since = 0; this.named = 0; this.news = []; this.given = new Set(); this.count = 0; this.up = 0; this.shown = {}; this.late = []
  }

  begin() { this.hint = null; this.given.clear(); this.named = 0; this.news = []; this.line.removeAttribute('data-on'); this.name.removeAttribute('data-on'); this.at = [innerWidth / 2, innerHeight / 2]; this.count = 0; this.up = 0; this.shown = {}; this.late = [] }

  /** aim: where a free pointer or a finger points, or null for the middle. by: mouse, finger or keys. */
  update(dt, story, events, stage, aim, by) {
    const flying = FLIES.has(story.mode) && !story.guide.blue, m = story.mode === 'free' ? story.mark : null, w = innerWidth, h = innerHeight
    this.open = flying && story.mode !== 'caught'; this.ring.style.opacity = this.open ? 1 : 0      // while the wings of the butterfly are the whole picture nothing lies on them
    let to = aim ? [(aim[0] * 0.5 + 0.5) * w, (0.5 - aim[1] * 0.5) * h] : [w / 2, h / 2], r = story.mode === 'sip' ? 32 : story.mode === 'free' && story.risk ? 20 : 9      // large enough to see it fill while we drink, and to see it broken when a drop is in the way
    if (m) { const s = stage.spot(m.guide ? m.guide.at : m.target.mouth); if (!s.behind) { to = [s.x, s.y]; r = clamp((m.guide ? 5 : m.target.size) * stage.scaleAt(s.far) * 0.62, 20, Math.min(w, h) * 0.19) } }      // who means the butterfly sees the ring on it
    for (const e of events) if (e.name === 'sip') this.r *= 1.22
    const k = toward(m ? 20 : 26, dt); this.at = [lerp(this.at[0], to[0], k), lerp(this.at[1], to[1], k)]; this.r = lerp(this.r, r, toward(14, dt))
    this.ring.style.transform = `translate(${this.at[0].toFixed(1)}px, ${this.at[1].toFixed(1)}px)`
    const R = this.r.toFixed(1), full = 2 * Math.PI * this.r
    for (const c of [this.shade, this.track, this.tank]) c.setAttribute('r', R)
    this.gold(dt, story, events, w); this.total(dt, story)
    this.tank.setAttribute('stroke-dasharray', `${(full * story.tank).toFixed(1)} ${(full + 4).toFixed(1)}`)
    const { dataset: d } = this.ring; d.low = story.tank < 0.25 ? '1' : ''; d.gold = story.gold ? '1' : ''; d.wet = story.mode === 'free' && story.risk ? '1' : ''
    this.help(dt, story, events, by, flying); this.tell(dt, events, story.guide.blue)
  }

  /** Only what has changed is written into the page. */
  say(key, value, write) { if (this.shown[key] !== value) { this.shown[key] = value; write(value) } }

  /** Around the ring a place for each of fifteen grains, a bead where there is one, and beside it what the next flower makes of them. When it has, that rises and fades; what leaves shortly after one another is one sum. */
  gold(dt, story, events, w) {
    const r = this.r + 8, step = (2 * Math.PI * r) / GOLD.full, n = story.load, dots = (n) => `${`0.01 ${(step - 0.01).toFixed(2)} `.repeat(Math.max(n, 1) - 1)}0.01 999`
    for (const c of [this.under, this.pits, this.beads]) { c.setAttribute('r', r.toFixed(1)); c.setAttribute('stroke-dasharray', dots(c === this.beads ? n : GOLD.full)) }
    this.say('carries', n > 0, (on) => { this.ring.dataset.carries = on ? '1' : '' })
    const sent = events.reduce((a, q) => a + (q.name === 'sent' && q.why !== 'found' ? q.n : 0), 0); if (sent) { this.got = (this.up > 0.7 ? this.got : 0) + sent; this.up = 1; this.say('gain', `+${this.got}`, (t) => { this.gain.textContent = t }) }
    this.up = Math.max(0, this.up - dt / 1.1); if (!this.up && n) this.say('gain', `+${worth(n)}`, (t) => { this.gain.textContent = t })
    const u = 1 - this.up, rise = this.up && !story.calm ? 26 * (1 - (1 - u) ** 3) : 0, right = this.at[0] + r + 60 < w ? 1 : -1; this.gain.style.opacity = !this.open ? 0 : this.up ? Math.min(1, 3 * this.up) : n && story.mode !== 'inside' ? 1 : 0
    this.gain.style.transform = `translate(${(this.at[0] + right * (r + 10)).toFixed(1)}px, ${(this.at[1] - rise).toFixed(1)}px) translate(${right > 0 ? 0 : -100}%, -50%) scale(${this.up && !story.calm ? (1 + 0.35 * Math.exp(-6 * u)).toFixed(3) : 1})`      // last, or it would scale the way from the corner too
  }

  /** How many butterflies are on their way, counted up one by one, and how far the valley still is. */
  total(dt, story) {
    this.count = Math.min(story.sent, this.count + dt * Math.max(20, 2.5 * (story.sent - this.count)))
    this.say('sum', Math.floor(this.count), (n) => { this.sum.replaceChildren(...[...String(n)].map((d) => { const s = document.createElement('span'); s.textContent = d; return s })) })
    this.say('done', this.count >= story.wish, (done) => { this.rest.textContent = done ? 'butterflies' : `of ${story.wish} butterflies`; this.tally.dataset.done = done ? '1' : '' })
    const { share, text } = togo(story); this.say('share', Math.round(share * 200), (n) => { this.way.style.setProperty('--at', n / 200) }); this.say('far', text, (t) => { this.far.textContent = t })
    this.say('blue', Boolean(story.guide.blue), (on) => { this.tally.style.opacity = on ? 0 : 1 })
  }

  help(dt, story, events, by, flying) {
    const on = (name, what) => events.some((e) => e.name === name && (what === undefined || e.what === what)), now = this.hint
    this.since += dt
    const fresh = (q) => (q.always || !this.store.told(q.id)) && !this.given.has(q.id), urgent = flying && !now?.first ? HINTS.find((q) => q.first && fresh(q) && q.when(story, on)) : null
    const over = now && (now.done(story, on) || this.since > (now.most ?? 1e9) * (urgent ? 0.5 : 1)), gone = now && (urgent || !flying || (now.while && !now.while(story)))
    if (over || gone) {      // who has stood for half of its time has been read, and does not come back when a more urgent one takes its place
      if (over && flying) { this.given.add(now.id); if (!now.always) this.store.tell(now.id) }
      this.hint = null; this.line.removeAttribute('data-on'); this.since = 0
    }
    if (flying) this.late.push(...HINTS.filter((q) => q.keep && q !== urgent && q !== this.hint && !this.late.includes(q) && fresh(q) && q.when(story, on)))      // what just happened and has to wait for its turn
    if (this.hint || !flying || (this.since < 0.35 && !urgent)) return
    this.late = this.late.filter((q) => fresh(q) && (!q.still || q.still(story)))
    const next = urgent ?? this.late.shift() ?? HINTS.find((q) => fresh(q) && q.when(story, on)); if (!next) return
    const { say } = next; this.hint = next; this.since = 0; this.line.textContent = typeof say === 'function' ? say(story, by) : typeof say === 'string' ? say : say[by]; this.line.setAttribute('data-on', '')
  }

  /** The name of what we found, each for half of its time at least. blue: the wings of the butterfly are the whole picture: a name that stands there goes, and the next one waits until they are gone. */
  tell(dt, events, blue) {
    for (const q of events) if (q.name === 'found') this.news.push(q.what)
    if (this.news.length && !blue && this.named < 1.6) { const n = document.createElement('small'); n.textContent = `+${GOLD.found} butterflies`; this.name.replaceChildren(NAMES.get(this.news.shift()), n); this.name.setAttribute('data-on', ''); this.named = 3.2 }
    if (this.named > 0 && ((this.named -= dt) <= 0 || blue)) { this.named = 0; this.name.removeAttribute('data-on') }
  }
}
