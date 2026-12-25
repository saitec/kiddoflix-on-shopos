"""The Show and Tell stage, sized for the cast. Curved orange tree-wood wall, plank floor, velvet curtains,
round window, leaf bunting, ferns, and two props from the episode: the gift box and the brass-bound chest."""
from kit import *

def wood(name, a, b, stretch=(9, 9, .7), rough=.45, coat=.15):
    m = mat(name, a, rough, coat=coat); N, L = m.node_tree.nodes, m.node_tree.links; p = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); co = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; L.new(co.outputs['Object'], mp.inputs[0])
    n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.6; n.inputs['Detail'].default_value = 7; n.inputs['Distortion'].default_value = 1.4; L.new(mp.outputs[0], n.inputs['Vector']); r = N.new('ShaderNodeValToRGB'); L.new(n.outputs['Fac'], r.inputs[0]); E = r.color_ramp.elements
    E[0].position, E[1].position = .34, .66; E[0].color = (*[float(v) for v in lin(b)], 1); E[1].color = (*[float(v) for v in lin(a)], 1); L.new(r.outputs[0], p.inputs['Base Color']); B = N.new('ShaderNodeBump'); B.inputs['Strength'].default_value = .5; B.inputs['Distance'].default_value = .02; L.new(n.outputs['Fac'], B.inputs['Height']); L.new(B.outputs[0], p.inputs['Normal']); return m
def raw(name, V, Fc, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in V], [], Fc); me.polygons.foreach_set('use_smooth', np.full(len(me.polygons), smooth)); me.materials.append(m); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def sheet(name, fn, nu, nv, m, thick=0):
    V = [fn(u, v) for v in np.linspace(0, 1, nv) for u in np.linspace(0, 1, nu)]; o = raw(name, V, [(j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu - 1)], m)
    if thick: q = o.modifiers.new('t', 'SOLIDIFY'); q.thickness = thick
    return o
def form(name, f, lo, hi, m, res=.02): v, t = mesh_of(f, lo, hi, res); return raw(name, v, t.tolist(), m)
def box(name, c, s, m, bevel=.02):
    x, y, z = np.array(s) / 2; V = [(c[0] + a * x, c[1] + b * y, c[2] + d * z) for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)]; o = raw(name, V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, False)
    if bevel: q = o.modifiers.new('b', 'BEVEL'); q.width = bevel; q.segments = 3
    return o
def group(name, objs):
    e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(e)
    for o in objs: o.parent = e
    return e

def gift():
    k, r = mat('Kraft', '#B98A5C', .85, bump=('fine', 60, .15)), mat('Ribbon', '#C8141C', .35, sheen=.6); f = U(.03, *[cut(ell((S * .22, 0, 1.19), (.23, .10, .10), (0, S * -14, 0)), ell((S * .25, 0, 1.195), (.155, .2, .050), (0, S * -14, 0)), k=.03) for S in (-1, 1)], ell((0, -.02, 1.17), (.08, .10, .08)))
    return group('gift', [box('box', (0, 0, .54), (1.05, 1.05, 1.08), k), box('lid', (0, 0, 1.06), (1.12, 1.12, .10), k), box('r1', (0, 0, .555), (.17, 1.125, 1.125), r, .004), box('r2', (0, 0, .555), (1.125, .17, 1.125), r, .004), form('gbow', f, (-.6, -.2, .95), (.6, .2, 1.5), r, .012)])
def chest():
    w, b = wood('ChestWood', '#8A4A22', '#4E2410', (.8, 8, 8)), mat('ChestBrass', '#E0A93C', .22, metal=1); lid = lambda g, W: (lambda p: np.maximum(np.maximum(np.hypot(p[:, 1] / 1.15, (p[:, 2] - .46)) - .29 - g, np.abs(p[:, 0]) - W), .455 - p[:, 2])); bx = [box('cb', (0, 0, .23), (1.4, .64, .44), w), form('cl', lid(0, .70), (-.8, -.5, .4), (.8, .5, .85), w, .012)]
    for S in (-1, 1): bx += [box('cs', (S * .66, 0, .23), (.12, .68, .46), b, .01), form('cs2', lambda p, S=S: np.maximum(lid(.02, .73)(p), np.abs(p[:, 0] - S * .66) - .06), (-.8, -.5, .4), (.8, .5, .85), b, .012)]
    return group('chest', bx + [box('lock', (0, -.345, .44), (.16, .04, .18), b, .015)])
PROPS = dict(gift=gift, chest=chest)

def stage():
    s = bpy.context.scene; r = np.random.default_rng(4); W = wood('TreeWall', '#B9591B', '#6E2C08', (4.5, 4.5, .55), .8, 0); P = [wood(f'Plank{i}', *q, (1.2, 10, 10), .30, .35) for i, q in enumerate((('#D98A3C', '#A85A1E'), ('#CC7A30', '#9A4E18'), ('#E09A4A', '#B5682A')))]; V, G, L = mat('Velvet', '#A30F16', .8, sheen=1, bump=('fine', 90, .1)), mat('Rope', '#DFA32F', .4, metal=.6), [mat(f'Leaf{i}', h, .5, sss=.15, coat=.1) for i, h in enumerate(('#6FA32B', '#C9B42C', '#4C8A2A'))]
    def wall(u, v): a = (u - .5) * 2.5; q = .07 * np.sin(9 * a + 2.5 * np.sin(2.2 * v * 2)) + .03 * np.sin(31 * a + 4 * v); return (np.sin(a) * (6.6 + q), 3.6 - 6.6 + np.cos(a) * (6.6 + q), v * 6.4)
    sheet('wall', wall, 260, 60, W); sheet('skirting', lambda u, v: (np.sin((u - .5) * 2.5) * (6.42 - .1 * v), -3 + np.cos((u - .5) * 2.5) * (6.42 - .1 * v), v * .26), 120, 5, P[1], .10)
    for i in range(26): box(f'plank{i}', (float(r.uniform(-.6, .6)), -5.2 + i * .37, -.03), (17, .36, .06), P[int(r.integers(3))], .012)
    for S in (-1, 1):
        def cur(u, v, S=S): z = 4.7 - v * 4.7; t = 2.0; pinch = np.exp(-((z - t) / 1.15) ** 2); hw = 1.0 - .66 * pinch; cx = S * (3.95 + .25 * pinch); fold = .10 * (1 - .45 * pinch) * np.sin(u * 44 + .5 * np.sin(z * 2)); return (cx + (u - .5) * 2 * hw, .85 + fold, max(z, .03))
        sheet('curtain', cur, 260, 90, V, .02); sheet('hem', lambda u, v: np.array(cur(u, .945 + .05 * v)) - A(0, .025, 0), 260, 6, G, .012); form('rope', ring((S * 4.20, .85, 2.0), .40, .055, (90, 0, 0), .5), (S * 4.2 - .6, .3, 1.7), (S * 4.2 + .6, 1.5, 2.3), G, .02); form('tassel', U(.03, ell((S * 4.02, .42, 1.78), (.08, .08, .10)), lathe((S * 4.02, .42, 1.30), [.13, .10, .06], [0, .2, .42], .12, 14)), (S * 4.02 - .2, .2, 1.25), (S * 4.02 + .2, .6, 1.95), G, .012)
    def val(u, v): x = (u - .5) * 11; d = 1.15 - .35 * np.cos(x * 1.72) ** 2; return (x, .55 + .09 * np.sin(u * 130 + 3 * v), 5.0 - v * d)
    sheet('valance', val, 420, 24, V, .02); lf = lambda c, m, sz, rot: raw('leaf', [np.array(c) + rotm(*rot) @ np.array(q) * sz for q in ((0, 0, 0), (.30, -.02, -.30), (.24, .02, -.62), (0, 0, -1), (-.24, .02, -.62), (-.30, -.02, -.30), (0, -.07, -.45))], [(0, 1, 6), (1, 2, 6), (2, 3, 6), (3, 4, 6), (4, 5, 6), (5, 0, 6)], m)
    cat_ = lambda x: 3.62 + .55 * (x / 3.6) ** 2; form('string', tube([(x, .35, cat_(x)) for x in np.linspace(-3.7, 3.7, 9)], .014, 40), (-3.8, .25, 3.5), (3.8, .45, 4.4), G, .012)
    for i, x in enumerate(np.linspace(-3.4, 3.4, 15)): lf((x, .33, cat_(x)), L[i % 3], .42, (r.uniform(-8, 8), r.uniform(-14, 14), r.uniform(-25, 25)))
    sky = mat('Sky', '#8CCBF2', 1, emit=2.2); wx, wz, wy = -2.35, 2.85, 3.6 - 6.6 + np.sqrt(6.6 ** 2 - 2.55 ** 2) - .42; tr = (0, 0, 21)
    form('pane', turned(ell((wx, wy + .06, wz), (.74, .03, .74)), (wx, wy, wz), tr), (wx - .9, wy - .5, wz - .9), (wx + .9, wy + .5, wz + .9), sky, .03); form('frame', turned(U(.02, ring((wx, wy, wz), .80, .11), cap((wx - .75, wy, wz), (wx + .75, wy, wz), .035), cap((wx, wy, wz - .75), (wx, wy, wz + .75), .035)), (wx, wy, wz), tr), (wx - 1.1, wy - .7, wz - 1.1), (wx + 1.1, wy + .7, wz + 1.1), P[2], .025)
    for bx, by in ((-3.05, 1.5), (3.05, 1.6)):
        form('pot', cut(lathe((bx, by, 0), [.24, .33, .36, .36], [0, .3, .42, .5]), ell((bx, by, .56), (.30, .30, .14))), (bx - .5, by - .5, -.02), (bx + .5, by + .5, .56), mat('Clay', '#C4602C', .7, bump=('fine', 30, .1)), .02)
        for i in range(26):
            a, ln, up = r.uniform(0, 6.28), r.uniform(.7, 1.15), r.uniform(.5, 1.1); D = A(np.cos(a), np.sin(a), 0); N_ = A(-np.sin(a), np.cos(a), 0); f = lambda u, v, D=D, N_=N_, ln=ln, up=up: A(bx, by, .45) + D * ln * v + A(0, 0, 1) * (up * v * 1.7 - 1.25 * up * v * v) + N_ * (u - .5) * .20 * np.sin(np.pi * min(1, v * .96 + .04)) ** .7 * (1 + .35 * np.sin(v * 70)) + A(0, 0, -.05) * abs(u - .5); sheet('frond', f, 5, 40, L[2 if i % 3 else 0])
    w = bpy.data.worlds.new('stage'); s.world = w; w.use_nodes = True; b = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = (1, .80, .60, 1); b.inputs[1].default_value = .30
    for n, at, to, size, e, col in (('key', (-4.2, -5.2, 5.6), (0, 0, .9), 1.6, 760, '#FFE3B8'), ('fill', (5, -5, 2.6), (0, 0, 1), 3.5, 80, '#FFD9C2'), ('rim', (2.6, 2.4, 5.0), (0, -.3, 1), 1.4, 420, '#FFC98A'), ('wallwash', (0, .2, 5.2), (0, 3.4, 2.2), 3.0, 200, '#FFB56B')):
        l = bpy.data.lights.new(n, 'AREA'); l.size = size; l.energy = e; l.color = lin(col); o = bpy.data.objects.new(n, l); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(o)
    l = bpy.data.lights.new('sun', 'SPOT'); l.energy = 12000; l.color = lin('#FFD58A'); l.spot_size = np.radians(24); l.spot_blend = .04; l.shadow_soft_size = .035; o = bpy.data.objects.new('sun', l); at, to = Vector((3.2, 2.7, 7.4)), Vector((1.0, -.9, 0)); o.location = at; o.rotation_euler = (to - at).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(o)
    dark = mat('Gobo', '#000000', 1); M = o.rotation_euler.to_matrix(); [setattr(box('gobo', (0, 0, 0), q, dark, 0), 'matrix_world', Matrix.Translation(at + M @ Vector((x, y, -1.0))) @ M.to_4x4()) for q, x, y in (((.022, .8, .01), 0, 0), ((.8, .022, .01), 0, 0), ((.8, .022, .01), 0, .12), ((.8, .022, .01), 0, -.12), ((.3, .8, .01), .30, 0), ((.3, .8, .01), -.30, 0))]      # window bars for the sunlight
SETS = dict(stage=stage)
