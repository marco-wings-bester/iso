import Phaser from 'phaser';
import Player from './Player.js';
import WalkGrid from './WalkGrid.js';
import { UI } from './screen.js';
import { think, FONT } from './bubble.js';
import { t } from './i18n.js';
import { createPietman, FRAME_H, FEET_Y } from './pietmanSprite.js';

/* global __BUILD_ID__ */

// Boer Pietman, on a Karoo farm. Each place is one still, painted picture
// (public/assets/<place>.jpg, 720×1280), covering the screen, and he walks
// about on it; a road off its edge (marked with an arrow) takes him to the
// next place. Down the farm road: the farmhouse, the bakkie at the farm gate,
// the windmill, the bridge. Per place, by hand, on the picture:
// - where he can't walk (`blocks`: ellipses [x, y, rx, ry] round the feet of
//   things, polygons, and fences as lines with a width), above the line
//   `top` (the hills) neither;
// - what he can walk behind (`fronts`): a cut-out of the picture (a polygon),
//   drawn over him while his feet are above its foot line (`base`);
// - the roads off the picture (`exits`) and what he thinks about things, on
//   each day.
// Pietman himself is pixel art drawn in code, like Boer Johan's farmer
// (src/pietmanSprite.js).
//
// The story (per Pietman se plan), two days:
// - Day 1, the good day: two fried eggs for breakfast, and his head is clear.
//   Everything's in order; down the road to the signpost and right, to the
//   chicken run, ends the day. That night the hens lay nothing.
// - Day 2, no eggs, brain fog: he stumbles on his own step, forgets his keys
//   (back to the house for them: they're in the crate), the gate bangs his
//   knee, the wire by the brace post hangs slack… and at the signpost, the
//   penny drops: he can't think without his eggs. Off to the chicken run.
// Where he is and how far the story has got is kept (localStorage).

const SAVE = 'boer-pietman';
const FADE_MS = 250;
const SPEED = 135; // page px a second (Boer Johan walks at 120)
const CELL = 8; // walk grid cells, picture px
const SIZE = 0.85; // his sheet is drawn 3 picture px a sprite px; shown a bit smaller: about as tall as a door
const REACH = 40; // picture px from a road's end that take him off along it

const STORY = {
  morning: {
    1: { af: 'Goeiemôre! Twee gebakte eiers in die maag — nou is ek reg vir enigiets. Eiers is breinkos, sê ek altyd.', en: 'Good morning! Two fried eggs in my stomach — now I’m ready for anything. Eggs are brain food, I always say.' },
    2: { af: 'Geen eiers vanoggend nie… die henne het niks gelê nie. My kop voel soos pap.', en: 'No eggs this morning… the hens laid nothing. My head feels like porridge.' },
  },
  stumble: { af: 'Eina! Oor my eie trappie gestruikel. Sonder eiers is my voete ook deurmekaar.', en: 'Ouch! Tripped over my own step. Without eggs even my feet are muddled.' },
  noKeys: { af: 'Sleutels… sleutels… hulle is nie in my sak nie! Ek het hulle seker by die huis gelos.', en: 'Keys… keys… they’re not in my pocket! I must have left them at the house.' },
  noKeysRoad: { af: 'Wag — my sleutels! Ek kan nie die werf los sonder hulle nie. Terug huis toe…', en: 'Wait — my keys! I can’t leave the yard without them. Back to the house…' },
  keysFound: { af: 'Hier is hulle! My sleutels, onder in die kissie. Hoe het hulle daar beland?', en: 'Here they are! My keys, at the bottom of the crate. How did they get there?' },
  fog: { af: 'Regs, hoenderhok toe? Hoekom sal ek nou soontoe gaan… my kop is vol watte.', en: 'Right, to the chicken run? Why would I go there now… my head is full of cotton wool.' },
  day1End: {
    af: 'Die henne kry hul kos, Pietman eet sy aandete en slaap soos ’n klip.\n\nMaar die volgende oggend is die neste leeg…\n\nDag 2',
    en: 'The hens get their feed, Pietman eats his supper and sleeps like a log.\n\nBut the next morning the nests are empty…\n\nDay 2',
  },
  day2End: {
    af: 'Pietman stap so vinnig as wat sy seer knie hom dra, hoenderhok toe.\n\nWat hy daar vind, kom in die volgende hoofstuk.\n\nTik om weer van dag 1 af te speel.',
    en: 'Pietman walks as fast as his sore knee will carry him, to the chicken run.\n\nWhat he finds there comes in the next chapter.\n\nTap to play again from day 1.',
  },
};
const DAY = { af: 'Dag', en: 'Day' };
const FRESH = day => ({ day, place: 'house', morning: true, keys: false, missed: false, aha: false, stumbled: false });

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
// (`to`, `arrive`), or not yet (`closed`: his thought); the chicken run's
// road ends the day (`henhouse`).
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
      { id: 'crate', x: 378, y: 380, r: 30, text: {
        1: { af: 'My kissie met goed vir die dag. Alles gepak — met eiers in die maag vergeet ek niks nie.', en: 'My crate of things for the day. All packed — with eggs in my stomach I forget nothing.' },
        2: { af: 'My kissie… wat soek ek nou weer hier?', en: 'My crate… what was I looking for here again?' },
      } },
      { id: 'can', x: 143, y: 228, r: 32, text: {
        1: { af: 'Die waterkan op die rak. Deksel op… ja, hy’s vol. Reg vir die pad.', en: 'The water can on the shelf. Lid off… yes, it’s full. Ready for the road.' },
        2: { af: 'Die waterkan. Ag, ek los dit vandag. Ek is te moeg om te kyk of hy vol is.', en: 'The water can. Oh, I’ll leave it today. Too tired to check if it’s full.' },
      } },
      { id: 'stoep', x: 500, y: 350, r: 50, text: {
        1: { af: 'My stoep. Hier eet ek elke oggend my gebakte eiers. Eiers is breinkos, sê ek vir jou: my kop loop soos ’n vars gesmeerde rat.', en: 'My stoep. This is where I eat my fried eggs every morning. Eggs are brain food, I tell you: my head runs like a freshly greased cog.' },
        2: { af: '’n Leë pan op die tafel. Geen eiers nie. Die henne het niks gelê nie, en nou is my kop soos pap.', en: 'An empty pan on the table. No eggs. The hens laid nothing, and now my head is like porridge.' },
      } },
      { id: 'house', x: 350, y: 170, r: 120, text: {
        1: { af: 'Die opstal. Ruik jy die gebakte eiers?', en: 'The farmhouse. Can you smell the fried eggs?' },
        2: { af: 'Vanoggend ruik die opstal na niks. Nie eers koffie nie.', en: 'This morning the farmhouse smells of nothing. Not even coffee.' },
      } },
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
      { id: 'bakkie', x: 245, y: 295, r: 90, text: {
        1: { af: 'My wit bakkie. Sleutels in my sak, die bande lyk reg, die goed is agterop gepak.', en: 'My white bakkie. Keys in my pocket, the tyres look fine, the gear is packed in the back.' },
        2: { af: 'Sleutels in die sak, die keer. Die bande… ag, hulle lyk seker reg.', en: 'Keys in my pocket, this time. The tyres… oh, they probably look fine.' },
      } },
      { id: 'gate', x: 450, y: 385, r: 60, text: {
        1: { af: 'Die hek hang ’n bietjie laag. Ek sal môre daarna kyk — vandag is te lekker.', en: 'The gate hangs a little low. I’ll see to it tomorrow — today is too good.' },
        2: { af: 'Die hek sleep. Ek stoot… eina, my knie! Ek los hom maar halfpad oop.', en: 'The gate drags. I push… ouch, my knee! I’ll just leave it half open.' },
      } },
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
      { id: 'windmill', x: 400, y: 400, r: 70, text: {
        1: { af: 'Die windpomp draai lekker. Hoor hoe kreun hy — hy pomp, die tenk is vol.', en: 'The windmill is turning nicely. Hear him creak — he’s pumping, the tank is full.' },
        2: { af: 'Kreun, kreun. Moenie vir my kla nie, ou windpomp. Ek voel self so.', en: 'Creak, creak. Don’t you complain to me, old windmill. I feel the same.' },
      } },
      { id: 'trough', x: 480, y: 555, r: 55, text: {
        1: { af: 'Die drinkbak is skoon en vol. Die beeste sal bly wees.', en: 'The trough is clean and full. The cattle will be happy.' },
        2: { af: 'Die drinkbak… is hy vol? Ek staar en staar, en ek sien niks.', en: 'The trough… is it full? I stare and stare, and I see nothing.' },
      } },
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
      right: { at: { x: 712, y: 930 }, inward: { x: 600, y: 955 }, henhouse: true },
      bottom: { at: { x: 40, y: 1222 }, inward: { x: 170, y: 1125 }, closed: { af: 'Daardie pad loop dorp toe. Nie vandag nie.', en: 'That road goes to town. Not today.' } },
    },
    things: [
      { id: 'bridge', x: 318, y: 600, r: 55, text: {
        1: { af: 'Die ou bruggie. Die spruit loop lekker helder vandag.', en: 'The old bridge. The stream is running nice and clear today.' },
        2: { af: 'Krrk! ’n Plank kraak onder my voet. Of is dit my knieë?', en: 'Crrk! A plank creaks under my foot. Or is it my knees?' },
      } },
      { id: 'signpost', x: 458, y: 975, r: 40, text: {
        1: { af: 'Die padwyser: hoenderhok, regs. Vandag is die rigting kliphelder.', en: 'The signpost: chicken run, to the right. Today the way is crystal clear.' },
        2: { af: 'Hoenderhok, regs… hoenderhok… HOENDERS! Eiers! Natuurlik — ek kan nie dink sonder my eiers nie! Ek moet gaan kyk wat met die henne fout is.', en: 'Chicken run, to the right… chicken run… CHICKENS! Eggs! Of course — I can’t think without my eggs! I must go and see what’s wrong with the hens.' },
      } },
      { id: 'wire', x: 520, y: 345, r: 45, text: {
        1: { af: 'Een draad by die stutpaal lyk effens slap. Ek sal dit later styf trek.', en: 'One wire by the brace post looks a bit slack. I’ll tighten it later.' },
        2: { af: 'Die draad hang heeltemal slap! Iets het hier deurgekom — ’n jakkals, of die beeste. En ek kan nie eers dink wat om te doen nie.', en: 'The wire hangs right down! Something got through here — a jackal, or the cattle. And I can’t even think what to do.' },
      } },
      { id: 'stream', x: 90, y: 660, r: 55, text: {
        1: { af: 'Helder water, koel en vars.', en: 'Clear water, cool and fresh.' },
        2: { af: 'Water… ek het vergeet om die waterkan vol te maak.', en: 'Water… I forgot to fill the water can.' },
      } },
    ],
  },
};

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE));
    return s && s.day ? s : { ...FRESH(1), place: s?.place ?? 'house' };
  } catch {
    return FRESH(1);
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

export default class PietmanScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Pietman' });
    this.grids = {}; // per place, worked out once
  }

  preload() {
    // (named for this build: what the service worker keeps offline, src/sw.js)
    const base = `${import.meta.env.BASE_URL}assets/`;
    const v = `?v=${__BUILD_ID__}`;
    Object.values(PLACES).forEach(({ picture }) => this.load.image(`pietman-${picture}`, `${base}${picture}.jpg${v}`));
  }

  // data: { place, from } coming along a road (from: the exit he arrives
  // by), { place, at } after a resize, or nothing (where he was last time)
  create(data = {}) {
    const st = load();
    this.st = st;
    const placeKey = PLACES[data.place] ? data.place : PLACES[st.place] ? st.place : 'house';
    const place = PLACES[placeKey];
    this.placeKey = placeKey;
    this.place = place;
    st.place = placeKey;
    save(st);
    createPietman(this);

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
    Object.entries(place.exits).forEach(([name, e]) => {
      this.ends[name] = onView(e.at);
      this.arrow(this.ends[name], e.inward, z);
    });

    const entry = data.from && place.exits[data.from] ? data.from : null;
    const inView = p => p.x > view.left && p.x < view.right && p.y > view.top && p.y < view.bottom;
    const start = (data.at && inView(data.at) && data.at) || (entry && this.ends[entry]) || place.home;
    this.player = new Player(this, {
      ...start,
      dir: 'down',
      texture: 'pietman',
      speed: (SPEED * UI) / z,
      grid,
      markerScale: UI / z,
    });
    this.player.sprite.setOrigin(0.5, FEET_Y / FRAME_H).setScale(SIZE);
    this.home = { ...start };

    this.armed = {};
    this.leaving = false;
    this.carding = false;
    if (entry) this.player.walkTo(place.exits[entry].inward.x, place.exits[entry].inward.y);
    if (!data.at) {
      this.game.events.emit('location', { name: { af: `${DAY.af} ${st.day} · ${place.name.af}`, en: `${DAY.en} ${st.day} · ${place.name.en}` } });
    }
    if (st.morning && placeKey === 'house' && !data.at) {
      st.morning = false;
      save(st);
      this.time.delayedCall(900, () => think(this, this.player.sprite, STORY.morning[st.day]));
    }

    this.input.on('pointerdown', (p) => {
      if (this.carding) return;
      const { worldX: x, worldY: y } = p;
      if (this.thought) {
        this.thought.destroy();
        return;
      }
      if (this.leaving) return;
      const thing = place.things.find(o => Math.hypot(o.x - x, o.y - y) <= o.r);
      if (thing) {
        // over to it, then what he thinks of it
        this.player.walkTo(thing.x, thing.y + thing.r + 12, () => {
          this.player.face(thing.y < this.player.y - 20 ? 'up' : thing.x < this.player.x ? 'left' : 'right');
          think(this, this.player.sprite, this.line(thing));
        });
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

  // What he thinks about `thing` today (and what it does to the story).
  line(thing) {
    const { st, placeKey } = this;
    const id = `${placeKey}.${thing.id}`;
    if (st.day === 2) {
      if (id === 'house.crate' && st.missed && !st.keys) {
        st.keys = true;
        save(st);
        return STORY.keysFound;
      }
      if (id === 'gate.bakkie' && !st.keys) {
        st.missed = true;
        save(st);
        return STORY.noKeys;
      }
      if (id === 'bridge.signpost' && !st.aha) {
        st.aha = true;
        save(st);
      }
    }
    return thing.text[st.day] ?? thing.text[1];
  }

  // A pulsing arrow at a road's end, pointing off along it.
  arrow(end, inward, z) {
    const len = Math.hypot(end.x - inward.x, end.y - inward.y) || 1;
    const dx = (end.x - inward.x) / len;
    const dy = (end.y - inward.y) / len;
    const s = (9 * UI) / z;
    const cx = end.x - dx * s * 1.6;
    const cy = end.y - dy * s * 1.6;
    const pts = [
      { x: cx + dx * s, y: cy + dy * s },
      { x: cx - dx * s - dy * s, y: cy - dy * s + dx * s },
      { x: cx - dx * s * 0.4, y: cy - dy * s * 0.4 },
      { x: cx - dx * s + dy * s, y: cy - dy * s - dx * s },
    ];
    const g = this.add.graphics().setDepth(9e4);
    g.fillStyle(0xf8ecd0, 1).fillPoints(pts, true);
    g.lineStyle((2 * UI) / z, 0x2e1d0c, 1).strokePoints(pts, true, true);
    this.tweens.add({ targets: g, alpha: 0.35, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // A full-screen card of story text; a tap (after a moment) goes on.
  card(text, then) {
    this.carding = true;
    this.thought?.destroy();
    this.player.stop();
    const cam = this.cameras.main;
    const z = cam.zoom;
    const v = cam.worldView;
    const bg = this.add.rectangle(v.centerX, v.centerY, v.width + 8, v.height + 8, 0x2e1d0c).setDepth(3e5).setAlpha(0);
    const words = this.add.text(v.centerX, v.centerY, t(text), {
      fontFamily: FONT, fontStyle: 'bold', fontSize: `${17 * UI}px`, color: '#f8ecd0', align: 'center',
      wordWrap: { width: Math.min(v.width * z * 0.84, 330 * UI) }, lineSpacing: 5 * UI,
    }).setOrigin(0.5).setScale(1 / z).setDepth(3e5 + 1).setAlpha(0);
    this.tweens.add({ targets: bg, alpha: 0.95, duration: 500 });
    this.tweens.add({ targets: words, alpha: 1, duration: 500, delay: 300 });
    this.time.delayedCall(1200, () => {
      this.input.once('pointerdown', () => {
        bg.destroy();
        words.destroy();
        then();
      });
    });
  }

  // Off along a road to another place (or to the end of the day).
  leave(name) {
    const exit = this.place.exits[name];
    const { st, player } = this;
    const back = (text) => {
      // not yet: back a step or two, and why not
      this.armed[name] = false;
      player.walkTo(exit.inward.x, exit.inward.y);
      think(this, player.sprite, text);
    };
    if (exit.closed) return back(exit.closed);
    if (this.placeKey === 'gate' && name === 'bottom' && st.day === 2 && !st.keys) {
      st.missed = true;
      save(st);
      return back(STORY.noKeysRoad);
    }
    if (exit.henhouse) {
      if (st.day === 2 && !st.aha) return back(STORY.fog);
      this.leaving = true;
      const next = st.day === 1 ? FRESH(2) : FRESH(1);
      this.card(st.day === 1 ? STORY.day1End : STORY.day2End, () => {
        save(next);
        this.scene.restart({ place: 'house' });
      });
      return undefined;
    }
    this.leaving = true;
    player.stop();
    this.cameras.main.fadeOut(FADE_MS);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart({ place: exit.to, from: exit.arrive }));
    return undefined;
  }

  update(_time, delta) {
    const { player, st } = this;
    player.update(Math.min(delta, 50) / 1000);
    if (this.leaving || this.carding) return;
    // day 2: down his own front step, the first time out
    if (st.day === 2 && !st.stumbled && this.placeKey === 'house' && Math.hypot(player.x - this.home.x, player.y - this.home.y) > 24) {
      st.stumbled = true;
      save(st);
      player.stop();
      this.tweens.add({ targets: player.sprite, angle: { from: -14, to: 0 }, duration: 420, ease: 'Bounce.easeOut' });
      think(this, player.sprite, STORY.stumble);
      return;
    }
    // at a road's end (once he's been off it a way): along it
    const name = Object.keys(this.ends).find((n) => {
      const d = Math.hypot(this.ends[n].x - player.x, this.ends[n].y - player.y);
      if (d > REACH + 20) this.armed[n] = true;
      return this.armed[n] && d < REACH;
    });
    if (name) this.leave(name);
  }
}
