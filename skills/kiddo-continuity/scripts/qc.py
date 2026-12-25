#!/usr/bin/env python3
"""Check a finished episode before it ships.

  python3 qc.py episode.mov [more.mov ...] --out report/

Writes <name>.json, <name>-joins.jpg (last frame before and first frame after each generator join)
and one summary.md. It measures; a person still has to look at the joins sheet.
"""
import argparse, json, re, subprocess, pathlib
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np

W, H, FPS = 320, 180, 24
STEPS = (5, 6, 8, 10, 12, 15, 20, 30, 60)

def frames(path):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', path, '-vf', f'scale={W}:{H},fps={FPS}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    n = W * H * 3
    while len(b := p.stdout.read(n)) == n: yield np.frombuffer(b, np.uint8).reshape(H, W, 3)

def scene_cuts(path):
    e = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-an', '-vf', "scale=320:-1,select='gt(scene,0.25)',showinfo", '-f', 'null', '-'], capture_output=True, text=True).stderr
    return [float(x) for x in re.findall(r'pts_time:([\d.]+)', e)]

def loudness(path):
    e = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    e = e[e.rfind('Summary:'):]; g = lambda k: (lambda m: float(m[1]) if m else None)(re.search(k + r':\s+(-?[\d.]+)', e))
    return {'lufs': g('I'), 'range_lu': g('LRA'), 'true_peak_db': g('Peak')}

def join_step(cuts, dur):
    """Smallest regular spacing at which every multiple lands on a cut: the generator's clip length."""
    for s in STEPS:
        m = np.arange(s, dur - 1, s)
        if len(m) >= 2 and all(min((abs(c - x) for c in cuts), default=9) < .2 for x in m): return s
    return None

def flashes(L):
    """Flashes in the worst second, over at least a quarter of the frame. Each cell must itself go up and
    down by 10%, so cuts and moving characters do not count. A screen, not a certified PSE test."""
    A = np.stack(L); lo = A[0].copy(); hi = A[0].copy(); way = np.zeros_like(lo); ev = np.zeros(A.shape, np.uint8)
    for i, x in enumerate(A):
        lo = np.minimum(lo, x); hi = np.maximum(hi, x)
        up = (x - lo > .1) & (way != 1); dn = (hi - x > .1) & (way != -1) & ~up
        ev[i][up | dn] = 1; way[up] = 1; way[dn] = -1
        hi = np.where(up | dn, x, hi); lo = np.where(up | dn, x, lo)
    c = np.concatenate([np.zeros((1, *lo.shape), np.int32), np.cumsum(ev, 0, dtype=np.int32)]); k = min(FPS, len(A))
    n = np.percentile((c[k:] - c[:-k]).reshape(len(A) - k + 1, -1), 75, axis=1)
    return int(n.max() // 2), round(int(n.argmax()) / FPS, 1)

def check(a):
    path, out = a; name = pathlib.Path(path).stem; cuts = scene_cuts(path); L, orange, small = [], [], []
    for i, f in enumerate(frames(path)):
        L.append(cv2.resize(cv2.cvtColor(f, cv2.COLOR_RGB2GRAY), (64, 36)).astype(np.float32) / 255)
        if i % 12 == 0:
            h, s, v = cv2.split(cv2.cvtColor(f, cv2.COLOR_RGB2HSV)); orange.append(float(((h >= 5) & (h <= 20) & (s > 115) & (v > 50)).mean()))
    dur = len(L) / FPS; shots = np.diff([0, *cuts, dur]); step = join_step(cuts, dur)
    joins = [min(cuts, key=lambda c: abs(c - x)) for x in np.arange(step, dur - 1, step)] if step else []
    rows = []
    for t in joins:
        pair = []
        for x in (t - .25, t + .35):
            raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{x:.3f}', '-i', path, '-frames:v', '1', '-vf', 'scale=960:540', '-f', 'image2pipe', '-c:v', 'png', '-'], capture_output=True).stdout
            pair.append(cv2.imdecode(np.frombuffer(raw, np.uint8), 1))
        r = np.hstack([pair[0], np.full((540, 12, 3), 255, np.uint8), pair[1]]); cv2.putText(r, f'{t:.2f}s', (20, 52), 0, 1.5, (255, 255, 255), 8); cv2.putText(r, f'{t:.2f}s', (20, 52), 0, 1.5, (40, 30, 40), 3)
        rows += [r, np.full((12, r.shape[1], 3), 255, np.uint8)]
    if rows: cv2.imwrite(str(out / f'{name}-joins.jpg'), np.vstack(rows[:-1]), [1, 88])
    fl, at = flashes(L)
    d = {'name': name, 'seconds': round(dur, 2), 'shots': len(shots), 'avg_shot': round(float(shots.mean()), 2), 'longest_shot': round(float(shots.max()), 2),
         'clip_length': step, 'joins': [round(j, 2) for j in joins], **loudness(path), 'orange_share': round(float(np.mean(orange)), 3), 'max_flashes_per_s': fl, 'flash_at': at}
    (out / f'{name}.json').write_text(json.dumps(d, indent=1)); return d

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('files', nargs='+'); ap.add_argument('--out', default='report'); ap.add_argument('--target-lufs', type=float, default=-14)
    a = ap.parse_args(); out = pathlib.Path(a.out); out.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(4) as ex: R = list(ex.map(check, [(f, out) for f in a.files]))
    t = ['| Episode | Shots | Avg shot | Joins to inspect | Loudness | Gain to target | Orange share | Worst second, flashes |', '|---|---|---|---|---|---|---|---|']
    for r in R:
        lu = r['lufs']; t.append(f"| {r['name']} | {r['shots']} | {r['avg_shot']}s | {', '.join(map(str, r['joins'])) or 'no regular joins'} | {lu} LUFS | {'n/a' if lu is None else f'{a.target_lufs - lu:+.1f} dB'} | {r['orange_share']:.0%} | {r['max_flashes_per_s']} at {r['flash_at']}s |")
    (out / 'summary.md').write_text('\n'.join(t) + '\n'); print('\n'.join(t))

if __name__ == '__main__': main()
