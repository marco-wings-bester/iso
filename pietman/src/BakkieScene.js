import Phaser from 'phaser';
import { UI } from './screen.js';
import { think, FONT } from './bubble.js';
import { save, wearingShades, setShades } from './save.js';

// In the bakkie: Pietman climbs in at the driver's door (by the farm gate)
// and this is what he sees from behind the wheel, a painted picture
// (public/assets/bakkie.jpg, 720×1280) covering the screen like the farm
// places. Tap anything in the cab to look at it; "Klim uit" (or the door)
// is back out by the gate.

const FADE_MS = 250;
const PICTURE = 'bakkie';
// where he stands when he climbs out (gate picture px, by the driver's door)
export const BAKKIE_DOOR = { x: 250, y: 400 };

// what's in the cab, in picture px; the first that a tap lands on
const THINGS = [
  { x: 214, y: 973, r: 34, text: { af: 'Die koffiefles. Betty maak hom elke oggend vol. Sterk en soet, soos dit moet.', en: 'The coffee flask. Betty fills it every morning. Strong and sweet, as it should be.' } },
  { x: 96, y: 945, r: 55, text: { af: 'Eiers vir die dorp. Ek moet stadig ry oor die sinkplaat, anders is dit roereier.', en: 'Eggs for town. I must drive slowly over the corrugations, or it’s scrambled eggs.' } },
  { x: 180, y: 900, r: 40, text: { af: 'Die plaaskaart op die knipbord. Elke kamp, elke drinkbak, elke hek.', en: 'The farm map on the clipboard. Every camp, every trough, every gate.' } },
  { x: 173, y: 506, r: 50, text: { af: 'My ou pet. Hy het al meer son gesien as ek.', en: 'My old cap. It has seen more sun than I have.' } },
  { x: 378, y: 525, r: 36, text: { af: 'My notaboekie: diesel, lekke, en wat ek nie moet vergeet nie. Ek vergeet in elk geval.', en: 'My notebook: diesel, leaks, and what not to forget. I forget anyway.' } },
  { x: 352, y: 243, r: 60, text: { af: 'In die truspieëltjie: net stof en die pad terug huis toe.', en: 'In the rear-view mirror: just dust and the road back home.' } },
  { x: 250, y: 614, r: 32, text: { af: 'Die tweerigtingradio. “Pietman hier, oor.” Net die bure luister.', en: 'The two-way radio. “Pietman here, over.” Only the neighbours listen.' } },
  { x: 362, y: 680, r: 50, text: { af: 'Die kassetspeler. Daar sit nog altyd ’n Bles Bridges-kasset in.', en: 'The tape deck. There’s still a Bles Bridges tape in it.' } },
  { x: 643, y: 736, r: 26, text: { af: 'Die sleutels sit in. Hy vat met die eerste draai. Hilux, dis hom.', en: 'The keys are in. It starts first turn. Hilux, that’s the one.' } },
  { x: 576, y: 570, r: 42, text: { af: 'Driehonderdduisend kilometer op die klok, en hy loop nog soos ’n horlosie.', en: 'Three hundred thousand kilometres on the clock, and it still runs like a watch.' } },
  { x: 570, y: 660, r: 75, text: { af: 'Die stuurwiel. Toet-toet! Die skape kyk nie eens op nie.', en: 'The steering wheel. Toot-toot! The sheep don’t even look up.' } },
  { x: 390, y: 845, r: 24, text: { af: 'Die vierwielaandrywing. Vir die rivierlaagte as dit gereën het.', en: 'The four-wheel drive. For the river crossing after rain.' } },
  { x: 330, y: 900, r: 48, text: { af: 'Die ratstok. Vyf vorentoe en een agtertoe — meer het ’n boer nie nodig nie.', en: 'The gear stick. Five forward and one reverse — a farmer needs no more.' } },
  { x: 301, y: 1011, r: 30, text: { af: 'Die handrem. Hy hou, solank jy hom styf trek.', en: 'The handbrake. It holds, as long as you pull it tight.' } },
  { x: 576, y: 832, r: 45, text: { af: 'Die pedale, en ’n bietjie modder van die laaste reën.', en: 'The pedals, and a bit of mud from the last rain.' } },
  { x: 186, y: 640, r: 45, text: { af: 'Die paneelkissie. Pleisters, ’n flits, en kwitansies van 1998.', en: 'The glovebox. Plasters, a torch, and receipts from 1998.' } },
  { x: 378, y: 400, r: 45, text: { af: 'Die plaashek, reg voor. Iemand moet uitklim en hom oopmaak. Dis altyd ek.', en: 'The farm gate, straight ahead. Someone has to get out and open it. It’s always me.' } },
  { x: 360, y: 330, r: 330, text: { af: 'Deur die voorruit: die koppies, die doringbome en die plaaspad. Mooiste uitsig in die land.', en: 'Through the windscreen: the hills, the thorn trees and the farm road. The best view in the land.' } },
  { x: 540, y: 1150, r: 110, text: { af: 'My sitplek. Hy het die vorm van my aangeneem.', en: 'My seat. It has taken on my shape.' } },
];
// his sunglasses, on the dashboard until he puts them on (then that bit of
// the dashboard is painted over: SHADES.patch)
const SHADES = {
  x: 277, y: 520, r: 36,
  patch: { x: 236, y: 498, w: 82, h: 45, from: 318, every: 8 },
  on: { af: 'Sonbril op! Nou lyk ek soos ’n regte Karoo-boer. Teen dié son help niks anders nie.', en: 'Sunglasses on! Now I look like a real Karoo farmer. Nothing else helps against this sun.' },
  off: { af: 'Sonbril af, terug op die paneelbord. Hy lê altyd hier.', en: 'Sunglasses off, back on the dashboard. That’s where they always live.' },
};

// the passenger door, on the left: out (round to his own door)
const DOOR = { x: 30, y: 1060, r: 70 };


// The dashboard where his sunglasses lie, without them: each column copied
// from the bare dashboard just to their right, eased into what's below.
function dashWithout(scene, src) {
  const key = 'pietman-bakkie-bare';
  if (scene.textures.exists(key)) return key;
  const { x, y, w, h, from, every } = SHADES.patch;
  const tex = scene.textures.createCanvas(key, w, h);
  const ctx = tex.getContext();
  const read = document.createElement('canvas');
  read.width = w + every + 2;
  read.height = h + 1;
  const rc = read.getContext('2d', { willReadFrequently: true });
  rc.drawImage(src, x, y, read.width, read.height, 0, 0, read.width, read.height);
  const px = rc.getImageData(0, 0, read.width, read.height).data;
  const at = (cx, cy) => (cy * read.width + cx) * 4;
  const out = ctx.createImageData(w, h);
  const fade = 6; // rows eased into the dashboard below
  for (let cx = 0; cx < w; cx++) {
    const sx = from - x + (cx % every);
    for (let cy = 0; cy < h; cy++) {
      const t = Math.max(0, (cy - (h - fade)) / fade);
      const a = at(sx, cy);
      const b = at(cx, h); // the row just below
      const o = (cy * w + cx) * 4;
      for (let k = 0; k < 3; k++) out.data[o + k] = Math.round(px[a + k] * (1 - t) + px[b + k] * t);
      out.data[o + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  tex.refresh();
  return key;
}

export default class BakkieScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Bakkie' });
  }

  preload() {
    const v = `?v=${__BUILD_ID__}`;
    this.load.image(`pietman-${PICTURE}`, `${import.meta.env.BASE_URL}assets/${PICTURE}.jpg${v}`);
  }

  create(data = {}) {
    save({ place: 'bakkie' });
    const key = `pietman-${PICTURE}`;
    const src = this.textures.get(key).getSourceImage();
    const MW = src.width;
    const MH = src.height;
    this.add.image(0, 0, key).setOrigin(0);
    this.bare = this.add.image(SHADES.patch.x, SHADES.patch.y, dashWithout(this, src)).setOrigin(0).setVisible(wearingShades());
    const { width: W, height: H } = this.scale;
    const z = Math.max(W / MW, H / MH);
    const cam = this.cameras.main;
    cam.setZoom(z).centerOn(MW / 2, MH / 2);
    if (!data.again) cam.fadeIn(FADE_MS);
    this.leaving = false;
    if (!data.again) this.game.events.emit('location', { name: { af: 'In die bakkie', en: 'In the bakkie' } });

    // "Klim uit": a button at the top right, in page px
    // (the camera's worldView isn't worked out until it first draws)
    const right = MW / 2 + W / z / 2;
    const top = MH / 2 - H / z / 2;
    const out = this.add.text(0, 0, '⬅ Klim uit', {
      fontFamily: FONT, fontStyle: 'bold', fontSize: `${16 * UI}px`, color: '#2e1d0c',
      backgroundColor: '#f8e8b8', padding: { x: 10 * UI, y: 7 * UI },
    }).setScale(1 / z).setOrigin(1, 0).setDepth(1e5 + 2);
    out.setPosition(right - 12 * UI / z, top + 14 * UI / z);
    this.outButton = out;

    this.input.on('pointerdown', (p) => {
      const { worldX: x, worldY: y } = p;
      if (this.leaving) return;
      const b = out.getBounds();
      if (b.contains(x, y)) {
        this.climbOut();
        return;
      }
      if (this.thought) {
        this.thought.destroy();
        return;
      }
      if (Math.hypot(DOOR.x - x, DOOR.y - y) <= DOOR.r) {
        this.climbOut();
        return;
      }
      if (Math.hypot(SHADES.x - x, SHADES.y - y) <= SHADES.r) {
        const on = !wearingShades();
        setShades(on);
        this.bare.setVisible(on);
        think(this, { x: SHADES.x, y: SHADES.y }, on ? SHADES.on : SHADES.off);
        return;
      }
      const thing = THINGS.find(o => Math.hypot(o.x - x, o.y - y) <= o.r);
      if (thing) think(this, { x: thing.x, y: thing.y }, thing.text);
    });
    this.input.keyboard.on('keydown', (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && this.thought) this.thought.destroy();
      else if (e.key === 'Escape') this.climbOut();
    });

    const refit = () => this.scene.restart({ again: true });
    this.scale.on('resize', refit);
    this.events.once('shutdown', () => this.scale.off('resize', refit));
  }

  climbOut() {
    if (this.leaving) return;
    this.leaving = true;
    this.thought?.destroy();
    this.cameras.main.fadeOut(FADE_MS);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Pietman', { place: 'gate', at: BAKKIE_DOOR, named: true }));
  }
}
