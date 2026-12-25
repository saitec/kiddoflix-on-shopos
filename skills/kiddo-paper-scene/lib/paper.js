// Cut-paper drawing kit. Everything on screen is a sheet: flat colour, fibre, a lit lip and a soft shadow.
export const rnd = s => () => (s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0, ((s ^ s >>> 14) >>> 0) / 4294967296);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
// Paper springs up once, overshoots about 12 percent and settles inside a second.
export const pop = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(9.5 * x) * (1 - x);
export const C = { // Wild Wild School, on paper. The wall is cool on purpose: the cast is warm.
  wall: '#BFD8CC', wall2: '#A9C8BA', wood: '#B9784A', woodD: '#8F5635', cream: '#FFF6E3', ink: '#3B2430',
  leaf: '#5E9B4B', leaf2: '#8DBB4F', gold: '#F2B632', red: '#D8383A', blue: '#2456B8', pink: '#F27CA5', sky: '#8CCBEA',
  water: '#6FC3E8', soap: '#F48FB8', purple: '#6E4590' };

export class Paper {
  constructor(ctx) {
    this.c = ctx;
    const f = new OffscreenCanvas(256, 256), g = f.getContext('2d'), r = rnd(7);
    for (let i = 0; i < 2600; i++) {
      g.strokeStyle = r() > .5 ? 'rgba(255,255,255,.07)' : 'rgba(60,30,40,.04)'; g.lineWidth = .6 + r();
      const x = r() * 256, y = r() * 256, a = r() * 6.3, l = 2 + r() * 7;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    this.fibre = ctx.createPattern(f, 'repeat');
  }
  at(x, y, rot, scale, fn) {
    const c = this.c; c.save(); c.translate(x, y); if (rot) c.rotate(rot);
    if (scale !== 1) Array.isArray(scale) ? c.scale(...scale) : c.scale(scale, scale);
    fn(); c.restore();
  }
  // One sheet. lift is how far it stands off what is under it; 0 means printed on.
  sheet(path, fill, { lift = 5, lip = true } = {}) {
    const c = this.c; c.save();
    if (lift) { c.shadowColor = 'rgba(62,28,48,.38)'; c.shadowBlur = lift * 2.2; c.shadowOffsetX = lift * .7; c.shadowOffsetY = lift; }
    c.fillStyle = fill; c.fill(path); c.shadowColor = 'transparent';
    c.clip(path); c.fillStyle = this.fibre; c.fill(path);
    if (lip && lift) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; c.translate(1.4, 1.8); c.stroke(path); }
    c.restore();
  }
  line(path, col = C.ink, w = 5) { const c = this.c; c.save(); c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(path); c.restore(); }
  // A strip of paper bent along a curve: arms, trunks, tails, taps.
  strip(pts, w, col, lift = 5) {
    const c = this.c, p = curve(pts); c.save(); c.lineCap = c.lineJoin = 'round';
    c.shadowColor = 'rgba(62,28,48,.36)'; c.shadowBlur = lift * 2.2; c.shadowOffsetX = lift * .7; c.shadowOffsetY = lift;
    c.strokeStyle = col; c.lineWidth = w; c.stroke(p); c.shadowColor = 'transparent';
    c.strokeStyle = this.fibre; c.stroke(p); c.restore();
  }
  text(s, x, y, size, col, { align = 'center', lift = 4 } = {}) {
    const c = this.c; c.save(); c.font = `800 ${size}px "Baloo 2"`; c.textAlign = align; c.textBaseline = 'middle';
    c.shadowColor = 'rgba(62,28,48,.35)'; c.shadowBlur = lift * 2; c.shadowOffsetY = lift; c.fillStyle = col; c.fillText(s, x, y); c.restore();
  }
}
export const ell = (x, y, rx, ry = rx, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, 7); return p; };
export const box = (x, y, w, h, r = 10) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
export const poly = pts => { const p = new Path2D(); pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); return p; };
export const svg = d => new Path2D(d);
export const curve = q => { const p = new Path2D(); p.moveTo(...q[0]); for (let i = 1; i < q.length - 1; i++) { const e = i === q.length - 2 ? q[i + 1] : [(q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2]; p.quadraticCurveTo(...q[i], ...e); } if (q.length === 2) p.lineTo(...q[1]); return p; };
// Hand-cut blob: an ellipse with a seeded wobble, so no edge is machine perfect.
export const blob = (x, y, rx, ry, seed = 1, w = .05, n = 14) => { const r = rnd(seed * 99 + 1), q = [...Array(n)].map((_, i) => { const a = i / n * 6.2832, k = 1 + (r() - .5) * 2 * w; return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]; }); const p = new Path2D(), m = i => { const a = q[i % n], b = q[(i + 1) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }; p.moveTo(...m(0)); for (let i = 1; i <= n; i++) p.quadraticCurveTo(...q[i % n], ...m(i)); return p; };
// A sign: a rounded slab cut by hand, corners never quite equal. Holds text without wasting its ends.
export const sign = (w, h) => svg(`M${-w / 2 + 40} ${-h / 2 + 6} Q0 ${-h / 2 - 12} ${w / 2 - 46} ${-h / 2} Q${w / 2 + 4} ${-h / 2 + 4} ${w / 2} ${-h / 2 + 56} L${w / 2 - 8} ${h / 2 - 48} Q${w / 2 - 6} ${h / 2} ${w / 2 - 60} ${h / 2 - 2} Q0 ${h / 2 + 12} ${-w / 2 + 52} ${h / 2} Q${-w / 2 - 4} ${h / 2 - 2} ${-w / 2 + 6} ${h / 2 - 54} L${-w / 2} ${-h / 2 + 50} Q${-w / 2} ${-h / 2 + 6} ${-w / 2 + 40} ${-h / 2 + 6}Z`);
