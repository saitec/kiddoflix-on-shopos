// The five episodes as scores: phrases of things to hop over, on and through, written one after the other. Everything is measured in Hoppys: he is one unit tall without his ears.
class Score {
  constructor() { this.things = []; this.s = 6; this.gates = [] }
  put(kind, look, at, w, h, more = {}) { this.things.push({ kind, look, s: this.s + at, w, h, y: 0, ...more }); return this }
  rest(n) { this.s += n; return this }
  gate() { this.gates.push(this.s); return this.rest(4) }
  stars(at, n, y = 0.55, gap = 1.05) { for (let i = 0; i < n; i++) this.things.push({ kind: 'star', s: this.s + at + i * gap, y }); return this }
  arc(at, n, high = 2.1, wide = 4.6, low = 0.6) { for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0.5; this.things.push({ kind: 'star', s: this.s + at - wide / 2 + u * wide, y: low + (high - low) * 4 * u * (1 - u) }) } return this }
  mango(at, y) { this.things.push({ kind: 'mango', s: this.s + at, y }); return this }
  // ---- phrases
  hop(look, w = 0.7, h = 0.7, more) { this.put('trap', look, 4, w, h, more).arc(4, 5, 2.1, 4.4); return this.rest(8.6) }
  two(look, gap = 5.4) { this.put('trap', look, 4, 0.7, 0.7).put('trap', look, 4 + gap, 0.7, 0.7).arc(4, 3, 2.1, 3).arc(4 + gap, 3, 2.1, 3); return this.rest(8.6 + gap) }
  wide(look, w = 4.6) { this.put('trap', look, 5, w, 0.28).arc(5, 7, 2.9, w + 1.6); return this.rest(11) }      // too wide for one hop: the ears are needed
  stairs(look, n = 3, w = 3, up = 0.8) { for (let i = 0; i < n; i++) this.put('solid', look, 4 + i * (w + 1.1), w, up * (i + 1)).stars(4 + i * (w + 1.1) - 0.8, 3, up * (i + 1) + 0.6, 0.8); return this.rest(4 + n * (w + 1.1) + 2) }
  ledge(look, w = 7, h = 1.35, under) { this.put('solid', look, 6, w, h).stars(6 - w / 2 + 1, Math.floor(w - 1), h + 0.6, 1); if (under) this.put('trap', under, 6 + 0.8, 0.6, 0.6, { y: h }).arc(6.8, 1, h + 2.1, 0); return this.rest(6 + w / 2 + 3) }
  spring(look, power = 15.4, more = {}, high = 5.2) { this.put('spring', look, 4, 1.7, 0.75, { power, ...more }).arc(7.6, 7, high, 5.6, 1.6).mango(7.6, high + 1.0); return this.rest(14.5) }
  bubbles(n, gap = 4.3, y = 1.15) { for (let i = 0; i < n; i++) this.put('bubble', 'bubble', 5 + i * gap, 1.25, 1.25, { y: y + (i % 2) * 0.5 }).arc(5 + (i + 0.5) * gap, 3, y + 3, 1.8, y + 2.3); return this.rest(6 + n * gap + 1) }
  rollers(look, n = 1, gap = 9, w = 0.9) { for (let i = 0; i < n; i++) this.put('trap', look, 9 + i * gap, w, w, { roll: 2.6 }); this.stars(3, 5); return this.rest(9 + n * gap) }
}
const score = (write) => { const s = new Score(); write(s); return { things: s.things.sort((a, b) => a.s - b.s), length: s.s + 6, gates: s.gates } }

export const EPISODES = [
  { id: 'sports-day', title: 'Sports Day Mix-Up', set: 'field', hint: { finger: 'Tap to hop. Hold for a higher one.', key: 'Press space to hop. Hold for a higher one.' }, hue: '#76C93B', path: { bend: 0.16, hills: 0.35 },
    ...score((s) => s.stars(0, 5).rest(7).hop('hurdle').rest(2).hop('hurdle').stars(0, 4).rest(5).two('cone').ledge('podium', 5, 0.9).rest(1).spring('elephant', 15.6, { toss: true, h: 1.55, w: 2.2 }).rest(2).gate().rollers('football', 2).stairs('podium', 3).rest(2).two('hurdle', 5.2).wide('puddle', 4.2).rest(1).rollers('football', 1).spring('elephant', 15.6, { toss: true, h: 1.55, w: 2.2 }).hop('cone').stars(0, 6).rest(5)) },
  { id: 'bubble-trouble', title: 'Bubble Trouble', set: 'school', room: 'wash', hint: { finger: 'In the air, tap again and hold: his ears can fly.', key: 'In the air, press again and hold: his ears can fly.' }, hue: '#0AB8B4', path: { bend: 0.1 },
    ...score((s) => s.stars(0, 5).rest(6).hop('soap').wide('foam', 4.4).rest(1).bubbles(2).rest(1).two('duck').ledge('bench', 7, 1.0, 'soap').rest(1).gate().put('trap', 'foam', 14.5, 15, 0.28).bubbles(5, 4.0).rest(2).rollers('duck', 2, 8, 0.75).stairs('sink', 2, 3.4, 0.95).rest(2).hop('soap', 0.7, 0.8).put('trap', 'foam', 10, 8, 0.28).bubbles(3).stars(0, 6).rest(5)) },
  { id: 'lunchbox', title: 'The Lunchbox Avalanche', set: 'school', room: 'class', hint: { finger: 'Mind the fruit. It rolls.', key: 'Mind the fruit. It rolls.' }, hue: '#FFBC22', path: { bend: 0.12 },
    ...score((s) => s.stars(0, 5).rest(6).rollers('melon', 2, 8, 0.95).stairs('lunchbox', 3, 2.8, 0.75).rest(3).hop('banana', 0.8, 0.35).two('stack').rest(1).spring('trampoline', 15, {}, 4.9).gate().rollers('melon', 3, 7.5, 0.95).ledge('table', 9, 1.25, 'stack').rest(3).wide('banana', 3.6).stairs('lunchbox', 4, 2.4, 0.7).rest(3).rollers('melon', 2, 6.5, 0.95).spring('trampoline', 15, {}, 4.9).stars(0, 6).rest(5)) },
  { id: 'sleeping-principal', title: 'Sleeping Principal', set: 'school', room: 'office', hint: { finger: 'Shh. The softest thing here is him.', key: 'Shh. The softest thing here is him.' }, hue: '#7948D6', path: { bend: 0.1 }, pace: 1.03,
    ...score((s) => s.stars(0, 5).rest(6).two('clock').stairs('books', 3, 2.6, 0.7).rest(3).hop('clock').spring('bear', 16.2, { h: 1.2, w: 2.6 }, 5.9).rest(2).gate().ledge('desk', 9, 1.3, 'clock').rest(3).two('stack', 5.2).wide('papers', 4.6).stairs('books', 4, 2.3, 0.65).rest(3).rollers('globe', 2, 8, 1.0).two('clock', 5).spring('bear', 16.2, { h: 1.2, w: 2.6 }, 5.9).stars(0, 6).rest(5)) },
  { id: 'show-and-tell', title: 'Hoppy’s Big Show and Tell', set: 'school', room: 'stage', hint: { finger: 'Everyone is here. Off you go!', key: 'Everyone is here. Off you go!' }, hue: '#F7387C', path: { bend: 0.12 }, pace: 1.08,
    ...score((s) => s.stars(0, 5).rest(6).stairs('stump', 3, 2.4, 0.75).rest(3).two('cone', 5.4).spring('drum', 15.4, {}, 5.1).bubbles(3).rest(2).gate().rollers('football', 2, 8).stairs('box', 4, 2.4, 0.72).rest(3).wide('foam', 4.6).hop('clock').rest(1).spring('elephant', 15.6, { toss: true, h: 1.55, w: 2.2 }).rest(1).ledge('stump', 6, 1.0).two('stack', 5.6).rollers('melon', 1).bubbles(4, 4.1).stars(0, 8).rest(8)) },
]
