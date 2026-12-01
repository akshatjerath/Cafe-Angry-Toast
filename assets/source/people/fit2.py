import bmesh, bpy, os, math, mathutils
S = os.path.dirname(os.path.abspath(__file__))
CONV, OUT = os.path.join(S, 'converted'), os.path.join(S, 'appfit')
os.makedirs(OUT, exist_ok=True)
NAMES = ['Male_Adult_17', 'Male_Adult_10', 'Female_Adult_08', 'Female_Adult_03', 'Male_Adult_08', 'Male_Adult_07', 'Female_Adult_05', 'Male_Child_01', 'Female_Child_01']
# app clip name -> (move file, source frames to keep, step)
CLIPS = {'walk_in_place': ('walk_neutral_01', None, 1), 'idle_standing': ('idle_neutral_01', 150, 3), 'seated_idle': ('sit_table_idle_neutral_01', 150, 3),
         'drink_peak': ('drink_drinking', None, 16)}
PEAK = {'m': 721, 'f': 177}  # the source frame with the cup at the mouth (a standing move: only the right arm is used)
SEATED_HIP = {'Female': 0.64, 'Male': 0.615}  # before the app's 0.92 scale; keeps hips and thighs on the 0.46 m seats
ROOT = 'Bip01 Pelvis'

def load(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=path)
    return [o for o in bpy.data.objects if o not in before]

def dress(objs, folder):
    images = {k: bpy.data.images.load(os.path.join(folder, f)) for k, f in (('body', 'body.jpg'), ('head', 'head.jpg'), ('opacity', 'opacity.png')) if os.path.exists(os.path.join(folder, f))}
    for o in [o for o in objs if o.type == 'MESH']:
        for m in o.data.materials:
            kind = next((k for k in ('opacity', 'head', 'body') if k in m.name.lower()), 'body')
            m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
            out = nt.nodes.new('ShaderNodeOutputMaterial'); bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); tex = nt.nodes.new('ShaderNodeTexImage')
            tex.image = images.get(kind, images['head']); bsdf.inputs['Roughness'].default_value = 0.8
            nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color']); nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
            if kind == 'opacity':
                nt.links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha']); m.blend_method = 'CLIP'

def world_pos(arm, bone):
    return arm.matrix_world @ arm.pose.bones[bone].head

# degrees: elbows drawn in towards the body (bench places are only 42 cm apart) and forearms raised (clear of the table)
TUCK = {'adult': float(os.environ.get('TUCK', 18)), 'child': float(os.environ.get('CTUCK', 10))}
LIFT = {'adult': float(os.environ.get('LIFT', 0)), 'child': float(os.environ.get('CLIFT', 14))}

def turn(arm, act, frame, name, axis, degrees):  # rotate one bone about a world axis, on every key of the action
    scene = bpy.context.scene
    arm.animation_data.action = act; scene.frame_set(frame); bpy.context.view_layer.update()
    pb = arm.pose.bones[name]
    basis = (arm.matrix_world @ pb.matrix).to_quaternion()
    delta = basis.inverted() @ mathutils.Quaternion(axis, math.radians(degrees)) @ basis
    path = f'pose.bones["{name}"].rotation_quaternion'
    curves = [act.fcurves.find(path, index=i) for i in range(4)]
    for k in range(len(curves[0].keyframe_points)):
        q = mathutils.Quaternion([c.keyframe_points[k].co.y for c in curves]) @ delta
        for c, v in zip(curves, q):
            p = c.keyframe_points[k]; d = v - p.co.y; p.co.y = v; p.handle_left.y += d; p.handle_right.y += d
    for c in curves: c.update()
    arm.animation_data.action = None

def arms_in(arm, act, frame, prefix, size):
    for side in 'LR':
        elbow, hand, shoulder = f'{prefix} {side} Forearm', f'{prefix} {side} Hand', f'{prefix} {side} UpperArm'
        arm.animation_data.action = act; bpy.context.scene.frame_set(frame); bpy.context.view_layer.update()
        out = 1 if world_pos(arm, shoulder).x > 0 else -1  # which side of the body this arm is on
        turn(arm, act, frame, shoulder, (0, 1, 0), out * TUCK[size])    # swing the elbow towards the middle
        turn(arm, act, frame, elbow, (1, 0, 0), -LIFT[size])            # the person faces -Y: this raises the hand

def level_and_blend(arm, actions):
    seated, first = actions['seated_idle']
    bpy.context.scene.frame_set(first); arm.animation_data.action = seated; bpy.context.view_layer.update()
    root = arm.pose.bones[ROOT]
    lift = SEATED_HIP[CURRENT.split('_')[0]] - world_pos(arm, ROOT).z
    local = root.bone.matrix_local.to_3x3().inverted() @ (arm.matrix_world.to_3x3().inverted() @ mathutils.Vector((0, 0, lift)))
    path = f'pose.bones["{ROOT}"].location'
    for c in seated.fcurves:
        if c.data_path == path:
            for k in c.keyframe_points:
                for p in (k.co, k.handle_left, k.handle_right): p.y += local[c.array_index]
            c.update()
    arm.animation_data.action = None
    arms_in(arm, seated, first, ROOT.split()[0], 'child' if 'Child' in CURRENT else 'adult')
    def value(act, frame, data_path, size, default):
        out = list(default)
        for i in range(size):
            c = act.fcurves.find(data_path, index=i)
            if c: out[i] = c.evaluate(frame)
        return out
    idle, idle_first = actions['idle_standing']
    for clip, reverse in (('sit_down', False), ('stand_up', True)):
        act = bpy.data.actions.new(clip)
        frames = list(range(1, 32, 2))
        keys = {}
        for f in frames:
            t = (f - 1) / 30
            if reverse: t = 1 - t
            e = t * t * (3 - 2 * t)  # same easing as nav.ease, so the feet move with the hips
            for pb in arm.pose.bones:
                q = f'pose.bones["{pb.name}"].rotation_quaternion'
                a = mathutils.Quaternion(value(idle, idle_first, q, 4, (1, 0, 0, 0))).normalized()
                b = mathutils.Quaternion(value(seated, first, q, 4, (1, 0, 0, 0))).normalized()
                for i, v in enumerate(a.slerp(b, e)): keys.setdefault((q, i), []).append((f, v))
            a, b = value(idle, idle_first, path, 3, (0, 0, 0)), value(seated, first, path, 3, (0, 0, 0))
            for i in range(3): keys.setdefault((path, i), []).append((f, a[i] + (b[i] - a[i]) * e))
        for (data_path, i), points in keys.items():
            c = act.fcurves.new(data_path, index=i)
            for f, v in points: c.keyframe_points.insert(f, v)
        actions[clip] = (act, 1)

def sip(arm, actions):
    """seated_drink: the seated pose, with the right arm eased up to the mouth, held, and eased back."""
    peak, _ = actions.pop('drink_peak')
    seated, first = actions['seated_idle']
    frame = PEAK[CURRENT[0].lower()]
    def quat(act, f, path):
        return mathutils.Quaternion([act.fcurves.find(path, index=i).evaluate(f) for i in range(4)]).normalized()
    act = bpy.data.actions.new('seated_drink')
    raised = {pb.name for pb in arm.pose.bones if any(pb.name.endswith(' R ' + part) for part in ('Clavicle', 'UpperArm', 'Forearm', 'Hand'))}
    keys = {}
    for f in range(1, 122, 4):
        t = (f - 1) / 120
        w = min(1, t / 0.3, (1 - t) / 0.3)
        w = w * w * (3 - 2 * w)
        for c in seated.fcurves:  # everything else keeps sitting
            if c.data_path.split('"')[1] not in raised or not c.data_path.endswith('rotation_quaternion'):
                keys.setdefault((c.data_path, c.array_index), []).append((f, c.evaluate(first + f - 1)))
        for name in raised:
            path = f'pose.bones["{name}"].rotation_quaternion'
            for i, v in enumerate(quat(seated, first + f - 1, path).slerp(quat(peak, frame, path), w)):
                keys.setdefault((path, i), []).append((f, v))
    for (data_path, i), points in keys.items():
        c = act.fcurves.new(data_path, index=i)
        for f, v in points: c.keyframe_points.insert(f, v)
    actions['seated_drink'] = (act, 1)

# his short hair is already painted on the head; the loose card over it reads as a black lid floating above
NO_CARDS = {'Male_Adult_08'}

def drop_cards(objs):
    for o in [o for o in objs if o.type == 'MESH']:
        slots = [i for i, m in enumerate(o.data.materials) if 'opacity' in m.name.lower()]
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in slots], context='FACES')
        bm.to_mesh(o.data); bm.free()

def fit(name):
    global CURRENT
    CURRENT = name
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene; scene.render.fps = 30
    objs = load(os.path.join(S, 'rocketbox', name, name + '.fbx'))
    arm = next(o for o in objs if o.type == 'ARMATURE')
    dress(objs, os.path.join(CONV, name))
    for o in objs: o.animation_data_clear()
    if name in NO_CARDS: drop_cards(objs)
    global ROOT
    prefix = arm.name.split('.')[0]  # adults are Bip01, children Bip02; the move files are all Bip01
    ROOT = prefix + ' Pelvis'
    theirs = lambda n: n.replace(prefix, 'Bip01', 1)
    bpy.context.view_layer.update()
    rest_height = world_pos(arm, ROOT).z - min((o.matrix_world @ v.co).z for o in objs if o.type == 'MESH' for v in o.data.vertices)
    actions = {}
    for clip, (move, keep, step) in CLIPS.items():
        extra = load(os.path.join(S, 'anims', name[0].lower() + '_' + move + '.fbx'))
        src = next(o for o in extra if o.type == 'ARMATURE')
        first, last = (int(v) for v in src.animation_data.action.frame_range)
        if keep: last = min(last, first + keep)
        frames = list(range(first, last + 1, step))
        if frames[-1] != last: frames.append(last)
        # the move's pelvis height, scaled to this person; its travel is dropped because the app moves people itself
        ratio = rest_height / 0.9
        anchor = bpy.data.objects.new('anchor', None); scene.collection.objects.link(anchor)
        for f in frames:
            scene.frame_set(f); bpy.context.view_layer.update()
            anchor.location = (0, 0, world_pos(src, 'Bip01 Pelvis').z * ratio); anchor.keyframe_insert('location', frame=f)
        for pb in arm.pose.bones:
            if theirs(pb.name) in src.pose.bones:
                c = pb.constraints.new('COPY_ROTATION'); c.target = src; c.subtarget = theirs(pb.name)
        c = arm.pose.bones[ROOT].constraints.new('COPY_LOCATION'); c.target = anchor
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True)
        bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.select_all(action='SELECT')
        arm.animation_data_create(); arm.animation_data.action = None
        bpy.ops.nla.bake(frame_start=first, frame_end=last, step=step, only_selected=True, visual_keying=True, clear_constraints=True, bake_types={'POSE'})
        bpy.ops.object.mode_set(mode='OBJECT')
        act = arm.animation_data.action; act.name = clip
        for curve in [c for c in act.fcurves if c.data_path.endswith('location') and ROOT not in c.data_path or c.data_path.endswith('scale')]:
            act.fcurves.remove(curve)  # only the pelvis may translate: this keeps each person's own proportions
        actions[clip] = (act, first)
        arm.animation_data.action = None
        for o in extra + [anchor]: bpy.data.objects.remove(o)
    level_and_blend(arm, actions)
    sip(arm, actions)
    for clip, (act, first) in actions.items():
        track = arm.animation_data.nla_tracks.new(); track.name = clip
        track.strips.new(clip, first, act)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    glb = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=False, export_image_format='AUTO')
    return scene, objs, arm, actions, glb

for name in [n for n in NAMES if n in os.environ.get('ONLY', ' '.join(NAMES))]:
    *_, glb = fit(name)
    print(f'FIT {name} glb_kb={os.path.getsize(glb) // 1024}')
