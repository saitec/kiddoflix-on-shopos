"""The other looks in the atlas. Each is a short recipe made from the tools in brushes.py.
x is an RGB frame, float 0..1. Recipes are tuned to Wild Wild School's orange wooden sets."""
from brushes import *

def pencil(x):            # 101
    h, w = x.shape[:2]; m = wall(x)
    y = x * (1 - m * .9) + rgb('#FAF8F1') * m * .9                       # the set becomes bare white paper
    y = palette(steps(paint(y, 6, 3), 6, .75, .06, 1.35), ['#FAF8F1', '#E2572F', '#1F8A68', '#7B3585', '#F0B429', '#5B8FD0', '#2B2433'], .35)
    hatch = smooth(dry(h, w, 11, 22, 52), .2, 1.2) * (1 - smooth(luma(y), .25, .8))
    y = keep_faces(y * (1 - .22 * hatch[..., None]), x, .6)
    return ink(y, x, '#2B2433', 1.4, 18, .014, .85, .3)

def felt(x):              # 102
    h, w = x.shape[:2]; y = steps(flat(repaint(x, '#5FB0C4', .85, 1.7, .08)), 8, .4, .2, 1.18)
    r = np.random.default_rng(1); u = h / 1080                           # fray every outline by a couple of pixels
    yy, xx = np.mgrid[0:h, 0:w].astype(F)
    y = cv2.remap(y, xx + noise(h, w, max(1, 3 * u), 41) * 1.7 * u, yy + noise(h, w, max(1, 3 * u), 42) * 1.7 * u, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    y = keep_faces(y, x, .5); y = relief(y, blur(motif('fibre', h, w), .7), .085)
    return y * (1 + .03 * noise(h, w, 12 * u, 43))[..., None]

def clay(x):              # 103
    h, w = x.shape[:2]; u = h / 1080; y = flat(repaint(x, '#86CADB', .85, 1.7, .12), 3); y = np.minimum(y, .93)
    y = steps(y, 7, .35, .25, 1.15); g = luma(flat(x, 3))
    y = relief(y, blur(g, 3 * u), .06)                                   # sculpted edges
    y = relief(y, blur(noise(h, w, 24 * u, 51), 6 * u) + .25 * blur(noise(h, w, 7 * u, 52), 2 * u), .045)
    return keep_faces(y, x, .5)

def natural(x):           # 104
    h, w = x.shape[:2]; y = grade(sat(repaint(x, '#C2C7AC', .75, 1.6, .08), .75), '#33424A', '#F4EAD8', .28)
    y = np.clip(y * .93 + .045, 0, 1); return y * (1 + .028 * noise(h, w, max(1, 1.4 * h / 1080), 61))[..., None]

def biolume(x):           # 105
    y = repaint(x, '#1F7F7C', .92, 1.7, .05); g = luma(y)[..., None]
    y = grade(y * (.68 + .42 * g), '#0A3A44', '#FFF1D2', .35)
    rim = np.clip(lines(1 - flat(x), 2.2, 18, .014), 0, 1)[..., None]
    y = 1 - (1 - y) * (1 - rim * rgb('#FFC477') * .95); return halo(y, .5, 22, 2.4, '#FFD9A0')

def boldshape(x):         # 106
    h, w = x.shape[:2]; y = steps(paint(sat(repaint(x, '#6A74D8', .6, 1.2, 0), 1.1), 6, 3), 5, .8, .06)
    g = np.clip(luma(blur(y, 1)) * 1.12, 0, .999); ramp = np.stack([rgb(c) for c in ('#171B48', '#4A3AA6', '#EE5F70', '#F79352', '#FBD465', '#FFF0C0')])
    p = g * 5; i = np.clip(p.astype(int), 0, 4); f = smooth(p - i, .3, .7)[..., None]
    y = (ramp[i] * (1 - f) + ramp[i + 1] * f) * .74 + y * .26
    y = y * (1 + .05 * dry(h, w, 13, 26, 24))[..., None]
    return ink(y, x, '#171B48', 1.7, 24, .012, .9)

def blossom(x):           # 107
    h, w = x.shape[:2]; y = steps(paint(repaint(x, '#5FACE8', .92, 1.75, .12), 3, 2), 10, .35, .2, 1.08)
    y = grade(y, '#24506E', '#FFEFDC', .2); y = stamp(y, x, 'vine', '#FFF6E6', .55)
    y = 1 - (1 - y) * (1 - .10 * rgb('#FFD5C2')); return ink(keep_faces(y, x, .5), x, '#7A3B3A', 1.2, 16, .014, .6)

def velvet(x):            # 109
    h, w = x.shape[:2]; y = palette(steps(paint(repaint(x, '#7E8B4E', .92, 1.6, .08), 4, 2), 8, .5, .15, .82), ['#5B6440', '#241D1C', '#EAC3B5', '#A83826', '#EBDCC2', '#9C7A5E'], .5)
    y = stamp(y, x, 'diamond', '#2B2A1E', .35); y = y * (1 + .03 * dry(h, w, 15, 9, 80))[..., None]
    return vignette(ink(keep_faces(y, x, .5), x, '#241D1C', 1.3, 16, .014, .7), .25)

def silk(x):              # 110
    y = repaint(flat(x, 2), '#D5E2EE', .95, 1.1, .42); y = grade(sat(y, .62), '#5E7490', '#FBFDFF', .3)
    y = np.clip(y * .74 + .25, 0, 1); y = keep_faces(y, x, .55); return halo(y, .82, 40, .9)

def papercut(x):          # 111
    h, w = x.shape[:2]; u = h / 1080; y = palette(steps(paint(repaint(x, '#2F6F9A', .94, 1.6, .12), 6, 4), 7, .7, .06, 1.2), ['#17405F', '#D24528', '#F5B721', '#F3E1BE', '#2E5548', '#2A2725', '#8FA6B2'], .4)
    e = smooth(cv2.magnitude(*[cv2.Sobel(blur(luma(y), 1.2 * u), cv2.CV_32F, a, 1 - a, ksize=3) for a in (1, 0)]), .10, .34)
    sh = blur(cv2.warpAffine(e, F([[1, 0, 5 * u], [0, 1, 6 * u]]), (w, h)), 3.2 * u)[..., None]
    y = y * (1 - .38 * sh); y = y * (1 - .3 * e[..., None]) + .3 * e[..., None] * rgb('#FFF6E2')
    y = keep_faces(y, sat(x, 1.1), 1); return relief(y, paper(h, w, 7), .035)

def folktale(x):          # 112
    h, w = x.shape[:2]; y = steps(paint(repaint(x, '#3F7D98', .94, 1.6, .08), 5, 3), 7, .5, .15, .95)
    warm = smooth(x[..., 0] - x[..., 2], .3, .7) * smooth(luma(x), .5, .85)
    y = grade(y * .94, '#1B3444', '#C9D3C4', .28); y = y * (1 - warm[..., None] * .5) + np.clip(x * rgb('#FFC06A') * 1.1, 0, 1) * warm[..., None] * .5
    y = stamp(y, x, 'dots', '#DDE3CF', .4); y = y * (1 + .035 * dry(h, w, 17, 8, 30))[..., None]
    return vignette(keep_faces(y, x, .5), .22)

def storyfilm(x):         # 202
    h, w = x.shape[:2]; y = steps(paint(repaint(x, '#A3B07E', .7, 1.6, .06), 4, 2), 9, .4, .2, 1.08)
    y = grade(y, '#2C3F3A', '#FFD9A0', .26); y = keep_faces(y * (1 + .025 * dry(h, w, 19, 18, 12))[..., None], x, .5)
    return ink(halo(y, .75, 30, .8, '#FFD9A0'), x, '#33231F', 1.6, 20, .013, .8)

def epic(x):              # 203
    h, w = x.shape[:2]; y = steps(paint(repaint(x, '#8FA9C8', .94, 1.5, .1), 8, 5), 7, .6, .08, 1.0)
    y = palette(y, ['#24404A', '#6F8C84', '#A9BADB', '#EBBBD2', '#F3E3DA', '#B8674E', '#C99A5B'], .4)
    y = mist(y, '#DCC9E0', .34, 0); y = keep_faces(ink(y, x, '#24404A', 1.6, 20, .013, .6), x, .8); return y * (1 + .025 * dry(h, w, 21, 30))[..., None]

def harbour(x):           # 204
    y = repaint(flat(x, 1), '#2A62C9', .85, 1.35, .02); g = luma(y)[..., None]
    y = grade(sat(y, 1.12), '#0B3FA0', '#FFC79A', .3); y = np.clip((y - .5) * 1.08 + .5, 0, 1)
    return halo(y, .68, 24, 1.4, '#FFB46A')

def porcelain(x):         # 205
    y = repaint(flat(x, 2), '#5A6A80', .92, 1.45, .05); y = grade(sat(y, .7), '#2A3442', '#F1E6D8', .3)
    warm = smooth(x[..., 0] - x[..., 2], .3, .7)[..., None] * smooth(luma(x), .55, .85)[..., None]
    y = y * (1 - warm * .4) + np.clip(y * rgb('#FFC98A') * 1.5, 0, 1) * warm * .4
    y = keep_faces(y, x, .5); return vignette(halo(y, .7, 14, .8, '#FFE6C8'), .28)

def collage(x):           # 206
    h, w = x.shape[:2]; u = h / 1080; m = smooth(wall(x)[..., 0] + .10 * noise(h, w, 26 * u, 71) + .05 * noise(h, w, 5 * u, 72), .42, .52)
    n = noise(h, w, 230 * u, 73); back = np.where(n[..., None] > .1, rgb('#E9D6B6'), rgb('#A33A2B')); back = np.where(n[..., None] < -.9, rgb('#3B5560'), back)
    back = back * (.72 + .5 * luma(x)[..., None]); dot = motif('dots', h, w)[..., None]; back = back * (1 - .14 * dot)
    edge = lambda d: smooth(blur(m, d * u), .06, .5) * (1 - m)
    y = grade(sat(x, .85), '#4A2A2A', '#FFF0D8', .18)
    sh = blur(1 - m, 7 * u)[..., None] * m[..., None]; y = y * (1 - m[..., None]) + back * (1 - .55 * sh) * m[..., None]
    y = y * (1 - .75 * edge(3.5)[..., None]) + rgb('#FFF9EC') * .75 * edge(3.5)[..., None]
    return relief(y, paper(h, w, 9), .03)

def goldleaf(x):          # 207
    h, w = x.shape[:2]; u = h / 1080; m = wall(x)
    leaf = rgb('#D9BE72') * (1 + .10 * noise(h, w, 60 * u, 81) + .05 * noise(h, w, 2 * u, 82))[..., None]
    seam = np.zeros((h, w), F); s = max(8, int(150 * u)); seam[::s] = 1; seam[:, ::s] = 1; leaf = leaf * (1 - .25 * blur(seam, 1)[..., None])
    y = steps(paint(sat(x, 1.1), 3, 2), 8, .5, .12); y = palette(y, ['#3A2CA8', '#5F9A6C', '#E3D2A0', '#9CCFDE', '#F7F0DE', '#C4553A', '#2A2638'], .4)
    y = y * (1 - m * .85) + leaf * (.5 + .75 * luma(x)[..., None]) * m * .85
    y = y * (1 + .035 * noise(h, w, max(1, 2 * u), 83))[..., None]; return ink(keep_faces(y, x, .5), x, '#2B2550', 1.1, 20, .011, .8)

def toy(x):               # 208
    y = repaint(flat(x, 3), '#6EA3E6', .9, 1.3, .22); y = steps(y, 9, .25, .25, 1.02)
    y = grade(y, '#3B4A6B', '#FFF0F0', .16); y = np.clip(y * .92 + .07, 0, 1); y = keep_faces(y, x, .5)
    return halo(y, .8, 18, .7, '#FFE6EA')

def spiral(x):            # 209
    h, w = x.shape[:2]; y = steps(paint(repaint(x, '#2F8F92', .95, 1.6), 6, 4), 6, .7, .06, 1.05)
    y = palette(y, ['#1D5C62', '#668448', '#D2B66A', '#DB7B3A', '#EFE6C8', '#17343A', '#8FC0B4'], .4)
    y = stamp(y, x, 'spiral', '#D8C27E', .8); return ink(keep_faces(y, x, .5), x, '#12333A', 1.6, 22, .012, .9)

def retroposter(x):       # 210
    h, w = x.shape[:2]; y = steps(paint(sat(repaint(x, '#6E9C9C', .92, 1.7, .1), 1.05), 7, 4), 5, .8, .06)
    y = palette(y, ['#B64A32', '#34504F', '#EBD0A2', '#282624', '#7FA39C'], .7, .1, 18)
    y = y * (1 - .16 * smooth(dry(h, w, 23, 34, 18), .9, 2.2))[..., None]; y = np.clip((y - .45) * 1.3 + .47, 0, 1); y = keep_faces(ink(y, x, '#282624', 1.8, 22, .012, .85), x, .8)
    return y * (1 + .035 * noise(h, w, max(1, 1.8 * h / 1080), 24))[..., None]

def miniature(x):         # 211
    h, w = x.shape[:2]; y = np.clip((sat(repaint(x, '#A78D78', .7, 1.5), 1.08) - .5) * 1.12 + .48, 0, 1)
    d = np.abs(np.linspace(-1, 1, h, dtype=F) - .08)[:, None, None]; soft = blur(y, 7 * h / 1080); a = smooth(d, .5, .98)   # tilt-shift
    y = y * (1 - a) + soft * a; y = grade(y, '#1C2638', '#FFE2B4', .2)
    return vignette(relief(y, blur(noise(h, w, 3 * h / 1080, 91), 1), .018), .35)

def teahouse(x):          # 212
    h, w = x.shape[:2]; y = steps(paint(repaint(x, '#E6E0C8', .94, 1.6, .16), 5, 3), 9, .45, .15, .95)
    y = palette(y, ['#9DA083', '#EEE3C8', '#CC8148', '#ACC8D2', '#5C5347', '#F7F1E2'], .4); y = np.clip(y * .86 + .13, 0, 1)
    wash = noise(h, w, 120 * h / 1080, 25); y = keep_faces(y * (1 + .03 * wash + .02 * paper(h, w, 26))[..., None], x, .45)
    return ink(y, x, '#4A4038', 1.1, 16, .014, .7)

def jewel(x):             # 213
    h, w = x.shape[:2]; y = steps(paint(repaint(x, '#2459C4', .95, 1.5, .05), 4, 2), 7, .6, .08, 1.18)
    y = palette(y, ['#1648A8', '#2BA7A3', '#CC4C28', '#E0B86C', '#F7EDD5', '#2A2230'], .35); y = stamp(y, x, 'vine', '#EBC775', .9)
    y = ink(keep_faces(y, x, .5), x, '#3A2414', 1.2, 22, .011, .9)
    f = max(3, int(16 * h / 1080)); y[:f] = y[-f:] = rgb('#D9B062'); y[:, :f] = y[:, -f:] = rgb('#D9B062'); return y

def sunsetcel(x):         # 214
    y = steps(flat(repaint(x, '#A8567F', .95, 1.35, .03), 3), 4, .75, .05, 1.12); y = grade(y, '#3B2140', '#FFC07A', .32)
    return ink(keep_faces(y, x, .4), x, '#17100F', 1.6, 26, .010, 1)

def moonlight(x):         # 215
    h, w = x.shape[:2]; y = steps(paint(repaint(x, '#6C93B4', .94, 1.45, .06), 4, 2), 9, .4, .2, .6)
    y = grade(y * .95, '#22343F', '#DDE3E2', .42); y = mist(y, '#6F8CA0', .3, .05); y = keep_faces(y, x, .4)
    fine = np.clip(lines(1 - x, 1.2, 18, .012), 0, 1)[..., None]; y = y * (1 - .45 * fine) + rgb('#EAF0EE') * .45 * fine
    return y * (1 + .018 * paper(h, w, 27))[..., None]

def backlight(x):         # 216
    h, w = x.shape[:2]; y = steps(paint(repaint(x, '#3C92AC', .92, 1.5, .05), 4, 2), 9, .4, .2, 1.05); y = grade(y, '#123F55', '#FFE9B8', .3)
    rim = blur(np.clip(lines(1 - flat(x), 2.6, 18, .012), 0, 1), 1.2 * h / 1080)[..., None]
    yy, xx = np.mgrid[0:1:h * 1j, 0:1:w * 1j].astype(F); sun = np.exp(-((xx - .82) ** 2 * 3 + (yy + .05) ** 2 * 3.5))[..., None]
    y = 1 - (1 - y) * (1 - sun * .5 * rgb('#FFD48A')) * (1 - rim * .7 * rgb('#FFDFA0')); return halo(y, .72, 30, 1, '#FFE2A8')

def fifties(x):           # 218
    y = steps(flat(repaint(x, '#7D9AD0', .95, 1.6, .12), 3), 5, .6, .08, 1.02); y = palette(y, ['#5C6C8E', '#EBA95F', '#EDA684', '#24211F', '#F0D3A6', '#C9563F', '#FFF4DF'], .4)
    y = stamp(y, x, 'dots', '#F4DDB4', .35); return ink(keep_faces(y, x, .45), x, '#2A1E1A', 1.3, 22, .012, .9)

def starlit(x):           # 219
    h, w = x.shape[:2]; y = grade(repaint(x, '#7F5FB5', .95, 1.6, .05), '#33233F', '#FFE4CC', .22)
    rim = np.clip(lines(1 - flat(x), 2.0, 16, .014), 0, 1)[..., None]; y = 1 - (1 - y) * (1 - rim * .5 * rgb('#FFC2B0'))
    r = np.random.default_rng(9); st = np.zeros((h, w), F); u = h / 1080
    for _ in range(80):
        a, b, s = r.uniform(0, w), r.uniform(0, h), r.uniform(4, 11) * u
        p = [(a + np.cos(k * .7854) * s * (1 if k % 2 == 0 else .3), b + np.sin(k * .7854) * s * (1 if k % 2 == 0 else .3)) for k in range(8)]; cv2.fillPoly(st, [np.int32(p)], 1, cv2.LINE_AA)
    m = (smooth(wall(x)[..., 0], .5, .9) * st)[..., None]; return halo(y * (1 - m) + rgb('#FFD27A') * m, .75, 16, .9, '#FFD9A8')

MORE = {  # name: (function, hold in frames, atlas number, one line)
  'pencil': (pencil, 2, 101, 'bright paint and pencil hatching on white paper'),
  'felt': (felt, 2, 102, 'fuzzy wool puppets'),
  'clay': (clay, 2, 103, 'matte clay with thumb marks'),
  'natural': (natural, 1, 104, 'soft daylight film'),
  'biolume': (biolume, 1, 105, 'dark teal wood, outlines lit from inside'),
  'boldshape': (boldshape, 2, 106, 'indigo to yellow cut shapes'),
  'blossom': (blossom, 2, 107, 'sky blue walls full of flowers'),
  'velvet': (velvet, 2, 109, 'olive and brick portrait with diamonds'),
  'silk': (silk, 1, 110, 'pale, airy and almost white'),
  'papercut': (papercut, 2, 111, 'layered paper with cut edges'),
  'folktale': (folktale, 2, 112, 'cold blue evening, warm lantern'),
  'storyfilm': (storyfilm, 1, 202, 'warm hand-drawn feature film'),
  'epic': (epic, 2, 203, 'misty pastel mountains'),
  'harbour': (harbour, 1, 204, 'deep blue dusk with amber lamps'),
  'porcelain': (porcelain, 1, 205, 'dim, cool and polished'),
  'collage': (collage, 3, 206, 'torn paper behind photo cut-outs'),
  'goldleaf': (goldleaf, 2, 207, 'gold squares, ultramarine and jade'),
  'toy': (toy, 1, 208, 'smooth vinyl toys on a clear sky'),
  'spiral': (spiral, 2, 209, 'teal legend with spirals on the walls'),
  'retroposter': (retroposter, 2, 210, 'four poster colours and dry brush'),
  'miniature': (miniature, 1, 211, 'tabletop set through a macro lens'),
  'teahouse': (teahouse, 2, 212, 'quiet washes on ivory paper'),
  'jewel': (jewel, 2, 213, 'cobalt tiles, gold vines, gold frame'),
  'sunsetcel': (sunsetcel, 1, 214, 'hard-shadow cel at plum sunset'),
  'moonlight': (moonlight, 2, 215, 'mist blue night with fine pale lines'),
  'backlight': (backlight, 1, 216, 'golden light from behind'),
  'fifties': (fifties, 1, 218, 'fifties cel, slate walls, polka dots'),
  'starlit': (starlit, 1, 219, 'violet room with gold stars'),
}
