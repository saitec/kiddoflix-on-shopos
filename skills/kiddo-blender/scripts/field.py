"""Sculpting with distance fields. A form is a function of points; below zero is inside.
Forms melt together with U(), are cut with cut(), and become a clean mesh with mesh_of()."""
import numpy as np
from skimage.measure import marching_cubes
F = np.float32
A = lambda *v: np.array(v, F)

def rotm(rx=0, ry=0, rz=0):
    c, s = np.cos(np.radians([rx, ry, rz])), np.sin(np.radians([rx, ry, rz]))
    X = np.array([[1, 0, 0], [0, c[0], -s[0]], [0, s[0], c[0]]]); Y = np.array([[c[1], 0, s[1]], [0, 1, 0], [-s[1], 0, c[1]]]); Z = np.array([[c[2], -s[2], 0], [s[2], c[2], 0], [0, 0, 1]])
    return (Z @ Y @ X).astype(F)
def turned(f, at, rot): R, at = rotm(*rot), A(*at); return lambda p: f((p - at) @ R + at)
def ell(c, r, rot=None):
    c, r = A(*c), (A(*r) if np.ndim(r) else A(r, r, r))
    def f(p):
        q = p - c; a = np.sqrt(((q / r) ** 2).sum(1)) + 1e-9; b = np.sqrt(((q / r ** 2) ** 2).sum(1)) + 1e-9; return a * (a - 1) / b
    return turned(f, c, rot) if rot else f
def cap(a, b, ra, rb=None):
    a, b = A(*a), A(*b); rb = ra if rb is None else rb; d = b - a; L = max(float(d @ d), 1e-9)
    def f(p): t = np.clip((p - a) @ d / L, 0, 1); return np.linalg.norm(p - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)
    return f
def spline(pts, n=24):
    P = np.array(pts, F); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(P) - 2):
        t = np.linspace(0, 1, max(2, n // (len(P) - 3)), endpoint=i == len(P) - 3)[:, None]; a, b, c, d = P[i - 1:i + 3]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out).astype(F)
def tube(pts, radii, n=24, squash=None):
    S = spline([list(p) + [r] for p, r in zip(pts, radii if np.ndim(radii) else [radii] * len(pts))], n); q = A(*squash) if squash else A(1, 1, 1)
    fs = [cap(S[i, :3] * q, S[i + 1, :3] * q, S[i, 3], S[i + 1, 3]) for i in range(len(S) - 1)]
    def f(p):
        p = p * q; d = fs[0](p)
        for g in fs[1:]: d = np.minimum(d, g(p))
        return d / max(q)
    return f
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def U(k, *fs):
    def f(p):
        d = fs[0](p)
        for g in fs[1:]: d = smin(d, g(p), k) if k else np.minimum(d, g(p))
        return d
    return f
def cut(f, *gs, k=.004): return lambda p: -_fold([-f(p)] + [g(p) for g in gs], k)
def meet(f, *gs, k=.004): return lambda p: -_fold([-f(p)] + [-g(p) for g in gs], k)
def _fold(ds, k):
    d = ds[0]
    for e in ds[1:]: d = smin(d, e, k)
    return d
def grow(f, t): return lambda p: f(p) - t
def above(z, tilt=0): return lambda p: z + tilt * p[:, 1] - p[:, 2]       # keeps what is higher than z
def below(z, tilt=0): return lambda p: p[:, 2] - z - tilt * p[:, 1]
def lathe(c, prof, zs, wave=0, n=0, flat=1.0):
    """Turned form: radius profile over height, with n folds that deepen toward the hem."""
    c = A(*c); zs = np.array(zs, F); prof = np.array(prof, F)
    def f(p):
        q = p - c; z = q[:, 2]; r = np.hypot(q[:, 0], q[:, 1] / flat); R = np.interp(z, zs, prof)
        if n: R = R * (1 + wave * np.cos(n * np.arctan2(q[:, 1], q[:, 0])) * np.clip((zs[-1] - z) / (zs[-1] - zs[0]), 0, 1))
        return np.maximum((r - R) * .8, np.maximum(zs[0] - z, z - zs[-1]))
    return f
def ring(c, R, r, rot=None, squash=1.0):
    c = A(*c)
    def f(p): q = p - c; return np.hypot(np.hypot(q[:, 0], q[:, 2] / squash) - R, q[:, 1]) - r
    return turned(f, c, rot) if rot else f
def front(f, x, z, y0=-3.0, y1=.3):
    """The y of the first surface seen from the front at (x, z)."""
    y = np.linspace(y0, y1, 1600, dtype=F); d = f(np.stack([np.full_like(y, x), y, np.full_like(y, z)], 1)); i = np.argmax(d < 0); return float(y[i])
def on(f, x, z, out=0.0): return (x, front(f, x, z) - out, z)
def mesh_of(f, lo, hi, res):
    ax = [np.arange(a - 2 * res, b + 3 * res, res, dtype=F) for a, b in zip(lo, hi)]; vol = np.empty([len(a) for a in ax], F)
    yz = np.stack(np.meshgrid(ax[1], ax[2], indexing='ij'), -1).reshape(-1, 2); step = max(1, 400000 // len(yz))
    for i in range(0, len(ax[0]), step):
        x = ax[0][i:i + step]; p = np.empty((len(x) * len(yz), 3), F); p[:, 0] = np.repeat(x, len(yz)); p[:, 1:] = np.tile(yz, (len(x), 1)); vol[i:i + step] = f(p).reshape(len(x), len(ax[1]), len(ax[2]))
    vol[[0, -1]] = np.maximum(vol[[0, -1]], res); vol[:, [0, -1]] = np.maximum(vol[:, [0, -1]], res); vol[:, :, [0, -1]] = np.maximum(vol[:, :, [0, -1]], res)
    v, t, _, _ = marching_cubes(vol, 0, spacing=(res,) * 3); return v.astype(F) + A(*[a[0] for a in ax]), t
def grad(f, p, e=.002):
    g = np.stack([f(p + e * d) - f(p - e * d) for d in np.eye(3, dtype=F)], 1); return g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)
