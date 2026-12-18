import MapScene from './MapScene.js';
import { oldtownGrid } from './WalkGrid.js';
import { asset } from './asset.js';
import { isEvening } from './evening.js';
import { lampLight } from './nightLights.js';

// The old part of town (assets/oldtown.jpg), down the lane past the
// churchyard from the church (ChurchScene). The same provincial town and
// the same era, but drawn in far more detail than the other places: a true
// isometric view, rendered in Blender at full resolution
// (scripts/render-oldtown.py): brick townhouses (red, rose and yellow) with
// stone quoins, sills and cornices, shutters and geraniums, iron balconies,
// shops with striped awnings, tiled and slate roofs with dormers and
// chimneys, round a cobbled square with a fountain, plane trees and a cafe
// terrace; and nearest us a park with a bandstand. Boer Johan comes in by
// the street off the right, lower down, which is the way back to the church. In
// the evening its lamps are lit.

const HERE = { af: 'Die ou dorp', en: 'The old town' };
// The lamps: their lanterns, and how far below them their posts' feet are.
const LAMPS = [
  { x: 705, y: 883 }, { x: 130, y: 1212 }, { x: 1280, y: 1212 }, { x: 220, y: 779 }, { x: 1190, y: 779 },
  { x: 705, y: 1843 },
];
const LAMP_H = 127;

export default class OldTownScene extends MapScene {
  constructor() {
    super({ key: 'OldTown' });
    this.map = {
      key: 'oldtown', file: asset('oldtown.jpg'), w: 1410, h: 2550, grid: oldtownGrid,
      scale: 1.25, // as big as its doors and windows want
      home: { x: 874, y: 1437 }, // on the square
    };
    this.exits = {
      church: { side: 'right', near: 1736, to: 'Church', data: { from: 'oldtown' } },
    };
  }

  // `at`: where he is, when redrawn for a new screen size.
  create({ at } = {}) {
    this.place(at, at ? null : 'church');
    if (isEvening()) LAMPS.forEach(head => lampLight(this, head, { x: head.x, y: head.y + LAMP_H }, 0.8));
    if (!at) this.game.events.emit('location', { name: HERE });
  }

  update(_time, delta) {
    if (this.leaving) return;
    this.move(delta);
    this.edges();
  }
}
