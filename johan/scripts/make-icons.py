#!/usr/bin/env python3
"""The app's icon: Boer Johan close up, the farm's big red barn behind him.

The barn is the game's own (cut out of public/assets/map.png); Johan is drawn
here, big, in the colours of his sprite (src/CharacterSprite.js) and in its
pixels (2 map px each: ART_PX), lit from the top left, a dark outline round
him. Writes the icons the app is installed with (public/manifest.webmanifest,
index.html) into public/icons:

    python3 johan/scripts/make-icons.py

Needs Pillow and numpy.
"""
from pathlib import Path

import numpy as np
from PIL import Image

JOHAN = Path(__file__).resolve().parent.parent
MAP = JOHAN / 'public/assets/map.png'
OUT = JOHAN / 'public/icons'

OUTLINE = (46, 29, 12)
HAT = [(150, 100, 44), (184, 128, 56), (224, 176, 80), (248, 216, 112), (255, 236, 160)]
BAND = [(112, 34, 28), (140, 46, 36), (168, 58, 44), (200, 78, 60)]
SKIN = [(184, 112, 80), (216, 152, 112), (248, 200, 160), (255, 220, 188)]
HAIR = [(70, 42, 24), (94, 56, 32), (140, 84, 48), (172, 108, 64)]
SHIRT = [(112, 32, 30), (152, 47, 42), (208, 76, 58), (230, 108, 84)]
DENIM = [(36, 72, 108), (54, 98, 143), (79, 140, 192), (116, 172, 216)]
GOLD = [(176, 120, 40), (248, 216, 112), (255, 244, 190)]
WHITE = (251, 246, 234)

W, H = 128, 176  # Johan's own picture, in art pixels (his body goes on below)
CX = 64
yy, xx = np.mgrid[0:H, 0:W].astype(float)
X, Y = xx + 0.5, yy + 0.5


def ellipse(cx, cy, rx, ry):
    return ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 <= 1


def poly(*pts):
    """Inside a polygon (even-odd)."""
    inside = np.zeros((H, W), bool)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
        if y0 == y1:
            continue
        cross = (y0 > Y) != (y1 > Y)
        inside ^= cross & (X < (x1 - x0) * (Y - y0) / (y1 - y0) + x0)
    return inside


def noise(seed, size):
    r = np.random.default_rng(seed).random((H // size + 2, W // size + 2))
    return np.kron(r, np.ones((size, size)))[:H, :W]


BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32 - 0.5


class Picture:
    def __init__(self):
        self.rgb = np.zeros((H, W, 3), np.uint8)
        self.a = np.zeros((H, W), bool)

    def fill(self, mask, colours, light=None, dither=0.35):
        """A shape in bands of its colours, dark to light, by `light` (0 to 1)."""
        if light is None:
            self.rgb[mask] = colours
        else:
            d = np.tile(BAYER, (H // 4, W // 4))
            i = np.clip(np.round(light * (len(colours) - 1) + d * dither), 0, len(colours) - 1).astype(int)
            self.rgb[mask] = np.array(colours, np.uint8)[i][mask]
        self.a |= mask

    def edge(self, mask, colour=OUTLINE):
        """The outline just outside a shape."""
        m = np.pad(mask, 1)
        grown = m[:-2, 1:-1] | m[2:, 1:-1] | m[1:-1, :-2] | m[1:-1, 2:]
        self.fill(grown & ~mask, colour)


def mirror(x):
    return 2 * CX - x


def johan():
    p = Picture()

    # his body: the red shirt, sloping shoulders, sleeves going off below
    body = poly((50, 90), (36, 95), (24, 102), (18, 114), (14, 134), (12, H + 1), (116, H + 1), (114, 134), (110, 114), (104, 102), (92, 95), (78, 90))
    p.edge(body)
    folds = 0.12 * np.sin((X * 0.9 + Y * 0.5) / 3.4)
    p.fill(body, SHIRT, 0.72 - (X - 22) / 190 - np.clip((Y - 100) / 260, 0, 0.3) + folds)
    for s in (0, 1):  # where the sleeves are sewn on, down the inside of the arms
        arm = np.abs(X - ((31 if not s else mirror(31)) - (Y - 118) * (0.04 if not s else -0.04))) < 0.8
        p.fill(arm & (Y > 114) & body, SHIRT[0])

    # his neck, in the shadow of his chin
    neck = poly((53, 80), (52, 95), (64, 102), (76, 95), (75, 80))
    p.edge(neck)
    p.fill(neck, SKIN, np.where(Y < 92, 0.12, 0.42) - (X - 64) / 90)

    # the collar, open
    for s in (0, 1):
        f = (lambda x: x) if not s else mirror
        flap = poly((f(51), 87), (f(42), 95), (f(48), 106), (f(63), 101))
        p.edge(flap)
        p.fill(flap, SHIRT, 0.86 - 0.24 * s - (Y - 88) / 70)

    # the overalls: bib, straps over his shoulders, a pocket
    for s in (0, 1):
        f = (lambda x: x) if not s else mirror
        strap = poly((f(32), 97), (f(41), 94), (f(52), 120), (f(43), 122))
        p.edge(strap)
        p.fill(strap, DENIM, 0.78 - 0.2 * s - (Y - 94) / 120)
    bib = poly((42, 116), (86, 116), (89, 138), (98, 152), (98, H + 1), (30, H + 1), (30, 152), (39, 138))
    p.edge(bib)
    weave = 0.07 * (((X + Y) % 4) < 1)
    p.fill(bib, DENIM, 0.74 - (X - 40) / 130 - (Y - 116) / 260 + weave)
    p.fill(bib & (Y > 118) & (Y < 119.1), DENIM[0])
    pocket = poly((53, 126), (75, 126), (75, 140), (64, 144), (53, 140))
    p.edge(pocket, DENIM[0])
    p.fill(pocket, DENIM, 0.8 - (X - 53) / 90 - (Y - 126) / 80)
    p.fill(pocket & (Y < 128), DENIM[3])
    for s in (0, 1):  # the brass buckles
        cx = 47.5 if not s else mirror(47.5)
        b = (np.abs(X - cx) < 4.6) & (np.abs(Y - 119.5) < 4.1)
        p.edge(b)
        p.fill(b, GOLD, 0.95 - (X - cx + Y - 119.5 + 8) / 16)
        p.fill((np.abs(X - cx) < 1.6) & (np.abs(Y - 119.5) < 1.1), GOLD[0])

    # ears
    for s in (0, 1):
        ear = ellipse(41 if not s else mirror(41), 67, 4.6, 6.4)
        p.edge(ear)
        p.fill(ear, SKIN, np.full_like(X, 0.72 if not s else 0.38))
        p.fill(ellipse(41.6 if not s else mirror(41.6), 67.6, 2, 3.4), SKIN[1 - s])

    # his hair, down the sides, and his face
    face = ellipse(64, 63, 22.5, 26.5) & (Y > 40) | ((np.abs(X - 64) < 22) & (Y > 44) & (Y < 66))
    p.edge(face)
    p.fill(face, SKIN, 0.78 - np.clip((X - 72) / 34, 0, 0.5) - np.clip((Y - 78) / 24, 0, 0.42), 0.25)
    p.fill(face & (Y < 57), SKIN[1])        # the shade of the brim
    p.fill(face & (Y < 54.5), SKIN[0])
    for s in (0, 1):
        f = (lambda x: x) if not s else mirror
        side = poly((f(40), 46), (f(50), 46), (f(48.5), 56), (f(46), 62), (f(45), 70), (f(41), 70))
        p.fill(side & face, HAIR, 0.62 - 0.3 * s + 0.35 * np.sin(X * 1.7 + Y * 0.3) * 0.6)

    # cheeks, eyes, brows, nose and a wide smile
    for s in (0, 1):
        f = (lambda x: x) if not s else mirror
        p.fill(ellipse(f(49.5), 74.5, 4.2, 2.7) & face, (240, 158, 124) if not s else (222, 138, 104))
        eye = ellipse(f(54.5), 66, 2.9, 4.4)
        p.fill(eye, OUTLINE)
        glint = ellipse(f(54.5) - 0.9, 64.4, 1.25, 1.5)
        p.fill(glint, WHITE)
        brow = poly((f(48.5), 60), (f(51), 57.8), (f(58), 58), (f(58.6), 60), (f(52), 60.2), (f(49), 62))
        p.fill(brow, HAIR[1])
    p.fill(ellipse(64.5, 72.5, 3.9, 3.1), SKIN[1])
    p.fill(ellipse(63.4, 71.4, 3, 2.3), SKIN[3])
    mouth = ellipse(64, 77.4, 10.2, 7.6) & (Y > 77.6)
    p.edge(mouth & (Y > 77.6), SKIN[0])
    p.fill(mouth, (122, 42, 32))
    p.fill(mouth & (Y < 80.4), WHITE)
    p.fill(mouth & (Y > 82.2) & (np.abs(X - 64) < 5), (214, 100, 84))
    for x in (53.2, mirror(53.2)):
        p.fill(ellipse(x, 77.6, 1.3, 1.5), SKIN[0])

    # the straw hat: its crown, the red band, the wide brim
    crown = (ellipse(64, 33, 22, 22) & (Y < 33)) | poly((42, 33), (86, 33), (88, 48), (40, 48))
    crown &= ~(ellipse(64, 9.5, 8, 3.6))  # the dent on top
    p.edge(crown)
    straw = 0.09 * np.sin(X * 1.9 + np.sin(Y * 0.8) * 1.4) + 0.08 * (np.floor(Y / 3) % 2)
    p.fill(crown, HAT, 0.86 - np.clip((X - 50) / 62, 0, 0.6) - np.clip((Y - 20) / 100, 0, 0.3) + straw, 0.3)
    band = crown & (Y > 36 + ((X - 64) / 22) ** 2 * -1.6 + 1.6) & (Y < 45)
    p.fill(band, BAND, 0.85 - (X - 42) / 62)
    p.fill(crown & ~band & (Y > 35) & (Y < 38), HAT[1])
    brim = ellipse(64, 47, 42, 9.6)
    brim &= ~(ellipse(64, 35, 24, 10.5))
    p.edge(brim)
    rings = 0.1 * np.sin(np.hypot((X - 64) / 42, (Y - 47) / 9.6) * 16)
    p.fill(brim, HAT, 0.92 - np.clip((X - 40) / 90, 0, 0.5) - np.clip((Y - 48) / 14, 0, 0.55) + rings, 0.3)
    p.fill(brim & (Y > 53.6 - ((X - 64) / 42) ** 2 * 7), HAT[1])
    return p


AT = (570, 210)  # where Johan's middle and the top of his picture come, on the map


def icon(art, centre):
    """The whole picture, `art` art pixels square: the map round `centre`
    (map px), and Johan in front of the barn's side, its doors and its
    window beside him. 2 map px to each art pixel."""
    n = art * 2
    x0, y0 = centre[0] - art, centre[1] - art
    img = Image.open(MAP).convert('RGB').crop((x0, y0, x0 + n, y0 + n))
    p = johan()
    rgba = np.dstack([p.rgb, np.where(p.a, 255, 0).astype(np.uint8)])
    him = Image.fromarray(rgba).resize((W * 2, H * 2), Image.NEAREST)
    img.paste(him, (AT[0] - CX * 2 - x0, AT[1] - y0), him)
    return img


def save(img, name, size):
    # blown up in whole pixels first, so they stay square and even
    k = -(-size * 2 // img.width)
    big = img.resize((img.width * k, img.height * k), Image.NEAREST)
    big.resize((size, size), Image.BOX if size < 512 else Image.LANCZOS).save(OUT / name, optimize=True)
    print(name, size)


if __name__ == '__main__':
    square = icon(140, (538, 290))
    save(square, 'johan-192.png', 192)
    save(square, 'johan-512.png', 512)
    save(square, 'johan-apple-180.png', 180)
    # Android cuts its own shape (often a circle) out of this one: Johan and
    # the barn are within the middle four fifths
    save(icon(164, (556, 296)), 'johan-maskable-512.png', 512)
