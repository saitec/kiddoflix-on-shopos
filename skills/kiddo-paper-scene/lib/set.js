// Shared set pieces, so every code-drawn scene sits in the same school.
import { C, ell, blob, box, poly, svg, curve, rnd } from './paper.js';
export const leafPath = (l, w) => svg(`M0 0 Q${w} ${l * .35} 0 ${l} Q${-w} ${l * .35} 0 0Z`);
export function bunting(p, W, y, t, n = 13) {
  const f = x => y + Math.sin(x / W * Math.PI) * 58; p.line(curve([[0, y], [W / 2, y + 116], [W, y]]), C.leaf, 6);
  for (let i = 0; i < n; i++) { const x = (i + .5) / n * W; p.at(x, f(x), Math.sin(t * 1.3 + i * 1.7) * .1, 1, () => p.sheet(leafPath(62, 34), [C.leaf2, C.gold, C.leaf][i % 3])); }
}
export function wall(p, W, H) {
  p.sheet(box(-9, -9, W + 18, H + 18, 0), C.wall, { lift: 0 });
  for (let i = 0; i < 7; i++) { const x = i * W / 6; p.sheet(svg(`M${x - 34} -10 Q${x + 26} ${H * .4} ${x - 20} ${H} L${x + 26} ${H} Q${x + 62} ${H * .45} ${x + 22} -10Z`), C.wall2, { lift: 2, lip: false }); }
}
export function porthole(p, x, y, r, t) {
  p.sheet(ell(x, y, r + 30), C.wood, { lift: 9 }); p.sheet(ell(x, y, r), C.sky, { lift: 0 }); p.c.save(); p.c.clip(ell(x, y, r));
  const d = (t * 9) % (r * 4) - r * 2; p.sheet(blob(x + d, y - r * .4, r * .42, r * .16, 3, .1), '#fff', { lift: 3 });
  p.sheet(blob(x - r * .5, y + r * .85, r * .8, r * .62, 4, .08), C.leaf); p.sheet(blob(x + r * .6, y + r * .95, r * .8, r * .6, 5, .08), C.leaf2); p.c.restore();
}
export function vines(p, x, y, n, t, seed = 1) {
  const r = rnd(seed); for (let k = 0; k < n; k++) { const L = 150 + r() * 210, vx = x + k * 46 + r() * 20; p.at(vx, y, Math.sin(t * .9 + k) * .035, 1, () => { p.strip([[0, 0], [12, L / 2], [0, L]], 5, '#41723A', 2); for (let j = 1; j < L / 40; j++) p.at(6 * Math.sin(j), j * 40, j % 2 ? 1 : -1, 1, () => p.sheet(leafPath(40, 22), j % 3 ? C.leaf : C.leaf2, { lift: 3 })); }); }
}
export const floor = (p, W, H, y) => { p.sheet(svg(`M-9 ${y + 16} Q${W / 2} ${y - 26} ${W + 9} ${y + 16} L${W + 9} ${H + 9} L-9 ${H + 9}Z`), '#E2B987', { lift: 9 }); };
