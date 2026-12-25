#!/usr/bin/env python3
"""Restyle finished Kiddo Flix footage in code. No image or video model is called.

  python3 restyle.py in.mov out.mp4 --look riso --start 84 --dur 6
  python3 restyle.py in.mov still.png --look gouache --start 86      # one frame
  python3 restyle.py --list

Every texture is fixed to the page (seeded, same on each frame) and every ink and
ramp is a constant, so the result does not boil or flicker.
"""
import argparse, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np
from brushes import *
from atlas import MORE

# ---------- looks ----------
def riso(x):
    h, w = x.shape[:2]; u = h / 1080
    inks = [rgb('#2B4FC7'), rgb('#FF5A78'), rgb('#FFC21A')]; stock = rgb('#FBF3E2')
    y = sat(np.clip(flat(x) * 1.04 + .01, 0, 1), 1.15)
    A = -np.log(np.stack(inks).clip(.03, 1)).T; b = -np.log(y.clip(.03, 1)).reshape(-1, 3).T
    k = np.linalg.solve(A.T @ A + .02 * np.eye(3, dtype=F), A.T @ b).T.reshape(h, w, 3).clip(0, 1.15)
    k[..., 0] = np.maximum(k[..., 0], lines(x) * .95)
    out = np.ones_like(x) * stock
    for i, (dx, dy) in enumerate([(0, 0), (3, -2), (-3, 2)]):
        c = cv2.warpAffine(k[..., i], F([[1, 0, dx * u], [0, 1, dy * u]]), (w, h), borderMode=cv2.BORDER_REPLICATE)
        c = .45 * smooth(c, .06, .98) + .55 * c
        g = noise(h, w, max(1, 1.7 * u), 20 + i) * .17 + noise(h, w, 40 * u, 30 + i) * .025
        c = np.clip((c + g * (c > .02) * (1.1 - c * .6) - .5) * 2.1 + .5, 0, 1) * .55 + c * .45
        out *= 1 - c[..., None] * (1 - inks[i])
    return out

def gouache(x):
    h, w = x.shape[:2]; u = h / 1080
    y = steps(paint(cool_wood(x, .55)), 9, .65, .15, 1.12)
    y = keep_faces(y * (1 + .035 * dry(h, w) + .015 * paper(h, w))[..., None], sat(x, 1.05))
    pencil = lines(x, 1.3, 14, .016) * np.clip(.75 + .35 * noise(h, w, max(1, 1.5 * u), 8), 0, 1)
    return y * (1 - pencil[..., None] * .75 * (1 - rgb('#3A2433')))

def cel(x):
    h, w = x.shape[:2]; y = flat(cool_wood(x, .3), 3)
    lab = cv2.cvtColor(y, cv2.COLOR_RGB2LAB); L = lab[..., 0]
    q = 100 / 5; t = L / q; lab[..., 0] = q * (np.floor(t) + smooth(t % 1, .42, .58)) * .7 + L * .3 + 5
    lab[..., 1:] *= 1.06
    y = cv2.cvtColor(lab, cv2.COLOR_LAB2RGB).clip(0, 1) * F([1, .985, .94])
    k = smooth(lines(x, 1.7, 26, .010), .2, .75)[..., None]
    return y * (1 - k * (1 - rgb('#3A221C'))) * (1 + .018 * noise(h, w, 2 * h / 1080, 4))[..., None]

def nightglow(x):
    h, w = x.shape[:2]; u = h / 1080; y = flat(x, 1); g = luma(y)
    ramp = np.stack([rgb(c) for c in ('#0B1033', '#1B2A6B', '#24629A', '#4FB9B4', '#D6F2DC')])
    p = np.clip(g * .92, 0, 1) * 4; i = np.clip(p.astype(int), 0, 3); f = (p - i)[..., None]
    cold = ramp[i] * (1 - f) + ramp[i + 1] * f
    warm = smooth(y[..., 0] - y[..., 2], .25, .6) * smooth(g, .55, .85)
    out = cold * .5 + sat(y, 1.35) * rgb('#8E98EA') * .72
    out = out * (1 - warm[..., None] * .75) + np.clip(y * rgb('#FFD890') * 1.15, 0, 1) * warm[..., None] * .75
    halo = blur(np.clip(out - .62, 0, 1), 26 * u)
    return 1 - (1 - out.clip(0, 1)) * (1 - np.clip(halo * 1.5, 0, 1))

def chalk(x):
    h, w = x.shape[:2]; u = h / 1080; y = flat(x, 3)
    board = rgb('#1D4538') * (1 + .06 * noise(h, w, 90 * u, 2) + .02 * noise(h, w, 2 * u, 3))[..., None]
    n = noise(h, w, max(1, 1.8 * u), 9)
    stroke = cv2.warpAffine(noise(h, w, 3 * u, 12), cv2.getRotationMatrix2D((w / 2, h / 2), 38, 1), (w, h), borderMode=cv2.BORDER_REFLECT)
    stroke = cv2.filter2D(stroke, -1, np.eye(21, dtype=F) / 21); stroke /= stroke.std()
    g = luma(y); fill = smooth(g, .12, .85); fill = np.clip(fill * .95 + (n * .10 + stroke * .13) * (fill > .03), 0, 1) * .88
    hsv = cv2.cvtColor(sat(y, 1.15), cv2.COLOR_RGB2HSV); hsv[..., 2] = .45 * hsv[..., 2] + .55; hsv[..., 1] = np.clip(hsv[..., 1], 0, .62)
    tint = cv2.cvtColor(hsv, cv2.COLOR_HSV2RGB)
    out = board * (1 - fill[..., None]) + tint * fill[..., None]
    gap = smooth(lines(x, 2.2, 26, .008), .15, .8)[..., None]         # bare board shows between shapes
    out = out * (1 - gap * .92) + board * .8 * gap * .92
    rim = np.clip(lines(1 - x, 2.4, 20, .016) * (.75 + .35 * n), 0, 1)[..., None]
    return out * (1 - rim * .7) + rgb('#FFF9E8') * rim * .7

LOOKS = {  # name: (function, hold in frames, atlas number, one line)
  'riso': (riso, 2, 201, 'three inks on cream stock, slight misprint'),
  'gouache': (gouache, 2, 217, 'storybook paint with pencil edges'),
  'cel': (cel, 1, 113, 'flat Saturday-morning cel with brown ink'),
  'nightglow': (nightglow, 1, 108, 'indigo night, only warm light stays warm'),
  'chalk': (chalk, 3, 0, 'coloured chalk on the classroom board'),
  **MORE,
}
NUM = {str(v[2]): k for k, v in LOOKS.items() if v[2]}

def reader(path, start, dur, h, fps):
    w = h * 16 // 9
    vf = f'scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},fps={fps}'
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', str(start), '-t', str(dur), '-i', path, '-an', '-vf', vf,
                          '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    n = w * h * 3
    while len(b := p.stdout.read(n)) == n: yield np.frombuffer(b, np.uint8).reshape(h, w, 3)
    p.wait()

def work(a):
    f, look = a; cv2.setNumThreads(1)
    return (LOOKS[look][0](f.astype(F) / 255).clip(0, 1) * 255).astype(np.uint8)

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src', nargs='?'); ap.add_argument('out', nargs='?')
    ap.add_argument('--look', type=lambda k: NUM.get(k, k), choices=LOOKS, metavar='NAME_OR_NUMBER'); ap.add_argument('--start', type=float, default=0)
    ap.add_argument('--dur', type=float, default=5); ap.add_argument('--height', type=int, default=1080)
    ap.add_argument('--fps', type=int, default=24); ap.add_argument('--jobs', type=int, default=4)
    ap.add_argument('--wall', type=float, default=1, help='0..1, how far the wooden set is repainted')
    ap.add_argument('--list', action='store_true'); a = ap.parse_args()
    if a.list or not (a.src and a.out and a.look):
        print('\n'.join(f'{v[2] or "-":>4} {k:11} {v[3]}' for k, v in sorted(LOOKS.items(), key=lambda i: i[1][2] or 999))); return 0 if a.list else 2
    WALL[0] = a.wall
    still = a.out.endswith('.png'); frames = list(reader(a.src, a.start, 1 / a.fps if still else a.dur, a.height, a.fps))
    if not frames: sys.exit('no frames read: check --start against the clip length')
    if still: cv2.imwrite(a.out, work((frames[0], a.look))[..., ::-1]); return 0
    hold = LOOKS[a.look][1]; h, w = frames[0].shape[:2]
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(a.fps),
        '-i', '-', '-ss', str(a.start), '-t', str(a.dur), '-i', a.src, '-map', '0:v', '-map', '1:a?', '-c:v', 'libx264', '-crf', '18',
        '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', a.out], stdin=subprocess.PIPE)
    with ProcessPoolExecutor(a.jobs) as ex:
        n = len(frames)
        for i, f in enumerate(ex.map(work, ((frames[j], a.look) for j in range(0, n, hold)))):
            for _ in range(min(hold, n - i * hold)): enc.stdin.write(f.tobytes())
    enc.stdin.close(); return enc.wait()

if __name__ == '__main__': sys.exit(main())
