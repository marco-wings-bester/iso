import Phaser from 'phaser';
import { OUTLINE, grid, outline, blit } from './pixelArt.js';

// Boer Pietman, drawn as pixel art the way Boer Johan's farmer is: the same
// 16×28 body, dark outline and three-tone shading lit from the top-left; his
// own Karoo look: a khaki bush hat, a grey moustache, a khaki shirt with its
// sleeves rolled up, short brown shorts, long socks and veldskoene.
// And Betty, his wife. A sheet: rows down, left, right, up; four walking
// frames each; animations `${key}-walk-${dir}` and `${key}-idle-${dir}`.

export const FRAME_W = 16;
export const FRAME_H = 28;
export const FEET_Y = 26; // the sprite row under his shoes
export const ART_PX = 3; // texture px per sprite pixel
export const DIRECTIONS = ['down', 'left', 'right', 'up'];

const SHADOW = 'rgba(40, 24, 0, 0.3)';
const PIETMAN_PALETTE = {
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

// Betty, his wife: her grey-blonde hair up in a bun, a blue dress with a
// white apron down to her shoes (as Boer Johan's Sarah is drawn).
const BETTY_PALETTE = {
  ...PIETMAN_PALETTE,
  R: '#dcc89a', r: '#a89466',                              // hair
  S: '#f2c49c', s: '#cc9470', p: '#d07070',                // skin, lips
  C: '#5a86c0', c: '#3c6096',                              // dress
  O: '#f6eedc', o: '#d6cab0',                              // apron
  B: '#7a4a2a', d: '#4a2a14',                              // shoes
};
const BUN = {
  down: ['.......rr.......', '......rRRr......', '.....rRRRRr.....', '....rRRRRRRr....'],
  left: ['.........rr.....', '........rRRr....', '......rRRRRr....', '.....rRRRRRRr...'],
};
const BETTY_UPPER = {
  down: [...BUN.down,
    '....rRRRRRRr....', '....rSSSSSSr....', '....RSSSSSSR....', '....RSeSSeSR....', '....RSSSSSSR....',
    '....rsSppSsr....', '.....sSSSSs.....', '......ssss......', '....CCOOOOCc....', '....CCOOOOCc....',
    '....cCOOOOCc....', '....cCOOOOCc....', '...cCCOOOOCcc...', '...cCOOOOOOCc...', '..cCCOOOOOOCcc..'],
  up: [...BUN.down,
    '....rRRRRRRr....', '....rRRRRRRr....', '....RRRRRRRR....', '....rRRRRRRr....', '....rRRRRRRr....',
    '.....rRRRRr.....', '.....sSSSSs.....', '......ssss......', '....CCCCCCCc....', '....CCCCCCCc....',
    '....cCCCCCCc....', '....cCoooCCc....', '...cCCCCCCCcc...', '...cCCCCCCCCc...', '..cCCCCCCCCCcc..'],
  left: [...BUN.left,
    '.....rRRRRRRr...', '....SSSSSSRRr...', '....SeSSSsRRr...', '....SSSSSsRRr...', '....spSSSsRr....',
    '.....sSSSsr.....', '.......sss......', '.......ss.......', '......COOCc.....', '......COOCc.....',
    '......COOCc.....', '......COOCc.....', '.....cCOOCCc....', '.....cCOOCCc....', '....cCCOOCCCc...'],
};
const BETTY_SKIRT = {
  down: ['..cCCOOOOOOCcc..', '..cCCOOOOOOCCc..', '.cCCCOOOOOOCCcc.', '.cCCCooooooCCcc.'],
  up: ['..cCCCCCCCCCcc..', '..cCCCCCCCCCCc..', '.cCCCCCCCCCCCcc.', '.ccCCCCCCCCCCcc.'],
  left: ['....cCCOOCCCc...', '....cCCOOCCCCc..', '...cCCCOOCCCCc..', '...ccCCooCCCcc..'],
};

export const PIETMAN = { palette: PIETMAN_PALETTE, upper: UPPER };

// Pietman with his sunglasses on (from the bakkie's dashboard): dark lenses
// with a glint, over his eyes.
const withRow = (rows, i, row) => rows.map((r, j) => (j === i ? row : r));
export const PIETMAN_SHADES = {
  palette: { ...PIETMAN_PALETTE, z: '#24242a', Z: '#6a7a8a' },
  upper: {
    down: withRow(UPPER.down, 8, '....xZzxZzxs....'),
    up: UPPER.up,
    left: withRow(UPPER.left, 8, '....ZzxxxsRr....'),
  },
};
export const BETTY = { palette: BETTY_PALETTE, upper: BETTY_UPPER, skirt: BETTY_SKIRT };

// Legs: shorts, a knee, long socks and a veldskoen; drawn below the torso.
const LEG = ['OOo', 'SSs', 'WWw', 'WWw', 'BBd', 'ddd'];
const LEG_TOP = 20;

let look; // who's being drawn: { palette, upper, skirt }

function put(g, x, y, ch) {
  if (ch === '.' || y < 0 || y >= g.length || x < 0 || x >= g[0].length) return;
  g[y][x] = look.palette[ch] ?? look.palette[{ A: 'C', a: 'c' }[ch]];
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
  const boot = (x, lift) => stamp(g, ['BB', 'dd'], x, 24 - lift); // (under a skirt)
  if (dir === 'down' || dir === 'up') {
    const liftL = frame === 1 ? 1 : 0;
    const liftR = frame === 3 ? 1 : 0;
    if (look.skirt) {
      boot(5, liftL);
      boot(9, liftR);
    } else {
      leg(g, 5, liftL, null);
      leg(g, 8, liftR, null);
    }
    stamp(g, look.upper[dir], 0, 1 + bob);
    if (look.skirt) stamp(g, look.skirt[dir], 0, 20 + bob);
    stamp(g, ARM_L, 2, 13 + bob + liftR);
    stamp(g, ARM_R, 12, 13 + bob + liftL);
  } else {
    // side on, drawn facing left; 'right' is mirrored
    const swing = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    const legFwd = swing === 0 ? null : swing > 0 ? STRIDE_FWD : STRIDE_BACK;
    const legBack = swing === 0 ? null : swing > 0 ? STRIDE_BACK : STRIDE_FWD;
    if (look.skirt) {
      boot(8 + swing, 0);
      boot(6 - swing, 0);
    } else {
      leg(g, 7, 0, legBack, true);
      leg(g, 6, 0, legFwd);
    }
    stamp(g, look.upper.left, 0, 1 + bob);
    if (look.skirt) stamp(g, look.skirt.left, 0, 20 + bob);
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

// A sheet `key` of `who` (PIETMAN, BETTY), `p` texture px a sprite pixel (1:
// crisp, for indoors).
export function createSheet(scene, key, who = PIETMAN, p = ART_PX) {
  if (scene.textures.exists(key)) return;
  look = who;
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
  if (p === 1) tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

// his sheet outdoors, with or without his sunglasses; returns its key
export function createPietman(scene, shades = false) {
  const key = shades ? 'pietman-shades' : 'pietman';
  createSheet(scene, key, shades ? PIETMAN_SHADES : PIETMAN);
  return key;
}
