// What lies on top of the picture before, between and after the flights.
import { ENCOUNTERS } from './encounters.js'
import { CLUES, HOW, TROUBLE, sum } from './words.js'

const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>'

export class Menu {
  /** act: what each button does, by the name in its data-does. */
  constructor(root, act) {
    this.root = root; this.cover = root.querySelector('#cover'); this.clip = root.querySelector('#clip'); this.replay = root.querySelector('#replay'); this.parts = [...this.cover.querySelectorAll('[data-for]')]
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-does]'); if (b && !b.disabled && !(b.dataset.does === 'again' && performance.now() < this.early)) act[b.dataset.does]?.(e) })
  }

  /** The show itself, for as long as somebody watches. */
  watch(sound) { const { clip, replay } = this; clip.muted = !sound; clip.onended = () => { replay.hidden = false }; clip.currentTime = 0; clip.play().then(() => { replay.hidden = true }, () => {}) }

  show(phase) {
    if (phase !== 'results') { this.clip.pause(); this.replay.hidden = false }
    this.root.dataset.phase = phase; this.cover.inert = phase === 'flying'
    if (phase === 'flying') return                             // the page before it stays as it was while it fades: data-page says which one
    this.root.dataset.page = phase; this.cover.scrollTop = 0; this.early = performance.now() + 900      // while the results fade in, a press was still meant for the flight
    for (const p of this.parts) p.hidden = !p.dataset.for.split(' ').includes(phase)
    if (phase !== 'loading') this.cover.querySelector('section:not([hidden]) .go')?.focus({ preventScroll: true })
  }

  how(by) { for (const p of this.root.querySelectorAll('.how')) p.textContent = HOW[by] }
  /** What the best flight came to, on the first page; where we are now, on the page of the pause. */
  best(text) { this.root.querySelector('#best').textContent = text }
  rest(text) { this.root.querySelector('#now').textContent = text }
  loaded(share) { this.cover.querySelector('progress').value = share }
  get open() { return !this.cover.querySelector('[data-does=play]').disabled }
  ready() { const b = this.cover.querySelector('[data-does=play]'); b.disabled = false; b.textContent = 'Play' }
  press(what, on) { for (const b of this.root.querySelectorAll(`[data-does=${what}]`)) b.setAttribute('aria-pressed', on) }

  /** most: the most butterflies of any flight before this one. */
  results(over, most) { for (const [id, text] of Object.entries(sum(over, most))) this.root.querySelector(`#${id}`).textContent = text; this.list(over) }
  list(over) {
    const found = ([id]) => over.found.includes(id), all = [...ENCOUNTERS.filter(found), ...ENCOUNTERS.filter((e) => !found(e))]      // what is still to be found stands together, with its clues
    this.root.querySelector('#moments').innerHTML = all.map(([id, name]) => (over.found.includes(id) ? `<li data-found>${CHECK}${name}</li>` : `<li><span></span>${name}<small>${CLUES[id]}</small></li>`)).join('')
  }

  trouble(e) {
    const [what, remedy] = TROUBLE[TROUBLE[e.name] ? e.name : /webgl/i.test(String(e)) ? 'webgl' : 'other']
    this.root.querySelector('#trouble').textContent = what; this.root.querySelector('#remedy').textContent = remedy
  }
}
