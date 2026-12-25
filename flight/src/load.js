// Every file that a picture needs comes through here (the sounds come by themselves, the game does not wait for them): what has arrived is counted for the line under the title, what was packed with gzip is unpacked, and a file that does not come is named.
let arrived = 0, tell = () => {}
// The page says in which form the .bin files lie beside it, and how many bytes come through here in all. 'bin': as they are. 'json': as text in { "base64": ... }, for hosts that hand out only text, pictures and sound (tools/site.mjs writes both).
const [form, total, ...files] = (document.querySelector('meta[name="flight:files"]')?.content ?? 'bin 12200000').split(' ')
export const TOTAL = Number(total)
export const count = () => arrived

function bytesOf(text) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text)
  const s = atob(text), a = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i)
  return a
}

/** tell(bytes) is called whenever more has arrived. */
export function onArrival(f) { tell = f; f(arrived) }

class Missing extends Error { constructor(url) { super(`${url.split('/').pop()} did not arrive`); this.name = 'Missing' } }

async function get(url) {
  const text = form === 'json' && url.endsWith('.bin')
  if (text) url += '.json'
  let answer
  try { answer = await fetch(url) } catch { throw new Missing(url) }
  if (!answer.ok) throw new Missing(url)
  const parts = [], from = answer.body.getReader()
  try { for (;;) { const { done, value } = await from.read(); if (done) break; parts.push(value); arrived += value.length; tell(arrived) } } catch { throw new Missing(url) }
  const file = new Blob(text ? [bytesOf(JSON.parse(await new Blob(parts).text()).base64)] : parts), start = new Uint8Array(await file.slice(0, 2).arrayBuffer())
  return start[0] === 0x1f && start[1] === 0x8b ? new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : file.arrayBuffer()
}
// A built page also names its files, so that all of them are on their way before the program knows what it needs them for: those of the first picture, then the rest.
const FIRST = /^(places|ways|models\.json|set|plants|colour|leaf_|pink_flower|hoppy|air)/, ahead = new Map(), call = (f, after) => { const url = './assets/' + f, p = after ? after.then(() => get(url)) : get(url); p.catch(() => {}); ahead.set(url, p); return p }
const first = Promise.allSettled(files.filter((f) => FIRST.test(f)).map((f) => call(f))); for (const f of files) if (!FIRST.test(f)) call(f, first)
export function grab(url) { const p = ahead.get(url) ?? get(url); ahead.delete(url); return p }
const lists = new Map()
export function grabJSON(url) { if (!lists.has(url)) lists.set(url, grab(url).then((b) => JSON.parse(new TextDecoder().decode(b)))); return lists.get(url) }
export const grabPicture = async (url, how) => createImageBitmap(new Blob([await grab(url)]), how)
