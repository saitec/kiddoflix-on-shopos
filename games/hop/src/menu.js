// The pages over the picture: the start with its five episodes, the break, and the end of an episode with a scene from the show.
import { EPISODES } from './levels.js'
import { icon } from './hud.js'
import { recall } from './store.js'

const $ = (id) => document.getElementById(id)
/** What an episode can bring, and what it has brought so far. */
export const best = (level) => recall('best', {})[level.id]
const total = (level, kind) => level.things.filter((t) => t.kind === kind).length

export class Menu {
  constructor(does) {
    this.does = does; for (const [i, l] of EPISODES.entries()) { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.style.setProperty('--hue', l.hue); b.innerHTML = `<img src="clips/${l.id}.jpg" alt="" width="320" height="180"><span class="name"><b>${i + 1}</b><span></span></span><span class="score"></span>`; b.querySelector('.name span').textContent = l.title; b.onclick = () => does('episode', i); li.append(b); $('episodes').append(li) }
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-does]'); if (b) does(b.dataset.does) })
    const clip = $('clip'); $('replay').onclick = () => { clip.currentTime = 0; clip.play().catch(() => {}) }; clip.onended = () => { $('replay').hidden = false }; clip.onplay = () => { $('replay').hidden = true }
  }
  phase(name) { document.documentElement.dataset.phase = name; for (const s of document.querySelectorAll('#cover section')) s.hidden = !s.dataset.for.split(' ').includes(name); const first = document.querySelector('#cover section:not([hidden]) .go'); if (name !== 'loading' && name !== 'playing') first?.focus({ preventScroll: true, focusVisible: false }) }
  fresh() { [...$('episodes').querySelectorAll('.score')].forEach((el, i) => { const l = EPISODES[i], b = best(l); el.innerHTML = b ? `${icon('star')}<span>${b.stars}/${total(l, 'star')}</span>` : ''; el.hidden = !b }); const next = this.next(); $('play').textContent = next === 0 && !best(EPISODES[0]) ? 'Play' : `Play episode ${next + 1}` }
  /** The first one that has not been finished. */
  next() { const i = EPISODES.findIndex((l) => !best(l)); return i < 0 ? 0 : i }
  loaded(u) { $('bar').value = u }
  results(level, run, record, last) {
    $('cheer').textContent = run.bumps === 0 ? 'Not a single bump!' : last ? 'What a show!' : 'You made it!'; $('what').textContent = level.title; $('sum').innerHTML = `${icon('star')}<b>${run.stars}</b> of ${total(level, 'star')}`; const m = total(level, 'mango'); $('fruit').hidden = !m; $('fruit').innerHTML = `${icon('mango')}<b>${run.mangoes}</b> of ${m}`; $('record').hidden = !record
    const clip = $('clip'); clip.poster = `clips/${level.id}.jpg`; clip.src = `clips/${level.id}.mp4`; $('replay').hidden = true; $('onward').textContent = last ? 'Play from the start' : 'Next episode'
  }
  show(quiet) { const clip = $('clip'); clip.muted = quiet; clip.play().catch(() => { $('replay').hidden = false }) }
  hide() { $('clip').pause() }
  mute(quiet) { $('clip').muted = quiet }
}
