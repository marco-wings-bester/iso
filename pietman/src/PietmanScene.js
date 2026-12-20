import Phaser from 'phaser';
import Player from './Player.js';
import WalkGrid from './WalkGrid.js';
import { UI } from './screen.js';
import { think } from './bubble.js';

/* global __BUILD_ID__ */

// Boer Pietman, on a Karoo farm. Each place is one still, painted picture
// (public/assets/<place>.jpg, 720×1280), covering the screen, and he walks
// about on it; a road off its edge takes him to the next place. Down the farm
// road: the farmhouse, the bakkie at the farm gate, the windmill, the bridge.
// Per place, by hand, on the picture:
// - where he can't walk (`blocks`: ellipses [x, y, rx, ry] round the feet of
//   things, polygons, and fences as lines [x, y, ...] with a width), above
//   the line `top` (the hills) neither;
// - what he can walk behind (`fronts`): a cut-out of the picture (a polygon),
//   drawn over him while his feet are above its foot line (`base`);
// - the roads off the picture (`exits`) and what he says about things.
// Pietman himself: a sprite sheet of 32×44 frames (rows down, left, right,
// up, in three-quarter views; four steps each; his feet on row 40), rendered
// in Blender (scripts/render-pietman.py), shown SCALE times.
// Where he is is kept (localStorage), so he comes back there.

const SAVE = 'boer-pietman';
const FADE_MS = 250;
const FRAME_W = 32;
const FRAME_H = 44;
const FEET = 40;
const SCALE = 2.25; // picture px per sprite px (he's about as tall as the door, ~70 px)
const SPEED = 90; // picture px a second
const K = 4; // his sheet is blown up K times, sharp-edged, then shown smoothly: crisp at any size
const CELL = 8; // walk grid cells, picture px
const DIRS = ['down', 'left', 'right', 'up'];

// The bushes of the veld (the lower half of every picture is the same veld):
// round their feet, he goes round them.
const VELD = [
  [45, 535, 45, 28], [130, 592, 55, 22], [95, 622, 40, 18], [180, 692, 55, 28], [112, 690, 38, 22],
  [245, 762, 55, 22], [60, 852, 65, 32], [130, 912, 40, 18], [462, 590, 62, 28], [540, 528, 38, 22],
  [600, 585, 38, 26], [612, 655, 45, 22], [692, 685, 30, 26], [602, 875, 75, 42], [690, 945, 30, 22],
  [512, 895, 30, 22], [210, 995, 30, 18],
];
// The tree on the right: its trunk, and its crown in front of him behind it.
const TREE = { block: [695, 548, 30, 16], front: { poly: [[605, 395], [605, 530], [720, 565], [720, 395]], base: 552 } };
// The gnarled tree on the hill, top right (windmill, bridge).
const HILLTREE = {
  block: [612, 412, 20, 10],
  front: { poly: [[560, 285], [560, 385], [600, 420], [700, 405], [700, 285]], base: 418 },
};

// The places, down the farm road (per Pietman se plan: A, B, C, plus the
// windmill). Each exit is where a road leaves the picture (`at`), a few
// steps in along it (`inward`), and where it leads: another place's exit
// (`to`, `arrive`), or not yet (`closed`: his thought).
const PLACES = {
  house: {
    name: { af: 'Die opstal', en: 'The farmhouse' },
    picture: 'house',
    top: 0,
    home: { x: 195, y: 462 },
    blocks: [
      { poly: [[100, 282], [100, 352], [238, 428], [330, 472], [452, 466], [642, 332], [642, 150], [470, 12], [300, 12], [150, 170]] },
      ...VELD, TREE.block,
      [40, 120, 40, 22], [24, 280, 26, 22], [665, 280, 40, 22],
    ],
    fronts: [TREE.front],
    exits: {
      bottom: { at: { x: 350, y: 1245 }, inward: { x: 350, y: 1170 }, to: 'gate', arrive: 'top' },
    },
    things: [
      { x: 378, y: 380, r: 30, text: { af: 'My kissie met goed vir die dag. Alles gepak — met eiers in die maag vergeet ek niks nie.', en: 'My crate of things for the day. All packed — with eggs in my stomach I forget nothing.' } },
      { x: 143, y: 228, r: 32, text: { af: 'Die waterkan op die rak. Deksel op… ja, hy’s vol. Reg vir die pad.', en: 'The water can on the shelf. Lid off… yes, it’s full. Ready for the road.' } },
      { x: 500, y: 350, r: 50, text: { af: 'My stoep. Hier eet ek elke oggend my gebakte eiers. Eiers is breinkos, sê ek vir jou: my kop loop soos ’n vars gesmeerde rat.', en: 'My stoep. This is where I eat my fried eggs every morning. Eggs are brain food, I tell you: my head runs like a freshly greased cog.' } },
      { x: 350, y: 170, r: 120, text: { af: 'Die opstal. Ruik jy die gebakte eiers?', en: 'The farmhouse. Can you smell the fried eggs?' } },
    ],
  },
  gate: {
    name: { af: 'Die plaashek', en: 'The farm gate' },
    picture: 'gate',
    top: 205,
    home: { x: 300, y: 520 },
    blocks: [
      { poly: [[90, 330], [92, 382], [200, 408], [242, 382], [392, 332], [400, 250], [322, 198], [250, 198], [150, 248]] },
      { line: [[280, 432], [365, 472], [540, 398], [655, 322], [720, 292]], w: 14 },
      ...VELD, TREE.block,
      [30, 400, 35, 22], [20, 295, 25, 18], [470, 425, 30, 16], [600, 350, 25, 12], [700, 265, 22, 16],
    ],
    fronts: [
      { poly: [[86, 300], [86, 385], [200, 412], [245, 385], [400, 335], [405, 245], [325, 192], [250, 192], [150, 240]], base: 392 },
      { poly: [[268, 345], [268, 440], [355, 480], [385, 485], [548, 405], [548, 278], [515, 278], [355, 360]], base: 452 },
      { poly: [[545, 280], [545, 410], [660, 330], [720, 300], [720, 215], [640, 215]], base: 352 },
      TREE.front,
    ],
    exits: {
      top: { at: { x: 650, y: 214 }, inward: { x: 540, y: 262 }, to: 'house', arrive: 'bottom' },
      bottom: { at: { x: 330, y: 1245 }, inward: { x: 330, y: 1170 }, to: 'windmill', arrive: 'top' },
    },
    things: [
      { x: 245, y: 295, r: 90, text: { af: 'My wit bakkie. Sleutels in my sak, die bande lyk reg, die goed is agterop gepak.', en: 'My white bakkie. Keys in my pocket, the tyres look fine, the gear is packed in the back.' } },
      { x: 450, y: 385, r: 60, text: { af: 'Die hek hang ’n bietjie laag. Ek sal môre daarna kyk — vandag is te lekker.', en: 'The gate hangs a little low. I’ll see to it tomorrow — today is too good.' } },
    ],
  },
  windmill: {
    name: { af: 'Die windpomp', en: 'The windmill' },
    picture: 'windmill',
    top: 205,
    home: { x: 300, y: 520 },
    blocks: [
      [270, 258, 48, 22], [472, 270, 58, 22], [292, 232, 30, 14],
      { poly: [[358, 520], [398, 548], [440, 528], [432, 478], [372, 478]] },
      { poly: [[392, 545], [395, 585], [470, 618], [562, 590], [556, 500], [482, 470], [432, 482]] },
      [280, 465, 9, 6], [342, 508, 9, 6],
      { line: [[455, 218], [545, 210], [590, 222]], w: 12 },
      ...VELD, TREE.block, HILLTREE.block,
      [130, 268, 36, 18], [192, 295, 30, 16], [165, 310, 22, 12], [30, 405, 35, 22], [20, 295, 25, 18],
      [490, 412, 30, 16], [540, 382, 25, 14], [700, 265, 22, 16],
    ],
    fronts: [
      { poly: [[352, 316], [352, 402], [386, 402], [360, 528], [382, 538], [400, 478], [420, 538], [442, 530], [416, 402], [470, 402], [470, 316]], base: 530 },
      { poly: [[438, 452], [438, 540], [394, 540], [394, 592], [470, 622], [560, 602], [556, 562], [512, 542], [508, 456], [474, 444]], base: 592 },
      { poly: [[270, 412], [270, 470], [290, 470], [350, 512], [350, 448], [290, 420]], base: 500 },
      TREE.front, HILLTREE.front,
    ],
    exits: {
      top: { at: { x: 372, y: 214 }, inward: { x: 330, y: 300 }, to: 'gate', arrive: 'bottom' },
      bottom: { at: { x: 330, y: 1245 }, inward: { x: 330, y: 1170 }, to: 'bridge', arrive: 'top' },
    },
    things: [
      { x: 400, y: 400, r: 70, text: { af: 'Die windpomp draai lekker. Hoor hoe kreun hy — hy pomp, die tenk is vol.', en: 'The windmill is turning nicely. Hear him creak — he’s pumping, the tank is full.' } },
      { x: 480, y: 555, r: 55, text: { af: 'Die drinkbak is skoon en vol. Die beeste sal bly wees.', en: 'The trough is clean and full. The cattle will be happy.' } },
    ],
  },
  bridge: {
    name: { af: 'Die bruggie', en: 'The bridge' },
    picture: 'bridge',
    top: 205,
    home: { x: 320, y: 760 },
    blocks: [
      // the stream, left and right of the bridge, and the bridge's railings
      { poly: [[0, 598], [120, 588], [246, 582], [246, 702], [150, 726], [0, 728]] },
      { poly: [[392, 556], [420, 488], [500, 450], [600, 438], [720, 420], [720, 562], [640, 602], [500, 628], [392, 655]] },
      { poly: [[224, 552], [252, 552], [252, 630], [224, 630]] },
      { poly: [[378, 580], [406, 580], [406, 656], [378, 656]] },
      [310, 222, 26, 14], [130, 268, 36, 18], [192, 295, 30, 16], [165, 310, 22, 12], [30, 405, 35, 22], [20, 295, 25, 18],
      [362, 435, 72, 28], [292, 452, 22, 12], [700, 265, 22, 16],
      { line: [[450, 432], [536, 386], [652, 312], [720, 284]], w: 12 },
      [462, 1070, 12, 8],
      { line: [[280, 1252], [365, 1268], [540, 1156], [655, 1100], [720, 1066]], w: 14 },
      ...VELD.filter(([x, y]) => !(y < 730 && x < 260)), [245, 762, 55, 22], TREE.block, HILLTREE.block,
    ],
    fronts: [
      { poly: [[405, 935], [405, 1000], [448, 1078], [478, 1078], [505, 1000], [505, 935]], base: 1072 },
      { poly: [[268, 1118], [268, 1262], [365, 1282], [548, 1172], [548, 1036], [352, 1138]], base: 1215 },
      { poly: [[530, 1036], [548, 1172], [720, 1084], [720, 975], [640, 985]], base: 1112 },
      { poly: [[430, 228], [430, 436], [540, 392], [660, 316], [720, 290], [720, 228]], base: 360 },
      TREE.front, HILLTREE.front,
    ],
    exits: {
      top: { at: { x: 500, y: 214 }, inward: { x: 390, y: 285 }, to: 'windmill', arrive: 'bottom' },
      right: { at: { x: 712, y: 930 }, inward: { x: 600, y: 955 }, closed: { af: 'Die hoenderhok is daardie kant toe… maar daardie stuk van die plaas is nog nie gebou nie.', en: 'The chicken run is that way… but that part of the farm hasn’t been built yet.' } },
      bottom: { at: { x: 40, y: 1222 }, inward: { x: 170, y: 1125 }, closed: { af: 'Daardie pad loop dorp toe. Nie vandag nie.', en: 'That road goes to town. Not today.' } },
    },
    things: [
      { x: 318, y: 600, r: 55, text: { af: 'Die ou bruggie. Die spruit loop lekker helder vandag.', en: 'The old bridge. The stream is running nice and clear today.' } },
      { x: 458, y: 975, r: 40, text: { af: 'Die padwyser: hoenderhok, regs. Vandag is die rigting kliphelder.', en: 'The signpost: chicken run, to the right. Today the way is crystal clear.' } },
      { x: 520, y: 345, r: 45, text: { af: 'Een draad by die stutpaal lyk effens slap. Ek sal dit later styf trek.', en: 'One wire by the brace post looks a bit slack. I’ll tighten it later.' } },
      { x: 90, y: 660, r: 55, text: { af: 'Helder water, koel en vars.', en: 'Clear water, cool and fresh.' } },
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

function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function nearLine(x, y, pts, w) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    if (Math.hypot(ax + t * dx - x, ay + t * dy - y) < w / 2) return true;
  }
  return false;
}

function blocked(x, y, b) {
  if (Array.isArray(b)) return ((x - b[0]) / b[2]) ** 2 + ((y - b[1]) / b[3]) ** 2 < 1;
  if (b.poly) return inPoly(x, y, b.poly);
  return nearLine(x, y, b.line, b.w);
}

// where he can walk: below the hills, off everything in `blocks`, and joined
// to `home` (no islands)
function walkGrid(place, w, h) {
  const grid = WalkGrid.fromFn(w, h, CELL, (x, y) => y > place.top && !place.blocks.some(b => blocked(x, y, b)));
  const keep = new Uint8Array(grid.cells.length);
  const start = Math.floor(place.home.y / CELL) * grid.cols + Math.floor(place.home.x / CELL);
  const todo = [start];
  keep[start] = 1;
  while (todo.length) {
    const i = todo.pop();
    const c = i % grid.cols;
    const r = (i - c) / grid.cols;
    [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]].forEach(([cc, rr]) => {
      const j = rr * grid.cols + cc;
      if (grid.cellWalkable(cc, rr) && !keep[j]) {
        keep[j] = 1;
        todo.push(j);
      }
    });
  }
  grid.cells = keep;
  return grid;
}

// a picture blown up K times, sharp-edged, as a canvas (shown at 1/K, smoothly)
function sharp(img) {
  const c = document.createElement('canvas');
  c.width = img.width * K;
  c.height = img.height * K;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export default class PietmanScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Pietman' });
    this.grids = {}; // per place, worked out once
  }

  preload() {
    // (named for this build: what the service worker keeps offline, src/sw.js)
    const base = `${import.meta.env.BASE_URL}assets/`;
    const v = `?v=${__BUILD_ID__}`;
    this.load.image('pietman-sheet', `${base}pietman.png${v}`);
    Object.values(PLACES).forEach(({ picture }) => this.load.image(`pietman-${picture}`, `${base}${picture}.jpg${v}`));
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

    const picKey = `pietman-${place.picture}`;
    const src = this.textures.get(picKey).getSourceImage();
    const MW = src.width;
    const MH = src.height;
    this.grids[placeKey] ??= walkGrid(place, MW, MH);
    const grid = this.grids[placeKey];
    this.add.image(0, 0, picKey).setOrigin(0).setDepth(-2);
    // what he can walk behind: cut out of the picture, in front of him while
    // he's above their foot line
    place.fronts.forEach(({ poly, base }, i) => {
      const key = `${picKey}-front-${i}`;
      const xs = poly.map(p => p[0]);
      const ys = poly.map(p => p[1]);
      const x0 = Math.max(0, Math.min(...xs));
      const y0 = Math.max(0, Math.min(...ys));
      if (!this.textures.exists(key)) {
        const c = document.createElement('canvas');
        c.width = Math.min(MW, Math.max(...xs)) - x0;
        c.height = Math.min(MH, Math.max(...ys)) - y0;
        const ctx = c.getContext('2d');
        ctx.beginPath();
        poly.forEach(([x, y], j) => (j ? ctx.lineTo(x - x0, y - y0) : ctx.moveTo(x - x0, y - y0)));
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(src, -x0, -y0);
        this.textures.addCanvas(key, c);
      }
      this.add.image(x0, y0, key).setOrigin(0).setDepth(base);
    });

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
    const onView = p => ({ x: Math.min(Math.max(p.x, view.left + 14), view.right - 14), y: Math.min(Math.max(p.y, view.top + 10), view.bottom - 10) });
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
      grid,
      markerScale: UI / z,
    });
    this.player.sprite.setOrigin(0.5, FEET / FRAME_H).setScale(SCALE / K);
    this.shadow = this.add.image(start.x, start.y, this.shadowTexture()).setScale(SCALE / K);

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
      const near = Object.keys(this.ends).find(n => Math.hypot(this.ends[n].x - x, this.ends[n].y - y) < 90);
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
      this.anims.create({ key: `pietman-walk-${dir}`, frames: this.anims.generateFrameNumbers('pietman', { frames: [f(0), f(1), f(2), f(3)] }), frameRate: 8, repeat: -1 });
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

  update(_time, delta) {
    const { player } = this;
    player.update(Math.min(delta, 50) / 1000);
    this.shadow.setPosition(player.x, player.y).setDepth(player.y - 0.5);
    if (this.leaving) return;
    // at a road's end (once he's been off it a way): along it to the next place
    const name = Object.keys(this.ends).find((n) => {
      const d = Math.hypot(this.ends[n].x - player.x, this.ends[n].y - player.y);
      if (d > 80) this.armed[n] = true;
      return this.armed[n] && d < 22;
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
