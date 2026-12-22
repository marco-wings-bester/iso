import { FRAME_H, FEET_Y } from './constants.js';
import { hasFlag, setFlag } from './state.js';
import { today, SUNDAY } from './days.js';
import { converse } from './dialog.js';
import { think } from './bubble.js';
import { createVillager, createBob, createSarah } from './CharacterSprite.js';
import { BEACH_VILLAGERS } from './villagers.js';
import { ABRAM } from './derikHouse.js';
import { SANNIE, SANNIE_LOOK, STEFFI } from './sunday.js';
import { steffiCasual, hearts } from './steffi.js';
import { jones, wait } from './doors.js';
import { bike, park, showParked, SPEED } from './bike.js';

// Sunday evening, the end of the week: a party at the fountain he fixed, on
// the town's square (TownScene). From his oupa's grave ('graveDone',
// src/sunday.js) Johan and Steffi follow the music, and there they all are:
// Derik, Abraham, Marinel with what's left of the milk tart, Pieter and
// Wiesie, and Lientjie splashing in the water at last, the guitar man playing
// (src/townEvening.js). Abraham knows now who found the town its water, all
// those years ago; Wiesie has a word about Tuesday (whether he owned up:
// 'toldSarah'; and whether her fence is mended: 'fenceFixed', src/fence.js);
// Johan and Steffi dance; and tomorrow he's going gold panning with her.
// Then he's tired ('sundayDone'), and off home to bed; the party goes on
// without him.

export const isParty = () => today() === SUNDAY && hasFlag('graveDone');

// Who stands where round the fountain, and which way they face. (The basin's
// water is in front of its middle pillar.)
const derik = BEACH_VILLAGERS.find(v => v.id === 'derik');
const lientjie = BEACH_VILLAGERS.find(v => v.id === 'lientjie');
const GUESTS = {
  abraham: { at: { x: 632, y: 1436 }, face: 'right', name: ABRAM.name, color: ABRAM.color, look: ABRAM.look },
  derik: { at: { x: 582, y: 1472 }, face: 'right', name: derik.name, color: '#3a6a98', look: derik.look },
  marinel: { at: { x: 912, y: 1424 }, face: 'left', ...SANNIE, look: SANNIE_LOOK },
  wiesie: { at: { x: 968, y: 1452 }, face: 'left', name: { af: 'Wiesie', en: 'Louise' }, color: '#b0408a', key: 'sarah' },
  pieter: { at: { x: 1022, y: 1470 }, face: 'left', name: { af: 'Pieter', en: 'Bob' }, color: '#447a34', key: 'bob' },
  lientjie: { at: { x: 738, y: 1406 }, face: 'down', name: lientjie.name, color: '#c04a7a', look: lientjie.look, small: true },
};
const JOHAN = { x: 748, y: 1500 };
const STEFFI_AT = { x: 806, y: 1504 };
const ABOVE_NIGHT = 5e4 + 2;

// Everyone in their places, the lanterns strung up over the square; and,
// coming in with Steffi the first time, what they've come for.
export function setUpParty(scene) {
  if (!isParty()) return;
  const k = scene.map.scale;
  createBob(scene);
  createSarah(scene, true);
  scene.guests = Object.fromEntries(Object.entries(GUESTS).map(([id, g]) => {
    const key = g.key ?? `party-${id}`;
    if (g.look) createVillager(scene, key, g.look);
    const sprite = scene.add.sprite(g.at.x, g.at.y, key).setOrigin(0.5, FEET_Y / FRAME_H).setScale(k * (g.small ? 0.76 : 1)).setDepth(g.at.y).play(`${key}-idle-${g.face}`);
    // to the music, each at their own time
    if (id !== 'lientjie') scene.tweens.add({ targets: sprite, y: g.at.y - 5, duration: 260, yoyo: true, repeat: -1, repeatDelay: 160 + Math.random() * 260, ease: 'Sine.easeOut' });
    return [id, { ...g, key, sprite }];
  }));
  splash(scene);
  warmLight(scene);
  lanterns(scene);
  milkTart(scene);
  if (hasFlag('sundayDone')) steffiDances(scene);
  else scene.time.delayedCall(500, () => welcome(scene));
}

// Lientjie, jumping about in the fountain.
function splash(scene) {
  const { sprite, at } = scene.guests.lientjie;
  const jump = () => scene.tweens.add({
    targets: sprite, y: at.y - 22, duration: 210, yoyo: true, ease: 'Quad.easeOut', repeatDelay: 700 + Math.random() * 500, repeat: -1,
    onRepeat: () => {
      sprite.play(`${scene.guests.lientjie.key}-idle-${['down', 'left', 'down', 'right'][Math.floor(Math.random() * 4)]}`);
      for (let i = 0; i < 9; i++) {
        const d = scene.add.circle(at.x + (Math.random() - 0.5) * 26, at.y - 4, 3 + Math.random() * 2, 0xd8f0ff, 0.95).setDepth(at.y + 2);
        scene.tweens.add({ targets: d, x: d.x + (Math.random() - 0.5) * 70, duration: 480 });
        scene.tweens.add({ targets: d, y: d.y - 24 - Math.random() * 22, duration: 230, yoyo: true, ease: 'Quad.easeOut', onComplete: () => d.destroy() });
      }
    },
  });
  jump();
}

// Two strings of little lanterns across the square, above the dark.
function lanterns(scene) {
  const strings = [[{ x: 567, y: 1205 }, { x: 848, y: 1120 }, 60], [{ x: 848, y: 1120 }, { x: 1180, y: 1320 }, 70]];
  const colours = [0xffd060, 0xff8a60, 0xa8e070, 0x80c8ff, 0xffa0c8];
  const wire = scene.add.graphics().setDepth(ABOVE_NIGHT);
  wire.lineStyle(3, 0x1a1420, 0.9);
  strings.forEach(([a, b, sag], s) => {
    const at = t => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * sag });
    for (let i = 0; i < 16; i++) wire.lineBetween(at(i / 16).x, at(i / 16).y, at((i + 1) / 16).x, at((i + 1) / 16).y);
    for (let i = 1; i < 8; i++) {
      const { x, y } = at(i / 8);
      const c = colours[(i + s * 2) % colours.length];
      const glow = scene.add.circle(x, y + 9, 20, c, 0.28).setDepth(ABOVE_NIGHT).setBlendMode('ADD');
      scene.add.ellipse(x, y + 9, 15, 18, 0x1a1420).setDepth(ABOVE_NIGHT);
      scene.add.ellipse(x, y + 9, 11, 14, c).setDepth(ABOVE_NIGHT + 1);
      scene.tweens.add({ targets: glow, scale: 1.25, alpha: 0.18, duration: 700 + Math.random() * 600, yoyo: true, repeat: -1 });
    }
  });
}

// All those lights together: the dark thins out over the square, and it's
// warm there, fading off towards the houses. (Painted small and stretched:
// the dark's all one colour, but for this.)
function warmLight(scene) {
  const S = 8;
  const { w, h } = scene.map;
  const paint = (key, fill) => {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const tex = scene.textures.createCanvas(key, Math.ceil(w / S), Math.ceil(h / S));
    fill(tex.getContext());
    tex.refresh();
    return scene.add.image(0, 0, key).setOrigin(0).setDisplaySize(w, h);
  };
  const pool = (ctx, colour, a) => {
    ctx.translate(780 / S, 1420 / S);
    ctx.scale(1, 0.62);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 560 / S);
    [[0, 1], [0.35, 0.92], [0.6, 0.6], [0.82, 0.2], [1, 0]].forEach(([at, f]) => g.addColorStop(at, `rgba(${colour},${a * f})`));
    ctx.fillStyle = g;
    ctx.fillRect(-w, -h, 2 * w, 2 * h);
  };
  scene.dark?.destroy();
  scene.dark = paint('party-dark', (ctx) => {
    ctx.fillStyle = 'rgba(11,10,36,0.62)';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-out';
    pool(ctx, '0,0,0', 0.78);
  }).setDepth(5e4);
  const glow = paint('party-glow', ctx => pool(ctx, '255,150,60', 0.2)).setDepth(5e4 + 0.5).setBlendMode('ADD');
  scene.tweens.add({ targets: glow, alpha: 0.8, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
}

// Marinel's milk tart, on the plate in her hands.
function milkTart(scene) {
  const { at } = scene.guests.marinel;
  const g = scene.add.graphics().setDepth(at.y + 1);
  g.fillStyle(0x2e1d0c).fillEllipse(0, 0, 44, 16).fillStyle(0xf8f4ec).fillEllipse(0, 0, 38, 11);
  g.fillStyle(0xc89850).fillEllipse(0, -3, 28, 9).fillStyle(0xf8e8b0).fillEllipse(0, -4, 23, 6);
  g.setPosition(at.x - 20, at.y - 34);
}

// Steffi, still dancing by the fountain, once he's said goodnight.
function steffiDances(scene) {
  const key = steffiCasual(scene);
  const { x, y } = STEFFI_AT;
  const s = scene.add.sprite(x, y, key).setOrigin(0.5, FEET_Y / FRAME_H).setScale(scene.map.scale).setDepth(y).play(`${key}-idle-right`);
  sway(scene, s, key);
}

function sway(scene, sprite, key) {
  const dirs = ['right', 'down', 'left', 'down'];
  let i = 0;
  const step = scene.time.addEvent({ delay: 480, loop: true, callback: () => { i += 1; sprite.play(`${key}-idle-${dirs[i % 4]}`); } });
  const move = scene.tweens.add({ targets: sprite, x: sprite.x + 14, duration: 480, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return () => { step.remove(); move.remove(); };
}

async function welcome(scene) {
  const { player, follower, guests } = scene;
  if (!follower) return;
  const steffi = follower.sprite;
  await scene.talk(async () => {
    const route = scene.map.grid.findRoute(player.x, player.y, JOHAN.x, JOHAN.y);
    await new Promise(r => player.follow(route, r));
    getOff(scene);
    follower.pause();
    await new Promise(r => scene.tweens.add({ targets: steffi, x: STEFFI_AT.x, y: STEFFI_AT.y, duration: 500, onComplete: r }));
    steffi.setDepth(steffi.y);
    follower.face('up');
    player.face('up');
    const cast = { jones: jones(scene), steffi: { sprite: steffi, ...STEFFI } };
    Object.entries(guests).forEach(([id, { sprite, name, color }]) => { cast[id] = { sprite, name, color }; });
    const talk = steps => converse(scene, cast, steps);
    await talk([
      ['derik', { af: 'Daar’s hy! Hiep-hiep…', en: "There he is! Hip-hip…" }],
      () => cheer(scene),
      ['jones', { af: 'Maar… wat maak julle almal hier?', en: 'But… what are you all doing here?' }],
      () => player.face('left'),
      ['abraham', { af: 'Dankie sê, Johan! Die munisipaliteit het nooit gekom nie. Jy het.', en: 'Saying thank you, Jones! The council never came. You did.' }],
      ['abraham', { af: 'My pa het altyd vertel van ’n jong boer wat, lank terug, die dorp se water met ’n stok kom soek het. Nou weet ons wie dit was.', en: 'My father always told of a young farmer who came looking for the town’s water with a stick, long ago. Now we know who it was.' }],
      ['derik', { af: 'So die oupa, so die kleinseun!', en: 'Like grandfather, like grandson!' }],
      () => player.face('right'),
      ['marinel', { af: 'En hier is die res van die melktert. Vanaand is dit nie R15 nie, Johan!', en: "And here's the rest of the milk tart. Tonight it's not R15, Jones!" }],
      ...(hasFlag('toldSarah') ? [
        ['wiesie', { af: 'En kyk wie is ook hier, en hy kruip nie eens weg nie!', en: "And look who else is here, and he's not even hiding!" }],
        ['pieter', { af: 'Nie as daar tert is nie, skat.', en: "Not when there's tart, dear." }],
      ] : [
        ['wiesie', { af: 'Johan, ek weet toe al van die kis. Pieter praat in sy slaap.', en: 'Jones, I know all about the chest. Bob talks in his sleep.' }],
        ['jones', { af: 'O. Ehm… jammer, Wiesie.', en: 'Oh. Um… sorry, Louise.' }],
        ['wiesie', { af: 'Volgende keer bak jy net een vir my ook!', en: 'Next time, just bake one for me too!' }],
      ]),
      hasFlag('fenceFixed')
        ? ['pieter', { af: 'En die heining staan nog! Daai jakkals het gisteraand omgedraai en huis toe gegaan.', en: 'And the fence is still standing! That fox turned round and went home last night.' }]
        : ['wiesie', { af: 'En môre, Pieter, maak jy daai heining reg.', en: 'And tomorrow, Bob, you are mending that fence.' }],
      () => player.face('up'),
      ['lientjie', { af: 'Oom Johan! Kyk, oom Johan! Ek’s papnat!', en: "Uncle Jones! Look, Uncle Jones! I'm soaking wet!" }],
      ['jones', { af: 'Ek sien so, Lientjie! Daarvoor is hy mos daar.', en: "So I see, Lily! That's what it's there for." }],
      () => wait(scene, 500),
      () => { player.face('right'); follower.face('left'); },
      ['steffi', { af: 'Hulle speel ons liedjie, Johan. Dans jy?', en: "They're playing our song, Jones. Do you dance?" }],
      ['jones', { af: 'Soos ’n koei op ’n ysbaan. Kom!', en: 'Like a cow on an ice rink. Come on!' }],
      () => dance(scene, steffi, follower.key),
      () => { player.face('right'); follower.face('left'); },
      ['steffi', { af: 'Môre gaan ek weer rivier toe. Kom saam, dan leer ek jou goud pan.', en: "I'm going back to the river tomorrow. Come along, and I'll teach you to pan for gold." }],
      ['jones', { af: 'Graag. Maar ek dink ek het klaar gekry waarna ek gesoek het.', en: "I'd love to. But I think I've already found what I was looking for." }],
      () => { hearts(scene, steffi); hearts(scene, player.sprite); },
      () => wait(scene, 900),
      ['steffi', { af: 'Tot môre, Johan.', en: 'Till tomorrow, Jones.' }],
    ]);
    setFlag('sundayDone');
    setFlag('tired');
    // she stays for another dance
    scene.follower = null;
    sway(scene, steffi, follower.key);
    player.face('down');
    await think(scene, player.sprite, { af: 'Wat ’n week… Ek raak nou nogals moeg. Tyd om huis toe te gaan en te gaan slaap.', en: "What a week… I'm getting rather tired now. Time to go home to bed." });
  });
}

// Off his bike, if he's come on it: it stays where he is.
function getOff(scene) {
  const { player } = scene;
  if (!bike.riding) return;
  park(scene, { x: player.x - 60, y: player.y + 30 });
  showParked(scene, scene.map.scale);
  player.texture = 'player';
  player.speed /= SPEED;
  player.face('up');
}

// "Hoera!", all round the fountain, hands (and drops of water) in the air.
async function cheer(scene) {
  Object.values(scene.guests).forEach(({ sprite, at, small }, i) => {
    if (!small) scene.tweens.add({ targets: sprite, y: at.y - 24, duration: 170, yoyo: true, repeat: 2, delay: i * 40, ease: 'Quad.easeOut' });
    const words = scene.add.text(at.x, at.y - 96, 'Hoera!', {
      fontFamily: 'ui-monospace, monospace', fontStyle: 'bold', fontSize: '30px', color: '#ffe080', stroke: '#2e1d0c', strokeThickness: 7,
    }).setOrigin(0.5).setDepth(ABOVE_NIGHT + 3);
    scene.tweens.add({ targets: words, y: words.y - 46, alpha: 0, delay: 500 + i * 60, duration: 900, onComplete: () => words.destroy() });
  });
  await wait(scene, 1500);
}

// The two of them, turning about each other to the music.
async function dance(scene, steffi, key) {
  const { player } = scene;
  const j = player.sprite;
  const mid = { x: (JOHAN.x + STEFFI_AT.x) / 2, y: JOHAN.y + 6 };
  const turn = { a: Math.PI };
  const facing = a => ['right', 'down', 'left', 'up'][((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4];
  const beat = scene.time.addEvent({ delay: 900, loop: true, callback: () => hearts(scene, Math.random() < 0.5 ? j : steffi) });
  await new Promise(r => scene.tweens.add({
    targets: turn, a: Math.PI * 5, duration: 6000, ease: 'Sine.easeInOut', onComplete: r,
    onUpdate: () => {
      const { a } = turn;
      const bob = Math.abs(Math.sin(a * 3)) * 5;
      j.setPosition(mid.x + Math.cos(a) * 29, mid.y + Math.sin(a) * 17 - bob).setDepth(mid.y + Math.sin(a) * 17);
      steffi.setPosition(mid.x - Math.cos(a) * 29, mid.y - Math.sin(a) * 17 - bob).setDepth(mid.y - Math.sin(a) * 17);
      j.play(`player-idle-${facing(a + Math.PI)}`, true); // (each facing the other)
      steffi.play(`${key}-idle-${facing(a)}`, true);
    },
  }));
  beat.remove();
  Object.assign(player, { x: JOHAN.x, y: JOHAN.y });
  j.setPosition(JOHAN.x, JOHAN.y).setDepth(JOHAN.y);
  steffi.setPosition(STEFFI_AT.x, STEFFI_AT.y).setDepth(STEFFI_AT.y);
}

// Tapping one of them, after: a wave.
export function atParty(scene, x, y) {
  const g = scene.guests && Object.entries(scene.guests).find(([, o]) => o.sprite.getBounds().contains(x, y));
  if (!g) return false;
  const [id, { sprite, name, color }] = g;
  const WORDS = {
    derik: { af: 'Lekker slaap, Johan! Môre byt die visse, ek voel dit.', en: 'Sleep well, Jones! The fish will bite tomorrow, I can feel it.' },
    abraham: { af: 'Nag, Johan! Die dorp is trots op jou.', en: 'Goodnight, Jones! The town is proud of you.' },
    marinel: { af: 'Nag, Johan! Jou plek by die venster is altyd oop.', en: 'Goodnight, Jones! Your seat at the window is always free.' },
    wiesie: { af: 'Nag, Johan!', en: 'Goodnight, Jones!' },
    pieter: { af: 'Is daar nog melktert?', en: 'Is there any milk tart left?' },
    lientjie: { af: 'Nog net vyf minute, asseblief!', en: 'Just five more minutes, please!' },
  };
  scene.talk(() => converse(scene, { who: { sprite, name, color } }, [['who', WORDS[id]]]));
  return true;
}
