#!/bin/zsh
# Quick draft: every 3rd frame at a quarter size. farm.py compares each final frame with these.
set -e; cd "$(dirname "$0")/.."; mkdir -p build/anim
"${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" -b --factory-startup -P src/scene.py -- still "$(seq -s, 0 3 359 | sed 's/,$//')" build/anim 8 25 | grep -E "FRAME|Error|Traceback"
.venv/bin/python src/finish.py build/anim build/anim/png
ffmpeg -v error -y -framerate 8 -pattern_type glob -i 'build/anim/png/*.png' -i refs/film.wav -c:v libx264 -crf 18 -pix_fmt yuv420p -r 24 -c:a aac build/anim/draft.mp4 </dev/null
