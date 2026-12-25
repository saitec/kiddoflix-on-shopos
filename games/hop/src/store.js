// What is remembered between visits. A page that may not remember (a private window) plays all the same.
const KEY = 'kiddoflix-hop'
let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEY)) ?? {} } catch {}
export const recall = (name, other) => kept[name] ?? other
export function keep(name, value) { kept[name] = value; try { localStorage.setItem(KEY, JSON.stringify(kept)) } catch {} }
