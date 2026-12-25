"""Shot list in, moving shots out. One JSON file drives fast previs, final frames and guide passes.
  python3 previs.py ../shots/show-and-tell.json --out previs.mp4                      fast preview, no fur
  python3 previs.py shots.json --out final.mp4 --final                                 fur, full light
  python3 previs.py shots.json --out depth.mp4 --guide depth                           depth | normal | id
  python3 previs.py shots.json --still board.jpg                                       one frame per shot, as a board
  python3 previs.py shots.json --blend scene.blend                                     keyed scene, open it in Blender"""
import argparse, json, os, subprocess, sys, tempfile
from cast3d import *
from set3d import SETS, PROPS
HERE = os.path.dirname(os.path.abspath(__file__)); ease = lambda t: t * t * (3 - 2 * t)

def load(who, fur):
    path = f'{HERE}/../models/{who}.blend'
    if not os.path.exists(path): return CAST[who](1 if fur else .02).rig
    with bpy.data.libraries.load(path) as (src, dst): dst.collections = [n for n in src.collections if n.lower() == who]
    bpy.context.scene.collection.children.link(dst.collections[0]); return next(o for o in dst.collections[0].objects if o.type == 'ARMATURE')
def track(keys, t, name, default):                                          # value of one field at time t (0..1)
    K = [(k.get('t', 0), k[name]) for k in keys if name in k]
    if not K: return default
    if t <= K[0][0]: return K[0][1]
    for (a, x), (b, y) in zip(K, K[1:]):
        if t < b:
            if isinstance(x, (str, dict, bool)) or name == 'mouth': return x
            u = ease((t - a) / max(b - a, 1e-6)); return [p + (q - p) * u for p, q in zip(x, y)] if isinstance(x, list) else x + (y - x) * u
    return K[-1][1]
def posed(keys, t):                                                         # poses blend too, joint by joint
    K = [(k.get('t', 0), POSES[k['pose']] if isinstance(k['pose'], str) else k['pose']) for k in keys if 'pose' in k] or [(0, {})]; a = K[0]; b = K[-1]
    for p, q in zip(K, K[1:]):
        if t < q[0]: a, b = p, q; break
    else: a = b
    if t <= a[0]: b = a
    u = ease(min(1, max(0, (t - a[0]) / max(b[0] - a[0], 1e-6)))); return {j: [x + (y - x) * u for x, y in zip(a[1].get(j, (0, 0, 0)), b[1].get(j, (0, 0, 0)))] for j in set(a[1]) | set(b[1])}
def bake(J, rigs, props):
    s = bpy.context.scene; fps = J.get('fps', 24); s.render.fps = fps; f = 0; cam = camera((0, -8, 2), (0, 0, 1)); cuts = []; state = {}
    for sh in J['shots']:
        n = round(sh['sec'] * fps); cuts.append((f + 1, n, sh['name'])); m = s.timeline_markers.new(sh['name'], frame=f + 1)
        for i in range(n):
            t = i / max(1, n - 1); f += 1; T = f / fps; C = sh['camera']; camera(track(C, t, 'at', [0, -8, 2]), track(C, t, 'to', [0, 0, 1]), track(C, t, 'lens', 40), track(C, t, 'fstop', 0)); [cam.keyframe_insert(p, frame=f) for p in ('location', 'rotation_euler')]; cam.data.keyframe_insert('lens', frame=f); cam.data.dof.keyframe_insert('focus_distance', frame=f)
            for j, (who, rig) in enumerate(rigs.items()):
                base = {**J['cast'][who], **state.get(who, {})}; K = sh.get('act', {}).get(who, []); K = [{**{k: base[k] for k in ('at', 'turn') if k in base}, 't': 0}] + K if not K or 'at' not in K[0] or 'turn' not in K[0] else K
                at = track(K, t, 'at', [0, 0]); turn = track(K, t, 'turn', 0); up = track(K, t, 'up', 0); hop = track(K, t, 'hops', 0); sway = np.sin(T * 1.9 + j * 1.7)
                if hop: up += abs(np.sin(np.pi * hop * t)) * .30
                rig.location = (at[0], at[1], up); rig.rotation_euler = (0, 0, np.radians(turn)); P = posed(K, t); hd = track(K, t, 'head', [0, 0, 0]); P['head'] = (hd[0] + sway, hd[1] + sway * 1.2, hd[2]); P['body'] = (sway * .6, sway * .8, 0); P['earL'] = (0, 3 * np.sin(T * 1.9 + j * 1.7 - .8) + up * 40, 0); P['earR'] = (0, 3 * np.sin(T * 1.9 + j * 1.7 - .8), 0); P['tail'] = (0, 0, 9 * np.sin(T * 2.6 + j)); set_pose(rig, P)
                bl = max(track(K, t, 'blink', 0), max(0, 1 - abs(((T + j * .83) % 3.1) - .12) / .11)); lk = track(K, t, 'look', [0, 0]); mo = track(K, t, 'mouth', 0)
                if track(K, t, 'talk', False): mo = [1, 0, 3, 1, 1, 0, 3, 0][int(T * 9 + j) % 8]
                for k, v in dict(look_x=lk[0], look_z=lk[1], blink=bl, brow=track(K, t, 'brow', 0), mouth=mo).items(): rig[k] = int(v) if k == 'mouth' else float(v); rig.keyframe_insert(f'["{k}"]', frame=f)
                rig.keyframe_insert('location', frame=f); rig.keyframe_insert('rotation_euler', frame=f); [b.keyframe_insert('rotation_euler', frame=f) for b in rig.pose.bones]
                if i == n - 1: state[who] = dict(at=at, turn=turn)
            for name, o in props.items():
                K = sh.get('act', {}).get(name, [])
                if K: at = track(K, t, 'at', J['props'][name].get('at', [0, 0])); o.location = (at[0], at[1], track(K, t, 'up', 0)); o.rotation_euler = (0, 0, np.radians(track(K, t, 'turn', J['props'][name].get('turn', 0))))
                hide = track(K, t, 'hide', J['props'][name].get('hide', False)); [(setattr(c, 'hide_render', hide), c.keyframe_insert('hide_render', frame=f)) for c in o.children]; o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f)
    s.frame_start, s.frame_end = 1, f; return cuts
def guide(kind, rigs, near=1.5, far=11):
    """Flat, unlit guide colours for a video model: depth (near is white), camera-space normals, or one colour per character."""
    s = bpy.context.scene
    def flat(name, colour=None):
        m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.clear(); o = N.new('ShaderNodeOutputMaterial'); e = N.new('ShaderNodeEmission'); L.new(e.outputs[0], o.inputs[0])
        if colour is not None: e.inputs[0].default_value = (*colour, 1)
        elif kind == 'depth': c = N.new('ShaderNodeCameraData'); r = N.new('ShaderNodeMapRange'); r.inputs[1].default_value = near; r.inputs[2].default_value = far; r.inputs[3].default_value = 1; r.inputs[4].default_value = 0; L.new(c.outputs['View Z Depth'], r.inputs[0]); L.new(r.outputs[0], e.inputs[0])
        else:
            g = N.new('ShaderNodeNewGeometry'); v = N.new('ShaderNodeVectorTransform'); v.vector_type = 'NORMAL'; v.convert_from, v.convert_to = 'WORLD', 'CAMERA'; a = N.new('ShaderNodeVectorMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = (.5, .5, -.5); a.inputs[2].default_value = (.5,) * 3; L.new(g.outputs['Normal'], v.inputs[0]); L.new(v.outputs[0], a.inputs[0]); L.new(a.outputs[0], e.inputs[0])
        return m
    who = {r: q for r, q in zip(rigs.values(), ((1, 1, 1), (.1, .3, 1), (1, .4, 0), (0, .8, .2), (.6, 0, .9), (.9, 0, .1)))}; cache = {}
    for o in bpy.data.objects:
        if o.type in ('MESH', 'CURVES'):
            q = who.get(o.parent, (.12, .12, .12) if o.parent and o.parent.type == 'EMPTY' else (0, 0, 0)) if kind == 'id' else None; m = cache.setdefault(q, flat(f'g{len(cache)}', q))
            for sl in o.material_slots: sl.link = 'OBJECT'; sl.material = m
        elif o.type == 'LIGHT': o.hide_render = True
    s.world = None; s.view_settings.view_transform = 'Raw'; s.view_settings.look = 'None'; s.cycles.samples = 4; s.cycles.use_denoising = False; s.cycles.max_bounces = 0
def main():
    ap = argparse.ArgumentParser(); ap.add_argument('shots'); ap.add_argument('--out'); ap.add_argument('--still'); ap.add_argument('--blend'); ap.add_argument('--final', action='store_true'); ap.add_argument('--guide', choices=['depth', 'normal', 'id']); ap.add_argument('--engine', choices=['cycles', 'eevee'], default='cycles'); ap.add_argument('--gpu', action='store_true'); ap.add_argument('--scale', type=float); ap.add_argument('--spp', type=int); ap.add_argument('--step', type=int, default=1, help='render every nth frame'); ap.add_argument('--part', default='0/1', help='i/n, to split a render over several machines'); ap.add_argument('--frames', help='keep the PNG frames in this folder'); a = ap.parse_args()
    J = json.load(open(a.shots)); reset(); studio(floor=False); s = bpy.context.scene; [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.type in ('LIGHT', 'CAMERA')]; s.camera = None; SETS[J.get('set', 'stage')](); furry = a.final or bool(a.blend); rigs = {w: load(w, furry) for w in J['cast']}; props = {}
    for n, p in J.get('props', {}).items(): props[n] = PROPS[p.get('kind', n)](); props[n].location = (*p.get('at', [0, 0]), 0); props[n].rotation_euler = (0, 0, np.radians(p.get('turn', 0)))
    for r in rigs.values(): r['fur'] = 1 if furry else 0
    cuts = bake(J, rigs, props); W, H = J.get('size', [1280, 720]); k = a.scale or (1 if a.final or a.guide else .5); s.render.resolution_x, s.render.resolution_y = int(W * k / 2) * 2, int(H * k / 2) * 2; s.cycles.samples = a.spp or (32 if a.final else 6); s.cycles.max_bounces = 5 if a.final else 2; s.view_settings.exposure = J.get('exposure', 0)
    if a.engine == 'eevee': s.render.engine = 'BLENDER_EEVEE'
    if a.gpu:
        pr = bpy.context.preferences.addons['cycles'].preferences
        for t in ('OPTIX', 'CUDA', 'METAL', 'HIP', 'ONEAPI'):
            try: pr.compute_device_type = t; pr.get_devices(); [setattr(d, 'use', True) for d in pr.devices]; s.cycles.device = 'GPU'; break
            except TypeError: continue
    if a.guide: guide(a.guide, rigs, *J.get('depth', (1.5, 11)))
    if a.blend: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.blend), compress=True); print(a.blend)
    if a.still:
        from PIL import Image; ims = []
        for f, n, name in cuts: s.frame_set(f + int(n * next(q.get('board', .6) for q in J['shots'] if q['name'] == name))); p = f'{tempfile.gettempdir()}/board_{os.getpid()}.png'; shoot(p); ims.append(Image.open(p).convert('RGB').copy())
        c = min(3, len(ims)); w, h = ims[0].size; b = Image.new('RGB', (c * (w + 12) - 12, -(-len(ims) // c) * (h + 12) - 12), (246, 240, 228)); [b.paste(im, (i % c * (w + 12), i // c * (h + 12))) for i, im in enumerate(ims)]; b.save(a.still, quality=92); print(a.still)
    if a.out or a.frames:
        d = a.frames or tempfile.mkdtemp(); os.makedirs(d, exist_ok=True); i, n = map(int, a.part.split('/')); fr = list(range(s.frame_start, s.frame_end + 1, a.step))
        for f in fr[i::n]:
            p = f'{d}/{fr.index(f):05d}.png'
            if not os.path.exists(p): s.frame_set(f); shoot(p)
        if a.out: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(J.get('fps', 24) / a.step), '-i', f'{d}/%05d.png', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', str(J.get('fps', 24)), '-movflags', '+faststart', a.out], check=True); print(a.out)
if __name__ == '__main__': main()
