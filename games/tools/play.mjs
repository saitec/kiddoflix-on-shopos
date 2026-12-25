// Plays every episode to its end with the look-ahead pilot. node tools/play.mjs
import { EPISODES } from '../hop/src/levels.js'
import { Pilot, Run } from '../hop/src/rules.js'
for (const level of EPISODES) {
  const run = new Run(level), pilot = new Pilot(); let t = 0, outs = 0; const where = []
  while (run.state !== 'done' && t < 150) { for (const e of run.step(1 / 60, pilot.think(run, 1 / 60))) { if (e.name === 'bump') where.push(`${e.thing.look}@${e.thing.s.toFixed(0)}`); if (e.name === 'out') { outs++; run.begin(run.from) } } t += 1 / 60 }
  const all = (k) => level.things.filter((x) => x.kind === k).length; console.log(level.id.padEnd(20), run.state, `${t.toFixed(0)} s`, `length ${level.length.toFixed(0)}`, `stars ${run.stars}/${all('star')}`, `mangoes ${run.mangoes}/${all('mango')}`, `bumps ${run.bumps}`, where.join(' '), outs ? `OUT ${outs}` : '')
}
