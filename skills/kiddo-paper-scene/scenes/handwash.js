// Lesson recap for "Bubble Trouble". Five steps, one action each, same sink in every step.
import { C, ell, blob, box, svg, curve, pop, ease, clamp, rnd, sign } from '../lib/paper.js';
import { cast } from '../lib/cast.js';
import { wall, floor, bunting, porthole, vines } from '../lib/set.js';
export const size = [1920, 1080], step = 2.4, steps = ['Wet', 'Soap', 'Scrub', 'Rinse', 'Dry'];
export const dur = step * steps.length + 1.6;
export const cues = [...steps.map((_, i) => i * step + .1), step * 5 + .1];
const SX = 1070, SY = 800; // sink rim, one place, one size
const icon = [
  p => p.sheet(svg('M0 -30 Q30 8 0 26 Q-30 8 0 -30Z'), C.water, { lift: 2 }),
  p => { p.sheet(box(-18, -10, 36, 36, 8), C.soap, { lift: 2 }); p.sheet(box(-5, -22, 10, 14, 2), C.cream, { lift: 0 }); p.sheet(box(-18, -30, 24, 9, 3), C.cream, { lift: 0 }); },
  p => { for (const [x, y, r] of [[-12, 6, 15], [13, 9, 12], [2, -14, 13]]) p.sheet(ell(x, y, r), '#fff', { lift: 2 }); },
  p => { for (const x of [-16, 0, 16]) p.line(curve([[x, -20], [x - 5, 0], [x, 20]]), '#3FA3D4', 8); },
  p => { p.sheet(svg('M-24 -26 Q0 -32 24 -26 L26 28 Q0 34 -26 28Z'), C.pink, { lift: 2 }); p.line(curve([[-22, 16], [0, 21], [22, 16]]), C.cream, 5); }];

export function draw(p, t) {
  const [W, H] = size, i = Math.min(4, Math.floor(t / step)), end = t >= step * 5, u = end ? 1 : t / step - i;
  wall(p, W, H); porthole(p, 1345, 400, 88, t); vines(p, 1650, -10, 5, t, 4); vines(p, -10, -10, 2, t, 9); floor(p, W, H, 905);
  const beat = Math.sin(t * Math.PI * 2 / .6), jump = end ? Math.abs(beat) * 30 : 0;
  // friends watch from the same spots all scene
  p.at(1610, 985 - jump, 0, 1.2, () => cast.elephant(p, { look: end ? [0, 0] : [-.9, .1], mouth: end ? .9 : i === 4 ? .7 : .2, blink: +(t % 3.1 > 2.95), flap: beat * .05, armL: end ? [-120, -270] : undefined, armR: end ? [120, -270] : undefined, trunk: end ? [-64, -40] : [-34, 22] }));
  const scrub = i === 2 && !end, dry = i === 4 && !end, MX = SX - 140, MY = 930 - jump;
  p.at(MX, MY, 0, 1.55, () => cast.monkey(p, { armL: null, armR: null, look: end ? [0, 0] : dry ? [0, .2] : [.6, .8], mouth: end ? 1 : dry ? .85 : scrub ? .55 : .3, tilt: scrub ? Math.sin(t * 6.5) * .05 : .03, blink: +(t % 2.6 > 2.47) }));
  // sink on a stump, brass tap on the right, both fixed for the whole scene
  p.sheet(svg(`M${SX - 150} ${SY + 100} L${SX + 190} ${SY + 100} L${SX + 214} 1010 L${SX - 176} 1010Z`), C.wood, { lift: 8 }); for (const x of [-90, -10, 80, 150]) p.line(curve([[SX + x, SY + 150], [SX + x + 8, SY + 180], [SX + x + 4, 996]]), C.woodD, 6);
  p.sheet(ell(SX + 20, SY + 22, 262, 44), '#E9E3D8', { lift: 0 });
  p.strip([[SX + 218, SY + 14], [SX + 224, SY - 210], [SX + 130, SY - 262], [SX + 74, SY - 236], [SX + 72, SY - 186]], 38, C.gold, 8); p.at(SX + 204, SY - 196, 0, 1, () => { p.sheet(box(-8, -44, 16, 40, 4), '#D99A1E'); p.sheet(box(-44, -62, 88, 24, 12), C.gold); });
  const HX = SX + 72, HY = SY - 58, run = !end && (i === 0 || i === 3) ? ease(u * 4) * (1 - ease(u * 5 - 4.1)) : 0;
  const water = (y0, y1) => p.sheet(svg(`M${HX - 17} ${y0} L${HX + 17} ${y0} Q${HX + 24 + Math.sin(t * 20) * 5} ${(y0 + y1) / 2} ${HX + 19} ${y1} L${HX - 19} ${y1} Q${HX - 24 - Math.sin(t * 20) * 5} ${(y0 + y1) / 2} ${HX - 17} ${y0}Z`), C.water, { lift: 4 });
  if (run > .02) water(SY - 188, SY - 188 + 215 * run);
  // hands work in the clear gap between chin and rim, never inside the bowl
  const rub = scrub ? Math.sin(t * 13) * 22 : 0, sh = Math.sin(t * 9) * 16, near = end ? 0 : i === 0 ? ease(u * 5) : 1;
  const hands = end ? [[MX - 250, MY - 470 + beat * 18], [MX + 236, MY - 470 - beat * 18]] : dry ? [[HX - 128 + sh, HY - 14], [HX - 4 - sh, HY - 6]] : [[HX - 40 * near - 120 * (1 - near) + rub, HY + 6 - rub * .5], [HX + 36 * near + rub * -1, HY - 2 + rub * .5]];
  hands.forEach((h, k) => { const s = k ? 1 : -1, a = [MX + s * 66, MY - 226]; p.strip([a, end ? [a[0] + s * 130, a[1] - 40] : [a[0] + (k ? 60 : -46), a[1] + 62], h], 40, '#7A4528', 6); });
  // the towel hangs on the stump between uses and wraps the hands in Dry
  const tw = dry ? pop(u * 3) : 0, tx = dry ? HX - 66 : 0;
  hands.forEach((h, k) => p.at(h[0], h[1], end ? (k ? .25 : -.25) : dry ? sh * .006 : k ? .5 : -.1, 1.25, () => { const s = k ? -1 : 1; for (const f of [-18, -2, 14]) p.strip([[f * .8, -4], [f * 1.2, -38]], 17, '#F2B585', 3); p.strip([[s * 14, 4], [s * 38, -8]], 16, '#F2B585', 3); p.sheet(blob(0, 2, 30, 28, 3), '#F2B585', { lift: 4 }); }));
  if (dry) p.at(tx + sh * .4, HY - 34 + (1 - tw) * 260, sh * .004, 1, () => { p.sheet(svg(`M-92 -22 Q0 ${-44 + sh * .4} 92 -20 L${100 - sh * .3} 92 Q0 ${112 + sh * .3} ${-98 - sh * .3} 90Z`), C.pink, { lift: 7 }); for (const y of [62, 78]) p.line(curve([[-94, y - 2], [0, y + 18], [96, y]]), C.cream, 7); });
  if (run > .5) water(HY - 30, SY + 16);
  // suds start in Soap, peak in Scrub, slide away in Rinse
  const suds = end ? 0 : [0, ease(u * 2 - 1) * .4, .4 + ease(u * 1.6) * .6, 1 - ease(u * 1.6), 0][i], r = rnd(5);
  for (let k = 0; k < 26; k++) { const a = r() * 6.28, d = 30 + r() * 88, g = (12 + r() * 20) * clamp(suds * 1.8 - k / 32); if (g > 1) p.sheet(ell(HX + Math.cos(a) * d * 1.15 + rub * .4, HY + Math.sin(a) * d * .62 + (i === 3 ? u * 60 : 0), g), k % 4 ? '#fff' : '#E3F1FA', { lift: 4 }); }
  if (scrub) for (let k = 0; k < 5; k++) { const q = (u * 1.3 + k * .2) % 1; p.sheet(ell(HX + 40 - k * 46 + Math.sin(t * 3 + k) * 14, HY - 60 - q * 420, 15 + k * 3), '#EAF6FD', { lift: 5 }); }
  p.sheet(svg(`M${SX - 250} ${SY + 22} Q${SX + 20} ${SY + 104} ${SX + 290} ${SY + 22} Q${SX + 262} ${SY + 166} ${SX + 20} ${SY + 170} Q${SX - 222} ${SY + 166} ${SX - 250} ${SY + 22}Z`), C.cream, { lift: 9 });
  // the soap bottle slides in for its own step and returns to the same shelf spot
  const press = i === 1 && !end ? ease(u * 6) * (1 - ease(u * 6 - 4.6)) : 0, dip = press > .95 ? Math.max(0, Math.sin(u * 19)) * 12 : 0;
  p.sheet(box(SX + 300, 900, 120, 110, 10), C.wood, { lift: 6 });
  p.at(SX + 360 - press * 196, 902 - press * 46, 0, 1, () => { p.sheet(box(-13, -156 + dip, 26, 50, 4), C.cream); p.sheet(box(-72, -176 + dip, 98, 25, 11), C.cream); p.sheet(box(-46, -118, 92, 120, 22), C.soap); p.sheet(box(-30, -84, 60, 46, 12), C.cream, { lift: 2 }); });
  if (press > .9) for (const k of [0, .5]) { const q = (u * 3 + k) % 1; p.sheet(ell(HX + 34, HY - 62 + q * 48, 9, 12), C.soap, { lift: 3 }); }
  // Hoppy copies the mood from the other side
  p.at(590, 1000 - (end ? Math.abs(Math.sin(t * 5.2 + 1)) * 46 : scrub ? Math.abs(beat) * 12 : 0), 0, 1.14, () => cast.hoppy(p, { look: end ? [0, 0] : [.9, -.3], mouth: end ? 1 : .35, blink: +(t % 3.7 > 3.55), armL: end ? [-86, -168] : scrub ? [-8 + rub * .5, -96] : undefined, armR: end ? [86, -168] : scrub ? [10 - rub * .5, -96] : undefined }));
  bunting(p, W, -14, t);
  // step tokens
  for (let k = 0; k < 5; k++) { const on = end || k <= i, now = k === i && !end, s = (now ? 1 + .34 * pop(u * 2.6) : on ? 1.02 : .84), hop = end ? Math.abs(Math.sin(t * 5.2 + k * .6)) * 14 : 0; p.at(640 + k * 160, 178 - hop, now ? Math.sin(t * 3) * .05 : 0, s, () => { p.sheet(ell(0, 0, 60), on ? C.cream : '#9DBBAE', { lift: on ? 7 : 2 }); if (now) p.line(ell(0, 0, 60), C.gold, 9); p.c.globalAlpha = on ? 1 : .35; p.at(0, 2, 0, 1.12, () => icon[k](p)); p.c.globalAlpha = 1; }); }
  // the word: one at a time, big, at the left where nothing else moves
  const w = end ? 'Clean hands!' : steps[i], q = pop((end ? t - step * 5 : u * step) * 1.7); 
  p.at(330, end ? 400 : 440, -.045, Math.max(.01, q), () => { p.c.font = '800 132px "Baloo 2"'; const L = end ? ['Clean', 'hands!'] : [w], n = Math.max(...L.map(l => p.c.measureText(l).width)); p.sheet(sign(n + 110, L.length * 128 + 62), C.gold, { lift: 10 }); L.forEach((l, k) => p.text(l, 0, (k - (L.length - 1) / 2) * 122 + 10, 132, C.ink)); });
}
