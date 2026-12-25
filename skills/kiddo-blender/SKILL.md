---
name: kiddo-blender
description: Use Blender models of the Wild Wild School cast (Hoppy, Elephant, Tiger, Monkey, Giraffe teacher, Bear principal) for character sheets, storyboards, pre-visualization and final 3D frames. Use when someone wants to plan a shot before generating it, block a scene, try a camera move, pose or light a character, render a character sheet, or get depth, normal and ID guide clips for a video model.
---

# The cast in Blender: plan it, then finish it

Six rigged models, one stage, and one text file that describes the shots. The same file makes the storyboard, the preview, the guide passes and the final frames, so nothing drifts between them.

```text
 shots.json --> board.jpg --> previs.mp4 --+--> final.mp4          (Blender, with fur)
               (still per     (fast, no    |
                shot)          fur)        +--> depth / normal / id (guides for your video model)
```

## Setup

Blender itself is enough to open the `.blend` files. To run the scripts you need Python 3.13 and:

```bash
pip install bpy numpy scipy scikit-image pillow
```

`ffmpeg` must be on the path. Built and tested with `bpy` 5.3.1.

## From idea to final shot

1. **Write the shots.** Copy `shots/show-and-tell.json`. Give each shot a name, a length, a camera and some acting.
2. **Board it.** About a minute for five shots on four CPU cores.
   ```bash
   python3 scripts/previs.py shots/show-and-tell.json --still board.jpg
   ```
   Look at the board. Fix framing, eyelines and who stands in front of whom before anything moves.
3. **Preview it.**
   ```bash
   python3 scripts/previs.py shots/show-and-tell.json --out previs.mp4
   ```
   Cut it against the dialogue. Changing a shot here costs minutes, not a new generation.
4. **Finish it**, one of two ways:
   - **In Blender.** Same file, fur and full light. Add `--gpu` if the machine has one.
     ```bash
     python3 scripts/previs.py shots/show-and-tell.json --out final.mp4 --final
     ```
   - **With your video model.** Export the guides, then give the model three things: the character sheets as references, the preview or depth clip as the motion guide, and the first still of the shot as the start frame.
     ```bash
     python3 scripts/previs.py shots/show-and-tell.json --out depth.mp4 --guide depth
     ```
     `--guide` takes `depth` (near is white), `normal`, or `id` (one flat colour per character). Take the wording for the cast from the prompt blocks in `kiddo-continuity`.
5. **Check it** with `kiddo-continuity`. For a dream or a lesson, pass the result through `kiddo-restyle`.

Prefer to work by hand? `--blend scene.blend` saves the scene with every move keyed. Open it in Blender and carry on.

## The shot file

```json
{ "name": "behind-the-box", "sec": 2.5, "board": 0.55,
  "camera": [{ "t": 0, "at": [0.1, -5.2, 1.25], "to": [0, 0, 1.0], "lens": 45, "fstop": 2 },
             { "t": 1, "at": [0, -4.1, 1.35] }],
  "act": { "hoppy": [{ "t": 0, "up": 0, "mouth": 2, "brow": 0.9 },
                     { "t": 0.35, "up": 0.74, "look": [-0.8, 0.2] }] } }
```

`t` runs from 0 to 1 inside the shot. Everything between two keys is eased. Characters face the camera, which sits on the minus Y side. X runs left to right on screen. Hoppy's head tops out near 1.0 and the teacher stands at 2.8.

| Field | Meaning |
|---|---|
| `at`, `turn`, `up` | Place on the floor, turn in degrees, height off the floor |
| `pose` | `rest` `wave` `cheer` `flex` `shy` `point` `bell` `hip` `present`, or joints as `{"armR": [forward, raise, twist]}` |
| `head` | `[nod, tilt, turn]` in degrees |
| `look` | Eyes, `[left -1 to right 1, down -1 to up 1]`, as seen on screen |
| `mouth` | 0 smile, 1 open, 2 sad, 3 oh. `"talk": true` flaps it |
| `brow`, `blink` | Brow -1 cross to 1 worried. Blink 0 to 1. Blinks also happen by themselves |
| `hops` | Number of jumps in the shot |
| `hide` | Props only |

`board` picks the moment the storyboard shows. Props: `gift`, `chest`. Joints: `body neck head armL armR foreL foreR legL legR earL earR tail`.

## Character sheets

One 4K page per lead: beauty shot, four-way turnaround, six faces, two close-ups, colours.

```bash
python3 scripts/sheet.py hoppy --out sheets          # add --draft for a quick look
```

The finished six are in `demo/cast`. Use them as reference images and as the picture everyone checks against.

## Changing a model

The models are sculpted in `scripts/cast3d.py` from soft shapes that melt together, then grown with real hair strands. Change a number, rebuild, look at a draft sheet:

```bash
python3 scripts/cast3d.py tiger --blend models/tiger.blend
```

- `field.py`: the sculpting tools. `kit.py`: materials, fur, eyes, mouths, rig, poses, lights.
- `set3d.py`: the stage and the props. Add a new set as a function and list it in `SETS`.
- On the rig in Blender, `look_x look_z blink brow mouth fur` are custom properties. Set `fur` to 0 for a fast viewport.

## Know the limits

- These are matched by eye to finished episode frames. They are not the studio's own rigs. If you have those, load them in `previs.py` in place of `load()`.
- Limbs turn at the joints like a good puppet. There is no skin stretch, no finger rig and no cloth simulation.
- The mouth has four shapes. That is enough to plan with, not enough for close-up lip sync.
- The guides are ready to use, but no video model has been run on them here.
- `--gpu` and `--engine eevee` are there for your machines. They were not tested, because this was built without a GPU.
