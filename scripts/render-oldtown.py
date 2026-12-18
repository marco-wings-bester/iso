#!/usr/bin/env python3
"""Model and render the old part of town (src/OldTownScene.js) in Blender:
down the lane past the churchyard from the church. The same provincial town,
the same era, but drawn in far more detail than the other pictures: a true
isometric view, rendered at full resolution (no pixel art), so the brickwork
shows brick by brick: red and yellow brick townhouses with stone quoins,
sills and cornices, shutters and flower boxes, iron balconies, shopfronts
with awnings, tiled and slate roofs with dormers and chimneys, round a
cobbled square with a fountain, plane trees and a cafe terrace.

  public/assets/oldtown.jpg   the picture (1410 × 2550)
  src/oldtownMask.js          where Johan can walk (the streets and the square)
  (and the spots the game needs: printed at the end, picture px)

Run with Blender's Python module (pip install bpy, on Python 3.11):
  python3.11 scripts/render-oldtown.py [--preview] [--out DIR]
Requires bpy, numpy and Pillow.
"""
import base64
import math
import random
import sys
import tempfile
from collections import deque
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector, Euler, Matrix
from bpy_extras.object_utils import world_to_camera_view
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
PREVIEW = '--preview' in sys.argv
OUT = Path(sys.argv[sys.argv.index('--out') + 1]) if '--out' in sys.argv else None
W_PX, H_PX = 1410, 2550            # the picture
SS = 1 if PREVIEW else 2           # rendered at SS × the picture, then cut down (smooth edges)
PREVIEW_SCALE = 0.5 if PREVIEW else 1.0
R = random.Random(11)

# ── Scene ───────────────────────────────────────────────────────────────────

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 12 if PREVIEW else 40
scene.cycles.use_denoising = True
scene.render.resolution_x = int(W_PX * SS * PREVIEW_SCALE)
scene.render.resolution_y = int(H_PX * SS * PREVIEW_SCALE)
scene.render.dither_intensity = 0
scene.view_settings.view_transform = 'Standard'
if '--crop' in sys.argv:
    i = sys.argv.index('--crop')
    scene.render.use_border = True
    scene.render.use_crop_to_border = True
    scene.render.border_min_x, scene.render.border_min_y, scene.render.border_max_x, scene.render.border_max_y = (float(v) for v in sys.argv[i + 1:i + 5])

world = bpy.data.worlds.new('sky')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs['Color'].default_value = (0.70, 0.76, 0.86, 1)
bg.inputs['Strength'].default_value = 0.65

sun_data = bpy.data.lights.new('sun', 'SUN')
sun_data.energy = 3.4
sun_data.angle = math.radians(4)
sun_data.color = (1.0, 0.93, 0.80)
sun = bpy.data.objects.new('sun', sun_data)
scene.collection.objects.link(sun)
# late morning, from the left of the picture and in front: the house fronts
# that face us lit, long soft shadows to the right
sun.rotation_euler = Euler((math.radians(42), 0, math.radians(-100)), 'XYZ')

# A true isometric view: from the south-west, 45° round, looking down at 35°.
ELEV, YAW = 35.0, -45.0
ORTHO = 64.0                  # metres the picture spans, top to bottom
CENTRE = Vector((2, 2, 0))
cam_data = bpy.data.cameras.new('cam')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = ORTHO
cam_data.clip_end = 1000
cam = bpy.data.objects.new('cam', cam_data)
scene.collection.objects.link(cam)
cam.rotation_euler = Euler((math.radians(90 - ELEV), 0, math.radians(YAW)), 'XYZ')
look = cam.rotation_euler.to_matrix() @ Vector((0, 0, -1))
cam.location = CENTRE - look * 250
scene.camera = cam

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blenderkit import (mat, link, mesh_obj, box, prism_roof, arch_on, cylinder, cone, blob,  # noqa: E402
                        disc, WALK_INDEX)

# ── Materials ───────────────────────────────────────────────────────────────

BRICK = (0.5, 0.15, 0.045)  # brick width, row height, mortar: a real brick's proportions at scale 2
RED = lambda: mat('redbrick', '#b8502e', pattern='brick', scale=2.0, dark='#7e2e1c', bump=1.0, brick=BRICK, mortar='#e4d8c0')
ROSE = lambda: mat('rosebrick', '#d07a52', pattern='brick', scale=2.0, dark='#9c4a30', bump=1.0, brick=BRICK, mortar='#ece0c8')
YELLOW = lambda: mat('yellowbrick', '#e0b06a', pattern='brick', scale=2.0, dark='#b07c3c', bump=1.0, brick=BRICK, mortar='#f4ecd8')
PLASTER = lambda: mat('plaster', '#efe0c0', noise=0.35, scale=3, dark='#e0cca4')
PLASTER2 = lambda: mat('plaster2', '#e8c8b0', noise=0.35, scale=3, dark='#d8b49a')
STONE = lambda: mat('stone', '#e8dcc2', noise=0.4, scale=8, dark='#d4c6a8')
TILES = lambda: mat('tiles', '#c4643a', pattern='tiles', scale=3.2, dark='#8a3c22', bump=0.4)
TILES2 = lambda: mat('tiles2', '#b0583a', pattern='tiles', scale=3.2, dark='#7c3420', bump=0.4)
SLATE = lambda: mat('slate', '#5c6474', pattern='tiles', scale=4.0, dark='#3c4250', bump=0.4, rough=0.45)
GLASS = lambda: mat('glass', '#3a4a5a', noise=0.6, scale=4, dark='#24303c', rough=0.08)
FRAME = lambda: mat('frame', '#f4f0e6')
WOOD = lambda: mat('wood', '#6a3e22', pattern='stripes', scale=9, dark='#4e2c16')
GREENW = lambda: mat('greendoor', '#2e5a44', pattern='stripes', scale=9, dark='#24483a')
IRON = lambda: mat('iron', '#26262c', rough=0.4)
SHUTTERS = [lambda c=c: mat('shutter' + c, c, pattern='stripes', scale=14, dark=c) for c in ('#5a8a6a', '#4a6a9a', '#8aa0a8', '#9a4a3a', '#6a8a4a')]
AWNINGS = [lambda c=c: mat('awning' + c, '#f4ecd8', pattern='stripes', scale=4, dark=c) for c in ('#b83a3a', '#2e6a4a', '#3a5a9a')]
COBBLE = lambda: mat('cobble', '#b8ae9c', pattern='cobble', scale=90, dark='#7a7262', bump=0.6)
SETTS = lambda: mat('setts', '#c8bea8', pattern='cobble', scale=60, dark='#8a8070', bump=0.6)
PAVE = lambda: mat('pave', '#d8d0bc', pattern='brick', scale=1.0, dark='#ccc2aa', bump=0.4, brick=(0.6, 0.6, 0.02), mortar='#a89e88')
GRASS = lambda: mat('grass', '#7aa448', noise=0.5, scale=0.8, dark='#668e3c')
GRAVEL = lambda: mat('gravel', '#d8c8a0', noise=0.6, scale=12, dark='#c4b288')
LEAF = lambda: mat('leaf', '#5e9238', noise=0.7, scale=1.6, dark='#3e6e28', rough=0.9)
BARK = lambda: mat('bark', '#8a7a62', noise=0.6, scale=4, dark='#6a5a46')
WATER = lambda: mat('water', '#6aa8d0', noise=0.5, scale=3, dark='#4a88b8', rough=0.05, emit=('#8ac8f0', 0.15))
FLOWERS = [lambda c=c: mat('flower' + c, c) for c in ('#e83a3a', '#f06a8a', '#f4f0e0', '#e8a030')]
CLOTH = lambda: mat('cloth', '#f4f0e6')
GILT = lambda: mat('gilt', '#d8b048', rough=0.3)

# ── A townhouse ─────────────────────────────────────────────────────────────
# Built in its own frame (its front along x from 0 to w, facing -y; d deep),
# then placed: `at` (where its front's left corner stands) and `facing` (the
# way its front looks: 'S', 'N', 'E', 'W').

FACING = {'S': 0, 'E': 90, 'N': 180, 'W': 270}
N_HOUSE = {'n': 0}


def house(at, facing, w, d, floors, style, seed, shop=None, roof='tiles', balcony=False, back_windows=True):
    rr = random.Random(seed)
    N_HOUSE['n'] += 1
    hid = f"h{N_HOUSE['n']}"
    root = bpy.data.objects.new(hid, None)
    scene.collection.objects.link(root)
    root.location = Vector((at[0], at[1], 0))
    root.rotation_euler = Euler((0, 0, math.radians(FACING[facing])))
    P = dict(parent=root)
    walls = {'red': RED, 'rose': ROSE, 'yellow': YELLOW, 'plaster': PLASTER, 'plaster2': PLASTER2}[style]()
    trim = STONE()
    FH = 3.3                       # a floor's height
    base = 0.7                     # the stone plinth
    H = base + floors * FH
    box(hid + 'body', 0, w, 0, d, 0, H, walls, **P)
    box(hid + 'plinth', 0.01, w - 0.01, -0.06, d + 0.06, 0, base, trim, **P)
    box(hid + 'cornice', -0.25, w + 0.25, -0.3, d + 0.3, H - 0.35, H, trim, **P)
    for f in range(1, floors):     # string courses between the floors
        z = base + f * FH - 0.15
        box(f'{hid}course{f}', 0.01, w - 0.01, -0.06, d + 0.06, z, z + 0.18, trim, **P)
    # quoins: stone blocks up the front corners, long and short in turn
    if style != 'plaster' or rr.random() < 0.6:
        for k, z in enumerate(np.arange(base, H - 0.4, 0.42)):
            ln = 0.55 if k % 2 else 0.32
            for cx in (0, w):
                sx0, sx1 = (cx - 0.05, cx + ln) if cx == 0 else (cx - ln, cx + 0.05)
                box(f'{hid}q{k}{cx}', sx0, sx1, -0.06, 0.25, z, z + 0.36, trim, **P)
    # the windows, floor by floor (the ground floor: a door, and a shop window if it's a shop)
    n = max(2, int((w - 0.6) / 2.1))
    xs = [w * (i + 0.5) / n for i in range(n)]
    shutter = SHUTTERS[rr.randrange(len(SHUTTERS))]()
    flowers = rr.random() < 0.7

    def window(x, z, ww, hh, face='front', shutters=True, box_=False, lintel='arch'):
        o = Vector((x, 0, z)) if face == 'front' else Vector((w - x, d, z))
        out = Vector((0, -1, 0)) if face == 'front' else Vector((0, 1, 0))
        along = Vector((1, 0, 0)) if face == 'front' else Vector((-1, 0, 0))
        name = f'{hid}w{face}{round(x, 1)}{round(z, 1)}'

        def slab(nm, u0, u1, z0, z1, depth0, depth1, m):
            # a box on the wall, (u along it, depth out from it)
            a = o + along * u0 + out * depth0
            b = o + along * u1 + out * depth1
            box(nm, min(a.x, b.x), max(a.x, b.x), min(a.y, b.y), max(a.y, b.y), z0, z1, m, **P)
        slab(name + 'g', -ww / 2, ww / 2, z, z + hh, -0.12, 0.005, GLASS())        # the glass, set back
        for u in (-ww / 2 - 0.08, ww / 2):                                          # its frame
            slab(name + f'f{u:.1f}', u, u + 0.08, z, z + hh, 0, 0.04, FRAME())
        slab(name + 'ft', -ww / 2, ww / 2, z + hh - 0.08, z + hh, 0, 0.04, FRAME())
        slab(name + 'fm', -0.03, 0.03, z, z + hh, 0, 0.035, FRAME())                 # the mullion
        slab(name + 'fx', -ww / 2, ww / 2, z + hh * 0.62, z + hh * 0.62 + 0.05, 0, 0.035, FRAME())
        slab(name + 'sill', -ww / 2 - 0.18, ww / 2 + 0.18, z - 0.12, z, 0, 0.16, trim)
        if lintel == 'arch':     # a segmental arch of brick on edge, a keystone
            slab(name + 'lin', -ww / 2 - 0.12, ww / 2 + 0.12, z + hh, z + hh + 0.24, 0, 0.05, trim if style.startswith('plaster') else walls)
            slab(name + 'key', -0.12, 0.12, z + hh, z + hh + 0.34, 0, 0.08, trim)
        else:
            slab(name + 'lin', -ww / 2 - 0.15, ww / 2 + 0.15, z + hh, z + hh + 0.26, 0, 0.07, trim)
        if shutters:
            for sgn in (-1, 1):
                u0 = sgn * (ww / 2 + 0.06)
                slab(name + f's{sgn}', min(u0, u0 + sgn * ww * 0.5), max(u0, u0 + sgn * ww * 0.5), z, z + hh, 0.02, 0.07, shutter)
        if box_:
            slab(name + 'box', -ww / 2, ww / 2, z - 0.12, z + 0.18, 0.16, 0.42, WOOD())
            for k in range(5):
                u = -ww / 2 + 0.1 + k * (ww - 0.2) / 4
                p = o + along * u + out * 0.3
                blob(f'{name}fl{k}', p.x, p.y, z + 0.28, 0.17, FLOWERS[rr.randrange(2)](), squash=0.8, seed=seed * 31 + k, n=0, **P)
                blob(f'{name}lv{k}', p.x, p.y, z + 0.18, 0.14, LEAF(), squash=0.6, seed=seed * 37 + k, n=0, **P)

    for f in range(1, floors):
        z = base + f * FH + 0.55
        for x in xs:
            window(x, z, 1.0, 1.7, shutters=style != 'yellow' or f > 1, box_=flowers and f == 1 and rr.random() < 0.8)
        if back_windows:
            for x in xs[::2]:
                window(x, z, 0.9, 1.5, face='back', shutters=False, lintel='flat')
    # the ground floor
    door_x = xs[0] if shop else xs[len(xs) // 2]
    arch_on(hid + 'doorframe', (Vector((door_x, -0.01, base - 0.5)), Vector((1, 0, 0)), Vector((0, -1, 0))), 1.5, 2.9, trim, inset=0.0, **P)
    arch_on(hid + 'door', (Vector((door_x, -0.02, base - 0.5)), Vector((1, 0, 0)), Vector((0, -1, 0))), 1.15, 2.7,
            GREENW() if rr.random() < 0.5 else WOOD(), inset=0.02, **P)
    box(hid + 'step', door_x - 0.9, door_x + 0.9, -0.55, 0, 0, 0.18, trim, **P)
    if shop:
        sx0, sx1 = xs[1] - 1.2 if len(xs) > 1 else door_x + 1.0, w - 0.5
        box(hid + 'shopglass', sx0, sx1, -0.05, 0.0, base + 0.1, base + 2.4, GLASS(), **P)
        box(hid + 'shopframe', sx0 - 0.1, sx1 + 0.1, -0.12, 0.0, base + 2.4, base + 2.6, WOOD(), **P)
        box(hid + 'shopsill', sx0 - 0.1, sx1 + 0.1, -0.15, 0.0, base - 0.1, base + 0.1, WOOD(), **P)
        box(hid + 'fascia', sx0 - 0.2, sx1 + 0.2, -0.16, 0, base + 2.7, base + 3.15, WOOD(), **P)
        box(hid + 'sign', (sx0 + sx1) / 2 - 1.1, (sx0 + sx1) / 2 + 1.1, -0.2, -0.15, base + 2.78, base + 3.07, GILT(), **P)
        # its striped awning, sloping out over the pavement
        aw = AWNINGS[shop % len(AWNINGS)]()
        mesh_obj(hid + 'awning', [(sx0 - 0.2, -0.2, base + 2.65), (sx1 + 0.2, -0.2, base + 2.65), (sx1 + 0.2, -1.7, base + 2.0), (sx0 - 0.2, -1.7, base + 2.0)],
                 [(0, 1, 2, 3)], aw, **P)
        mesh_obj(hid + 'valance', [(sx0 - 0.2, -1.7, base + 2.0), (sx1 + 0.2, -1.7, base + 2.0), (sx1 + 0.2, -1.72, base + 1.7), (sx0 - 0.2, -1.72, base + 1.7)],
                 [(0, 1, 2, 3)], aw, **P)
    else:
        for x in xs:
            if abs(x - door_x) > 0.6:
                window(x, base + 0.45, 1.0, 1.75, shutters=False)
    if balcony:
        z = base + FH
        box(hid + 'balc', xs[0] - 0.8, xs[-1] + 0.8, -0.75, 0, z + 0.25, z + 0.4, trim, **P)
        box(hid + 'rail', xs[0] - 0.8, xs[-1] + 0.8, -0.78, -0.72, z + 1.3, z + 1.36, IRON(), **P)
        for bx in np.arange(xs[0] - 0.75, xs[-1] + 0.8, 0.22):
            box(f'{hid}bar{bx:.2f}', bx - 0.015, bx + 0.015, -0.77, -0.73, z + 0.4, z + 1.3, IRON(), **P)
    # the roof: pitched, its ridge along the front; dormers in it; chimneys
    rm = {'tiles': TILES, 'tiles2': TILES2, 'slate': SLATE}[roof]()
    pitch = 3.2 if roof == 'slate' else 2.6
    mesh_obj(hid + 'roof', [(-0.35, -0.45, H - 0.1), (w + 0.35, -0.45, H - 0.1), (w + 0.35, d / 2, H + pitch), (-0.35, d / 2, H + pitch),
                            (-0.35, d + 0.45, H - 0.1), (w + 0.35, d + 0.45, H - 0.1)],
             [(0, 1, 2, 3), (3, 2, 5, 4)], rm, **P)
    mesh_obj(hid + 'gables', [(0, 0, H), (0, d, H), (0, d / 2, H + pitch - 0.1), (w, 0, H), (w, d, H), (w, d / 2, H + pitch - 0.1)],
             [(0, 1, 2), (3, 5, 4)], walls, **P)
    if rr.random() < 0.7:
        for x in xs[::max(1, len(xs) // 2)][:2]:
            zb = H + 0.4
            box(f'{hid}dorm{x:.1f}', x - 0.55, x + 0.55, 0.1, 1.6, zb, zb + 1.3, walls, **P)
            box(f'{hid}dormg{x:.1f}', x - 0.35, x + 0.35, 0.06, 0.1, zb + 0.15, zb + 1.1, GLASS(), **P)
            prism_r = mesh_obj(f'{hid}dormr{x:.1f}', [(x - 0.7, -0.05, zb + 1.25), (x + 0.7, -0.05, zb + 1.25), (x, -0.05, zb + 1.85),
                                                       (x - 0.7, 1.7, zb + 1.25), (x + 0.7, 1.7, zb + 1.25), (x, 1.7, zb + 1.85)],
                               [(0, 1, 2), (0, 2, 5, 3), (1, 4, 5, 2)], rm, **P)
    for cx in ((0.45, w - 1.05) if w > 6 else (w - 1.05,)):
        box(f'{hid}chim{cx:.1f}', cx, cx + 0.7, d / 2 - 0.45, d / 2 + 0.45, H, H + pitch + 1.3, walls if not style.startswith('plaster') else RED(), **P)
        box(f'{hid}chimcap{cx:.1f}', cx - 0.08, cx + 0.78, d / 2 - 0.53, d / 2 + 0.53, H + pitch + 1.3, H + pitch + 1.45, trim, **P)
        for k in range(2):
            cylinder(f'{hid}pot{cx:.1f}{k}', 0.11, H + pitch + 1.45, H + pitch + 1.85, cx + 0.2 + k * 0.3, d / 2, TILES(), n=8, **P)
    if rr.random() < 0.25:  # ivy up a corner
        for k in range(10):
            blob(f'{hid}ivy{k}', rr.uniform(-0.2, 1.2), -0.1, rr.uniform(0.3, H * 0.7), rr.uniform(0.35, 0.6), LEAF(), squash=1.0, seed=seed * 7 + k, n=1, **P)
    return root


# ── The streets and the square ──────────────────────────────────────────────
# The square in the middle (|x|, |y| ≤ 11), cobbled; a street leaves it on
# each side, 8 m wide between the house fronts (pavements of stone slabs, setts
# down the middle). Johan comes in by the street off to the bottom right of
# the picture (from the church: its lane past the churchyard).

SQ, ST = 11.0, 4.0
mesh_obj('ground', [(-150, -150, 0), (150, -150, 0), (150, 150, 0), (-150, 150, 0)], [(0, 1, 2, 3)], GRASS(), ground=True)
mesh_obj('square', [(-SQ, -SQ, 0.02), (SQ, -SQ, 0.02), (SQ, SQ, 0.02), (-SQ, SQ, 0.02)], [(0, 1, 2, 3)], COBBLE(), ground=True, walk=True)
for name, (x0, x1, y0, y1) in {'streetE': (SQ, 80, -ST, ST), 'streetW': (-80, -SQ, -ST, ST), 'streetN': (-ST, ST, SQ, 80), 'streetS': (-ST, ST, -80, -SQ)}.items():
    mesh_obj(name, [(x0, y0, 0.02), (x1, y0, 0.02), (x1, y1, 0.02), (x0, y1, 0.02)], [(0, 1, 2, 3)], SETTS(), ground=True, walk=True)
    # pavements along both sides, a kerb at their edge
    if x1 - x0 > y1 - y0:
        for (a, b) in ((y0, y0 + 1.5), (y1 - 1.5, y1)):
            mesh_obj(f'{name}pave{a}', [(x0, a, 0.14), (x1, a, 0.14), (x1, b, 0.14), (x0, b, 0.14)], [(0, 1, 2, 3)], PAVE(), ground=True, walk=True)
            box(f'{name}kerb{a}', x0, x1, (b if a == y0 else a) - 0.12, (b if a == y0 else a) + 0.12, 0, 0.15, STONE())
    else:
        for (a, b) in ((x0, x0 + 1.5), (x1 - 1.5, x1)):
            mesh_obj(f'{name}pave{a}', [(a, y0, 0.14), (b, y0, 0.14), (b, y1, 0.14), (a, y1, 0.14)], [(0, 1, 2, 3)], PAVE(), ground=True, walk=True)
            box(f'{name}kerb{a}', (b if a == x0 else a) - 0.12, (b if a == x0 else a) + 0.12, y0, y1, 0, 0.15, STONE())

# ── The houses ──────────────────────────────────────────────────────────────
# In rows along both sides of each street, their fronts to it. (A house's
# frame: its front faces -y in its own frame, turned by FACING: 'S' faces
# south (-y), 'N' north, 'E' east (+x), 'W' west. We look from the south-west,
# so the fronts facing south and west are the ones we see.) The corner of the
# square nearest us is a little walled garden instead, to keep the square in
# view.

STYLES = ['red', 'yellow', 'rose', 'red', 'plaster', 'yellow', 'rose', 'red', 'yellow', 'plaster2', 'red', 'rose']
ROOFS = ['tiles', 'slate', 'tiles2', 'tiles', 'slate', 'tiles2']
shop_no = {'n': 0}


def row(street, side, seed0, start=SQ, end=38.0, depth=9.0, shops=0):
    """Houses along `street` ('E', 'W', 'N', 'S': which way it leaves the
    square), on its `side` (+1: the north or east side; -1: south or west),
    from `start` to `end` metres out from the middle."""
    pos = start
    k = 0
    while end - pos > 4.0:
        w = min(R.choice([5.4, 6.2, 7.0, 7.8]), end - pos)
        floors = R.choice([2, 3, 3, 3, 4])
        style = STYLES[(seed0 * 2 + k) % len(STYLES)]
        roof = ROOFS[(seed0 * 3 + k) % len(ROOFS)]
        shop = None
        if k < shops:
            shop_no['n'] += 1
            shop = shop_no['n']
        bal = R.random() < 0.35
        lo, hi = pos, pos + w      # (metres out from the middle, along the street)
        if street in 'EW':
            sg = 1 if street == 'E' else -1
            x0, x1 = sorted((sg * lo, sg * hi))
            if side > 0:
                house((x0, ST), 'S', w, depth, floors, style, seed0 * 100 + k, shop, roof, bal)
            else:
                house((x1, -ST), 'N', w, depth, floors, style, seed0 * 100 + k, shop, roof, bal)
        else:
            sg = 1 if street == 'N' else -1
            y0, y1 = sorted((sg * lo, sg * hi))
            if side > 0:
                house((ST, y1), 'W', w, depth, floors, style, seed0 * 100 + k, shop, roof, bal)
            else:
                house((-ST, y0), 'E', w, depth, floors, style, seed0 * 100 + k, shop, roof, bal)
        pos = hi + 0.02
        k += 1


# Only the rows on the far side of each street, their fronts to us: the near
# sides are low brick walls with railings and gardens behind, so the streets
# and the square stay in view.
row('E', +1, 1, shops=1)
row('W', +1, 3, shops=1)
row('N', +1, 5, shops=1)
row('S', +1, 7, shops=1)    # (the street in from the church)


def railing_wall(name, a, b, gate=None):
    """A low brick wall, stone-capped, with iron railings on it, from a to b
    (along x or along y); a gap for a gate at `gate` (distance along it)."""
    a, b = Vector(a), Vector(b)
    along_x = abs(b.x - a.x) > abs(b.y - a.y)
    lo, hi = (min(a.x, b.x), max(a.x, b.x)) if along_x else (min(a.y, b.y), max(a.y, b.y))
    segs = [(lo, hi)] if gate is None else [(lo, lo + gate - 1.0), (lo + gate + 1.0, hi)]
    for i, (s0, s1) in enumerate(segs):
        if s1 - s0 < 0.3:
            continue
        if along_x:
            box(f'{name}{i}', s0, s1, a.y - 0.25, a.y + 0.25, 0, 0.7, RED())
            box(f'{name}{i}cap', s0, s1, a.y - 0.32, a.y + 0.32, 0.7, 0.8, STONE())
            for t in np.arange(s0 + 0.12, s1, 0.25):
                box(f'{name}{i}r{t:.2f}', t - 0.02, t + 0.02, a.y - 0.02, a.y + 0.02, 0.8, 1.6, IRON())
            box(f'{name}{i}rt', s0, s1, a.y - 0.03, a.y + 0.03, 1.55, 1.62, IRON())
        else:
            box(f'{name}{i}', a.x - 0.25, a.x + 0.25, s0, s1, 0, 0.7, RED())
            box(f'{name}{i}cap', a.x - 0.32, a.x + 0.32, s0, s1, 0.7, 0.8, STONE())
            for t in np.arange(s0 + 0.12, s1, 0.25):
                box(f'{name}{i}r{t:.2f}', a.x - 0.02, a.x + 0.02, t - 0.02, t + 0.02, 0.8, 1.6, IRON())
            box(f'{name}{i}rt', a.x - 0.03, a.x + 0.03, s0, s1, 1.55, 1.62, IRON())


# the near sides of the east and north streets, and round the park in the corner nearest us
railing_wall('wallE', (SQ, -ST - 0.3), (60, -ST - 0.3), gate=9)
railing_wall('wallN', (-ST - 0.3, SQ), (-ST - 0.3, 60), gate=9)
railing_wall('wallW', (-SQ, -ST - 0.3), (-60, -ST - 0.3), gate=6)
railing_wall('wallS', (-ST - 0.3, -SQ), (-ST - 0.3, -60), gate=6)
railing_wall('wallSq1', (-SQ, -SQ), (-ST - 0.3, -SQ), gate=3.5)   # (the park's gates on the square)
railing_wall('wallSq2', (-SQ, -SQ), (-SQ, -ST - 0.3), gate=3.5)

# ── The park in the corner nearest us, and gardens behind the other walls ──
# Lawns and gravel walks (walkable), flower beds, trees, benches, and a
# bandstand (a kiosque à musique) in the middle.


GZ = {'z': 0.012}


def gravel(name, x0, x1, y0, y1):
    GZ['z'] += 0.002  # (each a hair higher than the last, where they cross)
    z = GZ['z']
    mesh_obj(name, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [(0, 1, 2, 3)], GRAVEL(), ground=True, walk=True)


PX, PY = -26.0, -26.0   # the bandstand
gravel('pw1', -SQ - 0.3, -ST - 0.3, -SQ - 0.3, -ST - 0.3)          # in at the square's corner
gravel('pw2', PX - 1.5, -SQ + 2.0, PY - 1.5, PY + 1.5)            # (walks out to the bandstand)
gravel('pw3', PX - 1.5, PX + 1.5, PY - 1.5, -SQ + 2.0)
disc('pcircle', PX, PY, 7.0, 0.03, GRAVEL(), n=40, ground=True, walk=True)
gravel('pw4', -ST - 7.0, -ST - 5.0, -60, -SQ)                     # (and from the gates on the streets)
gravel('pw5', -60, -SQ, -ST - 7.0, -ST - 5.0)
# the bandstand: a raised octagon on a stone base, slender iron posts, a pointed roof
cylinder('bsBase', 5.0, 0, 1.0, PX, PY, STONE(), n=8)
cylinder('bsFloor', 5.1, 1.0, 1.15, PX, PY, WOOD(), n=8)
for k in range(8):
    a_ = k * math.pi / 4 + math.pi / 8
    cx_, cy_ = PX + 4.6 * math.cos(a_), PY + 4.6 * math.sin(a_)
    cylinder(f'bsPost{k}', 0.12, 1.15, 4.6, cx_, cy_, mat('bsgreen', '#2e5a44'), n=8)
    for t in np.linspace(0, 1, 7)[1:-1]:
        nx, ny = PX + 4.6 * math.cos(a_ + math.pi / 4), PY + 4.6 * math.sin(a_ + math.pi / 4)
        px_, py_ = cx_ + (nx - cx_) * t, cy_ + (ny - cy_) * t
        box(f'bsRail{k}{t:.2f}', px_ - 0.03, px_ + 0.03, py_ - 0.03, py_ + 0.03, 1.15, 2.1, mat('bsgreen', '#2e5a44'))
cylinder('bsEave', 5.4, 4.6, 4.9, PX, PY, mat('bsgreen', '#2e5a44'), n=8)
cone('bsRoof', 5.6, 4.9, 7.6, PX, PY, SLATE(), n=8, rot=math.pi / 8)
blob('bsFinial', PX, PY, 7.8, 0.25, GILT(), seed=5, n=1)
# flower beds round its circle, trees, benches
for k in range(8):
    a_ = k * math.pi / 4
    bx, by = PX + 9.5 * math.cos(a_), PY + 9.5 * math.sin(a_)
    if math.hypot(bx - (-SQ), by - (-SQ)) < 8 or abs(by - PY) < 1.6 and bx > PX or abs(bx - PX) < 1.6 and by > PY:
        continue
    for f in range(9):
        blob(f'pbed{k}{f}', bx + R.uniform(-1.4, 1.4), by + R.uniform(-1.4, 1.4), 0.25, 0.32, FLOWERS[(k + f) % 4](), squash=0.7, seed=1000 + k * 20 + f, n=0)
        blob(f'pbedl{k}{f}', bx + R.uniform(-1.4, 1.4), by + R.uniform(-1.4, 1.4), 0.15, 0.32, LEAF(), squash=0.6, seed=1100 + k * 20 + f, n=0)
# ── On the square: the fountain, plane trees, the cafe's terrace, benches, lamps ──


def plane_tree(name, x, y, s=1.0, seed=0):
    """A plane tree: a pale mottled trunk, a big round crown of lumps."""
    cylinder(name + 'Trunk', 0.32 * s, 0, 4.8 * s, x, y, BARK(), n=10)
    rr = random.Random(seed)
    blob(name + 'Top', x, y, 7.0 * s, 2.9 * s, LEAF(), squash=0.8, seed=seed, n=3)
    for k in range(6):
        a = rr.random() * math.tau
        blob(f'{name}L{k}', x + math.cos(a) * 2.1 * s, y + math.sin(a) * 2.1 * s, (6.0 + rr.random() * 1.8) * s, (1.5 + rr.random() * 0.6) * s, LEAF(), seed=seed + k + 1, n=3)


# the fountain: an octagonal stone basin, a column with a bowl, water
cylinder('basinStep', 3.9, 0, 0.2, 0, 0, STONE(), n=8)
cylinder('basin', 3.5, 0.2, 0.95, 0, 0, STONE(), n=8)
cylinder('basinLip', 3.65, 0.95, 1.08, 0, 0, STONE(), n=8)
cylinder('basinIn', 3.2, 0.3, 0.9, 0, 0, WATER(), n=8)
cylinder('col', 0.5, 0.9, 2.2, 0, 0, STONE(), n=8)
cylinder('bowl', 1.6, 2.2, 2.55, 0, 0, STONE(), n=16)
cylinder('bowlW', 1.45, 2.52, 2.57, 0, 0, WATER(), n=16)
cylinder('col2', 0.28, 2.55, 3.6, 0, 0, STONE(), n=8)
cylinder('bowl2', 0.8, 3.6, 3.82, 0, 0, STONE(), n=12)
cylinder('bowl2W', 0.7, 3.8, 3.84, 0, 0, WATER(), n=12)
cylinder('top', 0.14, 3.82, 4.5, 0, 0, STONE(), n=8)
blob('finial', 0, 0, 4.62, 0.2, GILT(), seed=3, n=1)
for k in range(8):  # water falling from the bowls
    a_ = k * math.pi / 4
    for rr_, z0, z1 in ((1.6, 0.9, 2.4), (0.8, 2.5, 3.7)):
        box(f'fall{k}{rr_}', rr_ * math.cos(a_) - 0.05, rr_ * math.cos(a_) + 0.05, rr_ * math.sin(a_) - 0.05, rr_ * math.sin(a_) + 0.05, z0, z1,
            mat('falling', '#c8e4f4', rough=0.1, emit=('#d8f0ff', 0.2)))
TREES = [(-8, 8), (8, 8), (8, -8), (-17, -40), (-40, -17), (-36, -36), (-14, -20), (-20, -14),
         (20, -12), (28, -20), (-12, 22), (-20, 28)]  # (on the square, in the park, in the gardens)
for k, (x, y) in enumerate(TREES):
    plane_tree(f'plane{k}', x, y, 1.0, seed=40 + k * 9)
# the cafe's terrace, on the square's top side: little round tables and chairs, parasols
for k, (tx_, ty_) in enumerate([(-6.5, 9.2), (-3.0, 9.4), (1.0, 9.2), (4.5, 9.4)]):
    cylinder(f'tbl{k}', 0.45, 0.72, 0.76, tx_, ty_, CLOTH(), n=12)
    cylinder(f'tblLeg{k}', 0.05, 0, 0.72, tx_, ty_, IRON(), n=6)
    for c, (dx, dy) in enumerate(((-0.75, 0), (0.75, 0))):
        box(f'chair{k}{c}', tx_ + dx - 0.22, tx_ + dx + 0.22, ty_ + dy - 0.22, ty_ + dy + 0.22, 0.42, 0.48, mat('rattan', '#c8a060'))
        box(f'chairB{k}{c}', tx_ + dx - 0.22 + (0.38 if dx > 0 else 0), tx_ + dx - 0.16 + (0.38 if dx > 0 else 0), ty_ - 0.22, ty_ + 0.22, 0.48, 1.0, mat('rattan', '#c8a060'))
        for lx in (-0.18, 0.18):
            box(f'chairL{k}{c}{lx}', tx_ + dx + lx - 0.02, tx_ + dx + lx + 0.02, ty_ + dy - 0.02, ty_ + dy + 0.02, 0, 0.42, IRON())
    if k % 2 == 0:
        cylinder(f'pole{k}', 0.04, 0.76, 2.4, tx_, ty_, IRON(), n=6)
        cone(f'parasol{k}', 1.5, 2.15, 2.75, tx_, ty_, AWNINGS[k // 2 % 3](), n=10)
# benches and lamps round the square
for k, (bx, by, rot) in enumerate([(9.4, 2.5, 90), (9.4, -2.5, 90), (2.5, -9.4, 0), (PX + 8.0, PY + 3.0, 90), (PX + 3.0, PY + 8.0, 0)]):
    sb = box(f'bseat{k}', -0.9, 0.9, -0.25, 0.25, 0.42, 0.5, WOOD())
    bb = box(f'bback{k}', -0.9, 0.9, 0.2, 0.28, 0.5, 0.95, WOOD())
    for o in (sb, bb):
        o.location = (bx, by, 0)
        o.rotation_euler = Euler((0, 0, math.radians(rot + (180 if by < 0 else 0))))
LAMPS = [(10.2, 10.2), (-10.2, 10.2), (10.2, -10.2), (ST + 0.8, -22), (ST + 0.8, 22), (22, ST + 0.8), (-22, ST + 0.8), (PX + 6.5, PY + 6.5)]
for k, (lx, ly) in enumerate(LAMPS):
    cylinder(f'lp{k}', 0.1, 0, 3.6, lx, ly, IRON(), n=8)
    box(f'lh{k}', lx - 0.25, lx + 0.25, ly - 0.25, ly + 0.25, 3.6, 4.2, mat('lampglass', '#f4e8b8', emit=('#f8e0a0', 0.3)))
    cone(f'lc{k}', 0.38, 4.2, 4.55, lx, ly, IRON(), n=4, rot=math.pi / 4)
# odds and ends: barrels by a shop, a handcart, flower tubs at doors
for k, (x, y) in enumerate([(ST + 1.0, -14.5), (ST + 1.0, -15.4), (16, ST + 0.9)]):
    cylinder(f'barrel{k}', 0.35, 0.14, 1.0, x, y, WOOD(), n=12)
box('cartBed', 13.2, 15.4, -2.6, -1.4, 0.7, 0.95, WOOD())
for k, x in enumerate((13.5, 15.1)):
    cylinder(f'wheel{k}', 0.5, 0, 0.1, x, -2.65, IRON(), n=12).rotation_euler = Euler((math.radians(90), 0, 0))
for k, (x, y) in enumerate([(ST + 0.6, 17.5), (ST + 0.6, 24.0), (20.0, ST + 0.6), (-17.0, ST + 0.6), (ST + 0.6, -19.5)]):
    cylinder(f'tub{k}', 0.32, 0.14, 0.62, x, y, mat('tub', '#9a5a3a'), n=10)
    blob(f'tubf{k}', x, y, 0.85, 0.38, FLOWERS[k % 4](), squash=0.8, seed=600 + k, n=1)

# ── Rendering ───────────────────────────────────────────────────────────────
# Two renders: the picture, and each thing in a flat colour of its own (its
# index: for a fine line round things, and to find the walkable ground).

bpy.context.view_layer.update()
tmp = Path(tempfile.mkdtemp())
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_depth = '8'
scene.render.filepath = str(tmp / 'beauty.png')
bpy.ops.render.render(write_still=True)
print('rendered')
if '--crop' in sys.argv:  # (just the bit asked for, as rendered)
    Image.open(tmp / 'beauty.png').save((OUT or tmp) / 'crop.png')
    sys.exit(0)

ids = bpy.data.materials.new('ids')
ids.use_nodes = True
nt = ids.node_tree
for n_ in list(nt.nodes):
    nt.nodes.remove(n_)
info = nt.nodes.new('ShaderNodeObjectInfo')
lo = nt.nodes.new('ShaderNodeMath')
lo.operation = 'MODULO'
lo.inputs[1].default_value = 256
div = nt.nodes.new('ShaderNodeMath')
div.operation = 'DIVIDE'
div.inputs[1].default_value = 256
hi = nt.nodes.new('ShaderNodeMath')
hi.operation = 'FLOOR'
s_lo = nt.nodes.new('ShaderNodeMath')
s_lo.operation = 'DIVIDE'
s_lo.inputs[1].default_value = 255
s_hi = nt.nodes.new('ShaderNodeMath')
s_hi.operation = 'DIVIDE'
s_hi.inputs[1].default_value = 255
nt.links.new(info.outputs['Object Index'], lo.inputs[0])
nt.links.new(info.outputs['Object Index'], div.inputs[0])
nt.links.new(div.outputs[0], hi.inputs[0])
nt.links.new(lo.outputs[0], s_lo.inputs[0])
nt.links.new(hi.outputs[0], s_hi.inputs[0])
comb = nt.nodes.new('ShaderNodeCombineColor')
nt.links.new(s_lo.outputs[0], comb.inputs[0])
nt.links.new(s_hi.outputs[0], comb.inputs[1])
em = nt.nodes.new('ShaderNodeEmission')
nt.links.new(comb.outputs[0], em.inputs['Color'])
out_ = nt.nodes.new('ShaderNodeOutputMaterial')
nt.links.new(em.outputs[0], out_.inputs['Surface'])
scene.view_layers[0].material_override = ids
scene.view_settings.view_transform = 'Raw'
scene.cycles.samples = 1
scene.cycles.use_denoising = False
scene.cycles.filter_width = 0.01
bg.inputs['Strength'].default_value = 0
scene.render.filepath = str(tmp / 'ids.png')
bpy.ops.render.render(write_still=True)

# ── The picture ─────────────────────────────────────────────────────────────

W_OUT, H_OUT = int(W_PX * PREVIEW_SCALE), int(H_PX * PREVIEW_SCALE)
beauty = Image.open(tmp / 'beauty.png').convert('RGB')
idimg = np.asarray(Image.open(tmp / 'ids.png').convert('RGB')).astype(int)
idx_full = idimg[..., 0] + idimg[..., 1] * 256
idx = idx_full[SS // 2::SS, SS // 2::SS][:H_OUT, :W_OUT]
pic = beauty.resize((W_OUT, H_OUT), Image.Resampling.LANCZOS)
px = np.asarray(pic).astype(float)
px = np.clip((px - 128) * 1.06 + 128 + np.array([4, 2, -4]), 0, 255)  # a touch warmer
# a fine dark line round things (not between bits of ground), lighter than the pixel art's
solid = (idx > 0) & (idx < WALK_INDEX)
edge = np.zeros_like(solid)
for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
    edge |= solid & (np.roll(np.roll(idx, dy, 0), dx, 1) != idx)
px[edge] = px[edge] * 0.55 + np.array([46, 29, 12]) * 0.45
pic = Image.fromarray(px.astype(np.uint8)).filter(ImageFilter.UnsharpMask(radius=1.2, percent=40, threshold=2))
dest = OUT or ROOT / 'public/assets'
pic.save(dest / 'oldtown.jpg', quality=90)
print('picture saved')

# ── Where he walks, and the spots the game needs ───────────────────────────

walk = idx >= WALK_INDEX
CELL = 8
full = walk if PREVIEW_SCALE == 1 else np.repeat(np.repeat(walk, 2, 0), 2, 1)
rows, cols = full.shape[0] // CELL, full.shape[1] // CELL
grid = full[:rows * CELL, :cols * CELL].reshape(rows, CELL, cols, CELL).mean((1, 3)) >= 0.5


def to_px(p):
    co = world_to_camera_view(scene, cam, Vector(p))
    return round(co.x * W_PX), round((1 - co.y) * H_PX)


centre = to_px((0, -6, 0))
start = (centre[1] // CELL, centre[0] // CELL)
if not grid[start]:
    ys, xs = np.nonzero(grid)
    k = np.argmin((ys - start[0]) ** 2 + (xs - start[1]) ** 2)
    start = (ys[k], xs[k])
keep = np.zeros_like(grid)
keep[start] = True
q = deque([start])
while q:
    r_, c_ = q.popleft()
    for rr_, cc_ in ((r_ + 1, c_), (r_ - 1, c_), (r_, c_ + 1), (r_, c_ - 1)):
        if 0 <= rr_ < rows and 0 <= cc_ < cols and grid[rr_, cc_] and not keep[rr_, cc_]:
            keep[rr_, cc_] = True
            q.append((rr_, cc_))
data = base64.b64encode(np.packbits(keep.ravel()).tobytes()).decode()
(OUT / 'oldtownMask.js' if OUT else ROOT / 'src/oldtownMask.js').write_text(
    '// Generated by scripts/render-oldtown.py — do not edit by hand.\n'
    '// Walkable cells (the streets, their pavements and the square) as a row-major, MSB-first bitset, base64.\n'
    f'export const CELL = {CELL};\n'
    f'export const COLS = {cols};\n'
    f'export const ROWS = {rows};\n'
    f"export const DATA = '{data}';\n"
)
print(f'mask: {cols}x{rows} cells, {int(keep.sum())} walkable')
print('square middle:', to_px((0, -6, 0)))
print('streets out (E, W, N, S) at 30 m:', [to_px(p) for p in ((30, 0, 0), (-30, 0, 0), (0, 30, 0), (0, -30, 0))])
print('right edge, walkable rows:', [r_ * CELL for r_ in range(rows) if keep[r_, cols - 1]][:2], [r_ * CELL for r_ in range(rows) if keep[r_, cols - 1]][-2:])
print('lamps (lantern, foot):', [(to_px((x, y, 3.9)), to_px((x, y, 0))) for x, y in LAMPS])
print('fountain:', to_px((0, 0, 1)))
