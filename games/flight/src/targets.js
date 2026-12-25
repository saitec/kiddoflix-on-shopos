// Everything the bird can fly to: the forest's flowers, the film's own flowers, and a few places that are no flowers.
import { FEEL, anglesTo, forward, narrowest, route } from './flight.js'
import { add, distance, dot, length, lerp, mix, scale, smooth, sub, turn, unit } from './maths.js'

const SIZE = { fuchsia: 3.2, heliconia: 5, hibiscus: 5, orchid: 3.4, passion: 5, rostrata: 6, tiny: 4, trumpet: 7 }      // cm, how large the flower stands in the picture
const BACK = { fuchsia: 6.5, heliconia: 9, hibiscus: 7.5, orchid: 6, passion: 8, rostrata: 9, tiny: 8.2, trumpet: 9 }    // cm in front of the flower where we hang still
const DEEP = { fuchsia: 3.3, heliconia: 3.6, hibiscus: 2.9, orchid: 3.1, passion: 3.0, rostrata: 3.8, tiny: 3.4, trumpet: 1.6 }   // cm in front of its mouth while we drink: the beak is 3 cm long

const pose = (at, to) => { const [yaw, pitch] = anglesTo(at, to); return { at, yaw, pitch } }
/** Where the eye is when the tip of the beak, 3 cm before it and 0.455 below, stands at a place and points along way. */
const dip = (tip, way) => { const up = unit(sub([0, 1, 0], scale(way, way[1]))), at = add(sub(tip, scale(way, 3)), scale(up, 0.455)); return pose(at, add(at, way)) }

/** Rows of places.json become targets: { id, kind, mouth, out, size, sips, hover: {at, yaw, pitch}, drink: {…} }. */
export function targetsFrom({ kinds, flowers, heroes, poses }) {
  const list = flowers.map(([k, x, y, z, lx, ly, lz, room], id) => {
    const kind = kinds[k], mouth = [x, y, z], out = unit([lx, ly, lz]), back = Math.min(BACK[kind], room + 5)
    // the beak hangs a little under the eye, so the eye stays a little above the middle of the flower
    const hover = add(add(mouth, scale(out, back)), [0, 0.4, 0]), drink = add(add(mouth, scale(out, DEEP[kind])), [0, kind === 'hibiscus' ? 1.7 : 0.4, 0])      // over the column of a hibiscus, not into it
    // a floret of the pink head is not much wider than the beak: there the beak and not the eye lies on its axis
    return { id: `f${id}`, kind, mouth, out, size: SIZE[kind], sips: 2, hover: pose(hover, mouth), drink: kind === 'tiny' ? dip(add(add(mouth, scale(out, 0.35)), [0, 0.09, 0]), scale(out, -1)) : pose(drink, mouth) }
  })
  const film = (id, kind, size, hover, drink, extra = {}) => { const h = heroes[id], out = unit(turn(h.turn, [0, 1, 0])); list.push({ id, kind, hero: true, mouth: h.at, out, size, sips: 4, hover, drink, ...extra }) }
  const p = heroes.passionflower.at, po = unit(turn(heroes.passionflower.turn, [0, 1, 0])), f = heroes.fuchsia.at
  // from below and 31 degrees off its axis: the beak goes in between two anthers to the ring where the nectar stands, and petals and light stay in the picture
  const low = unit(sub(scale(po, po[1]), [0, 1, 0]))
  film('passionflower', 'passion', 6, poses.passionflower, dip(add(p, add(scale(low, 0.345), scale(po, 0.2))), scale(add(scale(po, Math.cos(0.54)), scale(low, Math.sin(0.54))), -1)))
  film('fuchsia', 'fuchsia', 5, poses.fuchsia, pose(add(f, [0.86, -6.38, 2.81]), add(f, [0.95, -4.33, 0.62])), { mouth: add(f, [1.0, -5.2, 0.27]) })      // from below into the skirt of the larger one
  film('red_flower', 'red', 8, poses.red_hover, poses.red_drink, { mouth: [43.6, 16.7, -313.7], after: poses.anther })
  film('second_flower', 'hibiscus', 7, poses.second_hover, poses.second_drink, { mouth: [-22.2, 12.0, -399.9] })
  list.push({ id: 'mirror', kind: 'mirror', hero: true, mouth: heroes.hanging_drop.at, out: [0, 0, 1], size: 2.5, sips: 0, hover: poses.drop, drink: null })
  list.push({ id: 'great_drop', kind: 'mirror', hero: true, mouth: [-1.3, 21.2, -785], out: [0, 0, 1], size: 2.5, sips: 0, hover: poses.great_drop, drink: null })
  list.push({ id: 'last_flower', kind: 'last', hero: true, mouth: [9.4, 26, -1027], out: [0, -0.9, 0.4], size: 14, sips: 0, hover: poses.valley, drink: null })
  return list
}

const SLIM = { at: [7.5, 23.8, -996], yaw: -0.03, pitch: 0.055 }
/**
 * The last flower as it suits the picture. hover: where we hang before it; perch: where the butterfly spreads its wings and waits. half: half the picture's width as an angle.
 * A wide picture has the film's own place: the flower on the right, the waterfall on the left and the butterfly below that. A narrow one, from 4:3 to an upright phone, shows all three from
 * ten centimetres further back and a little to the right: there the whole flower fits in beside the waterfall. The butterfly waits a little further away in it, between the waterfall and our beak.
 */
export function arrival(film, half) {
  const k = smooth(0.64, 0.46, half), at = mix(film.at, SLIM.at, k), yaw = lerp(film.yaw, SLIM.yaw, k), pitch = lerp(film.pitch, SLIM.pitch, k)
  return { hover: { at, yaw, pitch }, perch: add(at, scale(forward(yaw - lerp(0.36, 0.25, k), -0.24), lerp(23, 29, k))) }
}

/** The best place for a butterfly beside a flower or a drop: near its edge, where the air is free, and so far from where we hang that its wings hide nothing. */
export function beside(t, clear) {
  const { out, mouth, size } = t, side = unit(Math.abs(out[1]) > 0.8 ? [1, 0, 0] : [out[2], 0, -out[0]]), up = unit([side[1] * out[2] - side[2] * out[1], side[2] * out[0] - side[0] * out[2], side[0] * out[1] - side[1] * out[0]]), far = size * 0.8 + 4
  let best = null
  for (let k = 0; k < 36; k++) {
    const a = (k / 12) * 2 * Math.PI, at = add(add(mouth, scale(out, [4, 0, -4][Math.floor(k / 12)])), add(scale(side, Math.cos(a) * far), scale(up, Math.sin(a) * far))), good = Math.min(clear(at), 7) + 0.8 * Math.min(distance(at, t.hover.at), 15)
    if (!best || good > best.good + 0.01) best = { at, good }
  }
  return best.at
}

/**
 * The target the player means: near the look point, within reach, and with a free way. open(t) says whether it still counts.
 * dir is where the look point points; keep is the target chosen a moment ago, which holds on a little;
 * here is where we are; sated: we have had enough of it, so whatever we look at beyond it comes first.
 */
export function choose(targets, eye, dir, { clear, open = () => true, reach = FEEL.reach, keep = null, here = null, sated = false }) {
  const close = []
  for (const t of targets) {
    if (!open(t)) continue
    const far = distance(eye, t.hover.at)
    if (far > reach * (t === keep ? 1.04 : 1)) continue
    const m = sub(t.mouth, eye), l = length(m), off = Math.acos(Math.min(1, dot(m, dir) / (l || 1))), wide = Math.atan(t.size / Math.max(l, 1))
    const miss = Math.max(0, off - (sated && t === here ? Math.min(wide * 0.55, 0.14) : wide * 0.55)), limit = Math.max(0.05, 0.13 - l * 0.0004)
    if (miss > limit * (t === keep ? 1.5 : 1)) continue
    close.push({ t, far, score: miss + off * 0.25 + far * 0.0004 - (t === keep ? 0.04 : 0) - (t.hero ? 0.012 : 0) + (sated && t === here ? 0.12 : 0) })
  }
  close.sort((a, b) => a.score - b.score)
  for (const c of close.slice(0, 5)) {
    if (c.t === here || c.far < 1) return { target: c.t, far: c.far, via: null, air: 99 }
    const seen = narrowest(eye, null, add(c.t.mouth, scale(c.t.out, 5)), clear, 12)
    if (seen < 0.35 && !c.t.hero) continue                       // hidden behind leaves
    const way = route(eye, c.t.hover.at, clear, 5)
    if (way.air >= 0.8 || c.t.hero) return { target: c.t, far: c.far, via: way.via, air: way.air }
  }
  return null
}
