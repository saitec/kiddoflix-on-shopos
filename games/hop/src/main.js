// From the first byte to the last bow: load, choose, play, cheer. The phase stands on the html tag, and the style sheet shows what belongs to it.
import { EPISODES } from './levels.js'
import { Hud } from './hud.js'
import { Input } from './input.js'
import { Menu, best } from './menu.js'
import { Pilot, Run } from './rules.js'
import { Sound, TUNES } from '../engine/sound.js'
import { Stage } from './stage.js'
import { keep, recall } from './store.js'
import { toward } from '../engine/maths.js'

const root = document.documentElement, $ = (id) => document.getElementById(id), ask = new URLSearchParams(location.search); root.dataset.alive = '1'
let phase = 'loading', stage, run, index = 0, busy = false, last = 0, fade = 1, goal = 1, over = 0, pilot = null, snore = 0, hinted = false
const hud = new Hud(), sound = new Sound(), menu = new Menu(does), input = new Input($('frame'), (what) => { if (what === 'press') { sound.wake(); if (phase === 'playing' && hinted) { hinted = false; setTimeout(() => hud.quiet(), 900) } } else if (what === 'pause') { if (phase === 'playing') does('pause'); else if (phase === 'paused') does('resume') } else does(what) })

function trouble(title, text) { phase = 'trouble'; menu.phase(phase); $('trouble').textContent = title; $('remedy').textContent = text }
function to(name) { phase = name; if (stage) stage.low = name === 'results'; menu.phase(name); input.clear(); sound.hush(name === 'paused' || name === 'results') }
function settings() { sound.set(recall('sound', true)); for (const b of document.querySelectorAll('[data-does=sound]')) b.setAttribute('aria-pressed', sound.on); menu.mute(!sound.on); stage.calm = recall('calm', matchMedia('(prefers-reduced-motion: reduce)').matches); document.querySelector('[data-does=calm]').setAttribute('aria-pressed', stage.calm) }
const dark = (on) => new Promise((yes) => { goal = on ? 1 : 0; const t = setInterval(() => { if (Math.abs(fade - goal) < 0.03 || document.hidden) { fade = goal; clearInterval(t); yes() } }, 30) })

/** Through the dark into another episode. */
async function enter(i, name) {
  if (busy) return; busy = true
  try { await dark(true); if (i !== index || !run) { index = i; run = null; await stage.open(EPISODES[i]) } run = new Run(EPISODES[i]); if (name === 'playing') begin(); else to(name); stage.jump = true; stage.facing = undefined; stage.sparks.life.fill(0); goal = 0 } catch (e) { console.error(e); trouble('Part of the show did not arrive', 'The connection was interrupted. Load the page again to carry on.') } finally { busy = false }
}
function begin() { const l = EPISODES[index]; hud.open(l); to('playing'); sound.sing(TUNES[l.id]); hud.say(input.keyboard ? l.hint.key : l.hint.finger, 7); hinted = true; over = 0; snore = 3 }

async function does(what, i) {
  sound.wake(); if (what !== 'press') sound.hear(what === 'play' || what === 'episode' || what === 'next' ? 'go' : 'tap')
  if (what === 'sound') { keep('sound', !sound.on); settings() } else if (what === 'calm') { keep('calm', !stage.calm); settings() } else if (what === 'reload') location.reload()
  else if (what === 'play') enter(menu.next(), 'playing'); else if (what === 'episode') enter(i, 'playing')
  else if (what === 'pause') to('paused'); else if (what === 'resume') to('playing')
  else if (what === 'again') { menu.hide(); enter(index, 'playing') } else if (what === 'next') { menu.hide(); enter((index + 1) % EPISODES.length, 'playing') }
  else if (what === 'home') { menu.hide(); menu.fresh(); sound.sing(TUNES[EPISODES[index].id]); enter(index, 'menu') }
}
function finished() { const l = EPISODES[index], was = best(l), record = Boolean(was) && run.stars > was.stars; if (!was || run.stars > was.stars) keep('best', { ...recall('best', {}), [l.id]: { stars: run.stars } }); menu.results(l, run, record, index === EPISODES.length - 1); menu.fresh(); to('results'); menu.show(!sound.on) }

function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; fade += (goal - fade) * toward(9, dt); if (Math.abs(goal - fade) < 0.004) fade = goal; if (!run || document.hidden || stage.lost) return
  let events = []; input.poll()
  if (phase === 'playing') {
    events = run.step(dt, pilot ? pilot.think(run, dt) : input.take()); for (const e of events) sound.hear(e.name); hud.update(run)
    if (events.some((e) => e.name === 'gate')) hud.say('Halfway! If you tumble, you start again here.', 3)
    if (run.state === 'out') { over += dt; if (over > 1.1 && goal === 0) { goal = 1; dark(true).then(() => { run.begin(run.from); over = 0; stage.jump = true; goal = 0; hud.say('Up you get!', 2) }) } }
    if (run.state === 'done') { over += dt; if (over > 2.9) { over = -99; finished() } }
    const bear = run.things.find((t) => t.look === 'bear' && Math.abs(t.s - run.s) < 11); snore -= dt; if (bear && snore < 0) { snore = 3.4; sound.hear('snore') }
  }
  if (phase !== 'paused') { stage.update(dt, run, events, phase === 'menu' || phase === 'loading' ? 'menu' : run.state === 'done' ? 'cheer' : 'play') } else if (now % 200 > 20) return
  stage.lens.passes.last.uniforms.uFade.value = fade; stage.draw(); if (phase === 'playing') stage.pace(dt)
}

try {
  stage = new Stage($('view'), './'); if (ask.has('bot')) pilot = new Pilot(); settings(); menu.fresh(); index = menu.next(); stage.files.size
  const names = ['hoppy']; menu.loaded(0.05); await Promise.all(names.map((n) => stage.file(n))); menu.loaded(0.3); await stage.wake(); await document.fonts?.load('800 40px "Baloo 2"').catch(() => {}); await stage.open(EPISODES[index], (u) => menu.loaded(0.3 + 0.7 * u)); run = new Run(EPISODES[index]); requestAnimationFrame(frame); to('menu'); goal = 0; fade = 1; window.game = { stage, sound, get run() { return run }, get phase() { return phase }, does }
  // while the start page is being read, the rest of the cast comes in
  for (const n of ['tiger', 'monkey', 'giraffe', 'elephant', 'bear']) await stage.file(n).catch(() => {})
} catch (e) { console.error(e); if (/fetch|load|arrive|network/i.test(e.message)) trouble('Part of the show did not arrive', 'The connection was interrupted while the game was loading.'); else trouble('This browser cannot draw the show', 'The game needs a current version of Chrome, Safari, Firefox or Edge, with graphics acceleration switched on.') }
document.addEventListener('visibilitychange', () => { sound.sleep(document.hidden); if (document.hidden && phase === 'playing' && !pilot) to('paused') }); addEventListener('blur', () => { if (phase === 'playing' && !pilot) to('paused') })
