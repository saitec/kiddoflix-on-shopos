# 🐰🎬 Kiddo Flix on ShopOS

**Hosted version:** https://saitec.github.io/kiddoflix-on-shopos/

```text
  _  ___     _     _         _____ _ _
 | |/ (_) __| | __| | ___   |  ___| (_)_  __
 | ' /| |/ _` |/ _` |/ _ \  | |_  | | \ \/ /
 | . \| | (_| | (_| | (_) | |  _| | | |>  <
 |_|\_\_|\__,_|\__,_|\___/  |_|   |_|_/_/\_\

        (\ /)
        ( . .)   One ear up, one ear down.
        c(")(")  Same bunny in every shot.
```

![One shot sweeping through five looks](demo/stills/hero.webp)

Everything made so far for *Wild Wild School*, in one place. It starts with five Claude skills, and every one runs in code. They model your cast in Blender, plan shots, change the look of finished footage, draw new scenes and check episodes before upload. We built and tested them on five finished episodes:

- 🏃 Sports Day Mix-Up
- 😴 Sleeping Principal
- 🫧 Bubble Trouble
- 🎁 Hoppy's Big Show and Tell
- 🥪 The Lunchbox Avalanche

```text
   6 modelled leads   32 numbered looks + chalk   5 episodes checked   0 AI models used
```

## 🧰 The five skills

| Skill | Use it when | What comes out |
|---|---|---|
| 🧊 [`kiddo-blender`](skills/kiddo-blender/SKILL.md) | You want to plan a shot before you generate it, or need the cast in 3D | Character sheets, storyboards, moving previews, guide clips and final frames |
| 🎨 [`kiddo-looks`](skills/kiddo-looks/SKILL.md) | A scene should feel like a dream, a memory, a lesson or a song | One look, with the reason and the recipe |
| 🖌️ [`kiddo-restyle`](skills/kiddo-restyle/SKILL.md) | You have a finished shot and want it in another look | The same shot, restyled, with its sound |
| ✂️ [`kiddo-paper-scene`](skills/kiddo-paper-scene/SKILL.md) | You need a title card, a lesson recap or a song scene | A new clip drawn in code with your cast |
| 🔍 [`kiddo-continuity`](skills/kiddo-continuity/SKILL.md) | An episode is about to ship, or a clip is about to be generated | A list of joins to check, and prompt blocks that keep the school the same |

## 🧊 The cast, modelled in Blender

Each lead is a real 3D model with fur strands, stitched cloth, wet eyes and a rig you can pose. Open the `.blend` files in Blender, or drive them from a text file.

![Hoppy character sheet](demo/cast/hoppy.jpg)

![Bear principal character sheet](demo/cast/bear.jpg)

| | |
|---|---|
| ![Tiger](demo/cast/tiger.jpg) | ![Elephant](demo/cast/elephant.jpg) |
| ![Monkey](demo/cast/monkey.jpg) | ![Giraffe teacher](demo/cast/giraffe.jpg) |

Every sheet is 4K: one beauty shot, a four-way turnaround, six faces, two close-ups and the colours. Click one to zoom in. 🔎

## 🎥 Plan the shot, then finish it

One text file holds the cameras and the acting. It makes the storyboard, the moving preview and the final frames.

```text
                    .-------------.
                    | shots.json  |   who stands where, what the camera does
                    '------+------'
                           |
        +------------------+------------------+
        v                  v                  v
  +-----------+      +-----------+      +-----------------+
  | storyboard|  ->  |  preview  |  ->  |     final       |
  | 1 minute  |      |  no fur   |      | A. Blender, fur |
  +-----------+      +-----------+      | B. your video   |
     fix the            cut it to       |    model, led   |
     framing            the dialogue    |    by guides    |
                                        +-----------------+
```

Preview on the left, finished 3D on the right, from the same file:

![Preview next to final](demo/stills/previs-to-final.webp)

Here is a frame from Hoppy's Big Show and Tell, planned again from scratch:

![Episode frame, preview, final and depth guide](demo/stills/box-match.jpg)

And the storyboard for a new five-shot scene:

![Storyboard of five shots](demo/previs/board-final.jpg)

If you finish shots in a video model, export the **depth**, **normal** or **ID** guides. They tell the model where everyone stands. The character sheets tell it who they are.

![Depth, normal and ID guides](demo/stills/guides.jpg)

## 🎮 Play as Hoppy

Two browser games star your own bunny. Nothing to install: **[open the games](https://saitec.github.io/kiddoflix-on-shopos/)**.

[![Hoppy's Big Hop and Hoppy's Big Flight](demo/stills/games.jpg)](https://saitec.github.io/kiddoflix-on-shopos/)

- 🏃 **[Hoppy's Big Hop](https://saitec.github.io/kiddoflix-on-shopos/hop/):** hop through all five episodes. Each one ends with a clip from the show.
- 🦋 **[Hoppy's Big Flight](https://saitec.github.io/kiddoflix-on-shopos/flight/):** fly through a rain forest and turn gold into butterflies. The first load is about 28 MB.

The code and controls are in [`games`](games/README.md).

## 🗺️ How they fit together

```text
      an idea ----> kiddo-blender           a finished episode
         |          plan it in 3D                   |
         v                                          v
  +--------------+                         +------------------+
  | kiddo-looks  |                         | kiddo-continuity |
  | pick a look  |                         | check the joins  |
  +------+-------+                         +--------+---------+
         |                                          |
    +----+---------------+                  +-------+-------+
    |                    |                  |               |
    v                    v                  v               v
+---------------+ +-------------------+  all good       fix a join
| kiddo-restyle | | kiddo-paper-scene |     |               |
| old shot,     | | new clip,         |     v               v
| new surface   | | drawn from zero   |   ship it     cut away, restyle
+---------------+ +-------------------+               or regenerate
```

## 🎨 All 32 looks

Every style from 101 to 219 is here, plus a chalkboard of our own. This is one shot in all of them:

![One shot in 32 looks](demo/stills/wall-of-looks.jpg)

🖼️ Before and after for each look, on a different shot: [the gallery](demo/looks/README.md). ▶️ In motion: [`showreel.mp4`](demo/after/showreel.mp4), [`wall-of-looks.mp4`](demo/after/wall-of-looks.mp4).

## 🪄 Before and after

Your shot is on the left. The same shot after the code runs is on the right. No image or video model was used.

### 🏃 Riso: Sports Day Mix-Up, 1:14

Three inks on cream paper lift a dark shot. Best for races, chases and big physical gags.

![Sports Day before and after, riso](demo/stills/riso-sports-day.jpg)

### 🥪 Gouache: The Lunchbox Avalanche, 1:42

Soft storybook paint. Best for memories, stories within the story and happy endings.

![Lunchbox before and after, gouache](demo/stills/gouache-lunchbox.jpg)

### 🫧 Chalk: Bubble Trouble, 1:34

The shot is drawn on the classroom board. Best for how-to moments, counting and spelling.

![Bubble Trouble before and after, chalk](demo/stills/chalk-bubble-trouble.jpg)

### 🌙 Night glow: Hoppy's Big Show and Tell, 1:30

The same room with the lights out. Best for bedtime cuts and magic.

![Show and Tell before and after, night glow](demo/stills/nightglow-show-and-tell.jpg)

### 😴 Cel: Sleeping Principal, 1:27

Flat colour and brown ink. Best for slapstick, trailers and stickers.

![Sleeping Principal before and after, cel](demo/stills/cel-sleeping-principal.jpg)

▶️ Watch them move: originals in [`demo/before`](demo/before), results in [`demo/after`](demo/after).

## ✂️ Drawn from nothing

A camera flight through a paper forest, from morning to night, up to the treehouse school. Twelve seconds, all code.

![Paper flight to the school](demo/stills/flight.webp)

All six characters are paper puppets in [`cast.js`](skills/kiddo-paper-scene/lib/cast.js). They cannot drift between shots, because each one is a function.

🐰 Hoppy · 🐘 Elephant · 🐯 Tiger · 🦒 Giraffe · 🐵 Monkey · 🐻 Bear

![The six paper puppets](demo/stills/cast.jpg)

The hand-washing recap shows each step three ways: the action, the icon and one word. A child who cannot read can still follow.

```text
  [ Wet ] --> [ Soap ] --> [ Scrub ] --> [ Rinse ] --> [ Dry ] --> Clean hands!
```

![Hand-washing recap](demo/stills/handwash-recap.jpg)

Title cards need no new code. Give the script a title, a cast and a background colour.

![Bubble Trouble title card](demo/stills/title.jpg)

## 🔍 What the checker found

Every episode cuts at about 30, 60 and 90 seconds, which points to four 30-second clips joined together. The set or a prop changes at several of those joins.

```text
  0:00        0:30        1:00        1:30        2:00
   |-----------|-----------|-----------|-----------|
      clip 1   ^   clip 2  ^   clip 3  ^   clip 4
               |           |           |
               +--- look here first ---+
```

- 🎁 **Show and Tell:** a cardboard box becomes a treasure chest.
- 🐯🐯 **Show and Tell:** two identical tigers sit in the audience at 1:16.
- 🏟️ **Sports Day:** four different fields in one episode.
- 🚰 **Bubble Trouble:** a brass tap, then two different steel ones.

The sets are also very orange, so the tiger, giraffe and monkey can sink into the walls:

```text
  Sleeping Principal  ############################  71%
  Show and Tell       #########################     62%
  Lunchbox            ########################      60%
  Bubble Trouble      ###################           48%
  Sports Day          #########                     22%
                      share of the average frame that is orange
```

📋 Every join, with a suggested fix, is in [the findings](demo/continuity/FINDINGS.md).

## 🚀 Install

You need Python 3, Node and `ffmpeg`. From this folder, copy the skills into Claude Code:

```bash
mkdir -p ~/.claude/skills && cp -r skills/* ~/.claude/skills/
```

The 3D scripts need Python 3.13, because Blender's own package does. Then install what the scripts use:

```bash
pip install numpy opencv-python-headless bpy scipy scikit-image pillow
```

```bash
npm install playwright && npx playwright install chromium
```

## 💬 Ask in plain words

- 🧊 "Board a scene where Hoppy hides behind the gift box and the principal rings the bell."
- 🎨 "Which look suits the scene where Hoppy remembers his first day?"
- 🖌️ "Restyle 1:14 to 1:20 of Sports Day in riso."
- ✂️ "Make a title card for The Lunchbox Avalanche with the elephant and the monkey."
- 🧼 "Make a recap that teaches tidying up in four steps."
- 🔍 "Check this episode before we upload it."

## ⌨️ Or run the scripts yourself

Board, preview and finish a 3D scene:

```bash
python3 skills/kiddo-blender/scripts/previs.py skills/kiddo-blender/shots/show-and-tell.json --still board.jpg
```

```bash
python3 skills/kiddo-blender/scripts/previs.py skills/kiddo-blender/shots/show-and-tell.json --out previs.mp4
```

```bash
python3 skills/kiddo-blender/scripts/previs.py skills/kiddo-blender/shots/show-and-tell.json --out final.mp4 --final
```

Restyle six seconds, starting at 1:14:

```bash
python3 skills/kiddo-restyle/scripts/restyle.py episode.mov out.mp4 --look riso --start 74 --dur 6
```

Test one frame first, because it takes only a few seconds:

```bash
python3 skills/kiddo-restyle/scripts/restyle.py episode.mov test.png --look gouache --start 101
```

Render a title card:

```bash
node skills/kiddo-paper-scene/scripts/render.mjs title out.mp4 --q "title=The Lunchbox|Avalanche&cast=elephant,monkey,hoppy,giraffe&ground=green"
```

Check an episode:

```bash
python3 skills/kiddo-continuity/scripts/qc.py episode.mov --out report
```

## 📏 House rules

1. 🏠 **3D is home.** Use one extra look per episode, for one reason, then come back.
2. 👂 **Identity beats style.** If a look loses Hoppy's flopped ear or the elephant's blue glasses, change the look.
3. 👀 **Eyes stay readable.** Check every shot at phone size.
4. 🧊 **Cool the wall.** The cast is warm, so the background should not be.
5. 🚫 **No flicker.** Grain and brush marks stay fixed to the page.
6. 🔢 **Count the cast.** The checker cannot spot a second tiger, so a person has to.

## 🌿 Branches

`main` always works. It is the branch to clone and present. New work happens on its own branch and joins `main` once it has been checked.

```text
  main     o-----o-----o-----o-----------o--->   skills, games, 3D cast, looks
                              \         /
  games                        o-------o         Hoppy's two games
```

| Branch | What is on it | State |
|---|---|---|
| `main` | Five skills, two games, the Blender cast, 32 looks and the before and after footage | ✅ Ready |
| `games` | Where the two Hoppy games were built | ✅ Merged into `main` |
| [`shot/show-and-tell-fireflies`](https://github.com/saitec/kiddoflix-on-shopos/tree/shot/show-and-tell-fireflies/cinematic/hoppy-fireflies) | A 15-second cinematic film of Hoppy, the chest and the fireflies, made in Blender | 🎬 Test film, kept on its own branch |
| `gh-pages` | The [games website](https://saitec.github.io/kiddoflix-on-shopos/) | 🌐 Live |

How to add your own work: [CONTRIBUTING.md](CONTRIBUTING.md). What changed and when: [CHANGELOG.md](CHANGELOG.md).

## 📁 What is in the folder

```text
kiddoflix-on-shopos/
|-- CONTRIBUTING.md          branches, checks and file sizes
|-- CHANGELOG.md             what changed and when
|-- skills/
|   |-- kiddo-blender/       the 3D cast, sheets and previews
|   |-- kiddo-looks/         pick a look
|   |-- kiddo-restyle/       change a finished shot
|   |-- kiddo-paper-scene/   draw a new clip
|   `-- kiddo-continuity/    check an episode
|-- games/                   Hoppy's two browser games
`-- demo/
    |-- cast/                six character sheets
    |-- previs/              storyboard, preview, final, guides
    |-- looks/               before and after for all 32 looks
    |-- before/              original shots
    |-- after/               restyled shots and paper clips
    |-- stills/              the pictures on this page
    `-- continuity/          findings, join sheets and numbers
```

## ⚠️ Good to know

- 🧊 The 3D cast is matched by eye to finished frames. If the studio has its own rigs, swap them in.
- 🧪 The guide clips are ready, but we have not run a video model on them yet.
- 🐻 In some looks the wall recolour also catches the bear, the monkey, and close-ups of the tiger and giraffe. Add `--wall 0.3`, or pick `cel`, `gouache`, `riso`, `natural` or `nightglow`.
- 🎵 The music in the hand-washing recap is a placeholder. Swap in the show's own music and voice.
- 💡 The flash count is a first screen. The spinning fan at 1:20 in Lunchbox needs a proper photosensitivity test.
- 📝 Only Hoppy's name appears in the episode titles. Please add the others to the [show bible](skills/kiddo-continuity/references/bible.md).

```text
   (\ /)   .------------------.
   ( . .)  | Class dismissed! |
   c(")(") '------------------'
```

**Guides:** [Notes for agents](AGENTS.md) · [whose work we use](THIRD-PARTY.md)
