// Sound, made on the spot: plucked strings, wooden bars, a soft bass and a shaker, in one small room. Nothing is loaded.
import { clamp } from './maths.js'

const SCALE = [0, 2, 4, 5, 7, 9, 11], hz = (n) => 440 * 2 ** ((n - 69) / 12)
/** A step of the major scale over a root, any number of octaves up or down. */
const step = (root, k) => root + 12 * Math.floor(k / 7) + SCALE[((k % 7) + 7) % 7]

export class Sound {
  constructor() { this.on = true; this.ctx = null; this.kept = new Map(); this.tune = null; this.chain = 0; this.last = 0 }

  /** Only after a press: browsers keep a page silent until then. */
  wake() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return }
    const A = window.AudioContext ?? window.webkitAudioContext; if (!A) return; const c = this.ctx = new A(), room = c.createConvolver(), n = Math.floor(c.sampleRate * 1.3), b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0, low = 0; i < n; i++) { low += ((Math.random() * 2 - 1) - low) * 0.35; d[i] = low * (1 - i / n) ** 3.2 } } room.buffer = b
    this.out = c.createGain(); this.out.gain.value = this.on ? 0.9 : 0; const press = c.createDynamicsCompressor(); press.threshold.value = -14; press.ratio.value = 4; this.out.connect(press); press.connect(c.destination); this.wet = c.createGain(); this.wet.gain.value = 0.5; room.connect(this.wet); this.wet.connect(this.out); this.room = room; this.music = c.createGain(); this.music.gain.value = 0.42; this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 9000; this.music.connect(this.tone); this.tone.connect(this.out); const send = c.createGain(); send.gain.value = 0.35; this.tone.connect(send); send.connect(room); this.tick = setInterval(() => this.ahead(), 60)
  }
  set(on) { this.on = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.05) }
  /** Away from the page, or paused: the music stands behind a door. */
  hush(quiet) { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone.frequency.setTargetAtTime(quiet ? 420 : 9000, t, 0.15); this.music.gain.setTargetAtTime(quiet ? 0.2 : 0.42, t, 0.2) }
  sleep(yes) { if (this.ctx) yes ? this.ctx.suspend() : this.ctx.resume() }

  /** A note as a finished piece of sound, kept for the next time. */
  note(kind, n) {
    const key = `${kind}${n}`; if (this.kept.has(key)) return this.kept.get(key); const c = this.ctx, rate = c.sampleRate, f = hz(n), long = kind === 'pluck' ? 1.5 : kind === 'bass' ? 0.9 : 1.1, b = c.createBuffer(1, Math.floor(rate * long), rate), d = b.getChannelData(0)
    if (kind === 'pluck') { const m = rate / f, line = new Float32Array(Math.ceil(m) + 2), len = Math.floor(m); let s = 0; for (let i = 0; i < len; i++) { s += ((Math.random() * 2 - 1) - s) * 0.55; line[i] = s } let p = 0, frac = m - len, was = 0; for (let i = 0; i < d.length; i++) { const a = line[p], q = line[(p + 1) % len], v = (a * (1 - frac) + q * frac) * 0.5 + was * 0.5; was = a; d[i] = a * 0.9; line[p] = v * 0.9965; p = (p + 1) % len } }
    if (kind === 'bar') for (let i = 0; i < d.length; i++) { const t = i / rate; d[i] = 0.55 * Math.sin(6.2832 * f * t) * Math.exp(-t * 5.5) + 0.20 * Math.sin(6.2832 * f * 3.98 * t) * Math.exp(-t * 16) + 0.08 * Math.sin(6.2832 * f * 9.8 * t) * Math.exp(-t * 34) }
    if (kind === 'bass') for (let i = 0; i < d.length; i++) { const t = i / rate, w = 6.2832 * f * t; d[i] = (0.7 * Math.sin(w) + 0.22 * Math.sin(2 * w) + 0.08 * Math.sin(3 * w)) * Math.exp(-t * 4.2) * Math.min(1, t * 160) }
    for (let i = 0; i < 200; i++) { d[d.length - 1 - i] *= i / 200 } this.kept.set(key, b); return b
  }
  play(b, { at = 0, gain = 0.4, to = this.out, rate = 1, pan = 0, wet = 0.3 } = {}) { const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), t = Math.max(c.currentTime, at || c.currentTime); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); let end = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); end = p } end.connect(to); if (wet && to === this.out) { const w = c.createGain(); w.gain.value = wet; end.connect(w); w.connect(this.room) } s.start(t); return s }
  /** A tone that bends. */
  bend(type, from, to, long, gain = 0.2, { at = 0, wobble = 0, soft = 0.008, wet = 0.25 } = {}) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + long); if (wobble) { const l = c.createOscillator(), w = c.createGain(); l.frequency.value = wobble; w.gain.value = from * 0.12; l.connect(w); w.connect(o.frequency); l.start(t); l.stop(t + long + 0.1) } g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + soft); g.gain.exponentialRampToValueAtTime(0.0008, t + long); o.connect(g); g.connect(this.out); const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.room); o.start(t); o.stop(t + long + 0.05) }
  /** Air: noise through a moving filter. */
  air(from, to, long, gain = 0.2, { at = 0, q = 1.2, type = 'bandpass', soft = 0.01 } = {}) { const c = this.ctx, t = c.currentTime + at; if (!this.hiss) { const b = this.hiss = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 } const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.hiss; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + soft); g.gain.exponentialRampToValueAtTime(0.0008, t + long); s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random()); s.stop(t + long + 0.05) }

  // ---- what is heard when something happens
  hear(name) {
    const c = this.ctx; if (!c || !this.on) return; const root = this.tune?.root ?? 60, bar = (k, at = 0, gain = 0.4) => this.play(this.note('bar', step(root + 12, k)), { at: c.currentTime + at, gain })
    if (name === 'hop') { this.bend('sine', 300, 640, 0.15, 0.16); this.air(900, 2600, 0.08, 0.05) }
    else if (name === 'flutter') for (let i = 0; i < 5; i++) this.air(700 + i * 160, 1500 + i * 200, 0.07, 0.13, { at: i * 0.055 })
    else if (name === 'land') { this.bend('sine', 150, 70, 0.09, 0.16); this.air(1400, 300, 0.06, 0.05) }
    else if (name === 'star') { const t = c.currentTime; this.chain = t - this.last < 0.9 ? Math.min(this.chain + 1, 14) : 0; this.last = t; const k = [0, 2, 4, 7, 9, 11, 14][this.chain % 7] + 7 * Math.floor(this.chain / 7); bar(k, 0, 0.34); bar(k + 7, 0.045, 0.12) }
    else if (name === 'mango') [0, 4, 7, 9, 11, 14].forEach((k, i) => bar(k, i * 0.065, 0.4))
    else if (name === 'spring') { this.bend('triangle', 130, 620, 0.42, 0.26, { wobble: 17 }); this.air(300, 1600, 0.2, 0.06) }
    else if (name === 'caught') this.bend('sine', 260, 130, 0.3, 0.16)
    else if (name === 'tossed') { this.bend('sawtooth', 311, 466, 0.5, 0.07, { wobble: 6, soft: 0.05 }); this.bend('sawtooth', 466, 622, 0.45, 0.06, { wobble: 7, soft: 0.05, at: 0.05 }); this.air(300, 2400, 0.5, 0.12) }
    else if (name === 'pop') { this.bend('sine', 900, 1900, 0.05, 0.22); this.air(5000, 2500, 0.05, 0.12); this.bend('sine', 420, 760, 0.14, 0.12, { at: 0.03 }) }
    else if (name === 'bump') { this.bend('triangle', 330, 110, 0.32, 0.26, { wobble: 11 }); this.air(700, 200, 0.12, 0.18); bar(-3, 0.05, 0.3); bar(-4, 0.17, 0.3) }
    else if (name === 'rolls') this.air(120, 260, 0.9, 0.16, { type: 'lowpass', soft: 0.3 })
    else if (name === 'gate') [4, 7, 11].forEach((k, i) => bar(k, i * 0.08, 0.36))
    else if (name === 'done') { [0, 2, 4, 7, 4, 7, 11, 14].forEach((k, i) => bar(k, i * 0.09, 0.42)); for (let i = 0; i < 16; i++) this.air(1500 + 900 * Math.random(), 1200, 0.05, 0.10, { at: 0.35 + i * 0.075 + 0.04 * Math.random(), q: 0.8 }) }
    else if (name === 'out') [4, 3, 2, 0].forEach((k, i) => bar(k - 7, i * 0.16, 0.4))
    else if (name === 'tap') bar(7, 0, 0.26); else if (name === 'go') [0, 4, 7].forEach((k, i) => bar(k, i * 0.06, 0.34))
    else if (name === 'snore') { this.air(140, 330, 1.1, 0.16, { type: 'bandpass', q: 5, soft: 0.5 }); this.bend('sine', 520, 980, 0.8, 0.025, { at: 1.25, soft: 0.2 }) }
  }

  // ---- the tune: chords in the strings, the melody in wood, written in steps of the scale
  sing(tune) { this.tune = tune; this.at = 0; if (this.ctx) this.when = this.ctx.currentTime + 0.12 }
  ahead() {
    const c = this.ctx, t = this.tune; if (!t || !this.on || c.state !== 'running') return; const eighth = 30 / t.beat; if (!this.when || this.when < c.currentTime - 0.3) this.when = c.currentTime + 0.05
    while (this.when < c.currentTime + 0.2) {
      const i = this.at++, k = i % 8, bar = Math.floor(i / 8), chord = t.chords[bar % t.chords.length], swing = k % 2 ? (t.swing ?? 0) * eighth : 0, at = this.when + swing, to = this.music, whole = Math.floor(bar / 8) % 4, line = t.lines[Math.floor(bar / 4) % t.lines.length], n = line[i % line.length]; this.when += eighth
      if (k % 4 === 0) this.play(this.note('bass', step(t.root - 24, chord + (k ? 4 : 0))), { at, gain: 0.62, to })
      if (k % 2 === 1 || k === 0) [0, 2, 4, 7].forEach((q, j) => this.play(this.note('pluck', step(t.root, chord + q)), { at: at + j * 0.012, gain: (k === 0 ? 0.2 : 0.13) * (0.85 + 0.3 * Math.random()), to, pan: -0.25 }))
      if (n !== null && n !== undefined && (whole !== 3 || k % 2 === 0)) { this.play(this.note('bar', step(t.root + 12, n)), { at, gain: 0.36, to, pan: 0.2 }); if (whole === 1) this.play(this.note('pluck', step(t.root + 12, n - 2)), { at, gain: 0.18, to, pan: 0.35 }) }
      if (whole > 0) { const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); if (!this.hiss) this.air(1000, 900, 0.01, 0.0001); s.buffer = this.hiss; f.type = 'highpass'; f.frequency.value = 6500; g.gain.setValueAtTime(k % 4 === 2 ? 0.10 : 0.045, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.05); s.connect(f); f.connect(g); g.connect(to); s.start(at, Math.random() * 0.9, 0.06) }
    }
  }
}
const _ = null
export const TUNES = {
  'sports-day': { root: 60, beat: 126, swing: 0.12, chords: [0, 0, 3, 4, 0, 5, 3, 4], lines: [[4, _, 4, 5, 4, _, 2, _, 4, _, 7, _, 4, _, _, _, 5, _, 5, 6, 5, _, 3, _, 4, 5, 4, 2, 1, _, _, _], [7, _, 7, 6, 5, _, 4, _, 2, 4, 5, _, 4, _, _, _, 3, _, 5, _, 4, _, 3, _, 2, _, 1, _, 0, _, _, _]] },
  'bubble-trouble': { root: 65, beat: 108, swing: 0.28, chords: [0, 5, 1, 4, 0, 5, 3, 4], lines: [[0, _, 2, _, 4, _, 7, _, 6, _, 4, _, 2, _, _, _, 1, _, 3, _, 5, _, 8, _, 7, _, 5, _, 4, _, _, _], [9, _, 7, _, 4, _, _, 5, 4, _, 2, _, 0, _, _, _, 3, 4, 5, _, 3, _, 1, _, 2, _, 1, _, 0, _, _, _]] },
  lunchbox: { root: 62, beat: 136, swing: 0, chords: [0, 3, 0, 4, 0, 3, 4, 0], lines: [[0, 0, 4, _, 4, 5, 4, _, 3, 3, 5, _, 5, _, 3, _, 4, 4, 7, _, 7, 6, 4, _, 1, 2, 3, _, 4, _, _, _], [7, _, 4, _, 7, _, 4, _, 8, _, 5, _, 3, _, 5, _, 6, _, 4, _, 3, _, 1, _, 0, _, 2, _, 0, _, _, _]] },
  'sleeping-principal': { root: 57, beat: 96, swing: 0.3, chords: [5, 2, 3, 0, 5, 2, 4, 4], lines: [[5, _, _, 7, 5, _, 4, _, 2, _, _, 4, 2, _, _, _, 3, _, _, 5, 3, _, 2, _, 0, _, 2, _, 4, _, _, _], [9, _, 7, _, 5, _, _, _, 6, _, 4, _, 2, _, _, _, 1, _, 3, _, 4, _, 6, _, 4, _, _, _, _, _, _, _]] },
  'show-and-tell': { root: 67, beat: 132, swing: 0.08, chords: [0, 4, 5, 3, 0, 4, 3, 4], lines: [[2, _, 4, _, 7, _, _, 7, 8, _, 6, _, 4, _, _, _, 5, _, 7, _, 9, _, 7, _, 5, _, 7, 5, 3, _, _, _], [7, 7, _, 7, 9, _, 7, _, 6, 6, _, 6, 8, _, 6, _, 5, _, 7, _, 5, _, 3, _, 4, _, 6, _, 7, _, _, _]] },
}
