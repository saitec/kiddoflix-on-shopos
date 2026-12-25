// How fine a picture to start with: from the name the graphics chip gives itself, and from the kind of screen. Pace corrects the choice while the game runs.
export const TIERS = ['low', 'middle', 'high', 'ultra']
export function tier() {
  const asked = new URLSearchParams(location.search).get('quality')?.replace('medium', 'middle'); if (TIERS.includes(asked)) return asked
  if (matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700) return 'low'
  let chip = ''; try { const gl = document.createElement('canvas').getContext('webgl2'), more = gl.getExtension('WEBGL_debug_renderer_info'); chip = String(gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); gl.getExtension('WEBGL_lose_context')?.loseContext() } catch { /* it does not say */ }
  if (/swiftshader|llvmpipe|basic render|mali|adreno|powervr/i.test(chip)) return 'low'
  if (/intel/i.test(chip) && !/arc/i.test(chip)) return 'middle'
  if (/rtx (30[789]0|40[6789]0|50[6789]0)|rx (6[89]|7[789]|9[07])\d\d|apple m\d+ (pro|max|ultra)/i.test(chip)) return 'ultra'
  return 'high'
}
