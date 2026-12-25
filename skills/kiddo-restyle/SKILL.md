---
name: kiddo-restyle
description: Turn finished Wild Wild School footage into another look in code (32 atlas styles plus chalk, such as riso, gouache, cel, felt, clay, papercut, jewel or starlit) with no image or video model. Use when someone gives a clip and wants it restyled, wants a dream, memory, lesson or bedtime version of a shot, or needs a before and after.
---

# Restyle a finished shot

The script keeps the animation, timing and sound. Only the picture surface changes.

```bash
python3 scripts/restyle.py episode.mov out.mp4 --look riso --start 74 --dur 6
```

`--look` takes a name or an atlas number. `--list` prints all 33. `scripts/atlas.py` holds one short recipe per look, built from the tools in `scripts/brushes.py`.

## Steps

1. Choose the look with `kiddo-looks`.
2. Find the shot's exact start and end. Stay inside one shot. A cut inside the clip is fine, but it looks like a mistake.
3. Test one frame first. It takes a few seconds:
   ```bash
   python3 scripts/restyle.py episode.mov test.png --look gouache --start 101
   ```
4. Look at the test at full size, then at phone size. Check the eyes, glasses, bow, cap and Hoppy's ears.
5. Render the clip. Watch it once at full speed for flicker.

## Choosing the shot

| Look | Best on | Avoid |
|---|---|---|
| riso | Outdoor, dark or muddy shots | Close-ups of the grey elephant: she gets paler |
| gouache | Wide shots, food, crowds of colour | Very small faces: under about 80 px they smear |
| chalk | Hands, props, one character | Dark scenes: they vanish into the board |
| nightglow | Bright interiors | Shots that are already night |
| cel | Big expressions | Fine tweed or fur close-ups |
| Any look that repaints the wall | Hoppy, the elephant, wide shots | The bear, the monkey, and close-ups of the tiger or giraffe, unless you add `--wall 0.3` |
| `spiral`, `jewel`, `blossom`, `fifties`, `folktale` | Still camera: the pattern stays fixed to the screen | Pans and pushes, where the pattern seems to slide |

## Adding a look

Write one function in `atlas.py` and add it to `MORE`. Start with `repaint` (wall), then `paint` or `flat` (surface), `steps` (values), `palette` or `grade` (colour), `ink` (line), and finish with `keep_faces` so eyes and glasses survive.

## If it looks wrong

- **Faces are blocky (gouache).** Lower the two radii in `gouache`.
- **A character took the colour of the wall.** The bear, monkey, tiger and giraffe share its hue. Add `--wall 0.3`, or choose `cel`, `gouache`, `riso` or `nightglow`.
- **Lines are noisy (cel).** Raise the threshold in `lines` a little.
- **It flickers.** You added per-frame randomness. All noise must come from `noise()` with a fixed seed.

`--height 720` is faster for review. Deliver at 1080.
