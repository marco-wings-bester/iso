import Phaser from 'phaser';
import PietmanScene from './PietmanScene.js';
import InsideScene from './InsideScene.js';
import BakkieScene from './BakkieScene.js';
import LavenderScene from './LavenderScene.js';
import UIScene from './UIScene.js';
import { setupMenu } from './menu.js';
import { watchForUpdates } from './updates.js';
import { UI } from './screen.js';

// Boer Pietman: a game of its own (its own page, install, save and offline
// copy), on the same site as Boer Johan, under pietman/.
//
// Drawn at the screen's own resolution, so text and pictures are sharp on a
// phone: the canvas is UI times the page's size, shown at the page's size
// (src/screen.js), and kept so when the window changes size.
const pageSize = () => [Math.round(window.innerWidth * UI), Math.round(window.innerHeight * UI)];
const [startW, startH] = pageSize();
const game = new Phaser.Game({
  type: Phaser.AUTO,
  backgroundColor: '#c89a5a',
  scale: {
    mode: Phaser.Scale.NONE,
    width: startW,
    height: startH,
    zoom: 1 / UI,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: { pixelArt: false, antialias: true },
  scene: [PietmanScene, InsideScene, BakkieScene, LavenderScene, UIScene],
});
window.addEventListener('resize', () => {
  const [w, h] = pageSize();
  if (w !== game.scale.width || h !== game.scale.height) game.scale.resize(w, h);
});

// Hide the loading message from index.html once the farm is up.
game.events.once('ready', () => {
  window.farmWalkStarted = true;
  document.getElementById('boot')?.remove();
  try { sessionStorage.removeItem('boer-pietman-recovered'); } catch (e) { /* private mode */ }
});

const menu = setupMenu();
// opened in a browser: how to install it, and where the menu is
game.events.once('ready', () => menu.welcome());
watchForUpdates();

// Register the service worker so the game can be installed and played offline.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' });
  });
}
