import Phaser from 'phaser';
import Player from '../Player.js';
import WalkGrid from '../WalkGrid.js';
import { PLAYER_SPEED } from '../constants.js';
import { UI } from '../screen.js';
import { think } from '../bubble.js';
import * as gateMask from './gateMask.js';
import * as houseMask from './houseMask.js';

// Boer Pietman: the other game (chosen in the menu, src/menu.js), on a Karoo
// farm. Everything in it is rendered in Blender (scripts/render-pietman.py):
// the places, one big picture each, with a baked walk mask, and Pietman
// himself, a sprite sheet of 80×112 frames (rows down, left, right, up; four
// steps each; his feet on row 100), already the size he is in the pictures.
//
// Places so far: the farm gate (where his bakkie stands) and, down the farm
// road, the farmhouse. A place's picture covers the screen, centred, as in
// Boer Johan; the road leaves at an edge and takes him to the other place.
// Where he is is kept (localStorage), so he comes back there.

const SAVE = 'boer-pietman';
const FADE_MS = 250;
const FRAME_W = 80;
const FRAME_H = 112;
const FEET = 100;
const DIRS = ['down', 'left', 'right', 'up'];
// drawn a bit bigger than life in the pictures, so he's easy to see on a phone
const SIZE = 1.4;
const TURN = { top: 'down', bottom: 'up', left: 'right', right: 'left' };

const PLACES = {
  gate: {
    file: 'gate.jpg',
    grid: WalkGrid.fromMask(gateMask),
    name: { af: 'Die plaashek', en: 'The farm gate' },
    home: { x: 514, y: 1084 },
    exits: { house: { side: 'bottom', near: 780, to: 'house', from: 'gate' } },
    things: [
      { x: 230, y: 900, w: 240, h: 170, text: { af: 'My ou bakkie. Driehonderdduisend kilometer, en sy loop nog soos ’n horlosie.', en: 'My old bakkie. Three hundred thousand kilometres, and she still runs like a clock.' } },
      { x: 600, y: 760, w: 260, h: 150, text: { af: 'Die plaashek. Toemaak agter jou, anders loop die skape tot in die dorp.', en: 'The farm gate. Close it behind you, or the sheep walk all the way to town.' } },
    ],
  },
  house: {
    file: 'house.jpg',
    grid: WalkGrid.fromMask(houseMask),
    name: { af: 'Die opstal', en: 'The farmhouse' },
    home: { x: 919, y: 1667 },
    exits: { gate: { side: 'top', near: 450, to: 'gate', from: 'house' } },
    things: [
      { x: 720, y: 1150, w: 420, h: 450, text: { af: 'Tuis. Die stoep is die beste plek op aarde vir ’n koppie koffie.', en: 'Home. The stoep is the best place on earth for a cup of coffee.' } },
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

export default class PietmanScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Pietman' });
  }

  preload() {
    const base = `${import.meta.env.BASE_URL}assets/pietman/`;
    this.load.spritesheet('pietman', `${base}pietman.png`, { frameWidth: FRAME_W, frameHeight: FRAME_H });
    Object.entries(PLACES).forEach(([key, p]) => this.load.image(`pietman-${key}`, `${base}${p.file}`));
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

    const src = this.textures.get(`pietman-${placeKey}`).getSourceImage();
    const MW = src.width;
    const MH = src.height;
    const { width: W, height: H } = this.scale;
    const z = Math.max(W / MW, H / MH);
    this.k = z;
    const view = {
      left: Math.max(0, (MW - W / z) / 2),
      right: Math.min(MW, (MW + W / z) / 2),
      top: Math.max(0, (MH - H / z) / 2),
      bottom: Math.min(MH, (MH + H / z) / 2),
    };
    this.view = view;
    const bg = this.fit(`pietman-${placeKey}`);
    this.add.image(0, 0, bg.key).setOrigin(0).setScale(bg.sx, bg.sy).setDepth(-1);
    this.cameras.main.setZoom(z).centerOn(MW / 2, MH / 2).fadeIn(FADE_MS);

    const { grid } = place;
    // (the veld is walkable all over: a road leaves where it runs off the
    // picture, `near` along that edge)
    const road = (name, inset) => {
      const { side, near } = place.exits[name];
      const p = {
        top: { x: near, y: view.top + inset }, bottom: { x: near, y: view.bottom - inset },
        left: { x: view.left + inset, y: near }, right: { x: view.right - inset, y: near },
      }[side];
      return grid.isWalkable(p.x, p.y) ? p : null;
    };
    this.ends = {};
    Object.keys(place.exits).forEach((name) => { this.ends[name] = road(name, 12); });
    const entry = data.from && Object.keys(place.exits).find(n => place.exits[n].to === data.from);

    const onScreen = p => p.x > view.left + 20 && p.x < view.right - 20 && p.y > view.top + 20 && p.y < view.bottom - 20;
    const start = data.at && onScreen(data.at) ? data.at : (entry && road(entry, 30)) ?? place.home;
    this.player = new Player(this, {
      ...start,
      dir: entry ? TURN[place.exits[entry].side] : 'down',
      texture: 'pietman',
      speed: PLAYER_SPEED * 1.6 * UI / z,
      grid,
      markerScale: UI / z,
    });
    this.player.sprite.setOrigin(0.5, FEET / FRAME_H).setScale(SIZE);
    // a soft shadow under his feet
    this.shadow = this.add.ellipse(start.x, start.y, 46 * SIZE, 16 * SIZE, 0x2a2014, 0.35).setDepth(start.y - 1);
    this.armed = {};
    this.leaving = false;
    if (entry) {
      const walkIn = road(entry, 420);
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
      const near = Object.keys(this.ends).find(n => this.ends[n] && Math.hypot(this.ends[n].x - x, this.ends[n].y - y) < 120);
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
      this.anims.create({ key: `pietman-walk-${dir}`, frames: this.anims.generateFrameNumbers('pietman', { frames: [f(0), f(1), f(2), f(3)] }), frameRate: 8, repeat: -1 });
      this.anims.create({ key: `pietman-idle-${dir}`, frames: [{ key: 'pietman', frame: f(0) }], frameRate: 1 });
    });
  }

  // The picture redrawn once at the size it's shown, smoothly (as in Boer
  // Johan's places: src/MapScene.js).
  fit(key) {
    const fitKey = `${key}@fit`;
    if (this.textures.exists(fitKey)) this.textures.remove(fitKey);
    const src = this.textures.get(key).getSourceImage();
    const w = Math.max(1, Math.round(src.width * this.k));
    const h = Math.max(1, Math.round(src.height * this.k));
    const tex = this.textures.createCanvas(fitKey, w, h);
    const ctx = tex.getContext();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, w, h);
    tex.refresh();
    return { key: fitKey, sx: src.width / w, sy: src.height / h };
  }

  update(_time, delta) {
    const { player } = this;
    player.update(delta / 1000);
    this.shadow.setPosition(player.x, player.y).setDepth(player.y - 1);
    if (this.leaving) return;
    // near a road's end (once he's been off it a way): along it to the next place
    const name = Object.keys(this.ends).find((n) => {
      const e = this.ends[n];
      if (!e) return false;
      const d = Math.hypot(e.x - player.x, e.y - player.y);
      if (d > 250) this.armed[n] = true;
      return this.armed[n] && d < 60;
    });
    if (!name) return;
    const exit = this.place.exits[name];
    this.leaving = true;
    player.stop();
    this.cameras.main.fadeOut(FADE_MS);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart({ place: exit.to, from: exit.from }));
  }
}
