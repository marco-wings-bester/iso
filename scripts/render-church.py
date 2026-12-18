#!/usr/bin/env python3
"""Model and render the village church (the screen off the bottom right of
the town: src/ChurchScene.js) in Blender, as the game's other pictures look:
seen from above at a slant, lit from the top left, then made pixel art (cut
down to 3 px per pixel, a limited palette, dark outlines round things).

  public/assets/church.jpg   the picture (1410 × 2550)
  src/churchMask.js          where Johan can walk (the path and the square)
  (and the spots the game needs: printed at the end, picture px)

Run with Blender's Python module (pip install bpy, on Python 3.11):
  python3.11 scripts/render-church.py [--preview]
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
from mathutils import Vector, Euler
from bpy_extras.object_utils import world_to_camera_view
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PREVIEW = '--preview' in sys.argv
OUT = Path(sys.argv[sys.argv.index('--out') + 1]) if '--out' in sys.argv else ROOT
BASE_W, BASE_H = 470, 850          # pixel-art pixels
PX = 3                             # picture px per pixel (like the other pictures)
SS = 1 if PREVIEW else 2           # rendered at SS × the pixel art, then cut down
R = random.Random(7)

# ── Scene ───────────────────────────────────────────────────────────────────

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 16 if PREVIEW else 64
scene.cycles.use_denoising = True
scene.render.resolution_x = BASE_W * SS
scene.render.resolution_y = BASE_H * SS
scene.render.film_transparent = False
scene.render.dither_intensity = 0  # (no noise: the index render must be exact)
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'
scene.view_layers[0].use_pass_object_index = True
scene.view_layers[0].use_pass_z = True

world = bpy.data.worlds.new('sky')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs['Color'].default_value = (0.72, 0.76, 0.82, 1)
bg.inputs['Strength'].default_value = 0.7

sun_data = bpy.data.lights.new('sun', 'SUN')
sun_data.energy = 3.2
sun_data.angle = math.radians(12)
sun_data.color = (1.0, 0.94, 0.82)
sun = bpy.data.objects.new('sun', sun_data)
scene.collection.objects.link(sun)
# from the top left of the picture: west and north of the camera's view, high up
sun.rotation_euler = Euler((math.radians(38), 0, math.radians(-66)), 'XYZ')

ELEV = 37                     # the camera's slant (degrees above the ground)
ORTHO = 80.0                  # metres the picture spans, top to bottom
CENTRE = Vector((0, 16, 0))   # the ground in the middle of the picture
cam_data = bpy.data.cameras.new('cam')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = ORTHO
cam_data.clip_end = 1000
cam = bpy.data.objects.new('cam', cam_data)
scene.collection.objects.link(cam)
pitch = math.radians(90 - ELEV)
cam.rotation_euler = Euler((pitch, 0, 0), 'XYZ')
cam.location = CENTRE + Vector((0, -math.sin(pitch), math.cos(pitch))) * 200
scene.camera = cam

# ── Materials ───────────────────────────────────────────────────────────────

MATS = {}


def hexrgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c) + (1,)


def mat(name, base, rough=0.85, noise=0.0, scale=4.0, dark=None, pattern=None, emit=None):
    """A material: `base` colour, with `noise` of variation towards `dark`, or
    a `pattern` ('brick' stones, 'tiles' roof rows, 'cobble' stones, 'stripes')."""
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = rough
    coord = nt.nodes.new('ShaderNodeTexCoord')
    colour = None
    if pattern == 'brick':
        b = nt.nodes.new('ShaderNodeTexBrick')
        b.inputs['Scale'].default_value = scale
        b.inputs['Mortar Size'].default_value = 0.04
        b.inputs['Color1'].default_value = hexrgb(base)
        b.inputs['Color2'].default_value = hexrgb(dark or base)
        b.inputs['Mortar'].default_value = hexrgb('#8a7a62')
        b.offset = 0.5
        # courses running round the walls: across (x + y) and up (z)
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        add = nt.nodes.new('ShaderNodeMath')
        add.operation = 'ADD'
        uv = nt.nodes.new('ShaderNodeCombineXYZ')
        nt.links.new(coord.outputs['Object'], sep.inputs[0])
        nt.links.new(sep.outputs['X'], add.inputs[0])
        nt.links.new(sep.outputs['Y'], add.inputs[1])
        nt.links.new(add.outputs[0], uv.inputs['X'])
        nt.links.new(sep.outputs['Z'], uv.inputs['Y'])
        nt.links.new(uv.outputs[0], b.inputs['Vector'])
        colour = b.outputs['Color']
    elif pattern in ('tiles', 'stripes'):
        w = nt.nodes.new('ShaderNodeTexWave')
        w.wave_type = 'BANDS'
        w.bands_direction = 'Z' if pattern == 'tiles' else 'X'
        w.inputs['Scale'].default_value = scale
        w.inputs['Distortion'].default_value = 0.4 if pattern == 'tiles' else 0
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].color = hexrgb(dark or base)
        ramp.color_ramp.elements[1].color = hexrgb(base)
        ramp.color_ramp.elements[0].position = 0.35
        ramp.color_ramp.elements[1].position = 0.55
        nt.links.new(coord.outputs['Object'], w.inputs['Vector'])
        nt.links.new(w.outputs['Fac'], ramp.inputs['Fac'])
        colour = ramp.outputs['Color']
    elif pattern == 'cobble':
        v = nt.nodes.new('ShaderNodeTexVoronoi')
        v.feature = 'DISTANCE_TO_EDGE'
        v.inputs['Scale'].default_value = scale
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].color = hexrgb(dark or base)
        ramp.color_ramp.elements[1].color = hexrgb(base)
        ramp.color_ramp.elements[0].position = 0.02
        ramp.color_ramp.elements[1].position = 0.08
        nt.links.new(coord.outputs['Generated'], v.inputs['Vector'])
        nt.links.new(v.outputs['Distance'], ramp.inputs['Fac'])
        colour = ramp.outputs['Color']
    elif noise:
        n = nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = 3
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].color = hexrgb(dark or base)
        ramp.color_ramp.elements[1].color = hexrgb(base)
        ramp.color_ramp.elements[0].position = 0.5 - noise / 2
        ramp.color_ramp.elements[1].position = 0.5 + noise / 2
        nt.links.new(coord.outputs['Object'], n.inputs['Vector'])
        nt.links.new(n.outputs['Fac'], ramp.inputs['Fac'])
        colour = ramp.outputs['Color']
    if colour is not None:
        nt.links.new(colour, bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = hexrgb(base)
    if emit:
        bsdf.inputs['Emission Color'].default_value = hexrgb(emit[0])
        bsdf.inputs['Emission Strength'].default_value = emit[1]
    MATS[name] = m
    return m


STONE = lambda: mat('stone', '#f2dcae', pattern='brick', scale=0.6, dark='#dcc292')
TOWER = lambda: mat('tower', '#ecd4a4', pattern='brick', scale=0.6, dark='#d6ba8a')
ROOF = lambda: mat('roof', '#cc6a3e', pattern='tiles', scale=1.3, dark='#8a3a20', rough=0.7)
SLATE = lambda: mat('slate', '#5e6a80', pattern='tiles', scale=1.6, dark='#3a4254', rough=0.5)
DARK = lambda: mat('dark', '#2a2028', rough=1)
GLASS = lambda: mat('glass', '#4a6ab8', noise=0.9, scale=14, dark='#b83a4a', rough=0.2, emit=('#6a5ac8', 0.6))
WOOD = lambda: mat('wood', '#7a4a28', pattern='stripes', scale=6, dark='#5a3418')
GRASS = lambda: mat('grass', '#82a84a', noise=0.5, scale=0.35, dark='#6e963e')
LAWN = lambda: mat('lawn', '#7aae4a', noise=0.6, scale=2.5, dark='#62963a')
PATH = lambda: mat('path', '#e4c08a', noise=0.4, scale=0.6, dark='#d2ac74')
COBBLE = lambda: mat('cobble', '#d8c8a8', pattern='cobble', scale=40, dark='#9a8a70')
LEAF = lambda: mat('leaf', '#5e9238', noise=0.7, scale=1.6, dark='#406e2a', rough=0.9)
CYPRESS = lambda: mat('cypress', '#3e6e34', noise=0.7, scale=4, dark='#2a5226')
BARK = lambda: mat('bark', '#6a4a30', rough=1)
GREY = lambda: mat('grey', '#a8a8a0', noise=0.5, scale=6, dark='#8a8a84')
WALL = lambda: mat('wall', '#c8b898', pattern='brick', scale=4, dark='#aa9a7a')
IRON = lambda: mat('iron', '#2e2e34', rough=0.4)
GOLD = lambda: mat('gold', '#e8c050', rough=0.3)
FLOWERS = [lambda c=c: mat('flower' + c, c, rough=0.8) for c in ('#f4f0e0', '#f0c040', '#e06a8a', '#a87ad8', '#e8603a')]

# ── Building blocks ─────────────────────────────────────────────────────────

INDEX = {'n': 0}
WALK_INDEX = 10000
GROUND = set()  # objects that are the ground (no outlines between them)
WALK = set()    # objects Johan can walk on


def link(obj, material=None, ground=False, walk=False, parent=None):
    scene.collection.objects.link(obj)
    if material is not None:
        obj.data.materials.append(material)
    if ground:
        obj.pass_index = WALK_INDEX + len(WALK) if walk else 0  # (the walkable ground: its own range)
        GROUND.add(obj.name)
    else:
        INDEX['n'] += 1
        obj.pass_index = INDEX['n']
    if walk:
        WALK.add(obj.name)
    if parent is not None:
        obj.parent = parent
    return obj


def mesh_obj(name, verts, faces, material=None, **kw):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    return link(bpy.data.objects.new(name, me), material, **kw)


def box(name, x0, x1, y0, y1, z0, z1, material=None, **kw):
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return mesh_obj(name, v, f, material, **kw)


def prism_roof(name, x0, x1, y0, y1, z_eave, z_ridge, material, **kw):
    """A pitched roof, its ridge along y."""
    xm = (x0 + x1) / 2
    v = [(x0, y0, z_eave), (x1, y0, z_eave), (xm, y0, z_ridge), (x0, y1, z_eave), (x1, y1, z_eave), (xm, y1, z_ridge)]
    f = [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)]
    return mesh_obj(name, v, f, material, **kw)


def arch_shape(w, h, n=10):
    """An arched opening's outline (w wide, h tall to the top of its arch), in (u, v)."""
    r = w / 2
    pts = [(-r, 0), (r, 0), (r, h - r)]
    pts += [(r * math.cos(a), h - r + r * math.sin(a)) for a in [math.pi * i / n for i in range(1, n)]]
    pts += [(-r, h - r)]
    return pts


def arch_on(name, face, w, h, material, inset=0.03, **kw):
    """An arched window or door on a wall: face = (its middle at the foot, along, out) vectors."""
    o, a, out = face
    up = Vector((0, 0, 1))
    pts = [o + a * u + up * v + out * inset for u, v in arch_shape(w, h)]
    return mesh_obj(name, pts, [list(range(len(pts)))], material, **kw)


def cylinder(name, r, z0, z1, x, y, material, n=24, cap=True, **kw):
    v = [(x + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n), z) for z in (z0, z1) for i in range(n)]
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    if cap:
        f += [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    return mesh_obj(name, v, f, material, **kw)


def cone(name, r, z0, z1, x, y, material, n=24, rot=0.0, **kw):
    v = [(x + r * math.cos(2 * math.pi * i / n + rot), y + r * math.sin(2 * math.pi * i / n + rot), z0) for i in range(n)] + [(x, y, z1)]
    f = [(i, (i + 1) % n, n) for i in range(n)] + [tuple(range(n - 1, -1, -1))]
    return mesh_obj(name, v, f, material, **kw)


def blob(name, x, y, z, r, material, squash=1.0, seed=0, n=2, **kw):
    """A lumpy ball (a tree's leaves, a bush)."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=n + 1, radius=r, location=(x, y, z))
    o = bpy.context.active_object
    bpy.context.collection.objects.unlink(o)
    rr = random.Random(seed)
    for v in o.data.vertices:
        k = 1 + (rr.random() - 0.5) * 0.28
        v.co = Vector((v.co.x * k, v.co.y * k, v.co.z * k * squash))
    o.name = name
    o.data.materials.append(material)
    return link(o, None, **kw)


def strip(name, pts, width, z, material, **kw):
    """A flat band along `pts` (a path), `width` wide, at height z."""
    left, right = [], []
    for i, p in enumerate(pts):
        a = Vector(pts[max(i - 1, 0)])
        b = Vector(pts[min(i + 1, len(pts) - 1)])
        d = (b - a).normalized()
        nrm = Vector((-d.y, d.x))
        left.append((p[0] + nrm.x * width / 2, p[1] + nrm.y * width / 2, z))
        right.append((p[0] - nrm.x * width / 2, p[1] - nrm.y * width / 2, z))
    v = left + right
    n = len(pts)
    f = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
    return mesh_obj(name, v, [tuple(reversed(q)) for q in f], material, **kw)


def smooth(pts, steps=6):
    """Catmull-Rom through the points."""
    out = []
    P = [pts[0]] + pts + [pts[-1]]
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = (Vector(P[j]) for j in (i - 1, i, i + 1, i + 2))
        for s in range(steps):
            t = s / steps
            out.append(tuple(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)))
    out.append(tuple(P[-2]))
    return out


def disc(name, x, y, r, z, material, n=40, sx=1.0, **kw):
    v = [(x + r * sx * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n), z) for i in range(n)]
    return mesh_obj(name, v, [tuple(range(n))], material, **kw)


# ── The church ──────────────────────────────────────────────────────────────
# Built in its own frame (x across its front, y back along the nave, the
# front at y = 0 facing the camera), then turned a little (YAW) and placed.

YAW = math.radians(-22)
AT = Vector((3, 20, 0))
church = bpy.data.objects.new('church', None)
scene.collection.objects.link(church)
church.location = AT
church.rotation_euler = Euler((0, 0, YAW))


def C(**kw):
    return dict(parent=church, **kw)


W, L, H = 5.6, 24.0, 9.0           # half width, length, wall height of the nave
box('nave', -W, W, 0, L, 0, H, STONE(), **C())
prism_roof('naveRoof', -W - 0.8, W + 0.8, -0.4, L + 0.4, H - 0.5, H + 6.0, ROOF(), **C())
# buttresses down the sides, tall arched windows between them
for i, y in enumerate([5.0, 10.5, 16.0]):
    for s_ in (-1, 1):
        box(f'butt{i}{s_}', s_ * W - (0.9 if s_ < 0 else 0), s_ * W + (0.9 if s_ > 0 else 0), y - 0.5, y + 0.5, 0, 6.8, STONE(), **C())
        mesh_obj(f'buttTop{i}{s_}', [(s_ * W, y - 0.5, 6.8), (s_ * (W + 0.9), y - 0.5, 6.8), (s_ * W, y - 0.5, 8.2),
                                     (s_ * W, y + 0.5, 6.8), (s_ * (W + 0.9), y + 0.5, 6.8), (s_ * W, y + 0.5, 8.2)],
                 [(0, 1, 2), (3, 5, 4), (1, 4, 5, 2), (0, 3, 4, 1)], STONE(), **C())
for i, y in enumerate([2.6, 7.7, 13.2, 18.8]):
    for s_ in (-1, 1):
        arch_on(f'win{i}{s_}', (Vector((s_ * W, y, 3.0)), Vector((0, 1, 0)), Vector((s_, 0, 0))), 1.4, 4.0, GLASS(), **C())
# the apse at the back: a half round, its own roof
cylinder('apse', 4.8, 0, H - 1.2, 0, L, STONE(), n=28, **C())
cone('apseRoof', 5.5, H - 1.6, H + 3.0, 0, L, ROOF(), n=28, **C())
for i, a_ in enumerate([-45, 0, 45]):
    ang = math.radians(90 + a_)
    o = Vector((4.82 * math.cos(ang), L + 4.82 * math.sin(ang), 2.8))
    along = Vector((-math.sin(ang), math.cos(ang), 0))
    arch_on(f'apseWin{i}', (o, along, Vector((math.cos(ang), math.sin(ang), 0))), 1.2, 3.2, GLASS(), **C())
# the front of the nave either side of the tower, and its gable above
mesh_obj('gable', [(-W, 0, H), (W, 0, H), (0, 0, H + 5.6)], [(0, 1, 2)], STONE(), **C())
# the bell tower over the entrance: square, a band, arched openings for the
# bells near the top, a cornice, and its slate spire with a gilt cross
T, TY0, TY1, TH = 3.4, -6.4, 0.4, 20.0
box('tower', -T, T, TY0, TY1, 0, TH, TOWER(), **C())
box('band1', -T - 0.25, T + 0.25, TY0 - 0.25, TY1, 7.2, 7.7, STONE(), **C())
box('band2', -T - 0.25, T + 0.25, TY0 - 0.25, TY1, 13.0, 13.5, STONE(), **C())
box('cornice', -T - 0.4, T + 0.4, TY0 - 0.4, TY1 + 0.4, TH - 0.6, TH, STONE(), **C())
front_face = (Vector((0, TY0, 0)), Vector((1, 0, 0)), Vector((0, -1, 0)))
side_faces = [(Vector((T, (TY0 + TY1) / 2, 0)), Vector((0, 1, 0)), Vector((1, 0, 0))),
              (Vector((-T, (TY0 + TY1) / 2, 0)), Vector((0, -1, 0)), Vector((-1, 0, 0)))]
for side, (o, a_, out) in enumerate([front_face] + side_faces):
    for k in (-1, 1):
        arch_on(f'belfry{side}{k}', (o + a_ * (k * 1.35) + Vector((0, 0, 14.6)), a_, out), 1.1, 3.8, DARK(), **C())
for side, (o, a_, out) in enumerate(side_faces):
    arch_on(f'towerWin{side}', (o + Vector((0, 0, 9.0)), a_, out), 0.7, 2.4, DARK(), **C())
# the portal: steps up to it, a deep stone arch round the door
box('step1', -3.0, 3.0, TY0 - 1.5, TY0, 0, 0.3, STONE(), **C())
box('step2', -2.4, 2.4, TY0 - 0.8, TY0, 0.3, 0.6, STONE(), **C())
arch_on('portalFrame', (Vector((0, TY0, 0.6)), Vector((1, 0, 0)), Vector((0, -1, 0))), 4.0, 5.4, DARK(), inset=0.02, **C())
arch_on('portalArch', (Vector((0, TY0, 0.6)), Vector((1, 0, 0)), Vector((0, -1, 0))), 3.5, 5.0, STONE(), inset=0.035, **C())
arch_on('door', (Vector((0, TY0, 0.6)), Vector((1, 0, 0)), Vector((0, -1, 0))), 2.9, 4.4, WOOD(), inset=0.05, **C())
# the clock above it
cf = disc('clockFrame', 0, 0, 1.25, 0, DARK(), **C())
cl = disc('clock', 0, 0, 1.0, 0, mat('clockface', '#f4ecd8'), **C())
cf.rotation_euler = cl.rotation_euler = Euler((math.radians(90), 0, 0))
cf.location = Vector((0, TY0 - 0.03, 10.3))
cl.location = Vector((0, TY0 - 0.05, 10.3))
box('hand1', -0.06, 0.06, TY0 - 0.09, TY0 - 0.07, 10.3, 11.0, DARK(), **C())
box('hand2', 0.0, 0.55, TY0 - 0.09, TY0 - 0.07, 10.24, 10.36, DARK(), **C())
cone('spire', T * 1.4, TH, TH + 13.0, 0, (TY0 + TY1) / 2, SLATE(), n=4, rot=math.pi / 4, **C())
box('crossV', -0.12, 0.12, (TY0 + TY1) / 2 - 0.12, (TY0 + TY1) / 2 + 0.12, TH + 12.8, TH + 15.4, GOLD(), **C())
box('crossH', -0.75, 0.75, (TY0 + TY1) / 2 - 0.12, (TY0 + TY1) / 2 + 0.12, TH + 14.4, TH + 14.7, GOLD(), **C())
tx, ty = 0, (TY0 + TY1) / 2
DOOR_AT = (0, TY0 - 1.6)  # the foot of its steps


def P(x, y):
    """A point in the church's frame, in the world (on the ground)."""
    return church.matrix_world @ Vector((x, y, 0))


bpy.context.view_layer.update()

# ── The grounds ─────────────────────────────────────────────────────────────

mesh_obj('ground', [(-120, -120, 0), (120, -120, 0), (120, 160, 0), (-120, 160, 0)], [(0, 1, 2, 3)], GRASS(), ground=True)
# the square in front of the church, cobbled
front = P(0, -14)
disc('square', front.x, front.y, 10.5, 0.03, COBBLE(), n=48, sx=1.15, ground=True, walk=True)
# the path in from the town (off the top, on the left), down to the square
PATH_PTS = [(-19, 92), (-17, 76), (-18, 62), (-15, 46), (-13, 32), (-10, 20), (front.x - 6, front.y + 6)]
strip('path', smooth(PATH_PTS), 4.6, 0.025, PATH(), ground=True, walk=True)
# and a lane off the bottom right (not walkable: into the countryside)
strip('lane', smooth([(front.x + 4, front.y - 9), (5, -14), (9, -30), (13, -48), (16, -70)]), 3.4, 0.02, PATH(), ground=True)
# the churchyard: a low wall round it (to the left of and behind the church), gravestones and crosses
YARD = (7.0, 19.5, -28, -6)  # x0, x1, y0, y1 (to the right of the square, below)


def wall(name, a, b, h=1.1, t=0.6):
    a, b = Vector(a), Vector(b)
    d = (b - a)
    ln = d.length
    o = box(name, 0, ln, -t / 2, t / 2, 0, h, WALL())
    o.location = (a.x, a.y, 0)
    o.rotation_euler = Euler((0, 0, math.atan2(d.y, d.x)))
    return o


x0, x1, y0, y1 = YARD
wall('yardW', (x1, y0), (x1, y1))
wall('yardN', (x0, y1), (x1, y1))
wall('yardS', (x0, y0), (x1, y0))
wall('yardE1', (x0, y0), (x0, y0 + 8))
wall('yardE2', (x0, y0 + 12), (x0, y1))   # (its gate, on the lane)
for i, gy in enumerate(np.arange(y0 + 3.0, y1 - 1.0, 3.4)):
    for j, gx in enumerate(np.arange(x0 + 2.2, x1 - 1.2, 2.9)):
        gx += (R.random() - 0.5) * 0.4
        gy2 = gy + (R.random() - 0.5) * 0.5
        if R.random() < 0.15:
            continue
        if R.random() < 0.35:   # a cross
            box(f'gcv{i}{j}', gx - 0.13, gx + 0.13, gy2 - 0.13, gy2 + 0.13, 0, 1.6, GREY())
            box(f'gch{i}{j}', gx - 0.55, gx + 0.55, gy2 - 0.13, gy2 + 0.13, 1.05, 1.3, GREY())
        else:                   # a headstone, rounded at the top
            arch_on(f'gs{i}{j}', (Vector((gx, gy2, 0)), Vector((1, 0, 0)), Vector((0, -1, 0))), 1.1, 1.5, GREY(), inset=0)
            box(f'gsb{i}{j}', gx - 0.6, gx + 0.6, gy2 - 0.05, gy2 + 0.18, 0, 1.0, GREY())
        if R.random() < 0.5:    # flowers on the grave
            blob(f'gf{i}{j}', gx + (R.random() - 0.5), gy2 - 0.9, 0.2, 0.28, FLOWERS[R.randrange(len(FLOWERS))](), squash=0.6, seed=i * 9 + j, n=0)
# the old stone cross on the square, on its steps
cx, cy = front.x + 5.5, front.y - 1.5
box('crossBase1', cx - 1.2, cx + 1.2, cy - 1.2, cy + 1.2, 0, 0.4, STONE())
box('crossBase2', cx - 0.8, cx + 0.8, cy - 0.8, cy + 0.8, 0.4, 0.8, STONE())
box('crossPost', cx - 0.22, cx + 0.22, cy - 0.22, cy + 0.22, 0.8, 4.6, GREY())
box('crossArm', cx - 1.0, cx + 1.0, cy - 0.22, cy + 0.22, 3.4, 3.85, GREY())
# benches and lamps round the square
for k, (bx, by, a) in enumerate([(front.x - 7.5, front.y - 5.5, -30), (front.x + 2, front.y - 9.6, 0)]):
    seat = box(f'benchSeat{k}', -1.4, 1.4, -0.35, 0.35, 0.45, 0.6, WOOD())
    back = box(f'benchBack{k}', -1.4, 1.4, 0.28, 0.42, 0.6, 1.15, WOOD())
    for o in (seat, back):
        o.location = (bx, by, 0)
        o.rotation_euler = Euler((0, 0, math.radians(a)))
LAMPS = [(front.x - 10.5, front.y + 2.5), (front.x + 11, front.y + 3.5), (front.x - 4.5, front.y - 10.5)]
for k, (lx, ly) in enumerate(LAMPS):
    cylinder(f'lampPost{k}', 0.13, 0, 4.2, lx, ly, IRON(), n=8)
    box(f'lampHead{k}', lx - 0.35, lx + 0.35, ly - 0.35, ly + 0.35, 4.2, 4.9, mat('lampglass', '#f4e8b8', emit=('#f8e0a0', 0.4)))
    cone(f'lampCap{k}', 0.5, 4.9, 5.35, lx, ly, IRON(), n=4, rot=math.pi / 4)
# trees: round ones (a trunk and lumps of leaves) and tall cypresses


def tree(name, x, y, s=1.0, seed=0):
    cylinder(name + 'Trunk', 0.45 * s, 0, 3.2 * s, x, y, BARK(), n=8)
    rr = random.Random(seed)
    blob(name + 'Top', x, y, 5.2 * s, 3.0 * s, LEAF(), squash=0.85, seed=seed)
    for k in range(3):
        a = rr.random() * math.tau
        blob(f'{name}Lump{k}', x + math.cos(a) * 1.8 * s, y + math.sin(a) * 1.8 * s, (4.4 + rr.random() * 1.5) * s, 1.9 * s, LEAF(), seed=seed + k + 1)


def cypress(name, x, y, s=1.0, seed=0):
    cylinder(name + 'Trunk', 0.25 * s, 0, 1.0 * s, x, y, BARK(), n=6)
    blob(name, x, y, 4.6 * s, 1.35 * s, CYPRESS(), squash=3.0, seed=seed)


TREES = [(20, 78, 1.15), (7, 84, 1.0), (-6, 78, 1.05), (-24, 64, 1.0), (21, 60, 1.1), (-24, 40, 0.95),
         (22, 34, 0.9), (-23, 14, 1.0), (-22, -14, 1.05), (22, 4, 0.85), (-8, -44, 0.95), (-21, -40, 1.1),
         (3, -52, 0.9), (22, -44, 1.0), (-2, 60, 0.85)]
for k, (x, y, s_) in enumerate(TREES):
    tree(f'tree{k}', x, y, s_, seed=k * 3)
CYPRESSES = [(x1 - 1.2, y1 + 2.2), (x1 - 5.0, y1 + 2.2), (x1 - 8.8, y1 + 2.2), (-21, 50), (-22, 26), (17, 48),
             (front.x - 13, front.y - 7), (front.x - 9, front.y - 12)]
for k, (x, y) in enumerate(CYPRESSES):
    cypress(f'cyp{k}', x, y, 1.0 + (k % 3) * 0.1, seed=50 + k)


def near_path(x, y, d):
    return any(math.hypot(x - px_, y - py_) < d for px_, py_ in smooth(PATH_PTS))


# bushes and flowers about the grass (not on the paths, the square, the churchyard or the church)
for k in range(150):
    x, y = R.uniform(-25, 25), R.uniform(-58, 92)
    if math.hypot((x - front.x) / 1.15, y - front.y) < 12.5 or near_path(x, y, 4.0):
        continue
    if x0 - 1.5 < x < x1 + 1.5 and y0 - 1.5 < y < y1 + 3.5:
        continue
    if -8 < x < 20 and 6 < y < 50:
        continue
    if abs(x - (9 + (y + 30) * 0.22)) < 3.5 and y < -8:  # (the lane)
        continue
    if R.random() < 0.4:
        blob(f'bush{k}', x, y, 0.5, 0.9 + R.random() * 0.6, LEAF(), squash=0.7, seed=100 + k)
    else:
        for f in range(5):
            blob(f'fl{k}{f}', x + R.uniform(-1.2, 1.2), y + R.uniform(-1.2, 1.2), 0.15, 0.24, FLOWERS[R.randrange(len(FLOWERS))](), squash=0.6, seed=k * 7 + f, n=0)
# a low stone wall along the bottom, a gap where the lane goes through
wall('wallS1', (30, -36), (14.5, -36))
wall('wallS2', (7.5, -36), (-30, -36))

# ── Rendering ───────────────────────────────────────────────────────────────
# Two renders: the picture, and each thing in a flat colour of its own (its
# index: for outlines round things, and to find the walkable ground).

bpy.context.view_layer.update()
tmp = Path(tempfile.mkdtemp())  # (the two renders, before they're made pixel art)
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_depth = '8'
scene.render.filepath = str(tmp / 'beauty.png')
bpy.ops.render.render(write_still=True)

ids = bpy.data.materials.new('ids')
ids.use_nodes = True
nt = ids.node_tree
for n in list(nt.nodes):
    nt.nodes.remove(n)
info = nt.nodes.new('ShaderNodeObjectInfo')
lo = nt.nodes.new('ShaderNodeMath')
lo.operation = 'MODULO'
lo.inputs[1].default_value = 256
hi = nt.nodes.new('ShaderNodeMath')
hi.operation = 'FLOOR'
div = nt.nodes.new('ShaderNodeMath')
div.operation = 'DIVIDE'
div.inputs[1].default_value = 256
nt.links.new(info.outputs['Object Index'], lo.inputs[0])
nt.links.new(info.outputs['Object Index'], div.inputs[0])
nt.links.new(div.outputs[0], hi.inputs[0])
scale_lo = nt.nodes.new('ShaderNodeMath')
scale_lo.operation = 'DIVIDE'
scale_lo.inputs[1].default_value = 255
scale_hi = nt.nodes.new('ShaderNodeMath')
scale_hi.operation = 'DIVIDE'
scale_hi.inputs[1].default_value = 255
nt.links.new(lo.outputs[0], scale_lo.inputs[0])
nt.links.new(hi.outputs[0], scale_hi.inputs[0])
comb = nt.nodes.new('ShaderNodeCombineColor')
nt.links.new(scale_lo.outputs[0], comb.inputs[0])
nt.links.new(scale_hi.outputs[0], comb.inputs[1])
em = nt.nodes.new('ShaderNodeEmission')
nt.links.new(comb.outputs[0], em.inputs['Color'])
out = nt.nodes.new('ShaderNodeOutputMaterial')
nt.links.new(em.outputs[0], out.inputs['Surface'])
scene.view_layers[0].material_override = ids
scene.view_settings.view_transform = 'Raw'
scene.cycles.samples = 1
scene.cycles.use_denoising = False
scene.cycles.filter_width = 0.01
bg.inputs['Strength'].default_value = 0
scene.render.filepath = str(tmp / 'ids.png')
bpy.ops.render.render(write_still=True)

# ── Pixel art ───────────────────────────────────────────────────────────────

beauty = Image.open(tmp / 'beauty.png').convert('RGB')
idimg = np.asarray(Image.open(tmp / 'ids.png').convert('RGB')).astype(int)
idx_full = idimg[..., 0] + idimg[..., 1] * 256
# cut down to the pixel art: the picture averaged, the index by its middle sample
small = beauty.resize((BASE_W, BASE_H), Image.Resampling.BOX)
idx = idx_full[SS // 2::SS, SS // 2::SS][:BASE_H, :BASE_W]
# a limited palette, a little brighter and warmer, like the painted pictures
arr = np.asarray(small).astype(float)
arr = np.clip((arr - 128) * 1.08 + 128 + np.array([5, 2, -6]), 0, 255)
small = Image.fromarray(arr.astype(np.uint8)).quantize(colors=72, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
px = np.asarray(small).astype(float)
# dark outlines round things (not between bits of ground)
solid = (idx > 0) & (idx < WALK_INDEX)
edge = np.zeros_like(solid)
for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
    nb = np.roll(np.roll(idx, dy, 0), dx, 1)
    edge |= solid & (nb != idx)
OUTLINE = np.array([46, 29, 12], float)
px[edge] = px[edge] * 0.25 + OUTLINE * 0.75
pic = Image.fromarray(px.astype(np.uint8)).resize((BASE_W * PX, BASE_H * PX), Image.Resampling.NEAREST)
pic.save(OUT / 'public/assets/church.jpg' if OUT == ROOT else OUT / 'church.jpg', quality=92)
print('picture saved')

# ── Where he walks, and the spots the game needs ───────────────────────────

walk = idx >= WALK_INDEX
CELL = 8  # picture px per cell, as in the other maps' masks
full = np.repeat(np.repeat(walk, PX, 0), PX, 1)
rows, cols = full.shape[0] // CELL, full.shape[1] // CELL
grid = full[:rows * CELL, :cols * CELL].reshape(rows, CELL, cols, CELL).mean((1, 3)) >= 0.5


def to_px(p):
    co = world_to_camera_view(scene, cam, Vector(p))
    return round(co.x * BASE_W * PX), round((1 - co.y) * BASE_H * PX)


door = to_px(P(*DOOR_AT))
start = (door[1] // CELL, door[0] // CELL)
if not grid[start]:  # (the nearest walkable cell to the door)
    ys, xs = np.nonzero(grid)
    k = np.argmin((ys - start[0]) ** 2 + (xs - start[1]) ** 2)
    start = (ys[k], xs[k])
keep = np.zeros_like(grid)
keep[start] = True
q = deque([start])
while q:
    r, c = q.popleft()
    for rr, cc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
        if 0 <= rr < rows and 0 <= cc < cols and grid[rr, cc] and not keep[rr, cc]:
            keep[rr, cc] = True
            q.append((rr, cc))
data = base64.b64encode(np.packbits(keep.ravel()).tobytes()).decode()
(OUT / 'src/churchMask.js' if OUT == ROOT else OUT / 'churchMask.js').write_text(
    '// Generated by scripts/render-church.py — do not edit by hand.\n'
    '// Walkable cells (the path to the church and the square in front of it) as a row-major, MSB-first bitset, base64.\n'
    f'export const CELL = {CELL};\n'
    f'export const COLS = {cols};\n'
    f'export const ROWS = {rows};\n'
    f"export const DATA = '{data}';\n"
)
print(f'mask: {cols}x{rows} cells, {int(keep.sum())} walkable')
print('door (foot of the steps):', door)
print('church (for tapping):', [to_px(P(x, y)) for x, y in ((-W, 0), (W, 0), (0, L), (0, TY0))], 'spire top:', to_px(church.matrix_world @ Vector((tx, ty, TH + 15))))
print('path in from the town, at the top:', to_px((PATH_PTS[0][0], PATH_PTS[0][1], 0)), to_px((PATH_PTS[1][0], PATH_PTS[1][1], 0)))
print('lamps:', [(to_px((x, y, 4.55)), to_px((x, y, 0))) for x, y in LAMPS])
