import Phaser from 'phaser';
import Player from './Player.js';
import WalkGrid from './WalkGrid.js';
import { UI } from './screen.js';
import { think } from './bubble.js';
import * as gateMask from './gateMask.js';
import * as houseMask from './houseMask.js';
import * as bridgeMask from './bridgeMask.js';

/* global __BUILD_ID__ */

// Boer Pietman, on a Karoo farm, in isometric pixel art. Everything in it is
// rendered in Blender (scripts/render-pietman.py), seen from 30° up, the
// buildings and fences turned 45° so their lines run 2:1:
// - each place, one picture at the pixel art's own size, phone-shaped, with
//   a baked walk mask, and a "front" layer: for each pixel of a thing (not
//   the ground), how far below it on the picture its foot is. Where that foot
//   is nearer us than his feet, the thing is drawn over him, so he walks
//   behind the house, the bakkie, the fences and the bushes;
// - Pietman himself: a sprite sheet of 32×44 frames (rows down, left, right,
//   up, in three-quarter views; four steps each; his feet on row 40).
// As in Boer Johan, the picture stands still, covering the screen, and he
// walks about on it; a road off its edge takes him to the next place.
// Where he is is kept (localStorage), so he comes back there.

const SAVE = 'boer-pietman';
const FADE_MS = 250;
const FRAME_W = 32;
const FRAME_H = 44;
const FEET = 40;
const SPEED = 44; // picture px a second (about 2.6 m/s)
const K = 4; // pictures are blown up K times, sharp-edged, then shown smoothly at 1/K: even, crisp pixels at any size
const DIRS = ['down', 'left', 'right', 'up'];

// The places, in picture px. Pietman walks down from the house: A, the
// farmhouse; B, the bakkie and the farm gate; C, the bridge and the
// signpost. Each exit is where a road leaves the picture (`at`), a few
// steps in along it (`inward`), and where it leads: another place's exit
// (`to`, `arrive`), or not yet (`closed`: his thought).
const PLACES = {
  house: {
    grid: WalkGrid.fromMask(houseMask),
    name: { af: 'Die opstal', en: 'The farmhouse' },
    home: { x: 64, y: 222 },
    exits: {
      bottom: { at: { x: 144, y: 570 }, inward: { x: 154, y: 513 }, to: 'gate', arrive: 'right' },
    },
    things: [
      { x: 146, y: 212, r: 14, text: { af: 'My kissie met goed vir die dag. Alles gepak — met eiers in die maag vergeet ek niks nie.', en: 'My crate of things for the day. All packed — with eggs in my stomach I forget nothing.' } },
      { x: 93, y: 137, r: 14, text: { af: 'Die waterkan. Deksel op… ja, hy’s vol. Reg vir die pad.', en: 'The water can. Lid off… yes, it’s full. Ready for the road.' } },
      { x: 155, y: 188, r: 14, text: { af: 'My bankie. Hier eet ek elke oggend my gebakte eiers. Eiers is breinkos, sê ek vir jou: my kop loop soos ’n vars gesmeerde rat.', en: 'My bench. This is where I eat my fried eggs every morning. Eggs are brain food, I tell you: my head runs like a freshly greased cog.' } },
      { x: 162, y: 120, r: 44, text: { af: 'Die opstal. Ruik jy die gebakte eiers?', en: 'The farmhouse. Can you smell the fried eggs?' } },
    ],
  },
  gate: {
    grid: WalkGrid.fromMask(gateMask),
    name: { af: 'Die plaashek', en: 'The farm gate' },
    home: { x: 200, y: 235 },
    exits: {
      right: { at: { x: 282, y: 145 }, inward: { x: 237, y: 168 }, to: 'house', arrive: 'bottom' },
      bottom: { at: { x: 111, y: 570 }, inward: { x: 84, y: 505 }, to: 'bridge', arrive: 'top' },
    },
    things: [
      { x: 145, y: 194, r: 24, text: { af: 'My wit bakkie. Sleutels in my sak, die bande lyk reg, die goed is agterop gepak.', en: 'My white bakkie. Keys in my pocket, the tyres look fine, the gear is packed in the back.' } },
      { x: 169, y: 158, r: 16, text: { af: 'Die hek hang ’n bietjie laag. Ek sal môre daarna kyk — vandag is te lekker.', en: 'The gate hangs a little low. I’ll see to it tomorrow — today is too good.' } },
    ],
  },
  bridge: {
    grid: WalkGrid.fromMask(bridgeMask),
    name: { af: 'Die bruggie', en: 'The bridge' },
    home: { x: 127, y: 109 },
    exits: {
      top: { at: { x: 134, y: 90 }, inward: { x: 97, y: 138 }, to: 'gate', arrive: 'bottom' },
      right: { at: { x: 281, y: 446 }, inward: { x: 236, y: 430 }, closed: { af: 'Die hoenderhok is daardie kant toe… maar daardie stuk van die plaas is nog nie gebou nie.', en: 'The chicken run is that way… but that part of the farm hasn’t been built yet.' } },
      bottom: { at: { x: 48, y: 570 }, inward: { x: 74, y: 534 }, closed: { af: 'Daardie pad loop dorp toe. Nie vandag nie.', en: 'That road goes to town. Not today.' } },
    },
    things: [
      { x: 137, y: 279, r: 20, text: { af: 'Die ou bruggie. Die spruit loop lekker helder vandag.', en: 'The old bridge. The stream is running nice and clear today.' } },
      { x: 201, y: 400, r: 14, text: { af: 'Die padwyser: hoenderhok, regs. Vandag is die rigting kliphelder.', en: 'The signpost: chicken run, to the right. Today the way is crystal clear.' } },
      { x: 197, y: 187, r: 16, text: { af: 'Een draad by die stutpaal lyk effens slap. Ek sal dit later styf trek.', en: 'One wire by the brace post looks a bit slack. I’ll tighten it later.' } },
      { x: 44, y: 309, r: 18, text: { af: 'Helder water, koel en vars.', en: 'Clear water, cool and fresh.' } },
    ],
  },
};

function load() {
  try {
    return JSON.parse(localStorage.getItem(SAVE)) ?? {};
  } catch {
    return {};
  }
}

function save(data) {
  try {
    localStorage.setItem(SAVE, JSON.stringify(data));
  } catch {
    // private mode: for this visit only
  }
}

// a picture's pixels (RGBA, row by row)
function pixels(img) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, img.width, img.height).data;
}

// a picture blown up K times, sharp-edged, as a canvas (shown at 1/K, smoothly)
function sharp(img, w = img.width, h = img.height) {
  const c = document.createElement('canvas');
  c.width = w * K;
  c.height = h * K;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, w * K, h * K);
  return c;
}

export default class PietmanScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Pietman' });
    this.layers = {}; // per place: { pic, front } pixels, read once
  }

  preload() {
    // (named for this build: what the service worker keeps offline, src/sw.js)
    const base = `${import.meta.env.BASE_URL}assets/`;
    const v = `?v=${__BUILD_ID__}`;
    this.load.image('pietman-sheet', `${base}pietman.png${v}`);
    Object.keys(PLACES).forEach((key) => {
      this.load.image(`pietman-${key}`, `${base}${key}.png${v}`);
      this.load.image(`pietman-${key}-front`, `${base}${key}-front.png${v}`);
    });
  }

  // data: { place, from } coming along a road (from: the exit he arrives
  // by), { place, at } after a resize, or nothing (where he was last time)
  create(data = {}) {
    const saved = load();
    const placeKey = PLACES[data.place] ? data.place : PLACES[saved.place] ? saved.place : 'house';
    const place = PLACES[placeKey];
    this.place = place;
    save({ place: placeKey });
    this.makeSheet();

    const src = this.textures.get(`pietman-${placeKey}`).getSourceImage();
    const MW = src.width;
    const MH = src.height;
    this.MW = MW;
    this.MH = MH;
    this.layers[placeKey] ??= {
      pic: pixels(src),
      front: pixels(this.textures.get(`pietman-${placeKey}-front`).getSourceImage()),
    };
    this.layer = this.layers[placeKey];
    const bgKey = `pietman-${placeKey}@${K}`;
    if (!this.textures.exists(bgKey)) this.textures.addCanvas(bgKey, sharp(src));
    this.add.image(0, 0, bgKey).setOrigin(0).setScale(1 / K).setDepth(-2);

    // the whole picture, covering the screen, standing still (as in Boer Johan)
    const { width: W, height: H } = this.scale;
    const z = Math.max(W / MW, H / MH);
    const cam = this.cameras.main;
    cam.setZoom(z).centerOn(MW / 2, MH / 2).fadeIn(FADE_MS);
    const view = {
      left: Math.max(0, (MW - W / z) / 2), right: Math.min(MW, (MW + W / z) / 2),
      top: Math.max(0, (MH - H / z) / 2), bottom: Math.min(MH, (MH + H / z) / 2),
    };
    // (a road's end kept on the screen, where the sides are cut off)
    const onView = p => ({ x: Math.min(Math.max(p.x, view.left + 6), view.right - 6), y: Math.min(Math.max(p.y, view.top + 6), view.bottom - 6) });
    this.ends = {};
    Object.entries(place.exits).forEach(([name, e]) => { this.ends[name] = onView(e.at); });

    const entry = data.from && place.exits[data.from] ? data.from : null;
    const inView = p => p.x > view.left && p.x < view.right && p.y > view.top && p.y < view.bottom;
    const start = (data.at && inView(data.at) && data.at) || (entry && this.ends[entry]) || place.home;
    this.player = new Player(this, {
      ...start,
      dir: 'down',
      texture: 'pietman',
      speed: SPEED,
      grid: place.grid,
      markerScale: UI / z,
    });
    this.player.sprite.setOrigin(0.5, FEET / FRAME_H).setScale(1 / K);
    this.shadow = this.add.image(start.x, start.y, this.shadowTexture()).setScale(1 / K).setDepth(-1);
    // what's in front of him, redrawn over him (`front`)
    if (this.textures.exists('pietman-over')) this.textures.remove('pietman-over');
    this.over = this.textures.createCanvas('pietman-over', FRAME_W * K, FRAME_H * K);
    this.overSmall = document.createElement('canvas');
    this.overSmall.width = FRAME_W;
    this.overSmall.height = FRAME_H;
    this.overImg = this.add.image(0, 0, 'pietman-over').setOrigin(0).setScale(1 / K).setDepth(5e4);
    this.overAt = null;

    this.armed = {};
    this.leaving = false;
    if (entry) this.player.walkTo(place.exits[entry].inward.x, place.exits[entry].inward.y);
    if (!data.at) this.game.events.emit('location', { name: place.name });

    this.input.on('pointerdown', (p) => {
      const { worldX: x, worldY: y } = p;
      if (this.thought) {
        this.thought.destroy();
        return;
      }
      if (this.leaving) return;
      const thing = place.things.find(t => Math.hypot(t.x - x, t.y - y) <= t.r);
      if (thing) {
        this.player.stop();
        think(this, this.player.sprite, thing.text);
        return;
      }
      const near = Object.keys(this.ends).find(n => Math.hypot(this.ends[n].x - x, this.ends[n].y - y) < 22);
      const to = near ? this.ends[near] : { x, y };
      this.player.walkTo(to.x, to.y);
    });
    this.input.keyboard.on('keydown', (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && this.thought) this.thought.destroy();
    });

    const refit = () => this.scene.restart({ place: placeKey, at: { x: this.player.x, y: this.player.y } });
    this.scale.on('resize', refit);
    this.events.once('shutdown', () => this.scale.off('resize', refit));
  }

  // his sheet, blown up K times (sharp), cut into frames, and his walks
  makeSheet() {
    if (this.textures.exists('pietman')) return;
    const img = this.textures.get('pietman-sheet').getSourceImage();
    this.textures.addSpriteSheet('pietman', sharp(img), { frameWidth: FRAME_W * K, frameHeight: FRAME_H * K });
    DIRS.forEach((dir, row) => {
      const f = i => row * 4 + i;
      this.anims.create({ key: `pietman-walk-${dir}`, frames: this.anims.generateFrameNumbers('pietman', { frames: [f(0), f(1), f(2), f(3)] }), frameRate: 7, repeat: -1 });
      this.anims.create({ key: `pietman-idle-${dir}`, frames: [{ key: 'pietman', frame: f(0) }], frameRate: 1 });
    });
  }

  // a soft pixel-art shadow for under his feet (K times, sharp)
  shadowTexture() {
    const key = 'pietman-shadow';
    if (this.textures.exists(key)) return key;
    const w = 16;
    const h = 6;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const d = ((x + 0.5 - w / 2) / (w / 2)) ** 2 + ((y + 0.5 - h / 2) / (h / 2)) ** 2;
        if (d > 1) continue;
        img.data.set([42, 32, 20, d < 0.45 ? 110 : 70], (y * w + x) * 4);
      }
    }
    ctx.putImageData(img, 0, 0);
    this.textures.addCanvas(key, sharp(c));
    return key;
  }

  // Redraw, over him, the pixels of things whose foot is nearer us than his.
  front() {
    const { player, layer, MW, MH } = this;
    const x0 = Math.round(player.x) - FRAME_W / 2;
    const y0 = Math.round(player.y) - FEET;
    const feet = Math.round(player.y);
    const at = `${x0},${y0}`;
    if (at === this.overAt) return;
    this.overAt = at;
    const small = this.overSmall.getContext('2d');
    const img = small.createImageData(FRAME_W, FRAME_H);
    for (let j = 0; j < FRAME_H; j++) {
      const Y = y0 + j;
      if (Y < 0 || Y >= MH) continue;
      for (let i = 0; i < FRAME_W; i++) {
        const X = x0 + i;
        if (X < 0 || X >= MW) continue;
        const k = (Y * MW + X) * 4;
        const lift = layer.front[k];
        if (!lift || Y + lift <= feet) continue;
        const o = (j * FRAME_W + i) * 4;
        img.data[o] = layer.pic[k];
        img.data[o + 1] = layer.pic[k + 1];
        img.data[o + 2] = layer.pic[k + 2];
        img.data[o + 3] = 255;
      }
    }
    small.putImageData(img, 0, 0);
    const ctx = this.over.getContext();
    ctx.clearRect(0, 0, FRAME_W * K, FRAME_H * K);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.overSmall, 0, 0, FRAME_W * K, FRAME_H * K);
    this.over.refresh();
    this.overImg.setPosition(x0, y0);
  }

  update(_time, delta) {
    const { player } = this;
    player.update(Math.min(delta, 50) / 1000);
    this.shadow.setPosition(Math.round(player.x), Math.round(player.y));
    this.front();
    if (this.leaving) return;
    // at a road's end (once he's been off it a way): along it to the next place
    const name = Object.keys(this.ends).find((n) => {
      const d = Math.hypot(this.ends[n].x - player.x, this.ends[n].y - player.y);
      if (d > 40) this.armed[n] = true;
      return this.armed[n] && d < 10;
    });
    if (!name) return;
    const exit = this.place.exits[name];
    if (exit.closed) {
      // not yet: back a step or two, and why not
      this.armed[name] = false;
      player.walkTo(exit.inward.x, exit.inward.y);
      think(this, player.sprite, exit.closed);
      return;
    }
    this.leaving = true;
    player.stop();
    this.cameras.main.fadeOut(FADE_MS);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart({ place: exit.to, from: exit.arrive }));
  }
}
