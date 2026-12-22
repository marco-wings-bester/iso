import Phaser from 'phaser';
import Player from './Player.js';
import WalkGrid from './WalkGrid.js';
import { UI } from './screen.js';
import { think } from './bubble.js';
import { BAKKIE_DOOR } from './BakkieScene.js';
import { createPietman, FRAME_H, FEET_Y } from './pietmanSprite.js';
import { load, save, wearingShades } from './save.js';

/* global __BUILD_ID__ */

// Boer Pietman, on a Karoo farm. Each place is one still, painted picture
// (public/assets/<place>.jpg, 720×1280), covering the screen, and he walks
// about on it; a road off its edge takes him to the
// next place. Down the farm road: the farmhouse, the bakkie at the farm gate,
// the windmill, the bridge. Per place, by hand, on the picture:
// - where he can't walk (`blocks`: ellipses [x, y, rx, ry] round the feet of
//   things, polygons, and fences as lines with a width), above the line
//   `top` (the hills) neither;
// - what he can walk behind (`fronts`): a cut-out of the picture (a polygon;
//   for fences only the dark wood and wire), drawn over him while his feet
//   are above its foot line (`foot`, along the ground, or level at `base`);
// - the roads off the picture (`exits`) and what he thinks about things.
// Pietman himself is pixel art drawn in code, like Boer Johan's farmer
// (src/pietmanSprite.js).
//
// Tap a thing and he walks over and says what he thinks of it; tap the
// front door and he goes inside (src/InsideScene.js), where Betty is.
// Where he is is kept (localStorage), so he comes back there.

const FADE_MS = 250;
const SPEED = 135; // page px a second (Boer Johan walks at 120)
const CELL = 8; // walk grid cells, picture px
const SIZE = 0.85; // his sheet is drawn 3 picture px a sprite px; shown a bit smaller: about as tall as a door
const REACH = 40; // picture px from a road's end that take him off along it

// The bushes of the veld (the lower half of every picture is the same veld):
// round their feet, he goes round them.
const VELD = [
  [45, 535, 45, 28], [130, 592, 55, 22], [95, 622, 40, 18], [180, 692, 55, 28], [112, 690, 38, 22],
  [245, 762, 55, 22], [60, 852, 65, 32], [130, 912, 40, 18], [462, 590, 62, 28], [540, 528, 38, 22],
  [600, 585, 38, 26], [612, 655, 45, 22], [692, 685, 30, 26], [602, 875, 75, 42], [690, 945, 30, 22],
  [512, 895, 30, 22], [210, 995, 30, 18],
];
// The tree on the right: its trunk, and its crown in front of him behind it.
const TREE = { block: [695, 548, 30, 16], front: { poly: [[605, 395], [605, 530], [720, 565], [720, 395]], base: 552, key: 'sand' } };
// The gnarled tree on the hill, top right (windmill, bridge).
const HILLTREE = {
  block: [612, 412, 20, 10],
  front: { poly: [[560, 285], [560, 385], [600, 420], [700, 405], [700, 285]], base: 418, key: 'sand' },
};

// The places, down the farm road. Each exit is where a road leaves the picture (`at`), a few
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
      { x: 285, y: 320, r: 34, door: true, stand: { x: 215, y: 452 }, text: { af: 'Die voordeur. Kom ons gaan in.', en: 'The front door. Let’s go in.' } },
      { x: 143, y: 228, r: 30, text: { af: 'Die waterkan op die rak. Vol, reg vir die dag.', en: 'The water can on the shelf. Full, ready for the day.' } },
      { x: 378, y: 380, r: 26, text: { af: 'My kissie met gereedskap: draadtang, hamer, en ’n blik vol spykers.', en: 'My crate of tools: wire pliers, a hammer, and a tin full of nails.' } },
      { x: 500, y: 360, r: 45, text: { af: 'My stoep. Hier drink ek elke oggend my koffie en kyk hoe die son opkom.', en: 'My stoep. Every morning I drink my coffee here and watch the sun come up.' } },
      { x: 230, y: 215, r: 22, text: { af: 'Die kombuisvenster. Ek kan Betty sien — sy maak beskuit.', en: 'The kitchen window. I can see Betty — she’s making rusks.' } },
      { x: 215, y: 425, r: 18, text: { af: 'Die trappies. Pas op vir die middelste een, hy wikkel.', en: 'The steps. Mind the middle one, it wobbles.' } },
      { x: 360, y: 110, r: 80, text: { af: 'Die dak. Teëls wat ek self opgesit het, in ’n warm Desember.', en: 'The roof. Tiles I put on myself, one hot December.' } },
      { x: 170, y: 250, r: 24, text: { af: 'Klipmure. Elke klip met die hand gepak, deur my oupagrootjie.', en: 'Stone walls. Every stone laid by hand, by my great-grandfather.' } },
      { x: 330, y: 800, r: 45, text: { af: 'Die klippaadjie. Betty wou ’n mooi paadjie hê, toe pak ek dit.', en: 'The stone path. Betty wanted a pretty path, so I laid it.' } },
      { x: 60, y: 520, r: 45, text: { af: 'Laventel. Betty se trots — die bye is mal daaroor.', en: 'Lavender. Betty’s pride — the bees love it.' } },
      { x: 180, y: 680, r: 50, text: { af: 'Ghwarriebos. Die bokke vreet hom tot op die stam as ek nie oppas nie.', en: 'A guarri bush. The goats eat it down to the stem if I’m not careful.' } },
      { x: 600, y: 870, r: 70, text: { af: 'Spekboom. Hy groei sonder water, net soos ’n Karoo-boer.', en: 'Spekboom. It grows without water, just like a Karoo farmer.' } },
      { x: 660, y: 450, r: 55, text: { af: 'Die peperboom. Oupa het hom geplant die jaar toe ek gebore is.', en: 'The pepper tree. Grandpa planted it the year I was born.' } },
      { x: 470, y: 570, r: 50, text: { af: 'Nog laventel. As die wind reg waai, ruik die hele werf daarna.', en: 'More lavender. When the wind is right, the whole yard smells of it.' } },
      { x: 250, y: 750, r: 45, text: { af: 'Laventel, en ’n akkedis wat op die klip son bak.', en: 'Lavender, and a lizard sunbathing on the stone.' } },
      { x: 120, y: 1120, r: 60, text: { af: 'Karoobossies. Die skape se kos, en hulle lyk altyd dood. Maar hulle is nie.', en: 'Karoo bushes. The sheep’s food, and they always look dead. But they’re not.' } },
      { x: 560, y: 1150, r: 60, text: { af: 'Droë gras. Ons wag nou al drie maande vir reën.', en: 'Dry grass. We’ve been waiting three months for rain.' } },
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
      { poly: [[86, 300], [86, 385], [200, 412], [245, 385], [400, 335], [405, 245], [325, 192], [250, 192], [150, 240]], foot: [[88, 368], [205, 404], [345, 342], [372, 322], [403, 280]] },
      { poly: [[262, 345], [262, 446], [355, 486], [385, 490], [552, 410], [552, 276], [515, 276], [355, 358]], foot: [[280, 432], [365, 472], [540, 398]], key: 'dark' },
      { poly: [[540, 215], [540, 414], [660, 334], [720, 304], [720, 215]], foot: [[540, 398], [655, 322], [720, 292]], key: 'dark' },
      TREE.front,
    ],
    exits: {
      top: { at: { x: 650, y: 214 }, inward: { x: 540, y: 262 }, to: 'house', arrive: 'bottom' },
      bottom: { at: { x: 330, y: 1245 }, inward: { x: 330, y: 1170 }, to: 'windmill', arrive: 'top' },
    },
    things: [
      { x: 200, y: 385, r: 18, text: { af: 'Die bande het nog lekker tread. Goeie Karoo-bande.', en: 'The tyres still have good tread. Proper Karoo tyres.' } },
      { x: 330, y: 215, r: 28, text: { af: 'Agterop: ’n draadrol, ’n graaf en ’n lekker koue boks.', en: 'In the back: a roll of wire, a spade and a nice cold box.' } },
      { x: 245, y: 295, r: 90, door: 'Bakkie', stand: BAKKIE_DOOR, text: { af: 'Wow, Toyota Hilux bakkie, dis hom! Regtig betroubaar.', en: 'Wow, a Toyota Hilux bakkie, that’s the one! Really reliable.' } },
      { x: 450, y: 385, r: 55, text: { af: 'Die plaashek. Hy hang ’n bietjie laag, maar hy hou die beeste in.', en: 'The farm gate. It hangs a little low, but it keeps the cattle in.' } },
      { x: 640, y: 290, r: 40, text: { af: 'Die heining. Vyf drade, styf gespan. Ek het elke paal self ingeslaan.', en: 'The fence. Five wires, pulled tight. I hammered in every post myself.' } },
      { x: 360, y: 90, r: 120, text: { af: 'Die Karoo-koppies. Daar bo kry jy die beste uitsig oor die hele plaas.', en: 'The Karoo hills. Up there you get the best view over the whole farm.' } },
      { x: 330, y: 900, r: 50, text: { af: 'Die plaaspad. Sinkplaat, stof, en geen verkeer nie. Net soos ek hou.', en: 'The farm road. Corrugations, dust, and no traffic. Just how I like it.' } },
      { x: 60, y: 520, r: 45, text: { af: 'Laventel. Betty se trots — die bye is mal daaroor.', en: 'Lavender. Betty’s pride — the bees love it.' } },
      { x: 180, y: 680, r: 50, text: { af: 'Ghwarriebos. Die bokke vreet hom tot op die stam as ek nie oppas nie.', en: 'A guarri bush. The goats eat it down to the stem if I’m not careful.' } },
      { x: 600, y: 870, r: 70, text: { af: 'Spekboom. Hy groei sonder water, net soos ’n Karoo-boer.', en: 'Spekboom. It grows without water, just like a Karoo farmer.' } },
      { x: 660, y: 450, r: 55, text: { af: 'Die peperboom. Oupa het hom geplant die jaar toe ek gebore is.', en: 'The pepper tree. Grandpa planted it the year I was born.' } },
      { x: 470, y: 570, r: 50, text: { af: 'Nog laventel. As die wind reg waai, ruik die hele werf daarna.', en: 'More lavender. When the wind is right, the whole yard smells of it.' } },
      { x: 250, y: 750, r: 45, text: { af: 'Laventel, en ’n akkedis wat op die klip son bak.', en: 'Lavender, and a lizard sunbathing on the stone.' } },
      { x: 120, y: 1120, r: 60, text: { af: 'Karoobossies. Die skape se kos, en hulle lyk altyd dood. Maar hulle is nie.', en: 'Karoo bushes. The sheep’s food, and they always look dead. But they’re not.' } },
      { x: 560, y: 1150, r: 60, text: { af: 'Droë gras. Ons wag nou al drie maande vir reën.', en: 'Dry grass. We’ve been waiting three months for rain.' } },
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
    // the windmill's wheel (public/assets/windmill-rotor.png, centred on
    // its hub), turning in the wind; in front of him with the tower (fronts[0])
    rotor: { x: 394, y: 358, front: 0 },
    fronts: [
      { poly: [[352, 316], [352, 402], [386, 402], [360, 528], [382, 538], [400, 478], [420, 538], [442, 530], [416, 402], [470, 402], [470, 316]], foot: [[360, 528], [440, 530]], key: 'dark' },
      { poly: [[438, 452], [438, 540], [394, 540], [394, 592], [470, 622], [560, 602], [556, 562], [512, 542], [508, 456], [474, 444]], foot: [[394, 590], [470, 620], [560, 600]] },
      { poly: [[266, 410], [266, 476], [350, 518], [352, 446], [290, 416]], foot: [[280, 470], [350, 512]], key: 'dark' },
      TREE.front, HILLTREE.front,
    ],
    exits: {
      top: { at: { x: 372, y: 214 }, inward: { x: 330, y: 300 }, to: 'gate', arrive: 'bottom' },
      bottom: { at: { x: 330, y: 1245 }, inward: { x: 330, y: 1170 }, to: 'bridge', arrive: 'top' },
    },
    things: [
      { x: 470, y: 495, r: 35, text: { af: 'Die watertenk. Hy’s vol tot bo, ek hoor hoe die water binne klots.', en: 'The water tank. It’s full to the top, I can hear the water sloshing inside.' } },
      { x: 430, y: 565, r: 28, text: { af: 'Die drinkbak. Skoon en vol. Die beeste sal bly wees.', en: 'The trough. Clean and full. The cattle will be happy.' } },
      { x: 510, y: 585, r: 20, text: { af: '’n Kissie met windpomp-onderdele. Leer, boute en ’n blikkie ghries.', en: 'A crate of windmill parts. Leathers, bolts and a little tin of grease.' } },
      { x: 425, y: 612, r: 18, text: { af: '’n Skroefsleutel. Ek het hom gister al hier gesoek!', en: 'A spanner. I was looking for it right here yesterday!' } },
      { x: 400, y: 400, r: 70, text: { af: 'Die windpomp. Hoor hoe kreun hy — hy pomp, so dit gaan goed met die wêreld.', en: 'The windmill. Hear him creak — he’s pumping, so all’s well with the world.' } },
      { x: 270, y: 250, r: 40, text: { af: 'Klippe. Hier het ek eendag ’n ystervark gesien slaap.', en: 'Rocks. I once saw a porcupine sleeping here.' } },
      { x: 470, y: 265, r: 45, text: { af: 'Nog klippe. Pas op vir slange as dit warm is.', en: 'More rocks. Watch out for snakes when it’s hot.' } },
      { x: 310, y: 470, r: 28, text: { af: 'Ou heiningpale. Die draad is lankal weg.', en: 'Old fence posts. The wire is long gone.' } },
      { x: 630, y: 350, r: 50, text: { af: 'Die kromboom op die bult. Die wind het hom so gebuig.', en: 'The crooked tree on the rise. The wind bent it like that.' } },
      { x: 520, y: 200, r: 40, text: { af: 'Die ou hek bo op die bult. Ek moet hom eendag regmaak.', en: 'The old gate up on the rise. I must fix it one day.' } },
      { x: 360, y: 90, r: 120, text: { af: 'Die Karoo-koppies. Daar bo kry jy die beste uitsig oor die hele plaas.', en: 'The Karoo hills. Up there you get the best view over the whole farm.' } },
      { x: 60, y: 520, r: 45, text: { af: 'Laventel. Betty se trots — die bye is mal daaroor.', en: 'Lavender. Betty’s pride — the bees love it.' } },
      { x: 180, y: 680, r: 50, text: { af: 'Ghwarriebos. Die bokke vreet hom tot op die stam as ek nie oppas nie.', en: 'A guarri bush. The goats eat it down to the stem if I’m not careful.' } },
      { x: 600, y: 870, r: 70, text: { af: 'Spekboom. Hy groei sonder water, net soos ’n Karoo-boer.', en: 'Spekboom. It grows without water, just like a Karoo farmer.' } },
      { x: 660, y: 450, r: 55, text: { af: 'Die peperboom. Oupa het hom geplant die jaar toe ek gebore is.', en: 'The pepper tree. Grandpa planted it the year I was born.' } },
      { x: 470, y: 570, r: 50, text: { af: 'Nog laventel. As die wind reg waai, ruik die hele werf daarna.', en: 'More lavender. When the wind is right, the whole yard smells of it.' } },
      { x: 250, y: 750, r: 45, text: { af: 'Laventel, en ’n akkedis wat op die klip son bak.', en: 'Lavender, and a lizard sunbathing on the stone.' } },
      { x: 120, y: 1120, r: 60, text: { af: 'Karoobossies. Die skape se kos, en hulle lyk altyd dood. Maar hulle is nie.', en: 'Karoo bushes. The sheep’s food, and they always look dead. But they’re not.' } },
      { x: 560, y: 1150, r: 60, text: { af: 'Droë gras. Ons wag nou al drie maande vir reën.', en: 'Dry grass. We’ve been waiting three months for rain.' } },
    ],
  },
  bridge: {
    name: { af: 'Die bruggie', en: 'The bridge' },
    picture: 'bridge',
    top: 205,
    home: { x: 320, y: 760 },
    blocks: [
      // the stream, left and right of the bridge, and the bridge's railings
      { poly: [[0, 598], [120, 588], [228, 566], [302, 668], [150, 726], [0, 728]] },
      { poly: [[332, 538], [420, 488], [500, 450], [600, 438], [720, 420], [720, 562], [640, 602], [500, 628], [408, 644]] },
      // (the bridge runs down to the right; a railing each side)
      { line: [[232, 572], [306, 664]], w: 18 },
      { line: [[328, 548], [404, 636]], w: 18 },
      [310, 222, 26, 14], [130, 268, 36, 18], [192, 295, 30, 16], [165, 310, 22, 12], [30, 405, 35, 22], [20, 295, 25, 18],
      [362, 435, 72, 28], [292, 452, 22, 12], [700, 265, 22, 16],
      { line: [[450, 432], [536, 386], [652, 312], [720, 284]], w: 12 },
      [462, 1070, 12, 8],
      { line: [[280, 1252], [365, 1268], [540, 1156], [655, 1100], [720, 1066]], w: 14 },
      ...VELD.filter(([x, y]) => !(y < 730 && x < 260)), [245, 762, 55, 22], TREE.block, HILLTREE.block,
    ],
    fronts: [
      { poly: [[405, 935], [405, 1000], [448, 1078], [478, 1078], [505, 1000], [505, 935]], base: 1072, key: 'dark' },
      { poly: [[222, 548], [242, 546], [314, 616], [314, 674], [294, 674], [222, 612]], foot: [[226, 606], [310, 670]], key: 'dark' },
      { poly: [[262, 1112], [262, 1266], [365, 1284], [550, 1174], [550, 1030], [352, 1134]], foot: [[280, 1252], [365, 1268], [540, 1156]], key: 'dark' },
      { poly: [[530, 1030], [550, 1174], [720, 1086], [720, 970], [640, 980]], foot: [[540, 1156], [655, 1100], [720, 1066]], key: 'dark' },
      { poly: [[430, 228], [430, 440], [540, 396], [660, 320], [720, 294], [720, 228]], foot: [[450, 432], [536, 386], [652, 312], [720, 284]], key: 'dark' },
      TREE.front, HILLTREE.front,
    ],
    exits: {
      top: { at: { x: 500, y: 214 }, inward: { x: 390, y: 285 }, to: 'windmill', arrive: 'bottom' },
      right: { at: { x: 712, y: 930 }, inward: { x: 600, y: 955 }, closed: { af: 'Die hoenderhok is daardie kant toe… maar daardie stuk van die plaas is nog nie gebou nie.', en: 'The chicken run is that way… but that part of the farm hasn’t been built yet.' } },
      bottom: { at: { x: 40, y: 1222 }, inward: { x: 170, y: 1125 }, closed: { af: 'Daardie pad loop dorp toe. Nie vandag nie.', en: 'That road goes to town. Not today.' } },
    },
    things: [
      { x: 318, y: 600, r: 55, text: { af: 'Die ou bruggie. Ek het die planke laas jaar vervang.', en: 'The old bridge. I replaced the planks last year.' } },
      { x: 458, y: 975, r: 40, text: { af: 'Die padwyser: hoenderhok, regs.', en: 'The signpost: chicken run, to the right.' } },
      { x: 450, y: 1165, r: 60, text: { af: 'Die hek na die kamp. Die skape wei daar anderkant.', en: 'The gate to the camp. The sheep graze over there.' } },
      { x: 520, y: 345, r: 45, text: { af: 'Die stutpaal. Een draad is effens slap. Ek sal dit later styf trek.', en: 'The brace post. One wire is a bit slack. I’ll tighten it later.' } },
      { x: 90, y: 660, r: 55, text: { af: 'Die spruit loop! Helder water, koel en vars. Seldsaam in die Karoo.', en: 'The stream is running! Clear water, cool and fresh. Rare in the Karoo.' } },
      { x: 560, y: 520, r: 50, text: { af: 'Klippe in die spruit. Hier vang die kinders paddavisse in die somer.', en: 'Stones in the stream. The kids catch tadpoles here in summer.' } },
      { x: 360, y: 420, r: 55, text: { af: '’n Groot bos laventel. Die bye hier maak die beste heuning.', en: 'A big bush of lavender. The bees here make the best honey.' } },
      { x: 630, y: 350, r: 50, text: { af: 'Die kromboom. Die tarentale slaap snags daarin.', en: 'The crooked tree. The guineafowl sleep in it at night.' } },
      { x: 360, y: 90, r: 120, text: { af: 'Die Karoo-koppies. Daar bo kry jy die beste uitsig oor die hele plaas.', en: 'The Karoo hills. Up there you get the best view over the whole farm.' } },
      { x: 60, y: 520, r: 45, text: { af: 'Laventel. Betty se trots — die bye is mal daaroor.', en: 'Lavender. Betty’s pride — the bees love it.' } },
      { x: 180, y: 680, r: 50, text: { af: 'Ghwarriebos. Die bokke vreet hom tot op die stam as ek nie oppas nie.', en: 'A guarri bush. The goats eat it down to the stem if I’m not careful.' } },
      { x: 600, y: 870, r: 70, text: { af: 'Spekboom. Hy groei sonder water, net soos ’n Karoo-boer.', en: 'Spekboom. It grows without water, just like a Karoo farmer.' } },
      { x: 660, y: 450, r: 55, text: { af: 'Die peperboom. Oupa het hom geplant die jaar toe ek gebore is.', en: 'The pepper tree. Grandpa planted it the year I was born.' } },
      { x: 470, y: 570, r: 50, text: { af: 'Nog laventel. As die wind reg waai, ruik die hele werf daarna.', en: 'More lavender. When the wind is right, the whole yard smells of it.' } },
      { x: 250, y: 750, r: 45, text: { af: 'Laventel, en ’n akkedis wat op die klip son bak.', en: 'Lavender, and a lizard sunbathing on the stone.' } },
      { x: 120, y: 1120, r: 60, text: { af: 'Karoobossies. Die skape se kos, en hulle lyk altyd dood. Maar hulle is nie.', en: 'Karoo bushes. The sheep’s food, and they always look dead. But they’re not.' } },
      { x: 560, y: 1150, r: 60, text: { af: 'Droë gras. Ons wag nou al drie maande vir reën.', en: 'Dry grass. We’ve been waiting three months for rain.' } },
    ],
  },
};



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

// the foot line's height at x (level beyond its ends)
function footAt(foot, x) {
  if (x <= foot[0][0]) return foot[0][1];
  for (let i = 1; i < foot.length; i++) {
    const [ax, ay] = foot[i - 1];
    const [bx, by] = foot[i];
    if (x <= bx) return ay + ((by - ay) * (x - ax)) / (bx - ax);
  }
  return foot[foot.length - 1][1];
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
    this.load.image('pietman-windmill-rotor', `${base}windmill-rotor.png${v}`);
  }

  // data: { place, from } coming along a road (from: the exit he arrives
  // by), { place, at } after a resize, or nothing (where he was last time)
  create(data = {}) {
    const saved = load();
    // (last time he was indoors)
    // (or in the bakkie)
    if (!data.place && (saved.place === 'inside' || saved.place === 'bakkie')) {
      this.scene.start(saved.place === 'inside' ? 'Inside' : 'Bakkie');
      return;
    }
    const placeKey = PLACES[data.place] ? data.place : PLACES[saved.place] ? saved.place : 'house';
    const place = PLACES[placeKey];
    this.placeKey = placeKey;
    this.place = place;
    save({ place: placeKey });
    const sheet = createPietman(this, wearingShades());

    const picKey = `pietman-${place.picture}`;
    const src = this.textures.get(picKey).getSourceImage();
    const MW = src.width;
    const MH = src.height;
    this.grids[placeKey] ??= walkGrid(place, MW, MH);
    const grid = this.grids[placeKey];
    this.add.image(0, 0, picKey).setOrigin(0).setDepth(-2);
    // what he can walk behind: cut out of the picture (only its dark pixels,
    // wood and wire, for fences: `key` 'dark'; not the sand round a tree:
    // 'sand'), in front of him while his feet are above its foot line
    this.fronts = place.fronts.map(({ poly, base, foot, key: keyed }, i) => {
      const key = `${picKey}-front-${i}`;
      const xs = poly.map(p => p[0]);
      const ys = poly.map(p => p[1]);
      const x0 = Math.max(0, Math.min(...xs));
      const y0 = Math.max(0, Math.min(...ys));
      if (!this.textures.exists(key)) {
        const c = document.createElement('canvas');
        c.width = Math.min(MW, Math.max(...xs)) - x0;
        c.height = Math.min(MH, Math.max(...ys)) - y0;
        const ctx = c.getContext('2d', { willReadFrequently: !!keyed });
        ctx.beginPath();
        poly.forEach(([x, y], j) => (j ? ctx.lineTo(x - x0, y - y0) : ctx.moveTo(x - x0, y - y0)));
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(src, -x0, -y0);
        if (keyed) {
          const img = ctx.getImageData(0, 0, c.width, c.height);
          const d = img.data;
          for (let k = 0; k < d.length; k += 4) {
            const [r, g, b] = [d[k], d[k + 1], d[k + 2]];
            const drop = keyed === 'dark' ? 0.299 * r + 0.587 * g + 0.114 * b >= 110 : r > 180 && g > 125 && b < 150;
            if (drop) d[k + 3] = 0;
          }
          ctx.putImageData(img, 0, 0);
        }
        this.textures.addCanvas(key, c);
      }
      const image = this.add.image(x0, y0, key).setOrigin(0).setDepth(base ?? 0);
      return { image, foot: foot ?? [[0, base], [MW, base]] };
    });
    // the windmill's wheel: it starts slowly and works up to a lazy turn,
    // faster and slower with the gusts (update)
    this.rotor = place.rotor
      ? { image: this.add.image(place.rotor.x, place.rotor.y, 'pietman-windmill-rotor'), front: this.fronts[place.rotor.front], spin: 0, t: 0 }
      : null;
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
    });

    const entry = data.from && place.exits[data.from] ? data.from : null;
    const inView = p => p.x > view.left && p.x < view.right && p.y > view.top && p.y < view.bottom;
    // (out of the front door: on the steps)
    const start = (data.at && inView(data.at) && data.at) || (entry && this.ends[entry]) || (data.out && { x: 215, y: 452 }) || place.home;
    this.player = new Player(this, {
      ...start,
      dir: 'down',
      texture: sheet,
      speed: (SPEED * UI) / z,
      grid,
      markerScale: UI / z,
    });
    this.player.sprite.setOrigin(0.5, FEET_Y / FRAME_H).setScale(SIZE);
    this.armed = {};
    this.leaving = false;
    if (entry) this.player.walkTo(place.exits[entry].inward.x, place.exits[entry].inward.y);
    if ((!data.at && !data.out) || data.named) this.game.events.emit('location', { name: place.name });

    this.input.on('pointerdown', (p) => {
      const { worldX: x, worldY: y } = p;
      if (this.thought) {
        this.thought.destroy();
        return;
      }
      if (this.leaving) return;
      const thing = place.things.find(o => Math.hypot(o.x - x, o.y - y) <= o.r);
      if (thing?.door) {
        // in at the front door, or into the bakkie
        const into = thing.door === true ? 'Inside' : thing.door;
        this.player.walkTo(thing.stand.x, thing.stand.y, () => {
          this.player.face('up');
          think(this, this.player.sprite, thing.text);
          this.leaving = true;
          this.time.delayedCall(into === 'Inside' ? 700 : 1600, () => {
            this.cameras.main.fadeOut(FADE_MS);
            this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(into));
          });
        });
        return;
      }
      if (thing) {
        // over to it, then what he thinks of it
        this.player.walkTo(thing.x, thing.y + thing.r + 12, () => {
          this.player.face(thing.y < this.player.y - 20 ? 'up' : thing.x < this.player.x ? 'left' : 'right');
          think(this, this.player.sprite, thing.text);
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

  // Off along a road to another place (or not yet).
  leave(name) {
    const exit = this.place.exits[name];
    const { player } = this;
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

  update(_time, delta) {
    const { player } = this;
    if (!player) return;
    player.update(Math.min(delta, 50) / 1000);
    // each cut-out in front of him or behind, by its foot line where he is
    this.fronts.forEach(({ image, foot }) => {
      image.setDepth(player.y < footAt(foot, player.x) ? player.y + 1 : player.y - 1);
    });
    const { rotor } = this;
    if (rotor) {
      const dt = Math.min(delta, 50) / 1000;
      rotor.t += dt;
      const wind = 40 + 14 * Math.sin(rotor.t * 0.35) + 6 * Math.sin(rotor.t * 1.1); // degrees a second
      rotor.spin += (wind - rotor.spin) * Math.min(1, dt * 0.4); // (slowly up to speed)
      rotor.image.angle += rotor.spin * dt;
      rotor.image.setDepth(rotor.front.image.depth + 0.5);
    }
    if (this.leaving) return;
    // at a road's end (once he's been off it a way): along it
    const name = Object.keys(this.ends).find((n) => {
      const d = Math.hypot(this.ends[n].x - player.x, this.ends[n].y - player.y);
      if (d > REACH + 20) this.armed[n] = true;
      return this.armed[n] && d < REACH;
    });
    if (name) this.leave(name);
  }
}
