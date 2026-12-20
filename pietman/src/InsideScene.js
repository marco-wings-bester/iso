import Phaser from 'phaser';
import Player from './Player.js';
import WalkGrid from './WalkGrid.js';
import { UI } from './screen.js';
import { think, say } from './bubble.js';
import { createSheet, PIETMAN, BETTY, FRAME_H, FEET_Y } from './pietmanSprite.js';
import {
  WALL, C, fill, planks, windowLight, windowPane, fireplace, bed, bookshelf, table, dresser, stove,
  seatChair, chair, rug, plant, chest, frame, doormat, flames,
} from './furniture.js';
import { obj } from './pixelArt.js';

// Inside Pietman's farmhouse: a room drawn as pixel art in code (like Boer
// Johan's interiors), in sprite pixels, shown big. Betty, his wife, is at the
// table, where the Catan board is set out: tap it to play a round with her.
// Tap anything to look at it; out of the door is back to the stoep.

const SAVE = 'boer-pietman';
const FADE_MS = 250;
const SPEED = 75; // sprite px a second
const BODY = 5; // half his width, keeping him off walls and furniture

const ROOM = {
  w: 144, h: 204, wallH: 44,
  door: { x: 60, w: 24 },
  solid: [
    { x: 8, y: 20, w: 16, h: 30 },    // kitchen dresser
    { x: 26, y: 30, w: 14, h: 20 },   // stove
    { x: 66, y: 40, w: 38, h: 10 },   // fireplace + hearth
    { x: 112, y: 16, w: 24, h: 34 },  // bookshelf
    { x: 72, y: 92, w: 56, h: 20 },   // table + chairs
    { x: 93, y: 80, w: 14, h: 12 },   // the chair behind it
    { x: 124, y: 102, w: 10, h: 8 },  // Betty
    { x: 108, y: 150, w: 28, h: 44 }, // bed
    { x: 10, y: 128, w: 22, h: 16 },  // chest
    { x: 12, y: 176, w: 14, h: 22 },  // plant
  ],
};
const BETTY_AT = { x: 129, y: 108 };
const BOARD_STAND = { x: 64, y: 106 };

// The Catan board on the tablecloth: hexes of the five lands, a little road,
// two houses, and the dice. 18×13, outline around.
function board(ctx, x, y) {
  obj(ctx, x, y, 18, 13, (r) => {
    r(0, 0, 18, 13, '#4a8ac8'); // the sea
    const lands = ['#3f7228', '#c86a3a', '#8cc850', '#e0b050', '#9a9a92', '#3f7228', '#e0b050', '#c86a3a', '#d8c890', '#8cc850'];
    const hexes = [[5, 1], [9, 1], [3, 4], [7, 4], [11, 4], [5, 7], [9, 7], [13, 7], [3, 10], [7, 10]];
    hexes.forEach(([hx, hy], i) => { r(hx, hy, 4, 3, lands[i]); r(hx + 1, hy - 1 < 0 ? hy : hy - 1, 2, 1, lands[i]); });
    r(8, 5, 1, 1, '#f8f0e0'); r(10, 8, 1, 1, '#f8f0e0'); // the numbers
    r(6, 3, 3, 1, '#d04c3a'); r(5, 6, 2, 2, '#d04c3a'); // his road and house
    r(12, 6, 2, 2, '#5a86c0'); // hers
  });
  obj(ctx, x + 20, y + 2, 3, 3, (r) => { r(0, 0, 3, 3, '#f8f6f0'); r(1, 1, 1, 1, '#2e1d0c'); });
  obj(ctx, x + 20, y + 7, 3, 3, (r) => { r(0, 0, 3, 3, '#f8f6f0'); r(0, 0, 1, 1, '#2e1d0c'); r(2, 2, 1, 1, '#2e1d0c'); });
}

// A framed wedding photo: Pietman and Betty, young. 16×14.
function wedding(ctx, x, y) {
  obj(ctx, x, y, 16, 14, (r) => {
    r(0, 0, 16, 14, C.woodDk); r(0, 0, 16, 1, C.wood);
    r(2, 2, 12, 10, '#e8dcc0');
    r(4, 4, 3, 2, '#5a3a20'); r(4, 6, 3, 5, '#2e2e38');       // him: dark hair, a suit
    r(9, 4, 3, 2, '#dcc89a'); r(8, 6, 5, 5, '#f8f6f0');       // her: fair hair, a white dress
  });
}

function draw(ctx) {
  const { w, h, wallH } = ROOM;
  planks(ctx, 0, wallH, w, h - wallH, { base: '#a87448', hi: '#c08a58', seam: '#5a3418', grain: '#94643c' }, 23);
  windowLight(ctx, 44, wallH, 22, 30);
  rug(ctx, 40, 140, 44, 28);
  doormat(ctx, ROOM);
  // back wall: whitewashed, over a wood wainscot
  fill(ctx, 0, 0, w, wallH, '#f2ead8');
  for (let x = 5; x < w; x += 11) fill(ctx, x, 4, 1, wallH - 18, '#e6dcc6');
  fill(ctx, 0, wallH - 14, w, 12, C.woodDk);
  for (let x = 4; x < w; x += 12) fill(ctx, x, wallH - 12, 1, 10, C.woodDeep);
  fill(ctx, 0, wallH - 15, w, 2, C.wood);
  fill(ctx, 0, wallH - 13, w, 1, C.woodDeep);
  fill(ctx, 0, wallH - 2, w, 2, C.woodDeep);
  frame(ctx, ROOM);
  windowPane(ctx, 44, 10);
  fireplace(ctx, 68, 6);
  wedding(ctx, 88, 6);
  bookshelf(ctx, 112, 16, 7);
  dresser(ctx, 8, 8);
  stove(ctx, 26, 22);
  bed(ctx, 108, 150);
  chair(ctx, 72, 94, false);
  chair(ctx, 118, 94, true);
  seatChair(ctx, 93, 78);
  table(ctx, 84, 92);
  board(ctx, 86, 93);
  chest(ctx, 10, 128);
  plant(ctx, 12, 176);
}

// What he thinks of things (circles in room px), af/en.
const THINGS = [
  { x: 96, y: 14, r: 7, text: { af: 'Ons troufoto. Betty was die mooiste meisie in die hele Karoo. Sy is nog steeds.', en: 'Our wedding photo. Betty was the prettiest girl in the whole Karoo. She still is.' } },
  { x: 16, y: 30, r: 13, text: { af: 'Betty se kombuiskas. Die beskuitblik staan bo-op — vol, gelukkig.', en: 'Betty’s kitchen dresser. The rusk tin is on top — full, luckily.' } },
  { x: 33, y: 38, r: 9, text: { af: 'Die ou houtstoof. Die koffieketel staan altyd warm.', en: 'The old wood stove. The coffee kettle is always warm.' } },
  { x: 55, y: 20, r: 11, text: { af: 'Deur die venster sien ek die windpomp draai.', en: 'Through the window I can see the windmill turning.' } },
  { x: 80, y: 30, r: 14, text: { af: 'Die kaggel. In die winter brand hier kameeldoring — niks brand lekkerder nie.', en: 'The fireplace. In winter we burn camel thorn here — nothing burns better.' } },
  { x: 124, y: 32, r: 14, text: { af: 'Landbouweeklaaie van 1987 af. Betty sê ek moet hulle weggooi. Nooit.', en: 'Farming magazines going back to 1987. Betty says I must throw them out. Never.' } },
  { x: 122, y: 172, r: 20, stand: { x: 100, y: 170 }, text: { af: 'Ons bed. Betty se kant is altyd netjies opgemaak; myne… minder.', en: 'Our bed. Betty’s side is always neatly made; mine… less so.' } },
  { x: 21, y: 136, r: 12, text: { af: 'Ouma se kis. Vol komberse, ou foto’s en Betty se resepteboek.', en: 'Grandma’s chest. Full of blankets, old photos and Betty’s recipe book.' } },
  { x: 19, y: 186, r: 10, text: { af: 'Betty se plant. Ek gee hom elke dag water. Goed, elke week.', en: 'Betty’s plant. I water it every day. All right, every week.' } },
  { x: 62, y: 154, r: 14, text: { af: 'Die mat. Betty het dit self gehekel, die winter toe dit so gesneeu het.', en: 'The rug. Betty crocheted it herself, the winter it snowed so much.' } },
  { x: 100, y: 84, r: 7, text: { af: 'My stoel. Niemand anders sit daar nie.', en: 'My chair. Nobody else sits there.' } },
];

const BETTY_LINES = [
  { af: 'Pietman! Vee jou voete af, ek het netnou gevee.', en: 'Pietman! Wipe your feet, I’ve just swept.' },
  { af: 'Die koffie staan op die stoof, skat.', en: 'The coffee’s on the stove, dear.' },
  { af: 'Kom speel Catan. Ek gaan jou weer wen, jy weet mos.', en: 'Come play Catan. I’m going to beat you again, you know.' },
  { af: 'Die laventel by die stoep moet water kry.', en: 'The lavender by the stoep needs water.' },
  { af: 'Het jy die hek toegemaak? Die beeste was laas tot in my tuin.', en: 'Did you close the gate? Last time the cattle got right into my garden.' },
];

// The Catan round: each rolls two dice; a 7 brings the robber; otherwise
// you get something from the land, and sometimes build (points). First to 10.
const LANDS = [
  { af: 'hout', en: 'wood' }, { af: 'klei', en: 'brick' }, { af: 'wol', en: 'wool' },
  { af: 'koring', en: 'grain' }, { af: 'klip', en: 'ore' },
];
const BUILDS = [
  { af: '’n pad', en: 'a road', pts: 0 }, { af: '’n nedersetting', en: 'a settlement', pts: 1 }, { af: '’n stad', en: 'a city', pts: 2 },
];
const pick = a => a[Math.floor(Math.random() * a.length)];
const die = () => 1 + Math.floor(Math.random() * 6);

function save(data) {
  try {
    localStorage.setItem(SAVE, JSON.stringify(data));
  } catch {
    // private mode
  }
}

function walkable(x, y) {
  const { w, h, wallH, door } = ROOM;
  const inDoorway = x >= door.x + BODY && x <= door.x + door.w - BODY && y >= h - WALL - 2 && y < h;
  const onFloor = x >= WALL + BODY && x <= w - WALL - BODY && y >= wallH + 3 && y <= h - WALL - 1;
  if (!onFloor && !inDoorway) return false;
  return !ROOM.solid.some(r => x > r.x - BODY && x < r.x + r.w + BODY && y > r.y - 2 && y < r.y + r.h + 3);
}

export default class InsideScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Inside' });
    this.score = { p: 0, b: 0 };
  }

  create(data = {}) {
    save({ place: 'inside' });
    const { w, h } = ROOM;
    if (!this.textures.exists('pietman-room')) {
      const tex = this.textures.createCanvas('pietman-room', w, h);
      draw(tex.getContext());
      tex.refresh();
      tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    this.add.image(0, 0, 'pietman-room').setOrigin(0).setDepth(-1);
    flames(this, 78, 33);
    createSheet(this, 'pietman-px', PIETMAN, 1);
    createSheet(this, 'betty-px', BETTY, 1);

    const { width: W, height: H } = this.scale;
    const z = Math.min(W / w, H / h);
    const cam = this.cameras.main;
    cam.setBackgroundColor('#2e1d0c').setZoom(z).centerOn(w / 2, h / 2).fadeIn(FADE_MS);

    const grid = WalkGrid.fromFn(w, h, 2, walkable);
    const start = data.at ?? { x: ROOM.door.x + ROOM.door.w / 2, y: h - 3 };
    this.player = new Player(this, { ...start, dir: 'up', texture: 'pietman-px', speed: SPEED, grid, markerScale: UI / z });
    this.player.sprite.setOrigin(0.5, FEET_Y / FRAME_H);
    if (!data.at) this.player.walkTo(start.x, h - 30);
    this.betty = this.add.sprite(BETTY_AT.x, BETTY_AT.y, 'betty-px').setOrigin(0.5, FEET_Y / FRAME_H).setDepth(BETTY_AT.y);
    this.betty.play('betty-px-idle-left');
    this.armed = false;
    this.leaving = false;
    this.queue = [];
    if (!data.at) this.game.events.emit('location', { name: { af: 'In die opstal', en: 'Inside the farmhouse' } });

    const near = (x, y, cx, cy, r) => Math.hypot(cx - x, cy - y) <= r;
    this.input.on('pointerdown', (p) => {
      const { worldX: x, worldY: y } = p;
      if (this.thought) {
        this.thought.destroy();
        const next = this.queue.shift();
        if (next) next();
        return;
      }
      if (this.leaving) return;
      if (near(x, y, BETTY_AT.x, BETTY_AT.y - 12, 11)) {
        this.player.walkTo(BETTY_AT.x - 12, BETTY_AT.y + 2, () => {
          this.player.face('right');
          this.betty.play('betty-px-idle-left');
          say(this, this.betty, pick(BETTY_LINES), { name: 'Betty', color: '#3c6096' });
        });
        return;
      }
      if (near(x, y, 97, 99, 13)) {
        this.player.walkTo(BOARD_STAND.x, BOARD_STAND.y, () => {
          this.player.face('right');
          this.round();
        });
        return;
      }
      const thing = THINGS.find(o => near(x, y, o.x, o.y, o.r));
      if (thing) {
        const to = thing.stand ?? { x: thing.x, y: thing.y + thing.r + 4 };
        this.player.walkTo(to.x, to.y, () => {
          this.player.face(thing.y < this.player.y - 6 ? 'up' : thing.x < this.player.x ? 'left' : 'right');
          think(this, this.player.sprite, thing.text);
        });
        return;
      }
      // (a tap on the doorway: out)
      if (y > h - WALL - 4 && x > ROOM.door.x && x < ROOM.door.x + ROOM.door.w) {
        this.player.walkTo(x, h - 1);
        return;
      }
      this.player.walkTo(x, y);
    });
    this.input.keyboard.on('keydown', (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && this.thought) this.thought.destroy();
    });

    const refit = () => this.scene.restart({ at: { x: this.player.x, y: this.player.y } });
    this.scale.on('resize', refit);
    this.events.once('shutdown', () => this.scale.off('resize', refit));
  }

  // A round of Catan: he rolls, then (on the next tap) she does.
  round() {
    const turn = (who) => {
      const a = die();
      const b = die();
      const mine = who === 'p';
      const roll = { af: `${a} en ${b}: ${a + b}`, en: `${a} and ${b}: ${a + b}` };
      if (a + b === 7) {
        return mine
          ? { af: `Ek gooi ${roll.af}! Die rower gaan sit op Betty se skaapveld. Jammer, skat.`, en: `I roll ${roll.en}! The robber goes to sit on Betty’s sheep field. Sorry, dear.` }
          : { af: `Ek gooi ${roll.af}. Die rower… op jou koringland, Pietman. Hi-hi.`, en: `I roll ${roll.en}. The robber… on your wheat field, Pietman. Tee-hee.` };
      }
      const land = pick(LANDS);
      let text = mine
        ? { af: `Ek gooi ${roll.af}. Ek kry ${land.af}.`, en: `I roll ${roll.en}. I get ${land.en}.` }
        : { af: `Ek gooi ${roll.af}. Dankie, ek vat ${land.af}.`, en: `I roll ${roll.en}. Thank you, I’ll take ${land.en}.` };
      if (Math.random() < (mine ? 0.5 : 0.6)) {
        const build = pick(BUILDS);
        this.score[who] += build.pts;
        const pts = this.score[who];
        text = { af: `${text.af} En ek bou ${build.af}. ${pts} punte.`, en: `${text.en} And I build ${build.en}. ${pts} points.` };
      }
      return text;
    };
    // (someone at 10 points: who won, and a new game)
    const won = () => {
      const { p, b } = this.score;
      if (p < 10 && b < 10) return null;
      this.score = { p: 0, b: 0 };
      return p >= b ? 'p' : 'b';
    };
    const show = who => (who === 'p'
      ? think(this, this.player.sprite, { af: 'Tien punte! Ek wen! Betty, skryf dit op die yskas: Pietman het gewen.', en: 'Ten points! I win! Betty, write it on the fridge: Pietman won.' })
      : say(this, this.betty, { af: 'Tien punte. Ek wen weer, Pietman. Jy kan maar die koffie gaan maak.', en: 'Ten points. I win again, Pietman. You can go and make the coffee.' }, { name: 'Betty', color: '#3c6096' }));
    think(this, this.player.sprite, turn('p'));
    const first = won();
    this.queue = [first ? () => show(first) : () => {
      say(this, this.betty, turn('b'), { name: 'Betty', color: '#3c6096' });
      const second = won();
      if (second) this.queue = [() => show(second)];
    }];
  }

  update(_time, delta) {
    const { player } = this;
    player.update(Math.min(delta, 50) / 1000);
    if (this.leaving) return;
    if (player.y < ROOM.h - 12) this.armed = true;
    // out of the door: back onto the stoep
    if (this.armed && player.y > ROOM.h - 3) {
      this.leaving = true;
      player.stop();
      this.cameras.main.fadeOut(FADE_MS);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Pietman', { place: 'house', out: true }));
    }
  }
}
