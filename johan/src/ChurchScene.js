import MapScene from './MapScene.js';
import { atGraveTogether } from './sunday.js';
import { churchGrid } from './WalkGrid.js';
import { asset } from './asset.js';
import { park } from './bike.js';
import { isEvening, dusk } from './evening.js';
import { isRaining } from './weather.js';
import { lampLight } from './nightLights.js';
import { pigeonFlock } from './townLife.js';

// The village church (assets/church.jpg: modelled and rendered in Blender,
// then made pixel art like the other pictures: scripts/render-church.py),
// down the road off the bottom right of the town: a stone church with its
// bell tower over the door and a slate spire, a cobbled square in front with
// an old stone cross, benches and lamps, and the churchyard. Boer Johan comes
// in by the path at the top left, which is the way back to the town; a lane
// leads down from the square to the churchyard's gate, and he can walk about
// among the graves, and see his oupa's (src/views/grave.js); and he walks on
// the grass. Pigeons peck about the square (they fly off as he comes near).
// Tapping
// the church walks him to the foot of its steps and in (ROOMS.church). In the
// evening the square's lamps are lit.

const HERE = { af: 'Die kerk', en: 'The church' };
// The church in the picture (the tower and the nave), and the foot of its steps.
const CHURCH = [{ x: 600, y: 360, w: 300, h: 980 }, { x: 860, y: 640, w: 300, h: 640 }];
const STEPS = { x: 705, y: 1341 };
// The lamps on the square: their lanterns (their posts' feet are 116 below).
const LAMPS = [{ x: 299, y: 1283 }, { x: 984, y: 1264 }, { x: 490, y: 1533 }];
// His oupa's grave in the churchyard (its headstone), and where he stands before it.
const OUPA = { x: 975, y: 1730, w: 72, h: 120 };
const BY_OUPA = { x: 1011, y: 1898 };
// Pigeons pecking about the square.
const PIGEONS = [{ x: 520, y: 1420 }, { x: 560, y: 1445 }, { x: 610, y: 1415 }, { x: 680, y: 1530 }, { x: 725, y: 1548 }, { x: 470, y: 1505 }];

export default class ChurchScene extends MapScene {
  constructor() {
    super({ key: 'Church' });
    this.map = {
      key: 'church', file: asset('church.jpg'), w: 1410, h: 2550, grid: churchGrid,
      scale: 1.8, // as big as the church's door wants
      home: { x: 600, y: 1440 }, // on the square
    };
    this.exits = {
      town: { side: 'top', near: 140, to: 'Town', data: { from: 'church' } },
    };
  }

  // `at`: where he is (redrawn for a new screen size, or out of the church).
  create({ at } = {}) {
    this.place(at, at ? null : 'town');
    if (!isEvening() && !isRaining()) pigeonFlock(this, PIGEONS, this.map.scale); // (off to roost, in the evening)
    if (isEvening()) this.lightLamps();
    if (!at) this.game.events.emit('location', { name: HERE });
  }

  // Sunday evening falls, over `ms`, as he and Steffi stand at the grave
  // (src/sunday.js), and the lamps on the square come on.
  nightfall(ms) {
    const dark = dusk(this, this.map.w, this.map.h).setAlpha(0);
    this.tweens.add({ targets: dark, alpha: 1, duration: ms, ease: 'Sine.easeInOut' });
    this.time.delayedCall(ms * 0.7, () => this.lightLamps());
  }

  lightLamps() {
    LAMPS.forEach(head => lampLight(this, head, { x: head.x, y: head.y + 116 }, this.map.scale / 1.5));
  }

  // Tapping the church: to the foot of its steps, and in.
  tapThing(x, y) {
    if (x >= OUPA.x && x < OUPA.x + OUPA.w && y >= OUPA.y && y < OUPA.y + OUPA.h) {
      this.player.walkTo(BY_OUPA.x, BY_OUPA.y, () => this.atOupa());
      return true;
    }
    if (!CHURCH.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)) return false;
    this.player.walkTo(STEPS.x, STEPS.y, () => this.enterChurch());
    return true;
  }

  // At his oupa's grave: a look at the headstone up close (ViewScene 'grave').
  atOupa() {
    this.player.face('up');
    this.leaving = true;
    const cam = this.cameras.main;
    cam.fadeOut(300);
    cam.once('camerafadeoutcomplete', () => {
      this.events.once('resume', () => {
        this.leaving = false;
        cam.fadeIn(300);
        this.time.delayedCall(400, () => atGraveTogether(this)); // Sunday, with Steffi (src/sunday.js)
      });
      this.scene.launch('View', { view: 'grave', from: 'Church' });
      this.scene.bringToTop('View'); // (over this place, faded out)
      this.scene.pause();
    });
  }

  enterChurch() {
    park(this, { x: STEPS.x - 70, y: STEPS.y + 10 });
    this.leaving = true;
    this.player.stop();
    this.player.face('up');
    const cam = this.cameras.main;
    cam.fadeOut(250);
    cam.once('camerafadeoutcomplete', () => this.scene.start('Interior', { building: 'church' }));
  }

  update(_time, delta) {
    if (this.leaving) return;
    this.move(delta);
    this.edges();
  }
}
