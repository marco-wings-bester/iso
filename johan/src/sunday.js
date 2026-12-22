import { FRAME_H, FEET_Y } from './constants.js';
import { hasFlag, setFlag } from './state.js';
import { today, SUNDAY } from './days.js';
import { converse } from './dialog.js';
import { think } from './bubble.js';
import { createVillager } from './CharacterSprite.js';
import { walkSprite } from './bob.js';
import { voice, jones, nobody, wait } from './doors.js';
import { steffiCasual, hearts } from './steffi.js';
import { followMe } from './follower.js';
import { park } from './bike.js';

// Sunday, the last day of the week. Johan takes Marinel's salt pot back to
// the cafe ('saltBack'; she lent it him on Thursday, src/cafe.js: he's to
// pick it up off his table at home first, 'saltTaken', and only remembers
// it at her door, `rememberSalt`), and she
// asks him and Steffi round for tea this afternoon, at her house: the little
// light blue one beside Steffi's pink one at the beach. He fetches Steffi
// from her door ('teaSteffi'), and from then on she walks with him wherever
// he goes (src/follower.js). Knocking at Marinel's they go in for tea and
// milk tart (ROOMS.marinel), and over it Johan says he'd like to visit his
// oupa's grave; Steffi will come too ('teaDone'). At the grave in the
// churchyard (src/ChurchScene.js, after the look at the headstone) they
// have a quiet word, then she walks home ('sundayDone') and Johan, at last,
// is tired: home to bed, and the week is done.

const SANNIE = { name: { af: 'Marinel', en: 'Marinel' }, color: '#2a7ab0' };
const STEFFI = { name: { af: 'Steffi', en: 'Steffi' }, color: '#c04a7a' };
const SANNIE_LOOK = {
  hair: 'bob', skirt: true,
  palette: {
    S: '#f8c8a0', s: '#d89870', B: '#7a4a2a', d: '#4a2a14',
    R: '#4a3020', r: '#2e1c10', C: '#f8c850', c: '#d09c30', O: '#2a7ab0', o: '#1e5a88',
  },
};

export const isSunday = () => today() === SUNDAY;

function lock(scene, on) {
  scene.busy = on;
  scene.player.locked = on;
}

// ── At the cafe's counter: the salt pot back, and an invitation ───────────

// (src/cafe.js: true if this was Sunday's business at the counter)
export async function returnSalt(scene, cast) {
  if (!isSunday() || !hasFlag('salt') || hasFlag('saltBack')) return false;
  if (!hasFlag('saltTaken')) {
    // (he's left it at home)
    await converse(scene, cast, [['sannie', { af: 'Môre, Johan! Lekker Sondag, nè?', en: 'Morning, Jones! Lovely Sunday, isn’t it?' }]]);
    return true;
  }
  await converse(scene, cast, [
    ['sannie', { af: 'Johan! Goeiemôre!', en: 'Jones! Good morning!' }],
    ['jones', { af: 'Môre, Marinel. Ek bring jou soutpotjie terug. Baie dankie!', en: "Morning, Marinel. I've brought your salt pot back. Thanks so much!" }],
    ['sannie', { af: 'Ag, dankie, Johan! En hoe was Derik se braai?', en: "Oh, thank you, Jones! And how was Derek's braai?" }],
    ['jones', { af: 'Heerlik! Die hoender was net reg gesout.', en: 'Wonderful! The chicken was salted just right.' }],
    ['sannie', { af: 'Ek hoor jy en Steffi het gisteraand op die dorp gaan eet…', en: 'I hear you and Steffi went out to dinner in town last night…' }],
    ['jones', { af: 'Nuus versprei vinnig hier!', en: 'News travels fast around here!' }],
    ['sannie', { af: 'Weet jy wat? Kom drink vanmiddag tee by my, jy en Steffi. Ek bak vir ons ’n melktert.', en: "You know what? Come for tea at my place this afternoon, you and Steffi. I'll bake us a milk tart." }],
    ['jones', { af: 'Dit klink heerlik! Waar bly jy?', en: 'That sounds lovely! Where do you live?' }],
    ['sannie', { af: 'In die liggeblou huisie langs die strandpad, net langs Steffi se pienk huis. Gaan haal vir Steffi en klop sommer aan!', en: "In the little light blue house by the beach road, right beside Steffi's pink one. Go and fetch Steffi and just knock!" }],
    () => setFlag('saltBack'),
  ]);
  await think(scene, scene.player.sprite, { af: 'Kom ek gaan haal vir Steffi by haar pienk huis.', en: "Let me go and fetch Steffi from her pink house." });
  return true;
}

// Coming in at the cafe's door on Sunday: oh yes, the salt pot. (Nothing
// more said about it, anywhere else.)
export function rememberSalt(scene) {
  if (!isSunday() || !hasFlag('salt') || hasFlag('saltBack')) return false;
  scene.time.delayedCall(700, () => {
    if (!scene.busy && !scene.thought) scene.think(hasFlag('saltTaken')
      ? { af: 'O ja, ek moet onthou om Marinel se soutpotjie terug te gee.', en: "Oh yes, I must remember to give Marinel her salt pot back." }
      : { af: 'O ja, ek moet onthou om Marinel se soutpotjie terug te gee… maar ek het dit nie by my nie.', en: "Oh yes, I must remember to give Marinel her salt pot back… but I haven't got it with me." });
  });
  return true;
}

// ── Steffi's door ─────────────────────────────────────────────────────────

// (src/beachDoors.js: Sunday at her door; null if it's not Sunday's business)
export async function steffiOnSunday(scene, house) {
  if (!isSunday()) return undefined;
  const { door, rect } = house;
  const who = scene.player.sprite;
  if (hasFlag('sundayDone')) {
    await converse(scene, { steffi: voice(door, STEFFI.name, STEFFI.color) }, [
      ['steffi', { af: 'Totsiens, Johan! Dankie vir ’n lekker middag!', en: 'Bye, Jones! Thanks for a lovely afternoon!' }],
    ]);
    hearts(scene, who);
    return null;
  }
  if (hasFlag('teaSteffi')) {
    await think(scene, who, { af: 'Steffi is mos saam met my. Marinel se huis is die liggeblou een hier langsaan.', en: "Steffi's with me. Marinel's house is the light blue one next door." });
    return null;
  }
  if (!hasFlag('saltBack')) {
    await converse(scene, { steffi: voice(door, STEFFI.name, STEFFI.color) }, [
      ['steffi', { af: 'Môre, Johan! Ek is nog besig om op te ruim. Kom later weer, hoor?', en: "Morning, Jones! I'm still tidying up. Come back later, all right?" }],
    ]);
    return null;
  }
  // she opens up, in her everyday clothes, and comes along
  const k = scene.map.scale;
  const hall = scene.add.rectangle(rect.x, rect.y, rect.w, rect.h, 0x3a2418).setOrigin(0).setDepth(door.y - 1);
  const key = steffiCasual(scene);
  const steffi = scene.add.sprite(door.x, door.y, key).setOrigin(0.5, FEET_Y / FRAME_H).setScale(k).setDepth(door.y).play(`${key}-idle-down`);
  await wait(scene, 400);
  hearts(scene, who);
  await converse(scene, { jones: jones(scene), steffi: { sprite: steffi, ...STEFFI } }, [
    ['steffi', { af: 'Johan! Wat ’n lekker verrassing!', en: 'Jones! What a lovely surprise!' }],
    ['jones', { af: 'Marinel van die kafee nooi ons vanmiddag vir tee by haar huis. Sal jy saamkom?', en: "Marinel from the cafe has asked us round for tea at her house this afternoon. Will you come?" }],
    ['steffi', { af: 'Marinel se tee en melktert? Natuurlik! Wag, ek kom.', en: "Marinel's tea and milk tart? Of course! Wait, I'm coming." }],
  ]);
  setFlag('teaSteffi');
  const { x, y } = steffi;
  steffi.destroy();
  hall.destroy();
  followMe(scene)?.sprite.setPosition(x, y + 6 * k);
  return null;
}

// ── Marinel's door, and tea inside ────────────────────────────────────────

// (src/beachDoors.js: the light blue house beside Steffi's)
export async function atMarinels(scene, house) {
  const { door } = house;
  const at = { sannie: voice(door, SANNIE.name, SANNIE.color) };
  if (!isSunday() || !hasFlag('saltBack')) return nobody(scene);
  if (hasFlag('teaDone')) {
    await converse(scene, at, [['sannie', { af: 'Dankie vir die kuier, Johan! Kom gerus weer.', en: 'Thanks for coming, Jones! Do come again.' }]]);
    return null;
  }
  if (!hasFlag('teaSteffi')) {
    await converse(scene, at, [['sannie', { af: 'Johan! Maar waar’s Steffi? Gaan haal haar gou by haar pienk huis hier langsaan.', en: "Jones! But where's Steffi? Go and fetch her from her pink house next door." }]]);
    return null;
  }
  await converse(scene, { ...at, steffi: { sprite: scene.follower?.sprite, ...STEFFI } }, [
    ['sannie', { af: 'Johan en Steffi! Welkom, welkom! Kom binne, die water kook al.', en: "Jones and Steffi! Welcome, welcome! Come in, the kettle's on." }],
  ]);
  park(scene, { x: house.stand.x + 40, y: house.stand.y });
  scene.leaving = true;
  scene.player.stop();
  const cam = scene.cameras.main;
  cam.fadeOut(250);
  cam.once('camerafadeoutcomplete', () => scene.scene.start('Interior', { building: 'marinel' }));
  return 'in';
}

// Inside: Marinel by her tea table; coming in with Steffi, they sit down to
// tea and milk tart, and talk.
export function setUpMarinelHouse(scene) {
  const { room } = scene;
  createVillager(scene, 'sannie-px', SANNIE_LOOK, 1);
  const { x, y } = room.sannie;
  scene.sannie = scene.add.sprite(x, y, 'sannie-px').setOrigin(0.5, FEET_Y / FRAME_H).setDepth(y).play('sannie-px-idle-left');
  if (!hasFlag('teaDone') && scene.follower) scene.time.delayedCall(500, () => tea(scene));
}

async function tea(scene) {
  const { player, follower, room } = scene;
  const steffi = follower.sprite;
  lock(scene, true);
  const cast = {
    jones: jones(scene),
    sannie: { get sprite() { return scene.sannie; }, ...SANNIE },
    steffi: { sprite: steffi, ...STEFFI },
  };
  const talk = steps => converse(scene, cast, steps);
  await talk([['sannie', { af: 'Sit, sit! Ek skink vir ons tee.', en: "Sit down, sit down! I'll pour us some tea." }]]);
  // to their chairs, either side of the table
  follower.pause();
  const { johan: J, steffi: S } = room.seats;
  await Promise.all([
    new Promise(r => player.follow([...J.via, J], r)),
    new Promise(r => walkSprite(scene, steffi, follower.key, [...S.via, { x: S.x, y: S.y }], player.speed, r)),
  ]);
  player.sprite.setPosition(J.x, J.y).setDepth(J.y);
  player.act(`player-px-sit-${J.face}`);
  steffi.setPosition(S.x, S.y).setDepth(S.y).play(`${follower.key}-sit-${S.face}`);
  await wait(scene, 500);
  // the teapot, three cups, and the milk tart
  const things = scene.add.graphics().setDepth(90);
  const { x: tx, y: ty } = room.tea;
  things.fillStyle(0x2e1d0c).fillRect(tx - 3, ty - 6, 7, 6);
  things.fillStyle(0xf8f0e0).fillRect(tx - 2, ty - 5, 5, 4);
  things.fillStyle(0x5a8ac8).fillRect(tx - 2, ty - 4, 5, 1);
  things.fillStyle(0x2e1d0c).fillRect(tx + 4, ty - 4, 2, 1).fillRect(tx, ty - 7, 1, 1);
  [[-10, 1], [10, 1], [0, 4]].forEach(([dx, dy]) => {
    things.fillStyle(0x2e1d0c).fillRect(tx + dx - 2, ty + dy - 2, 4, 3);
    things.fillStyle(0xf8f0e0).fillRect(tx + dx - 1, ty + dy - 1, 2, 1);
    things.fillStyle(0xa86a3c).fillRect(tx + dx - 1, ty + dy - 2, 2, 1);
  });
  things.fillStyle(0x2e1d0c).fillRect(tx - 6, ty + 5, 5, 3);
  things.fillStyle(0xf0d890).fillRect(tx - 5, ty + 5, 3, 2);
  things.fillStyle(0xc8a050).fillRect(tx - 5, ty + 5, 3, 1);
  const steam = scene.time.addEvent({
    delay: 420, loop: true,
    callback: () => {
      const w = scene.add.rectangle(tx + Math.random() * 2, ty - 8, 1, 1, 0xffffff, 0.8).setDepth(91);
      scene.tweens.add({ targets: w, y: ty - 16, alpha: 0, duration: 1300, onComplete: () => w.destroy() });
    },
  });
  scene.sannie.play('sannie-px-idle-left');
  const sip = scene.time.addEvent({
    delay: 1500, loop: true,
    callback: () => scene.tweens.add({ targets: Math.random() < 0.5 ? player.sprite : steffi, y: '-=1', duration: 120, yoyo: true }),
  });
  await talk([
    ['sannie', { af: 'Hier’s tee, en vars melktert.', en: "Here's tea, and fresh milk tart." }],
    ['steffi', { af: 'Mmm, Marinel, jou melktert is die beste in die hele dorpie!', en: 'Mmm, Marinel, your milk tart is the best in the whole village!' }],
    ['sannie', { af: 'Ag, dankie! En Johan, ek hoor jy het die dorp se fontein reggemaak?', en: "Oh, thank you! And Jones, I hear you fixed the town's fountain?" }],
    ['jones', { af: 'Ja, ’n boomwortel het die pyp uit sy las gedruk.', en: 'Yes, a tree root had pushed the pipe out of its joint.' }],
    ['sannie', { af: 'Jou oupa sou trots gewees het. Hy was ook altyd so handig.', en: 'Your oupa would have been proud. He was always so handy too.' }],
    ['jones', { af: 'Hy het my alles van die plaas geleer. Ek het hom lanklaas by die kerkhof gaan groet…', en: "He taught me everything about the farm. It's been a while since I visited him at the churchyard…" }],
    ['steffi', { af: 'My oupa het my leer goud pan. Kan ek saam met jou gaan, Johan?', en: 'My oupa taught me to pan for gold. May I come with you, Jones?' }],
    ['jones', { af: 'Ek sal dit baie graag wil hê, Steffi.', en: "I'd like that very much, Steffi." }],
    () => { hearts(scene, player.sprite); hearts(scene, steffi); },
    ['sannie', { af: 'Gaan julle maar. Dankie vir die kuier, julle twee!', en: 'Off you go, then. Thanks for coming, you two!' }],
    ['steffi', { af: 'Dankie vir die tee, Marinel!', en: 'Thank you for the tea, Marinel!' }],
  ]);
  sip.remove();
  steam.remove();
  things.destroy();
  setFlag('teaDone');
  scene.sannie.play('sannie-px-idle-left');
  // up from the table, and off together
  const { stand } = room.spots.marinelTable;
  player.stop();
  Object.assign(player, { x: stand.x, y: stand.y });
  player.sprite.setPosition(stand.x, stand.y).setDepth(stand.y);
  player.face('down');
  steffi.setPosition(stand.x + 14, stand.y - 4).setDepth(stand.y - 4);
  follower.face('down');
  follower.resume();
  await think(scene, player.sprite, { af: 'Kom ons gaan na Oupa se graf by die kerk, onderkant die dorp.', en: "Let's go to Oupa's grave by the church, down past the town." });
  lock(scene, false);
}

// Looking about her house.
const LOOKS = {
  marinelTable: { af: 'Marinel se teetafel, met ’n kantlap op.', en: "Marinel's tea table, with a lace cloth on it." },
  marinelDresser: { af: 'Blou-en-wit borde op die kombuiskas. Mooi!', en: 'Blue and white plates on the dresser. Lovely!' },
  marinelWindow: { af: 'Die see, net oorkant die pad.', en: 'The sea, just across the road.' },
};
export function lookAtMarinels(scene, what) {
  scene.player.face('up');
  scene.think(LOOKS[what]);
}

// ── At his oupa's grave ───────────────────────────────────────────────────

// (src/ChurchScene.js, back from the look at the headstone) Steffi beside
// him: a quiet word, then she walks home, and he's tired.
export async function atGraveTogether(scene) {
  if (!isSunday() || !hasFlag('teaDone') || hasFlag('sundayDone') || !scene.follower) return;
  const { player, follower } = scene;
  const steffi = follower.sprite;
  await scene.talk(async () => {
    follower.pause();
    const k = scene.map.scale;
    await new Promise(r => scene.tweens.add({ targets: steffi, x: player.x + 26 * k, y: player.y, duration: 500, onComplete: r }));
    steffi.setDepth(steffi.y);
    follower.face('up');
    await converse(scene, { jones: jones(scene), steffi: { sprite: steffi, ...STEFFI } }, [
      ['steffi', { af: 'Hy klink na ’n wonderlike mens, jou oupa.', en: 'He sounds like a wonderful man, your oupa.' }],
      ['jones', { af: 'Hy was. Dankie dat jy saamgekom het, Steffi.', en: 'He was. Thank you for coming with me, Steffi.' }],
      () => { follower.face('left'); player.face('right'); },
      ['steffi', { af: 'Dankie dat ek kon. Dit was ’n mooi dag. Ek stap nou huis toe, hoor?', en: "Thank you for letting me. It's been a lovely day. I'll walk home now, all right?" }],
      ['jones', { af: 'Totsiens, Steffi. Mooi loop!', en: 'Bye, Steffi. Go well!' }],
      () => { hearts(scene, steffi); hearts(scene, player.sprite); },
    ]);
    setFlag('sundayDone');
    setFlag('tired');
    // off she goes
    steffi.play(`${follower.key}-walk-down`);
    await new Promise(r => scene.tweens.add({ targets: steffi, y: steffi.y + 120 * k, alpha: 0, duration: 1600, onComplete: r }));
    steffi.destroy();
    scene.follower = null;
    await think(scene, player.sprite, { af: 'Ek raak nou nogals moeg. Tyd om huis toe te gaan en te gaan slaap.', en: "I'm getting rather tired now. Time to go home to bed." });
  });
}
