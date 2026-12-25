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

Add `?quality=low`, `middle` or `high` to fix the quality. Otherwise it adjusts to the device.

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
