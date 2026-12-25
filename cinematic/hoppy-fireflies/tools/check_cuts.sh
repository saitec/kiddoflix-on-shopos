#!/bin/zsh
# Does the last frame before each cut flash? Prints the brightness step into it, next to the step before it. The two should be close.
cd "$(dirname "$0")/.."; .venv/bin/python - <<'P'
import sys; sys.path.insert(0,'src'); import numpy as np, perform as P; from PIL import Image
L=lambda f:np.asarray(Image.open(f'build/final/png/{f:04d}.png').convert('RGB').resize((160,90),Image.BOX)).astype(float)
for c in P.CUTS: a,b,e=L(c-3).mean(),L(c-2).mean(),L(c-1).mean(); print(f'frame {c-1}: step {e-b:+.2f}, step before {b-a:+.2f}')
P
