# Kiddo Flix skills

Four Claude skills for *Wild Wild School*. Each one runs in code. They were built from, and tested on, the five finished episodes: Sports Day Mix-Up, Sleeping Principal, Bubble Trouble, Hoppy's Big Show and Tell, and The Lunchbox Avalanche.

| Skill | Use it when | What comes out |
|---|---|---|
| [`kiddo-looks`](skills/kiddo-looks/SKILL.md) | A scene should feel like a dream, a memory, a lesson or a song | One look, with the reason and the recipe |
| [`kiddo-restyle`](skills/kiddo-restyle/SKILL.md) | You have a finished shot and want it in another look | The same shot, restyled, with its sound |
| [`kiddo-paper-scene`](skills/kiddo-paper-scene/SKILL.md) | You need a title card, a lesson recap or a song scene | A new clip drawn in code with your cast |
| [`kiddo-continuity`](skills/kiddo-continuity/SKILL.md) | An episode is about to ship, or a clip is about to be generated | A list of joins to check, and a prompt block that prevents the errors |

The 3D episodes stay the main show. These skills cover what is around and inside them.

## Drawn from nothing

All six characters are paper puppets in [`cast.js`](skills/kiddo-paper-scene/lib/cast.js). They cannot drift between shots, because each one is a function.

![](demo/stills/cast.jpg)
![](demo/stills/handwash-recap.jpg)
![](demo/stills/title.jpg)

The clips are in [`demo/after`](demo/after).

## Install

```bash
cp -r skills/* ~/.claude/skills/
```

```bash
pip install numpy opencv-python-headless
```

```bash
npm install playwright && npx playwright install chromium
```

You also need `ffmpeg`. Then ask Claude, for example: "Make a title card for The Lunchbox Avalanche", or "Restyle 1:14 to 1:20 of Sports Day in riso".

## Credit

The idea of a look atlas, and the list of looks we started from, come from [Frame Atlas](https://github.com/lhlGitHub/frame-atlas) by Hailey ([@HaileyAILabs](https://x.com/HaileyAILabs)). That repo has no licence, so nothing is copied from it: no images and no prompts. The recipes, prompts and code here are new. The font is Baloo 2 (SIL Open Font License).

The clips and stills in `demo` are drawn in code. No episode footage is included. The characters belong to Kiddo Flix.
