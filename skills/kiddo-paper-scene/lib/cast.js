// The Wild Wild School cast as jointed paper puppets. Origin is between the feet, y is up the page (negative).
// pose: { look:[x,y] -1..1, blink 0..1, mouth 0..1, brow -1 worried .. 1 cross, armL:[x,y], armR:[x,y], tilt }
// armL and armR are hand positions in puppet space (L is screen left). Leave one out for a relaxed arm, or pass
// null to hide it when the scene draws that arm itself, for example in front of a prop.
import { C, ell, blob, box, poly, svg, curve } from './paper.js';
const at = (v, d) => v === undefined ? d : v;
const P0 = { look: [0, 0], blink: 0, mouth: .3, brow: 0, tilt: 0 };

function eye(p, x, y, r, o, iris) {
  if (o.blink > .6) return p.line(curve([[x - r * .8, y], [x, y + r * .7], [x + r * .8, y]]), C.ink, r * .22);
  p.sheet(ell(x, y, r * .92, r), '#FFFDF6', { lift: 2.5 });
  const dx = o.look[0] * r * .3, dy = o.look[1] * r * .3;
  p.sheet(ell(x + dx, y + dy, r * .6, r * .66), iris, { lift: 0 });
  p.sheet(ell(x + dx, y + dy, r * .36, r * .42), '#1D1218', { lift: 0 });
  p.sheet(ell(x + dx - r * .2, y + dy - r * .26, r * .17), '#fff', { lift: 0 });
}
const brow = (p, x, y, w, side, b, col = C.ink) => p.line(curve([[x - w, y + side * b * -w * .5 - 0], [x, y - w * .45], [x + w, y + side * b * w * .5]]), col, 9);
function mouth(p, x, y, w, m, teeth = 0) {
  if (m < .15) return p.line(curve([[x - w, y], [x, y + w * .55], [x + w, y]]), C.ink, 6);
  const h = w * (.5 + m * 1.1), q = svg(`M${x - w} ${y} Q${x} ${y + w * .3} ${x + w} ${y} Q${x + w * .7} ${y + h} ${x} ${y + h} Q${x - w * .7} ${y + h} ${x - w} ${y}Z`);
  p.sheet(q, '#6B1F2E', { lift: 0 }); p.c.save(); p.c.clip(q); p.sheet(ell(x, y + h, w * .6, h * .42), '#F0808A', { lift: 0 });
  if (teeth) p.sheet(box(x - teeth, y - 2, teeth * 2, w * .42, 5), '#FFFDF6', { lift: 0 }), teeth > 9 && p.line(curve([[x, y], [x, y + w * .38]]), '#D9CDBF', 2);
  p.c.restore();
}
const arm = (p, from, to, w, col, hand, bend = 40) => { if (!to) return; const s = from[0] < 0 ? -1 : 1, mx = (from[0] + to[0]) / 2 + s * bend, my = (from[1] + to[1]) / 2 + bend * .6; p.strip([from, [mx, my], to], w, col); p.sheet(blob(to[0], to[1], w * .68, w * .64, 3), hand, { lift: 4 }); };
const legs = (p, x, w, h, col, shoe) => { for (const s of [-1, 1]) { p.sheet(box(s * x - w / 2, -h, w, h - 6, 12), col); p.sheet(svg(`M${s * x - w * .62} 0 q0 ${-w * .62} ${w * .6} ${-w * .62} q${w * .7} 0 ${w * .7} ${w * .62}Z`), shoe); } };
const dots = (p, path, col, pts, r) => { p.c.save(); p.c.clip(path); for (const [x, y] of pts) p.sheet(ell(x, y, r), col, { lift: 0 }); p.c.restore(); };
const bow = (p, x, y, s, col) => { for (const k of [-1, 1]) p.sheet(svg(`M${x} ${y} Q${x + k * s * .5} ${y - s * .8} ${x + k * s} ${y - s * .55} Q${x + k * s * 1.15} ${y} ${x + k * s} ${y + s * .55} Q${x + k * s * .5} ${y + s * .7} ${x} ${y}Z`), col); p.sheet(ell(x, y, s * .26, s * .3), col, { lift: 3 }); };

export const cast = {
  hoppy(p, o) { // white rabbit. One ear up, one ear flopped, always the same ear.
    o = { ...P0, ...o }; const W = '#FDF6F0', S = '#EBDDDA';
    p.sheet(ell(52, -58, 24), W); for (const s of [-1, 1]) p.sheet(ell(s * 32, -10, 34, 17), W);
    p.sheet(blob(0, -78, 58, 70, 2, .03), W); p.sheet(ell(0, -66, 36, 44), '#fff', { lift: 0 });
    arm(p, [-44, -112], at(o.armL, [-34, -66]), 25, W, W, 14); arm(p, [44, -112], at(o.armR, [34, -66]), 25, W, W, 14);
    p.at(0, -140, o.tilt, 1, () => {
      p.at(-34, -108, -.12, 1, () => { p.sheet(blob(0, -78, 30, 88, 4, .03), W); p.sheet(ell(1, -72, 15, 62), '#F6A9B4', { lift: 0 }); });
      p.sheet(svg('M18 -120 Q40 -196 92 -176 Q150 -150 142 -70 Q136 -34 112 -48 Q104 -112 78 -122 Q58 -128 50 -92Z'), W); p.sheet(svg('M52 -138 Q74 -164 98 -146 Q124 -122 124 -72 Q108 -122 82 -132Z'), '#F6A9B4', { lift: 0 });
      p.sheet(blob(0, -62, 98, 78, 5, .02), W, { lift: 7 });
      eye(p, -36, -76, 27, o, '#5A3226'); eye(p, 36, -76, 27, o, '#5A3226'); brow(p, -38, -114, 17, -1, o.brow); brow(p, 38, -114, 17, 1, o.brow);
      mouth(p, 0, -36, 22, o.mouth, 10); p.sheet(ell(0, -46, 11, 8), '#EF7F95', { lift: 3 });
      for (const s of [-1, 1]) for (const k of [-6, 6]) p.line(curve([[s * 58, -42 + k], [s * 104, -48 + k * 2.6]]), '#C9B5B4', 3);
    });
    bow(p, 0, -136, 34, C.red);
  },
  elephant(p, o) { // grey elephant, blue round glasses, spotted pink bow, denim pinafore with one flower
    o = { ...P0, ...o }; const G = '#A3A1B0', D = '#8B899B', dn = '#3F66A6';
    legs(p, 36, 50, 66, '#FFE3EC', '#fff');
    p.sheet(svg('M-60 -196 L60 -196 L112 -52 Q0 -30 -112 -52Z'), dn); p.line(curve([[-108, -62], [0, -40], [108, -62]]), C.pink, 9);
    arm(p, [-66, -184], at(o.armL, [-88, -104]), 42, G, G, 22); arm(p, [66, -184], at(o.armR, [88, -104]), 42, G, G, 22);
    p.sheet(ell(-66, -186, 34, 30), C.cream); p.sheet(ell(66, -186, 34, 30), C.cream);
    p.sheet(box(-48, -190, 96, 74, 16), '#527BBD'); for (let i = 0; i < 5; i++) p.sheet(ell(Math.cos(i * 1.257) * 15, -148 + Math.sin(i * 1.257) * 15, 11), C.pink, { lift: 0 }); p.sheet(ell(0, -148, 8), C.gold, { lift: 0 });
    p.at(0, -212, o.tilt, 1, () => {
      for (const s of [-1, 1]) p.at(s * 98, -84, s * (.1 + (o.flap ?? 0)), 1, () => { p.sheet(blob(s * 46, 0, 78, 96, 6, .03), G); p.sheet(blob(s * 50, 4, 55, 72, 7, .03), '#F3A3AC', { lift: 0 }); });
      for (const k of [-24, -6, 12, 28]) p.strip([[k * .4, -180], [k * .8, -208], [k * 1.6, -226 - (k & 8)]], 13, '#5B5566', 2);
      p.sheet(blob(0, -88, 112, 100, 8, .02), G, { lift: 8 }); for (const s of [-1, 1]) p.sheet(ell(s * 74, -48, 24, 16), '#EE9CAA', { lift: 0 });
      mouth(p, 34, -30, 20, o.mouth);
      eye(p, -46, -98, 31, o, '#2C6FC9'); eye(p, 46, -98, 31, o, '#2C6FC9');
      for (const s of [-1, 1]) p.line(ell(s * 48, -96, 44), C.blue, 8); p.line(curve([[-8, -100], [0, -108], [8, -100]]), C.blue, 8);
      brow(p, -48, -156, 20, -1, o.brow); brow(p, 48, -156, 20, 1, o.brow);
      const tr = o.trunk ?? [-34, 22]; p.strip([[0, -78], [0, -40], [tr[0] * .3, tr[1] * .4 - 6], tr], 42, G); for (const y of [-58, -42, -26]) p.line(curve([[-15, y], [0, y + 6], [15, y]]), D, 4); p.sheet(ell(tr[0], tr[1], 12, 9), D, { lift: 0 });
      bow(p, 0, -182, 44, C.pink); for (const [x, y] of [[-30, -190], [-24, -170], [28, -192], [32, -172]]) p.sheet(ell(x, y, 5), '#fff', { lift: 0 });
    });
  },
  tiger(p, o) { // tiger cub, blue cap with two yellow stripes and a paw badge, school tie
    o = { ...P0, ...o }; const T = '#F0882E', K = '#4A2A20', nv = '#1F4FA8';
    p.strip([[50, -60], [118, -46], [128, -112], [104, -136]], 24, T); p.strip([[126, -112], [104, -136]], 24, K, 0);
    legs(p, 32, 44, 70, T, '#2B62C4'); p.sheet(box(-62, -108, 124, 56, 16), nv);
    arm(p, [-60, -176], at(o.armL, [-78, -100]), 36, T, T, 20); arm(p, [60, -176], at(o.armR, [78, -100]), 36, T, T, 20);
    p.sheet(svg('M-66 -196 Q0 -214 66 -196 L68 -92 Q0 -80 -68 -92Z'), C.cream); p.sheet(poly([[-10, -192], [10, -192], [19, -118], [0, -98], [-19, -118]]), nv); p.line(curve([[-14, -128], [14, -146]]), C.gold, 7); p.line(curve([[-12, -152], [11, -168]]), C.gold, 7);
    p.at(0, -200, o.tilt, 1, () => {
      for (const s of [-1, 1]) { p.sheet(ell(s * 88, -122, 32), T); p.sheet(ell(s * 88, -120, 18), '#F9C9A8', { lift: 0 }); }
      p.sheet(blob(0, -78, 108, 88, 9, .02), T, { lift: 8 });
      for (const s of [-1, 1]) for (const y of [-92, -66, -42]) p.sheet(poly([[s * 106, y - 9], [s * 66, y + 2], [s * 104, y + 9]]), K, { lift: 0 });
      p.sheet(svg('M0 -66 Q70 -70 66 -30 Q58 4 0 4 Q-58 4 -66 -30 Q-70 -70 0 -66Z'), '#FFF3E0', { lift: 3 });
      eye(p, -38, -88, 26, o, '#6B3A1E'); eye(p, 38, -88, 26, o, '#6B3A1E'); mouth(p, 0, -34, 28, o.mouth); p.sheet(svg('M-15 -56 Q0 -64 15 -56 Q8 -40 0 -40 Q-8 -40 -15 -56Z'), '#E8707C', { lift: 3 });
      p.sheet(svg('M-104 -112 Q-100 -206 0 -208 Q100 -206 104 -112 Q0 -138 -104 -112Z'), C.blue, { lift: 7 });
      for (const x of [-46, 46]) p.line(curve([[x * .72, -200], [x * 1.08, -164], [x * 1.16, -124]]), C.gold, 9);
      p.sheet(svg('M-118 -112 Q-10 -158 112 -116 Q30 -118 -20 -92 Q-84 -84 -118 -112Z'), '#1D469A', { lift: 6 });
      p.sheet(svg('M-22 -186 Q0 -194 22 -186 Q22 -150 0 -140 Q-22 -150 -22 -186Z'), C.gold, { lift: 3 }); p.sheet(ell(0, -160, 8, 7), nv, { lift: 0 }); for (const x of [-9, 0, 9]) p.sheet(ell(x, -174 + Math.abs(x) * .4, 4), nv, { lift: 0 });
    });
  },
  giraffe(p, o) { // teacher. Bun with a pencil, red glasses, spotted scarf, purple waistcoat and skirt
    o = { ...P0, ...o }; const Y = '#F3BC62', B = '#B4692F';
    legs(p, 22, 24, 74, Y, '#5B3322'); p.sheet(svg('M-46 -250 L46 -250 L78 -62 Q0 -44 -78 -62Z'), C.purple);
    arm(p, [-50, -330], at(o.armL, [-66, -226]), 28, C.cream, '#5B3322', 20); arm(p, [50, -330], at(o.armR, [66, -226]), 28, C.cream, '#5B3322', 20);
    p.sheet(svg('M-54 -350 Q0 -366 54 -350 L46 -244 L-46 -244Z'), '#7E54A3'); p.sheet(poly([[-16, -352], [16, -352], [0, -296]]), C.cream, { lift: 0 }); p.sheet(box(-48, -258, 96, 16, 4), '#5B3322', { lift: 2 }); p.sheet(box(-10, -261, 20, 22, 3), C.gold, { lift: 2 });
    const n = svg('M-27 -346 L-22 -520 L22 -520 L27 -346Z'); p.sheet(n, Y); dots(p, n, B, [[-14, -390], [14, -420], [-10, -454], [15, -482], [10, -372]], 12);
    const sc = blob(0, -354, 52, 22, 3, .06); p.sheet(sc, C.red); dots(p, sc, '#fff', [[-34, -356], [-12, -348], [12, -360], [34, -350]], 4.5); p.sheet(poly([[22, -346], [52, -304], [18, -312]]), C.red);
    p.at(0, -512, o.tilt, 1, () => {
      p.sheet(blob(0, -182, 56, 50, 4, .03), '#5B3322'); p.line(curve([[-30, -196], [0, -216], [28, -200]]), '#7A4A32', 5); p.at(6, -190, -.5, 1, () => { p.sheet(box(-62, -6, 116, 12, 3), C.gold, { lift: 3 }); p.sheet(box(48, -6, 16, 12, 5), C.pink, { lift: 0 }); });
      for (const s of [-1, 1]) { p.strip([[s * 44, -128], [s * 48, -166]], 13, Y, 3); p.sheet(ell(s * 48, -172, 14), '#5B3322'); p.at(s * 78, -92, s * -.35, 1, () => { p.sheet(ell(s * 28, 0, 42, 21), Y); p.sheet(ell(s * 30, 2, 26, 11), '#F0A08C', { lift: 0 }); }); p.line(ell(s * 78, -52, 11), C.gold, 5); }
      const h = svg('M-74 -100 Q-70 -148 0 -148 Q70 -148 74 -100 Q74 -58 54 -34 Q50 16 0 18 Q-50 16 -54 -34 Q-74 -58 -74 -100Z'); p.sheet(h, Y, { lift: 7 }); dots(p, h, B, [[-52, -128], [50, -130], [0, -138], [-66, -60], [66, -58]], 13);
      p.sheet(blob(0, -16, 52, 34, 4, .02), '#FBDDA6', { lift: 3 }); for (const s of [-1, 1]) p.sheet(ell(s * 18, -30, 5, 4), B, { lift: 0 }); mouth(p, 0, -14, 20, o.mouth);
      eye(p, -34, -88, 24, o, '#5A3226'); eye(p, 34, -88, 24, o, '#5A3226'); for (const s of [-1, 1]) p.line(ell(s * 35, -87, 32), C.red, 8); p.line(curve([[-5, -90], [0, -95], [5, -90]]), C.red, 7); brow(p, -34, -132, 15, -1, o.brow, '#5B3322'); brow(p, 34, -132, 15, 1, o.brow, '#5B3322');
    });
  },
  monkey(p, o) { // the prankster. Messy hair, gap teeth, crooked tie, tail with one curl
    o = { ...P0, ...o }; const M = '#7A4528', F = '#F2B585';
    p.strip([[40, -60], [130, -30], [168, -92], [140, -138], [104, -116], [122, -94]], 17, M);
    legs(p, 26, 30, 62, M, F); p.sheet(blob(0, -106, 54, 66, 2, .03), M);
    arm(p, [-46, -150], at(o.armL, [-72, -84]), 25, M, F, 24); arm(p, [46, -150], at(o.armR, [72, -84]), 25, M, F, 24);
    p.sheet(poly([[-7, -160], [11, -160], [20, -96], [6, -78], [-10, -94]]), '#7C1F35'); for (const y of [-142, -120, -100]) p.line(curve([[-8, y + 4], [16, y - 8]]), C.gold, 6);
    for (const s of [-1, 1]) p.sheet(poly([[0, -170], [s * 42, -168], [s * 30, -138]]), C.cream, { lift: 3 });
    p.at(0, -172, o.tilt, 1, () => {
      for (const s of [-1, 1]) { p.sheet(blob(s * 106, -72, 38, 42, 5, .03), M); p.sheet(ell(s * 106, -70, 25, 29), F, { lift: 0 }); }
      p.sheet(blob(0, -84, 96, 88, 6, .02), M, { lift: 8 });
      for (const [x, y, r, l] of [[-58, -128, -.95, 74], [-34, -146, -.5, 84], [36, -146, .62, 82], [60, -126, 1.05, 70], [-12, -152, -.16, 96], [14, -152, .3, 90]]) p.at(x, y + 16, r + Math.PI, 1, () => p.sheet(svg(`M-24 0 Q-26 ${l * .6} 8 ${l} Q30 ${l * .5} 24 0Z`), '#5F3320', { lift: 3 }));
      p.sheet(svg('M0 -122 Q24 -146 56 -132 Q88 -112 74 -66 Q92 -16 40 2 Q0 12 -40 2 Q-92 -16 -74 -66 Q-88 -112 -56 -132 Q-24 -146 0 -122Z'), F, { lift: 4 });
      eye(p, -32, -88, 27, o, '#5A3018'); eye(p, 32, -88, 27, o, '#5A3018'); brow(p, -34, -128, 17, -1, o.brow); brow(p, 34, -128, 17, 1, o.brow); for (const s of [-1, 1]) p.sheet(ell(s * 6, -54, 3.5, 3), '#A65E3A', { lift: 0 });
      mouth(p, 0, -38, 36, o.mouth, 13);
    });
  },
  bear(p, o) { // the sleepy principal. Gold spectacles, tweed waistcoat, watch chain
    o = { ...P0, ...o }; const B = '#7B4A2E', K = '#C79061';
    legs(p, 62, 78, 70, B, '#5A3420'); p.sheet(blob(0, -196, 146, 158, 3, .02), B);
    arm(p, [-122, -262], at(o.armL, [-138, -138]), 62, C.cream, B, 26); arm(p, [122, -262], at(o.armR, [138, -138]), 62, C.cream, B, 26);
    const v = svg('M-104 -312 Q-140 -220 -120 -112 Q0 -76 120 -112 Q140 -220 104 -312 L0 -230Z'); p.sheet(v, '#7D7466'); p.c.save(); p.c.clip(v); for (let x = -140; x < 140; x += 22) for (let y = -320; y < -80; y += 22) p.line(curve([[x, y], [x + 11, y + 11], [x + 22, y]]), '#6A6154', 3); p.c.restore(); p.line(curve([[0, -240], [0, -96]]), '#5C5348', 4); p.line(curve([[6, -180], [46, -138], [88, -176]]), C.gold, 6);
    p.at(0, -318, o.tilt, 1, () => {
      for (const s of [-1, 1]) { p.sheet(ell(s * 82, -166, 32), B); p.sheet(ell(s * 82, -164, 17), K, { lift: 0 }); }
      p.sheet(blob(0, -88, 114, 98, 5, .02), B, { lift: 8 }); eye(p, -42, -106, 22, o, '#4A2A18'); eye(p, 42, -106, 22, o, '#4A2A18');
      p.sheet(blob(0, -44, 62, 46, 6, .02), K, { lift: 4 }); mouth(p, 0, -32, 26, o.mouth); p.sheet(ell(0, -68, 25, 18), '#2B1A18', { lift: 3 });
      for (const s of [-1, 1]) p.line(ell(s * 42, -100, 32), C.gold, 5); p.line(curve([[-11, -104], [0, -110], [11, -104]]), C.gold, 5); brow(p, -44, -150, 20, -1, o.brow); brow(p, 44, -150, 20, 1, o.brow);
    }); bow(p, 0, -308, 42, '#7C1F35');
  },
};
