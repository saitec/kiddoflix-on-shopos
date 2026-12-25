// The sun's own picture of the forest: how far its light gets. Drawn once, read by every surface and by the mist.
// The curtain of last leaves before the valley has a second one, because in the film it has a sun of its own: it shades itself and the air, and the forest behind it stays as bright as without it.
import * as THREE from 'three'
import { SUN } from './glsl.js'
import { REGION } from './set.js'

export class SunMap {
  /** before: how many cm towards the sun, outside the region, something may stand that shades it. */
  constructor(longest = 4096, { low: from, high: to } = REGION, before = 900) {
    const w = new THREE.Vector3(...SUN), up = new THREE.Vector3(0, 0, -1)
    up.addScaledVector(w, -up.dot(w)).normalize()
    const right = new THREE.Vector3().crossVectors(up, w), low = [1e9, 1e9, 1e9], high = [-1e9, -1e9, -1e9]
    for (let c = 0; c < 8; c++) {
      const p = new THREE.Vector3(...[0, 1, 2].map((k) => (c & (1 << k) ? to[k] : from[k]))), q = [p.dot(right), p.dot(up), p.dot(w)]
      for (let k = 0; k < 3; k++) { low[k] = Math.min(low[k], q[k]); high[k] = Math.max(high[k], q[k]) }
    }
    const wide = high[0] - low[0], tall = high[1] - low[1], cm = Math.max(wide, tall) / longest
    this.width = Math.round(wide / cm); this.height = Math.round(tall / cm); this.cm = cm
    const camera = new THREE.OrthographicCamera(low[0], high[0], high[1], low[1], 0, high[2] - low[2] + before)
    camera.matrixAutoUpdate = false
    camera.matrix.makeBasis(right, up, w).setPosition(w.clone().multiplyScalar(high[2] + before))
    camera.updateMatrixWorld(true)
    this.camera = camera
    const depth = new THREE.DepthTexture(this.width, this.height, THREE.UnsignedIntType)
    depth.compareFunction = THREE.LessEqualCompare
    depth.minFilter = depth.magFilter = THREE.LinearFilter
    this.target = new THREE.WebGLRenderTarget(this.width, this.height, { depthTexture: depth, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false })
    this.matrix = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
  }

  draw(renderer, scenes) {
    renderer.setRenderTarget(this.target)
    renderer.clear()
    for (const [scene, material] of scenes) {
      material.polygonOffset = true
      material.polygonOffsetFactor = 1.5
      material.polygonOffsetUnits = 2
      scene.overrideMaterial = material
      renderer.render(scene, this.camera)
      scene.overrideMaterial = null
    }
    renderer.setRenderTarget(null)
  }
}
