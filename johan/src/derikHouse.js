import { FRAME_H, FEET_Y } from './constants.js';
import { obj } from './pixelArt.js';
import { hasFlag, setFlag } from './state.js';
import { converse } from './dialog.js';
import { createVillager } from './CharacterSprite.js';
import { BEACH_VILLAGERS } from './villagers.js';
import { line } from './hints.js';
import { today } from './days.js';
import { FRIDAY } from './weather.js';

// Inside Derik's farmhouse (ROOMS.derik), on Friday, the day it rains:
// Derik and his friend Abraham at the kitchen table over coffee. They're
// talking about the rain as he comes in, then call him over to join them; he sits down on the stool, and they're talking
// about the fountain on the town square: it's stopped working (dry as a
// bone: scripts/dry-fountain.py). Johan's handy with pumps and wells…
// could he have a look? ('metAbraham', 'fixFountain'). Tapping the table
// afterwards, he sits with them again. Once he's seen the fountain for
// himself ('fountainLooked'), the bookshelf has the answer: a book on
// finding water under the ground ('readDowsing'; how plainly he takes it in
// is at the hint level): his oupa's, who lent it to Derik years ago, and
// could find water where nobody else could. By then Derik and
// Abraham are on to beer; he thanks them, says he's off to get his tools
// ready and then to bed, and has a plan to find the fountain's water tomorrow
// ('dowsePlan', and he's tired). The tools, before bed: the saw and his
// oupa's old spade, out of the tool shed (`toolsLeft`).
// If he slept on Friday without reading the book, Derik's at home on Saturday
// morning too (on his own, Abraham gone home; not off fishing yet:
// src/BeachScene.js), and the book is still there for him.

// Friday, his plan made: are there tools still to get ready for tomorrow?
export const toolsLeft = () => today() === FRIDAY && hasFlag('dowsePlan') && !(hasFlag('saw') && hasFlag('shovel'));

// Derik's at home on Saturday morning till Johan's read the book.
export const saturdayAtDerik = () => today() === FRIDAY + 1 && !hasFlag('readDowsing');

export const ABRAM = { // (at the fountain on Sunday too: src/party.js)
  name: { af: 'Abraham', en: 'Abraham' }, color: '#7a4a9a',
  look: {
    hair: 'short',
    palette: {
      S: '#e8b080', s: '#c08458', B: '#5a3a22', d: '#3a2414',
      R: '#a8a8a8', r: '#7a7a7a', C: '#c8603a', c: '#9a4428', O: '#4a5a78', o: '#344058',
    },
  },
};

function cast(scene) {
  return {
    jones: { get sprite() { return scene.player.sprite; }, name: { af: 'Johan', en: 'Jones' }, color: '#b8402e' },
    derik: { get sprite() { return scene.derik; }, name: { af: 'Derik', en: 'Derek' }, color: '#3a6a98' },
    abraham: { get sprite() { return scene.abraham; }, ...ABRAM },
  };
}

function lock(scene, on) {
  scene.busy = on;
  scene.player.locked = on;
}

// Derik and Abraham in their chairs, the coffee steaming; and, Johan in the
// door, they ask him to join them (the first time).
export function setUpDerikHouse(scene) {
  const { room } = scene;
  const derik = BEACH_VILLAGERS.find(v => v.id === 'derik');
  createVillager(scene, 'derik-px', derik.look, 1);
  createVillager(scene, 'abraham-px', ABRAM.look, 1);
  const sit = (key, { x, y, face }) => scene.add.sprite(x, y, key).setOrigin(0.5, FEET_Y / FRAME_H).setDepth(y).play(`${key}-sit-${face}`);
  scene.derik = sit('derik-px', room.seats.derik);
  const friday = today() === FRIDAY;
  scene.abraham = friday ? sit('abraham-px', room.seats.abraham) : null;
  if (friday && hasFlag('readDowsing')) beer(scene);
  scene.time.addEvent({
    delay: 600, loop: true,
    callback: () => {
      if (scene.beer) return; // (beer doesn't steam)
      const { x, y } = room.cups[Math.floor(Math.random() * room.cups.length)];
      const wisp = scene.add.rectangle(x + Math.random() * 2 - 1, y - 4, 1.5, 1.5, 0xffffff, 0.8).setDepth(200);
      scene.tweens.add({ targets: wisp, y: y - 12, alpha: 0, duration: 1200, onComplete: () => wisp.destroy() });
    },
  });
  if (!friday) {
    // Saturday morning: just Derik, over his coffee
    scene.time.delayedCall(700, async () => {
      lock(scene, true);
      await converse(scene, cast(scene), [
        ['derik', { af: 'Môre, Johan! Kom in. Wat bring jou so vroeg hier?', en: 'Morning, Jones! Come in. What brings you here so early?' }],
        ['jones', { af: 'Die fontein in die dorp. Ek wil uitvind waar sy water vandaan kom.', en: "The fountain in town. I want to find out where its water comes from." }],
        ['derik', hasFlag('fountainLooked')
          ? { af: 'Kyk gerus in my boekrak. Daar’s dalk iets wat help.', en: "Have a look in my bookshelf. There might be something that helps." }
          : { af: 'Gaan kyk eers mooi na die fontein, dan kan ons verder dink.', en: "Go and have a good look at the fountain first, then we can think further." }],
      ]);
      lock(scene, false);
    });
    return;
  }
  if (!hasFlag('metAbraham')) {
    scene.time.delayedCall(700, async () => {
      lock(scene, true);
      await converse(scene, cast(scene), [
        ['abraham', { af: 'Jinne, maar dit reën darem straf vandag!', en: "Goodness, it's raining hard today!" }],
        ['derik', { af: 'Ja, dit reën katte en honde!', en: "Yes, it's raining cats and dogs!" }],
        ['derik', { af: 'Johan! Kom in, kom in. Kom sit en drink ’n koppie koffie saam met ons.', en: "Jones! Come in, come in. Come and sit and have a cup of coffee with us." }],
      ]);
      lock(scene, false);
      const { stand } = room.spots.derikTable;
      scene.player.walkTo(stand.x, stand.y, () => atDerikTable(scene));
    });
  }
}

// At the table: he sits down on the stool with them (till a tap gets him up
// again); the first time, they talk about the fountain.
export async function atDerikTable(scene) {
  const { player, room } = scene;
  const { johan } = room.seats;
  const { stand } = room.spots.derikTable;
  Object.assign(player, { x: johan.x, y: johan.y });
  player.sprite.setPosition(johan.x, johan.y).setDepth(johan.y);
  player.act(`player-px-sit-${johan.face}`, () => {
    Object.assign(player, { x: stand.x, y: stand.y });
    player.sprite.setPosition(stand.x, stand.y).setDepth(stand.y);
    player.face('down');
  });
  lock(scene, true);
  if (today() !== FRIDAY) {
    await converse(scene, cast(scene), [['derik', { af: 'Lekker om jou te sien, Johan. Nog koffie?', en: 'Nice to see you, Jones. More coffee?' }]]);
    lock(scene, false);
    return;
  }
  if (hasFlag('metAbraham')) {
    await converse(scene, cast(scene), [['derik', { af: 'Nog ’n koppie, Johan? Dis mos weer reënweer.', en: "Another cup, Jones? It's that rainy weather again." }]]);
    lock(scene, false);
    return;
  }
  await converse(scene, cast(scene), [
    ['derik', { af: 'Johan, ken jy vir Abraham? Hy bly in die dorp.', en: 'Jones, do you know Abraham? He lives in town.' }],
    ['jones', { af: 'Aangename kennis, Abraham!', en: 'Pleased to meet you, Abraham!' }],
    ['abraham', { af: 'Aangename kennis, Johan. Derik praat baie van jou.', en: 'Pleased to meet you, Jones. Derek talks about you a lot.' }],
    ['abraham', { af: 'Ons praat net oor die fontein op die dorpsplein. Dit het ’n paar dae gelede net skielik opgehou werk.', en: "We were just talking about the fountain on the town square. A few days ago it just suddenly stopped working." }],
    ['derik', { af: 'Kurkdroog! En die kinders het altyd so lekker daar in die water gespeel.', en: 'Bone dry! And the children always loved playing in the water there.' }],
    ['jones', { af: 'Ag nee. Weet iemand wat makeer?', en: "Oh no. Does anyone know what's wrong?" }],
    ['abraham', { af: 'Niemand nie. Die munisipaliteit sê hulle sal kom kyk, maar jy weet mos hoe dit gaan…', en: 'Nobody. The council says they will come and look, but you know how it goes…' }],
    ['derik', { af: 'Johan, jy is mos handig met pompe en putte. Kan jy nie dalk gaan kyk nie?', en: "Jones, you're handy with pumps and wells. Couldn't you have a look?" }],
    ['jones', { af: 'Ek sal gaan kyk wat ek kan doen.', en: "I'll go and see what I can do." }],
    ['abraham', { af: 'Dankie, Johan! Die hele dorp sal bly wees.', en: 'Thank you, Jones! The whole town will be glad.' }],
    () => {
      setFlag('metAbraham');
      setFlag('fixFountain');
    },
  ]);
  lock(scene, false);
  const hint = line('fixFountain');
  if (hint) scene.think(hint);
}

// Beer: a mug in each one's hand. Every so often they raise them,
// "Gesondheid!", and take a good long swig.
function beer(scene) {
  if (scene.beer) return;
  if (!scene.textures.exists('beer-mug')) {
    const tex = scene.textures.createCanvas('beer-mug', 6, 7);
    obj(tex.getContext(), 1, 1, 4, 5, (r) => {
      r(0, 0, 3, 1, '#fffaf0');   // the head
      r(0, 1, 3, 4, '#e8a030');   // the beer
      r(0, 2, 1, 2, '#f8c860');
      r(3, 1, 1, 2, '#c8d0d8');   // the handle
    });
    tex.refresh();
  }
  const { seats } = scene.room;
  // in the hand in front of him, resting on his lap
  const hold = [
    { who: scene.derik, x: seats.derik.x + 3, y: seats.derik.y - 6, flip: false },
    { who: scene.abraham, x: seats.abraham.x - 3, y: seats.abraham.y - 6, flip: true },
  ];
  scene.beer = hold.map(h => ({ ...h, mug: scene.add.image(h.x, h.y, 'beer-mug').setOrigin(0.5, 1).setFlipX(h.flip).setDepth(h.who.depth + 1) }));
  const cheers = () => scene.time.delayedCall(6000 + Math.random() * 5000, () => {
    if (!scene.sys.isActive()) return;
    if (scene.busy) { cheers(); return; }
    // up go the mugs…
    scene.beer.forEach(({ mug, y }) => scene.tweens.add({ targets: mug, y: y - 6, duration: 300, yoyo: true, hold: 500, ease: 'Quad.easeOut' }));
    const words = scene.add.text((seats.derik.x + seats.abraham.x) / 2, seats.derik.y - 38, 'Gesondheid!', {
      fontFamily: 'monospace', fontStyle: 'bold', fontSize: '28px', color: '#fffaf0', stroke: '#2e1d0c', strokeThickness: 6,
    }).setOrigin(0.5).setScale(0.25).setDepth(1e4);
    scene.tweens.add({ targets: words, y: words.y - 6, alpha: { from: 1, to: 0 }, delay: 900, duration: 700, onComplete: () => words.destroy() });
    // …and down the hatch: to the mouth, tipped up, and back
    scene.time.delayedCall(1200, () => scene.beer.forEach(({ mug, x, y, flip, who }) => scene.tweens.add({
      targets: mug, x: who.x + (flip ? -2 : 2), y: who.y - 13, angle: flip ? 35 : -35, duration: 350, yoyo: true, hold: 900, ease: 'Sine.easeInOut',
      onComplete: () => mug.setPosition(x, y).setAngle(0),
    })));
    cheers();
  });
  cheers();
}

// The bookshelf: once he's seen the dry fountain, a book there about finding
// water under the ground. He takes it down, reads it (his reading pose), and
// puts it back; what he makes of it is at the hint level (src/hints.js).
export async function atDerikBooks(scene) {
  const { player } = scene;
  player.face('up');
  if (!hasFlag('fountainLooked')) {
    scene.think({ af: 'Derik het ’n hele paar boeke. Niks wat ek nou nodig het nie.', en: "Derek has quite a few books. Nothing I need right now." });
    return;
  }
  if (hasFlag('dowsePlan')) {
    scene.think(line('dowseAgain'));
    return;
  }
  lock(scene, true);
  const wait = ms => new Promise(r => scene.time.delayedCall(ms, r));
  await wait(400);
  // the book off the shelf (a gap where it was), turned round, open in his hands
  const gap = scene.add.rectangle(127, 24, 3, 7, 0x4a2a14).setOrigin(0).setDepth(1);
  player.dir = 'down';
  player.act('player-px-read');
  await scene.think({ af: '“Water onder die grond: hoe om dit te vind.” En hier voorin staan ’n naam: Johannes de Wet. Dis Oupa se boek!', en: '"Water under the ground: how to find it." And there\'s a name in the front: Johannes de Wet. It\'s Oupa\'s book!' });
  await scene.think({ af: 'Kom ek lees gou…', en: 'Let me have a read…' });
  await scene.think(line('dowsingBook'));
  player.stop();
  player.face('up'); // (back on the shelf)
  gap.destroy();
  await wait(300);
  player.face('left');
  setFlag('readDowsing');
  const oupasBook = [
    ['jones', { af: 'Derik, dis my oupa se boek hierdie!', en: "Derek, this is my oupa's book!" }],
    ['derik', { af: 'O ja! Hy het dit jare gelede vir my geleen. Jou oupa kon water kry waar niemand anders kon nie.', en: 'Oh yes! He lent it to me years ago. Your oupa could find water where nobody else could.' }],
    ['jones', { af: 'Regtig? Daarvan het hy my nooit vertel nie…', en: 'Really? He never told me about that…' }],
  ];
  if (today() !== FRIDAY) {
    // (Saturday morning: off to do it right away)
    await converse(scene, cast(scene), [
      ...oupasBook,
      ['jones', { af: 'Dankie, Derik! Nou weet ek wat om te doen.', en: 'Thanks, Derek! Now I know what to do.' }],
      ['derik', { af: 'Sterkte met die fontein, Johan! Ek gaan nou visvang.', en: "Good luck with the fountain, Jones! I'm off fishing now." }],
      () => setFlag('dowsePlan'),
    ]);
    lock(scene, false);
    return;
  }
  beer(scene);
  await converse(scene, cast(scene), [
    ...oupasBook,
    ['abraham', { af: 'Gesondheid! Kom, Johan, ’n biertjie?', en: 'Cheers! Come on, Jones, a beer?' }],
    ['jones', { af: 'Baie dankie, Derik en Abraham, vir die koffie en die geselskap!', en: 'Thanks so much, Derek and Abraham, for the coffee and the company!' }],
    ['jones', { af: 'Wens ek kon bly, maar ek moet my gereedskap vir môre gaan regkry en dan gaan slaap.', en: "Wish I could stay, but I must go and get my tools ready for tomorrow, and then get to bed." }],
    ['jones', { af: 'Ek het ’n plan vir die fontein se water.', en: "I've got a plan for the fountain's water." }],
    ['derik', { af: 'Nou toe! Lekker slaap, Johan.', en: 'Well then! Sleep well, Jones.' }],
    ['abraham', { af: 'Sterkte môre! Die dorp reken op jou.', en: 'Good luck tomorrow! The town is counting on you.' }],
    () => { setFlag('dowsePlan'); setFlag('tired'); },
  ]);
  lock(scene, false);
}
