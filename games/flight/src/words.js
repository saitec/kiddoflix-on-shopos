// What the game says. Fixed titles and the words on buttons are in index.html, the names of the encounters in encounters.js.
import { nearest } from './air.js'
import { distance, dot, sub } from './maths.js'
import { GOLD } from './gold.js'

export const HOW = {
  mouse: 'Move the mouse to look. Click to zip to the flower you look at. Hold to drink. Or use the arrow keys and space, and P to pause.',
  finger: 'Drag to look. Tap a flower to zip there. Hold it to drink.',
  keys: 'Look with the arrow keys. Press space to zip to a flower. Hold it to drink.',
}

const last = (s) => (s.sent >= s.wish ? `They all came: ${s.sent} butterflies. Press to dive in.` : `${s.sent} of ${s.wish} came. Press to dive in, or turn back for more.`)
const seen = (s, t, cm) => { const to = t.mouth.map((v, k) => v - s.bird.at[k]), far = Math.hypot(...to); return far < cm && to.reduce((a, v, k) => a + v * s.bird.ahead[k], 0) / far > Math.cos(0.8 * s.half) && s.sees(t.mouth) }
/** A metre and a half back, and with our back to the valley. */
const lost = (s) => { const { path } = s.places, { at } = nearest(path, s.bird.at); return at < s.progress - 6 && dot(sub(path[Math.min(Math.ceil(at) + 3, path.length - 1)], s.bird.at), s.bird.ahead) < 0 }
/** Help, once each, and only while it is of use. when and done look at the rules and at what just happened; while: where this is no longer so the line goes, but may come back; first: it does not wait for another line to end; keep: when another line stands there it comes right after that, if it is still so. */
export const HINTS = [
  { id: 'last', first: true, say: last, when: (s) => s.bids, while: (s) => s.mode !== 'free' || s.visit?.id === 'last_flower', done: (s, on) => on('dive'), always: true },
  { id: 'gold', say: { mouse: 'Follow the gold. Click to zip to the flower it leads to.', finger: 'Follow the gold. Tap the flower it leads to.', keys: 'Follow the gold. Turn to the flower it leads to and press space.' }, when: (s) => s.mode === 'free' && s.zips === 0 && s.t > 0.4, done: (s, on) => on('zip') },
  { id: 'gaze', first: true, say: { mouse: 'The hummingbird darts aside. Follow it with your eyes.', finger: 'The hummingbird darts aside. Drag to follow it.', keys: 'The hummingbird darts aside. Follow it with the arrow keys.' }, when: (s, on) => on('stranger', 'comes'), done: (s, on) => on('stranger', 'races') || on('stranger', 'gone'), most: 8 },
  { id: 'thief', first: true, say: 'It takes your gold. Zip to where it waits and catch it.', when: (s) => s.stranger.state === 'waits' && s.stranger.loot > 0, done: (s, on) => on('stranger', 'caught') || on('stranger', 'gone'), most: 8 },
  { id: 'drink', say: { mouse: 'Hold the button to drink. Your gold becomes butterflies.', finger: 'Press and hold to drink. Your gold becomes butterflies.', keys: 'Hold space to drink. Your gold becomes butterflies.' }, when: (s) => s.mode === 'free' && s.sips === 0 && s.visit?.drink && s.holds(s.visit) && s.bird.speed < 3, while: (s) => s.mode !== 'free' || Boolean(s.visit?.drink && s.holds(s.visit)), done: (s, on) => on('sip') || on('zip') && s.sips > 0 },
  { id: 'sent', keep: true, say: (s) => `They fly ahead to the valley. Send ${s.wish} of them.`, when: (s, on) => on('sent') && s.from.gold > 0, still: (s) => s.sent < s.wish, done: (s) => s.sent >= s.wish, most: 6 },
  { id: 'enough', first: true, keep: true, always: true, say: (s) => `That makes ${s.wish}. Fly on, the valley is waiting.`, when: (s, on) => on('enough') && s.bird.at[2] > -900, done: () => false, most: 5 },
  { id: 'full', say: 'Your ring is full. Drink at the next flower and it counts double.', when: (s) => s.gold, done: (s) => !s.gold, most: 9 },
  { id: 'lost', first: true, keep: true, say: 'That brushed off your gold. Carry it past drops, webs and claws.', when: (s, on) => on('lost') && !on('faint'), still: (s) => !s.load, done: () => false, most: 6 },
  { id: 'weak', first: true, say: 'Hoppy was too tired to fly on. Drink first.', when: (s) => s.weak && s.mode === 'free', done: (s) => !s.weak, always: true, most: 7 },
  { id: 'tank', say: 'The ring is how strong Hoppy is. Follow the gold to a flower and drink.', when: (s) => s.mode === 'free' && s.tank < 0.34, done: (s, on) => on('sip') || s.tank > 0.5, most: 7 },
  { id: 'rich', say: 'Gold rises from a flower. It fills your ring at once.', when: (s) => s.mode === 'free' && s.sips > 0 && !s.gold && !s.stranger.here && [...s.rich].some((id) => seen(s, s.targets.find((t) => t.id === id), 105)), done: (s, on) => on('rich'), most: 7 },
  { id: 'rain', say: 'Time almost stands still. A broken ring means a drop is in your way.', when: (s) => s.slow >= 1 && s.mode === 'free', done: (s) => s.slow === 0, most: 6 },
  { id: 'back', say: 'The valley lies the other way. The blue butterfly leads you there.', when: (s) => s.mode === 'free' && lost(s), done: (s) => !lost(s), always: true, most: 6 },
  { id: 'way', say: { mouse: 'The blue butterfly dances where the gold leads. Click it to follow.', finger: 'The blue butterfly dances where the gold leads. Tap it to follow.', keys: 'The blue butterfly dances where the gold leads. Look at it and press space.' }, when: (s) => s.mode === 'free' && s.sips > 0 && Boolean(s.guide.sweep) && !s.stranger.here && !(s.guide.show < 3), done: (s, on) => on('follows'), most: 8 },
]

const ROADS = new WeakMap()
/** How much of the way lies behind us (0 to 1), and the words for the rest. It never gets longer again. */
export function togo({ places: { path }, progress, bird }) {
  if (!ROADS.has(path)) { const sums = [0]; for (let k = 1; k < path.length; k++) sums.push(sums[k - 1] + distance(path[k - 1], path[k])); ROADS.set(path, sums) }
  const sums = ROADS.get(path), i = Math.min(Math.floor(progress), path.length - 1), done = sums[i] + ((sums[i + 1] ?? sums[i]) - sums[i]) * (progress - i), all = sums.at(-1), m = Math.ceil((all - done) / 100)
  return { share: done / all, text: m > 1 && bird.at[2] > -932 ? `${m} m to the valley` : 'The valley' }
}

/** For the pause: how far this flight has come. */
export const stand = (s) => `${s.sent}${s.sent < s.wish ? ` of ${s.wish}` : ''} butterflies, ${togo(s).text.replace('The valley', 'over the valley')}.`

/** Where to look for an encounter that was missed. */
export const CLUES = {
  nectar: 'Drink from any flower.', web: 'Look for threads that shine between the first leaves.', mirror: 'Hang still in front of the big drop.', tunnel: 'Go between the two curtains of water.', pollen: 'Drink from the great red flower.',
  predator: 'One of the orchids is not a flower.', stranger: 'When the hummingbird darts aside, follow it with your eyes.', rain: 'Hang still while the drops do.', reveal: 'Leave the forest.', butterfly: 'Over the valley, wait until it opens its wings.',
}

export const TROUBLE = {
  webgl: ['This browser cannot draw the forest', 'The game needs WebGL 2, which is switched off or missing here. A current version of Chrome, Safari, Firefox or Edge has it.'],
  Missing: ['Part of the forest did not arrive', 'The connection was interrupted while the game was loading.'],
  lost: ['The picture is gone', 'The graphics of this device stopped. Load the game again to fly on.'],
  other: ['Something went wrong', 'The game could not start. Loading it again often helps.'],
}

const number = (n) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? String(n), some = (n, one, many) => `${n} ${n === 1 ? one : many}`
/** What brings one to each of the goals. */
const TIPS = { 100: 'Fly along the gold and drink at every flower it leads to.', 150: 'Fill the ring with fifteen grains before you drink: that counts double.', 200: 'Look for flowers that gold rises from: each of them fills your ring at once.', 250: 'Catch the hummingbird three times, miss no encounter and drink only with a full ring.' }
/** After a flight: the title, what it means, and where the butterflies came from. most: the best flight before this one. */
export function sum({ sent, wish, won, found, from }, most) {
  const next = GOLD.goals.find((n) => n > Math.max(sent, most)), best = most && sent > most ? ' It is your best flight.' : most > sent ? ` Your best flight brought ${most}.` : ''
  const said = won ? `You were asked for ${wish}, and they all came.` : `${wish - sent} more and you have the ${wish}.`, tip = next ? (won ? `Next: ${next}. ${TIPS[next]}` : TIPS[next]) : won ? 'The valley can hold no more.' : TIPS[wish]
  const parts = [from.gold && `${from.gold} for gold`, from.found && `${from.found} for ${number(found.length)} encounter${found.length === 1 ? '' : 's'}`, from.chase && `${from.chase} for catching the hummingbird`, from.away && `${from.away} for getting away from the mantis`].filter(Boolean)
  return { title: some(sent, 'butterfly', 'butterflies'), text: `${said}${best}`, tip, from: parts.length ? `${parts.join(', ')}.` : '' }
}
/** On the first page, for those who have flown before. */
export const best = (most, wish) => (most ? (most >= GOLD.goals.at(-1) ? `Your best flight brought all ${most}.` : `Your best flight brought ${most}. Now send ${wish}.`) : '')
