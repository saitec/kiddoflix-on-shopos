// All six puppets on one sheet. Use it to check a rig after any change.
import { cast } from '../lib/cast.js'; import { box, C } from '../lib/paper.js';
export const size = [1920, 1080], dur = 2, cues = [];
export function draw(p, t) { p.sheet(box(-9, -9, 1938, 1098, 0), C.wall, { lift: 0 }); [['hoppy', 180, 1.25], ['monkey', 460, 1.25], ['elephant', 800, 1.25], ['tiger', 1130, 1.25], ['giraffe', 1410, 1.2], ['bear', 1710, 1.1]].forEach(([n, x, s]) => p.at(x, 960, 0, s, () => cast[n](p, { mouth: .5 }))); }
