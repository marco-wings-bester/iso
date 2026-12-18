"""Building blocks for the Blender-made pictures (scripts/render-church.py,
scripts/render-oldtown.py): materials made of procedural textures (stone
courses, roof tiles, cobbles, noise), simple meshes (boxes, roofs, arches,
cylinders, lumpy balls for leaves), each object numbered for the index
render (outlines round things, and where Johan can walk: WALK_INDEX up).
Import after `import bpy`; it uses the current scene.
"""
import math
import random

import bpy
from mathutils import Vector

scene = bpy.context.scene

# ── Materials ───────────────────────────────────────────────────────────────

MATS = {}


def hexrgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c) + (1,)


def mat(name, base, rough=0.85, noise=0.0, scale=4.0, dark=None, pattern=None, emit=None, bump=0.0, brick=None, mortar='#8a7a62'):
    """A material: `base` colour, with `noise` of variation towards `dark`, or
    a `pattern` ('brick' stones, 'tiles' roof rows, 'cobble' stones, 'stripes');
    `bump`: how much the pattern stands out in relief (bricks proud of their
    mortar, cobbles of the gaps); `brick`: (brick width, row height, mortar
    size) for the brick pattern."""
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = rough
    coord = nt.nodes.new('ShaderNodeTexCoord')
    colour = None
    relief = None
    if pattern == 'brick':
        b = nt.nodes.new('ShaderNodeTexBrick')
        b.inputs['Scale'].default_value = scale
        b.inputs['Mortar Size'].default_value = 0.04
        if brick:
            b.inputs['Brick Width'].default_value = brick[0]
            b.inputs['Row Height'].default_value = brick[1]
            b.inputs['Mortar Size'].default_value = brick[2]
            b.inputs['Bias'].default_value = 0.0
        b.inputs['Color1'].default_value = hexrgb(base)
        b.inputs['Color2'].default_value = hexrgb(dark or base)
        b.inputs['Mortar'].default_value = hexrgb(mortar)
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
        relief = b.outputs['Fac']  # (1 in the mortar)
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
        relief = ramp.outputs['Color']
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
    if bump and colour is not None:
        bn = nt.nodes.new('ShaderNodeBump')
        bn.inputs['Strength'].default_value = bump
        bn.inputs['Distance'].default_value = 0.02
        if pattern == 'brick':
            bn.invert = True  # (the mortar sunk between the bricks)
        nt.links.new(relief or colour, bn.inputs['Height'])
        nt.links.new(bn.outputs['Normal'], bsdf.inputs['Normal'])
    else:
        bsdf.inputs['Base Color'].default_value = hexrgb(base)
    if emit:
        bsdf.inputs['Emission Color'].default_value = hexrgb(emit[0])
        bsdf.inputs['Emission Strength'].default_value = emit[1]
    MATS[name] = m
    return m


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
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=n + 1, radius=r)
    rr = random.Random(seed)
    for v in bm.verts:
        k = 1 + (rr.random() - 0.5) * 0.28
        v.co = Vector((v.co.x * k + x, v.co.y * k + y, v.co.z * k * squash + z))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    return link(o, material, **kw)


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


