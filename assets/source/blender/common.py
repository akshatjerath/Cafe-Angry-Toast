"""Shared helpers. All coordinates are given in glTF axes (x right, y up, z towards street)."""
import bpy, bmesh, math, os
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
HIGH = False
_mats = {}


def B(x, y, z):  # glTF -> Blender
    return Vector((x, -z, y))


def reset(high):
    global HIGH
    HIGH = high
    _mats.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)


def seg(low, high):
    return high if HIGH else low


def srgb(hexcode):
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    h = hexcode.lstrip('#')
    return tuple(lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))


def blended(m):  # Blender 4.2 renamed the setting
    if hasattr(m, 'surface_render_method'):
        m.surface_render_method = 'BLENDED'
    else:
        m.blend_method = 'BLEND'


def mat(name, color='#888888', rough=0.7, metal=0.0, tex=None, alpha=1.0, emit=None, clip=False):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new('mat_' + name)
    m.use_nodes = True
    n = m.node_tree.nodes
    bsdf = n['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*srgb(color), 1)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if tex:
        node = n.new('ShaderNodeTexImage')
        image = bpy.data.images.load(os.path.join(HERE, 'textures', tex + '.png'))
        limit = seg(512, 1024)
        if max(image.size) > limit:
            k = limit / max(image.size)
            image.scale(int(image.size[0] * k), int(image.size[1] * k))
        image.pack()
        node.image = image
        m.node_tree.links.new(node.outputs['Color'], bsdf.inputs['Base Color'])
        if clip:
            m.node_tree.links.new(node.outputs['Alpha'], bsdf.inputs['Alpha'])
            blended(m)
        if emit:
            m.node_tree.links.new(node.outputs['Color'], bsdf.inputs['Emission Color'])
    if emit:
        bsdf.inputs['Emission Strength'].default_value = emit
        if not tex:
            bsdf.inputs['Emission Color'].default_value = (*srgb(color), 1)
    if alpha < 1:
        bsdf.inputs['Alpha'].default_value = alpha
        blended(m)
    m.use_backface_culling = False
    _mats[name] = m
    return m


def obj(name, bm, material, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material)
    for p in me.polygons:
        p.use_smooth = smooth
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def box(name, size, at, material, bevel=0.006, uv=None):
    """size = (x, y, z) in glTF axes, at = centre. uv = metres per texture repeat."""
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(sx, sz, sy), verts=bm.verts)
    b = min(bevel, min(sx, sy, sz) * 0.4)
    if b > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg(1, 2), affect='EDGES', profile=0.5)
    bmesh.ops.translate(bm, vec=B(*at), verts=bm.verts)
    if uv:
        project(bm, uv)
    return obj(name, bm, material, smooth=False)


def project(bm, metres):
    layer = bm.loops.layers.uv.verify()
    bm.normal_update()
    for f in bm.faces:
        n = f.normal
        axis = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            c = l.vert.co
            u, v = (c.y, c.z) if axis == 0 else (c.x, c.z) if axis == 1 else (c.x, c.y)
            l[layer].uv = (u / metres, v / metres)


def panel(name, w, h, at, facing, material):
    """A flat picture of size w x h, centre `at`, facing '+x', '-x', '+z' or '-z' (glTF)."""
    n = {'+x': (1, 0, 0), '-x': (-1, 0, 0), '+z': (0, 0, 1), '-z': (0, 0, -1)}[facing]
    right = Vector((n[2], 0, -n[0]))  # viewer's right
    c = Vector(at)
    corners = [c - right * w / 2 - Vector((0, h / 2, 0)), c + right * w / 2 - Vector((0, h / 2, 0)),
               c + right * w / 2 + Vector((0, h / 2, 0)), c - right * w / 2 + Vector((0, h / 2, 0))]
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new(B(*p)) for p in corners])
    layer = bm.loops.layers.uv.verify()
    for l, uv in zip(face.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        l[layer].uv = uv
    return obj(name, bm, material)


def rod(name, a, b, r, material, r2=None, sides=None):
    a, b = B(*a), B(*b)
    d = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides or seg(8, 14), radius1=r, radius2=r if r2 is None else r2, depth=d.length)
    m = Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    o = obj(name, bm, material)
    for p in o.data.polygons:
        p.use_smooth = len(p.vertices) == 4
    return o


def tube(name, points, r, material):
    for i in range(len(points) - 1):
        rod(f'{name}_{i}', points[i], points[i + 1], r, material, sides=seg(6, 10))
        if i:
            ball(f'{name}_j{i}', points[i], r, material, detail=(6, 4))


def ball(name, at, r, material, scale=(1, 1, 1), detail=None):
    u, v = detail or seg((8, 6), (16, 10))
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    bmesh.ops.scale(bm, vec=(scale[0], scale[2], scale[1]), verts=bm.verts)
    bmesh.ops.translate(bm, vec=B(*at), verts=bm.verts)
    return obj(name, bm, material, smooth=True)


def join(name, objects):
    objects = [o for o in objects if o]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name
    return o


def save(path, animations=False):
    """Writes the editable .blend and the GLB for the current scene."""
    blend = os.path.join(HERE, 'blend', os.path.basename(path).replace('.glb', '.blend'))
    os.makedirs(os.path.dirname(blend), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
    target = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(target), exist_ok=True)
    kw = dict(filepath=target, export_format='GLB', export_apply=not animations, export_yup=True,
              export_cameras=False, export_lights=False, export_animations=animations)
    if animations:
        kw.update(export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_optimize_animation_size=True)
    bpy.ops.export_scene.gltf(**kw)
