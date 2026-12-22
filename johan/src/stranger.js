import { FRAME_H, FEET_Y } from './constants.js';
import { hasFlag, setFlag } from './state.js';
import { today, TUESDAY } from './days.js';
import { think } from './bubble.js';
import { walkSprite } from './bob.js';
import { steffiCasual } from './steffi.js';

// Tuesday, the first time Johan comes down to the crossroads (RoadScene): a
// red-haired woman he's never seen, a pan under her arm, walks up from the
// beach and off down the path to the river ('sawSteffi'). He wonders who she
// is. (On Saturday he finds out: Steffi, src/steffi.js.)

const FROM = { x: 112, y: 878 };
const TO = { x: 40, y: 1424 };
const NEAR = 540; // how far down the road he's got when she comes by

export function strangerPasses(scene) {
  if (today() !== TUESDAY || hasFlag('sawSteffi')) return;
  const watch = scene.time.addEvent({
    delay: 150, loop: true,
    callback: () => {
      if (scene.player.y < NEAR || scene.leaving) return;
      watch.remove();
      pass(scene);
    },
  });
}

function pass(scene) {
  setFlag('sawSteffi');
  const k = scene.map.scale;
  const key = steffiCasual(scene);
  const her = scene.add.sprite(FROM.x, FROM.y, key).setOrigin(0.5, FEET_Y / FRAME_H).setScale(k).setDepth(FROM.y).setAlpha(0);
  scene.tweens.add({ targets: her, alpha: 1, duration: 400 });
  scene.stranger = her; // (for the playthrough, test/)
  // the pan under her arm
  const pan = scene.add.graphics();
  pan.fillStyle(0x2e1d0c).fillEllipse(0, 0, 17, 20).fillStyle(0x8a8e98).fillEllipse(0, 0, 12, 15);
  const carry = () => pan.setPosition(her.x + (her.facing === 'left' ? 5 : -5) * k, her.y - 17 * k).setDepth(her.depth + 0.5).setAlpha(her.alpha);
  carry();
  scene.events.on('update', carry);
  const off = () => { scene.events.off('update', carry); pan.destroy(); };
  scene.events.once('shutdown', off);
  walkSprite(scene, her, key, scene.map.grid.findRoute(FROM.x, FROM.y, TO.x, TO.y), 78, () => {
    scene.tweens.add({ targets: her, alpha: 0, duration: 400, onComplete: () => { off(); her.destroy(); } });
  });
  scene.time.delayedCall(1300, () => {
    if (!scene.sys.isActive() || scene.leaving || scene.busy || scene.thought) return;
    think(scene, scene.player.sprite, { af: 'Wie sou dít wees? Rooi hare, en ’n pan onder die arm… Ek het haar nog nooit hier gesien nie.', en: "Now who could that be? Red hair, and a pan under her arm… I've never seen her here before." });
  });
}
