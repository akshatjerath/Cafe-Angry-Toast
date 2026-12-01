import bpy, os, glob, math, mathutils
import numpy as np
S = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(S, 'converted')
NAMES = ['Male_Adult_17', 'Male_Adult_10', 'Female_Adult_08', 'Female_Adult_03', 'Male_Adult_08', 'Male_Adult_07', 'Female_Adult_05', 'Male_Child_01', 'Female_Child_01']
BLOND_IN_HEAD = {'Female_Child_01'}  # no hair cards: the hair is painted into the head texture

def chroma(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return 0.5 - 0.169 * r - 0.331 * g + 0.5 * b, 0.5 + 0.5 * r - 0.419 * g - 0.081 * b  # Cb, Cr

def smooth(x):  # 1 below 0, 0 above 1
    return np.clip(1 - x, 0, 1)

LIGHT, MID, DEEP = (0.88, 0.82, 0.77), (0.79, 0.71, 0.65), (0.67, 0.58, 0.52)
SHADE = {'Male_Adult_17': LIGHT, 'Male_Adult_10': MID, 'Female_Adult_08': LIGHT, 'Female_Adult_03': MID, 'Male_Adult_08': MID,
         'Male_Adult_07': DEEP, 'Female_Adult_05': LIGHT, 'Male_Child_01': MID, 'Female_Child_01': MID}
EYE_AT = {'Male_Adult_17': (0.1885, 0.284)}  # iris centre in the head texture; the others share one layout
IRIS = 0.021

def blur(m, r=5):  # box blur, so the colour change fades in and leaves no blotches
    for axis in (0, 1):
        m = sum(np.roll(m, k, axis) for k in range(-r, r + 1)) / (2 * r + 1)
    return m

def pixels(img):
    a = np.empty(img.size[0] * img.size[1] * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)

def load_scaled(path):
    img = bpy.data.images.load(path); img.scale(512, 512)
    return pixels(img)

def save(a, path, fmt):
    img = bpy.data.images.new(os.path.basename(path), 512, 512, alpha=True)
    img.pixels.foreach_set(a.ravel().astype(np.float32))
    img.filepath_raw = path; img.file_format = fmt; img.save()
    out = bpy.data.images.load(path); bpy.data.images.remove(img)
    return out

def textures(name, folder):
    d = os.path.join(S, 'rocketbox', name)
    src = {k: glob.glob(os.path.join(d, f'*_{k}_color.tga')) for k in ('body', 'head', 'opacity')}
    data = {k: load_scaled(v[0]) for k, v in src.items() if v}
    face = data['head']
    # this person's own skin colour: typical chroma of the clearly skin-toned pixels of the head texture
    cb, cr = chroma(face)
    likely = (cr > 0.54) & (cr < 0.66) & (cb > 0.36) & (cb < 0.49) & (face[..., 0] > 0.35)
    scb, scr = np.median(cb[likely]), np.median(cr[likely])
    out = {}
    for kind in ('body', 'head'):
        a = data[kind]
        cb, cr = chroma(a)
        tight, fade = (0.04, 0.03) if kind == 'head' else (0.03, 0.025)  # clothes share the body texture, so be stricter there
        near = blur(smooth((np.hypot(cb - scb, cr - scr) - tight) / fade) * np.clip((a[..., 0] - 0.12) / 0.12, 0, 1))
        warm = a[..., :3] * np.array(SHADE[name], dtype=np.float32)
        a[..., :3] = a[..., :3] + (warm - a[..., :3]) * near[..., None]
        if kind == 'head' and name in BLOND_IN_HEAD:
            blond = blur(np.clip((scr - cr) / 0.01, 0, 1) * np.clip((a[..., 0] - a[..., 2] - 0.03) / 0.06, 0, 1), 3) * (np.arange(512)[:, None] > 0.3 * 512)  # not the eyeball patch low in the texture
            dark = a[..., :3] * np.array([0.24, 0.20, 0.18], dtype=np.float32)
            a[..., :3] = a[..., :3] + (dark - a[..., :3]) * blond[..., None]
            # image rows counted from the top, as seen in the texture
            row, col = np.mgrid[0:512, 0:512]; row = 511 - row
            tails = ((row > 395) & (col > 285)) | ((row > 355) & (col > 350))  # the two ponytails sit low in the texture
            a[..., :3] = np.where(tails[..., None], a[..., :3] * np.array([0.26, 0.21, 0.19], dtype=np.float32), a[..., :3])
            # patchy fringe over the forehead: cover it with hair copied from further left, with a soft rounded hairline
            line = 100 + 40 * ((col - 258) / 80.0) ** 2
            fringe = blur((np.clip((line - row) / 8, 0, 1) * (np.abs(col - 258) < 80)).astype(np.float32), 4)[..., None]
            a[..., :3] = a[..., :3] * (1 - fringe) + np.roll(a[..., :3], 135, axis=1) * fringe
        if kind == 'head':  # dark brown iris
            u, v = EYE_AT.get(name, (0.2630, 0.068))
            y, x = np.mgrid[0:512, 0:512] / 511.0
            iris = np.clip((IRIS - np.hypot(x - u, y - v)) / 0.004, 0, 1)[..., None]
            a[..., :3] = a[..., :3] * (1 - iris) + a[..., :3] * np.array([0.42, 0.24, 0.14], dtype=np.float32) * iris
        out[kind] = save(a, os.path.join(folder, kind + '.jpg'), 'JPEG')
    if 'opacity' in data:  # hair cards: near-black with the strand detail kept
        a = data['opacity']
        lum = a[..., :3].mean(axis=2, keepdims=True)
        a[..., :3] = np.clip(lum * np.array([0.26, 0.21, 0.19], dtype=np.float32), 0, 1)
        out['opacity'] = save(a, os.path.join(folder, 'opacity.png'), 'PNG')
    return out

def load(op, **kw):
    before = set(bpy.data.objects)
    op(**kw)
    return [o for o in bpy.data.objects if o not in before]

def bounds(objs):
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ mathutils.Vector(c) for o in objs if o.type == 'MESH' for c in o.bound_box]
    return [min(p[i] for p in pts) for i in range(3)], [max(p[i] for p in pts) for i in range(3)]

def dress(objs, images):
    for o in [o for o in objs if o.type == 'MESH']:
        for m in o.data.materials:
            kind = next((k for k in ('opacity', 'head', 'body') if k in m.name.lower()), 'body')
            m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
            out = nt.nodes.new('ShaderNodeOutputMaterial'); bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); tex = nt.nodes.new('ShaderNodeTexImage')
            tex.image = images.get(kind, images['head']); bsdf.inputs['Roughness'].default_value = 0.8
            nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color']); nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
            if kind == 'opacity':
                nt.links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha']); m.blend_method = 'CLIP'

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
for i, name in enumerate(NAMES):
    folder = os.path.join(OUT, name); os.makedirs(folder, exist_ok=True)
    objs = load(bpy.ops.import_scene.fbx, filepath=os.path.join(S, 'rocketbox', name, name + '.fbx'))
    dress(objs, textures(name, folder))
    for o in objs: o.animation_data_clear()
    tris = 0
    for o in [o for o in objs if o.type == 'MESH']:
        o.data.calc_loop_triangles(); tris += len(o.data.loop_triangles)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    glb = os.path.join(folder, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', export_animations=False, export_image_format='AUTO', use_selection=True)
    lo, hi = bounds(objs)
    move = mathutils.Vector((i * 1.05 - (lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))
    for o in [o for o in objs if o.parent not in objs]: o.matrix_world = mathutils.Matrix.Translation(move) @ o.matrix_world
    print(f'PERSON {name} tris={tris} height={hi[2] - lo[2]:.2f} glb_kb={os.path.getsize(glb) // 1024}')

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam
cam.data.type = 'ORTHO'; cam.rotation_euler = (math.radians(90), 0, 0)
for energy, rot in ((2.2, (50, 0, -30)), (1.0, (60, 0, 50))):
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); scene.collection.objects.link(sun)
    sun.data.energy = energy; sun.rotation_euler = [math.radians(a) for a in rot]
world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.6, 0.6, 0.62, 1)
scene.render.engine = 'BLENDER_EEVEE'; scene.view_settings.view_transform = 'Standard'

def shot(file, x, z, scale, w, h):
    cam.location = (x, -6, z); cam.data.ortho_scale = scale
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.filepath = os.path.join(OUT, file)
    bpy.ops.render.render(write_still=True)

shot('crowd.png', 4.2, 0.95, 10.0, 2000, 440)
heads = os.path.join(OUT, 'head_{}.png')
for i, name in enumerate(NAMES):  # each face close up
    mine = [o for o in scene.objects if o.type == 'MESH' and abs((sum((o.matrix_world @ mathutils.Vector(c) for c in o.bound_box), mathutils.Vector()) / 8).x - i * 1.05) < 0.5]
    top = bounds(mine)[1][2]
    shot(f'head_{i}.png', i * 1.05, top - 0.17, 0.42, 300, 300)
