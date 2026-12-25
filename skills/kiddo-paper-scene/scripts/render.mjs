#!/usr/bin/env node
// node scripts/render.mjs handwash out.mp4            full clip with sound
// node scripts/render.mjs title out.png --t 2 --q "title=Bubble Trouble&cast=monkey,hoppy"
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module';
import { score } from './sound.mjs';
const root = path.resolve(import.meta.dirname, '..'), [scene, out, ...r] = process.argv.slice(2), opt = (k, d) => { const i = r.indexOf('--' + k); return i < 0 ? d : r[i + 1]; };
if (!scene || !out) { console.log('usage: render.mjs <scene> <out.mp4|out.png> [--t s] [--q query] [--scale n] [--jobs n]'); process.exit(2); }
const { chromium } = createRequire(path.join(process.cwd(), 'x.js'))('playwright');
const mime = { '.js': 'text/javascript', '.html': 'text/html', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (!f.startsWith(root) || !fs.existsSync(f)) return s.writeHead(404).end(); s.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${srv.address().port}/stage.html?still&scene=${scene}&scale=${opt('scale', 1)}&${opt('q', '')}`;
const open = async () => { const b = await chromium.launch(), pg = await b.newPage(); pg.on('pageerror', e => { console.error(e.message); process.exitCode = 1; }); await pg.goto(url); await pg.waitForFunction('window.ready', null, { timeout: 60000 }); return { b, pg }; };
const still = /\.(png|jpg)$/.test(out), crew = await Promise.all([...Array(still ? 1 : +opt('jobs', Math.min(4, os.availableParallelism())))].map(open)), { pg } = crew[0];
const info = await pg.evaluate('info');
if (still) fs.writeFileSync(out, Buffer.from(await pg.evaluate(t => grab(t), +opt('t', info.dur / 2)), 'base64'));
else {
  const wav = path.join(os.tmpdir(), `kiddo-${process.pid}.wav`); fs.writeFileSync(wav, score(info.dur, info.cues));
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(info.fps), '-i', '-', '-i', wav, '-r', '24', '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round(info.dur * info.fps);                              // each browser draws every nth frame, written in order
  for (let i = 0; i < n; i += crew.length) for (const f of await Promise.all(crew.slice(0, n - i).map((c, j) => c.pg.evaluate(t => grab(t), (i + j) / info.fps + .001)))) if (!ff.stdin.write(Buffer.from(f, 'base64'))) await new Promise(ok => ff.stdin.once('drain', ok));
  ff.stdin.end(); await new Promise(ok => ff.on('close', c => { process.exitCode ||= c; ok(); })); fs.unlinkSync(wav);
}
await Promise.all(crew.map(c => c.b.close())); srv.close();
