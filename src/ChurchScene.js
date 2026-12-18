import MapScene from './MapScene.js';
import { churchGrid } from './WalkGrid.js';
import { asset } from './asset.js';
import { park } from './bike.js';
import { isEvening } from './evening.js';
import { lampLight } from './nightLights.js';

// The village church (assets/church.jpg: modelled and rendered in Blender,
// then made pixel art like the other pictures: scripts/render-church.py),
// down the road off the bottom right of the town: a stone church with its
// bell tower over the door and a slate spire, a cobbled square in front with
// an old stone cross, benches and lamps, and the churchyard. Boer Johan comes
// in by the path at the top left, which is the way back to the town; the
// lane off the bottom right, through the churchyard, goes on to the old part
// of town (OldTownScene). Tapping
// the church walks him to the foot of its steps and in (ROOMS.church). In the
// evening the square's lamps are lit.

const HERE = { af: 'Die kerk', en: 'The church' };
// The church in the picture (the tower and the nave), and the foot of its steps.
const CHURCH = [{ x: 600, y: 360, w: 300, h: 980 }, { x: 860, y: 640, w: 300, h: 640 }];
const STEPS = { x: 705, y: 1341 };
// The lamps on the square: their lanterns (their posts' feet are 116 below).
const LAMPS = [{ x: 299, y: 1283 }, { x: 984, y: 1264 }, { x: 490, y: 1533 }];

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
      oldtown: { side: 'bottom', near: 1128, to: 'OldTown', data: { from: 'church' } }, // (the lane past the churchyard)
    };
  }

  // `at`: where he is (redrawn for a new screen size, or out of the church);
  // `from`: the way he comes in (from the town, or up the lane from the old town).
  create({ at, from = 'town' } = {}) {
    this.place(at, at ? null : from);
    if (isEvening()) LAMPS.forEach(head => lampLight(this, head, { x: head.x, y: head.y + 116 }, this.map.scale / 1.5));
    if (!at) this.game.events.emit('location', { name: HERE });
  }

  // Tapping the church: to the foot of its steps, and in.
  tapThing(x, y) {
    if (!CHURCH.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)) return false;
    this.player.walkTo(STEPS.x, STEPS.y, () => this.enterChurch());
    return true;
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
