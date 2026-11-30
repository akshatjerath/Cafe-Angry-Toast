"""Furniture, equipment and room. Piece origin = footprint centre on the floor; room origin = room corner."""
import math
from common import *

SEAT, TABLE = 0.46, 0.74


def reds():
    return mat('upholstery_red', '#a8332c', 0.55), mat('frame_black', '#1f2022', 0.4, 0.7)


def steel():
    return mat('steel', '#c4c9cd', 0.32, 0.85, tex='steel')


def table_set():
    """Round brushed-steel pedestal table. Guests sit on the long bench: no chairs."""
    st = steel()
    rod('top', (0, TABLE - 0.03, 0), (0, TABLE, 0), 0.382, st, sides=seg(24, 40))
    rod('lip', (0, TABLE - 0.042, 0), (0, TABLE - 0.03, 0), 0.372, mat('steel_dark', '#8c9297', 0.35, 0.85), r2=0.382, sides=seg(24, 40))
    rod('column', (0, 0.03, 0), (0, TABLE - 0.04, 0), 0.035, st)
    rod('foot', (0, 0, 0), (0, 0.022, 0), 0.215, st, sides=seg(24, 48))
    rod('collar', (0, 0.022, 0), (0, 0.06, 0), 0.07, st, r2=0.036)
    join('table_set', list(bpy.context.scene.collection.all_objects))


def bench():
    """Long red-and-cream checked bench (layout drawing). Back against the -x wall."""
    check = mat('bench_check', '#ffffff', 0.6, tex='checker')
    dark = mat('bench_plinth', '#4a1b19', 0.6)
    red = mat('upholstery_red', '#a8332c', 0.55)
    W, D = 0.45, 4.96
    box('plinth', (W - 0.08, 0.36, D), (-0.03, 0.18, 0), dark)
    n = 6
    for i in range(n):
        z = -D / 2 + (i + 0.5) * D / n
        box('cushion', (W - 0.01, 0.10, D / n - 0.006), (0.004, SEAT - 0.05, z), check, bevel=0.024, uv=0.3)
    box('back', (0.09, 0.46, D), (-W / 2 + 0.045, 0.70, 0), check, bevel=0.03, uv=0.3)
    rod('cap', (-W / 2 + 0.045, 0.945, -D / 2), (-W / 2 + 0.045, 0.945, D / 2), 0.022, red)
    join('bench', list(bpy.context.scene.collection.all_objects))


def _kit():
    return dict(st=steel(), black=mat('gloss_black', '#141517', 0.25, 0.35), white=mat('appliance_white', '#e8e6df', 0.35),
                chrome=mat('chrome', '#dfe3e6', 0.15, 0.95), wine=mat('counter_front', '#571f22', 0.42, 0.25),
                smoke=mat('hopper_glass', '#6b4a38', 0.08, 0.1, alpha=0.55), bean=mat('beans', '#3a2216', 0.8),
                amber=mat('drip_cone', '#e0b878', 0.4))


def _carcass(W, D, H, k, z=0.0):
    box('toe', (W - 0.14, 0.09, D - 0.04), (0.02, 0.045, z), k['black'])
    box('front', (0.05, 0.82, D - 0.012), (-W / 2 + 0.055, 0.50, z), k['wine'], bevel=0.004)
    box('carcass', (W - 0.14, 0.82, D - 0.02), (0.03, 0.50, z), k['wine'])
    box('top', (W, 0.04, D), (0, H - 0.02, z), k['st'], bevel=0.008, uv=0.8)


def till():
    """The one customer-facing order point. Customers at -x, till worker at +x."""
    k = _kit()
    st, black, white = k['st'], k['black'], k['white']
    W, D, T = 0.8, 1.3, 0.95
    _carcass(W, D, T, k)
    box('till_base', (0.3, 0.05, 0.42), (0.04, T + 0.025, 0), black, bevel=0.01)
    rod('till_neck', (0.07, T + 0.05, 0), (0.07, T + 0.14, 0), 0.025, black)
    box('till_screen', (0.04, 0.24, 0.36), (0.05, T + 0.25, 0), black, bevel=0.012)
    box('till_glass', (0.006, 0.2, 0.32), (0.073, T + 0.25, 0), mat('lcd', '#3d78c9', 0.3, emit=0.6), bevel=0)
    box('card_reader', (0.1, 0.04, 0.07), (-0.22, T + 0.02, 0.25), black, bevel=0.008)
    box('printer', (0.18, 0.13, 0.16), (0.12, T + 0.065, -0.42), black, bevel=0.02)
    box('receipt', (0.004, 0.14, 0.08), (0.1, T + 0.19, -0.42), white, bevel=0)
    for z in (0.42, 0.56):
        box('napkin_box', (0.14, 0.13, 0.12), (-0.05, T + 0.065, z), white, bevel=0.012)
    panel('order_sign', 0.36, 0.09, (-W / 2 + 0.025, 0.72, 0), '-x', mat('logo', '#ffffff', 0.7, tex='logo_red'))
    join('till', list(bpy.context.scene.collection.all_objects))


def sinkgap():
    """Short break between till and coffee prep: lower top with the rinse sink."""
    k = _kit()
    W, D, T = 0.8, 0.7, 0.88
    _carcass(W, D, T, k)
    box('sink_rim', (0.46, 0.02, 0.46), (0.04, T + 0.01, 0), k['chrome'])
    box('sink_well', (0.36, 0.008, 0.36), (0.04, T + 0.022, 0), k['black'], bevel=0)
    tube('tap', [(0.3, T, 0), (0.3, T + 0.24, 0), (0.2, T + 0.3, 0), (0.06, T + 0.22, 0)], 0.014, k['chrome'])
    join('sinkgap', list(bpy.context.scene.collection.all_objects))


def frontprep():
    """Customer-side coffee preparation: bean taster display, pour-over stand, grinders, press. All on the 0.95 m top."""
    k = _kit()
    st, black, white, chrome = k['st'], k['black'], k['white'], k['chrome']
    W, D, T = 0.8, 3.9, 0.95
    _carcass(W, D, T, k)
    O = -0.6  # older items keep their plan position; the counter centre moved streetward
    wood = mat('wood', '#8a5a34', 0.6)
    box('taster_board', (0.2, 0.04, 0.62), (-0.2, T + 0.02, -0.95 + O), wood, bevel=0.008)
    for i in range(4):
        z = -1.18 + i * 0.155 + O
        rod('jar', (-0.2, T + 0.04, z), (-0.2, T + 0.14, z), 0.045, k['smoke'])
        rod('jar_beans', (-0.2, T + 0.045, z), (-0.2, T + 0.1, z), 0.039, k['bean'])
        rod('jar_lid', (-0.2, T + 0.14, z), (-0.2, T + 0.155, z), 0.047, wood)
    box('drip_stand', (0.18, 0.025, 0.56), (0.06, T + 0.2, -0.28 + O), st)
    for z in (-0.54 + O, -0.02 + O):
        box('drip_leg', (0.16, 0.2, 0.022), (0.06, T + 0.1, z), st)
    for z in (-0.46 + O, -0.28 + O, -0.10 + O):
        rod('cone', (0.06, T + 0.212, z), (0.06, T + 0.3, z), 0.03, k['amber'], r2=0.075)
        rod('carafe', (0.06, T, z), (0.06, T + 0.11, z), 0.048, k['smoke'], r2=0.032)
    for z in (0.38 + O, 0.66 + O):
        box('grinder', (0.2, 0.28, 0.18), (0.08, T + 0.14, z), black, bevel=0.016)
        rod('g_hopper', (0.08, T + 0.28, z), (0.08, T + 0.44, z), 0.048, k['smoke'], r2=0.075)
        rod('g_beans', (0.08, T + 0.285, z), (0.08, T + 0.34, z), 0.043, k['bean'], r2=0.052)
        rod('g_lid', (0.08, T + 0.44, z), (0.08, T + 0.46, z), 0.078, black)
    box('press', (0.3, 0.2, 0.32), (0.03, T + 0.1, 1.08 + O), black, bevel=0.02)
    box('press_window', (0.006, 0.11, 0.22), (-0.123, T + 0.11, 1.08 + O), st, bevel=0)
    for z in (-0.7 + O, 0.9 + O):
        rod('cup', (-0.24, T, z), (-0.24, T + 0.08, z), 0.026, white, r2=0.036)
    # tap, order tablet and the three chrome lever machines at the street end (counter photo)
    tube('tap', [(0.22, T, 0.62), (0.22, T + 0.24, 0.62), (0.12, T + 0.29, 0.62), (0.0, T + 0.2, 0.62)], 0.014, chrome)
    box('tablet', (0.02, 0.17, 0.25), (-0.2, T + 0.13, 0.82), black, bevel=0.006)
    rod('tablet_foot', (-0.17, T, 0.82), (-0.2, T + 0.07, 0.82), 0.012, chrome)
    silver = mat('lever_silver', '#d5d9dc', 0.28, 0.35)  # reads as chrome without an environment map
    for z in (1.12, 1.46, 1.80):
        box('lever_base', (0.34, 0.03, 0.2), (0.02, T + 0.015, z), black)
        tube('lever_frame', [(-0.12, T + 0.02, z), (-0.05, T + 0.3, z), (0.08, T + 0.36, z), (0.12, T + 0.2, z)], 0.026, silver)
        box('lever_head', (0.12, 0.09, 0.11), (0.08, T + 0.34, z), silver, bevel=0.02)
        rod('lever_group', (0.12, T + 0.3, z), (0.12, T + 0.22, z), 0.035, silver)
        rod('lever_cup', (0.12, T + 0.03, z), (0.12, T + 0.11, z), 0.028, white, r2=0.038)
        box('lever_screen', (0.015, 0.07, 0.09), (0.05, T + 0.43, z), white, bevel=0.004)
    join('frontprep', list(bpy.context.scene.collection.all_objects))


def roast():
    st = steel()
    white = mat('appliance_white', '#e8e6df', 0.35)
    black = mat('gloss_black', '#141517', 0.3, 0.4)
    chrome = mat('chrome', '#dfe3e6', 0.15, 0.95)
    brass = mat('brass', '#b58a43', 0.3, 0.9)
    box('plinth', (0.74, 0.08, 0.9), (0, 0.04, 0), black)
    box('body', (0.66, 0.52, 0.66), (0.04, 0.34, 0.1), white, bevel=0.05)
    rod('drum', (-0.27, 0.80, 0.12), (0.32, 0.80, 0.12), 0.215, white, sides=seg(20, 48))
    rod('drum_face', (-0.30, 0.80, 0.12), (-0.27, 0.80, 0.12), 0.19, chrome, sides=seg(20, 48))
    rod('sight', (-0.315, 0.80, 0.12), (-0.30, 0.80, 0.12), 0.055, brass)
    rod('door', (-0.32, 0.72, 0.12), (-0.30, 0.72, 0.12), 0.04, black)
    rod('hopper_neck', (0.0, 1.0, 0.12), (0.0, 1.08, 0.12), 0.05, st)
    rod('hopper', (0.0, 1.08, 0.12), (0.0, 1.30, 0.12), 0.05, st, r2=0.15)
    rod('silo', (0.2, 0.62, -0.3), (0.2, 1.32, -0.3), 0.13, st, sides=seg(20, 40))
    rod('silo_cap', (0.2, 1.32, -0.3), (0.2, 1.38, -0.3), 0.14, chrome, r2=0.09)
    rod('tray', (-0.18, 0.57, -0.265), (-0.18, 0.66, -0.265), 0.165, st, sides=seg(24, 48))
    rod('tray_beans', (-0.18, 0.655, -0.265), (-0.18, 0.668, -0.265), 0.148, mat('beans', '#3a2216', 0.8))
    rod('stir', (-0.18, 0.66, -0.265), (-0.18, 0.72, -0.265), 0.018, chrome)
    for a in range(3):
        c, s = math.cos(a * 2.1), math.sin(a * 2.1)
        rod('stir_arm', (-0.18, 0.69, -0.265), (-0.18 + c * 0.13, 0.675, -0.265 + s * 0.13), 0.009, chrome)
    tube('flue', [(0.2, 1.38, -0.3), (0.26, 1.70, -0.18), (0.40, 1.95, 0.1)], 0.055, black)
    for i in range(3):
        rod('gauge', (-0.30, 0.46, -0.08 + i * 0.16), (-0.285, 0.46, -0.08 + i * 0.16), 0.032, brass)
    machine = join('roast_machine', list(bpy.context.scene.collection.all_objects))
    # scale about the floor origin, then lift onto the 0.95 m counter top (owner: the machine is not on the floor)
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    machine.scale = (0.66, 0.66, 0.66)
    machine.location.z = 0.95
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=True)
    _carcass(1.1, 0.9, 0.95, _kit())
    join('roast', list(bpy.context.scene.collection.all_objects))


def counter():
    """Back coffee-prep counter (all drinks). Faces the staff passage (-x). Local z = plan y - 4.55."""
    k = _kit()
    st, black, white, chrome = k['st'], k['black'], k['white'], k['chrome']
    W, D, T = 1.1, 5.1, 0.95
    _carcass(W, D, T, k)
    box('sink_rim', (0.4, 0.02, 0.4), (0.0, T + 0.01, -2.2), chrome)
    box('sink_well', (0.3, 0.008, 0.3), (0.0, T + 0.022, -2.2), black, bevel=0)
    tube('tap', [(0.22, T, -2.2), (0.22, T + 0.22, -2.2), (0.14, T + 0.28, -2.2), (0.02, T + 0.2, -2.2)], 0.013, chrome)
    box('drip_stand', (0.2, 0.03, 0.62), (0.05, T + 0.2, -1.39), st)
    for z in (-1.67, -1.11):
        box('drip_leg', (0.18, 0.2, 0.025), (0.05, T + 0.1, z), st)
    for z in (-2.04, -1.39, -1.64):
        rod('cone', (0.05, T + 0.215, z), (0.05, T + 0.31, z), 0.032, k['amber'], r2=0.085)
        rod('carafe', (0.05, T, z), (0.05, T + 0.11, z), 0.05, k['smoke'], r2=0.034)
    for z in (-0.7, -0.38):
        box('grinder', (0.2, 0.28, 0.18), (0.12, T + 0.14, z), black, bevel=0.016)
        rod('g_hopper', (0.12, T + 0.28, z), (0.12, T + 0.46, z), 0.05, k['smoke'], r2=0.08)
        rod('g_beans', (0.12, T + 0.285, z), (0.12, T + 0.35, z), 0.045, k['bean'], r2=0.055)
        rod('g_lid', (0.12, T + 0.46, z), (0.12, T + 0.48, z), 0.084, black)
    # three-group espresso machine with stacked cups on top
    box('machine', (0.46, 0.3, 1.3), (0.12, T + 0.24, 0.28), chrome, bevel=0.03)
    for z in (-0.3, 0.86):
        box('machine_leg', (0.3, 0.09, 0.08), (0.14, T + 0.045, z), black)
    box('drip_tray', (0.2, 0.025, 1.2), (-0.2, T + 0.012, 0.28), black)
    for z in (-0.14, 0.28, 0.70):
        rod('group', (-0.16, T + 0.22, z), (-0.16, T + 0.14, z), 0.04, chrome)
        rod('handle', (-0.18, T + 0.15, z), (-0.32, T + 0.14, z), 0.013, black)
    for i in range(seg(8, 10)):
        for dx in (0.02, 0.2):
            rod('top_cup', (dx, T + 0.39, -0.24 + i * 0.115), (dx, T + 0.46, -0.24 + i * 0.115), 0.032, white, r2=0.042)
    for i, (z, n) in enumerate(((1.16, 5), (1.31, 9), (1.46, 7))):
        for j in range(n):
            rod('stack', (0.05, T + j * 0.032, z), (0.05, T + j * 0.032 + 0.028, z), 0.062 - i * 0.008, white)
    box('pump_tray', (0.2, 0.025, 0.44), (0.05, T + 0.012, 1.98), black)
    for z in (1.84, 1.98, 2.12):
        rod('bottle', (0.05, T + 0.025, z), (0.05, T + 0.22, z), 0.042, white)
        tube('pump', [(0.05, T + 0.22, z), (0.05, T + 0.29, z), (-0.03, T + 0.29, z)], 0.009, black)
    join('counter', list(bpy.context.scene.collection.all_objects))


def kitchen():
    """Food-only kitchen behind the partition. Appliances along the far wall. Local x = plan x - 2.55, z = plan y - 0.725."""
    k = _kit()
    st, black, white, chrome = k['st'], k['black'], k['white'], k['chrome']
    z, d = -0.38, 0.6
    for x in (-2.05, -1.28):  # two fridges
        box('fridge', (0.74, 1.9, d), (x, 0.95, z), st, bevel=0.025)
        box('seam', (0.72, 0.015, 0.012), (x, 1.2, z + d / 2 + 0.002), black, bevel=0)
        box('f_handle', (0.03, 0.4, 0.03), (x + 0.28, 1.45, z + d / 2 + 0.02), chrome)
    box('bench_unit', (3.15, 0.86, d), (0.74, 0.43, z), st, bevel=0.01)
    box('worktop', (3.18, 0.04, d + 0.03), (0.74, 0.90, z), chrome, bevel=0.008)
    for x in (0.45, 0.85):  # two sinks
        box('well', (0.3, 0.008, 0.34), (x, 0.924, z), black, bevel=0)
        tube('tap', [(x, 0.92, z - 0.24), (x, 1.12, z - 0.24), (x, 1.1, z - 0.08)], 0.012, chrome)
    for x in (1.45, 1.95):  # four burners
        for dz in (-0.14, 0.14):
            rod('burner', (x, 0.92, z + dz), (x, 0.935, z + dz), 0.11, black, sides=seg(14, 24))
            rod('burner_cap', (x, 0.935, z + dz), (x, 0.95, z + dz), 0.04, chrome)
    box('hood', (1.15, 0.2, d), (1.7, 2.0, z), st, bevel=0.03)
    box('flue', (0.34, 0.8, 0.3), (1.7, 2.5, z - 0.1), st)
    box('shelf', (1.5, 0.03, 0.24), (0.2, 1.55, z - 0.17), st)
    bread = mat('bread', '#c68a45', 0.85)
    for i in range(seg(5, 8)):
        ball('loaf', (-0.4 + i * 0.17, 1.65, z - 0.17), 0.075, bread, scale=(1.1, 0.85, 1.4))
    join('kitchen', list(bpy.context.scene.collection.all_objects))


def room():
    W, D, H = 5.1, 8.2, 3.0
    DX, E = 1.9, 0.85            # off-centre entrance
    WX, WW = 3.75, 2.1           # glazed window behind the counter, with the hand-off hatch
    PY = 1.48                    # kitchen partition
    cx = W / 2
    floor = mat('floor_tile', '#ffffff', 0.45, tex='floor')
    check = mat('wall_checker', '#ffffff', 0.4, tex='checker')
    red = mat('wall_red', '#a33a2c', 0.75)
    storefront = mat('storefront_red', '#a82f2b', 0.8)
    white = mat('ceiling_white', '#f3efe6', 0.9)
    frame = mat('frame_steel', '#9aa0a4', 0.35, 0.85)
    redframe = mat('frame_red', '#a8201e', 0.4, 0.3)
    tint = mat('amber_glass', '#e0432c', 0.1, 0.0, alpha=0.2)
    glass = mat('glass', '#cfe3e6', 0.05, 0.0, alpha=0.18)
    cloth = mat('curtain_red', '#b01e1c', 0.9)
    chair = mat('stool_seat', '#e6b981', 0.6)
    black = mat('frame_black', '#1f2022', 0.4, 0.7)
    glow = mat('light_glow', '#fff0cc', 0.4, emit=3.0)
    base, walls, ceiling, part = [], [], [], []

    base.append(box('floor', (W, 0.08, D), (cx, -0.04, D / 2), floor, bevel=0, uv=0.4))
    base.append(box('pavement', (W + 0.6, 0.06, 1.3), (cx, -0.05, D + 0.65), mat('pavement', '#9b9189', 0.9), bevel=0))
    base.append(box('dado_left', (0.1, 1.05, D), (-0.05, 0.525, D / 2), check, bevel=0, uv=0.4))
    base.append(box('dado_back', (W, 1.4, 0.1), (cx, 0.7, -0.05), check, bevel=0, uv=0.4))
    walls.append(box('w_left', (0.1, H - 1.05, D), (-0.05, 1.05 + (H - 1.05) / 2, D / 2), red, bevel=0))
    walls.append(box('w_back', (W, H - 1.4, 0.1), (cx, 1.4 + (H - 1.4) / 2, -0.05), red, bevel=0))
    walls.append(box('w_right', (0.1, H, D), (W + 0.05, H / 2, D / 2), red, bevel=0))

    # kitchen partition: red-framed tinted panels, with a curtained food pass at the counter end
    part.append(box('part_low', (3.9, 1.05, 0.06), (1.95, 0.525, PY), redframe, bevel=0.004))
    part.append(panel('part_glass', 3.9, 1.55, (1.95, 1.83, PY), '+z', tint))
    for x in (0.03, 1.32, 2.62, 3.9):
        part.append(box('mullion', (0.06, 1.6, 0.06), (x, 1.84, PY), redframe))
    for y in (1.08, 2.62):
        part.append(box('transom', (3.92, 0.06, 0.06), (1.95, y, PY), redframe))
    part.append(panel('lettering', 3.8, 1.9, (1.93, 1.75, PY + 0.035), '+z', mat('quotes', '#ffffff', 0.6, tex='quotes', clip=True, emit=0.5)))
    rod_y = 2.35
    part.append(rod('curtain_rail', (3.92, rod_y, PY), (4.75, rod_y, PY), 0.018, frame))
    for i in range(seg(5, 8)):
        x = 3.96 + i * (0.55 / seg(5, 8))
        part.append(rod('fold', (x, 0.05, PY + (i % 2) * 0.035), (x, rod_y, PY + (i % 2) * 0.035), 0.045, cloth))
    part.append(box('pass_head', (1.2, H - 2.62, 0.08), (4.5, (H + 2.62) / 2, PY), redframe))

    # menu boards, AC and notices on the wall behind the coffee counter
    for tex, z, w, h in (('menu_food', 2.75, 1.0, 0.75), ('menu_coffee', 4.0, 1.12, 0.84), ('menu_iced', 6.1, 0.66, 0.5)):
        walls.append(box('menu_frame', (0.03, h + 0.05, w + 0.05), (W - 0.015, 2.1, z), redframe))
        walls.append(panel('menu', w, h, (W - 0.032, 2.1, z), '-x', mat(tex, '#ffffff', 0.5, tex=tex, emit=0.45)))
    walls.append(box('ac', (0.2, 0.3, 0.9), (W - 0.1, 2.3, 5.15), mat('ac_red', '#b23a2c', 0.35, 0.1), bevel=0.05))
    walls.append(panel('hungry', 1.2, 0.45, (0.012, 1.85, 6.9), '+x', mat('hungry', '#ffffff', 0.6, tex='hungry', emit=0.35)))

    # three separate waiting chairs beside the bench
    for z in (1.72, 2.14, 2.56):  # data/plan.json waitSeats
        base.append(rod('stool_top', (0.2, 0.42, z), (0.2, 0.46, z), 0.13, chair, sides=seg(14, 24)))
        for dx in (-0.08, 0.08):
            for dz in (-0.07, 0.07):
                base.append(rod('stool_leg', (0.2 + dx * 1.2, 0, z + dz * 1.2), (0.2 + dx, 0.42, z + dz), 0.011, black))
    # checked pillar in the street corner
    base.append(box('pillar_low', (0.68, 1.05, 0.54), (0.34, 0.525, 7.93), check, bevel=0.01, uv=0.4))
    walls.append(box('pillar_up', (0.68, H - 1.05, 0.54), (0.34, 1.05 + (H - 1.05) / 2, 7.93), check, bevel=0, uv=0.4))

    # glazed street front: sidelight, off-centre glass door, wide window behind the counter (counter photo)
    d0, d1, w0, w1 = DX - E / 2, DX + E / 2, WX - WW / 2, WX + WW / 2
    z, head = D + 0.06, 2.35
    for x0, x1 in ((0.0, 0.68), (d1, w0), (w1, W)):  # checked tile strips
        base.append(box('front_low', (x1 - x0, 1.05, 0.12), ((x0 + x1) / 2, 0.525, z), check, bevel=0.004, uv=0.4))
        walls.append(box('front_high', (x1 - x0, head - 1.05, 0.12), ((x0 + x1) / 2, 1.05 + (head - 1.05) / 2, z), check, bevel=0.004, uv=0.4))
    walls.append(box('front_head', (W, H - head, 0.12), (cx, (head + H) / 2, z), storefront, bevel=0.004))
    for x0, x1, sill, panes in ((0.68, d0, 0.25, 1), (w0, w1, 1.0, 3)):
        base.append(box('under_window', (x1 - x0, sill, 0.12), ((x0 + x1) / 2, sill / 2, z), frame, bevel=0.004))
        walls.append(panel('win_glass', x1 - x0, head - sill, ((x0 + x1) / 2, (sill + head) / 2, D + 0.07), '+z', glass))
        for i in range(panes + 1):
            walls.append(box('win_post', (0.05, head - sill, 0.1), (x0 + i * (x1 - x0) / panes, (sill + head) / 2, D + 0.07), frame))
        for y in (sill, 1.35, head):
            walls.append(box('win_rail', (x1 - x0 + 0.05, 0.045, 0.11), ((x0 + x1) / 2, y, D + 0.07), frame))
    walls.append(box('over_door', (E, head - 2.3, 0.12), (DX, (2.3 + head) / 2, z), frame, bevel=0.004))
    for x in (d0, d1):
        base.append(box('jamb', (0.05, 1.07, 0.14), (x, 0.535, z), frame))
        walls.append(box('jamb_up', (0.05, 1.23, 0.14), (x, 1.685, z), frame))
    walls.append(box('door_head', (E, 0.05, 0.14), (DX, 2.3, z), frame))
    # leaf stands open outwards so it never narrows the aisle
    hinge, leaf = d0 - 0.01, E - 0.1
    for y in (0.04, 1.05, 2.24):
        walls.append(box('leaf_rail', (0.045, 0.08, leaf), (hinge, y, D + 0.12 + leaf / 2), frame))
    for dz in (0.14, 0.12 + leaf):
        walls.append(box('leaf_post', (0.045, 2.22, 0.06), (hinge, 1.14, D + dz), frame))
    walls.append(panel('leaf_glass', leaf, 2.2, (hinge, 1.14, D + 0.12 + leaf / 2), '+x', glass))
    walls.append(box('fascia_box', (W + 0.2, 0.62, 0.3), (cx, 2.72, D + 0.18), storefront, bevel=0.015))
    walls.append(panel('fascia_sign', 3.1, 0.5, (cx - 0.35, 2.73, D + 0.335), '+z', mat('fascia', '#ffffff', 0.5, tex='fascia', emit=0.45)))
    for x in (1.1, 2.5, 3.9):
        walls.append(rod('downlight', (x, 2.40, D + 0.24), (x, 2.415, D + 0.24), 0.05, glow))

    ceiling.append(box('c_slab', (W + 0.2, 0.08, D + 0.1), (cx, H + 0.04, D / 2), white, bevel=0))
    ceiling.append(box('c_beam', (0.5, 0.28, D - PY), (2.75, H - 0.14, PY + (D - PY) / 2), check, bevel=0, uv=0.4))
    ceiling.append(box('c_trim', (0.54, 0.025, D - PY), (2.75, H - 0.29, PY + (D - PY) / 2), redframe))
    for x, zz in ((1.2, 2.6), (1.2, 4.6), (1.2, 6.6), (4.2, 2.6), (4.2, 4.6), (4.2, 6.6)):
        ceiling.append(rod('c_light', (x, H - 0.012, zz), (x, H, zz), 0.07, glow))

    join('floor_and_dado', base)
    join('wall_shell', walls)
    join('partition_kitchen', part)
    join('ceiling_all', ceiling)
