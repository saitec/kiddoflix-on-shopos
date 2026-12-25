# Hoppy and the fireflies

A 15-second test film for Wild Wild School. It takes one beat from *Hoppy's Big Show and Tell* and rebuilds it from nothing in Blender, with real fur, real light and big Pixar-style eyes.

![The film, small and silent](pictures/film.gif)

**Watch it with sound:** [the film, 1080p](film/hoppy_fireflies_15s_1080p.mp4) · [side by side with the episode](film/hoppy_before_after.mp4) (original on the left)

## What this is for

The brief had two halves that pull against each other:

1. It should look like it came out of a big-budget game's rendering pipeline.
2. It is a kids' show, so it has to be cute. The eyes should feel like Pixar, while the realism stays high.

The branch is `shot/show-and-tell-fireflies`, and everything it adds is inside this folder. It answers one question: **can the show look like this, with the same characters and the same scene?** This is one finished sample, not a new episode, and nothing on `main` depends on it.

- **Source:** *Hoppy's Big Show and Tell*, 15 seconds starting at 1:20.4.
- **Kept:** the characters, the magic chest, the three friends around the light, and the original voices.
- **Changed:** the episode cuts to the daytime classroom about halfway through. This version stays in the glowing room and gives the ending to a firefly.
- **No AI image or video model made these pictures.** Python code builds every shape, hair and light, and Blender renders them.

## What happens

![The six shots](pictures/shots.jpg)

| Shot | Time | On screen |
|---|---|---|
| 1 | 0.0 to 2.1 s | One spotlight. Hoppy peeks over a huge chest. The friends watch from the dark. |
| 2 | 2.1 to 3.8 s | Close on Hoppy. Eyes shut, deep breath. |
| 3 | 3.8 to 5.5 s | The lid swings up and gold light spills out. |
| 4 | 5.5 to 9.6 s | All three lean into the glow. The first fireflies rise. |
| 5 | 9.6 to 11.7 s | Wider. They look up as the room fills with lights. |
| 6 | 11.7 to 15.0 s | A firefly lands on Hoppy's nose. Hoppy goes cross-eyed, then grins. |

## How the look got here

![Six stages of the same shot](pictures/how_the_look_changed.jpg)

The first version was realistic but not cute. These changes did most of the work:

- **Eyes:** large highlights that stay put as the eye moves. Without them the eyes looked dead, however detailed the iris was.
- **Tiger colour:** warm light turned orange fur brown, so the fur was pushed well past the "correct" orange.
- **Elephant's trunk:** it hung over the mouth, so you couldn't read the smile. It now curls to the side.
- **Eyelids:** shut lids looked like grey domes. They are now flatter, warmer and softly lit.
- **Light:** cold blue before the chest opens, gold after. That one change carries the story.

## How it is made

```
 sculpt.py          perform.py             scene.py            finish.py         assemble.sh
 shapes and fur  +  acting, camera,   -->  Blender scene  -->  glow, colour, --> film with
 for the cast       light, fireflies       and render          grain             sound
```

| File | What it does |
|---|---|
| `src/sculpt.py` | Builds the heads, ears, bodies and clothes from maths, then grows about 1.2 million hairs on them |
| `src/perform.py` | The whole performance. Give it a frame number and it says where everything is. **Change acting, timing or cameras here.** |
| `src/scene.py` | Materials, eyes, chest, stage and lights. Turns the performance into Blender keyframes and renders |
| `src/finish.py` | Bloom, a touch of lens softness, film colour and grain |
| `src/draft.sh` | A quick, rough pass of every third frame |
| `src/farm.py` | Renders all 360 frames. Safe to stop and restart. Checks each frame against the draft |
| `src/worker.py` | Lets a second laptop on the same Wi-Fi take frames |
| `src/assemble.sh` | Joins the frames and sound into the film |
| `tools/` | A contact sheet maker, and a check for flashes at the cuts |

Mouths follow the loudness of the original voices, not the exact sounds, so they open and close on time but don't form each letter.

## Run it

This was built on a Mac with an M3 Pro and 18 GB of memory, using Blender 5.3.1, Python 3.12 and ffmpeg. The renderer is set to use an Apple graphics chip. On another system, change `METAL` in `settings()` in `src/scene.py`, and set `BLENDER` and `BLENDER_OCIO` to your own paths.

From this folder:

```bash
python3.12 -m venv .venv && .venv/bin/pip install -r requirements.txt
for who in props hoppy tiger elephant; do .venv/bin/python src/sculpt.py $who; done
```

One picture, at frame 200:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P src/scene.py -- still 200 build/test 32 50
.venv/bin/python src/finish.py build/test build/test/png
```

The two numbers at the end are quality (samples) and size (percent of 1080p).

The whole film:

```bash
zsh src/draft.sh
.venv/bin/python src/farm.py final 32 83
zsh src/assemble.sh
```

A final frame takes roughly 15 to 25 seconds when nothing else is using the graphics chip, so allow about two hours. The finished film goes to `exports/`.

To get a Blender file you can open and edit, run this. It writes `build/hoppy.blend`:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P src/scene.py -- build
```

## Lessons that cost us time

- **Don't split one shot between two different Macs.** An M2 and an M3 Pro draw fur differently: the M2's fur came out about 8% brighter, which would flicker. Give each machine whole shots, or start with `METALRT=OFF` on every machine.
- **8 GB of memory isn't enough for this scene.** The M2 Air took about 187 seconds a frame, against about 20 on the M3 Pro.
- **Check every frame's brightness.** When two Blender jobs shared the graphics chip, some frames came out black with no error. `farm.py` catches this.
- **Keep things moving past a cut.** The last frame before a cut had no motion, so no motion blur, and the fur flashed brighter for one frame. `scene.py` now fixes this only when that frame is rendered **on its own**. After a full render, redo the five cut frames one at a time:

```bash
for f in 50 90 131 230 280; do /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P src/scene.py -- still $f build/final 32 83; done
zsh src/assemble.sh && zsh tools/check_cuts.sh
```

## Where it stands

**Done:** the 15-second film. All 360 frames were checked for black frames and flicker.

**Known weak spots**

- Nobody has signed off the lip sync by ear yet.
- The elephant's and tiger's bodies and hands are simpler than their faces, and their arms barely move.
- Frames were rendered at about 1594 x 896 and enlarged to 1080p. A big screen would need a full-size render.
- The designs were matched to the episode by eye, not taken from the studio's own models.

**Good next steps**

1. Give the elephant and tiger proper acting. Every later scene would reuse it.
2. Decide whether this cast or the one in `skills/kiddo-blender` on `main` is the one to build on. They were made separately and don't share models.
3. Try a daytime classroom scene, which this look hasn't been tested on.

**Before merging into `main`:** watch it once at phone size with the sound on, compare the characters with the [show bible](../../skills/kiddo-continuity/references/bible.md), and add a line to `CHANGELOG.md`. That line is left out here so it doesn't clash with other work on `main`.

## Not in this folder

- **The full episode.** Only the 16 seconds of audio the acting needs is here. To rebuild the side-by-side, put the episode at `refs/source.mp4`.
- **The 72 MB master and the 112 MB Blender file.** They are too big for this upload. The commands above rebuild both.
- **The raw frames**, about 1 GB.

The way of working (one performance file, drafts first, checks on every frame) follows the Hummingbird method for code-made 3D films.
