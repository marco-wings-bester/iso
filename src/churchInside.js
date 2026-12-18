import { think } from './bubble.js';

// Inside the village church (ROOMS.church): the altar's candles flicker,
// coloured light lies on the floor from the windows. Johan can sit a while
// in a pew, look at the altar, the windows and the pulpit, and light a
// candle at the rack by the door (one more each time, till they're all lit).

export function setUpChurch(scene) {
  const { room } = scene;
  room.candles.forEach(({ x, y }) => {
    const f = scene.add.rectangle(x, y, 1, 2, 0xffd060).setOrigin(0).setDepth(200);
    scene.tweens.add({ targets: f, alpha: 0.55, scaleY: 0.6, duration: 180 + Math.random() * 160, yoyo: true, repeat: -1 });
  });
  scene.litCandles = 0;
}

export function atAltar(scene) {
  scene.player.face('up');
  scene.think({ af: 'Die altaar. Dis so stil en vreedsaam hier binne.', en: "The altar. It's so quiet and peaceful in here." });
}

export function atGlass(scene) {
  scene.player.face('up');
  scene.think({ af: 'Kyk hoe skyn die son deur die gekleurde glas. Pragtig.', en: 'Look how the sun shines through the coloured glass. Beautiful.' });
}

export function atPulpit(scene) {
  scene.player.face('left');
  scene.think({ af: 'Die preekstoel. Hier preek die dominee op ’n Sondag.', en: 'The pulpit. The minister preaches from here on a Sunday.' });
}

// A pew: he sits a moment, facing the altar (till a tap gets him up).
export function atPews(scene) {
  const { player, room } = scene;
  const seat = room.seats.reduce((a, b) => (Math.hypot(b.x - player.x, b.y - player.y) < Math.hypot(a.x - player.x, a.y - player.y) ? b : a));
  const { stand } = room.spots.pews;
  Object.assign(player, { x: seat.x, y: seat.y });
  player.sprite.setPosition(seat.x, seat.y).setDepth(seat.y + 12);
  player.act('player-px-sit-up', () => {
    Object.assign(player, { x: stand.x, y: stand.y });
    player.sprite.setPosition(stand.x, stand.y).setDepth(stand.y);
    player.face('down');
  });
  scene.think({ af: 'Kom ek sit ’n rukkie en dink.', en: 'Let me sit a while and think.' });
}

// The candle rack: one more lit.
export function atVotives(scene) {
  scene.player.face('right');
  const { votive } = scene.room;
  if (scene.litCandles >= 5) {
    scene.think({ af: 'Al die kersies brand.', en: 'All the candles are lit.' });
    return;
  }
  const x = votive.x + scene.litCandles * 4;
  const f = scene.add.rectangle(x, votive.y - 1, 1, 2, 0xffd060).setOrigin(0).setDepth(300);
  scene.tweens.add({ targets: f, alpha: 0.6, scaleY: 0.6, duration: 200 + Math.random() * 150, yoyo: true, repeat: -1 });
  scene.litCandles++;
  think(scene, scene.player.sprite, scene.litCandles === 1
    ? { af: 'Ek steek ’n kersie op.', en: 'I light a candle.' }
    : { af: 'Nog ’n kersie.', en: 'Another candle.' });
}
