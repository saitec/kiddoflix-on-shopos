"""One 4K character sheet per lead: beauty shot, turnaround, six expressions, close-ups, palette.
  python3 sheet.py hoppy --out ../../../demo/cast            full quality
  python3 sheet.py hoppy --out /tmp/x --draft               quick look"""
import argparse, os, sys, tempfile
from cast3d import *
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FACES = [('happy', dict(mouth=0)), ('laughing', dict(mouth=1, brow=.25)), ('worried', dict(mouth=2, brow=.8, look_x=.5)), ('gasp', dict(mouth=3, brow=.3, look_z=.3)), ('cross', dict(mouth=2, brow=-1, blink=.22)), ('asleep', dict(mouth=0, blink=1, brow=.1))]
POSE = dict(hoppy='wave', elephant='present', tiger='flex', monkey='cheer', giraffe=dict(armR=(0, 20, 0), foreR=(75, 0, 0)), bear='bell')
CLOSE = dict(hoppy=[('bow tie and fur', (0, -.17, .47), .30), ('one up, one down', (.10, 0, 1.10), .62)], elephant=[('denim and flower', (0, -.2, .64), .30), ('trunk and glasses', (-.05, -.35, .90), .55)], tiger=[('cap badge', (0, -.25, 1.30), .34), ('tie and collar', (0, -.2, .68), .36)], monkey=[('crooked tie', (0, -.15, .64), .36), ('curled tail', (.34, .34, .66), .40)], giraffe=[('scarf and waistcoat', (0, -.1, 1.52), .46), ('glasses and pencil bun', (0, -.1, 2.44), .62)], bear=[('herringbone and chain', (.14, -.4, .98), .60), ('brass bell', (-.66, -.40, .74), .50)])
NAME = dict(hoppy='Hoppy', elephant='Elephant', tiger='Tiger', monkey='Monkey', giraffe='Giraffe teacher', bear='Bear principal')

def pose(c, p): set_pose(c.rig, p)
def face(c, **k):
    for n, v in {**dict(look_x=0., look_z=0., blink=0., brow=0., mouth=0), **k}.items(): c.rig[n] = v
    c.rig.update_tag(); bpy.context.view_layer.update()
def main():
    ap = argparse.ArgumentParser(); ap.add_argument('who', choices=CAST); ap.add_argument('--out', default='.'); ap.add_argument('--draft', action='store_true'); ap.add_argument('--only', default=''); a = ap.parse_args(); q = .45 if a.draft else 1; w = a.who; tmp = f'{tempfile.gettempdir()}/sheet_{w}'; os.makedirs(tmp, exist_ok=True); os.makedirs(a.out, exist_ok=True)
    reset(); c = CAST[w](.6 if a.draft else 1.25); h = c.info['h']; studio(scale=h / 1.5, spp=16 if a.draft else 40, floor=False, bg='#CDBBA4'); s = bpy.context.scene; s.render.film_transparent = True; s.render.image_settings.color_mode = 'RGBA'; s.camera = None; cam = camera((0, -5, 1), (0, 0, 1))
    def snap(n, size, at, to, lens, turn=0, dof=0):
        if a.only and a.only not in n: return
        s.render.resolution_x, s.render.resolution_y = [int(v * q) for v in size]; c.rig.rotation_euler = (0, 0, np.radians(turn)); camera(at, to, lens, dof); bpy.context.view_layer.update(); shoot(f'{tmp}/{n}.png')
    def full(n, size, turn, pad=1.16, up=.10): d = h * pad * 85 / 36 * max(1, .80 * size[0] / size[1] / (size[0] / size[1])) * (size[1] / max(size)); snap(n, size, (0, -d, h * (.5 + up)), (0, 0, h * .5), 85, turn)
    face(c, look_x=-.25); pose(c, POSE[w]); full('hero', (1240, 1660), 24, 1.13 * c.info.get('wide', 1) * (1.12 if w in ('monkey', 'bear', 'hoppy') else 1)); pose(c, {}); face(c)
    for n, t in (('front', 0), ('three-quarter', 40), ('side', 90), ('back', 180)): full('turn_' + n, (600, 860), t, 1.18 * c.info.get('wide', 1), .02)
    x, z, R = c.info['face']
    for n, k in FACES: face(c, **k); snap('face_' + n, (400, 400), (R * .55, -R * 3.6, z + R * .15), (0, 0, z), 100)
    face(c, look_x=-.2)
    for i, (n, at, R) in enumerate(CLOSE[w]): p = A(*at); snap(f'close_{i}', (700, 460), tuple(p + A(R * .5, -R * 3.4, R * .35)), tuple(p), 85, 0, .9)
    if not a.only: page(w, c.info, tmp, f'{a.out}/{w}.jpg', q)
def font(sz):
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../kiddo-paper-scene/fonts/baloo-2-latin-800-normal.woff2')
    return ImageFont.truetype(f, sz) if os.path.exists(f) else ImageFont.load_default(sz)
def page(w, info, tmp, out, q=1):
    W, Ht = 3840, 2160; yy, xx = np.mgrid[0:Ht, 0:W]; g = 1 - .16 * np.hypot((xx - 700) / W, (yy - 900) / Ht)[..., None]; bg = Image.fromarray(np.uint8(np.clip(np.array([241, 231, 214]) * g + np.random.default_rng(1).normal(0, 1.2, (Ht, W, 1)), 0, 255))); d = ImageDraw.Draw(bg); ink = (74, 42, 24)
    def put(n, x, y, sw, sh, ground=False, box=False):
        im = Image.open(f'{tmp}/{n}.png').convert('RGBA').resize((sw, sh), Image.LANCZOS)
        if box:
            r = 28; m = Image.new('L', (sw * 2, sh * 2), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, sw * 2 - 1, sh * 2 - 1), r * 2, fill=255); m = m.resize((sw, sh), Image.LANCZOS); t = Image.new('RGBA', (sw, sh), (222, 206, 184, 255)); t.alpha_composite(im); bg.paste(t.convert('RGB'), (x, y), m); return
        if ground:
            b = im.getbbox(); al = np.array(im)[..., 3]; row = al[max(0, b[3] - int(sh * .06)):b[3]].max(0); xs = np.where(row > 90)[0]; lo, hi = x + xs.min(), x + xs.max(); y0 = y + b[3]; e = int(sh * .018); sdw = Image.new('L', (W // 2, Ht // 2), 0); ImageDraw.Draw(sdw).ellipse(((lo - 30) // 2, (y0 - 2.1 * e) // 2, (hi + 30) // 2, (y0 + 1.1 * e) // 2), fill=150); sdw = sdw.filter(ImageFilter.GaussianBlur(sh / 130)).resize((W, Ht)); bg.paste(Image.new('RGB', (W, Ht), (112, 84, 62)), (0, 0), sdw)
        bg.paste(im, (x, y), im)
    put('hero', 90, 440, 1180, 1580, True); d.text((90, 56), NAME[w], font=font(166), fill=ink)
    line, y, f = '', 300, font(44)
    for word in info['note'].split():
        if d.textlength(line + word, font=f) > 1180: d.text((98, y), line, font=f, fill=ink); y += 58; line = ''
        line += word + ' '
    d.text((98, y), line, font=f, fill=ink); x0 = 1370
    for i, n in enumerate(('front', 'three-quarter', 'side', 'back')): put('turn_' + n, x0 + i * 605, 70, 600, 860, True); d.text((x0 + i * 605 + 300, 950), n, font=font(40), fill=ink, anchor='mm')
    for i, (n, _) in enumerate(FACES): put('face_' + n, x0 + i * 404, 1010, 388, 388, box=True); d.text((x0 + i * 404 + 194, 1430), n, font=font(40), fill=ink, anchor='mm')
    for i, (n, _, _) in enumerate(CLOSE[w]): put(f'close_{i}', x0 + i * 740, 1490, 716, 470, box=True); d.text((x0 + i * 740 + 358, 1998), n, font=font(40), fill=ink, anchor='mm')
    for i, hx in enumerate(info['sw']): X, Y = x0 + 1490 + (i % 2) * 460, 1490 + (i // 2) * 245; d.rounded_rectangle((X, Y, X + 436, Y + 165), 28, fill=hx); d.text((X + 218, Y + 196), hx, font=font(38), fill=ink, anchor='mm')
    bg.save(out, quality=92); print(out)
if __name__ == '__main__': main()
