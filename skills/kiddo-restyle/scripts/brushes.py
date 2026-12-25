"""Shared picture tools. Textures are seeded and fixed to the page, so nothing flickers."""
from functools import lru_cache
import cv2, numpy as np

F = np.float32
def rgb(h): return np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], F) / 255
def smooth(a, lo, hi): t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)
def luma(x): return x @ np.array([.299, .587, .114], F)
def blur(x, s): return cv2.GaussianBlur(x, (0, 0), s)

@lru_cache(None)
def noise(h, w, scale, seed):
    r = np.random.default_rng(seed).standard_normal((int(h / scale) + 2, int(w / scale) + 2)).astype(F)
    n = cv2.resize(r, (w, h), interpolation=cv2.INTER_CUBIC)
    return (n - n.mean()) / n.std()

def paper(h, w, seed=1):
    u = h / 1080
    return .6 * noise(h, w, max(1, 1.6 * u), seed) + .4 * noise(h, w, 7 * u, seed + 1)

def flat(x, passes=2):
    """Remove fur, wood grain and render noise but keep silhouettes."""
    h, w = x.shape[:2]; s = 540 / h
    y = cv2.resize(x, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    for _ in range(passes): y = cv2.bilateralFilter(y, 9, .12, 6)
    return cv2.resize(y, (w, h), interpolation=cv2.INTER_CUBIC).clip(0, 1)

def lines(x, sigma=1.5, gain=22, thr=.012):
    """Ink coverage 0..1 from a difference of Gaussians; thick where the form turns."""
    u = x.shape[0] / 1080; g = luma(x)
    d = blur(g, sigma * u * 1.7) - blur(g, sigma * u)
    return np.clip((d - thr) * gain, 0, 1)

def sat(x, k): g = luma(x)[..., None]; return np.clip(g + (x - g) * k, 0, 1)

WALL = [1.0]             # --wall: turn down when the bear or the monkey is on screen

def wall(x):
    """0..1 mask of the orange wood that most Wild Wild School sets are built from."""
    hue, s, v = cv2.split(cv2.cvtColor(x, cv2.COLOR_RGB2HSV))
    m = smooth(hue, 8, 16) * (1 - smooth(hue, 30, 40)) * smooth(s, .45, .7) * (1 - smooth(v, .82, .95))
    return blur(m, 6 * x.shape[0] / 1080)[..., None] * WALL[0]

def cool_wood(x, amount):
    """Mute the wood so the cast, who share its hue at higher contrast, separate from it."""
    return repaint(x, '#D9C9B2', amount, 1.25, 0)

def repaint(x, colour, amount, gain=1.7, lift=.06):
    """Paint the wooden set another colour and keep its light and shade."""
    m = wall(x) * amount
    return x * (1 - m) + np.clip((luma(x)[..., None] * gain + lift) * rgb(colour), 0, 1) * m

def to_lab(x): return cv2.cvtColor(x.clip(0, 1).astype(F), cv2.COLOR_RGB2LAB)
def to_rgb(x): return cv2.cvtColor(x.astype(F), cv2.COLOR_LAB2RGB).clip(0, 1)

def paint(x, r1=5, r2=3):
    """Kuwahara filter: each pixel takes the mean of its calmest corner, like a loaded brush."""
    h, w = x.shape[:2]; u = h / 1080; y = x
    for r in (max(2, round(r1 * u)), max(1, round(r2 * u))):
        g = luma(y); n = 2 * r + 1; best = np.full((h, w), 9, F); acc = y.copy()
        for ax in (0, n - 1):
            for ay in (0, n - 1):
                f = lambda q: cv2.boxFilter(q, -1, (n, n), anchor=(ax, ay), borderType=cv2.BORDER_REFLECT)
                v = f(g * g) - f(g) ** 2; m = f(y); t = v < best
                best = np.where(t, v, best); acc[t] = m[t]
        y = acc
    k = min(2 * round(max(r1, 4) * 1.5 * u) + 1, 21)                      # round off the square corners
    b = (y.clip(0, 1) * 255).astype(np.uint8)
    for _ in range(2): b = cv2.medianBlur(b, max(3, k))
    a = min(1, max(0, (r1 - 3) / 3))
    return (y * (1 - a) + b.astype(F) / 255 * a).astype(F)

def steps(x, n, mix=.7, edge=.1, chroma=1):
    """Cut the light into n values with a soft step."""
    lab = to_lab(x); q = 100 / n; t = lab[..., 0] / q
    lab[..., 0] = lab[..., 0] * (1 - mix) + mix * q * (np.floor(t) + smooth(t % 1, .5 - edge, .5 + edge)); lab[..., 1:] *= chroma
    return to_rgb(lab)

def palette(x, colours, k=.5, kl=.1, s=16):
    """Pull every colour toward the nearest inks in a short palette."""
    lab = to_lab(x); P = to_lab(np.stack([rgb(c) for c in colours])[None])[0]; W = 0; T = 0
    for p in P:
        d = (.4 * (lab[..., 0] - p[0])) ** 2 + (lab[..., 1] - p[1]) ** 2 + (lab[..., 2] - p[2]) ** 2
        w = np.exp(-d / (2 * s * s))[..., None] + 1e-6; W = W + w; T = T + w * p
    T = T / W; lab[..., :1] = lab[..., :1] * (1 - kl) + T[..., :1] * kl; lab[..., 1:] = lab[..., 1:] * (1 - k) + T[..., 1:] * k
    return to_rgb(lab)

def grade(x, dark, light, k=.3):
    """Tint shadows and lights."""
    g = luma(x)[..., None]; t = rgb(dark) * (1 - g) + rgb(light) * g
    return np.clip(x * (1 - k) + k * (.5 * t + .5 * x * t / np.maximum(luma(t)[..., None], .08)), 0, 1)

def ink(x, src, colour, sigma=1.5, gain=22, thr=.012, k=1, rough=0):
    c = lines(src, sigma, gain, thr)
    if rough: c = c * np.clip(1 - rough + rough * noise(*c.shape, max(1, 1.6 * c.shape[0] / 1080), 8), 0, 1)
    return x * (1 - c[..., None] * k * (1 - rgb(colour)))

def keep_faces(y, x, k=.55):
    """Give back the small dark detail that carries eyes and glasses."""
    u = x.shape[0] / 1080; m = blur(smooth(lines(x, 1.2, 30, .006), .1, .6), 2 * u)[..., None] * k
    return y * (1 - m) + x * m

def halo(x, thr=.62, size=26, k=1.5, colour='#FFFFFF'):
    b = blur(np.clip(x - thr, 0, 1), size * x.shape[0] / 1080) * rgb(colour)
    return 1 - (1 - x.clip(0, 1)) * (1 - np.clip(b * k, 0, 1))

def relief(x, bump, k):
    """Light a height map from the upper left, so the surface looks touched."""
    gx = cv2.Sobel(bump, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(bump, cv2.CV_32F, 0, 1, ksize=3)
    e = -(gx + gy); return x * (1 + k * np.clip(e / (e.std() + 1e-6), -2.5, 2.5))[..., None]

def mist(x, colour, top=.6, bottom=0):
    h = x.shape[0]; a = np.linspace(top, bottom, h, dtype=F)[:, None, None]
    return x * (1 - a) + rgb(colour) * a

def vignette(x, k=.3):
    h, w = x.shape[:2]; yy, xx = np.mgrid[-1:1:h * 1j, -1:1:w * 1j].astype(F)
    return x * (1 - k * smooth(xx * xx * .8 + yy * yy, .5, 1.7))[..., None]

def dry(h, w, seed=5, long=16, angle=0):
    """Streaks of a dry brush."""
    u = h / 1080; n = noise(h, w, max(1, 1.5 * u), seed)
    n = cv2.GaussianBlur(n, (0, 0), sigmaX=long * u, sigmaY=.8 * u)
    if angle: n = cv2.warpAffine(n, cv2.getRotationMatrix2D((w / 2, h / 2), angle, 1.25), (w, h), borderMode=cv2.BORDER_REFLECT)
    return n / n.std()

@lru_cache(None)
def motif(kind, h, w):
    """Repeating wall patterns, drawn once: spiral, vine, diamond, dots, fibre, wave."""
    u = h / 1080; im = np.zeros((h, w), F); L = cv2.LINE_AA; t = max(1, round(2.4 * u))
    line = lambda p, th=t: cv2.polylines(im, [np.round(p).astype(np.int32)], False, 1, th, L)
    if kind == 'fibre':
        r = np.random.default_rng(3)
        for _ in range(9000):
            x, y, a, b = r.uniform(0, w), r.uniform(0, h), r.uniform(0, 6.3), r.normal(0, .9); s = np.linspace(0, 1, 6)
            line(np.stack([x + np.cos(a + b * s) * s * 26 * u, y + np.sin(a + b * s) * s * 26 * u], 1), 1)
        return im
    if kind == 'wave':
        X = np.arange(0, w + 9, 8)
        for i, y in enumerate(np.arange(0, h + 40, 15 * u)): line(np.stack([X, y + np.sin(X / (52 * u) + i * .55) * 6 * u], 1))
        return im
    P = {'spiral': 150, 'vine': 132, 'diamond': 84, 'dots': 44}[kind] * u
    for j in range(int(h / P) + 2):
        for i in range(int(w / P) + 2):
            cx, cy = (i + (j % 2) * .5) * P, j * P * .87
            if kind == 'spiral':
                for q in range(3):
                    s = np.linspace(.4, 13, 60); c = np.array([cx, cy]) + P * .24 * np.array([np.cos(q * 2.094), np.sin(q * 2.094)])
                    line(np.stack([c[0] + s / 13 * P * .23 * np.cos(s + q * 2.1), c[1] + s / 13 * P * .23 * np.sin(s + q * 2.1)], 1))
            elif kind == 'vine':
                for q in range(6):
                    a = q * 1.0472; c = (cx + np.cos(a) * P * .2, cy + np.sin(a) * P * .2)
                    cv2.ellipse(im, (int(c[0]), int(c[1])), (int(P * .13), int(P * .06)), np.degrees(a), 0, 360, 1, t, L)
                cv2.circle(im, (int(cx), int(cy)), int(P * .05), 1, -1, L)
                s = np.linspace(0, 1, 20); line(np.stack([cx + s * P, cy + np.sin(s * 6.283) * P * .13 + P * .435], 1))
            elif kind == 'diamond':
                p = np.array([[cx, cy - P * .435], [cx + P * .25, cy], [cx, cy + P * .435], [cx - P * .25, cy]]); cv2.fillPoly(im, [p.astype(np.int32)], 1, L)
            else: cv2.circle(im, (int(cx), int(cy)), max(2, int(P * .15)), 1, -1, L)
    return im

def stamp(x, src, kind, colour, k=.5):
    """Print a motif on the wooden set only, never on faces."""
    m = smooth(blur(wall(src)[..., 0], 5 * x.shape[0] / 1080), .35, .8) * motif(kind, *x.shape[:2]) * k
    return x * (1 - m[..., None]) + rgb(colour) * m[..., None]
