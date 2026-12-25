// What stands over the picture while he runs: hearts, stars, mangoes, the way, and a word of help at the start.
const $ = (id) => document.getElementById(id)
/** The path of a heart, a star and a mango on a field of 24 by 24. */
export const ICONS = { heart: 'M12 21C5 15.8 2 12.4 2 8.4 2 5.3 4.4 3 7.3 3 9.2 3 11 4 12 5.6 13 4 14.8 3 16.7 3 19.6 3 22 5.3 22 8.4 22 12.4 19 15.8 12 21Z', star: 'M12 1.8l3 6.4 7 .9-5.1 4.9 1.3 7-6.2-3.4L5.8 21l1.300-7L2 9.100l7-.9z', mango: 'M14 5.500C19 5 21.500 9 20.500 13.500 19.500 18.500 15 22 10 21.500 5.500 21 2.500 17.500 3.500 13 4.500 8.500 9 6 14 5.500ZM13.200 5C13 3 14.500 1.500 18 1.500 17.800 4 16 5.200 13.200 5Z' }
export const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`

export class Hud {
  constructor() { this.shown = {} }
  open(level) { this.level = level; this.all = level.things.filter((t) => t.kind === 'star').length; this.fruit = level.things.filter((t) => t.kind === 'mango').length; this.shown = {}; $('mangoes').innerHTML = icon('mango').repeat(this.fruit); $('mangoes').hidden = !this.fruit; $('hearts').innerHTML = icon('heart').repeat(3); $('gate').style.left = `${(100 * (level.gates[0] ?? 0)) / level.length}%` }
  /** Only what has changed is written. */
  set(name, value, write) { if (this.shown[name] !== value) { const first = this.shown[name] === undefined; this.shown[name] = value; write(value, first) } }
  bounce(el) { if (el.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(0.94)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }) }
  update(run) {
    this.set('stars', run.stars, (n, first) => { $('stars').lastElementChild.textContent = n; if (!first) this.bounce($('stars').firstElementChild) })
    this.set('hearts', run.hearts, (n, first) => { [...$('hearts').children].forEach((h, i) => h.classList.toggle('gone', i >= n)); $('hearts').setAttribute('aria-label', `${n} of 3 hearts`); if (!first) this.bounce($('hearts')) })
    this.set('mangoes', run.mangoes, (n, first) => { [...$('mangoes').children].forEach((h, i) => h.classList.toggle('gone', i >= n)); if (!first) this.bounce($('mangoes')) })
    this.set('way', Math.round(Math.max(0, Math.min(1, run.s / this.level.length)) * 500) / 5, (p) => { $('done').style.transform = `scaleX(${p / 100})`; $('here').style.left = `${p}%` })
  }
  say(text, seconds = 4) { const el = $('line'); el.textContent = text; el.classList.add('on'); clearTimeout(this.timer); this.timer = setTimeout(() => el.classList.remove('on'), seconds * 1000) }
  quiet() { clearTimeout(this.timer); $('line').classList.remove('on') }
}
