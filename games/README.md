# Kiddo Flix games

Two browser games starring Hoppy the rabbit. Plain static files: no build step, relative paths only.

| Game | Folder | What it is |
| --- | --- | --- |
| Hoppy's Big Hop | `hop/` | A side-on hopping game in five episodes, each with a clip from the show |
| Hoppy's Big Flight | `flight/` | Hoppy flies through a rain forest with his ears and turns gold into butterflies |

## Run

Serve this folder with any static server and open `/hop/` or `/flight/`. The browser needs WebGL 2.

```bash
python3 -m http.server 8000 --directory games
```

Add `?quality=low`, `middle`, `high` or `ultra` to fix the quality. Otherwise the game picks one from the graphics chip and keeps adjusting the sharpness while you play.

### 🎛️ The graphics bench

Press **G** while playing, or add `?debug` to the address. The panel shows the frame time and lets you:

- switch every effect on and off: motion blur, depth of field, film grain, colour fringe, bloom, lens flare, sharpening, sunbeams, mist, occlusion and TAA;
- look at each buffer: lit scene, depth, normals, occlusion, velocity, focus, bloom and more;
- change the quality tier.

Camera shake and wild moves are switched off with **Calm camera** in the game's own menu.

Settings in *Hoppy's Big Flight*:

| Tier | Picked for | Most pixels | Sun map | Blur samples | Fur layers |
|---|---|---|---|---|---|
| low | phones, software graphics | 0.95 million | 2048 | 16 | 10 |
| middle | built-in Intel graphics | 2.1 million | 4096 | 32 | 18 |
| high | most computers | 3.3 million | 4096 | 48 | 26 |
| ultra | large desktop chips | 8.3 million | 4096 | 64 | 26 |

## Controls

- **Hop:** press space, click or tap to hop. Hold for a higher hop.
- **Flight:** move the mouse to look, click to zip to a flower, hold to drink. On a touch screen: drag, tap, hold. On a keyboard: arrow keys, space, and P to pause.

## What is where

- `hop/engine` and `flight/engine` hold the rendering, lighting and figure code. The files the two share are copies: change both.
- `tools/` holds the scripts that sculpt and pack the figures.
- `hop/LICENSES.txt` and `flight/LICENSES.txt` credit the fonts, libraries and code from others. Keep them with the games.
- `flight/` is built on the Hummingbird game.

## Checked, and not

Automated players finish all five hop episodes and one whole flight without errors, on a software renderer. The pages were looked at in desktop, tablet and phone sizes. Frame rate on a real graphics card, real phones and the sound have not been checked.
