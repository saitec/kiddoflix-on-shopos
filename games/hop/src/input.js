// One button: a finger anywhere, the space bar, or a gamepad. A press is kept until the rules have seen it, however short it was.
const KEYS = new Set(['Space', 'ArrowUp', 'KeyW', 'KeyX']), typed = (e) => e.target.closest?.('button, a, input')

export class Input {
  constructor(area, say) {
    this.pressed = false; this.held = false; this.keyboard = !matchMedia('(pointer: coarse)').matches; this.pad = false
    const down = () => { this.pressed = true; this.held = true; say('press') }, up = () => { this.held = false }
    area.addEventListener('pointerdown', (e) => { if (e.button) return; this.keyboard = e.pointerType === 'mouse'; down() }); addEventListener('pointerup', up); addEventListener('pointercancel', up); area.addEventListener('contextmenu', (e) => e.preventDefault())
    addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) say('pause'); return } if (e.code === 'KeyM') { if (!e.repeat) say('sound'); return } if (!KEYS.has(e.code) || (typed(e) && e.code === 'Space')) return; if (document.documentElement.dataset.phase === 'playing') e.preventDefault(); if (e.repeat) return; this.keyboard = true; down() })
    addEventListener('keyup', (e) => { if (KEYS.has(e.code)) up() }); addEventListener('blur', up)
  }
  /** Gamepads are asked, they do not tell. */
  poll() { if (!navigator.getGamepads) return; const on = [...navigator.getGamepads()].some((p) => p?.buttons.slice(0, 4).some((b) => b.pressed)); if (on && !this.pad) { this.pressed = this.held = true } if (!on && this.pad) this.held = false; this.pad = on }
  take() { const r = { pressed: this.pressed, held: this.held || this.pressed }; this.pressed = false; return r }
  clear() { this.pressed = this.held = false }
}
