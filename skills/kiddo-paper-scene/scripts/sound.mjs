// A small marimba bed plus one soft pop per cue, written as samples. No library music to clear.
export function score(dur, cues, sr = 48000) {
  const n = Math.round(dur * sr), x = new Float32Array(n), hz = m => 440 * 2 ** ((m - 69) / 12);
  const mallet = (t, m, g) => { const s = Math.round(t * sr), f = hz(m); for (let i = 0; i < sr * .7 && s + i < n; i++) { const a = i / sr; x[s + i] += g * (Math.sin(6.2832 * f * a) * Math.exp(-6 * a) + .28 * Math.sin(6.2832 * f * 3.93 * a) * Math.exp(-20 * a)) * Math.min(1, a * 500); } };
  const tune = [72, 0, 76, 79, 0, 76, 74, 0, 72, 0, 74, 76, 0, 72, 69, 0, 69, 0, 72, 77, 0, 76, 72, 0, 74, 0, 79, 77, 0, 74, 71, 0], bass = [48, 53, 53, 55];
  for (let k = 0; k * .15 < dur - .5; k++) { if (tune[k % 32]) mallet(k * .15, tune[k % 32], .13); if (k % 4 === 0) mallet(k * .15, bass[(k >> 3) % 4] + (k % 8 ? 7 : 0), .17); }
  for (const c of cues) { const s = Math.round(c * sr); for (let i = 0; i < sr * .09 && s + i < n; i++) { const a = i / sr; if (s + i >= 0) x[s + i] += .3 * Math.sin(6.2832 * (300 * a + 2600 * a * a)) * Math.exp(-38 * a); } }
  let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); const f = Math.round(sr * .35), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(x[i] / pk * .7 * Math.min(1, (n - i) / f) * 32767), 44 + i * 2);
  return b;
}
