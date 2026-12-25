// What the sun sees, taken anew for every picture: a square of the world that travels with the hero.
import * as THREE from './three.js'
import { EXACT } from './light.js'

export class SunMap {
  constructor(size) {
    const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter; this.size = size
    this.target = new THREE.WebGLRenderTarget(size, size, { depthTexture: depth, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 120); this.matrix = new THREE.Matrix4(); this.scenes = []
  }
  /** middle: what the light falls on, half: how far it reaches to each side. The square moves in whole texels, or every edge would crawl. */
  aim(sun, middle, half) {
    const c = this.camera, z = sun.clone().normalize(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), step = (2 * half) / this.size, a = Math.round(middle.dot(x) / step) * step, b = Math.round(middle.dot(y) / step) * step
    Object.assign(c, { left: -half, right: half, top: half, bottom: -half }); c.updateProjectionMatrix(); c.matrixAutoUpdate = false; c.matrix.makeBasis(x, y, z).setPosition(x.clone().multiplyScalar(a).addScaledVector(y, b).addScaledVector(z, middle.dot(z) + 60)); c.updateMatrixWorld(true)
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse)
  }
  draw(renderer, scene) {
    const hidden = []; scene.traverse((m) => { if (!m.isMesh && !m.isPoints) return; if (m.visible && !m.userData.casts) { m.visible = false; hidden.push(m) } else if (m.userData.casts) { m.userData.seen = m.material; m.material = m.userData.shade ??= shade(m.material) } })
    renderer.setRenderTarget(this.target); renderer.clear(); renderer.render(scene, this.camera); renderer.setRenderTarget(null)
    scene.traverse((m) => { if (m.userData.seen) { m.material = m.userData.seen; m.userData.seen = null } }); for (const m of hidden) m.visible = true
  }
}
/** The same thing for the sun: its own vertex program, and no colour. A leaf with holes brings a fragment program of its own. */
function shade(of) { return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: of.uniforms, defines: { ...of.defines, SHADE: '' }, vertexShader: of.vertexShader, fragmentShader: of.userData.shade ?? `${EXACT} out vec4 colour; void main() { colour = vec4(1.0); }`, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }) }
