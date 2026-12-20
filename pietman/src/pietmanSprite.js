import { OUTLINE, grid, outline, blit } from './pixelArt.js';

// Boer Pietman, drawn as pixel art the way Boer Johan's farmer is: the same
// 16×28 body, dark outline and three-tone shading lit from the top-left; his
// own Karoo look: a khaki bush hat, a grey moustache, a khaki shirt with its
// sleeves rolled up, short brown shorts, long socks and veldskoene.
// Sheet 'pietman': rows down, left, right, up; four walking frames each.
// Animations `pietman-walk-${dir}` and `pietman-idle-${dir}`.

export const FRAME_W = 16;
export const FRAME_H = 28;
export const FEET_Y = 26; // the sprite row under his shoes
export const ART_PX = 3; // texture px per sprite pixel
export const DIRECTIONS = ['down', 'left', 'right', 'up'];

const SHADOW = 'rgba(40, 24, 0, 0.3)';
const PALETTE = {
  H: '#d2bc86', h: '#ad965e', j: '#7c673c', b: '#5a3a20', // khaki bush hat, its band
  S: '#e8b086', s: '#bc8058', e: OUTLINE,                  // sun-browned skin, eyes
  R: '#d0c8b8', r: '#9c9484',                              // grey hair and moustache
  C: '#c2aa72', c: '#8e784a', k: '#6a5634',                // khaki shirt, its pockets
  O: '#6e5a3c', o: '#4c3e28', l: '#3a2a18', g: '#c8a040',  // brown shorts, belt, buckle
  W: '#e2d8c0', w: '#b4a88c',                              // long socks
  B: '#9a6634', d: '#5e3a1a',                              // veldskoene
  x: OUTLINE,
};

// Head + torso, rows 1–19 (legs and arms are added per frame).
const UPPER = {
  down: [
    '......hHHh......',
    '.....hHHHHh.....',
    '.....HHHHHj.....',
    '.....bbbbbb.....',
    '.hHHHHHHHHHHHHh.',
    '..jhhhhhhhhhhj..',
    '....rssssssr....',
    '....RSSSSSSR....',
    '....SSeSSeSs....',
    '....sSSSSSSs....',
    '....sRRRRRRs....',
    '......ssss......',
    '....CCCCCCCc....',
    '....CkkCCkkc....',
    '....cCCCCCCc....',
    '....cCCCCCCc....',
    '.....llgllo.....',
    '.....OOOOOo.....',
    '.....oOOOoo.....',
  ],
  up: [
    '......hHHh......',
    '.....hHHHHh.....',
    '.....HHHHHj.....',
    '.....bbbbbb.....',
    '.hHHHHHHHHHHHHh.',
    '..jhhhhhhhhhhj..',
    '....rrrrrrrr....',
    '....rRRRRRRr....',
    '....sRRRRRRs....',
    '....rRRRRRRr....',
    '.....rrrrrr.....',
    '......ssss......',
    '....CCCCCCCc....',
    '....CCCCCCCc....',
    '....cCCCCCCc....',
    '....cCCCCCCc....',
    '.....llllll.....',
    '.....OOOOOo.....',
    '.....oOOOoo.....',
  ],
  left: [
    '.......hHHh.....',
    '......hHHHHh....',
    '......HHHHHj....',
    '......bbbbbb....',
    '.hHHHHHHHHHHHh..',
    '..jhhhhhhhhhj...',
    '.....sssssrr....',
    '....SSSSSSRr....',
    '....SeSSSsRr....',
    '....sSSSSsRr....',
    '....RRRSSsr.....',
    '.......sss......',
    '......CCCCc.....',
    '......CkCCc.....',
    '......CCCCc.....',
    '......cCCCc.....',
    '......lllll.....',
    '......OOOOo.....',
    '......oOOoo.....',
  ],
};

// Legs: shorts, a knee, long socks and a veldskoen; drawn below the torso.
const LEG = ['OOo', 'SSs', 'WWw', 'WWw', 'BBd', 'ddd'];
const LEG_TOP = 20;

function put(g, x, y, ch) {
  if (ch === '.' || y < 0 || y >= g.length || x < 0 || x >= g[0].length) return;
  g[y][x] = PALETTE[ch] ?? PALETTE[{ A: 'C', a: 'c' }[ch]];
}

function stamp(g, rows, x0, y0, offsets) {
  rows.forEach((row, r) => [...row].forEach((ch, c) => put(g, x0 + c + (offsets ? offsets[r] : 0), y0 + r, ch)));
}

// a leg, each row shifted by `offsets` (side-on strides); the far one darker
function leg(g, x, lift, offsets, back = false) {
  LEG.forEach((row, r) => {
    const dx = offsets ? offsets[r] : 0;
    [...row].forEach((ch, c) => put(g, x + c + dx, LEG_TOP + r - lift, back ? { O: 'o', W: 'w', B: 'd', S: 's' }[ch] || ch : ch));
  });
}

// Arms: a rolled-up sleeve, a bare forearm and a hand.
const ARM_L = ['.A', 'AA', 'Ss', 'SS'];
const ARM_R = ['a.', 'aa', 'ss', 'ss'];
const ARM_SIDE = ['.Aa.', 'xAax', 'xSsx', 'xSsx', '.xx.'];
const STRIDE_FWD = [0, -1, -1, -2, -2, -2];
const STRIDE_BACK = [0, 1, 1, 2, 2, 2];

// frame: 0 = stand, 1 = left foot forward, 2 = stand, 3 = right foot forward
function buildFrame(dir, frame) {
  const g = grid(FRAME_W, FRAME_H);
  const step = frame % 2 === 1;
  const bob = step ? 1 : 0;
  if (dir === 'down' || dir === 'up') {
    const liftL = frame === 1 ? 1 : 0;
    const liftR = frame === 3 ? 1 : 0;
    leg(g, 5, liftL, null);
    leg(g, 8, liftR, null);
    stamp(g, UPPER[dir], 0, 1 + bob);
    stamp(g, ARM_L, 2, 13 + bob + liftR);
    stamp(g, ARM_R, 12, 13 + bob + liftL);
  } else {
    // side on, drawn facing left; 'right' is mirrored
    const swing = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    const legFwd = swing === 0 ? null : swing > 0 ? STRIDE_FWD : STRIDE_BACK;
    const legBack = swing === 0 ? null : swing > 0 ? STRIDE_BACK : STRIDE_FWD;
    leg(g, 7, 0, legBack, true);
    leg(g, 6, 0, legFwd);
    stamp(g, UPPER.left, 0, 1 + bob);
    stamp(g, ARM_SIDE, 6, 13 + bob, [0, 0, swing, swing, 2 * swing].map(v => -v));
  }
  const done = outline(g);
  return dir === 'right' ? done.map(row => row.slice().reverse()) : done;
}

// a soft shadow under his feet (not outlined)
const SHADOW_ROWS = [[4, 8], [3, 10], [4, 8]];

function drawFrame(ctx, ox, oy, pixels, p) {
  ctx.fillStyle = SHADOW;
  SHADOW_ROWS.forEach(([x, w], r) => ctx.fillRect(ox + x * p, oy + (25 + r) * p, w * p, p));
  blit(ctx, pixels, ox, oy, p);
}

export function createPietman(scene, key = 'pietman', p = ART_PX) {
  if (scene.textures.exists(key)) return;
  const cols = 4;
  const fw = FRAME_W * p;
  const fh = FRAME_H * p;
  const tex = scene.textures.createCanvas(key, fw * cols, fh * DIRECTIONS.length);
  const ctx = tex.getContext();
  DIRECTIONS.forEach((dir, row) => {
    for (let frame = 0; frame < cols; frame++) {
      drawFrame(ctx, frame * fw, row * fh, buildFrame(dir, frame), p);
      tex.add(row * cols + frame, 0, frame * fw, row * fh, fw, fh);
    }
    const base = row * cols;
    scene.anims.create({ key: `${key}-walk-${dir}`, frames: [0, 1, 2, 3].map(f => ({ key, frame: base + f })), frameRate: 9, repeat: -1 });
    scene.anims.create({ key: `${key}-idle-${dir}`, frames: [{ key, frame: base }], frameRate: 1, repeat: -1 });
  });
  tex.refresh();
}
