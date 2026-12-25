"""Blender side: materials, fur, eyes, bones. Everything is made from code, so every build is identical."""
import bpy, numpy as np, zlib
from mathutils import Matrix, Vector
from scipy.spatial import cKDTree
from field import *

def lin(h):
    if not isinstance(h, str): return np.array(h, F)
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], F) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(F)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
_cache = {}
def mat(name, colour='#888888', rough=.6, sss=0, sheen=0, metal=0, coat=0, attr=False, pattern=None, bump=None, glass=0, emit=0):
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); S = b.inputs
    rgb = (*[float(v) for v in lin(colour)], 1); S['Base Color'].default_value = rgb; m.diffuse_color = rgb
    for k, v in {'Roughness': rough, 'Metallic': metal, 'Subsurface Weight': sss, 'Subsurface Scale': .04, 'Sheen Weight': sheen, 'Sheen Roughness': .4, 'Coat Weight': coat, 'Coat Roughness': .04, 'Transmission Weight': glass}.items(): S[k].default_value = v
    if sss: S['Subsurface Radius'].default_value = (1, .35, .2)
    if emit: S['Emission Color'].default_value = rgb; S['Emission Strength'].default_value = emit
    def node(t, **k):
        n = N.new('ShaderNode' + t)
        for a, v in k.items(): setattr(n, a, v)
        return n
    def maths(op, a, c=None):
        n = node('Math', operation=op)
        for i, v in enumerate((a, c)):
            if v is None: continue
            if hasattr(v, 'links') or hasattr(v, 'is_linked'): L.new(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n.outputs[0]
    co = node('TexCoord').outputs['Object']
    if attr: a = node('Attribute', attribute_name='col'); L.new(a.outputs['Color'], S['Base Color'])
    if pattern:                                                            # ('stripe'|'dots'|'tweed'|'check', second colour, scale, direction)
        kind, c2, sc, *way = pattern; way = way[0] if way else (1, 0, 0); mix = node('Mix', data_type='RGBA'); mix.inputs['A'].default_value = rgb; mix.inputs['B'].default_value = (*[float(v) for v in lin(c2)], 1)
        dot = node('VectorMath', operation='DOT_PRODUCT'); L.new(co, dot.inputs[0]); dot.inputs[1].default_value = way; w = dot.outputs['Value']
        if kind == 'stripe': fac = maths('GREATER_THAN', maths('SINE', maths('MULTIPLY', w, sc)), .45)
        elif kind == 'dots':
            v = node('TexVoronoi'); v.inputs['Scale'].default_value = sc; v.inputs['Randomness'].default_value = .25; L.new(co, v.inputs['Vector']); fac = maths('LESS_THAN', v.outputs['Distance'], .24)
        else:                                                              # herringbone: a stripe whose direction flips in columns
            sep = node('SeparateXYZ'); L.new(co, sep.inputs[0]); z = maths('PINGPONG', sep.outputs[0], .022); fac = maths('MULTIPLY', maths('ADD', maths('SINE', maths('MULTIPLY', maths('ADD', sep.outputs[2], z), sc)), 1), .5)
        L.new(fac, mix.inputs['Factor']); L.new(mix.outputs['Result'], S['Base Color'])
    if bump:                                                               # ('weave'|'skin'|'fine', scale, strength)
        kind, sc, k = bump
        if kind == 'weave':
            sep = node('SeparateXYZ'); L.new(co, sep.inputs[0]); a = maths('SINE', maths('MULTIPLY', maths('ADD', sep.outputs[0], sep.outputs[1]), sc)); c = maths('SINE', maths('MULTIPLY', sep.outputs[2], sc)); h = maths('MULTIPLY', maths('ADD', a, c), .5)
        elif kind == 'skin':
            v = node('TexVoronoi', feature='DISTANCE_TO_EDGE'); v.inputs['Scale'].default_value = sc; L.new(co, v.inputs['Vector']); h = maths('MINIMUM', v.outputs['Distance'], .12)
        else: n = node('TexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = 5; L.new(co, n.inputs['Vector']); h = n.outputs['Fac']
        B = node('Bump'); B.inputs['Strength'].default_value = k; B.inputs['Distance'].default_value = .004; L.new(h, B.inputs['Height']); L.new(B.outputs[0], S['Normal'])
    return m
def fur_mat():
    if 'Fur' in bpy.data.materials: return bpy.data.materials['Fur']
    m = bpy.data.materials.new('Fur'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.clear(); o = N.new('ShaderNodeOutputMaterial'); h = N.new('ShaderNodeBsdfHairPrincipled'); h.parametrization = 'COLOR'
    a = N.new('ShaderNodeAttribute'); a.attribute_name = 'col'; L.new(a.outputs['Color'], h.inputs['Color']); h.inputs['Roughness'].default_value = .42; h.inputs['Radial Roughness'].default_value = .55; h.inputs['Random Roughness'].default_value = .2
    L.new(h.outputs[0], o.inputs[0]); return m
def eye_mat(name, iris):
    """Sclera, limbal ring, iris fibres, pupil and a wet clear coat, all from the angle off the gaze."""
    m = mat(name, '#FFFFFF', .12, coat=1, sss=.05); N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); co = N.new('ShaderNodeTexCoord'); nv = N.new('ShaderNodeVectorMath'); nv.operation = 'NORMALIZE'; L.new(co.outputs['Object'], nv.inputs[0])
    s = N.new('ShaderNodeSeparateXYZ'); L.new(nv.outputs[0], s.inputs[0]); a = N.new('ShaderNodeMath'); a.operation = 'MULTIPLY'; L.new(s.outputs[1], a.inputs[0]); a.inputs[1].default_value = -1; c = N.new('ShaderNodeMath'); c.operation = 'ARCCOSINE'; L.new(a.outputs[0], c.inputs[0])
    r = N.new('ShaderNodeValToRGB'); L.new(c.outputs[0], r.inputs[0]); i = lin(iris); E = r.color_ramp.elements; E[0].position = 0; E[0].color = (.002, .002, .003, 1); E[1].position = 1; E[1].color = (.86, .86, .88, 1)
    for p, q in ((.27, (.002, .002, .003)), (.29, i * .35), (.36, i * 1.0), (.47, i * 1.7 + .01), (.525, i * .18), (.555, (.80, .80, .83))): e = E.new(p); e.color = (*[float(v) for v in q], 1)
    L.new(r.outputs[0], b.inputs['Base Color']); return m
def noise3(p, s, seed=0):
    r = np.random.default_rng(seed); k = r.normal(size=(6, 3)) * s; ph = r.uniform(0, 6.28, 6); return np.sin(p @ k.T.astype(F) + ph).mean(1) * 1.6

class Char:
    def __init__(c, name, eye):
        c.name, c.parts, c.bones, c.eye = name, {}, {}, eye; c.col = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c.col)
        d = bpy.data.armatures.new(name + '_rig'); c.rig = bpy.data.objects.new(name + '_rig', d); c.col.objects.link(c.rig); d.display_type = 'STICK'; c.rig.show_in_front = True
        for k, v in dict(look_x=0., look_z=0., blink=0., brow=0., mouth=0, fur=1).items(): c.rig[k] = v
        c.rig.id_properties_ui('look_x').update(min=-1, max=1); c.rig.id_properties_ui('look_z').update(min=-1, max=1); c.rig.id_properties_ui('blink').update(min=0, max=1); c.rig.id_properties_ui('brow').update(min=-1, max=1); c.rig.id_properties_ui('mouth').update(min=0, max=3, description='0 smile, 1 open, 2 sad, 3 oh'); c.rig.id_properties_ui('fur').update(min=0, max=1)
    def skeleton(c, B):
        bpy.context.view_layer.objects.active = c.rig; bpy.ops.object.mode_set(mode='EDIT')
        for n, (h, t, par) in B.items(): b = c.rig.data.edit_bones.new(n); b.head, b.tail = h, t; b.parent = c.rig.data.edit_bones[par] if par else None
        bpy.ops.object.mode_set(mode='OBJECT'); bpy.context.view_layer.update()
        for b in c.rig.pose.bones: b.rotation_mode = 'XYZ'
    def tie(c, o, bone):
        c.col.objects.link(o); o.parent = c.rig; o.parent_type = 'BONE'; o.parent_bone = bone; b = c.rig.data.bones[bone]; o.matrix_parent_inverse = (b.matrix_local @ Matrix.Translation((0, b.length, 0))).inverted(); return o
    def drive(c, o, path, expr, *props, i=-1):
        d = (o.driver_add(path, i) if i >= 0 else o.driver_add(path)).driver; d.type = 'SCRIPTED'
        for p in props: v = d.variables.new(); v.name = p; v.targets[0].id = c.rig; v.targets[0].data_path = f'["{p}"]'
        d.expression = expr
    def solid(c, name, f, lo, hi, bone, m, res=.008, col=None):
        v, t = mesh_of(f, lo, hi, res); me = bpy.data.meshes.new(f'{c.name}_{name}'); me.from_pydata(v.tolist(), [], t.tolist()); me.polygons.foreach_set('use_smooth', np.ones(len(t), bool))
        nm = grad(f, v, res * .5); me.normals_split_custom_set_from_vertices(nm.tolist())
        if col: a = me.attributes.new('col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.hstack([np.clip(col(v), 0, 1), np.ones((len(v), 1), F)]).astype(F).ravel())
        me.materials.append(m); o = bpy.data.objects.new(me.name, me); c.tie(o, bone); c.parts[name] = (o, v, t, f, bone); return o
    def fur(c, name, n, L, col, keep=None, comb=(0, .5, -1), lay=.55, width=.0011, clump=.45, wild=.18, hide=()):
        """Strands planted on a part. L and keep may be functions of position. hide lists garments that cover it."""
        o, v, t, f, bone = c.parts[name]; r = np.random.default_rng(zlib.crc32(f'{c.name}{name}'.encode())); T = v[t]; ar = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); i = r.choice(len(t), int(n), p=ar / ar.sum())
        a, b = r.random((2, len(i), 1)).astype(F); s = np.sqrt(a); p = T[i, 0] * (1 - s) + T[i, 1] * s * (1 - b) + T[i, 2] * s * b; ok = np.ones(len(p), bool)
        if keep: ok &= r.random(len(p)) < keep(p)
        for g in hide: ok &= g(p) > .006
        p = p[ok]; nm = grad(f, p); ln = (L(p) if callable(L) else np.full(len(p), L, F)) * r.uniform(.7, 1.15, len(p)); cb = comb(p) if callable(comb) else np.tile(A(*comb), (len(p), 1)); cb = cb - (cb * nm).sum(1, keepdims=True) * nm; cb /= np.linalg.norm(cb, axis=1, keepdims=True) + 1e-6
        d = nm * (1 - lay) + cb * lay + r.normal(0, wild, p.shape); d /= np.linalg.norm(d, axis=1, keepdims=True); k = 5; s = np.linspace(0, 1, k, dtype=F)[None, :, None]; curl = cb * .45 - A(0, 0, .12)
        P = p[:, None] - nm[:, None] * .002 + ln[:, None, None] * (d[:, None] * s + curl[:, None] * s ** 2 * .5)
        g = r.choice(len(p), max(1, len(p) // 26), replace=False); _, j = cKDTree(p[g]).query(p); P += (P[g][j] - P) * (s ** 1.6) * clump * r.uniform(.4, 1, (len(p), 1, 1))
        h = bpy.data.hair_curves.new(f'{c.name}_{name}_fur'); h.add_curves([k] * len(p)); h.position_data.foreach_set('vector', P.astype(F).ravel()); w = width * r.uniform(.7, 1.2, len(p))[:, None] * (1 - s[0, :, 0] ** 1.5 * .85)
        q = h.attributes.get('radius') or h.attributes.new('radius', 'FLOAT', 'POINT'); q.data.foreach_set('value', w.astype(F).ravel()); q = h.attributes.new('col', 'FLOAT_COLOR', 'CURVE'); cc = np.clip(col(p) * r.uniform(.82, 1.12, (len(p), 1)), .004, .93); q.data.foreach_set('color', np.hstack([cc, np.ones((len(p), 1))]).astype(F).ravel())
        h.materials.append(fur_mat()); ob = bpy.data.objects.new(h.name, h); c.tie(ob, bone); c.drive(ob, 'hide_render', '1 - fur', 'fur'); c.drive(ob, 'hide_viewport', '1 - fur', 'fur'); return ob
    def eyes(c, spots, R, lid, lashes=0, low=-27, bone='head'):
        """Eyeballs turn with look_x and look_z. Lids turn with blink."""
        for s, at in zip('RL', spots):
            def ball(n, m, r, half=False):
                bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=48, radius=r); o = bpy.context.object; o.name = f'{c.name}_{n}{s}'; bpy.context.scene.collection.objects.unlink(o)
                if half:
                    import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.delete(b, geom=[x for x in b.verts if x.co.z < -1e-5], context='VERTS'); b.to_mesh(o.data); b.free(); q = o.modifiers.new('t', 'SOLIDIFY'); q.thickness = r * .07; q.offset = 1
                o.data.polygons.foreach_set('use_smooth', np.ones(len(o.data.polygons), bool)); o.data.materials.append(m); o.location = at; c.tie(o, bone); return o
            e = ball('eye', eye_mat(c.name + '_eye', c.eye), R); c.drive(e, 'rotation_euler', 'look_x * 0.5', 'look_x', i=2); c.drive(e, 'rotation_euler', '-look_z * 0.4', 'look_z', i=0)
            u = ball('lidU', lid, R * 1.035, True); c.drive(u, 'rotation_euler', f'{np.radians(-30 + low)} * (1 - blink) + blink * 0.5 - max(brow, 0) * (1 - blink) * 0.2 - min(brow, 0) * (1 - blink) * 0.35', 'blink', 'brow', i=0)
            d = ball('lidD', lid, R * 1.03, True); d.rotation_euler = (0, 0, 0); c.drive(d, 'rotation_euler', f'{np.radians(232)} - blink * 0.5', 'blink', i=0)
            if lashes:
                S = 1 if s == 'L' else -1; fs = []
                for q in np.linspace(.15, 1.05, lashes): a = A(np.sin(q) * S, -np.cos(q), 0) * R * 1.07; fs.append(tube([a, a * 1.16 + A(0, 0, R * .10), a * 1.30 + A(0, 0, R * .32)], [R * .035, R * .03, R * .008], 6))
                v, t = mesh_of(U(0, *fs), (-R * 1.6,) * 3, (R * 1.6,) * 3, R * .03); me = bpy.data.meshes.new('lash'); me.from_pydata(v.tolist(), [], t.tolist()); me.materials.append(mat('Lash', '#1A1015', .5)); o = bpy.data.objects.new(f'{c.name}_lash{s}', me); o.location = at; c.tie(o, bone); c.drive(o, 'rotation_euler', f'{np.radians(-30 + low)} * (1 - blink) + blink * 0.5 - max(brow, 0) * (1 - blink) * 0.2 - min(brow, 0) * (1 - blink) * 0.35', 'blink', 'brow', i=0)
    def mouths(c, H, at, w, inside='#5B1420', teeth=2, gap=0, build=None, res=.006):
        """Four real mouths, cut into the head. The rig's mouth value picks one. Returns the fields."""
        x, z = at; y = front(H, x, z); lm, tm, wm = mat('Mouth', inside, .35, sss=.2), mat('Tongue', '#D9606A', .3, sss=.3, coat=.4), mat('Teeth', '#FFFBEF', .18, sss=.1, coat=.5)
        arc = lambda bend, k=1: [on(H, x + w * k * u, z + bend * w * (u * u - .35)) for u in np.linspace(-1, 1, 7)]
        cuts = [tube(arc(.42), [.002, .006, .007, .007, .007, .006, .002], 24), meet(ell((x, y + .01, z + w * .22), (w * .92, w * .9, w * .95)), below(z + w * .22), k=.02), tube(arc(-.40, .7), [.002, .006, .007, .007, .007, .006, .002], 24), ell((x, y + .01, z - w * .1), (w * .30, w * .6, w * .36))]
        for i, k in enumerate(cuts):
            o = build(f'head{i}', cut(H, k, k=.012)); c.drive(o, 'hide_render', f'mouth != {i}', 'mouth'); c.drive(o, 'hide_viewport', f'mouth != {i}', 'mouth')
            extra = [('lining', lambda p, k=k: np.maximum(np.maximum(k(p) - .001, -k(p) - .012), H(p) + .003), lm)] if i in (1, 3) else [('lip', lambda p, k=k: np.maximum(k(p), H(p) + .003), lm)]
            if i == 1:
                extra += [('tongue', meet(ell((x, y + w * .62, z - w * .36), (w * .52, w * .55, w * .26)), k, grow(H, -.004)), tm)]
                if teeth: extra += [('teeth', meet(U(0, *[ell((x + s * (w * .17 + gap), y + w * .12, z + w * .16), (w * .16, w * .10, w * .26)) for s in (-1, 1)]), grow(H, -.002)), wm)]
            for n, f, m in extra: b = w * 1.5; q = c.solid(f'{n}{i}', f, (x - b, y - .06, z - b), (x + b, y + w * 1.4, z + b), 'head', m, res * .7); c.drive(q, 'hide_render', f'mouth != {i}', 'mouth'); c.drive(q, 'hide_viewport', f'mouth != {i}', 'mouth')
        return U(0, *[grow(k, .008) for k in cuts])
    def brows(c, H, x, z, w, colour, thick=.012, slope=.15, out=.01):
        for s, S in (('R', -1), ('L', 1)):
            P = [on(H, S * (x + w * u), z + w * (.28 * (1 - u * u) - slope * u), out) for u in (-1, -.3, .4, 1)]; m = np.mean(P, 0); o = c.solid('brow' + s, tube([np.array(q) - m for q in P], [thick * .8, thick, thick * .9, thick * .4], 12), (-w * 1.4,) * 3, (w * 1.4,) * 3, 'head', mat(c.name + '_brow', colour, .9, sheen=.5), .004); o.location = m; c.drive(o, 'rotation_euler', f'{S} * brow * 0.45', 'brow', i=1); c.drive(o, 'location', f'{m[2]} + abs(brow) * {w * .12}', 'brow', i=2)
def studio(look='AgX - Medium High Contrast', bg='#CDBBA4', res=(900, 1300), spp=48, scale=1.0, floor=True):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; k = s.cycles; k.samples = spp; k.use_denoising = True; k.denoiser = 'OPENIMAGEDENOISE'; k.use_adaptive_sampling = True; k.adaptive_threshold = .03; k.max_bounces = 6; k.transparent_max_bounces = 8; s.render.resolution_x, s.render.resolution_y = res; s.render.use_persistent_data = True
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = look; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; b = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = (*[float(v) for v in lin(bg)], 1); b.inputs[1].default_value = .38
    if floor:
        P = [(-9, -3)] ; a = np.linspace(0, np.pi / 2, 14); prof = [(-9, 0)] + [(3.0 + 1.6 * np.sin(q), 1.6 - 1.6 * np.cos(q)) for q in a] + [(4.6, 12)]; V = [(x * scale, y * scale, z * scale) for y, z in prof for x in (-14, 14)]; me = bpy.data.meshes.new('cyc'); me.from_pydata(V, [], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)]); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.materials.append(mat('Backdrop', bg, .9)); s.collection.objects.link(bpy.data.objects.new('cyc', me))
    for n, at, size, e, col in (('key', (-2.2, -3.0, 3.2), 1.5, 250, '#FFF1DE'), ('fill', (3.2, -2.4, 1.6), 2.6, 55, '#DCEBFF'), ('rimL', (-2.4, 2.2, 2.6), 1.2, 230, '#FFE2BA'), ('rimR', (2.4, 2.0, 2.4), 1.2, 230, '#BFD9FF')):
        l = bpy.data.lights.new(n, 'AREA'); l.size = size * scale; l.energy = e * scale ** 2; l.color = lin(col); o = bpy.data.objects.new(n, l); o.location = Vector(at) * scale; o.rotation_euler = (Vector((0, 0, .8)) * scale - o.location).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(o)
def camera(at, to, lens=70, fstop=0):
    s = bpy.context.scene; o = s.camera
    if not o: o = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(o); s.camera = o
    o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); o.data.lens = lens; o.data.dof.use_dof = bool(fstop)
    if fstop: o.data.dof.focus_distance = (Vector(to) - Vector(at)).length; o.data.dof.aperture_fstop = fstop
    return o
def shoot(path): bpy.context.scene.render.filepath = path; bpy.context.scene.render.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True)
# ---- acting. Each joint takes (forward, raise, twist) in degrees, the same way for left and right.
POSES = dict(rest={}, wave=dict(armR=(0, 105, 0), foreR=(35, 0, 0)), cheer=dict(armR=(0, 110, 0), armL=(0, 110, 0)), flex=dict(armR=(0, 62, 0), armL=(0, 62, 0), foreR=(105, 0, 25), foreL=(105, 0, 25)), shy=dict(armR=(38, 0, 12), armL=(38, 0, 12), foreR=(62, 0, 28), foreL=(62, 0, 28)), point=dict(armL=(35, 70, 0)), bell=dict(armR=(10, 100, 0), foreR=(30, 0, 0)), hip=dict(armL=(0, 25, 0), foreL=(-25, 0, 45)), present=dict(armR=(10, 40, 0), armL=(10, 40, 0), foreR=(25, 0, -15), foreL=(25, 0, -15)))
def set_pose(rig, pose, extra=None):
    p = dict(POSES[pose] if isinstance(pose, str) else pose); p.update(extra or {})
    for b in rig.pose.bones:
        f, r, t = p.get(b.name, (0, 0, 0)); S = 1 if b.name.endswith('L') else -1 if b.name.endswith('R') else 0
        W = Matrix.Rotation(np.radians(-S * t if S else t), 3, 'Z') @ Matrix.Rotation(np.radians(-S * r if S else r), 3, 'Y') @ Matrix.Rotation(np.radians(-f if S else f), 3, 'X')
        M = b.bone.matrix_local.to_3x3(); b.rotation_euler = (M.transposed() @ W @ M).to_euler('XYZ')
