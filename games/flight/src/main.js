// The one place that knows both the rules and the picture: it starts the game, steps it, and moves between menu, flight, pause and results.
import * as THREE from 'three'
import { Air } from './air.js'
import { Ears } from './ears.js'
import { wish } from './gold.js'
import { Hud } from './hud.js'
import { Input } from './input.js'
import { TOTAL, count, grab, grabJSON, onArrival } from './load.js'
import { clamp, toward } from './maths.js'
import { Menu } from './menu.js'
import { beat } from './pace.js'
import { Sound } from './sound.js'
import { Stage } from './stage.js'
import { Store } from './store.js'
import { Story } from './story.js'
import { best, stand } from './words.js'

const ask = new URLSearchParams(location.search), base = './assets/', root = document.documentElement
root.dataset.alive = '1'                                      // until here index.html tells what went wrong
// Where the page can go from where it is.
const NEXT = { loading: ['menu', 'still', 'trouble'], menu: ['flying', 'trouble'], flying: ['paused', 'results', 'flying', 'trouble'], paused: ['flying', 'trouble'], results: ['flying', 'trouble'], trouble: ['menu', 'paused', 'results'], still: [] }

const store = new Store()
let phase = 'loading', game = null
let quiet = [], held = self !== top      // quiet: the times of pictures in which we draw nothing, for beat(): while the page loads, and while we rest, because the window may have gone to another screen meanwhile. held: inside another page Safari shows only every second picture until somebody presses something

const calm = matchMedia('(prefers-reduced-motion: reduce)'), calmly = () => store.data.calm ?? calm.matches
const menu = new Menu(root, {
  play: () => fly(true), again: () => fly(true), resume: () => fly(false), pause: () => go('paused'), reload: () => location.reload(), watch: () => menu.watch(store.data.sound),
  sound: () => hear(!store.data.sound), calm: () => { store.set({ calm: !calmly() }); menu.press('calm', calmly()) },
})

function go(next) {
  if (!NEXT[phase].includes(next)) return false
  phase = next; menu.show(phase); if (next === 'paused') { menu.rest(stand(game.story)); menu.how(game.input.by); root.removeAttribute('data-bare') }
  if (game) { game.input.awake = phase === 'flying'; if (phase !== 'flying') { game.input.unlock(); game.input.rest() } if (phase === 'paused' || phase === 'trouble') game.sound.hide(true) }
  return true
}

/** Into the air: a new flight, or on from the pause. Only from a click or a key, because that is when a browser gives us the mouse and the sound. */
function fly(anew) {
  const { story, input, sound, hud } = game
  if (!go('flying')) return
  input.moved = false; sound.start(); input.lock(); game.stage.canvas.focus({ preventScroll: true })
  if (anew) { story.wish = wish(store.data.most); story.begin(store.data.runs ? undefined : () => 0.5); hud.begin() }      // the first flight of all goes the film's way, later ones past other flowers
  if (held && game.stage.pacer.beat > 25) quiet = []
  held = false
}

function hear(on) { store.set({ sound: on }); menu.press('sound', on); menu.clip.muted = !on; game?.sound.volume(on ? 1 : 0); if (phase !== 'paused') game?.sound.start(); if (phase === 'flying') game.stage.canvas.focus({ preventScroll: true }) }

function fail(e) { console.error(e); root.dataset.failed = String(e); menu.trouble(e); go('trouble') }

async function start() {
  const began = performance.now()
  menu.show('loading')
  menu.best(best(store.data.most, wish(store.data.most))); menu.how(matchMedia('(pointer: coarse)').matches ? 'finger' : 'mouse'); menu.press('sound', store.data.sound); menu.press('calm', calmly())
  const got = { files: 0, forest: 0 }, bar = (what, share) => { got[what] = Math.min(1, share); menu.loaded(0.7 * got.files + 0.3 * got.forest) }      // the line under the title
  onArrival((bytes) => bar('files', bytes / TOTAL))
  const gl = document.createElement('canvas').getContext('webgl2'); if (!gl || !['', '_half'].some((h) => gl.getExtension(`EXT_color_buffer${h}_float`))) throw new Error('no WebGL 2 that can draw light brighter than white')
  const sound = new Sound(base + 'sound/'), ears = new Ears(sound); sound.open()
  const [places, ways, stage, bytes] = await Promise.all([grabJSON(base + 'places.json'), grabJSON(base + 'ways.json'), Stage.open(document.getElementById('view'), base, grabJSON(base + 'places.json')), grab(base + 'air.bin')])
  const story = new Story(places, new Air(new Uint8Array(bytes), places.air), { ways }), hud = new Hud(document.getElementById('hud'), story, store), input = new Input(stage.canvas)
  const part = (name) => stage.parts.find((p) => p.constructor.name === name)
  game = window.game = {
    THREE, stage, story, hud, input, sound, store,
    /** One step of the game. dt in seconds; given is what a player would do, as in Story.step, with aim as a place in the picture. */
    step(dt, given = input.take(dt)) {
      story.calm = calmly(); story.half = stage.half
      const events = story.step(dt, { ...given, aim: given.aim ? stage.rayAt(given.aim) : null }), still = calmly() ? 0 : 1
      input.over = Boolean(story.mark)
      stage.update(dt, story, events, still)
      hud.update(dt, story, events, stage, given.aim, input.by)
      ears.hear(story, story.view(still), dt, part('Self')?.beat, part('OtherBird')?.beat)
      return events
    },
    draw() { stage.draw() },
    film: (frame) => stage.film(frame), look: (...a) => stage.look(...a),
  }
  input.onLock = (locked) => { if (locked && phase !== 'flying') return input.unlock(); root.toggleAttribute('data-locked', locked); if (!locked && phase === 'flying') go('paused') }
  stage.told = (share) => bar('forest', share)
  await stage.wake()
  if (ask.has('film') || ask.has('still')) {
    await stage.furnish(); stage.forest.refine(Infinity, stage.quality.detail); go('still')
    if (ask.has('film')) { await stage.loadFilm(); game.film(Number(ask.get('film')) || 0); game.draw(); game.draw() }
    game.ready = performance.now() - began; root.dataset.ready = '1'; return
  }
  sound.volume(store.data.sound ? 1 : 0); sound.load()
  go('menu')
  await stage.furnish()
  menu.ready(); game.ready = performance.now() - began; root.dataset.ready = '1'
  if (location.hash === '#numbers') numbers()
}

/** Opened with #numbers the page tells how fast it runs, to be read off a phone. */
function numbers() {
  const p = document.body.appendChild(document.createElement('output')), from = performance.getEntriesByType('resource'); let frames = 0, worst = 0, before = performance.now(), since = before
  p.id = 'numbers'
  const tick = (now) => {
    requestAnimationFrame(tick); frames++; worst = Math.max(worst, now - before); before = now
    if (now - since < 1000) return
    const { stage } = game, sent = from.reduce((a, r) => a + r.encodedBodySize, 0)
    p.textContent = `${Math.round((frames * 1000) / (now - since))} pictures a second, slowest ${Math.round(worst)} ms, ${stage.lens.w} x ${stage.lens.h}, ${stage.level}, ${stage.quality.samples} samples. Ready after ${(game.ready / 1000).toFixed(1)} s, ${(count() / 1e6).toFixed(1)} MB read, ${(sent / 1e6).toFixed(1)} MB sent`
    frames = 0; worst = 0; since = now
  }
  requestAnimationFrame(tick)
}

let last = performance.now(), gone = 0, before = null          // gone: for how many seconds the graphics chip has been taken away; before: what we did when the page had to say so
function frame(now) {
  if (phase === 'still' || (phase === 'trouble' && !game)) return
  requestAnimationFrame(frame)
  const gap = (now - last) / 1000, dt = clamp(gap, 0, 0.1)
  last = now
  if (phase === 'loading') return quiet.push(now)
  const { stage, input } = game
  if (phase === 'paused') quiet = [...(quiet ?? []).slice(-12), now]
  else if (quiet) { if (quiet.push(now) < 5) return; stage.pacer.on(beat(quiet)); quiet = null }
  gone = stage.lost && !document.hidden ? gone + dt : 0
  if (gone > 4 && phase !== 'trouble') { before = phase === 'flying' ? 'paused' : phase; menu.trouble({ name: 'lost' }); go('trouble') }
  if (before && !stage.lost) { go(before); before = null }      // it came back after all
  if (document.hidden || stage.lost || phase === 'trouble' || !innerWidth || !innerHeight) return
  if (phase === 'paused') { if (stage.changed) { stage.changed = false; game.draw() } return }
  // long frames are cut into steps, so a zip never jumps over a leaf or a drop
  const n = Math.max(1, Math.ceil(dt / 0.021)), given = phase === 'flying' ? input.take(dt) : idle(dt)
  for (let k = 0; k < n; k++) {
    const end = game.step(dt / n, k ? { ...given, turn: [0, 0], pressed: false } : given).find((e) => e.name === 'end')
    if (end) { menu.results(end, store.keep(end)); go('results'); break }
  }
  game.draw(); stage.pace(gap)
}

/** In the flower the head follows the pointer a little. */
function idle(dt) {
  const p = game.input.point, g = game.story.glance, to = p && !calmly() ? [p[0] * 0.17, p[1] * 0.11] : [0, 0]
  return { turn: to.map((v, k) => (v - g[k]) * toward(2.2, dt) + g[k] * toward(0.7, dt)), drift: [0, 0, 0], aim: null, pressed: false, held: false }
}

document.addEventListener('visibilitychange', () => { game?.sound.hide(document.hidden || phase === 'paused'); if (document.hidden && phase === 'flying') go('paused') })
addEventListener('blur', () => { if (phase === 'flying') go('paused') })
for (const name of ['pointerup', 'touchend', 'keydown']) addEventListener(name, () => { if (game && phase !== 'paused') game.sound.start() })
addEventListener('keydown', (e) => {
  if (e.repeat && phase !== 'flying' && ['Space', 'Enter'].includes(e.code)) e.preventDefault()      // still held from the flight: it must not press the button that has just come
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
  if ((e.code === 'Escape' || e.code === 'KeyP') && phase === 'flying') go('paused')
  else if (e.code === 'KeyP' && phase === 'paused') fly(false)
  else if ((e.code === 'Enter' || e.code === 'Space') && phase === 'menu' && menu.open && document.activeElement === document.body) { e.preventDefault(); game.input.by = 'keys'; fly(true) }
  else if (e.code === 'KeyM') hear(!store.data.sound)
  else if (e.code === 'KeyH') root.toggleAttribute('data-bare')
})
requestAnimationFrame(frame)
start().catch(fail)
