import Phaser from 'phaser';
import { UI } from './screen.js';
import { think, FONT } from './bubble.js';
import { t } from './i18n.js';
import { seenKoggelmander, setSeenKoggelmander } from './save.js';

// Up close at the lavender: when Pietman walks over to any lavender bush
// (PietmanScene), this is what he sees, a painted picture
// (public/assets/laventel.jpg) covering the screen like the farm places. And
// there on the rock sits a bloukopkoggelmander: he says so by himself, a
// bubble over its head, a tap for the next. After that, tap anything to look
// at it; "Terug" goes back to where he stood.

/* global __BUILD_ID__ */

const FADE_MS = 250;
const KEY = 'pietman-laventel';
// the picture's size here (as the farm places; the file itself is sharper)
const MW = 720;
const MH = 1280;
const LIZARD = { x: 450, y: 690 }; // the top of its head

// what he says when he sees it: the first time, and when he comes again
const FIRST = [
  { af: 'Wag… staan doodstil. Daar op die klip: ’n bloukopkoggelmander!', en: 'Wait… don’t move. There on the rock: a blue-headed koggelmander!' },
  { af: 'Kyk hoe blou is daai kop! Dis ’n mannetjie. Hy pronk vir die wyfies.', en: 'Look how blue that head is! It’s a male, showing off for the females.' },
  { af: 'Oupa het altyd gesê: as die koggelmander noord kyk, kom daar reën.', en: 'Grandpa always said: when the koggelmander looks north, rain is coming.' },
];
const AGAIN = [
  { af: 'Daar sit hy weer, my bloukopkoggelmander. Dis sý klip dié.', en: 'There he is again, my blue-headed koggelmander. This is his rock.' },
];

// what's in the picture, the first that a tap lands on (`at`: where the
// bubble points, if not at its middle)
const THINGS = [
  { x: 445, y: 725, r: 55, at: LIZARD, text: { af: 'Hy knik sy kop op en af, op en af. Hy koggel my!', en: 'He nods his head up and down, up and down. He’s mocking me!' } },
  { x: 330, y: 800, r: 80, text: { af: 'Hy bak lekker in die son. Sodra ek nader kom, is hy weg onder die klip in.', en: 'He’s basking in the sun. The moment I come closer, he’ll be gone under the rock.' } },
  { x: 215, y: 840, r: 65, text: { af: 'Hy bak lekker in die son. Sodra ek nader kom, is hy weg onder die klip in.', en: 'He’s basking in the sun. The moment I come closer, he’ll be gone under the rock.' } },
  { x: 100, y: 895, r: 45, text: { af: 'Kyk daai lang stert, met strepe soos ’n windkous.', en: 'Look at that long tail, striped like a windsock.' } },
  { x: 487, y: 235, r: 70, text: { af: 'Die windpomp. Van hier af hoor ek hom net-net kreun.', en: 'The windmill. From here I can only just hear him creak.' } },
  { x: 495, y: 420, r: 65, text: { af: 'Die windpomp. Van hier af hoor ek hom net-net kreun.', en: 'The windmill. From here I can only just hear him creak.' } },
  { x: 605, y: 440, r: 60, text: { af: 'Die watertenk. ’n Bietjie roes, maar nie ’n druppel lek nie.', en: 'The water tank. A bit of rust, but not a drop leaks out.' } },
  { x: 550, y: 530, r: 55, text: { af: 'Die drinkbak. Vol water vir die beeste, en vir die koggelmander.', en: 'The trough. Full of water for the cattle, and for the koggelmander.' } },
  { x: 685, y: 480, r: 45, text: { af: '’n Garingboom. Skerp punte: moenie agteruit staan en kyk nie.', en: 'An agave. Sharp points: don’t step back without looking.' } },
  { x: 75, y: 290, r: 85, text: { af: 'Die ou boom by die heining. Die skape lê middae in sy skadu.', en: 'The old tree by the fence. The sheep lie in its shade in the afternoons.' } },
  { x: 215, y: 355, r: 50, text: { af: 'Die heining, tot waar ’n mens kan sien. Ek het elke paal self ingeslaan.', en: 'The fence, as far as you can see. I hammered in every post myself.' } },
  { x: 120, y: 660, r: 130, text: { af: 'Laventel. Betty se trots — die bye is mal daaroor.', en: 'Lavender. Betty’s pride — the bees love it.' } },
  { x: 285, y: 655, r: 65, text: { af: 'Laventel. Betty se trots — die bye is mal daaroor.', en: 'Lavender. Betty’s pride — the bees love it.' } },
  { x: 150, y: 1090, r: 170, text: { af: 'As die wind reg waai, ruik die hele werf na laventel.', en: 'When the wind is right, the whole yard smells of lavender.' } },
  { x: 595, y: 810, r: 80, text: { af: 'Die bye hier maak die beste heuning.', en: 'The bees here make the best honey.' } },
  { x: 440, y: 970, r: 120, text: { af: '’n Lekker warm klip. As ek ’n koggelmander was, het ek ook hier gesit.', en: 'A nice warm rock. If I were a koggelmander, I’d sit here too.' } },
  { x: 300, y: 450, r: 130, text: { af: 'Die plaaspad, reguit huis toe. Wel, amper reguit.', en: 'The farm road, straight home. Well, almost straight.' } },
  { x: 360, y: 215, r: 130, text: { af: 'Die Karoo-koppies. Geen wolkie in sig nie.', en: 'The Karoo hills. Not a cloud in sight.' } },
];

export default class LavenderScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Lavender' });
  }

  preload() {
    this.load.image(KEY, `${import.meta.env.BASE_URL}assets/laventel.jpg?v=${__BUILD_ID__}`);
  }

  // data: { place, at }, where he stood; and after a resize `again`, with
  // the lines (`left`) still to say
  create(data) {
    this.back = { place: data.place, at: data.at };
    this.left = data.left ?? [...(seenKoggelmander() ? AGAIN : FIRST)];
    this.leaving = false;
    this.add.image(0, 0, KEY).setOrigin(0).setDisplaySize(MW, MH);
    const { width: W, height: H } = this.scale;
    const z = Math.max(W / MW, H / MH);
    const cam = this.cameras.main;
    cam.setZoom(z).centerOn(MW / 2, MH / 2);
    if (!data.again) {
      cam.fadeIn(FADE_MS);
      this.game.events.emit('location', { name: { af: 'By die laventel', en: 'At the lavender' } });
    }

    // "Terug": a button at the top right, in page px
    // (the camera's worldView isn't worked out until it first draws)
    const right = MW / 2 + W / z / 2;
    const top = MH / 2 - H / z / 2;
    this.outButton = this.add.text(right - 12 * UI / z, top + 14 * UI / z, `⬅ ${t({ af: 'Terug', en: 'Back' })}`, {
      fontFamily: FONT, fontStyle: 'bold', fontSize: `${16 * UI}px`, color: '#2e1d0c',
      backgroundColor: '#f8e8b8', padding: { x: 10 * UI, y: 7 * UI },
    }).setScale(1 / z).setOrigin(1, 0).setDepth(1e5 + 2);

    // a moment to take it in, then he sees it
    this.ready = false;
    this.time.delayedCall(data.again ? 0 : 900, () => {
      this.ready = true;
      this.remark();
    });

    this.input.on('pointerdown', ({ worldX: x, worldY: y }) => {
      if (this.leaving) return;
      if (this.outButton.getBounds().contains(x, y)) {
        this.goBack();
        return;
      }
      if (!this.ready || this.next()) return;
      const thing = THINGS.find(o => Math.hypot(o.x - x, o.y - y) <= o.r);
      if (thing) think(this, thing.at ?? { x: thing.x, y: thing.y }, thing.text);
    });
    this.input.keyboard.on('keydown', (e) => {
      if (this.leaving) return;
      if (e.key === 'Escape') this.goBack();
      else if (e.key === ' ' || e.key === 'Enter') this.next();
    });

    const refit = () => this.scene.restart({ ...this.back, left: this.left, again: true });
    this.scale.on('resize', refit);
    this.events.once('shutdown', () => this.scale.off('resize', refit));
  }

  // What he has to say about the koggelmander, a line at a time (each off
  // `left` once it's been read).
  remark() {
    if (this.left.length) think(this, LIZARD, this.left[0]);
  }

  // A tap while he's saying something: on to his next line, if any. Returns
  // whether there was anything to move along.
  next() {
    if (!this.thought) return false;
    this.thought.destroy();
    if (this.left.length) {
      this.left.shift();
      if (this.left.length) this.remark();
      else setSeenKoggelmander();
    }
    return true;
  }

  goBack() {
    this.leaving = true;
    this.thought?.destroy();
    this.cameras.main.fadeOut(FADE_MS);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Pietman', this.back));
  }
}
