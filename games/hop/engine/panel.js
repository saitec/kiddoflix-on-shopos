// The bench behind the picture: G opens it (or ?debug in the address). Every effect can be switched off, every buffer looked at, and the time a picture takes is measured.
import * as THREE from './three.js'
import { TIERS } from './tier.js'

const VERTEX = 'precision highp float; in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const SHOW = /* glsl */ `precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 colour; uniform sampler2D uFrom, uDepth; uniform mat4 uUnproject, uWas; uniform vec2 uNearFar, uSize; uniform int uKind; uniform float uBright;
float away(float d) { return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); }
vec3 at(vec2 uv) { vec4 p = uUnproject * vec4(vec3(uv, texture(uDepth, uv).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main() {
  vec4 s = texture(uFrom, vUv); vec3 c = s.rgb * uBright; c = c / (c + 1.0) * 1.25; c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  if (uKind == 1) { float z = away(texture(uDepth, vUv).r); c = vec3(pow(clamp(1.0 - log2(z / uNearFar.x) / log2(uNearFar.y / uNearFar.x), 0.0, 1.0), 1.2)); }
  if (uKind == 2) { vec2 p = 1.0 / uSize; vec3 n = normalize(cross(at(vUv + vec2(p.x, 0.0)) - at(vUv - vec2(p.x, 0.0)), at(vUv + vec2(0.0, p.y)) - at(vUv - vec2(0.0, p.y)))); c = n * 0.5 + 0.5; }
  if (uKind == 3) c = vec3(s.a);
  if (uKind == 4) { vec4 q = uWas * vec4(at(vUv), 1.0); vec2 go = (vUv - (q.xy / q.w * 0.5 + 0.5)) * uSize / 12.0; c = vec3(0.5 + go, 0.5); }
  if (uKind == 5) c = s.r < 0.0 ? vec3(-s.r / 12.0, 0.1, 0.0) : vec3(0.0, 0.1, s.r / 12.0);
  if (uKind == 6) c = mix(vec3(0.16), c, s.a);
  colour = vec4(c, 1.0);
}`
const CSS = `#bench { position: fixed; left: 12px; top: 12px; z-index: 50; width: 268px; max-height: calc(100vh - 24px); overflow: auto; box-sizing: border-box; padding: 12px 14px 14px; border-radius: 14px; background: #101a3df2; color: #fff; font: 600 14px/1.3 system-ui, sans-serif; cursor: auto; pointer-events: auto }
#bench h2 { margin: 12px 0 5px; font-size: 13px; color: #ffd06a } #bench h2:first-child { margin-top: 0 } #bench label { display: flex; align-items: center; gap: 9px; min-height: 27px; cursor: pointer } #bench input { width: 17px; height: 17px; margin: 0; accent-color: #ffbc22 }
#bench select { width: 100%; min-height: 32px; border: 0; border-radius: 8px; padding: 0 8px; font: inherit; color: #101a3d; background: #fffdf8 } #bench output { display: block; font-variant-numeric: tabular-nums; white-space: pre-line } #bench :focus-visible { outline: 3px solid #ffbc22; outline-offset: 2px }`

/** lens: what finishes the picture; stage: what draws it; more: buffers and switches that only this game has. */
export function bench(stage, more = {}) {
  const { lens, renderer } = stage, p = lens.passes, off = new Set(), last = p.last.uniforms, kept = new Map()
  // a switch holds a uniform at another value while it is off; what the game sets anew for every picture is set again after it
  const hold = (u, to = 0) => ({ off() { if (!kept.has(u)) kept.set(u, u.value); u.value = to }, on() { if (kept.has(u)) { u.value = kept.get(u); kept.delete(u) } } }), each = (u, to = 0) => ({ every() { const v = u.value; u.value = to; return () => { u.value = v } } })
  const switches = {
    'Steady edges over time (TAA)': { off() { lens.alone = true }, on() { lens.alone = false } }, 'Shade in corners, contact shadows': hold(lens.air.uShade), 'Depth of field': each(lens.glass.uOpening, 1e-6), 'Motion blur': each(p.smear.uniforms.uShutter),
    ...more.switches?.(hold, each), Bloom: { list: [hold(last.uGlowing), hold(last.uMilky)] }, 'Lens flare': hold(last.uFlaring), 'Colour fringe': hold(last.uFringe), Sharpening: hold(last.uCrisp), 'Film grain': hold(last.uGrain),
  }
  const flip = (name, on) => { const s = switches[name]; for (const q of s.list ?? [s]) if (on) q.on?.(); else q.off?.(); if (on) off.delete(name); else off.add(name) }
  lens.before = () => { lens.after = []; for (const n of off) for (const q of switches[n].list ?? [switches[n]]) if (q.every) lens.after.push(q.every()) }

  const buffers = { 'Finished picture': null, 'Lit scene': () => [lens.scene.texture, 0], Depth: () => [lens.scene.texture, 1], Normals: () => [lens.scene.texture, 2], 'Occlusion and air': () => [lens.mistB.texture, 3], Velocity: () => [lens.scene.texture, 4], 'Out of focus (red near, blue far)': () => [lens.halfA.textures[1], 5], 'Steadied picture': () => [lens.pasts[0].texture, 0], Bloom: () => [lens.large[0].texture, 0], 'Lens flare': () => [lens.ghosts.texture, 0, 4], ...more.buffers }
  const u = { uFrom: { value: null }, uDepth: { value: null }, uUnproject: lens.view.uUnproject, uWas: { value: new THREE.Matrix4() }, uNearFar: lens.view.uNearFar, uSize: lens.view.uSize, uKind: { value: 0 }, uBright: { value: 1 } }, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const mesh = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: VERTEX, fragmentShader: SHOW, depthTest: false, depthWrite: false })), scene = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); mesh.frustumCulled = false; scene.add(mesh); let seen = 'Finished picture'

  // the time a picture takes, as the graphics chip itself tells it
  const gl = renderer.getContext(), clock = gl.getExtension('EXT_disjoint_timer_query_webgl2'), asked = []; let gpu = null, cpu = 0, gap = 16.7, at = 0
  const draw = stage.draw.bind(stage); stage.draw = () => {
    const open = box && !box.hidden, now = performance.now(); if (at) gap += (Math.min(now - at, 500) - gap) * 0.06; at = now; let q = null
    if (open && clock && asked.length < 4) { q = gl.createQuery(); gl.beginQuery(clock.TIME_ELAPSED_EXT, q) }
    u.uWas.value.copy(lens.was); lens.seen = seen; draw(); for (const f of lens.after ?? []) f(); lens.after = []
    const b = buffers[seen]?.(); if (b?.[0]) { u.uFrom.value = b[0]; u.uKind.value = b[1]; u.uBright.value = b[2] ?? 1; u.uDepth.value = lens.view.uDepth.value; renderer.setRenderTarget(null); renderer.render(scene, flat) }
    if (q) { gl.endQuery(clock.TIME_ELAPSED_EXT); asked.push(q) }
    while (asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) { const d = asked.shift(); if (!gl.getParameter(clock.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(d, gl.QUERY_RESULT) / 1e6; gpu = gpu === null ? ms : gpu + (ms - gpu) * 0.1 } gl.deleteQuery(d) }
    cpu += (performance.now() - now - cpu) * 0.1
  }

  let box = null
  const build = () => {
    document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS })); box = Object.assign(document.createElement('section'), { id: 'bench' }); box.setAttribute('aria-label', 'Graphics')
    const title = (t) => box.appendChild(Object.assign(document.createElement('h2'), { textContent: t })), pick = (name, list, value, on) => { const s = Object.assign(document.createElement('select'), {}); s.setAttribute('aria-label', name); for (const n of list) s.add(new Option(n, n, false, n === value)); s.onchange = () => { on(s.value); s.blur() }; box.appendChild(s) }
    title('Picture'); const said = box.appendChild(document.createElement('output')); setInterval(() => { if (!box.hidden) said.textContent = `${Math.round(1000 / gap)} a second, ${gap.toFixed(1)} ms\n${gpu === null ? 'The chip does not tell its own time' : `Graphics chip ${gpu.toFixed(1)} ms`}, script ${cpu.toFixed(1)} ms\n${lens.w} × ${lens.h}, ${renderer.info.programs?.length ?? 0} programs` }, 400)
    title('Quality'); pick('Quality', TIERS, stage.level, (v) => { const a = new URL(location.href); a.searchParams.set('quality', v); a.searchParams.set('debug', ''); location.href = a })
    title('Look at'); pick('Look at', Object.keys(buffers), seen, (v) => { seen = v })
    title('Effects'); for (const n of Object.keys(switches)) { const l = box.appendChild(document.createElement('label')), i = l.appendChild(Object.assign(document.createElement('input'), { type: 'checkbox', checked: !off.has(n) })); l.append(n); i.onchange = () => { flip(n, i.checked); i.blur() } }
    for (const e of ['pointerdown', 'pointerup', 'pointermove', 'click', 'keydown']) box.addEventListener(e, (q) => q.stopPropagation()); document.body.appendChild(box); box.hidden = true
  }
  const toggle = () => { if (!box) build(); box.hidden = !box.hidden; if (!box.hidden && document.pointerLockElement) document.exitPointerLock() }
  addEventListener('keydown', (e) => { if (e.code === 'KeyG' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) toggle() }); if (new URLSearchParams(location.search).has('debug')) toggle()
  return { toggle, flip, look: (name) => { seen = name }, switches: Object.keys(switches), buffers: Object.keys(buffers) }
}
