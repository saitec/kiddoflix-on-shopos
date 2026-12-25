// Episode title card, driven by data: ?title=Bubble Trouble&cast=monkey,elephant,hoppy,giraffe&ground=pink
import { C, sign, svg, ell, pop, ease } from '../lib/paper.js';
import { cast } from '../lib/cast.js';
import { bunting, vines } from '../lib/set.js';
export const size = [1920, 1080], dur = 4, cues = [.15, .45, .6, .75, .9, 1.1];
const G = { teal: ['#2F8C8A', '#3FA39B', '#237573'], pink: ['#F2A0B5', '#F7B7C6', '#E88AA3'], blue: ['#4E8FD0', '#69A5DE', '#3C78B8'], purple: ['#8A6BB5', '#9F82C6', '#7657A1'], green: ['#6FAE5C', '#86C06F', '#5B994A'] };
const S = { hoppy: 1.25, elephant: 1.12, tiger: 1.15, giraffe: .8, monkey: 1.2, bear: .98 };
export function draw(p, t, q) {
  const [W, H] = size, title = q.get('title') || 'Bubble Trouble', who = (q.get('cast') || 'monkey,elephant,hoppy,giraffe').split(','), g = G[q.get('ground')] || G.teal;
  p.sheet(svg('M-9 -9H1929V1089H-9Z'), g[0], { lift: 0 });
  for (let i = 0; i < 16; i += 2) { const a = i / 16 * 6.283 + t * .03, b = a + .3927; p.sheet(svg(`M960 640 L${960 + Math.cos(a) * 1500} ${640 + Math.sin(a) * 1500} L${960 + Math.cos(b) * 1500} ${640 + Math.sin(b) * 1500}Z`), g[1], { lift: 0 }); }
  vines(p, -20, -10, 3, t, 3); vines(p, 1770, -10, 3, t, 8);
  p.sheet(svg('M-9 860 Q500 760 960 830 Q1500 900 1929 790 V1089 H-9Z'), g[2], { lift: 10 });
  const lines = title.split('|'), one = lines.length === 1, fs = one ? 190 : 158;
  p.c.font = `800 ${fs}px "Baloo 2"`; const w = Math.max(...lines.map(l => p.c.measureText(l).width));
  const k = Math.max(.01, pop((t - .1) * 1.5)), cy = one ? 280 : 292;
  p.at(960, cy, -.025, k, () => { p.sheet(sign(w + 150, one ? 262 : 378), C.cream, { lift: 14 }); lines.forEach((l, i) => p.text(l, 0, (i - (lines.length - 1) / 2) * fs * .92 + 14, fs, C.ink)); });
  who.forEach((n, i) => { const x = 960 + (i - (who.length - 1) / 2) * Math.min(390, 1420 / who.length), r = pop((t - .4 - i * .16) * 1.4), lookAt = (960 - x) / 700;
    p.at(x, 1010 + (1 - r) * 620, Math.sin(t * 2 + i * 1.3) * .018, S[n], () => cast[n](p, { look: t > 2.4 ? [0, .1] : [lookAt, -.75], mouth: n === 'bear' ? .1 : .45 + .3 * Math.sin(t * 4 + i), blink: +((t + i * .37) % 2.3 > 2.16), tilt: Math.sin(t * 2.4 + i) * .035, flap: Math.sin(t * 4) * .05 })); });
  p.sheet(svg('M-9 1010 Q480 960 960 1000 Q1440 1040 1929 980 V1089 H-9Z'), C.leaf, { lift: 9 });
  bunting(p, W, -14, t);
}
