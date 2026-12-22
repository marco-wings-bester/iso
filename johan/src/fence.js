import { FRAME_H, FEET_Y, ART_PX } from './constants.js';
import { hasFlag, setFlag } from './state.js';
import { today, THURSDAY } from './days.js';
import { converse } from './dialog.js';
import { think } from './bubble.js';
import { line } from './hints.js';
import { createBob, createSarah } from './CharacterSprite.js';
import { isEvening } from './evening.js';

// Pieter and Wiesie's fence at the crossroads (RoadScene), with the gap in
// it that the jackal gets through. On Thursday, before Derik's braai, Pieter's
// mending it at last, Wiesie standing over him: she knows where he was on
// Tuesday, if Johan owned up ('toldSarah', src/sarah.js), or has her
// suspicions. His hammer's broken: would Johan lend him his ('fenceAsked')?
// With the one from his tool shed ('hammer') Johan holds the pole while
// Pieter hammers it in, and the gap's closed ('fenceFixed'), for good. (He
// can leave them to it: then the gap's still there at the end of the week,
// and Wiesie has something to say about it, src/party.js.)

const PIETER = { x: 246, y: 786 }; // by the gap
const WIESIE = { x: 296, y: 778 };
const BY_THEM = { x: 336, y: 800 };
// The gap in the picture: where the rails on either side of it would meet
// the posts, the top one (the other's RAIL lower).
const GAP = [{ x: 221, y: 757 }, { x: 270, y: 732 }];
const RAIL = 12;

// The two rails that close it (`n` of them so far, the lower one first).
function rails(scene, n = 2) {
  const [a, b] = GAP;
  const g = scene.add.graphics().setDepth(b.y + RAIL);
  [RAIL, 0].slice(0, n).forEach((down) => {
    const line = (w, colour, dy) => g.lineStyle(w, colour).lineBetween(a.x, a.y + down + dy, b.x, b.y + down + dy);
    line(8.5, 0x33200a, 0);
    line(5.8, 0x6e4430, 0.3);
    line(3, 0x8a5c42, -0.8);
    line(1.2, 0xa87c58, -1.8);
  });
  return g;
}

export function placeFence(scene) {
  scene.fence = null;
  if (hasFlag('fenceFixed')) scene.rails = rails(scene);
  if (today() !== THURSDAY || isEvening()) return;
  createBob(scene);
  createSarah(scene, true);
  const k = scene.map.scale;
  const stand = (key, at, dir) => scene.add.sprite(at.x, at.y, key).setOrigin(0.5, FEET_Y / FRAME_H).setScale(k).setDepth(at.y).play(`${key}-idle-${dir}`);
  scene.fence = { pieter: stand('bob', PIETER, 'up'), wiesie: stand('sarah', WIESIE, 'left') };
  // he looks at it this way and that; she watches
  scene.time.addEvent({
    delay: 2200, loop: true,
    callback: () => { if (!scene.busy && !hasFlag('fenceFixed')) scene.fence.pieter.play(`bob-idle-${['up', 'left', 'up', 'right'][Math.floor(Math.random() * 4)]}`); },
  });
  // the first time past them, he calls Johan over
  if (hasFlag('fenceCalled') || hasFlag('fenceFixed')) return;
  scene.time.delayedCall(1600, async () => {
    if (scene.busy || scene.thought || scene.leaving || !scene.sys.isActive()) return;
    setFlag('fenceCalled');
    await scene.talk(() => converse(scene, cast(scene), [['pieter', { af: 'Johan! Het jy ’n oomblik vir ’n ou vriend?', en: 'Jones! Have you got a moment for an old friend?' }]]));
  });
}

function cast(scene) {
  return {
    jones: { get sprite() { return scene.player.sprite; }, name: { af: 'Johan', en: 'Jones' }, color: '#b8402e' },
    pieter: { sprite: scene.fence.pieter, name: { af: 'Pieter', en: 'Bob' }, color: '#447a34' },
    wiesie: { sprite: scene.fence.wiesie, name: { af: 'Wiesie', en: 'Louise' }, color: '#b0408a' },
  };
}

// Tapping either of them (or the gap): over to them, and a word.
export function atFence(scene, x, y) {
  if (!scene.fence) return false;
  const { pieter, wiesie } = scene.fence;
  const gap = x > 205 && x < 285 && y > 710 && y < 790;
  if (!gap && ![pieter, wiesie].some(s => s.getBounds().contains(x, y))) return false;
  scene.player.walkTo(BY_THEM.x, BY_THEM.y, () => scene.talk(() => chat(scene)));
  return true;
}

async function chat(scene) {
  const { pieter, wiesie } = scene.fence;
  const { player } = scene;
  const talk = steps => converse(scene, cast(scene), steps);
  player.face('left');
  pieter.play('bob-idle-right');
  wiesie.play('sarah-idle-right');
  if (hasFlag('fenceFixed')) {
    await talk([['pieter', { af: 'Kyk net hoe staan hy! Geniet die braai, Johan.', en: 'Just look at it stand! Enjoy the braai, Jones.' }]]);
    return;
  }
  if (!hasFlag('fenceAsked')) {
    await talk([
      ...(hasFlag('toldSarah') ? [
        ['wiesie', { af: 'Môre, Johan! Ek staan vandag hier tot daai heining heel is. En daar is nie ’n kis in sig nie.', en: "Morning, Jones! I'm standing right here today till that fence is mended. And there isn't a chest in sight." }],
        ['pieter', { af: 'Ek hét gesê ek’s jammer, skat…', en: "I said I was sorry, dear…" }],
      ] : [
        ['wiesie', { af: 'Môre, Johan! Weet jy, Dinsdag was hy die hele dag weg… en toe kom hy huis toe en ruik na appeltert.', en: 'Morning, Jones! You know, on Tuesday he was gone all day… and then he came home smelling of apple pie.' }],
        ['jones', { af: 'O? Snaaks…', en: 'Oh? How strange…' }],
        ['pieter', { af: 'Ahem! Die heining, Johan. Kom ons praat oor die heining.', en: "Ahem! The fence, Jones. Let's talk about the fence." }],
      ]),
      ['pieter', { af: 'Dis hier waar daai jakkals deurkom. Maar my hamer se steel het nou net gebreek. Kan ek joune leen?', en: "This is where that fox gets through. But my hammer's handle just broke. Could I borrow yours?" }],
      ['jones', { af: 'Seker, Pieter. As ek hom kry, bring ek hom.', en: "Sure, Bob. If I find it, I'll bring it." }],
      () => setFlag('fenceAsked'),
    ]);
    const hint = !hasFlag('hammer') && line('fenceHammer');
    if (hint) await think(scene, player.sprite, hint);
    return;
  }
  if (!hasFlag('hammer')) {
    await talk([['pieter', { af: 'Nog geen hamer nie? Toe maar, ek hou solank die paal vas.', en: "No hammer yet? Never mind, I'll hold the pole meanwhile." }]]);
    return;
  }
  await talk([
    ['jones', { af: 'Hier’s hy! Ek hou vas, jy slaan.', en: "Here it is! I'll hold, you hit." }],
    ['pieter', { af: 'Net nie andersom nie!', en: 'Just not the other way round!' }],
  ]);
  await mend(scene);
  setFlag('fenceFixed');
  pieter.play('bob-idle-right');
  await talk([
    ['pieter', { af: 'So! Nou kan daai jakkals maar probeer.', en: 'There! Now just let that fox try.' }],
    ['wiesie', hasFlag('toldSarah')
      ? { af: 'Baie dankie, Johan. Jy is ’n eerlike man, én ’n handige een.', en: "Thank you so much, Jones. You're an honest man, and a handy one." }
      : { af: 'Baie dankie, Johan. Nou moet ek net nog uitvind wie se tert so lekker geruik het…', en: 'Thank you so much, Jones. Now I just need to find out whose pie smelled so good…' }],
  ]);
}

// Johan over to the pole to hold it, Pieter hammering: a rail goes up, then
// the other, splinters flying.
async function mend(scene) {
  const { player } = scene;
  const { pieter } = scene.fence;
  const wait = ms => new Promise(r => scene.time.delayedCall(ms, r));
  await new Promise(r => player.follow([{ x: 280, y: 790 }], r));
  player.face('left');
  pieter.play('bob-idle-left');
  const u = scene.map.scale * ART_PX;
  const h = scene.add.graphics().setDepth(PIETER.y + 1);
  h.fillStyle(0x2e1d0c).fillRect(-1.5 * u, -9 * u, 3 * u, 10 * u).fillRect(-4 * u, -12 * u, 8 * u, 4 * u);
  h.fillStyle(0xa86a3c).fillRect(-0.5 * u, -8 * u, u, 8 * u).fillStyle(0xa0a8b4).fillRect(-3 * u, -11 * u, 6 * u, 2 * u);
  h.setPosition(PIETER.x - 5 * u, PIETER.y - 9 * u);
  for (let n = 1; n <= 2; n++) {
    for (let i = 0; i < 4; i++) {
      await new Promise(r => scene.tweens.add({ targets: h, angle: { from: 30, to: -60 }, duration: 160, yoyo: true, ease: 'Quad.easeIn', onYoyo: () => chips(scene), onComplete: r }));
      await wait(90);
    }
    scene.rails?.destroy();
    scene.rails = rails(scene, n);
  }
  h.destroy();
  await wait(300);
  await new Promise(r => player.follow([{ ...BY_THEM }], r));
  player.face('left');
}

function chips(scene) {
  for (let i = 0; i < 4; i++) {
    const c = scene.add.rectangle(228, 748, 4, 3, i % 2 ? 0xc8a070 : 0x7a4430).setDepth(1e4);
    scene.tweens.add({ targets: c, x: c.x + (Math.random() - 0.5) * 40, y: c.y - 8 - Math.random() * 18, alpha: 0, duration: 380, onComplete: () => c.destroy() });
  }
}
