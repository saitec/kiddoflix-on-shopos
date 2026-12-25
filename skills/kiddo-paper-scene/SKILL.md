---
name: kiddo-paper-scene
description: Draw a new Wild Wild School clip entirely in code with the six cast members as cut-paper puppets. Use for episode title cards, lesson recaps (hand washing, sharing, tidying), song scenes, end cards, stickers and shorts, or whenever a scene must match exactly from shot to shot.
---

# Draw a paper scene

A scene is one JavaScript file that draws the frame for any time `t`. The same `t` always gives the same picture, so nothing drifts and any frame can be fixed.

## Title card, no code needed

```bash
node scripts/render.mjs title out.mp4 --q "title=The Lunchbox|Avalanche&cast=elephant,monkey,hoppy,giraffe&ground=green"
```

`|` breaks the line. Grounds: `teal`, `pink`, `blue`, `purple`, `green`. Cast: `hoppy`, `elephant`, `tiger`, `giraffe`, `monkey`, `bear`. Use up to four.

## New scene

1. **Write the lesson as steps.** Three to five, one verb each. "Wet, Soap, Scrub, Rinse, Dry."
2. **Stage it.** One host does the action. One or two friends watch from fixed spots. Put the action in clear space at the centre, never behind a prop or a chin.
3. **Copy `scenes/handwash.js`** and change the steps, the props and the host's hands. Export `size`, `dur`, `cues` and `draw(p, t, q)`.
4. **Check stills before motion.** Render one per step:
   ```bash
   node scripts/render.mjs handwash step3.png --t 6.2
   ```
5. **Render**, then look at a contact sheet of the whole clip:
   ```bash
   node scripts/render.mjs handwash out.mp4
   ```

To preview live, serve this folder and open `stage.html?scene=handwash`.

## Camera moves

`scenes/flight.js` flies through a paper forest to the school while day turns to night. Copy it for openings, endings and "meanwhile" shots.

```bash
node scripts/render.mjs flight out.mp4
```

- Every sheet has a depth `z`. `depth(z, x, y, draw)` works out its size and place.
- Export `fps = 24` when the camera moves. Keep the puppets on twos with `on2`.
- Sheets close to the lens go soft. That sells the scale.
- One move per shot. Settle before any words appear.

## Rules

- **One word on screen at a time**, big, in the same place.
- **Show the step in three ways:** the action, the icon, the word. A child who cannot read still follows.
- **Puppets move on twos** (12 drawings a second). `stage.html` does this for you unless the scene exports its own `fps`.
- **Paper pops up, overshoots once and settles.** Use `pop()`. Nothing fades.
- **The wall is cool.** The cast is warm.
- **Props have one home.** Set the position once at the top of the file. The tap never changes.
- **Get the lesson right.** Check health and safety steps against current public guidance. In real life scrubbing takes about 20 seconds, so have the voice or the song say so.

## Puppets

`cast.hoppy(p, pose)` draws at the current origin, between the feet. Place it with `p.at(x, y, rotation, scale, () => ...)`.

| Pose | Range | Effect |
|---|---|---|
| `look` | `[-1..1, -1..1]` | Where the eyes point. Point them at the action |
| `mouth` | 0 to 1 | Closed smile to wide open |
| `brow` | -1 to 1 | Changes the brow angle |
| `blink` | 0 or 1 | Eyes closed |
| `tilt` | radians | Head tilt. Keep under 0.1 |
| `armL`, `armR` | `[x, y]` or `null` | Hand position. `null` hides the arm so you can draw it in front of a prop |
| `trunk`, `flap` | elephant only | Trunk tip, ear angle |

After changing a puppet, render `castsheet` and compare it with the 3D model.

## Sound

`scripts/sound.mjs` writes a short marimba bed and one pop at each cue. It is a placeholder at about -18 LUFS. Replace it with the show's own music and voice.
