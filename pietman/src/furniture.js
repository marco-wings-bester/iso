import Phaser from 'phaser';
import { obj, rng } from './pixelArt.js';

// Furniture and room parts, drawn as pixel art the way Boer Johan's interiors
// are (copied from johan/src/interiors.js): dark outlines, three-tone shading
// lit from the top-left. Units are sprite pixels.

export const WALL = 6; // side/bottom wall thickness

const C = {
  woodHi: '#e0a868', woodLt: '#c88a52', wood: '#a86a3c', woodDk: '#8c5838', woodDkr: '#7a4a2a',
  woodDeep: '#5a3418', seam: '#4a2a14',
  strawHi: '#f8d870', straw: '#e0b050', strawDk: '#b88038',
  red: '#d04c3a', redHi: '#f07a5a', redDk: '#982f2a',
  linen: '#f8f0e0', linenDk: '#d8ccb8', white: '#ffffff',
  stoneHi: '#c4c4bc', stone: '#a8a8a0', stoneDk: '#88887e', stoneDkr: '#686860',
  metalHi: '#d0d8e0', metal: '#a0a8b4', metalDk: '#5a6070',
  leaf: '#5f9e38', leafHi: '#8cc850', leafDk: '#3f7228',
  glass: '#a8d8f0', glassDk: '#80b8dc', glint: '#e8f8ff',
  dark: '#2e1d0c',
};

const fill = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
const SHADOW = 'rgba(40, 20, 0, 0.28)';
const drop = (ctx, x, y, w, h) => fill(ctx, x + 1, y + h + 1, w, 2, SHADOW);

// ── Floors & walls ────────────────────────────────────────────────────────

function planks(ctx, x0, y0, w, h, t, seed) {
  const R = rng(seed);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, w, h);
  ctx.clip();
  for (let y = y0; y < y0 + h; y += 6) {
    fill(ctx, x0, y, w, 6, t.base);
    fill(ctx, x0, y, w, 1, t.hi);
    fill(ctx, x0, y + 5, w, 1, t.seam);
    for (let x = x0 - Math.floor(R() * 30); x < x0 + w; x += 24 + Math.floor(R() * 20)) {
      fill(ctx, x, y, 1, 5, t.seam);
      fill(ctx, x + 1, y + 1, 1, 4, t.hi);
    }
    for (let i = 0; i < w / 14; i++) {
      fill(ctx, x0 + Math.floor(R() * w), y + 2 + Math.floor(R() * 2), 2 + Math.floor(R() * 4), 1, t.grain);
    }
  }
  ctx.restore();
}

// Ceiling edge, wall-floor shadow and the side/bottom walls with the door gap.
function frame(ctx, room) {
  const { w, h, wallH, door } = room;
  fill(ctx, 0, 0, w, 4, C.woodDeep);
  fill(ctx, 0, 4, w, 1, C.dark);
  fill(ctx, 0, wallH, w, 3, SHADOW);

  const strip = (x, y, sw, sh) => {
    fill(ctx, x, y, sw, sh, '#6b4226');
    fill(ctx, x, y, sw, 1, C.woodDk);
  };
  strip(0, 0, WALL, h);
  strip(w - WALL, 0, WALL, h);
  fill(ctx, WALL, 0, 1, h, C.dark);
  fill(ctx, w - WALL - 1, 0, 1, h, C.dark);
  strip(0, h - WALL, door.x, WALL);
  strip(door.x + door.w, h - WALL, w - door.x - door.w, WALL);
  fill(ctx, WALL, h - WALL - 1, door.x - WALL, 1, C.dark);
  fill(ctx, door.x + door.w, h - WALL - 1, w - WALL - door.x - door.w, 1, C.dark);
  // door posts
  fill(ctx, door.x - 2, h - WALL - 1, 2, WALL + 1, C.dark);
  fill(ctx, door.x + door.w, h - WALL - 1, 2, WALL + 1, C.dark);
}

function doormat(ctx, room) {
  const x = room.door.x + 1;
  const y = room.h - WALL - 10;
  const w = room.door.w - 2;
  fill(ctx, x, y, w, 8, C.strawDk);
  for (let i = 0; i < 8; i += 2) fill(ctx, x + 1, y + i, w - 2, 1, i % 4 ? C.straw : '#a06a30');
  fill(ctx, x, y + 7, w, 1, C.woodDeep);
}

// ── Furniture & props ─────────────────────────────────────────────────────

function windowPane(ctx, x, y) {
  obj(ctx, x, y, 22, 18, r => {
    r(0, 0, 22, 18, C.woodDk);
    r(2, 2, 18, 13, C.glass);
    r(2, 9, 18, 6, C.glassDk);
    r(10, 2, 2, 13, C.woodDk);
    r(2, 8, 18, 1, C.woodDk);
    r(3, 3, 3, 1, C.glint);
    r(3, 4, 1, 2, C.glint);
    r(13, 3, 2, 1, C.glint);
    r(0, 15, 22, 3, C.woodLt);
    r(0, 17, 22, 1, C.wood);
  });
  [x - 3, x + 21].forEach(cx => obj(ctx, cx, y - 1, 4, 15, r => {
    r(0, 0, 4, 15, C.red);
    r(2, 0, 2, 15, C.redDk);
    r(0, 0, 1, 15, C.redHi);
  }));
}

// Light from a window falling across the floor
function windowLight(ctx, x, y, w = 22, len = 26) {
  for (let i = 0; i < len; i++) fill(ctx, x + Math.floor(i * 0.5), y + i, w, 1, 'rgba(255, 238, 180, 0.16)');
}

function fireplace(ctx, x, y) {
  obj(ctx, x, y, 32, 40, r => {
    r(0, 0, 32, 40, C.stone);
    for (let row = 0, yy = 0; yy < 40; yy += 6, row++) {
      r(0, yy + 5, 32, 1, C.stoneDk);
      for (let xx = row % 2 ? 4 : 0; xx < 32; xx += 9) {
        r(xx, yy, 1, 5, C.stoneDk);
        r(xx + 1, yy, 4, 1, C.stoneHi);
      }
    }
    r(7, 20, 18, 20, C.dark);
    r(8, 19, 16, 1, C.dark);
    r(10, 18, 12, 1, C.dark);
    r(8, 34, 16, 6, '#4a1e10');
    r(9, 36, 14, 3, C.woodDkr);
  });
  obj(ctx, x - 2, y + 11, 36, 4, r => {
    r(0, 0, 36, 4, C.wood);
    r(0, 0, 36, 1, C.woodLt);
    r(0, 3, 36, 1, C.woodDkr);
  });
  obj(ctx, x - 3, y + 40, 38, 5, r => {
    r(0, 0, 38, 5, C.stoneDk);
    r(0, 0, 38, 1, C.stone);
    r(9, 1, 1, 4, C.stoneDkr);
    r(22, 1, 1, 4, C.stoneDkr);
  });
  // candle and a little jug on the mantel
  obj(ctx, x + 3, y + 6, 3, 5, r => { r(0, 0, 3, 5, C.linen); r(2, 0, 1, 5, C.linenDk); });
  fill(ctx, x + 4, y + 3, 1, 2, C.strawHi);
  obj(ctx, x + 24, y + 5, 5, 6, r => { r(0, 1, 5, 5, '#5b86c4'); r(1, 0, 3, 1, '#5b86c4'); r(3, 1, 2, 5, '#3f5f96'); });
}

function bed(ctx, x, y) {
  drop(ctx, x, y, 28, 44);
  obj(ctx, x, y, 28, 44, r => {
    r(0, 0, 28, 10, C.woodDk);
    r(0, 0, 28, 2, C.wood);
    r(4, 3, 20, 5, C.woodDkr);
    r(0, 0, 3, 12, C.woodDkr);
    r(25, 0, 3, 12, C.woodDkr);
    r(0, 0, 3, 2, C.woodLt);
    r(25, 0, 3, 2, C.woodLt);
    r(2, 10, 24, 30, C.linen);
    r(5, 11, 18, 7, C.white);
    r(5, 16, 18, 2, C.linenDk);
    r(2, 19, 24, 3, C.linen);
    r(2, 21, 24, 1, C.linenDk);
    r(2, 22, 24, 18, C.red);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 6; i++) if ((i + j) % 2) r(2 + i * 4, 22 + j * 4 + 1, 4, 4, C.redHi);
    }
    r(2, 22, 1, 18, C.redHi);
    r(24, 22, 2, 18, C.redDk);
    r(0, 39, 28, 5, C.woodDk);
    r(0, 39, 28, 1, C.wood);
    r(0, 39, 3, 5, C.woodDkr);
    r(25, 39, 3, 5, C.woodDkr);
  });
}

function bookshelf(ctx, x, y, seed) {
  const R = rng(seed);
  const drawn = [];
  const books = [C.red, '#5b86c4', C.leaf, C.straw, C.woodDkr, '#8a5ab0', C.linen];
  drop(ctx, x, y, 24, 34);
  obj(ctx, x, y, 24, 34, r => {
    r(0, 0, 24, 34, C.woodDkr);
    r(0, 0, 24, 2, C.wood);
    for (let s = 0; s < 3; s++) {
      const sy = 3 + s * 10;
      r(2, sy, 20, 8, C.seam);
      for (let bx = 2; bx < 21;) {
        const bw = 2 + Math.floor(R() * 2);
        const bh = 5 + Math.floor(R() * 3);
        if (R() < 0.12) { bx += bw; continue; }
        const c = books[Math.floor(R() * books.length)];
        r(bx, sy + 8 - bh, Math.min(bw, 22 - bx), bh, c);
        drawn.push({ x: x + bx, y: y + sy + 8 - bh, w: Math.min(bw, 22 - bx), h: bh, shelf: s, c });
        r(bx, sy + 8 - bh, 1, bh, 'rgba(255,255,255,0.25)');
        bx += bw;
      }
      r(0, sy + 8, 24, 2, C.woodDk);
    }
    r(0, 32, 24, 2, C.woodDeep);
  });
  return drawn;
}

function table(ctx, x, y) {
  drop(ctx, x, y, 32, 20);
  obj(ctx, x, y, 32, 20, r => {
    r(0, 0, 32, 14, C.woodLt);
    r(0, 0, 32, 1, C.woodHi);
    r(2, 5, 6, 1, C.wood);
    r(25, 9, 5, 1, C.wood);
    r(8, 0, 16, 14, C.linen);
    for (let i = 0; i < 16; i += 2) { r(8 + i, 0, 1, 1, C.red); r(8 + i, 13, 1, 1, C.red); }
    r(8, 12, 16, 1, C.linenDk);
    r(0, 14, 32, 3, C.woodDk);
    r(1, 17, 3, 3, C.woodDkr);
    r(28, 17, 3, 3, C.woodDkr);
  });
  // a mug (the pie goes on the cloth once it's baked)
  obj(ctx, x + 26, y + 3, 3, 4, r => { r(0, 0, 3, 4, '#5b86c4'); r(2, 0, 1, 4, '#3f5f96'); });
}

// The kitchen dresser: plates and jars on open shelves, a worktop, and the
// cupboard underneath where the baking things are kept. 16×42.
function dresser(ctx, x, y) {
  drop(ctx, x, y, 16, 42);
  obj(ctx, x, y, 16, 42, r => {
    r(0, 0, 16, 42, C.woodDk);
    r(0, 0, 16, 2, C.wood);
    r(2, 3, 12, 19, C.seam);
    r(2, 12, 12, 1, C.woodDk);
    [2, 6, 10].forEach(px => { r(px, 5, 4, 6, C.linen); r(px + 1, 7, 2, 2, '#5b86c4'); });
    r(3, 15, 3, 7, C.glass); r(3, 15, 3, 1, C.redDk);
    r(7, 16, 3, 6, C.straw); r(7, 16, 3, 1, C.woodDkr);
    r(11, 17, 2, 5, C.glassDk);
    r(0, 22, 16, 3, C.woodLt);
    r(0, 22, 16, 1, C.woodHi);
    r(1, 26, 6, 13, C.wood); r(9, 26, 6, 13, C.wood);
    r(1, 26, 6, 1, C.woodLt); r(9, 26, 6, 1, C.woodLt);
    r(6, 31, 1, 2, C.strawHi); r(9, 31, 1, 2, C.strawHi);
    r(0, 40, 16, 2, C.woodDeep);
  });
}

// A little cast-iron cooking stove with an oven, its pipe going up the wall.
// 14×28.
function stove(ctx, x, y) {
  obj(ctx, x + 8, 3, 3, y - 2, r => { r(0, 0, 3, y, '#3a3a40'); r(0, 0, 1, y, '#5a5a64'); });
  drop(ctx, x, y + 6, 14, 22);
  obj(ctx, x, y, 14, 28, r => {
    r(0, 0, 14, 6, '#4a4a52');
    r(0, 0, 14, 1, '#6a6a74');
    r(2, 1, 4, 3, '#2a2a30'); r(8, 1, 4, 3, '#2a2a30');
    r(0, 6, 14, 22, '#34343a');
    r(0, 6, 14, 1, '#5a5a64');
    r(2, 8, 10, 4, '#24242a');
    r(3, 9, 8, 1, '#a04020');
    r(2, 14, 10, 10, '#2a2a30');
    r(2, 14, 10, 1, '#5a5a64');
    r(4, 15, 6, 1, C.metal);
    r(1, 26, 2, 2, '#24242a'); r(11, 26, 2, 2, '#24242a');
  });
}

// A chair facing the room, standing behind the table (its seat and legs
// are hidden by the tabletop).
function seatChair(ctx, x, y) {
  obj(ctx, x, y, 14, 13, r => {
    r(1, 0, 12, 2, C.woodDk);
    r(1, 0, 12, 1, C.wood);
    r(1, 2, 2, 7, C.woodDk);
    r(11, 2, 2, 7, C.woodDk);
    r(3, 5, 8, 1, C.woodDkr);
    r(0, 8, 14, 5, C.wood);
    r(0, 8, 14, 1, C.woodLt);
  });
}

function chair(ctx, x, y, flip) {
  drop(ctx, x, y, 10, 16);
  obj(ctx, x, y, 10, 16, r => {
    const bx = flip ? 7 : 0;
    r(0, 6, 10, 6, C.wood);
    r(0, 6, 10, 1, C.woodLt);
    r(bx, 0, 3, 12, C.woodDk);
    r(bx, 0, 3, 1, C.wood);
    r(0, 12, 2, 4, C.woodDkr);
    r(8, 12, 2, 4, C.woodDkr);
  });
}

function rug(ctx, x, y, w, h) {
  fill(ctx, x, y, w, h, '#7a2a20');
  fill(ctx, x + 1, y + 1, w - 2, h - 2, '#b8402e');
  fill(ctx, x + 3, y + 3, w - 6, h - 6, C.strawHi);
  fill(ctx, x + 4, y + 4, w - 8, h - 8, '#b8402e');
  const cx = x + Math.floor(w / 2);
  const cy = y + Math.floor(h / 2);
  for (let i = 0; i < 7; i++) {
    fill(ctx, cx - i, cy - 6 + i, 1, 1, C.strawHi);
    fill(ctx, cx + i, cy - 6 + i, 1, 1, C.strawHi);
    fill(ctx, cx - i, cy + 6 - i, 1, 1, C.strawHi);
    fill(ctx, cx + i, cy + 6 - i, 1, 1, C.strawHi);
  }
  fill(ctx, cx - 1, cy - 1, 3, 3, '#d8604a');
  for (let i = 2; i < h - 2; i += 2) { fill(ctx, x - 2, y + i, 2, 1, C.linen); fill(ctx, x + w, y + i, 2, 1, C.linen); }
}

function plant(ctx, x, y) {
  drop(ctx, x + 2, y + 14, 10, 8);
  obj(ctx, x, y, 14, 15, r => {
    r(4, 0, 6, 15, C.leafDk);
    r(0, 4, 6, 6, C.leaf);
    r(8, 1, 6, 7, C.leaf);
    r(3, 8, 8, 7, C.leaf);
    r(1, 4, 2, 1, C.leafHi); r(9, 2, 2, 1, C.leafHi); r(5, 9, 2, 1, C.leafHi); r(5, 1, 2, 2, C.leafHi);
  });
  obj(ctx, x + 2, y + 14, 10, 8, r => {
    r(0, 0, 10, 8, '#c8603a');
    r(0, 0, 10, 2, '#e07850');
    r(7, 2, 3, 6, '#a0482a');
  });
}

function chest(ctx, x, y) {
  drop(ctx, x, y, 22, 16);
  obj(ctx, x, y, 22, 16, r => {
    r(0, 0, 22, 6, C.wood);
    r(0, 0, 22, 1, C.woodLt);
    r(0, 6, 22, 10, C.woodDk);
    r(0, 6, 22, 1, C.dark);
    r(4, 0, 2, 16, C.metalDk);
    r(16, 0, 2, 16, C.metalDk);
    r(4, 0, 2, 1, C.metal);
    r(16, 0, 2, 1, C.metal);
    r(10, 5, 2, 3, C.strawHi);
  });
}

// the fire in the fireplace, flickering
function flames(scene, x, y) {
  if (!scene.textures.exists('fire')) {
    const tex = scene.textures.createCanvas('fire', 24, 10);
    const ctx = tex.getContext();
    const shapes = [
      [[1, 5, 10, 5, C.red], [2, 2, 8, 6, '#f89838'], [3, 1, 3, 4, C.strawHi], [7, 3, 2, 3, C.strawHi], [4, 0, 1, 1, C.strawHi]],
      [[1, 5, 10, 5, C.red], [2, 3, 8, 5, '#f89838'], [5, 1, 3, 5, C.strawHi], [2, 4, 2, 2, C.strawHi], [6, 0, 1, 1, C.strawHi]],
    ];
    shapes.forEach((s, i) => {
      s.forEach(([a, b, c, d, col]) => fill(ctx, i * 12 + a, b, c, d, col));
      tex.add(i, 0, i * 12, 0, 12, 10);
    });
    tex.refresh();
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    scene.anims.create({ key: 'fire-burn', frames: [{ key: 'fire', frame: 0 }, { key: 'fire', frame: 1 }], frameRate: 5, repeat: -1 });
  }
  scene.add.sprite(x, y, 'fire', 0).setOrigin(0).setDepth(1).play('fire-burn');
  const glow = scene.add.rectangle(x - 10, y + 13, 32, 10, 0xffb040, 0.12).setOrigin(0).setDepth(1);
  scene.tweens.add({ targets: glow, alpha: 0.5, duration: 400, yoyo: true, repeat: -1 });
}

export { C, fill, drop, planks, windowLight, windowPane, fireplace, bed, bookshelf, table, dresser, stove, seatChair, chair, rug, plant, chest, frame, doormat, flames };
