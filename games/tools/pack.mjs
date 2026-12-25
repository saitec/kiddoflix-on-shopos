// Figures lie beside the page as text: gzip, then base64 in { "base64": ... }, for hosts that hand out only text, pictures and sound. node tools/pack.mjs <folder>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
const dir = process.argv[2]; for (const f of readdirSync(dir)) if (f.endsWith('.bin.json')) { const b = readFileSync(`${dir}/${f}`); if (b[0] === 0x7b) continue; const t = JSON.stringify({ base64: gzipSync(b, { level: 9 }).toString('base64') }); writeFileSync(`${dir}/${f}`, t); console.log(f, b.length, '->', t.length) }
