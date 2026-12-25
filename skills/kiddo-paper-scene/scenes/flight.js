// A camera flight through a paper jungle to the school, afternoon into evening. Real depth: every sheet has a z.
import { C, ell, blob, box, svg, sign, rnd, ease, clamp, pop } from '../lib/paper.js';
import { cast } from '../lib/cast.js';
import { leafPath, bunting } from '../lib/set.js';
export const size = [1920, 1080], dur = 12, fps = 24, cues = [1.4, 2.8, 4.1, 5.3, 8.6, 9.1];
const hex = h => h[0] === 'r' ? h.match(/\d+/g).map(Number) : [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k))})`; };
const HY = 560, SCHOOL = 26, r0 = rnd(5);
const TREES = [...Array(22)].map((_, i) => { const side = i % 2 ? 1 : -1; return { z: 3.2 + i * 1.02, x: side * (760 + r0() * 620), s: .8 + r0() * .5, seed: i + 1, hue: i % 3 }; });
const LEAVES = [...Array(18)].map((_, i) => ({ z: 1.4 + i * 1.1, x: (i % 2 ? 1 : -1) * (560 + r0() * 330), y: i % 4 < 2 ? 520 : -560, a: r0() * 1.2 - .6, i }));
const FLY = [...Array(34)].map((_, i) => ({ z: 8 + r0() * 16, x: (r0() - .5) * 1900, y: -330 + r0() * 720, p: r0() * 6.3 }));

export function draw(p, t) {
  const c = p.c, [W, H] = size, on2 = Math.floor(t * 12 + 1e-6) / 12, dusk = ease((t - 3) / 5), go = ease(t / 9.2);
  const cam = go * 15.6, cx = Math.sin(go * 5.2) * 170 * (1 - go), cy = -55, roll = Math.sin(go * 6.28) * .018;
  const depth = (z, x, y, fn, blurry = 0) => {                         // place one sheet group in the world
    const d = z - cam; if (d < .55) return; const k = 10 / d;
    c.save(); if (blurry) c.filter = `blur(${blurry}px)`; c.translate(W / 2 + (x - cx) * k, HY + (y - cy) * k); c.scale(k, k); fn(k); c.restore();
  };
  const near = z => { const d = z - cam; return d < 2.6 ? Math.min(14, (2.6 - d) * 9) : 0; };
  const far = (a, b, z) => mix(mix(a, b, dusk), dusk > .5 ? '#5A4C8C' : '#BFE3EA', clamp((z - cam) / 46) * .62);

  c.save(); c.translate(W / 2, H / 2); c.rotate(roll); c.scale(1.05, 1.05); c.translate(-W / 2, -H / 2);
  ['#8CCBEA|#2E2A66', '#A6D8EC|#4B3A84', '#C4E5E8|#8A4F92', '#E6EFD8|#DB6F7E', '#FBEFC6|#F7A35C'].forEach((q, i) => {       // sky is five torn bands
    const [a, b] = q.split('|'); p.sheet(blob(W / 2 - cx * .1, HY + 60, 1500 - i * 250, 1080 - i * 200, i + 2, .03, 22), mix(a, b, dusk), { lift: i ? 7 : 0 }); if (!i) { c.fillStyle = mix(a, b, dusk); c.globalCompositeOperation = 'destination-over'; c.fillRect(-99, -99, W + 198, H + 198); c.globalCompositeOperation = 'source-over'; } });
  const sy = 330 + dusk * 210; p.sheet(ell(W / 2 + 250 - cx * .12, sy, 92), mix('#FFD75A', '#FF8A4C', dusk), { lift: 10 });
  [[-620, 150, 1], [560, 110, .8], [-150, 90, .6]].forEach(([x, y, s], i) => p.at(W / 2 + x + t * 7 * s - cx * .15, y, 0, s, () => { const col = mix('#FFFFFF', '#F6A9A0', dusk); p.sheet(blob(0, 0, 190, 46, i + 3, .09), col, { lift: 8 }); p.sheet(blob(-40, -34, 92, 52, i + 7, .08), col, { lift: 4 }); }));

  [[90, 3, '#8FC3B0', '#4C4684', 1500], [64, 9, '#74B08B', '#3F4279', 1150], [46, 4, '#5E9E6B', '#33406E', 900]].forEach(([z, s, a, b, w], j) => depth(z, 0, 0, () => { for (let i = -3; i <= 3; i++) p.sheet(blob(i * w * 1.05 + s * 60, 640, w, 760 + 170 * Math.sin(i * 2.1 + s), s + i + 9, .05), far(a, b, z), { lift: 16 }); }));

  const items = [...TREES.map(o => ({ z: o.z, f: () => tree(o) })), ...LEAVES.map(o => ({ z: o.z, f: () => frond(o) })), { z: SCHOOL, f: school }, ...[...Array(11)].map((_, i) => ({ z: 27 - i * 2.3, f: () => ground(27 - i * 2.3, i) }))];
  items.sort((a, b) => b.z - a.z || 0).forEach(o => o.f());

  function ground(z, i) { depth(z + .3, 0, 0, () => { const g = far(i % 2 ? '#6FAE5C' : '#83BC63', i % 2 ? '#2F5A56' : '#38685C', z); [-1, 1].forEach(s => p.sheet(svg(`M${s * 2600} 330 Q${s * 1100} ${290 + 26 * Math.sin(i * 2)} ${s * 330} 470 Q${s * 215} 640 ${s * 250} 1500 L${s * 2600} 1500Z`), g, { lift: 9 })); p.sheet(svg(`M-420 520 Q0 ${490 + 12 * Math.sin(i)} 420 520 L460 1500 L-460 1500Z`), far(i % 2 ? '#E8C795' : '#E2BC85', i % 2 ? '#8A6A78' : '#81626F', z), { lift: 3 }); }, near(z)); }
  function tree({ z, x, s, seed, hue }) { depth(z, x, 0, () => c.scale(s, s) || (() => {
    const sway = Math.sin(on2 * .9 + seed) * 7, bark = far(['#9A6540', '#A8714A', '#8A5838'][hue], '#3D2B4A', z), l1 = far(['#4E8F4A', '#6BA547', '#3F8558'][hue], ['#24504F', '#2F5C50', '#1F4A55'][hue], z), l2 = far(['#77B14F', '#94C254', '#5CA366'][hue], ['#356A5C', '#44765B', '#2F6365'][hue], z);
    p.sheet(svg(`M-74 520 Q-40 60 -52 -620 L52 -620 Q44 60 88 520 Q30 480 0 530 Q-34 484 -74 520Z`), bark, { lift: 14 });
    [[-20, 240], [16, -40], [-10, -260]].forEach(([a, b]) => p.sheet(ell(a, b, 17, 28), far('#7A4A2E', '#2C2038', z), { lift: 0 }));
    [[-190, -560, 270, 170], [200, -600, 290, 180], [0, -720, 350, 210]].forEach(([a, b, u, v], i) => p.sheet(blob(a + sway * (i + 1) * .5, b, u, v, seed * 3 + i, .1, 16), i === 2 ? l2 : l1, { lift: 16 }));
    for (let i = 0; i < 7; i++) p.at(-260 + i * 88 + sway, -520 + 50 * Math.sin(i * 2 + seed), Math.sin(on2 * 1.4 + i + seed) * .14, 1, () => p.sheet(leafPath(120, 48), i % 2 ? l1 : l2, { lift: 7 }));
  })(), near(z)); }
  function frond({ z, x, y, a, i }) { depth(z, x, y, () => { const up = y > 0 ? Math.PI : 0; for (let j = -3; j <= 3; j++) p.at(0, 0, up + a * .4 + j * .36 + Math.sin(on2 * 1.1 + j + i) * .05, 1, () => { const col = far(j % 2 ? '#5E9B4B' : '#8DBB4F', j % 2 ? '#285450' : '#3B7060', z); p.sheet(leafPath(330 - Math.abs(j) * 28, 66), col, { lift: 12 }); p.line(svg('M0 20 L0 250'), 'rgba(255,255,255,.22)', 5); }); }, near(z)); }
  function school() {
    depth(SCHOOL, 0, 0, () => {
      const wood = mix('#B9784A', '#7A4C56', dusk), dark = mix('#8F5635', '#573749', dusk), deck = mix('#D9A56B', '#9A6A68', dusk), lit = ease((t - 4.6) / 2);
      p.sheet(svg('M-420 960 Q-270 420 -300 -330 L300 -330 Q270 420 430 960Z'), wood, { lift: 18 });
      [-200, -90, 60, 190].forEach((x, i) => p.line(svg(`M${x} 440 Q${x + 26} 60 ${x - 8} -300`), dark, 6));
      [[-420, -380, 330, 190], [420, -400, 340, 200], [-180, -500, 360, 210], [210, -520, 360, 210], [0, -620, 380, 190]].forEach(([x, y, a, b], i) => p.sheet(blob(x + Math.sin(on2 + i) * 5, y, a, b, i + 21, .09, 18), mix(i % 2 ? '#6BA547' : '#4E8F4A', i % 2 ? '#3A6E5C' : '#2B5752', dusk), { lift: 18 }));
      [[-165, -120, 74], [165, -120, 74], [0, -235, 58]].forEach(([x, y, r]) => { p.sheet(ell(x, y, r + 18), dark, { lift: 8 }); p.sheet(ell(x, y, r), mix('#8CCBEA', '#FFD875', lit), { lift: 0 }); p.line(svg(`M${x - r} ${y}H${x + r}M${x} ${y - r}V${y + r}`), dark, 9); });
      p.sheet(svg('M-82 262 V60 Q-82 -34 0 -34 Q82 -34 82 60 V262Z'), dark, { lift: 8 }); p.sheet(svg('M-62 262 V66 Q-62 -14 0 -14 Q62 -14 62 66 V262Z'), mix('#5A3428', '#FFC65C', lit), { lift: 0 });
      p.at(-590, -110, 0, 1, () => { c.scale(.62, .62); bunting(p, 1900, 0, on2, 13); });
      [-560, -290, 290, 560].forEach(x => p.sheet(box(x - 19, 300, 38, 620, 8), dark, { lift: 6 })); p.sheet(box(-680, 262, 1360, 62, 18), deck, { lift: 14 });
      for (let x = -640; x < 660; x += 92) p.line(svg(`M${x} 270V318`), dark, 3);
      ['tiger', 'elephant', 'hoppy', 'monkey', 'bear', 'giraffe'].forEach((n, i) => { const x = [-520, -330, -140, 140, 340, 560][i], s = { hoppy: .62, elephant: .56, tiger: .56, giraffe: .42, monkey: .6, bear: .5 }[n], hop = t > 8.4 ? Math.abs(Math.sin((on2 - 8.4) * 4.6 + i * .6)) * 26 : 0; p.at(x, 268 - hop, Math.sin(on2 * 2.2 + i) * .03, s, () => cast[n](p, { look: [-x / 900, -.1], mouth: .35 + .35 * Math.abs(Math.sin(on2 * 3.4 + i)), blink: +((on2 + i * .43) % 2.7 > 2.54), tilt: Math.sin(on2 * 2 + i) * .04, flap: Math.sin(on2 * 4) * .06 })); });
      if (lit) { c.globalCompositeOperation = 'lighter'; [[-165, -120, 260], [165, -120, 260], [0, -235, 210], [0, 120, 330]].forEach(([x, y, r]) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,190,90,${.42 * lit})`); g.addColorStop(1, 'rgba(255,170,80,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }); c.globalCompositeOperation = 'source-over'; }
    });
  }
  if (dusk > .35) { const a = ease((dusk - .35) * 2); c.globalCompositeOperation = 'lighter'; FLY.forEach(f => depth(f.z, f.x + 40 * Math.sin(t * .8 + f.p), f.y + 26 * Math.cos(t * 1.1 + f.p), () => { const b = a * (.45 + .4 * Math.sin(t * 1.6 + f.p)), g = c.createRadialGradient(0, 0, 0, 0, 0, 42); g.addColorStop(0, `rgba(255,236,150,${b})`); g.addColorStop(.16, `rgba(255,210,90,${b * .6})`); g.addColorStop(1, 'rgba(255,190,60,0)'); c.fillStyle = g; c.fillRect(-42, -42, 84, 84); })); c.globalCompositeOperation = 'source-over'; }
  c.restore();
  if (t > 8.5) { const k = Math.max(.01, pop((t - 8.5) * 1.4)); p.at(W / 2, 140, -.02, k, () => { p.sheet(sign(1090, 214), C.cream, { lift: 16 }); p.text('Wild Wild School', 0, 14, 138, C.ink); }); }
}
