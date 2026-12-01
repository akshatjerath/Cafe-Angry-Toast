"""Furniture, equipment and room. Piece origin = footprint centre on the floor; room origin = room corner."""
import math
from common import *

SEAT, TABLE = 0.46, 0.74


def reds():
    return mat('upholstery_red', '#a8332c', 0.55), mat('frame_black', '#1f2022', 0.4, 0.7)


def steel():
    return mat('steel', '#c4c9cd', 0.3, 0.35, tex='steel')  # the app has no environment map: very metallic reads as dark wood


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


def grinder(x, z, k, T, tall=False):
    """Hopper grinder facing the staff side. tall = the white shop grinder with a dial, else a black on-demand grinder."""
    h = 0.32 if tall else 0.28
    if tall:
        box('g_base', (0.2, 0.025, 0.2), (x, T + 0.012, z), k['white'], bevel=0.008)
        box('g_post', (0.09, 0.2, 0.09), (x, T + 0.12, z), k['white'], bevel=0.016)
        rod('g_drum', (x - 0.07, T + 0.25, z), (x + 0.07, T + 0.25, z), 0.075, k['white'], sides=seg(14, 28))
        rod('g_dial', (x + 0.07, T + 0.25, z), (x + 0.09, T + 0.25, z), 0.045, k['black'], sides=seg(14, 28))
        rod('g_knob', (x + 0.09, T + 0.25, z), (x + 0.11, T + 0.25, z), 0.018, k['chrome'])
    else:
        box('g_body', (0.18, h, 0.16), (x, T + h / 2, z), k['black'], bevel=0.018)
        box('g_screen', (0.006, 0.045, 0.07), (x + 0.092, T + 0.22, z), mat('lcd', '#3d78c9', 0.3, emit=0.6), bevel=0)
        box('g_chute', (0.04, 0.025, 0.06), (x + 0.1, T + 0.11, z), k['chrome'])
    rod('g_collar', (x, T + h, z), (x, T + h + 0.035, z), 0.035, k['black'])
    rod('g_hopper', (x, T + h + 0.035, z), (x, T + h + 0.2, z), 0.04, k['smoke'], r2=0.08, sides=seg(12, 24))
    rod('g_beans', (x, T + h + 0.04, z), (x, T + h + 0.1, z), 0.036, k['bean'], r2=0.054)
    rod('g_lid', (x, T + h + 0.2, z), (x, T + h + 0.222, z), 0.084, k['black'], sides=seg(12, 24))


def lever(z, k, T):
    """Counter lever machine: two leaning chrome legs, side plate, group head, hand wheel, drip stand, screen."""
    chrome, black, silver = k['chrome'], k['black'], mat('lever_silver', '#d5d9dc', 0.28, 0.35)
    box('lv_foot', (0.34, 0.012, 0.2), (0.0, T + 0.006, z), chrome, bevel=0.003)
    for dz in (-0.055, 0.055):
        rod('lv_leg', (-0.12, T + 0.012, z + dz), (-0.02, T + 0.26, z + dz), 0.016, silver)
    box('lv_beam', (0.19, 0.055, 0.14), (0.035, T + 0.285, z), silver, bevel=0.01)
    box('lv_plate', (0.13, 0.045, 0.006), (0.02, T + 0.285, z - 0.074), chrome, bevel=0.002)
    box('lv_badge', (0.012, 0.085, 0.11), (-0.066, T + 0.285, z), mat('counter_front', '#571f22', 0.42, 0.25), bevel=0.004)
    rod('lv_head', (0.12, T + 0.22, z), (0.12, T + 0.355, z), 0.045, chrome, sides=seg(14, 28))
    rod('lv_cap', (0.12, T + 0.355, z), (0.12, T + 0.375, z), 0.052, black, sides=seg(14, 28))
    rod('lv_spout', (0.12, T + 0.19, z), (0.12, T + 0.22, z), 0.022, chrome)
    rod('lv_handle', (0.13, T + 0.205, z), (0.27, T + 0.19, z), 0.012, black)
    rod('lv_axle', (0.07, T + 0.3, z + 0.07), (0.07, T + 0.3, z + 0.11), 0.012, chrome)
    rod('lv_wheel', (0.07, T + 0.3, z + 0.095), (0.07, T + 0.3, z + 0.12), 0.052, black, sides=seg(14, 28))
    box('lv_stand', (0.1, 0.05, 0.1), (0.14, T + 0.037, z), black, bevel=0.006)
    rod('lv_post', (0.14, T + 0.06, z), (0.14, T + 0.085, z), 0.012, chrome)
    rod('lv_tray', (0.14, T + 0.085, z), (0.14, T + 0.1, z), 0.062, chrome, sides=seg(14, 28))
    rod('lv_cup', (0.12, T + 0.1, z), (0.12, T + 0.15, z), 0.022, black, r2=0.032)
    rod('lv_stem', (-0.01, T + 0.3, z), (-0.035, T + 0.39, z), 0.01, chrome)
    box('lv_screen', (0.022, 0.085, 0.11), (-0.04, T + 0.43, z), silver, bevel=0.006)
    box('lv_glass', (0.004, 0.062, 0.085), (-0.053, T + 0.43, z), black, bevel=0)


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
    mat_black = mat('bar_mat', '#17181a', 0.9)
    card = mat('card_pink', '#d9606a', 0.6)
    cream = mat('card_cream', '#f1e6cc', 0.6)
    clear = mat('acrylic', '#e8f2f4', 0.05, 0.0, alpha=0.35)
    horn = mat('horn_cream', '#ded9b4', 0.45)
    box('taster_mat', (0.22, 0.006, 0.66), (-0.14, T + 0.003, -0.95 + O), mat_black, bevel=0.002)
    for i in range(4):  # aroma jars: glass of beans, black squeeze bulb, flower-shaped horn; origin card in front
        z = -1.18 + i * 0.155 + O
        rod('jar', (-0.15, T + 0.006, z), (-0.15, T + 0.075, z), 0.036, clear, sides=seg(12, 24))
        rod('jar_beans', (-0.15, T + 0.01, z), (-0.15, T + 0.05, z), 0.031, k['bean'])
        rod('jar_cap', (-0.15, T + 0.075, z), (-0.15, T + 0.095, z), 0.02, black)
        rod('bulb_stem', (-0.15, T + 0.095, z), (-0.12, T + 0.15, z + 0.025), 0.005, chrome)
        ball('bulb', (-0.105, T + 0.18, z + 0.04), 0.026, black, scale=(1, 1.35, 1))
        rod('horn_stem', (-0.15, T + 0.095, z), (-0.17, T + 0.14, z - 0.022), 0.005, chrome)
        rod('horn', (-0.17, T + 0.14, z - 0.022), (-0.2, T + 0.17, z - 0.034), 0.006, horn, r2=0.032, sides=seg(10, 18))
        box('card_block', (0.11, 0.014, 0.12), (-0.32, T + 0.007, z), clear, bevel=0.003)
        box('card', (0.085, 0.002, 0.095), (-0.32, T + 0.015, z), card, bevel=0)
        box('card_face', (0.066, 0.002, 0.078), (-0.32, T + 0.016, z), cream, bevel=0)
    for z in (-0.4 + O, -0.14 + O):  # pour-over towers: ribbed cone over two filter rings over a glass server
        rod('post', (0.15, T, z), (0.15, T + 0.4, z), 0.008, black)
        rod('server', (0.04, T + 0.006, z), (0.04, T + 0.1, z), 0.06, clear, r2=0.038, sides=seg(12, 24))
        for y in (0.15, 0.22):
            rod('ring', (0.04, T + y, z), (0.04, T + y + 0.03, z), 0.045, black, r2=0.055, sides=seg(12, 24))
            rod('arm', (0.15, T + y + 0.015, z), (0.08, T + y + 0.015, z), 0.006, black)
        rod('arm', (0.15, T + 0.31, z), (0.07, T + 0.31, z), 0.006, black)
        rod('cone', (0.04, T + 0.29, z), (0.04, T + 0.39, z), 0.032, black, r2=0.085, sides=seg(10, 20))
        rod('cone_rim', (0.04, T + 0.39, z), (0.04, T + 0.394, z), 0.087, white, sides=seg(10, 20))
    for z in (0.38 + O, 0.66 + O):
        grinder(0.08, z, k, T)
    box('press', (0.3, 0.2, 0.32), (0.03, T + 0.1, 1.08 + O), black, bevel=0.02)
    box('press_window', (0.006, 0.11, 0.22), (-0.123, T + 0.11, 1.08 + O), st, bevel=0)
    red_cup = mat('cup_red', '#c03a28', 0.5)
    for z in (-0.7 + O, 0.9 + O):
        rod('cup', (-0.24, T, z), (-0.24, T + 0.08, z), 0.026, red_cup, r2=0.036)
        rod('cup_lid', (-0.24, T + 0.08, z), (-0.24, T + 0.092, z), 0.039, red_cup)
    # tap, order tablet and the three chrome lever machines at the street end (counter photo)
    tube('tap', [(0.22, T, 0.62), (0.22, T + 0.24, 0.62), (0.12, T + 0.29, 0.62), (0.0, T + 0.2, 0.62)], 0.014, chrome)
    box('tablet', (0.02, 0.17, 0.25), (-0.2, T + 0.13, 0.82), black, bevel=0.006)
    rod('tablet_foot', (-0.17, T, 0.82), (-0.2, T + 0.07, 0.82), 0.012, chrome)
    for z in (1.12, 1.46, 1.80):
        lever(z, k, T)
    join('frontprep', list(bpy.context.scene.collection.all_objects))


def roast():
    st = steel()
    white = mat('appliance_white', '#e8e6df', 0.35)
    black = mat('gloss_black', '#141517', 0.3, 0.4)
    chrome = mat('chrome', '#dfe3e6', 0.15, 0.95)
    n = seg(20, 40)
    T = 0.95
    rod('cab', (0.05, T, -0.08), (0.05, T + 0.34, -0.08), 0.19, white, sides=n)
    rod('band', (0.05, T + 0.34, -0.08), (0.05, T + 0.36, -0.08), 0.193, chrome, sides=n)
    rod('drum', (0.05, T + 0.36, -0.08), (0.05, T + 0.7, -0.08), 0.18, st, sides=n)
    rod('drum_top', (0.05, T + 0.7, -0.08), (0.05, T + 0.715, -0.08), 0.186, chrome, sides=n)
    rod('knob', (-0.15, T + 0.45, -0.08), (-0.13, T + 0.45, -0.08), 0.022, chrome)
    rod('cab2', (0.07, T, 0.24), (0.07, T + 0.3, 0.24), 0.125, white, sides=n)
    rod('tray', (0.07, T + 0.3, 0.24), (0.07, T + 0.4, 0.24), 0.12, st, sides=n)
    rod('drum2', (0.07, T + 0.4, 0.24), (0.07, T + 0.62, 0.24), 0.11, white, sides=n)
    rod('drum2_top', (0.07, T + 0.62, 0.24), (0.07, T + 0.64, 0.24), 0.113, chrome, sides=n)
    box('screen', (0.01, 0.12, 0.07), (-0.045, T + 0.5, 0.24), black, bevel=0.004)
    tube('flue', [(0.1, T + 0.715, -0.08), (0.24, T + 0.9, -0.05), (0.4, T + 1.0, 0.1)], 0.045, black)
    _carcass(1.1, 0.9, T, _kit())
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
    grinder(0.12, -0.7, k, T, tall=True)
    grinder(0.12, -0.38, k, T)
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


def toast_plate(name, x, z, y, scale, depth, material):
    """A slice-of-bread outline standing on the -x wall, facing the room."""
    side = [(-0.30, -0.40), (0.30, -0.40), (0.30, 0.12), (0.40, 0.20), (0.39, 0.34), (0.28, 0.43), (0.14, 0.45), (0.0, 0.40),
            (-0.14, 0.45), (-0.28, 0.43), (-0.39, 0.34), (-0.40, 0.20), (-0.30, 0.12)]
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new(B(x, y + v * scale, z - u * scale)) for u, v in side])
    top = bmesh.ops.extrude_face_region(bm, geom=[face])['geom']
    bmesh.ops.translate(bm, vec=B(depth, 0, 0), verts=[e for e in top if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(name, bm, material)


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

    base.append(box('floor', (W, 0.08, D), (cx, -0.04, D / 2), floor, bevel=0, uv=0.24))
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

    # seen in the video stills: toast-shaped porthole on a checked patch above the waiting chairs
    crust = mat('toast_cream', '#ead9ae', 0.55)
    walls.append(box('port_patch', (0.012, 1.2, 1.0), (0.006, 1.95, 2.12), check, bevel=0, uv=0.4))
    walls.append(toast_plate('porthole', 0.012, 2.12, 1.92, 0.9, 0.05, crust))
    walls.append(rod('port_ring', (0.062, 1.9, 2.12), (0.082, 1.9, 2.12), 0.21, crust, sides=seg(20, 40)))
    walls.append(rod('port_hole', (0.082, 1.9, 2.12), (0.086, 1.9, 2.12), 0.155, mat('port_dark', '#6e1c16', 0.4), sides=seg(20, 40)))
    # checked band under the ceiling
    for size, at in (((0.02, 0.16, D), (0.011, H - 0.08, D / 2)), ((0.02, 0.16, D), (W - 0.011, H - 0.08, D / 2)), ((W, 0.16, 0.02), (cx, H - 0.08, 0.011))):
        walls.append(box('top_band', size, at, check, bevel=0, uv=0.16))
    # speaker and camera on the counter wall near the front window
    appliance = mat('appliance_white', '#e8e6df', 0.35)
    walls.append(box('speaker', (0.14, 0.32, 0.22), (W - 0.07, 2.42, 7.25), appliance, bevel=0.045))
    walls.append(rod('cam_base', (W - 0.04, 2.68, 7.55), (W, 2.68, 7.55), 0.055, appliance))
    walls.append(ball('cam_dome', (W - 0.06, 2.66, 7.55), 0.045, appliance))
    walls.append(ball('cam_lens', (W - 0.095, 2.65, 7.55), 0.018, black))
    # two red folding chairs stood flat against the kitchen partition (no floor space taken from the walking grid)
    fold = mat('chair_red', '#c8321f', 0.4, 0.3)
    for x in (1.0, 1.5):
        zc = PY + 0.045  # folded flat: walking arms pass within a few cm of this wall
        for dx in (-0.18, 0.18):
            part.append(rod('fc_leg', (x + dx, 0.01, zc), (x + dx, 0.82, zc), 0.01, fold))
        for y, h in ((0.46, 0.05), (0.74, 0.13)):
            part.append(box('fc_panel', (0.37, h, 0.018), (x, y, zc), fold, bevel=0.008))
        part.append(box('fc_brace', (0.36, 0.02, 0.016), (x, 0.18, zc), fold, bevel=0.004))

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
