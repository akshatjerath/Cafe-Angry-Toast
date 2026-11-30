"""Skinned, animated guest and staff. Origin between the feet, facing +z (glTF), about 1.70 m."""
import math, bmesh, bpy
from mathutils import Matrix, Vector, Quaternion
from common import *

HIP, KNEE, ANKLE = 0.93, 0.50, 0.07
THIGH, SHIN = HIP - KNEE, KNEE - ANKLE
SHOULDER_X, SHOULDER_Y, ELBOW_Y, WRIST_Y = 0.150, 1.43, 1.155, 0.90
SEATED_HIP, STRIDE, FPS = 0.53, 1.2, 30

BONES = [  # name, parent, head (x, y, z)
    ('joint_root', None, (0, 0, 0)), ('joint_pelvis', 'joint_root', (0, HIP, 0)),
    ('joint_torso', 'joint_pelvis', (0, 1.09, 0)), ('joint_neck', 'joint_torso', (0, 1.47, 0)),
    ('joint_head', 'joint_neck', (0, 1.52, 0)),
]
for s, k in (('L', 1), ('R', -1)):
    BONES += [(f'joint_shoulder_{s}', 'joint_torso', (k * SHOULDER_X, SHOULDER_Y, 0)),
              (f'joint_elbow_{s}', f'joint_shoulder_{s}', (k * 0.164, ELBOW_Y, 0)),
              (f'joint_hand_{s}', f'joint_elbow_{s}', (k * 0.168, WRIST_Y, 0)),
              (f'joint_hip_{s}', 'joint_pelvis', (k * 0.082, HIP, 0)),
              (f'joint_knee_{s}', f'joint_hip_{s}', (k * 0.082, KNEE, 0)),
              (f'joint_foot_{s}', f'joint_knee_{s}', (k * 0.082, ANKLE, 0))]


def loft(name, rings, material, sides, parts):
    """rings: (centre, rx, rz, {bone: weight}). A closed smooth tube along the rings."""
    bm = bmesh.new()
    loops, weights = [], []
    for c, rx, rz, w in rings:
        loop = []
        for i in range(sides):
            a = 2 * math.pi * i / sides
            loop.append(bm.verts.new(B(c[0] + rx * math.cos(a), c[1], c[2] + rz * math.sin(a))))
            weights.append(w)
        loops.append(loop)
    for a, b in zip(loops, loops[1:]):
        for i in range(sides):
            bm.faces.new((a[i], a[(i + 1) % sides], b[(i + 1) % sides], b[i]))
    bm.faces.new(list(reversed(loops[0])))
    bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj(name, bm, material, smooth=True)
    for index, w in enumerate(weights):
        for bone, value in w.items():
            (o.vertex_groups.get(bone) or o.vertex_groups.new(name=bone)).add([index], value, 'REPLACE')
    parts.append(o)
    return o


def rigid(o, bone, parts):
    o.vertex_groups.new(name=bone).add(range(len(o.data.vertices)), 1.0, 'REPLACE')
    parts.append(o)
    return o


def body(staff):
    skin = mat('skin', '#a8704c', 0.6)
    shirt = mat('shirt', '#c4552d' if staff else '#4d6d84', 0.8)
    pants = mat('trousers', '#2b2d33' if staff else '#35405a', 0.85)
    shoe = mat('shoes', '#26211f', 0.5)
    sole = mat('soles', '#4a4440', 0.7)
    hair = mat('hair', '#1d1310', 0.75)
    eye = mat('eyes', '#1a120e', 0.3)
    lip = mat('lips', '#80483a', 0.55)
    n, parts = seg(8, 16), []
    P, T, NK, H = 'joint_pelvis', 'joint_torso', 'joint_neck', 'joint_head'

    loft('hips', [((0, 0.86, 0), 0.105, 0.075, {P: 1}), ((0, 0.92, -0.005), 0.146, 0.097, {P: 1}),
                  ((0, 0.99, -0.004), 0.130, 0.090, {P: 1}), ((0, 1.06, 0), 0.113, 0.080, {P: .6, T: .4})], pants, n, parts)
    loft('torso', [((0, 1.02, 0), 0.122, 0.087, {P: .8, T: .2}), ((0, 1.09, 0.002), 0.114, 0.082, {P: .4, T: .6}),
                   ((0, 1.19, 0.006), 0.124, 0.088, {T: 1}), ((0, 1.29, 0.012), 0.143, 0.100, {T: 1}),
                   ((0, 1.37, 0.008), 0.158, 0.097, {T: 1}), ((0, 1.43, 0), 0.166, 0.076, {T: 1}),
                   ((0, 1.465, -0.004), 0.112, 0.060, {T: 1}), ((0, 1.485, -0.004), 0.052, 0.050, {T: .6, NK: .4})], shirt, n, parts)
    loft('neck', [((0, 1.465, -0.004), 0.046, 0.046, {T: .5, NK: .5}), ((0, 1.51, 0), 0.040, 0.042, {NK: 1}),
                  ((0, 1.555, 0.004), 0.043, 0.045, {NK: .3, H: .7})], skin, n, parts)
    # head: a loft gives a jaw and brow instead of a ball
    loft('head', [((0, 1.505, 0.040), 0.022, 0.026, {H: 1}), ((0, 1.525, 0.022), 0.052, 0.062, {H: 1}),
                  ((0, 1.560, 0.012), 0.071, 0.082, {H: 1}), ((0, 1.600, 0.006), 0.079, 0.092, {H: 1}),
                  ((0, 1.640, 0.002), 0.080, 0.093, {H: 1}), ((0, 1.668, 0), 0.066, 0.080, {H: 1}),
                  ((0, 1.682, 0), 0.036, 0.046, {H: 1})], skin, n, parts)
    loft('hair_cap', [((0, 1.615, -0.036), 0.080, 0.068, {H: 1}), ((0, 1.650, -0.012), 0.088, 0.096, {H: 1}),
                      ((0, 1.668, -0.006), 0.075, 0.090, {H: 1}), ((0, 1.689, -0.006), 0.044, 0.056, {H: 1}),
                      ((0, 1.697, -0.008), 0.012, 0.016, {H: 1})], hair, n, parts)
    rigid(ball('hair_back', (0, 1.605, -0.05), 0.07, hair, scale=(1.08, 1.05, 0.8)), H, parts)
    if staff:  # tied hair and braid, as in the counter photos
        loft('braid', [((0, 1.60, -0.10), 0.030, 0.030, {H: 1}), ((0, 1.50, -0.118), 0.026, 0.024, {H: .5, T: .5}),
                       ((0, 1.38, -0.118), 0.020, 0.018, {T: 1}), ((0, 1.30, -0.112), 0.010, 0.010, {T: 1})], hair, seg(5, 10), parts)
    rigid(ball('nose', (0, 1.580, 0.092), 0.009, skin, scale=(0.95, 1.55, 0.95)), H, parts)
    rigid(ball('mouth', (0, 1.545, 0.087), 0.010, lip, scale=(1.7, 0.35, 0.5)), H, parts)
    for k in (-1, 1):
        rigid(ball('eye', (k * 0.027, 1.607, 0.090), 0.0075, eye, detail=seg((5, 4), (8, 6))), H, parts)
        rigid(ball('brow', (k * 0.028, 1.627, 0.089), 0.012, hair, scale=(1.4, 0.3, 0.5), detail=seg((5, 4), (8, 6))), H, parts)
        rigid(ball('ear', (k * 0.080, 1.598, 0), 0.018, skin, scale=(0.5, 1.25, 0.85)), H, parts)

    for s, k in (('L', 1), ('R', -1)):
        S, E, Hn = f'joint_shoulder_{s}', f'joint_elbow_{s}', f'joint_hand_{s}'
        HP, KN, FT = f'joint_hip_{s}', f'joint_knee_{s}', f'joint_foot_{s}'
        # sleeve to mid upper arm, then bare arm
        loft('sleeve', [((k * 0.130, 1.455, 0), 0.026, 0.034, {T: .7, S: .3}), ((k * 0.150, 1.425, 0), 0.036, 0.042, {T: .2, S: .8}),
                        ((k * 0.156, 1.35, 0), 0.036, 0.039, {S: 1}), ((k * 0.160, 1.27, 0), 0.033, 0.035, {S: 1})], shirt, n, parts)
        loft('arm', [((k * 0.159, 1.29, 0), 0.029, 0.031, {S: 1}), ((k * 0.163, 1.20, 0), 0.028, 0.029, {S: .85, E: .15}),
                     ((k * 0.164, ELBOW_Y, -0.002), 0.027, 0.028, {S: .5, E: .5}), ((k * 0.165, 1.11, 0), 0.029, 0.029, {S: .12, E: .88}),
                     ((k * 0.167, 1.00, 0), 0.024, 0.025, {E: 1}), ((k * 0.168, WRIST_Y, 0), 0.017, 0.021, {E: .5, Hn: .5})], skin, n, parts)
        loft('hand', [((k * 0.168, 0.905, 0), 0.015, 0.022, {Hn: 1}), ((k * 0.168, 0.865, 0.004), 0.017, 0.032, {Hn: 1}),
                      ((k * 0.167, 0.825, 0.006), 0.014, 0.029, {Hn: 1}), ((k * 0.166, 0.795, 0.008), 0.009, 0.020, {Hn: 1})], skin, seg(6, 12), parts)
        loft('thumb', [((k * 0.160, 0.885, 0.020), 0.011, 0.011, {Hn: 1}), ((k * 0.152, 0.855, 0.040), 0.009, 0.009, {Hn: 1}),
                       ((k * 0.150, 0.835, 0.046), 0.006, 0.006, {Hn: 1})], skin, seg(5, 8), parts)
        x = k * 0.082
        loft('leg', [((x * 0.9, 0.975, 0), 0.050, 0.068, {P: .7, HP: .3}), ((x, 0.89, 0), 0.062, 0.076, {P: .2, HP: .8}),
                     ((x, 0.76, 0.004), 0.064, 0.066, {HP: 1}), ((x, 0.58, 0.002), 0.050, 0.052, {HP: .85, KN: .15}),
                     ((x, KNEE, 0.004), 0.047, 0.050, {HP: .5, KN: .5}), ((x, 0.42, 0), 0.048, 0.052, {HP: .12, KN: .88}),
                     ((x, 0.30, -0.006), 0.045, 0.050, {KN: 1}), ((x, 0.13, 0), 0.033, 0.036, {KN: 1}),
                     ((x, 0.085, 0), 0.036, 0.040, {KN: .8, FT: .2})], pants, n, parts)
        rigid(box('sole', (0.092, 0.022, 0.205), (x, 0.011, 0.038), sole, bevel=0.010), FT, parts)
        rigid(box('shoe', (0.090, 0.044, 0.200), (x, 0.042, 0.035), shoe, bevel=0.020), FT, parts)
        rigid(ball('heel_cup', (x, 0.062, -0.005), 0.046, shoe, scale=(0.95, 0.72, 1.15)), FT, parts)
        rigid(ball('toe', (x, 0.040, 0.118), 0.044, shoe, scale=(1.0, 0.6, 1.1)), FT, parts)

    if staff:  # beige apron with red logo patch (photos 102045229, 103923764)
        apron = mat('apron', '#c9ad86', 0.9)
        # (height, half width, shirt or trouser surface as centre z, rx, rz, weights): cloth sits just outside that surface
        rows_in = [(1.37, 0.070, .008, .150, .097, {T: 1}), (1.29, 0.082, .012, .143, .100, {T: 1}),
                   (1.19, 0.095, .006, .124, .088, {T: 1}), (1.09, 0.108, .002, .114, .082, {P: .4, T: .6}),
                   (0.99, 0.118, -.004, .132, .092, {P: 1}), (0.92, 0.128, -.005, .142, .100, {P: 1}),
                   (0.84, 0.132, 0, .165, .100, 'thighs'), (0.74, 0.134, .004, .165, .092, 'thighs'),
                   (0.62, 0.132, .003, .160, .082, 'thighs')]
        front = lambda x, cz, rx, rz: cz + rz * math.sqrt(max(0.0, 1 - (x / rx) ** 2)) + 0.016
        bm, weights, rows = bmesh.new(), [], []
        cols = seg(7, 11)
        for y, half, cz, rx, rz, w in rows_in:
            row = []
            for i in range(cols):
                t = i / (cols - 1) * 2 - 1
                row.append(bm.verts.new(B(t * half, y, front(t * half, cz, rx, rz))))
                # each side of the skirt follows its own thigh, so the leg cannot swing through it
                weights.append(({'joint_hip_L': 1} if t > 0.2 else {'joint_hip_R': 1} if t < -0.2 else
                                {'joint_hip_L': 0.5, 'joint_hip_R': 0.5}) if w == 'thighs' else w)
            rows.append(row)
        for a, b in zip(rows, rows[1:]):
            for i in range(cols - 1):
                bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
        o = obj('apron', bm, apron, smooth=True)
        for i, w in enumerate(weights):
            for bone, v in w.items():
                (o.vertex_groups.get(bone) or o.vertex_groups.new(name=bone)).add([i], v, 'REPLACE')
        parts.append(o)
        rigid(panel('badge', 0.11, 0.055, (0, 1.23, front(0.055, .008, .134, .094) + 0.012), '+z', mat('badge', '#ffffff', 0.8, tex='logo_red')), T, parts)
        for k in (-1, 1):
            rigid(rod('strap', (k * 0.062, 1.37, front(0.062, .008, .150, .097)), (k * 0.045, 1.478, 0.052), 0.006, apron, sides=6), T, parts)
    return parts


def armature():
    data = bpy.data.armatures.new('rig')
    arm = bpy.data.objects.new('rig', data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for name, parent, head in BONES:
        b = data.edit_bones.new(name)
        b.head = B(*head)
        b.tail = B(head[0], head[1] + 0.05, head[2])  # every bone points up: easy, identical local axes
        if parent:
            b.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm


# ---- poses: angles are about the x axis; negative swings a hanging limb forwards ----
def leg_ik(hip_y, z, ankle_y):
    drop = hip_y - ankle_y
    d = min(math.hypot(z, drop), THIGH + SHIN - 1e-4)
    bend = math.acos(d / (THIGH + SHIN))
    aim = math.atan2(z, drop)
    return -(aim + bend), 2 * bend, aim - bend


def smooth(t):
    return t * t * (3 - 2 * t)


def pose_standing(t=0.0, breathe=0.0):
    p = {'hip_y': 0.928, 'torso': 0.012 * breathe, 'head': 0.0}
    for s in 'LR':
        p[s] = dict(zip(('hip', 'knee', 'foot'), leg_ik(0.928, 0.0, ANKLE)), shoulder=-0.02 - 0.015 * breathe, elbow=-0.12, hand=0.0)
    return p


def pose_walk(u):
    # low when both feet are down (leg reach), high as the body passes over a straight leg
    hip_y = 0.874 + 0.021 * (1 - math.cos(u * 4 * math.pi))
    p = {'hip_y': hip_y, 'torso': 0.05, 'head': -0.03}
    for i, s in enumerate('LR'):
        v = (u + 0.5 * i) % 1
        if v < 0.5:  # stance: foot slides back exactly as fast as the body travels
            z, y = STRIDE / 4 - v * STRIDE, ANKLE
        else:
            k = (v - 0.5) * 2
            z, y = -STRIDE / 4 + smooth(k) * STRIDE / 2, ANKLE + math.sin(k * math.pi) * 0.09
        hip, knee, foot = leg_ik(hip_y, z, y)
        swing = 0.35 * math.cos(v * 2 * math.pi)
        p[s] = {'hip': hip, 'knee': knee, 'foot': foot, 'shoulder': swing, 'elbow': -0.25 - 0.15 * max(0, -swing), 'hand': 0.0}
    return p


def pose_sit(k, breathe=0.0, look=0.0):
    k = smooth(k)
    hip_y = 0.928 + (SEATED_HIP - 0.928) * k
    p = {'hip_y': hip_y, 'torso': 0.012 * breathe * k + 0.25 * math.sin(math.pi * k), 'head': look}
    for s in 'LR':
        hip, knee, foot = leg_ik(hip_y, 0.43 * k, ANKLE)
        p[s] = {'hip': hip, 'knee': knee, 'foot': foot, 'shoulder': -0.02 - 0.34 * k, 'elbow': -0.12 - 1.25 * k, 'hand': 0.05 * k}
    return p


def pose_work(u):
    p = pose_standing()
    p['torso'], p['head'] = 0.12, 0.18
    for i, s in enumerate('LR'):
        w = math.sin(u * 2 * math.pi + i * math.pi)
        p[s].update(shoulder=-0.42 - 0.12 * w, elbow=-1.0 + 0.18 * w, hand=-0.1)
    return p


def key(arm, frame, p):
    def turn(name, angle):
        pb = arm.pose.bones[name]
        rest = pb.bone.matrix_local.to_quaternion()
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = rest.inverted() @ Quaternion((1, 0, 0), angle) @ rest
        pb.keyframe_insert('rotation_quaternion', frame=frame)

    pelvis = arm.pose.bones['joint_pelvis']
    pelvis.location = pelvis.bone.matrix_local.to_quaternion().inverted() @ Vector((0, 0, p['hip_y'] - HIP))
    pelvis.keyframe_insert('location', frame=frame)
    turn('joint_pelvis', 0)
    turn('joint_torso', p['torso'])
    turn('joint_neck', 0)
    turn('joint_head', p['head'])
    for s in 'LR':
        for part in ('hip', 'knee', 'foot', 'shoulder', 'elbow', 'hand'):
            turn(f'joint_{part}_{s}', p[s][part])


def clip(arm, name, seconds, pose_at):
    action = bpy.data.actions.new(name)
    arm.animation_data_create()
    arm.animation_data.action = action
    frames = round(seconds * FPS)
    for f in range(frames + 1):
        key(arm, f, pose_at(f / frames))
    arm.animation_data.action = None
    track = arm.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 0, action)
    track.mute = True


def character(staff):
    bpy.context.scene.render.fps = FPS  # default is 24, which would stretch every clip by 25%
    parts = body(staff)
    mesh = join('body_staff' if staff else 'body_guest', parts)
    arm = armature()
    arm.name = 'character_staff' if staff else 'character_guest'
    mesh.parent = arm
    mod = mesh.modifiers.new('rig', 'ARMATURE')
    mod.object = arm
    wave = lambda u: math.sin(u * 2 * math.pi)
    clip(arm, 'idle_standing', 3.0, lambda u: pose_standing(u, wave(u)))
    clip(arm, 'walk_in_place', 1.0, pose_walk)  # 1.2 m per second, same as the app's walking speed
    clip(arm, 'sit_down', 0.4, lambda u: pose_sit(u))
    clip(arm, 'seated_idle', 4.0, lambda u: pose_sit(1, wave(u), 0.05 * wave(u)))
    clip(arm, 'stand_up', 0.4, lambda u: pose_sit(1 - u))
    if staff:
        clip(arm, 'staff_work', 1.6, pose_work)
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix()
