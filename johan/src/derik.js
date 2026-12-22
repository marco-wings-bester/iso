import { hasFlag, setFlag, setValue } from './state.js';
import { today, daysToBraai, inTuxedo, SUNDAY } from './days.js';
import { converse } from './dialog.js';
import { think } from './bubble.js';
import { line } from './hints.js';
import { walkSprite } from './bob.js';
import { bike, park, showParked } from './bike.js';

// Derik, fishing off the end of the jetty at the beach (src/villagers.js).
// Once Boer Johan has found he can't pay for his coffee ('noCash',
// src/cafe.js), Derik lends him R15 ('loan', on `loanDay`): bring it back
// the day after tomorrow, in the evening, when he comes over for a braai.
// Before that he just says hello; after, he reminds Johan of the braai:
// the day after tomorrow, tomorrow, tonight (src/days.js). After the braai,
// Johan asks him if he's caught anything.

// Where Johan stands to talk to him: beside him on the jetty, behind Lientjie.
export const BY_DERIK = { x: 346, y: 2466 };

// At his place on the evening of the braai (Thursday: src/DerikScene.js),
// by the fire in his boma. Johan pays him back the R15 ('repaid': his eggs'
// money, src/chores.js); Derik's lit the fire, but a jackal has stolen the
// meat off his stoep: would Johan bring some ('needMeat')? Two chickens from Johan's hen house, with the knife from his
// tool shed (src/views/coop.js: 'chickens'), and they're on the grill
// ('meatBrought', src/derikLife.js). But his salt's finished, the last of it
// on the fish he dries ('needSalt'): there's none in Johan's kitchen, but Marinel at the cafe lends
// him hers (src/cafe.js: 'salt'), and the chicken's salted ('salted'). A
// little later it's done, and they eat (`eatWithDerik`).
export async function braaiWithDerik(scene, derik) {
  if (hasFlag('salted') && !hasFlag('braaiDone')) {
    await eatWithDerik(scene, derik);
    return;
  }
  const cast = {
    jones: { get sprite() { return scene.player.sprite; }, name: { af: 'Johan', en: 'Jones' }, color: '#b8402e' },
    derik: { sprite: derik.sprite, name: derik.name, color: '#3a6a98' },
  };
  scene.player.face(derik.x < scene.player.x ? 'left' : 'right');
  derik.notice(scene.player);
  await scene.talk(async () => {
    if (hasFlag('braaiDone')) {
      await converse(scene, cast, [['derik', { af: 'Lekker slaap, Johan! Sien jou gou weer.', en: 'Sleep well, Jones! See you soon.' }]]);
      return;
    }
    if (hasFlag('salt')) {
      await converse(scene, cast, [
        ['derik', { af: 'Sout! Jy’s ’n ster, Johan.', en: "Salt! You're a star, Jones." }],
        async () => {
          setFlag('salted');
          await scene.saltChicken?.();
        },
        ['derik', { af: 'So, nou is dit ’n braai! Die hoender is nou-nou gaar.', en: "There, now it's a braai! The chicken'll be done in a moment." }],
      ]);
      // a little later, it's done (once nothing else is going on)
      const done = () => scene.time.delayedCall(5000, () => {
        if (!scene.sys.isActive() || hasFlag('braaiDone')) return;
        if (scene.busy || scene.thought || scene.leaving) done();
        else eatWithDerik(scene, derik);
      });
      done();
      return;
    }
    if (hasFlag('needSalt')) {
      await converse(scene, cast, [['derik', { af: 'Die hoender wag net vir die sout!', en: "The chicken's just waiting for the salt!" }]]);
      return;
    }
    if (hasFlag('chickens')) {
      await converse(scene, cast, [
        ['derik', { af: 'Hoender! Pragtig, Johan. Kom ons gooi dit op die rooster.', en: "Chicken! Beautiful, Jones. Let's get it on the grill." }],
        () => {
          setFlag('meatBrought');
          scene.grill?.();
        },
        ['derik', { af: 'Ag nee, my sout! Ek het gister die laaste vir my bokkoms gebruik. Het jy dalk sout by die huis?', en: "Oh no, my salt! I used the last of it yesterday, drying my fish. Have you got some at home?" }],
        ['jones', { af: 'Seker! Ek gaan kyk gou.', en: "Surely! I'll go and look." }],
        () => setFlag('needSalt'),
      ]);
      return;
    }
    if (hasFlag('needMeat')) {
      await converse(scene, cast, [['derik', { af: 'Die vuur is reg, net die vleis kort nog!', en: "The fire's ready, it's just the meat we're missing!" }]]);
      return;
    }
    const steps = [['derik', { af: 'Johan! Welkom, welkom! Die vuur brand lekker.', en: 'Jones! Welcome, welcome! The fire is going nicely.' }]];
    if (hasFlag('loan') && !hasFlag('repaid')) {
      steps.push(
        ['jones', hasFlag('eggsSold')
          ? { af: 'Hier is jou R15, Derik. My henne het dit self verdien. Baie dankie!', en: "Here's your R15, Derek. My hens earned it themselves. Thanks so much!" }
          : { af: 'Hier is jou R15. Baie dankie, Derik!', en: "Here's your R15. Thanks so much, Derek!" }],
        () => coins(scene, scene.player.sprite, derik.sprite),
        () => setFlag('repaid'),
        ['derik', { af: 'Dankie, ou maat!', en: 'Thanks, old friend!' }],
      );
    }
    steps.push(
      ['derik', { af: 'Maar raai wat? ’n Jakkals het ons vleis gesteel! Reg van die stoep af, terwyl ek hout kap.', en: "But guess what? A fox stole our meat! Right off the stoep, while I was chopping wood." }],
      ['jones', { af: 'Seker dieselfde een wat Pieter Dinsdag by my henne weggejaag het!', en: 'It must be the same one Bob chased off my hens on Tuesday!' }],
      ['derik', { af: 'Nou sit ons met ’n vuur en niks om te braai nie. Sal jy omgee om vir ons vleis te bring?', en: 'So here we are with a fire and nothing to braai. Would you mind bringing us some meat?' }],
      ['jones', { af: 'Glad nie! Ek kry gou vir ons iets.', en: "Not at all! I'll fetch us something." }],
      () => setFlag('needMeat'),
      ['derik', { af: 'Lekker! Die vuur sal wag.', en: 'Great! The fire will wait.' }],
    );
    await converse(scene, cast, steps);
  });
  const hint = hasFlag('needSalt') && !hasFlag('salt') ? line(hasFlag('noSaltHome') ? 'noSalt' : 'needSalt')
    : hasFlag('needMeat') && !hasFlag('chickens') ? line('needMeat') : null;
  if (hint) think(scene, scene.player.sprite, hint);
}

// The chicken's done: Derik calls Johan to come and sit, and they go round
// the fire to the log behind it (Johan off his bike, if he's on it) and sit
// down to eat. Night falls as they talk; then Johan's off home to bed
// ('braaiDone', and he's tired), Derik staying by his fire.
export async function eatWithDerik(scene, derik) {
  const cast = {
    jones: { get sprite() { return scene.player.sprite; }, name: { af: 'Johan', en: 'Jones' }, color: '#b8402e' },
    derik: { sprite: derik.sprite, name: derik.name, color: '#3a6a98' },
  };
  const { player, meal } = scene;
  const speed = player.speed;
  const go = (sprite, key, route) => new Promise(r => walkSprite(scene, sprite, key, route, speed, r));
  await scene.talk(async () => {
    derik.held = true;
    await converse(scene, cast, [['derik', { af: 'Reg so, die hoender is gaar! Kom ons sit ’n bietjie.', en: "Right, the chicken's done! Let's sit for a bit." }]]);
    if (bike.riding) {
      park(scene, { x: player.x, y: player.y });
      showParked(scene, scene.map.scale);
      player.texture = 'player';
    }
    scene.serve?.();
    // round the fire, Johan first and Derik after him, and down on the log
    player.act('player-idle-left');
    const johanThere = go(player.sprite, 'player', [{ ...meal.via }, { x: meal.via.x - 40, y: meal.johan.y + 12 }, { ...meal.johan }]);
    await new Promise(r => scene.time.delayedCall(500, r));
    await go(derik.sprite, derik.key, [{ ...meal.via }, { ...meal.derik }]);
    await johanThere;
    Object.assign(player, { x: meal.johan.x, y: meal.johan.y });
    player.sprite.setDepth(meal.johan.y).play('player-sit-down');
    derik.sprite.setDepth(meal.derik.y).play(`${derik.key}-sit-down`);
    await converse(scene, cast, [
      ['derik', { af: 'Smaaklike ete, Johan!', en: 'Enjoy your meal, Jones!' }],
      ['jones', { af: 'Mmm! Dis die lekkerste hoender wat ek nog ooit geëet het.', en: "Mmm! That's the best chicken I've ever had." }],
      () => scene.nightfall(6000),
      ['derik', { af: 'Kyk net hoe mooi brand die vuur in die donker.', en: 'Just look how lovely the fire is in the dark.' }],
      ['jones', { af: 'Sjoe, dit raak nou laat. Ek moet gaan inkruip. Dankie vir die ete, Derik, ek loop jou gou weer raak!', en: "Phew, it's getting late. I'd better turn in. Thanks for the meal, Derek, I'll see you again soon!" }],
      ['derik', { af: 'Plesier, Johan! Lekker slaap.', en: 'Pleasure, Jones! Sleep well.' }],
    ]);
    setFlag('braaiDone');
    setFlag('tired');
    // up off the log, Derik staying by his fire
    player.stop();
    Object.assign(player, { x: meal.up.x, y: meal.up.y });
    player.sprite.setPosition(meal.up.x, meal.up.y).setDepth(meal.up.y);
    player.face('down');
  });
}

export async function talkToDerik(scene, derik) {
  const cast = {
    jones: { get sprite() { return scene.player.sprite; }, name: { af: 'Johan', en: 'Jones' }, color: '#b8402e' },
    derik: { sprite: derik.sprite, name: derik.name, color: '#3a6a98' },
  };
  scene.player.face('left');
  await scene.talk(async () => {
    // after his braai (Saturday): how's the fishing? (and Johan in his tuxedo, src/tailor.js)
    if (today() === SUNDAY && hasFlag('fountainFixed')) {
      // (Sunday: something's brewing for this evening, src/party.js)
      await converse(scene, cast, [
        ['jones', { af: 'Middag, Derik! Al iets gevang?', en: 'Afternoon, Derek! Caught anything yet?' }],
        ['derik', { af: 'Nog niks! Maar ek hoor die fontein loop weer. Abraham is so opgewonde, hy broei iets uit vir vanaand…', en: "Nothing yet! But I hear the fountain's running again. Abraham's so excited, he's cooking something up for tonight…" }],
      ]);
      return;
    }
    if (hasFlag('braaiDone') || (hasFlag('loan') && daysToBraai() < 0)) {
      await converse(scene, cast, [
        ['jones', { af: 'Middag, Derik! Al iets gevang?', en: 'Afternoon, Derek! Caught anything yet?' }],
        ['derik', inTuxedo()
          ? { af: 'Ek het maar min geluk gehad vandag. Maar hey, soos jy aangetrek is, neem ek aan jy het baie geluk!', en: "I've had little luck today. But hey, the way you're dressed, I take it you've got lots of luck!" }
          : { af: 'Ek het maar min geluk gehad vandag. Die visse byt nie lekker nie.', en: "I've had little luck today. The fish aren't biting." }],
      ]);
      return;
    }
    if (hasFlag('loan')) {
      const days = daysToBraai();
      await converse(scene, cast, [['derik', days >= 2 ? { af: 'Onthou, oormore aand braai ons!', en: "Remember, it's a braai at ours the day after tomorrow!" }
        : days === 1 ? { af: 'Onthou, môreaand braai ons!', en: "Remember, it's a braai at ours tomorrow evening!" }
          : { af: 'Vanaand braai ons by my plek, regs by die kruispad! Sien jou daar.', en: "Tonight's the braai at my place, right from the crossroads! See you there." }]]);
      return;
    }
    if (!hasFlag('noCash')) {
      await converse(scene, cast, [['derik', { af: 'Middag, Johan! Sjuut, netnou skrik die visse weg.', en: "Afternoon, Jones! Shh, you'll scare the fish away." }]]);
      return;
    }
    await converse(scene, cast, [
      ['derik', { af: 'Haai, Johan! Jy lyk bietjie bekaf. Wat makeer?', en: "Hey, Jones! You look a bit down. What's up?" }],
      ['jones', { af: 'Ek wou ’n koffie koop, maar ek het nie kontant nie.', en: "I wanted to buy a coffee, but I haven't got any cash." }],
      ['derik', { af: 'Ag, is dit al? Hier, ek leen vir jou R15.', en: "Oh, is that all? Here, I'll lend you R15." }],
      () => coins(scene, derik.sprite, scene.player.sprite),
      async () => {
        setFlag('loan');
        setValue('loanDay', today());
      },
      ['derik', { af: 'Bring dit sommer oormore aand as jy by ons kom braai.', en: 'Just bring it back the day after tomorrow, in the evening, when you come over to ours for a braai.' }],
      ['jones', { af: 'Baie dankie, Derik! Ek sal dit bring.', en: "Thanks so much, Derek! I'll bring it." }],
      ['derik', { af: 'Plesier. Gaan geniet jou koffie!', en: 'Pleasure. Go and enjoy your coffee!' }],
    ]);
  });
}

// Three coins, one after the other, from one's hand to the other's, in an arc.
// (The neighbour in town pays for his eggs so too: src/townDoors.js.)
export function coins(scene, from, to) {
  const a = { x: from.x - 4, y: from.y - 34 };
  const b = { x: to.x, y: to.y - 34 };
  return new Promise((done) => {
    [0, 1, 2].forEach((i) => {
      const coin = scene.add.circle(a.x, a.y, 6, 0xf8d050).setStrokeStyle(3, 0x2e1d0c).setDepth(1e4);
      const shine = scene.add.rectangle(a.x, a.y, 3, 3, 0xfff8d0).setDepth(1e4 + 1);
      const path = { t: 0 };
      scene.tweens.add({
        targets: path, t: 1, duration: 520, delay: i * 220,
        onUpdate: () => {
          const { t } = path;
          const x = a.x + (b.x - a.x) * t;
          const y = a.y + (b.y - a.y) * t - 36 * Math.sin(Math.PI * t);
          coin.setPosition(x, y);
          shine.setPosition(x - 2, y - 2);
        },
        onComplete: () => {
          coin.destroy();
          shine.destroy();
          if (i === 2) done();
        },
      });
    });
  });
}
