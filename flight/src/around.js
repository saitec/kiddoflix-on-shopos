// What a wet leaf mirrors: the dark olive forest, gold towards the sun, and small gaps to the sky overhead.
// The numbers were fitted to the film's own frames.
import * as THREE from 'three'
import { SUN } from './glsl.js'

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t) }
const STOPS = [[0, 0.010, 0.018, 0.010], [0.35, 0.035, 0.070, 0.034], [0.7, 0.16, 0.24, 0.17], [1, 0.42, 0.56, 0.52]]
const sky = (u) => { let i = 0; while (i < 2 && u > STOPS[i + 1][0]) i++; const a = STOPS[i], b = STOPS[i + 1], t = (u - a[0]) / (b[0] - a[0]); return [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * t) }
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = smooth(x - X), v = smooth(y - Y), w = smooth(z - Z), l = (a, b, t) => a + (b - a) * t
  const h = (i, j, k) => { let s = Math.imul(X + i, 73856093) ^ Math.imul(Y + j, 19349663) ^ Math.imul(Z + k, 83492791); s = Math.imul(s ^ (s >>> 13), 1274126177); return ((s ^ (s >>> 16)) >>> 0) / 4294967296 }
  return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w)
}

function forestLight(x, y, z) {
  const a = Math.max(x * SUN[0] + y * SUN[1] + z * SUN[2], 0), k = a ** 15, g = a ** 6, c = [0.0413 + 0.1948 * k, 0.0335 + 0.1447 * k, 0.0104 + 0.0495 * k]
  const n = noise(x * 7 + 3, y * 7, z * 7) * 0.65 + noise(x * 15, y * 15 + 5, z * 15) * 0.35, gap = smooth((n - 0.684) / 0.05) * smooth((y + 0.05) / 0.35), s = sky(smooth((y + 0.25) / 1.1))
  const open = [s[0] + 0.95 * g + 0.30, s[1] + 0.62 * g + 0.40, s[2] + 0.26 * g + 0.20]
  return c.map((v, i) => v + gap * open[i])
}

export function aroundTexture(w = 256) {
  const h = w / 2, data = new Uint16Array(w * h * 4), half = THREE.DataUtils.toHalfFloat
  for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i += 4) {
    const y = Math.sin(((j + 0.5) / h - 0.5) * Math.PI), r = Math.sqrt(1 - y * y), a = ((k + 0.5) / w - 0.5) * 2 * Math.PI, c = forestLight(r * Math.cos(a), y, r * Math.sin(a))
    data[i] = half(c[0]); data[i + 1] = half(c[1]); data[i + 2] = half(c[2]); data[i + 3] = half(1)
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType)
  t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true
  return t
}
