// The gold: pollen that hangs in the air from where we are to the next good flower, and so from flower to flower down to the valley. It shows the way and is what counts:
// it sticks to us as we fly through it, and a flower that gets it sends a butterfly to the valley for every grain. Plain rules; story.js plays by them.
import { nearest } from './air.js'
import { along, anglesTo, narrowest, wrap } from './flight.js'
import { add, clamp, distance, dot, lerp, scale, sub, unit } from './maths.js'
import { choose } from './targets.js'

export const GOLD = {
  row: 5,               // grains between two places
  legs: 3,              // so many rows can be seen ahead of us
  full: 15,             // so many grains hold on to us. A full ring counts double and sends the golden wave
  near: 10,             // cm from the way we fly: so close a grain comes along
  found: 3,             // butterflies for an encounter,
  away: 5,              // for getting away from the mantis,
  beaten: 10,           // and for catching the other bird three times
  goals: [100, 150, 200, 250],      // butterflies: what the first flights are after, and what the ones after that. The last is all there is room for over the valley
}

/** What a flower makes of so many grains. */
export const worth = (load) => (load >= GOLD.full ? 2 * load : load)
/** What the next flight is after: the first goal that none has reached yet. most: the best count so far. */
export const wish = (most) => GOLD.goals.find((n) => n > most) ?? GOLD.goals.at(-1)

const DOOR = [3, 21, -902]                                    // cm: open air before the last leaves, from where one zip leads through them to the last flower
/** Places in the open air through which the gold leads: the openings in the curtains of drops, and one before the last leaves. */
export const open = (curtains, path) => [...curtains.map(({ hole }, k) => [`gate${k}`, hole]), ['door', DOOR]].map(([id, at]) => {
  const on = Math.min(path.length - 1, Math.round(nearest(path, at).at) + 3), [yaw, pitch] = anglesTo(at, path[on])
  return { id, kind: 'air', mouth: at, out: [0, 0, 1], size: 4, sips: 0, hover: { at, yaw, pitch }, drink: null }
})

/** Where the bird hangs when it leaves a place. */
export const left = (t) => t.after ?? t.hover
/** Does the flower t stand between an eye right before it and a place p? */
export function hides(t, eye, p) { if (!t?.drink) return false; const to = sub(p, eye), far = Math.hypot(...to), f = sub(t.mouth, eye), on = dot(f, to) / far; return on > 0 && on < far - 4 && distance(f, scale(to, on / far)) < 0.8 * t.size + 0.6 }

const GREAT = new Set(['passionflower', 'fuchsia', 'mirror', 'red_flower', 'second_flower', 'great_drop']), MUST = new Set(['mirror', 'red_flower', 'mantis', 'second_flower'])      // the film's own places, and those without which an encounter would be missed

/**
 * The way of one flight, from any place to the last flower: a map from each place to the next one. ways: for each place the places one good zip away (assets/ways.json, made by tools/ways.mjs).
 * random deals the flowers anew for each flight; the great places are nearly always on it.
 */
export function plan(ways, targets, path, random) {
  const all = new Map(targets.map((t) => [t.id, t])), on = new Map(targets.map((t) => [t.id, nearest(path, t.hover.at).at])), like = new Map(targets.map((t) => [t.id, random()])), cost = new Map([['last_flower', 0]]), next = new Map()
  for (const { id } of [...targets].sort((a, b) => on.get(b.id) - on.get(a.id))) {
    const from = all.get(id); let best = Infinity
    for (const to of ways[id] ?? []) {
      const t = all.get(to), c = cost.get(to); if (c === undefined) continue
      const total = c + step(left(from), t) + 1.8 * like.get(to) - (MUST.has(to) ? 6 : GREAT.has(to) ? 2.5 : t.kind === 'air' ? 1 : 0) + (from.drink || t.drink ? 0 : 3) + (hides(from, left(from).at, t.mouth) ? 1.2 : 0)      // two places in a row without nectar make a poor way, and so does one that hides the next
      if (total < best) { best = total; next.set(id, t) }
    }
    if (best < Infinity) cost.set(id, best)
  }
  return { next, cost }
}
/** How good a zip from a pose to a place is: about as long as the film's, and with little turning of the head. */
export function step({ at, yaw }, t) { const turn = Math.abs(wrap(anglesTo(at, t.mouth)[0] - yaw)); return 1 + ((distance(at, t.hover.at) - 82) / 60) ** 2 + 1.4 * Math.max(0, turn - 0.4) ** 1.5 }

/**
 * The grains between a place and the next: under the line of flight, or they would hide each other and the flower, so that in the picture the row climbs from the lower edge to where it leads. Never inside a leaf, and where a leaf
 * or the flower at we hang before would hide one it hangs a little aside, as far as it still comes along when we fly by.
 */
export function row(from, via, t, clear, { many = GOLD.row, at = null } = {}) {
  const to = t.hover.at, end = t.kind === 'air' ? 1 : 0.84; let was = null
  const all = Array.from({ length: GOLD.row }, (_, k) => {
    const s = lerp(0.2, end, k / (GOLD.row - 1)), on = along(from, via, to, s), go = sub(along(from, via, to, Math.min(1, s + 0.05)), along(from, via, to, s - 0.05)), side = unit([-go[2], 0, go[0]]), best = [0, -8.5 * (1 - s) - 0.6], place = ([x, y]) => add(add(on, scale(side, x)), [0, y, 0])
    const bad = (o) => { const p = place(o); return (clear(p) < 1.5 ? 40 : 0) + (hides(at, from, p) ? 14 : 0) + 14 * clamp(1.4 - narrowest(from, null, p, clear, 10)) + 0.5 * Math.hypot(o[0] - best[0], o[1] - best[1]) + (was ? 0.5 * Math.hypot(o[0] - was[0], o[1] - was[1]) : 0) }
    let off = best, least = bad(best); if (least > 5) for (const o of ASIDE) { const b = bad(o); if (b < least) { least = b; off = o } }
    was = off; return place(off)
  })
  return all.slice(GOLD.row - many)
}
const ASIDE = [2, 5, 8.6].flatMap((cm) => Array.from({ length: 12 }, (_, k) => [cm * Math.sin((k * Math.PI) / 6), cm * Math.cos((k * Math.PI) / 6)]))      // cm beside the way and above it

/** The golden flowers of this flight: ordinary ones a zip off the trail, one in each stretch of the way, whose pollen fills the ring at once as the great red one does. Never one that hangs: its own petals would hide the gold that rises from it. */
export function golden(ways, targets, { next }, path, random) {
  const all = new Map(targets.map((t) => [t.id, t])), on = []; for (let id = 'start'; id; id = next.get(id)?.id) on.push(id)
  return STRETCHES.flatMap(([from, to]) => {
    const near = [...new Set(on.filter((id) => all.get(id).hover.at[2] < from + 90 && all.get(id).hover.at[2] > to - 10).flatMap((id) => ways[id] ?? []))].map((id) => all.get(id))
    const good = near.filter((t) => t.drink && t.out[1] > -0.3 && !t.hero && !on.includes(t.id) && next.has(t.id) && t.mouth[2] < from && t.mouth[2] > to && nearest(path, t.mouth).far > 22)
    return good.length ? [good[Math.floor(random() * good.length)].id] : []
  })
}
const STRETCHES = [[-60, -190], [-420, -560], [-640, -840]]      // z; the great red flower stands between the first two

/** The best place to go to from anywhere in the air. good(t): does it still count for us? dry(a, via, b): nothing in the way that catches or wets us. */
export function seek(eye, yaw, targets, { cost }, path, { clear, good, dry, reach }) {
  const at = nearest(path, eye).at + 0.4, on = [], back = []
  for (const t of targets) { const c = cost.get(t.id), far = distance(eye, t.hover.at); if (c !== undefined && far < reach && far > 14 && good(t)) (t.id === 'last_flower' || nearest(path, t.hover.at).at > at ? on : back).push({ t, sum: c + step({ at: eye, yaw }, t) }) }
  for (const list of [on, back]) {      // back only from where nothing leads on
    list.sort((a, b) => a.sum - b.sum)
    for (const { t } of list.slice(0, 10)) { const way = choose([t], eye, unit(sub(t.mouth, eye)), { clear, reach }); if (way && dry(eye, way.via, t.hover.at)) return way }
  }
  return null
}
