import Phaser from 'phaser';
import Player from './Player.js';
import WalkGrid from './WalkGrid.js';
import { UI } from './screen.js';
import { think, say } from './bubble.js';
import { createSheet, PIETMAN, BETTY, FRAME_H, FEET_Y } from './pietmanSprite.js';
import {
  WALL, C, fill, drop, planks, windowLight, windowPane, fireplace, bed, bookshelf, table, dresser, stove,
  chair, rug, plant, chest, frame, doormat, flames,
} from './furniture.js';
import { obj } from './pixelArt.js';

// Inside Pietman's farmhouse: two rooms drawn as pixel art in code (like Boer
// Johan's interiors), in sprite pixels, shown big.
// - The main room: the kitchen in the corner, the Catan table in the middle
//   with Betty behind it (tap the board for a round with her), and the
//   fireplace with the sofa; out of the front door is back to the stoep, and
//   the door in the back wall goes to
// - the bedroom: the double bed, the wedding photo, the bookshelf.
// Tap anything to look at it.

const SAVE = 'boer-pietman';
const FADE_MS = 250;
const SPEED = 75; // sprite px a second
const BODY = 5; // half his width, keeping him off walls and furniture

// A doorway in the back wall, the door standing open into the dark. 20×36.
function backDoor(ctx, x, y) {
  obj(ctx, x, y, 20, 36, (r) => {
    r(0, 0, 20, 36, C.woodDk); r(0, 0, 20, 1, C.wood);
    r(3, 3, 14, 33, '#3a2414');                      // the dark beyond
    r(3, 3, 14, 2, '#2a180c');
    r(3, 3, 5, 33, C.wood); r(3, 3, 1, 33, C.woodLt); // the door, open against the frame
    r(6, 18, 1, 2, C.strawHi);                       // its handle
  });
}

// A sofa, cushions plumped (from Boer Johan). 40×18.
function sofa(ctx, x, y) {
  drop(ctx, x, y, 40, 18);
  obj(ctx, x, y, 40, 18, (r) => {
    r(0, 0, 40, 9, '#8a6a3c'); r(0, 0, 40, 1, '#a8885a');
    r(0, 9, 40, 7, '#9a7a4a'); r(0, 9, 40, 1, '#b89a68');
    r(0, 2, 5, 14, '#6e5230'); r(35, 2, 5, 14, '#6e5230');
    r(7, 3, 9, 6, '#d04c3a'); r(24, 3, 9, 6, '#5a86c0');
    r(2, 16, 3, 2, C.woodDkr); r(35, 16, 3, 2, C.woodDkr);
  });
}

// whitewashed walls over a wood wainscot
function backWall(ctx, w, wallH) {
  fill(ctx, 0, 0, w, wallH, '#f2ead8');
  for (let x = 5; x < w; x += 11) fill(ctx, x, 4, 1, wallH - 18, '#e6dcc6');
  fill(ctx, 0, wallH - 14, w, 12, C.woodDk);
  for (let x = 4; x < w; x += 12) fill(ctx, x, wallH - 12, 1, 10, C.woodDeep);
  fill(ctx, 0, wallH - 15, w, 2, C.wood);
  fill(ctx, 0, wallH - 13, w, 1, C.woodDeep);
  fill(ctx, 0, wallH - 2, w, 2, C.woodDeep);
}

const FLOOR = { base: '#a87448', hi: '#c08a58', seam: '#5a3418', grain: '#94643c' };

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

const ROOMS = {
  main: {
    name: { af: 'In die opstal', en: 'Inside the farmhouse' },
    w: 160, h: 196, wallH: 44,
    door: { x: 64, w: 24 }, // the front door, out onto the stoep
    inner: { x: 76, w: 16, to: 'bedroom' }, // the bedroom door, in the back wall
    solid: [
      { x: 8, y: 20, w: 16, h: 30 },    // kitchen dresser
      { x: 26, y: 30, w: 14, h: 20 },   // stove
      { x: 106, y: 40, w: 38, h: 10 },  // fireplace + hearth
      { x: 18, y: 100, w: 56, h: 20 },  // the table + chairs
      { x: 41, y: 88, w: 10, h: 10 },   // Betty, behind it
      { x: 108, y: 96, w: 40, h: 18 },  // sofa
      { x: 126, y: 140, w: 22, h: 16 }, // chest
      { x: 12, y: 170, w: 14, h: 22 },  // plant
    ],
    betty: { x: 46, y: 96, face: 'down' },
    board: { x: 46, y: 109, r: 13, stand: { x: 46, y: 130 }, face: 'up' },
    draw(ctx) {
      const { w, h, wallH } = this;
      planks(ctx, 0, wallH, w, h - wallH, FLOOR, 23);
      windowLight(ctx, 46, wallH, 22, 30);
      rug(ctx, 102, 58, 46, 26);
      doormat(ctx, this);
      backWall(ctx, w, wallH);
      frame(ctx, this);
      windowPane(ctx, 46, 10);
      backDoor(ctx, 74, 8);
      fireplace(ctx, 108, 6);
      dresser(ctx, 8, 8);
      stove(ctx, 26, 22);
      chair(ctx, 18, 102, false);
      chair(ctx, 64, 102, true);
      table(ctx, 30, 100);
      board(ctx, 37, 103);
      sofa(ctx, 108, 96);
      chest(ctx, 126, 140);
      plant(ctx, 12, 170);
    },
    animate: scene => flames(scene, 118, 33),
    things: [
      { x: 16, y: 30, r: 13, text: { af: 'Betty se kombuiskas. Die beskuitblik staan bo-op — vol, gelukkig.', en: 'Betty’s kitchen dresser. The rusk tin is on top — full, luckily.' } },
      { x: 33, y: 38, r: 9, text: { af: 'Die ou houtstoof. Die koffieketel staan altyd warm.', en: 'The old wood stove. The coffee kettle is always warm.' } },
      { x: 57, y: 20, r: 11, text: { af: 'Deur die venster sien ek die windpomp draai.', en: 'Through the window I can see the windmill turning.' } },
      { x: 126, y: 28, r: 16, text: { af: 'Die kaggel. In die winter brand hier kameeldoring — niks brand lekkerder nie.', en: 'The fireplace. In winter we burn camel thorn here — nothing burns better.' } },
      { x: 125, y: 71, r: 11, text: { af: 'Die mat voor die kaggel. Betty het dit self gehekel, die winter toe dit so gesneeu het.', en: 'The rug by the fire. Betty crocheted it herself, the winter it snowed so much.' } },
      { x: 128, y: 105, r: 14, text: { af: 'Die rusbank. Ná ete sit ek hier en luister na die rugby op die radio.', en: 'The sofa. After supper I sit here and listen to the rugby on the radio.' } },
      { x: 137, y: 148, r: 12, text: { af: 'Ouma se kis. Vol komberse, ou foto’s en Betty se resepteboek.', en: 'Grandma’s chest. Full of blankets, old photos and Betty’s recipe book.' } },
      { x: 19, y: 180, r: 10, text: { af: 'Betty se plant. Ek gee hom elke dag water. Goed, elke week.', en: 'Betty’s plant. I water it every day. All right, every week.' } },
    ],
  },
  bedroom: {
    name: { af: 'Die slaapkamer', en: 'The bedroom' },
    w: 144, h: 150, wallH: 44,
    door: { x: 72, w: 24, to: 'main' }, // back to the main room
    solid: [
      { x: 52, y: 46, w: 54, h: 44 },   // the double bed
      { x: 112, y: 16, w: 24, h: 34 },  // bookshelf
      { x: 10, y: 92, w: 22, h: 16 },   // chest
      { x: 120, y: 112, w: 14, h: 22 }, // plant
    ],
    draw(ctx) {
      const { w, h, wallH } = this;
      planks(ctx, 0, wallH, w, h - wallH, FLOOR, 31);
      windowLight(ctx, 16, wallH, 22, 30);
      rug(ctx, 54, 100, 50, 22);
      backWall(ctx, w, wallH);
      frame(ctx, this);
      windowPane(ctx, 16, 10);
      wedding(ctx, 71, 12);
      bookshelf(ctx, 112, 16, 7);
      bed(ctx, 52, 46);
      bed(ctx, 78, 46);
      chest(ctx, 10, 92);
      plant(ctx, 120, 112);
    },
    things: [
      { x: 79, y: 19, r: 8, text: { af: 'Ons troufoto. Betty was die mooiste meisie in die hele Karoo. Sy is nog steeds.', en: 'Our wedding photo. Betty was the prettiest girl in the whole Karoo. She still is.' } },
      { x: 79, y: 68, r: 24, stand: { x: 79, y: 98 }, text: { af: 'Ons bed. Betty se kant is altyd netjies opgemaak; myne… minder.', en: 'Our bed. Betty’s side is always neatly made; mine… less so.' } },
      { x: 124, y: 32, r: 14, text: { af: 'Landbouweekblaaie van 1987 af. Betty sê ek moet hulle weggooi. Nooit.', en: 'Farming magazines going back to 1987. Betty says I must throw them out. Never.' } },
      { x: 27, y: 20, r: 11, text: { af: 'Die slaapkamervenster kyk oos. Die son maak my elke oggend wakker, beter as ’n haan.', en: 'The bedroom window faces east. The sun wakes me every morning, better than a rooster.' } },
      { x: 21, y: 100, r: 12, text: { af: 'Betty se kis met haar Sondagklere. Ek mag nie daaraan raak nie.', en: 'Betty’s chest with her Sunday clothes. I’m not allowed to touch it.' } },
      { x: 127, y: 122, r: 10, text: { af: 'Nog ’n plant. Betty sê plante maak ’n huis ’n huis.', en: 'Another plant. Betty says plants make a house a home.' } },
      { x: 79, y: 111, r: 10, text: { af: 'Die mat langs die bed, sodat my voete nie koud kry in die winter nie.', en: 'The rug by the bed, so my feet don’t get cold in winter.' } },
    ],
  },
};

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
    // private mode
  }
}

// Where his feet can go in `room`: the floor, round the furniture, and out
// through the bottom door.
function walker(room) {
  const { w, h, wallH, door } = room;
  return (x, y) => {
    const inDoorway = x >= door.x + BODY && x <= door.x + door.w - BODY && y >= h - WALL - 2 && y < h;
    const onFloor = x >= WALL + BODY && x <= w - WALL - BODY && y >= wallH + 3 && y <= h - WALL - 1;
    if (!onFloor && !inDoorway) return false;
    return !room.solid.some(r => x > r.x - BODY && x < r.x + r.w + BODY && y > r.y - 2 && y < r.y + r.h + 3);
  };
}

export default class InsideScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Inside' });
    this.score = { p: 0, b: 0 };
  }

  // data: { room, from } ('front': in at the front door; 'inner': through
  // the bedroom door), or { room, at } after a resize; else where he was
  create(data = {}) {
    const roomKey = ROOMS[data.room] ? data.room : ROOMS[load().room] ? load().room : 'main';
    const room = ROOMS[roomKey];
    this.room = room;
    this.roomKey = roomKey;
    save({ place: 'inside', room: roomKey });
    const { w, h, wallH } = room;
    const key = `pietman-room-${roomKey}`;
    if (!this.textures.exists(key)) {
      const tex = this.textures.createCanvas(key, w, h);
      room.draw(tex.getContext());
      tex.refresh();
      tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    this.add.image(0, 0, key).setOrigin(0).setDepth(-1);
    room.animate?.(this);
    createSheet(this, 'pietman-px', PIETMAN, 1);
    createSheet(this, 'betty-px', BETTY, 1);

    const { width: W, height: H } = this.scale;
    const z = Math.min(W / w, H / h);
    const cam = this.cameras.main;
    cam.setBackgroundColor('#2e1d0c').setZoom(z).centerOn(w / 2, h / 2).fadeIn(FADE_MS);

    const grid = WalkGrid.fromFn(w, h, 2, walker(room));
    const doorX = room.door.x + room.door.w / 2;
    // in through the back-wall door: just in front of it, coming in
    const innerX = room.inner ? room.inner.x + room.inner.w / 2 : doorX;
    const start = data.at ?? (data.from === 'inner' ? { x: innerX, y: wallH + 4 } : { x: doorX, y: h - 3 });
    this.player = new Player(this, { ...start, dir: data.from === 'inner' ? 'down' : 'up', texture: 'pietman-px', speed: SPEED, grid, markerScale: UI / z });
    this.player.sprite.setOrigin(0.5, FEET_Y / FRAME_H);
    if (!data.at) this.player.walkTo(start.x, data.from === 'inner' ? wallH + 20 : h - 26);
    this.betty = null;
    if (room.betty) {
      const b = room.betty;
      this.betty = this.add.sprite(b.x, b.y, 'betty-px').setOrigin(0.5, FEET_Y / FRAME_H).setDepth(b.y);
      this.betty.play(`betty-px-idle-${b.face}`);
    }
    this.armed = { door: false, inner: false };
    this.leaving = false;
    this.queue = [];
    if (!data.at) this.game.events.emit('location', { name: room.name });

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
      const b = room.betty;
      if (b && near(x, y, b.x, b.y - 12, 11)) {
        this.player.walkTo(room.board.stand.x, room.board.stand.y, () => {
          this.player.face('up');
          say(this, this.betty, pick(BETTY_LINES), { name: 'Betty', color: '#3c6096' });
        });
        return;
      }
      if (room.board && near(x, y, room.board.x, room.board.y, room.board.r)) {
        this.player.walkTo(room.board.stand.x, room.board.stand.y, () => {
          this.player.face(room.board.face);
          this.round();
        });
        return;
      }
      // the door in the back wall: through it
      if (room.inner && y < wallH + 4 && y > 4 && x > room.inner.x - 2 && x < room.inner.x + room.inner.w + 2) {
        this.player.walkTo(innerX, wallH + 3);
        return;
      }
      const thing = room.things.find(o => near(x, y, o.x, o.y, o.r));
      if (thing) {
        const to = thing.stand ?? { x: thing.x, y: thing.y + thing.r + 4 };
        this.player.walkTo(to.x, to.y, () => {
          this.player.face(thing.y < this.player.y - 6 ? 'up' : thing.x < this.player.x ? 'left' : 'right');
          think(this, this.player.sprite, thing.text);
        });
        return;
      }
      // (a tap on the doorway: out)
      if (y > h - WALL - 4 && x > room.door.x && x < room.door.x + room.door.w) {
        this.player.walkTo(x, h - 1);
        return;
      }
      this.player.walkTo(x, y);
    });
    this.input.keyboard.on('keydown', (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && this.thought) this.thought.destroy();
    });

    const refit = () => this.scene.restart({ room: roomKey, at: { x: this.player.x, y: this.player.y } });
    this.scale.on('resize', refit);
    this.events.once('shutdown', () => this.scale.off('resize', refit));
  }

  go(then) {
    this.leaving = true;
    this.player.stop();
    this.cameras.main.fadeOut(FADE_MS);
    this.cameras.main.once('camerafadeoutcomplete', then);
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
    const { player, room } = this;
    player.update(Math.min(delta, 50) / 1000);
    if (this.leaving) return;
    if (player.y < room.h - 12) this.armed.door = true;
    if (player.y > room.wallH + 12) this.armed.inner = true;
    // out of the bottom door: onto the stoep, or from the bedroom back into the main room
    if (this.armed.door && player.y > room.h - 3) {
      if (room.door.to) this.go(() => this.scene.restart({ room: room.door.to, from: 'inner' }));
      else this.go(() => this.scene.start('Pietman', { place: 'house', out: true }));
      return;
    }
    // through the door in the back wall
    const { inner } = room;
    if (inner && this.armed.inner && player.y < room.wallH + 5 && player.x > inner.x && player.x < inner.x + inner.w) {
      this.go(() => this.scene.restart({ room: inner.to }));
    }
  }
}
