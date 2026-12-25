// The sound of the game: the film's own sounds, driven by the flight. Plain Web Audio, no library.
//
//   const sound = new Sound('./assets/sound/')
//   sound.load()                                  fetches and decodes, the first flower first. The game does not wait for it.
//   sound.volume(0 to 1)                          at any time, also before load()
//   on every pointerup, touchend and keydown:     sound.start()        a browser allows sound only from a gesture, and may refuse; the game then goes on in silence
//   every frame:                                  sound.update(now)    now: see follow()
//                                                 sound.place('other', { right, up, ahead }, { rate, beat, dt })      the other bird, in cm as our head sees it; null when it is gone
//   when something happens:                       sound.zip(seconds, cm)   sound.play('sip')          'sip' takes one of sip_1 to sip_4, never the same twice in a row
//
// follow() and heard() hold the film's numbers, from its src/sound.py.
import { TAU, clamp, smooth } from './maths.js'

/** How deep we are in a flower, 0 to 1. along: cm from the stalk towards the mouth, off: cm beside that axis. The long pink flowers, then the open red one. New: a back wall, because a player may cross the axis behind the flower. */
const wall = (along) => smooth(-6, -1, along)
export const inTrumpet = (along, off) => wall(along) * (1 - smooth(17, 31, along)) * (1 - smooth(5, 14, off))
export const inBloom = (along, off) => 0.62 * wall(along) * (1 - smooth(5, 15, along)) * (1 - smooth(5, 11, off))

/** How fast a wing moves, 0 to 1. The film's sound is a quarter beat late here; this follows the wing you see. */
const strokeAt = (beat) => Math.abs(Math.sin(TAU * beat)) ** 1.3
/** 0 when time runs, 1 when it hangs at 1/42. */
const hang = (rate) => clamp(-Math.log(rate) / Math.log(42))

/** Everything that follows the flight. A volume of 1 is the calm hover of the film, a pitch of 1 is the file as it is. */
function follow({
  rate = 1,               // the world's clock: 1, down to 1/42 when time hangs
  rain = rate ** 1.455,   // the rain's clock: 1, down to 1/230
  beat = 0,               // where our wings are in their stroke, in beats, the same number that draws them: they stand still at 0 and 0.5 and are fastest in between
  speed = 0,              // ours, cm/s
  close = 1,              // how much nearer than usual things go by: 3.1 in the last dive, between the petals
  side = 0,               // the share of it that goes sideways as our head sees it, -1 left to 1 right
  inside = 0,             // depth in a flower
  raining = 0,            // 0 outside the rain, 1 in it
  open = 0,               // 1 over the valley
  hunger = 0,             // 1 when we are about to faint. New: the film's bird never starves
  long = 0,               // 1 when time has hung for a while. New: the film stays three seconds, a player may stay a minute
} = {}) {
  const slow = hang(rate), load = clamp(speed / 420) * rate, air = clamp((speed * close) / 900, 0, 1.2), thin = rain ** 0.42
  const pitch = (rate ** 0.36 + (9 / 43) * load) * (1 - 0.12 * hunger), push = (1 + 0.8125 * load) * (1 - 0.3 * hunger), stroke = strokeAt(beat)
  return {
    pitch, hover: push * Math.sqrt(1 - slow) * (1 - 0.72 * inside), flower: push * Math.sqrt(1 - slow) * 0.95 * inside,          // 43 beats a second, 52 in a dash, 11 when time hangs
    slowPitch: pitch / (11.2 / 43), slow: Math.sqrt(slow) * (0.104 + 0.896 * stroke) * (1 - 0.45 * long),          // the strokes you see are the strokes you hear
    rushHz: 220 + 2900 * air ** 0.75, rush: 0.787 * air ** 1.25 * (1 - 0.45 * inside), rushPan: 0.75 * side * clamp(speed / 200),          // for noise of RMS 1 behind two band filters of Q 0.8
    forest: 1 - 0.94 * slow, rainPitch: thin, rain: raining * (0.88 * thin + 0.12), valley: open,
    dry: 1 - inside, dull: 0.75 * inside,          // the world outside: straight, and through a low pass of 420 Hz
  }
}

/** Something at a place, as we hear it. closing: change of its distance in cm/s, minus when it comes nearer. Doppler eight times stronger than real, as in the film. */
function heard({ right, up, ahead }, closing = 0, rate = 1) {
  const far = Math.hypot(right, up, ahead), near = Math.min(15 / Math.max(far, 6), 2.2)
  return { far, near, pan: clamp((1.15 * right) / (far + 4), -1, 1), gain: near ** 1.25, pitch: rate ** 0.36 * clamp(1 - (8 * closing) / 34300, 0.7, 1.4) }
}

const FIVE = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3]
const FIRST = ['hover', 'flower', 'sip_1', 'sip_2', 'sip_3', 'sip_4', 'zip_1', 'stop_1'], FOLLOWS = ['hover', 'flower', 'slow', 'forest', 'rain', 'valley']

export class Sound {
  constructor(base, { context = null, random = Math.random } = {}) {
    Object.assign(this, { base, random, ctx: context, files: {}, data: new Map(), playing: new Map(), places: new Map(), said: new WeakMap(), last: {}, loops: {}, master: null, level: 1 })
  }

  /** Opening the sound device can stop the page for a moment: best done before anything moves. */
  open() { try { this.ctx ??= new AudioContext({ latencyHint: 'interactive' }) } catch (e) { console.warn('no sound', e) } }

  async load() {
    this.open(); if (!this.ctx) return
    try {
      this.files = (await (await fetch(this.base + 'sounds.json')).json()).sounds
      this.build()
      const bring = (n) => this.fetch(n).catch((e) => console.warn('no sound', n, e))      // one that does not arrive is missing alone
      await Promise.all(FIRST.map(bring))
      this.begin('hover', 'flower')          // together, so that they stay in step
      for (const n of Object.keys(this.files)) if (!FIRST.includes(n)) { await bring(n); if (FOLLOWS.includes(n)) this.begin(n) }
    } catch (e) { console.warn('no sound', e) }
  }

  async fetch(name) {
    const buffer = await this.ctx.decodeAudioData(await (await fetch(this.base + this.files[name].file)).arrayBuffer()), x = buffer.getChannelData(0)
    let first = 0
    while (first < x.length - 1 && Math.abs(x[first]) < 0.004) first++          // some decoders leave the coder's 23 to 69 ms of silence in front
    this.data.set(name, { buffer, skip: Math.max(0, first / buffer.sampleRate - 0.002) })
  }

  gain(to, value) { const g = this.ctx.createGain(); g.gain.value = value; g.connect(to); return g }
  filter(to, type, hz, q) { const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; f.connect(to); return f }
  /** Move a value softly. Nothing is sent when it has not changed, or is no number: that would throw, and sound must never stop the game. */
  to(param, value, soft, when) { if (!Number.isFinite(value) || Math.abs(value - (this.said.get(param) ?? NaN)) <= 1e-4 * Math.abs(value)) return; this.said.set(param, value); param.setTargetAtTime(value, when, soft) }

  build() {
    const c = this.ctx, limit = c.createDynamicsCompressor(), T = -3, R = 20
    for (const [k, v] of Object.entries({ threshold: T, knee: 0, ratio: R, attack: 0.003, release: 0.12 })) limit[k].value = v
    limit.connect(this.gain(c.destination, 10 ** ((0.6 * (T - T / R)) / 20)))          // the browser's compressor turns everything up by this much on its own; here it goes down again
    this.master = this.gain(this.filter(limit, 'highpass', 22, -3.01), this.level)          // Q is in dB here: -3.01 is the flat one
    this.own = this.gain(this.master, 1)
    this.dry = this.gain(this.master, 1); this.dull = this.gain(this.master, 0)
    this.world = this.gain(this.dry, 1); this.world.connect(this.filter(this.dull, 'lowpass', 420, -3.01))
    for (const n of FOLLOWS) this.loops[n] = this.gain(this.files[n].bus === 'own' ? this.own : this.world, 0)
    // the rush of air: pink noise, made here, behind two band filters that move with our speed
    const n = 4 * c.sampleRate, pink = c.createBuffer(2, n, c.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const y = pink.getChannelData(ch), b = [0, 0, 0, 0, 0, 0]; let e = 0, was = 0
      for (let i = 0; i < n; i++) {
        const w = this.random() * 2 - 1
        b[0] = 0.99886 * b[0] + w * 0.0555179; b[1] = 0.99332 * b[1] + w * 0.0750759; b[2] = 0.969 * b[2] + w * 0.153852; b[3] = 0.8665 * b[3] + w * 0.3104856; b[4] = 0.55 * b[4] + w * 0.5329522; b[5] = -0.7616 * b[5] - w * 0.016898
        y[i] = b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + was + w * 0.5362; was = w * 0.115926; e += y[i] * y[i]
      }
      const k = 1 / Math.sqrt(e / n)
      for (let i = 0; i < n; i++) y[i] *= k
    }
    const s = c.createBufferSource(), side = c.createStereoPanner(), loud = this.gain(side, 0), b2 = this.filter(loud, 'bandpass', 220, 0.8), b1 = this.filter(b2, 'bandpass', 220, 0.8)
    side.connect(this.own); s.buffer = pink; s.loop = true; s.connect(b1); s.start()
    this.air = { side, loud, bands: [b1, b2] }
  }

  loop(name, to, at, from = 0) {
    const s = this.ctx.createBufferSource(), f = this.files[name]
    Object.assign(s, { buffer: this.data.get(name).buffer, loop: true, loopStart: f.loopStart, loopEnd: f.loopEnd })
    s.connect(to); s.start(at, f.loopStart + from * (f.loopEnd - f.loopStart))
    return s
  }
  /** Loops that follow the flight. Several at once start on the same sample; one alone starts anywhere, so no two runs begin with the same bird call. */
  begin(...names) { const at = this.ctx.currentTime + 0.02; for (const n of names) if (this.data.has(n)) this.playing.set(n, this.loop(n, this.loops[n], at, names.length > 1 ? 0 : this.random())) }

  /** Call it from every gesture; it costs nothing when sound already runs. Nothing to wait for: before a gesture Chrome does not even answer, and a refusal only means silence. */
  start() { this.ctx?.resume().catch(() => {}) }
  get running() { return this.ctx?.state === 'running' }
  /** On visibilitychange. */
  hide(hidden) { if (hidden) this.ctx?.suspend().catch(() => {}); else this.start() }
  /** While the context sleeps nothing fades, so there it is set at once. */
  volume(v) { this.level = v; const g = this.master?.gain; if (!g) return; if (this.running) g.setTargetAtTime(v, this.ctx.currentTime, 0.05); else { g.cancelScheduledValues(0); g.value = v } }

  update(now, when = this.ctx?.currentTime) {
    if (!this.master) return
    const f = follow(now), loud = (n, v, soft) => this.to(this.loops[n].gain, v * this.files[n].gain, soft, when), pitch = (n, v) => this.playing.has(n) && this.to(this.playing.get(n).playbackRate, v, 0.02, when)
    loud('hover', f.hover, 0.015); loud('flower', f.flower, 0.015); loud('slow', f.slow, 0.015); loud('forest', f.forest, 0.1); loud('rain', f.rain, 0.05); loud('valley', f.valley, 0.05)
    pitch('hover', f.pitch); pitch('flower', f.pitch); pitch('slow', f.slowPitch); pitch('rain', f.rainPitch)
    for (const b of this.air.bands) this.to(b.frequency, f.rushHz, 0.01, when)
    this.to(this.air.loud.gain, f.rush, 0.01, when); this.to(this.air.side.pan, f.rushPan, 0.03, when); this.to(this.dry.gain, f.dry, 0.03, when); this.to(this.dull.gain, f.dull, 0.03, when)
  }

  /** A loop that hangs at a place, every frame; null takes it away. key lets one file sound at two places, as at the water tunnel. beat: where its wings are, for slow time. dt: the game's own step, because the audio clock moves in jumps. */
  place(key, spot, { name = key, rate = 1, beat = null, gain = 1, dt = 1 / 60 } = {}, when = this.ctx?.currentTime) {
    let p = this.places.get(key)
    if (!spot) { if (p) { p.loud.gain.setTargetAtTime(0, when, 0.08); p.s.stop(when + 0.6); this.places.delete(key) } return }
    const far = Math.hypot(spot.right, spot.up, spot.ahead)
    if (!p) {
      if (!this.data.has(name)) return
      const side = this.ctx.createStereoPanner(), loud = this.gain(side, 0), strokes = this.gain(loud, 0), call = this.gain(side, 0)
      side.connect(this.world)
      this.places.set(key, (p = { side, loud, strokes, call, s: this.loop(name, strokes, when, this.random()), file: this.files[name], far, closing: 0 }))
    }
    if (dt > 0) { p.closing += ((far - p.far) / dt - p.closing) * (1 - Math.exp(-dt / 0.03)); p.far = far }
    const h = heard(spot, p.closing, rate), slow = hang(rate), stroke = beat === null ? 1 : 0.2 + 1.8 * strokeAt(beat)
    this.to(p.side.pan, h.pan, 0.015, when); this.to(p.loud.gain, h.gain * gain, 0.012, when); this.to(p.call.gain, Math.min(1.2, h.near) * gain, 0.012, when)
    this.to(p.s.playbackRate, h.pitch, 0.012, when); this.to(p.strokes.gain, p.file.gain * (1 - slow + slow * stroke), 0.015, when)
  }

  /** One sound, now or after some seconds. at: the key of a place, so that a call comes from the bird and goes with it. from: seconds of the file left out at its beginning. Returns a handle with stop(), or null when there is nothing to play. */
  play(what, { gain = 1, pitch = 1, pan = 0, at = null, after = 0, from = 0, when = this.ctx?.currentTime } = {}) {
    const all = [...this.data.keys()].filter((n) => !this.files[n].loop && (n === what || n.replace(/_\d+$/, '') === what)), names = all.length > 1 ? all.filter((n) => n !== this.last[what]) : all
    if (!names.length) return null
    const name = (this.last[what] = names[Math.floor(this.random() * names.length)]), f = this.files[name], d = this.data.get(name), p = this.places.get(at), s = this.ctx.createBufferSource(), side = this.ctx.createStereoPanner()
    const loud = this.gain(p ? p.call : side, f.gain * gain)
    s.buffer = d.buffer; s.playbackRate.value = pitch; side.pan.value = pan
    side.connect(f.bus === 'touch' ? this.own : this.world); s.connect(loud); s.start(when + after, d.skip + from)
    s.onended = () => { loud.disconnect(); side.disconnect() }
    return { name, loud: loud.gain, stop: (t = this.ctx.currentTime) => { loud.gain.setTargetAtTime(0, t, 0.01); s.stop(t + 0.06) } }
  }

  /** A plucked note, the sound of the gold: the hanging drop's note from where it is loudest. step: so many steps above middle C in a scale of five notes, in which any two sound well together. */
  note(step, { gain = 1, pan = 0, after = 0, when = this.ctx?.currentTime } = {}) {
    const hz = 261.63 * FIVE[step % 5] * 2 ** Math.floor(step / 5), a = this.play('drop_pass', { gain: gain * (hz / 500) ** -0.35, pitch: hz / 196, pan, after, from: 0.36, when }); if (!a) return
    const g = a.loud, most = g.value; g.value = 0; g.setTargetAtTime(most, when + after, 0.003); g.setTargetAtTime(0, when + after + 0.03, 0.15)
  }

  /** A dash: the push now, the dead stop when the way is all but flown. Call stop() on what comes back when it ends early. */
  zip(seconds, cm, { inside = 0, pan = 0, pitch = 1, when = this.ctx?.currentTime } = {}) {
    const power = clamp(0.35 + (0.65 * cm) / 95), a = this.play('zip', { gain: power * (1 - 0.62 * inside), pitch, when }), b = this.play('stop', { gain: power, pan, pitch, after: 0.62 * seconds, when })
    return { stop: (t) => { a?.stop(t); b?.stop(t) } }
  }
}
