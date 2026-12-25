// Mouse, finger and keys become one thing: where we look, where we shift, and one button that is pressed, held and let go.
//   Mouse: it looks around, and the middle of the picture aims. Where the browser does not give us the mouse for good, the pointer aims, and near the border of the picture it turns us, until it has rested there for two seconds.
//   Finger: drag to look, tap a flower to zip there, press and hold to drink; with two of them each does so for itself, so one thumb can look while the other taps.   Keys: arrows look, W A S D shift, R and F up and down, space is the button.
import { clamp, smooth, toward } from './maths.js'

const LOOK = { mouse: 0.0021, finger: 0.0046, keys: 2.1, edge: 1.7 }       // radians per pixel, per pixel, per second, per second
const HOLD = 0.19, SHIFT = 12, SHORT = 0.3, BORDER = 0.15                  // seconds and pixels that tell a tap from a hold and from a drag; with another finger on the glass only a short touch is a tap, so that a pinch is none; the share of the picture at each side that turns us when the pointer is free

export class Input {
  constructor(surface) {
    this.surface = surface; this.quiet = 0; this.awake = false                // asleep it only knows where the pointer is
    this.turn = [0, 0]; this.pressed = false; this.held = false; this.point = null; this.keys = new Set(); this.spin = [0, 0]
    this.by = matchMedia('(pointer: coarse)').matches ? 'finger' : 'mouse'
    this.fingers = new Map(); this.over = false; this.never = false; this.worked = false; this.let = -1e9      // over: the ring is on something, so a finger that rests there presses; anywhere else it may be about to look around. never: this browser does not give us the mouse; let: when it slipped away
    surface.addEventListener('pointerdown', (e) => this.down(e))
    addEventListener('pointermove', (e) => this.move(e)); addEventListener('pointerup', (e) => this.up(e)); addEventListener('pointercancel', (e) => this.up(e, true))
    addEventListener('keydown', (e) => this.key(e, true)); addEventListener('keyup', (e) => this.key(e, false))
    addEventListener('blur', () => this.rest()); this.inside = false; addEventListener('pointermove', () => { this.inside = true }); document.documentElement.addEventListener('pointerleave', () => { this.inside = false })
    document.addEventListener('pointerlockchange', () => { const had = this.locked; this.locked = document.pointerLockElement === surface; if (this.locked) this.worked = true; else { this.rest(); if (!this.gave) this.let = performance.now() } this.gave = false; if (had !== this.locked) this.onLock?.(this.locked) })
    document.addEventListener('pointerlockerror', () => this.refused())
    surface.addEventListener('contextmenu', (e) => e.preventDefault())
  }

  /** Without the mouse in our hand the pointer can reach the border of the picture. */
  get free() { return this.by === 'mouse' && !this.locked }
  refused() { if (this.worked) this.let = performance.now(); else this.never = true }
  /** Take hold of the mouse. Only from a click. Right after the player left with Escape a browser says no for a while, so we do not ask. */
  lock() {
    if (this.by !== 'mouse' || this.locked || this.never || performance.now() - this.let < 1300) return
    if (!this.surface.requestPointerLock) { this.never = true; return }
    try { this.surface.requestPointerLock()?.catch?.(() => this.refused()) } catch { this.refused() }
  }
  unlock() { if (document.pointerLockElement) { this.gave = true; document.exitPointerLock() } }
  rest() { this.moved = false; this.quiet = 0; this.held = false; this.pressed = false; this.tap = null; this.turn = [0, 0]; this.keys.clear(); this.fingers.clear(); this.spin = [0, 0] }

  place(e) { return [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2] }
  down(e) {
    if (!this.awake) return
    if (e.pointerType === 'mouse') {
      if (e.button) return
      this.by = 'mouse'; this.point = this.place(e); this.lock(); this.pressed = true; this.held = true
    } else {
      this.by = 'finger'; e.preventDefault()
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0, t: 0, at: this.place(e), long: false, alone: true })
      if (this.fingers.size > 1) for (const f of this.fingers.values()) f.alone = false
    }
  }
  move(e) {
    if (e.pointerType === 'mouse') { this.point = this.place(e); this.moved = true; this.quiet = 0; if (this.awake && this.locked) { this.turn[0] += clamp(e.movementX, -180, 180) * LOOK.mouse; this.turn[1] -= clamp(e.movementY, -180, 180) * LOOK.mouse } return }
    const f = this.fingers.get(e.pointerId)
    if (!f) return
    const dx = e.clientX - f.x, dy = e.clientY - f.y
    f.x = e.clientX; f.y = e.clientY; f.moved += Math.hypot(dx, dy); f.at = this.place(e)
    if (f.moved > SHIFT || f.long) { this.turn[0] += dx * LOOK.finger; this.turn[1] -= dy * LOOK.finger }
  }
  up(e, lost = false) {
    if (e.pointerType === 'mouse') { this.held = false; return }
    const f = this.fingers.get(e.pointerId)
    if (!f) return
    if (!f.long && !lost && f.moved <= SHIFT && (f.alone || f.t < SHORT)) { this.pressed = true; this.tap = f.at }
    this.fingers.delete(e.pointerId); this.held = [...this.fingers.values()].some((q) => q.long)
  }
  key(e, on) {
    const k = e.code
    if (!on && k.startsWith('Meta')) this.keys.clear()          // a Mac tells of no key that is let go while Cmd is down
    if (!this.awake || (on && (e.metaKey || e.ctrlKey || e.altKey)) || (['Space', 'Enter'].includes(k) && e.target.closest?.('button'))) return      // on a button these two press it, all others go on flying
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault()
    if (on && !e.repeat) { if (k === 'Space' || k === 'Enter') { this.pressed = true; this.held = true; this.by = 'keys' } if (k.startsWith('Arrow')) this.by = 'keys' }
    if (!on && (k === 'Space' || k === 'Enter')) this.held = false
    if (on) this.keys.add(k); else this.keys.delete(k)
  }

  /** What the player did since the last frame. aim is a place in the picture (-1 to 1) or null for its middle. */
  take(dt) {
    const on = (k) => (this.keys.has(k) ? 1 : 0)
    let aim = null
    for (const f of this.fingers.values()) { f.t += dt; if (this.over && !f.long && f.t > HOLD && f.moved <= SHIFT) { f.long = true; this.pressed = true; this.held = true } if (f.moved <= SHIFT || f.long) aim = f.at }
    if (this.tap) { aim = this.tap; this.tap = null }
    const want = [on('ArrowRight') - on('ArrowLeft'), on('ArrowUp') - on('ArrowDown')]
    if (this.free && this.point && this.inside && this.moved) {
      aim = this.point; this.quiet += dt; const on = 1 - smooth(1.7, 2.2, this.quiet)
      for (const k of [0, 1]) { const v = this.point[k], left = (1 - Math.abs(v)) / 2; if (left < BORDER) want[k] += on * Math.sign(v) * Math.min(1, 1 - left / BORDER) * (LOOK.edge / LOOK.keys) }
    }
    this.spin = this.spin.map((v, k) => v + (want[k] - v) * toward(want[k] ? 7 : 16, dt))
    const turn = [this.turn[0] + this.spin[0] * LOOK.keys * dt, this.turn[1] + this.spin[1] * LOOK.keys * 0.8 * dt], out = { turn, aim, pressed: this.pressed, held: this.held, drift: [on('KeyD') - on('KeyA'), on('KeyR') - on('KeyF'), on('KeyW') - on('KeyS')] }
    this.turn = [0, 0]; this.pressed = false
    return out
  }
}
