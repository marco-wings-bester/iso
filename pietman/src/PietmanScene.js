import Phaser from 'phaser';
import Player from './Player.js';
import WalkGrid from './WalkGrid.js';
import { UI } from './screen.js';
import { think } from './bubble.js';
import * as gateMask from './gateMask.js';
import * as houseMask from './houseMask.js';

/* global __BUILD_ID__ */

// Boer Pietman, on a Karoo farm, in isometric pixel art. Everything in it is rendered in Blender
// (scripts/render-pietman.py), seen from 30° up, the buildings and fences
// turned 45° so their lines run 2:1:
// - each place, one picture at the pixel art's own size (a pixel each), with
//   a baked walk mask, and a "front" layer: for each pixel of a thing (not
//   the ground), how far below it on the picture its foot is. Where that foot
//   is nearer us than his feet, the thing is drawn over him, so he walks
//   behind the house, the bakkie, the fence and the bushes;
// - Pietman himself: a sprite sheet of 40×56 frames (rows down, left, right,
//   up; four steps each; his feet on row 50).
// The picture is shown blown up a whole number of times, sharp-edged, a block
// of the screen's pixels to each of its pixels, and the camera follows him.
//
// Places so far: the farm gate (where his bakkie stands) and, down the farm
// road off the bottom of it, the farmhouse. Where he is is kept
// (localStorage), so he comes back there.

const SAVE = 'boer-pietman';
const FADE_MS = 250;
const FRAME_W = 40;
const FRAME_H = 56;
const FEET = 50;
const SPEED = 50; // picture px a second (about 2 m/s)
const DIRS = ['down', 'left', 'right', 'up'];
const TURN = { top: 'down', bottom: 'up', left: 'right', right: 'left' };
const NEAREST = Phaser.Textures.FilterMode.NEAREST;

const PLACES = {
  gate: {
    grid: WalkGrid.fromMask(gateMask),
    name: { af: 'Die plaashek', en: 'The farm gate' },
    home: { x: 476, y: 364 },
    exits: { house: { side: 'bottom', near: 362, to: 'house', from: 'gate' } },
    things: [
      { x: 375, y: 330, w: 120, h: 85, text: { af: 'My ou bakkie. Driehonderdduisend kilometer, en sy loop nog soos ’n horlosie.', en: 'My old bakkie. Three hundred thousand kilometres, and she still runs like a clock.' } },
      { x: 310, y: 298, w: 64, h: 66, text: { af: 'Die plaashek. Toemaak agter jou, anders loop die skape tot in die dorp.', en: 'The farm gate. Close it behind you, or the sheep walk all the way to town.' } },
    ],
  },
  house: {
    grid: WalkGrid.fromMask(houseMask),
    name: { af: 'Die opstal', en: 'The farmhouse' },
    home: { x: 432, y: 562 },
    exits: { gate: { side: 'top', near: 231, to: 'gate', from: 'house' } },
    things: [
      { x: 140, y: 310, w: 330, h: 200, text: { af: 'Tuis. Die stoep is die beste plek op aarde vir ’n koppie koffie.', en: 'Home. The stoep is the best place on earth for a cup of coffee.' } },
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

export default class PietmanScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Pietman' });
    this.layers = {}; // per place: { pic, front } pixels, read once
  }

  preload() {
    // (named for this build: what the service worker keeps offline, src/sw.js)
    const base = `${import.meta.env.BASE_URL}assets/`;
    const v = `?v=${__BUILD_ID__}`;
    this.load.spritesheet('pietman', `${base}pietman.png${v}`, { frameWidth: FRAME_W, frameHeight: FRAME_H });
    Object.keys(PLACES).forEach((key) => {
      this.load.image(`pietman-${key}`, `${base}${key}.png${v}`);
      this.load.image(`pietman-${key}-front`, `${base}${key}-front.png${v}`);
    });
  }

  // data: { place, from } coming along a road, { place, at } after a resize,
  // or nothing (where he was last time)
  create(data = {}) {
    const saved = load();
    const placeKey = PLACES[data.place] ? data.place : PLACES[saved.place] ? saved.place : 'gate';
    const place = PLACES[placeKey];
    this.place = place;
    save({ place: placeKey });
    this.makeAnims();
    this.textures.get('pietman').setFilter(NEAREST);

    const tex = this.textures.get(`pietman-${placeKey}`);
    tex.setFilter(NEAREST);
    const src = tex.getSourceImage();
    const MW = src.width;
    const MH = src.height;
    this.MW = MW;
    this.MH = MH;
    this.layers[placeKey] ??= {
      pic: pixels(src),
      front: pixels(this.textures.get(`pietman-${placeKey}-front`).getSourceImage()),
    };
    this.layer = this.layers[placeKey];
    this.add.image(0, 0, tex.key).setOrigin(0).setDepth(-2);

    // blown up a whole number of times (sharp pixels): some 340 of its pixels
    // across a screen's worth (more on a big screen), never smaller than it
    const { width: W, height: H } = this.scale;
    const z = Math.max(2, Math.round(Math.sqrt(W * H) / 340), Math.ceil(W / MW), Math.ceil(H / MH));
    const cam = this.cameras.main;
    cam.setZoom(z).setBounds(0, 0, MW, MH).setRoundPixels(true).fadeIn(FADE_MS);

    const { grid } = place;
    // (the veld is walkable all over: a road leaves where it runs off the
    // picture, `near` along that edge)
    const road = (name, inset) => {
      const { side, near } = place.exits[name];
      const p = {
        top: { x: near, y: inset }, bottom: { x: near, y: MH - inset },
        left: { x: inset, y: near }, right: { x: MW - inset, y: near },
      }[side];
      return grid.isWalkable(p.x, p.y) ? p : null;
    };
    this.ends = {};
    Object.keys(place.exits).forEach((name) => { this.ends[name] = road(name, 4); });
    const entry = data.from && Object.keys(place.exits).find(n => place.exits[n].to === data.from);

    const start = data.at ?? (entry && road(entry, 10)) ?? place.home;
    this.player = new Player(this, {
      ...start,
      dir: entry ? TURN[place.exits[entry].side] : 'down',
      texture: 'pietman',
      speed: SPEED,
      grid,
      markerScale: UI / z,
    });
    this.player.sprite.setOrigin(0.5, FEET / FRAME_H);
    cam.startFollow(this.player.sprite, true, 0.15, 0.15);
    cam.centerOn(start.x, start.y);
    this.shadow = this.add.image(start.x, start.y, this.shadowTexture()).setDepth(-1);
    // what's in front of him, redrawn over him (`front`)
    if (this.textures.exists('pietman-over')) this.textures.remove('pietman-over');
    this.over = this.textures.createCanvas('pietman-over', FRAME_W, FRAME_H);
    this.over.setFilter(NEAREST);
    this.overImg = this.add.image(0, 0, 'pietman-over').setOrigin(0).setDepth(5e4);
    this.overAt = null;

    this.armed = {};
    this.leaving = false;
    if (entry) {
      const walkIn = road(entry, 70);
      if (walkIn) this.player.walkTo(walkIn.x, walkIn.y);
    }
    if (!data.at) this.game.events.emit('location', { name: place.name });

    this.input.on('pointerdown', (p) => {
      const { worldX: x, worldY: y } = p;
      if (this.thought) {
        this.thought.destroy();
        return;
      }
      if (this.leaving) return;
      const thing = place.things.find(t => x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h);
      if (thing) {
        this.player.stop();
        think(this, this.player.sprite, thing.text);
        return;
      }
      const near = Object.keys(this.ends).find(n => this.ends[n] && Math.hypot(this.ends[n].x - x, this.ends[n].y - y) < 30);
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

  makeAnims() {
    if (this.anims.exists('pietman-walk-down')) return;
    DIRS.forEach((dir, row) => {
      const f = i => row * 4 + i;
      this.anims.create({ key: `pietman-walk-${dir}`, frames: this.anims.generateFrameNumbers('pietman', { frames: [f(0), f(1), f(2), f(3)] }), frameRate: 7, repeat: -1 });
      this.anims.create({ key: `pietman-idle-${dir}`, frames: [{ key: 'pietman', frame: f(0) }], frameRate: 1 });
    });
  }

  // a soft pixel-art shadow for under his feet
  shadowTexture() {
    const key = 'pietman-shadow';
    if (this.textures.exists(key)) return key;
    const w = 20;
    const h = 7;
    const t = this.textures.createCanvas(key, w, h);
    const ctx = t.getContext();
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const d = ((x + 0.5 - w / 2) / (w / 2)) ** 2 + ((y + 0.5 - h / 2) / (h / 2)) ** 2;
        if (d > 1) continue;
        const i = (y * w + x) * 4;
        img.data.set([42, 32, 20, d < 0.45 ? 110 : 70], i);
      }
    }
    ctx.putImageData(img, 0, 0);
    t.refresh();
    t.setFilter(NEAREST);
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
    const ctx = this.over.getContext();
    const img = ctx.createImageData(FRAME_W, FRAME_H);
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
    ctx.putImageData(img, 0, 0);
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
      const e = this.ends[n];
      if (!e) return false;
      const d = Math.hypot(e.x - player.x, e.y - player.y);
      if (d > 80) this.armed[n] = true;
      return this.armed[n] && d < 14;
    });
    if (!name) return;
    const exit = this.place.exits[name];
    this.leaving = true;
    player.stop();
    this.cameras.main.fadeOut(FADE_MS);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart({ place: exit.to, from: exit.from }));
  }
}
