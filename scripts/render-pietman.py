#!/usr/bin/env python3
"""Boer Pietman: every picture of his game modelled and rendered in Blender
(src/pietman/): a Karoo farm in more detail than Boer Johan's pictures:
golden dry grass, purple-flowering shrubs, green succulents and bushes, hills,
a two-track farm road, a wire fence and a wooden gate, his white double-cab
bakkie, the sandstone farmhouse with its green roof and wooden stoep; and
Boer Pietman himself, walking. Isometric: seen from 30° up, the buildings,
fence and bakkie turned 45° so their lines run 2:1; rendered, then made pixel
art at a pixel per picture pixel (the game blows it up, sharp-edged), a
limited palette, dark outlines round things.

  public/assets/pietman/gate.png, house.png   the places (640 × 960)
  public/assets/pietman/gate-front.png, ...   for each pixel of a thing, how far
                                              below it its foot is (so the game
                                              can draw it in front of him)
  src/pietman/gateMask.js, houseMask.js       where he can walk
  public/assets/pietman/pietman.png           his sprite sheet (4 ways × 4 steps,
                                              three-quarter views, 40 × 56 frames)
  (and the spots the game needs: printed at the end, picture px)

Run with Blender's Python module (pip install bpy, on Python 3.11):
  python3.11 scripts/render-pietman.py gate|house|sprite [--preview] [--out DIR]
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
import bmesh  # (after bpy)
import numpy as np
from mathutils import Vector, Euler, Matrix
from bpy_extras.object_utils import world_to_camera_view
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
WHAT = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else 'gate'
PREVIEW = '--preview' in sys.argv
OUT = Path(sys.argv[sys.argv.index('--out') + 1]) if '--out' in sys.argv else None
BASE_W, BASE_H = 640, 960       # pixel-art pixels (the picture is saved at this size: the game
                                # shows it blown up, a pixel to a block of the screen's pixels)
PX = 1                          # picture px per pixel
SS = 1 if PREVIEW else 2
ELEV = 30.0                     # the camera's slant above the ground: lines along the ground at
                                # 45° (the buildings, the fence) come out at 2:1, isometric pixel art
M_PER_PX = 0.045                # (about 22 pixels a metre: he's some 38 pixels tall)
R = random.Random({'gate': 3, 'house': 5, 'sprite': 7}[WHAT])

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 10 if PREVIEW else 40
scene.cycles.use_denoising = True
scene.render.dither_intensity = 0
scene.view_settings.view_transform = 'Standard'
scene.view_layers[0].use_pass_object_index = True

world = bpy.data.worlds.new('sky')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs['Color'].default_value = (0.74, 0.80, 0.84, 1)  # (a pale, hazy Karoo sky)
bg.inputs['Strength'].default_value = 0.8
sun_data = bpy.data.lights.new('sun', 'SUN')
sun_data.energy = 3.6
sun_data.angle = math.radians(5)
sun_data.color = (1.0, 0.95, 0.86)
sun = bpy.data.objects.new('sun', sun_data)
scene.collection.objects.link(sun)
sun.rotation_euler = Euler((math.radians(44), 0, math.radians(-72)), 'XYZ')  # from the front left, high: the Karoo sun

cam_data = bpy.data.cameras.new('cam')
cam_data.type = 'ORTHO'
cam_data.clip_end = 1000
cam = bpy.data.objects.new('cam', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
PITCH = math.radians(90 - ELEV)


def aim(centre, ortho=max(BASE_W, BASE_H) * M_PER_PX):  # (ortho_scale spans the longer side)
    cam_data.ortho_scale = ortho
    cam.rotation_euler = Euler((PITCH, 0, 0), 'XYZ')
    cam.location = Vector(centre) + Vector((0, -math.sin(PITCH), math.cos(PITCH))) * 200


sys.path.insert(0, str(Path(__file__).resolve().parent))
from blenderkit import (mat, link, mesh_obj, box, prism_roof, cylinder, cone, blob, strip, smooth,  # noqa: E402
                        disc, WALK_INDEX)

# ── Materials: the Karoo ────────────────────────────────────────────────────

SAND = lambda: mat('sand', '#d2a868', noise=0.6, scale=0.3, dark='#bc945a')
TRACK = lambda: mat('track', '#b88a54', noise=0.6, scale=1.2, dark='#9c7244')
PATHM = lambda: mat('pathm', '#c49464', noise=0.5, scale=1.0, dark='#ac7e52')
DRYGRASS = lambda: mat('drygrass', '#d0c05a', noise=0.6, scale=3, dark='#a8963e')
DRYGRASS2 = lambda: mat('drygrass2', '#b8b04c', noise=0.6, scale=3, dark='#908636')
HILL = lambda: mat('hill', '#b4a24c', noise=0.7, scale=0.08, dark='#8a7a38')
HILL2 = lambda: mat('hill2', '#9e9048', noise=0.7, scale=0.08, dark='#7a6c34')
LEAF = lambda: mat('leafk', '#4e8a3a', noise=0.7, scale=3, dark='#2e5e28')
SUCC = lambda: mat('succ', '#5c9a48', noise=0.6, scale=4, dark='#3a7034')
PURPLE = lambda: mat('purple', '#a888ec', noise=0.6, scale=8, dark='#7a5ac4', emit=('#9a7ae0', 0.12))
STEM = lambda: mat('stem', '#6a8a44', noise=0.5, scale=6, dark='#4a6a30')
STONEP = lambda: mat('stonep', '#a89c86', noise=0.6, scale=4, dark='#7c725e')
POST = lambda: mat('post', '#7a5030', pattern='stripes', scale=10, dark='#5a3820')
WIRE = lambda: mat('wire', '#5a5e66', rough=0.4)
WHITE = lambda: mat('bakkie', '#ece8e2', rough=0.35)
GREYB = lambda: mat('bakkieGrey', '#9a9a9e', rough=0.4)
BLACK = lambda: mat('tyre', '#26262a', rough=0.8)
GLASSB = lambda: mat('glassb', '#3a4456', rough=0.3, noise=0.4, scale=2, dark='#262c3a')
LIGHT = lambda: mat('lamp', '#f4eecc', emit=('#fff4d0', 0.3))
RED = lambda: mat('redlamp', '#c83a32')
SANDSTONE = lambda: mat('sandstone', '#e0c088', pattern='brick', scale=0.9, dark='#c8a268', bump=0.9, brick=(0.55, 0.28, 0.05), mortar='#9c8462')
ROOFG = lambda: mat('roofg', '#5a8a64', pattern='tiles', scale=2.2, dark='#3e6a48', bump=0.4)
DECK = lambda: mat('deck', '#9a6a3e', pattern='stripes', scale=4, dark='#7a5030')
WOODW = lambda: mat('woodw', '#8a5a34', rough=0.8)
FRAMEW = lambda: mat('framew', '#e8e0cc')
GLASSW = lambda: mat('glassw', '#4a6a86', rough=0.1, noise=0.4, scale=3, dark='#34506a')
TANK = lambda: mat('tank', '#98a6b6', pattern='stripes', scale=12, dark='#78869a', rough=0.35)
BARK = lambda: mat('barkk', '#6a4a32', rough=1)

# ── Batches: many small things as one object (quick to build and render) ────


class Batch:
    def __init__(self, name, material, ground=False, walk=False):
        self.bm = bmesh.new()
        self.name, self.material, self.ground, self.walk = name, material, ground, walk

    def cone(self, at, r, h, tilt=(0, 0), n=5, rot=0.0):
        g = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=n, radius1=r, radius2=0.0, depth=h)
        m = Matrix.Translation(Vector(at) + Vector((0, 0, h / 2))) @ Euler((tilt[0], tilt[1], rot)).to_matrix().to_4x4() @ Matrix.Translation((0, 0, 0))
        bmesh.ops.transform(self.bm, matrix=m, verts=g['verts'])

    def ball(self, at, r, squash=1.0, seed=0, n=1):
        g = bmesh.ops.create_icosphere(self.bm, subdivisions=n + 1, radius=r)
        rr = random.Random(seed)
        for v in g['verts']:
            k = 1 + (rr.random() - 0.5) * 0.3
            v.co = Vector((v.co.x * k + at[0], v.co.y * k + at[1], v.co.z * k * squash + at[2]))

    def box(self, x0, x1, y0, y1, z0, z1):
        g = bmesh.ops.create_cube(self.bm, size=1.0)
        bmesh.ops.transform(self.bm, verts=g['verts'], matrix=Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Diagonal((x1 - x0, y1 - y0, z1 - z0, 1)))

    def done(self):
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        return link(bpy.data.objects.new(self.name, me), self.material, ground=self.ground, walk=self.walk)


def tuft(b, x, y, s=1.0):
    """A tuft of dry grass: thin blades fanning out."""
    for k in range(6):
        a = k / 6 * math.tau + R.random()
        b.cone((x + math.cos(a) * 0.08, y + math.sin(a) * 0.08, 0), 0.07 * s, (0.5 + R.random() * 0.45) * s,
               tilt=(math.sin(a) * 0.55, -math.cos(a) * 0.55), n=3)


def purple_bush(stems, flowers, x, y, s=1.0):
    """A shrub with tall spikes of purple flowers (like the Karoo's)."""
    stems.ball((x, y, 0.3 * s), 0.6 * s, squash=0.6, seed=int(x * 7 + y * 13))
    for k in range(24):
        a = R.random() * math.tau
        d = R.random() * 0.55 * s
        flowers.cone((x + math.cos(a) * d, y + math.sin(a) * d, 0.35 * s), 0.07 * s, (0.6 + R.random() * 0.5) * s,
                     tilt=(math.sin(a) * 0.45, -math.cos(a) * 0.45), n=5)


def succulent(b, x, y, s=1.0):
    """A rosette of thick pointed leaves."""
    for k in range(10):
        a = k / 10 * math.tau + R.random() * 0.3
        b.cone((x + math.cos(a) * 0.08, y + math.sin(a) * 0.08, 0), 0.13 * s, (0.6 + R.random() * 0.25) * s,
               tilt=(math.sin(a) * 0.9, -math.cos(a) * 0.9), n=4)
    b.cone((x, y, 0), 0.12 * s, 0.55 * s, n=4)


def bush(b, x, y, s=1.0):
    """A round green karoo bush: a few lumps."""
    for k in range(4):
        a = R.random() * math.tau
        b.ball((x + math.cos(a) * 0.35 * s, y + math.sin(a) * 0.35 * s, 0.35 * s), (0.45 + R.random() * 0.2) * s, squash=0.8, seed=int(x * 31 + y * 17 + k))


def tree(name, x, y, s=1.0):
    """A thorn tree's bushy crown on a twisted trunk."""
    cylinder(name + 'T', 0.22 * s, 0, 2.0 * s, x, y, BARK(), n=8)
    cylinder(name + 'T2', 0.14 * s, 1.2 * s, 2.6 * s, x + 0.5 * s, y, BARK(), n=6)
    b = Batch(name + 'L', LEAF())
    for k in range(9):
        a = R.random() * math.tau
        d = R.random() * 1.6 * s
        b.ball((x + math.cos(a) * d, y + math.sin(a) * d, (2.8 + R.random() * 1.0) * s), (0.9 + R.random() * 0.5) * s, squash=0.75, seed=int(x * 5 + k))
    b.done()


def scatter(region_ok, n_tufts=4200, n_purple=70, n_succ=45, n_bush=55, seed_off=0):
    """Veld all over: dry grass tufts (ground: walkable), shrubs (not)."""
    tufts = Batch('tufts', DRYGRASS(), ground=True, walk=True)
    tufts2 = Batch('tufts2', DRYGRASS2(), ground=True, walk=True)
    stems, flowers = Batch('pstems', STEM()), Batch('pflowers', PURPLE())
    succ = Batch('succ', SUCC())
    bushes = Batch('bushes', LEAF())
    placed = []

    def free(x, y, d):
        return region_ok(x, y) and all(math.hypot(x - px, y - py) > d for px, py in placed)
    for _ in range(n_tufts):
        x, y = R.uniform(-20, 20), R.uniform(-46, 46)
        if region_ok(x, y, tuft=True):
            tuft(tufts if R.random() < 0.6 else tufts2, x, y, 0.8 + R.random() * 0.7)
    for kind, n, d in (('p', n_purple, 1.6), ('s', n_succ, 1.3), ('b', n_bush, 1.8)):
        for _ in range(n * 6):
            if n <= 0:
                break
            x, y = R.uniform(-19, 19), R.uniform(-45, 45)
            if not free(x, y, d):
                continue
            placed.append((x, y))
            n -= 1
            if kind == 'p':
                purple_bush(stems, flowers, x, y, 0.9 + R.random() * 0.5)
            elif kind == 's':
                succulent(succ, x, y, 0.8 + R.random() * 0.5)
            else:
                bush(bushes, x, y, 0.8 + R.random() * 0.5)
    for b in (tufts, tufts2, stems, flowers, succ, bushes):
        b.done()
    return placed


def hills(y0, bumps, y1=72):
    """Rolling hills from y0 back: a smooth surface, its height the sum of
    round bumps (x, y, radius, height), golden grass streaked darker."""
    bm = bmesh.new()
    nx, ny = 120, 70
    verts = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x = -70 + 140 * i / nx
            y = y0 + (y1 - y0) * j / ny
            z = max(sum(h * math.exp(-((x - bx) ** 2 + (y - by) ** 2) / (2 * r_ ** 2)) for bx, by, r_, h in bumps) - 0.4, -0.2)
            z += 0.25 * math.sin(x * 0.9 + y * 0.4) * min(1, z / 3) if z > 0 else 0  # (a ripple of gullies)
            verts.append(bm.verts.new((x, y, z)))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            bm.faces.new((verts[a], verts[a + 1], verts[a + nx + 2], verts[a + nx + 1]))
    me = bpy.data.meshes.new('hills')
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = True
    return link(bpy.data.objects.new('hills', me), hill_material(), ground=True)


def hill_material():
    """Golden grass on the hills, shaded by slope (lit from the left: their
    left flanks bright, their right ones dark, the gullies darker still),
    mottled with darker scrub."""
    m = bpy.data.materials.new('hillgrass')
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    dot = nt.nodes.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = (-0.75, -0.15, 0.55)
    nt.links.new(geo.outputs['Normal'], dot.inputs[0])
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 0.9
    noise.inputs['Detail'].default_value = 6
    add = nt.nodes.new('ShaderNodeMath')
    add.operation = 'MULTIPLY_ADD'
    add.inputs[1].default_value = 0.15
    nt.links.new(noise.outputs['Fac'], add.inputs[0])
    nt.links.new(dot.outputs['Value'], add.inputs[2])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.2, (0.22, 0.19, 0.07, 1)
    els[1].position, els[1].color = 0.95, (0.55, 0.47, 0.17, 1)
    mid = els.new(0.6)
    mid.color = (0.38, 0.33, 0.11, 1)
    nt.links.new(add.outputs[0], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.95
    return m


def rotated(name, at, yaw, build):
    """Build something in its own frame (x along it, y across), then set it
    down at `at`, turned `yaw` degrees: at 45° its lines run 2:1 on screen."""
    root = bpy.data.objects.new(name, None)
    scene.collection.objects.link(root)
    root.location = (*at, 0)
    root.rotation_euler = Euler((0, 0, math.radians(yaw)))
    before = set(bpy.data.objects)
    build()
    for o in set(bpy.data.objects) - before:
        if o.parent is None and o is not root:
            o.parent = root
    return root


def near(pts, x, y, d):
    return any(math.hypot(x - px, y - py) < d for px, py in pts)


def path_stones(pts, width, every=0.45):
    """Flat stones edging a path (or set along it)."""
    b = Batch('pstones', STONEP(), ground=True, walk=True)
    for i, p in enumerate(pts[:-1]):
        q = pts[i + 1]
        d = (Vector(q) - Vector(p))
        ln = d.length
        if ln == 0:
            continue
        nrm = Vector((-d.y, d.x)).normalized()
        for t in np.arange(0, ln, every):
            c = Vector(p) + d.normalized() * t
            for side in (-1, 1):
                if R.random() < 0.7:
                    o = c + nrm * side * (width / 2 + R.uniform(-0.15, 0.15))
                    b.ball((o.x, o.y, 0.02), 0.2 + R.random() * 0.12, squash=0.35, seed=int(t * 100 + i * 7 + side), n=0)
    return b.done()


# ── The bakkie, the gate, the fence ─────────────────────────────────────────


def bakkie(x, y, yaw):
    """A white double-cab bakkie, its load bin behind."""
    root = bpy.data.objects.new('bakkie', None)
    scene.collection.objects.link(root)
    root.location = (x, y, 0)
    root.rotation_euler = Euler((0, 0, math.radians(yaw)))
    P = dict(parent=root)
    # (its front towards -y in its own frame)
    box('chassis', -0.95, 0.95, -2.6, 2.6, 0.45, 1.0, WHITE(), **P)
    box('bonnet', -0.92, 0.92, -2.5, -1.2, 1.0, 1.2, WHITE(), **P)
    mesh_obj('cab', [(-0.9, -1.2, 1.2), (0.9, -1.2, 1.2), (0.9, 0.55, 1.2), (-0.9, 0.55, 1.2),
                     (-0.82, -0.55, 1.9), (0.82, -0.55, 1.9), (0.82, 0.45, 1.9), (-0.82, 0.45, 1.9)],
             [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], WHITE(), **P)
    mesh_obj('windscreen', [(-0.85, -1.18, 1.24), (0.85, -1.18, 1.24), (0.8, -0.6, 1.86), (-0.8, -0.6, 1.86)], [(0, 1, 2, 3)], GLASSB(), **P)
    for s_ in (-1, 1):
        mesh_obj(f'sidewin{s_}', [(s_ * 0.915, -1.0, 1.28), (s_ * 0.915, 0.4, 1.28), (s_ * 0.86, 0.35, 1.8), (s_ * 0.86, -0.5, 1.8)], [(0, 1, 2, 3)], GLASSB(), **P)
        box(f'pillar{s_}', s_ * 0.93 - 0.02, s_ * 0.93 + 0.02, -0.25, -0.15, 1.25, 1.82, WHITE(), **P)
        box(f'mirror{s_}', s_ * 1.0 - 0.06, s_ * 1.0 + 0.06, -1.15, -1.05, 1.25, 1.4, BLACK(), **P)
        box(f'handle{s_}', s_ * 0.96 - 0.02, s_ * 0.96 + 0.02, -0.75, -0.55, 1.05, 1.1, GREYB(), **P)
    # the load bin: sides, tailgate, dark inside
    box('binfloor', -0.92, 0.92, 0.6, 2.55, 0.95, 1.0, BLACK(), **P)
    for s_ in (-1, 1):
        box(f'binside{s_}', s_ * 0.92 - 0.06 * (s_ > 0), s_ * 0.92 + 0.06 * (s_ < 0), 0.6, 2.6, 1.0, 1.5, WHITE(), **P)
    box('tailgate', -0.92, 0.92, 2.54, 2.62, 1.0, 1.5, WHITE(), **P)
    box('binfront', -0.92, 0.92, 0.55, 0.62, 1.0, 1.5, WHITE(), **P)
    box('rollbar', -0.88, 0.88, 0.62, 0.72, 1.5, 1.75, BLACK(), **P)
    # bumper, grille, lights
    box('bumperF', -0.98, 0.98, -2.72, -2.55, 0.45, 0.72, GREYB(), **P)
    box('grille', -0.6, 0.6, -2.58, -2.5, 0.78, 1.1, BLACK(), **P)
    for s_ in (-1, 1):
        box(f'head{s_}', s_ * 0.78 - 0.13, s_ * 0.78 + 0.13, -2.56, -2.5, 0.85, 1.05, LIGHT(), **P)
        box(f'tail{s_}', s_ * 0.9 - 0.06, s_ * 0.9 + 0.06, 2.6, 2.64, 1.05, 1.4, RED(), **P)
    box('bumperR', -0.95, 0.95, 2.6, 2.72, 0.45, 0.65, GREYB(), **P)
    # wheels, with arches
    for wy in (-1.75, 1.75):
        for s_ in (-1, 1):
            w = cylinder(f'wheel{wy}{s_}', 0.42, -0.14, 0.14, 0, 0, BLACK(), n=18, **P)
            w.rotation_euler = Euler((0, math.radians(90), 0))
            w.location = (s_ * 0.88, wy, 0.42)
            h = cylinder(f'hub{wy}{s_}', 0.22, -0.02, 0.02, 0, 0, GREYB(), n=12, **P)
            h.rotation_euler = Euler((0, math.radians(90), 0))
            h.location = (s_ * 1.03, wy, 0.42)
    return root


def fence(name, a, b, posts_every=3.0, h=1.3):
    """Wooden posts and four strands of wire, a to b."""
    a, b = Vector(a), Vector(b)
    d = b - a
    n = max(1, int(d.length / posts_every))
    for i in range(n + 1):
        p = a + d * (i / n)
        cylinder(f'{name}post{i}', 0.09, 0, h, p.x, p.y, POST(), n=6)
    wires = Batch(name + 'wires', WIRE())
    for z in (0.35, 0.65, 0.95, 1.2):
        ang = math.atan2(d.y, d.x)
        g = bmesh.ops.create_cube(wires.bm, size=1.0)
        bmesh.ops.transform(wires.bm, verts=g['verts'], matrix=Matrix.Translation(((a.x + b.x) / 2, (a.y + b.y) / 2, z)) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Diagonal((d.length, 0.025, 0.025, 1)))
    wires.done()


def gate(x0, x1, y):
    """A wooden farm gate between two stout posts: rails, a brace."""
    for x in (x0, x1):
        cylinder(f'gpost{x}', 0.14, 0, 1.6, x, y, POST(), n=8)
    w = x1 - x0 - 0.3
    b = Batch('gate', POST())
    for z in (0.35, 0.75, 1.15):
        b.box(x0 + 0.15, x0 + 0.15 + w, y - 0.05, y + 0.05, z, z + 0.12)
    for xx in (x0 + 0.2, x0 + 0.15 + w / 2, x0 + 0.1 + w):
        b.box(xx - 0.05, xx + 0.05, y - 0.05, y + 0.05, 0.3, 1.3)
    # the diagonal brace
    g = bmesh.ops.create_cube(b.bm, size=1.0)
    ln = math.hypot(w, 0.85)
    bmesh.ops.transform(b.bm, verts=g['verts'], matrix=Matrix.Translation((x0 + 0.15 + w / 2, y, 0.8)) @ Matrix.Rotation(math.atan2(0.85, w), 4, 'Y') @ Matrix.Diagonal((ln, 0.08, 0.1, 1)))
    b.done()


# ── The farmhouse ───────────────────────────────────────────────────────────


def farmhouse(x, y, yaw):
    """A sandstone house, its green roof, a wooden stoep along the front with
    railings and steps, windows and a door; a water tank on its stand."""
    root = bpy.data.objects.new('house', None)
    scene.collection.objects.link(root)
    root.location = (x, y, 0)
    root.rotation_euler = Euler((0, 0, math.radians(yaw)))
    P = dict(parent=root)
    W2, D, H = 5.0, 6.0, 3.2          # half width, depth, wall height (front at y = 0, facing -y)
    box('hbody', -W2, W2, 0, D, 0, H, SANDSTONE(), **P)
    RH = 2.8                          # the ridge, above the eaves
    # its gable ends (the ridge runs across, along x)
    mesh_obj('hgable', [(-W2, 0, H), (-W2, D, H), (-W2, D / 2, H + RH), (W2, 0, H), (W2, D, H), (W2, D / 2, H + RH)],
             [(0, 1, 2), (3, 5, 4)], SANDSTONE(), **P)
    # a little window in the left gable, under the roof's peak
    box('gablewin', -W2 - 0.06, -W2, D / 2 - 0.45, D / 2 + 0.45, H + 0.6, H + 1.5, FRAMEW(), **P)
    box('gablewing', -W2 - 0.09, -W2 - 0.04, D / 2 - 0.35, D / 2 + 0.35, H + 0.7, H + 1.4, GLASSW(), **P)
    # the roof: two slopes from the ridge, a little over the walls (the stoep open to the sky)
    mesh_obj('hroof', [(-W2 - 0.45, -0.5, H - 0.1), (W2 + 0.45, -0.5, H - 0.1), (W2 + 0.45, D / 2, H + RH), (-W2 - 0.45, D / 2, H + RH),
                       (-W2 - 0.45, D + 0.5, H - 0.1), (W2 + 0.45, D + 0.5, H - 0.1)],
             [(0, 1, 2, 3), (3, 2, 5, 4)], ROOFG(), **P)
    box('fascia', -W2 - 0.45, W2 + 0.45, -0.56, -0.44, H - 0.3, H - 0.05, WOODW(), **P)
    # the stoep: a deck on low posts, railings, steps, posts holding up the roof
    box('stoep', -W2 - 0.3, W2 + 0.3, -3.0, 0, 0, 0.55, DECK(), **P)
    rails = Batch('rails', WOODW())
    for px in np.linspace(-W2 - 0.2, W2 + 0.2, 7):
        if abs(px) > 1.3:
            rails.box(px - 0.08, px + 0.08, -2.95, -2.79, 0.55, 1.65)
    for (a, b_) in ((-W2 - 0.2, -1.4), (1.4, W2 + 0.2)):
        rails.box(a, b_, -2.92, -2.78, 1.4, 1.5)
        rails.box(a, b_, -2.92, -2.78, 0.95, 1.0)
        for bx in np.arange(a + 0.15, b_, 0.3):
            rails.box(bx - 0.03, bx + 0.03, -2.88, -2.82, 0.55, 1.45)
    for (yy0, yy1) in ((-2.95, -0.1),):
        for xx in (-W2 - 0.25, W2 + 0.25):
            rails.box(xx - 0.07, xx + 0.07, yy0, yy1, 1.4, 1.5)
    rails.done()
    for k in range(3):
        box(f'step{k}', -1.3, 1.3, -3.0 - 0.45 * (k + 1), -3.0 - 0.45 * k, 0, 0.55 - 0.18 * (k + 1) + 0.18, DECK(), **P)
    # door and windows on the front, and one at the side
    box('doorframe', -0.62, 0.62, -0.06, 0, 0.55, 2.75, FRAMEW(), **P)
    box('door', -0.5, 0.5, -0.08, -0.04, 0.55, 2.65, WOODW(), **P)
    for wx in (-3.6, 3.6):
        box(f'wf{wx}', wx - 0.75, wx + 0.75, -0.06, 0, 1.15, 2.65, FRAMEW(), **P)
        box(f'wg{wx}', wx - 0.62, wx + 0.62, -0.08, -0.05, 1.27, 2.53, GLASSW(), **P)
        box(f'wm{wx}', wx - 0.03, wx + 0.03, -0.09, -0.06, 1.27, 2.53, FRAMEW(), **P)
        box(f'wx{wx}', wx - 0.62, wx + 0.62, -0.09, -0.06, 1.87, 1.93, FRAMEW(), **P)
        box(f'ws{wx}', wx - 0.85, wx + 0.85, -0.2, 0, 1.05, 1.15, SANDSTONE(), **P)
    box('sidewin', W2, W2 + 0.06, 2.5, 4.0, 1.15, 2.65, FRAMEW(), **P)
    box('sidewing', W2 + 0.04, W2 + 0.09, 2.62, 3.88, 1.27, 2.53, GLASSW(), **P)
    # chimney
    box('chim', W2 - 2.0, W2 - 1.2, D / 2 + 0.3, D / 2 + 1.1, H, H + RH + 1.0, SANDSTONE(), **P)
    box('chimcap', W2 - 2.1, W2 - 1.1, D / 2 + 0.2, D / 2 + 1.2, H + RH + 1.0, H + RH + 1.15, STONEP(), **P)
    # a corrugated water tank on a stand, at the side
    tx, ty = -W2 - 1.9, D - 1.5
    for (ax, ay) in ((-0.8, -0.8), (0.8, -0.8), (-0.8, 0.8), (0.8, 0.8)):
        box(f'tleg{ax}{ay}', tx + ax - 0.08, tx + ax + 0.08, ty + ay - 0.08, ty + ay + 0.08, 0, 1.5, WOODW(), **P)
    box('tplat', tx - 1.1, tx + 1.1, ty - 1.1, ty + 1.1, 1.5, 1.65, WOODW(), **P)
    cylinder('tank', 1.0, 1.65, 3.6, tx, ty, TANK(), n=20, **P)
    cone('tanktop', 1.05, 3.6, 3.95, tx, ty, TANK(), n=20, **P)
    return root


# ── The places ──────────────────────────────────────────────────────────────


def place_gate():
    """Die hek: the farm road comes up from the bottom (from the house) to the
    wooden gate in the fence, his bakkie parked on it; the hills beyond. The
    fence runs on the diagonal (isometric)."""
    aim((0, 4, 0))
    mesh_obj('ground', [(-80, -80, 0), (80, -80, 0), (80, 30, 0), (-80, 30, 0)], [(0, 1, 2, 3)], SAND(), ground=True, walk=True)
    # the hills beyond: low and rolling, the sky above them
    hills(28, [(-30, 32, 3, 1.0), (-12, 33, 3.5, 1.3), (6, 32, 3, 1.0), (22, 33, 3.5, 1.3),
               (-34, 38, 5, 3.2), (-16, 39.5, 5, 4.0), (0, 38, 5, 3.0), (16, 39.5, 5, 4.2), (32, 38, 5, 3.4)], y1=41)
    GC = Vector((1.5, 16.0))                      # the gate's middle
    u = Vector((math.cos(math.radians(45)), math.sin(math.radians(45))))   # along the fence
    n = Vector((u.y, -u.x))                       # out from it, towards us
    # the road: two ruts from the bottom up to the gate, and on through it
    road = smooth([(3, -46), (1, -34), (-3, -22), (1, -10), (4, -1), tuple(GC + n * 8), tuple(GC + n * 3),
                   tuple(GC - n * 3), tuple(GC - n * 9)], steps=8)
    for side in (-0.7, 0.7):
        rut = []
        for i, p in enumerate(road):
            q = road[min(i + 1, len(road) - 1)]
            o = road[max(i - 1, 0)]
            d = Vector((q[0] - o[0], q[1] - o[1])).normalized()
            rut.append((p[0] - d.y * side, p[1] + d.x * side))
        strip(f'rut{side}', rut, 0.7, 0.015, TRACK(), ground=True, walk=True)
    strip('roadbed', road, 3.4, 0.008, mat('roadbed', '#cca06a', noise=0.5, scale=1.0, dark='#b88c5a'), ground=True, walk=True)
    path_stones(road[: len(road) // 2], 3.6, every=0.55)

    # the fence on the diagonal, the gate in it (closed), the bakkie on the road before it
    def fence_and_gate():
        fence('fenceL', (-34, 0), (-2.3, 0))
        gate(-2.3, 2.3, 0)
        fence('fenceR', (2.3, 0), (17, 0))
    rotated('fenceline', GC, 45, fence_and_gate)
    BK = GC + n * 5.2
    bakkie(BK.x, BK.y, -135)                      # (its nose to the gate)
    tree('tree', -8.5, 1.0, 1.1)
    stand = GC + n * 5.0 + u * 2.8

    def ok(x, y, tuft=False):
        if near(road, x, y, 2.2 if tuft else 3.2) or y > 29:
            return False
        off = abs((Vector((x, y)) - GC).dot(n))   # (how far from the fence line)
        if off < (0.5 if tuft else 1.2):
            return False
        if (Vector((x, y)) - BK).length < 4.0 or math.hypot(x + 8.5, y - 1) < 3:
            return False
        return True
    scatter(ok)
    return {'start': tuple(stand), 'bakkie': tuple(BK), 'road_bottom': (3, -43), 'gate': tuple(GC)}


def place_house():
    """Die opstal: the stone path comes down from the top (from the road),
    round to the farmhouse's stoep steps; the house turned on the diagonal."""
    aim((0, 0, 0))
    mesh_obj('ground', [(-80, -80, 0), (80, -80, 0), (80, 120, 0), (-80, 120, 0)], [(0, 1, 2, 3)], SAND(), ground=True, walk=True)
    HX, HY, HYAW = 1.0, -3.0, 45
    farmhouse(HX, HY, HYAW)
    rot = Matrix.Rotation(math.radians(HYAW), 4, 'Z')
    steps = Matrix.Translation((HX, HY, 0)) @ rot @ Vector((0, -4.6, 0))
    front = rot @ Vector((0, -1, 0))
    path = smooth([(-4, 46), (-2, 36), (5, 24), (9, 12), (12, 2), (12.5, -7), tuple((steps + front * 6.5).xy), tuple((steps + front * 3.0).xy), tuple((steps + front * 0.6).xy)], steps=8)
    strip('path', path, 2.4, 0.01, PATHM(), ground=True, walk=True)
    # stepping stones set in it
    b = Batch('pathstones', STONEP(), ground=True, walk=True)
    for i, p in enumerate(path[:-1]):
        for k in range(2):
            if R.random() < 0.85:
                b.ball((p[0] + R.uniform(-0.8, 0.8), p[1] + R.uniform(-0.6, 0.6), 0.02), 0.22 + R.random() * 0.12, squash=0.3, seed=i * 5 + k, n=0)
    b.done()
    tree('tree', -9, 14, 1.2)

    def ok(x, y, tuft=False):
        if near(path, x, y, 1.8 if tuft else 2.8):
            return False
        # (not in the house, nor right up against it)
        loc = Matrix.Rotation(math.radians(-HYAW), 3, 'Z') @ Vector((x - HX, y - HY, 0))
        if -9.0 < loc.x < 6.3 and -5.2 < loc.y < 7.5:
            return False
        if math.hypot(x + 9, y - 14) < 3:
            return False
        return True
    scatter(ok)
    return {'steps': (steps.x, steps.y), 'path_top': (-4, 43)}


# ── Rendering: the picture, and an index render for outlines and walking ────


def index_material():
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
    return ids


def height_material():
    """Each surface's height above the ground (z / 16 m), as plain light."""
    m = bpy.data.materials.new('heights')
    m.use_nodes = True
    nt = m.node_tree
    for n_ in list(nt.nodes):
        nt.nodes.remove(n_)
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    div = nt.nodes.new('ShaderNodeMath')
    div.operation = 'DIVIDE'
    div.inputs[1].default_value = 16
    em = nt.nodes.new('ShaderNodeEmission')
    out_ = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(geo.outputs['Position'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], div.inputs[0])
    nt.links.new(div.outputs[0], em.inputs['Color'])
    nt.links.new(em.outputs[0], out_.inputs['Surface'])
    return m


def render_heights(w, h):
    """Heights above the ground (m) of what each pixel shows, at w × h."""
    tmp = Path(tempfile.mkdtemp())
    keep = (scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.filter_width, bg.inputs['Strength'].default_value)
    scene.view_layers[0].material_override = height_material()
    scene.view_settings.view_transform = 'Raw'
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.filter_width = 1, False, 0.01
    bg.inputs['Strength'].default_value = 0
    scene.render.film_transparent = False
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.filepath = str(tmp / 'z.png')
    bpy.ops.render.render(write_still=True)
    scene.view_layers[0].material_override = None
    scene.view_settings.view_transform = 'Standard'
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.filter_width, bg.inputs['Strength'].default_value = keep
    z = np.asarray(Image.open(tmp / 'z.png').convert('RGB')).astype(float)[..., 0] / 255 * 16
    return z[SS // 2::SS, SS // 2::SS][:h, :w]


def render_two(w, h, transparent=False):
    """The picture (w × h pixel-art pixels, rendered at SS × that), and the
    index render; returns (picture, index) at w × h."""
    scene.render.resolution_x = w * SS
    scene.render.resolution_y = h * SS
    scene.render.film_transparent = transparent
    tmp = Path(tempfile.mkdtemp())
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    scene.render.filepath = str(tmp / 'beauty.png')
    bpy.ops.render.render(write_still=True)
    keep = (scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.filter_width, bg.inputs['Strength'].default_value)
    scene.view_layers[0].material_override = index_material()
    scene.view_settings.view_transform = 'Raw'
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.filter_width = 1, False, 0.01
    bg.inputs['Strength'].default_value = 0
    scene.render.film_transparent = False
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.filepath = str(tmp / 'ids.png')
    bpy.ops.render.render(write_still=True)
    scene.view_layers[0].material_override = None
    scene.view_settings.view_transform = 'Standard'
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.filter_width, bg.inputs['Strength'].default_value = keep
    beauty = Image.open(tmp / 'beauty.png').convert('RGBA')
    ids = np.asarray(Image.open(tmp / 'ids.png').convert('RGB')).astype(int)
    idx = (ids[..., 0] + ids[..., 1] * 256)[SS // 2::SS, SS // 2::SS][:h, :w]
    return beauty.resize((w, h), Image.Resampling.BOX), idx


def pixel_art(beauty, idx, colours=64, silhouette=False):
    """A limited palette, a little warmer, dark outlines round things (not
    between bits of ground); returns RGBA at the pixel art's size."""
    rgba = np.asarray(beauty).astype(float)
    alpha = rgba[..., 3]
    rgb = np.clip((rgba[..., :3] - 128) * 1.08 + 128, 0, 255)
    q = Image.fromarray(rgb.astype(np.uint8)).quantize(colors=colours, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    px = np.asarray(q).astype(float)
    solid = ((idx > 0) & (idx < WALK_INDEX)) | ((alpha > 128) & (idx == 0) & False)
    edge = np.zeros_like(solid)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nb = np.roll(np.roll(idx, dy, 0), dx, 1)
        edge |= solid & ((nb == 0) if silhouette else (nb != idx))  # (a sprite: just round him)
    px[edge] = px[edge] * 0.45 + np.array([40, 26, 12]) * 0.55
    a = np.where(alpha > 100, 255, 0)
    return np.dstack([px, a]).astype(np.uint8)


def to_px(p):
    co = world_to_camera_view(scene, cam, Vector(p))
    return round(co.x * BASE_W * PX), round((1 - co.y) * BASE_H * PX)


def write_mask(idx, start_world, name, what, lift=None):
    walk = idx >= WALK_INDEX
    under = np.zeros_like(walk)
    if lift is not None:
        # nor the ground right under things up to about 2.5 m (the bakkie, the
        # fence, the walls; not a tree's crown): where each of their pixels'
        # foot is, even where the ground shows through (under the bakkie,
        # between the fence's wires)
        ys, xs = np.nonzero((lift > 0) & (lift < 2.5 * math.cos(math.radians(ELEV)) / M_PER_PX))
        fy = ys + lift[ys, xs].astype(int)
        ok_ = fy < walk.shape[0]
        under = np.zeros_like(walk)
        under[fy[ok_], xs[ok_]] = True
    CELL = 4
    full = np.repeat(np.repeat(walk, PX, 0), PX, 1)
    rows, cols = full.shape[0] // CELL, full.shape[1] // CELL
    grid = full[:rows * CELL, :cols * CELL].reshape(rows, CELL, cols, CELL).mean((1, 3)) >= 0.5
    # (a cell with any of a thing's foot in it is not)
    grid &= ~under[:rows * CELL, :cols * CELL].reshape(rows, CELL, cols, CELL).any((1, 3))
    sx, sy = to_px(start_world)
    start = (sy // CELL, sx // CELL)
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
    dest = OUT or ROOT / 'src/pietman'
    dest.mkdir(parents=True, exist_ok=True)
    (dest / f'{name}Mask.js').write_text(
        '// Generated by scripts/render-pietman.py — do not edit by hand.\n'
        f'// Walkable cells ({what}) as a row-major, MSB-first bitset, base64.\n'
        f'export const CELL = {CELL};\nexport const COLS = {cols};\nexport const ROWS = {rows};\n'
        f"export const DATA = '{data}';\n")
    print(f'{name} mask: {cols}x{rows} cells, {int(keep.sum())} walkable')


# ── Boer Pietman: his model, walking ────────────────────────────────────────

CELL_W, CELL_H = 40, 56   # a frame, in pixel-art pixels
FEET = 50                 # the row his feet stand on
# (the order of the rows; three-quarter views, as isometric games have them:
# never quite side on, so he never goes thin)
DIRS = {'down': 20, 'left': -58, 'right': 58, 'up': 200}


def pietman():
    """Boer Pietman: veldskoene, khaki shorts and shirt, a leather belt, a
    wide-brimmed bush hat, a short brown beard. Returns his root and the
    pivots of his legs and arms (to swing as he walks)."""
    skin = mat('skin', '#f0b88a', noise=0.3, scale=6, dark='#dc9e70')
    khaki = mat('khaki', '#d4bc86', noise=0.4, scale=8, dark='#bca06c')
    shorts = mat('shorts', '#9a8a5e', noise=0.4, scale=8, dark='#7e7048')
    boots = mat('veldskoen', '#8a5a34')
    belt = mat('belt', '#4a2e18')
    hat = mat('hat', '#a08058', noise=0.3, scale=6, dark='#866844')
    band = mat('hatband', '#3a2a1a')
    beard = mat('beard', '#6a4a2a')
    root = bpy.data.objects.new('pietman', None)
    scene.collection.objects.link(root)

    def pivot(name, at):
        e = bpy.data.objects.new(name, None)
        scene.collection.objects.link(e)
        e.parent = root
        e.location = at
        return e
    legs = []
    for s_ in (-1, 1):
        hip = pivot(f'hip{s_}', (s_ * 0.1, 0, 0.86))
        P = dict(parent=hip)
        box(f'shortleg{s_}', -0.09, 0.09, -0.1, 0.1, -0.36, 0.02, shorts, **P)
        cylinder(f'shin{s_}', 0.06, -0.74, -0.34, 0, 0, skin, n=8, **P)
        box(f'boot{s_}', -0.07, 0.07, -0.17, 0.1, -0.86, -0.72, boots, **P)
        legs.append(hip)
    P = dict(parent=root)
    box('torso', -0.2, 0.2, -0.15, 0.15, 0.84, 1.42, khaki, **P)
    box('belt', -0.205, 0.205, -0.155, 0.155, 0.84, 0.9, belt, **P)
    box('buckle', -0.03, 0.03, -0.16, -0.154, 0.845, 0.895, mat('buckle', '#d8c070'), **P)
    box('pocketL', -0.15, -0.05, -0.155, -0.151, 1.22, 1.32, mat('pocket', '#a8905e'), **P)
    box('pocketR', 0.05, 0.15, -0.155, -0.151, 1.22, 1.32, mat('pocket', '#a8905e'), **P)
    box('collar', -0.1, 0.1, -0.155, 0.0, 1.38, 1.44, khaki, **P)
    cylinder('neck', 0.06, 1.4, 1.5, 0, 0, skin, n=8, **P)
    head = blob('head', 0, 0, 1.61, 0.145, skin, squash=1.08, seed=3, n=2, **P)
    blob('beard', 0, -0.085, 1.53, 0.095, beard, squash=0.7, seed=4, n=1, **P)
    blob('nose', 0, -0.145, 1.6, 0.03, skin, seed=5, n=0, **P)
    for s_ in (-1, 1):
        blob(f'eye{s_}', s_ * 0.055, -0.13, 1.635, 0.024, mat('eye', '#1e1610'), seed=6, n=0, **P)
    cylinder('brim', 0.23, 1.73, 1.75, 0, 0, hat, n=20, **P)
    cylinder('crown', 0.155, 1.74, 1.88, 0, 0, hat, n=14, **P)
    cylinder('band', 0.16, 1.745, 1.78, 0, 0, band, n=14, **P)
    arms = []
    for s_ in (-1, 1):
        sh = pivot(f'shoulder{s_}', (s_ * 0.255, 0, 1.38))
        P = dict(parent=sh)
        cylinder(f'sleeve{s_}', 0.065, -0.2, 0.03, 0, 0, khaki, n=8, **P)
        cylinder(f'arm{s_}', 0.048, -0.5, -0.18, 0, 0, skin, n=8, **P)
        blob(f'hand{s_}', 0, 0, -0.53, 0.055, skin, seed=7, n=0, **P)
        arms.append(sh)
    return root, legs, arms


def render_sprite():
    """His sheet: a row for each way he faces, four steps each (standing,
    left foot forward, standing, right foot forward), as pixel art."""
    root, legs, arms = pietman()
    # a soft light from the front as well, so he reads at this size
    fill_data = bpy.data.lights.new('fill', 'SUN')
    fill_data.energy = 1.8
    fill_data.angle = math.radians(30)
    fill = bpy.data.objects.new('fill', fill_data)
    scene.collection.objects.link(fill)
    fill.rotation_euler = Euler((math.radians(60), 0, 0), 'XYZ')
    centre_z = 0.95
    cam_data.ortho_scale = CELL_H * M_PER_PX
    # aim so his feet land on row FEET: the image's middle is (CELL_H / 2) rows above that
    up = Vector((0, math.cos(PITCH) * 0 + math.sin(math.radians(ELEV)) * 0, 0))
    sheet = np.zeros((CELL_H * 4, CELL_W * 4, 4), np.uint8)
    for row, (d, yaw) in enumerate(DIRS.items()):
        root.rotation_euler = Euler((0, 0, math.radians(yaw)))
        for f, swing in enumerate((0, 1, 0, -1)):
            for k, hip in enumerate(legs):
                hip.rotation_euler = Euler((math.radians(20 * swing * (1 if k == 0 else -1)), 0, 0))
            for k, sh in enumerate(arms):
                sh.rotation_euler = Euler((math.radians(-20 * swing * (1 if k == 0 else -1)), 0, 0))
            bpy.context.view_layer.update()
            # the picture's middle: the point on the camera's middle ray that's
            # (FEET - CELL_H / 2) rows above his feet
            rows_up = (FEET - CELL_H / 2) * M_PER_PX
            cam_up = cam.rotation_euler.to_matrix() @ Vector((0, 1, 0))
            mid = Vector((0, 0, 0)) + cam_up * rows_up
            cam.location = mid - (cam.rotation_euler.to_matrix() @ Vector((0, 0, -1))) * 50
            beauty, idx = render_two(CELL_W, CELL_H, transparent=True)
            art = pixel_art(beauty, idx, colours=64, silhouette=True)
            sheet[row * CELL_H:(row + 1) * CELL_H, f * CELL_W:(f + 1) * CELL_W] = art
    big = Image.fromarray(sheet, 'RGBA').resize((CELL_W * 4 * PX, CELL_H * 4 * PX), Image.Resampling.NEAREST)
    dest = OUT or ROOT / 'public/assets/pietman'
    dest.mkdir(parents=True, exist_ok=True)
    big.save(dest / 'pietman.png')
    print('sheet saved:', CELL_W * PX, 'x', CELL_H * PX, 'a frame; feet on row', FEET * PX)


if WHAT == 'sprite':
    cam.rotation_euler = Euler((PITCH, 0, 0), 'XYZ')
    scene.cycles.samples = 16
    render_sprite()

if WHAT in ('gate', 'house'):
    spots = place_gate() if WHAT == 'gate' else place_house()
    bpy.context.view_layer.update()
    beauty, idx = render_two(BASE_W, BASE_H)
    art = pixel_art(beauty, idx)
    pic = Image.fromarray(art[..., :3])
    dest = OUT or ROOT / 'public/assets/pietman'
    dest.mkdir(parents=True, exist_ok=True)
    pic.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(dest / f'{WHAT}.png', optimize=True)
    # what's in front of him: for each pixel of a thing (not the ground), how
    # far below it on the picture its foot is (its height, in pixels); the game
    # draws it over him when that foot is nearer us than his (src/pietman/)
    z = render_heights(BASE_W, BASE_H)
    solid = (idx > 0) & (idx < WALK_INDEX)
    lift = np.where(solid, np.clip(np.round(z * math.cos(math.radians(ELEV)) / M_PER_PX), 1, 255), 0).astype(np.uint8)
    Image.fromarray(lift, 'L').save(dest / f'{WHAT}-front.png', optimize=True)
    print('picture saved')
    write_mask(idx, (*next(iter(spots.values())), 0), WHAT, lift=lift, what={'gate': 'the veld, the farm road, round the bakkie', 'house': 'the veld and the path, round the house'}[WHAT])
    for k, v in spots.items():
        print(f'{k}:', to_px((*v, 0)))
