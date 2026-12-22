// The week, played (test/playthrough.mjs): what a player does each day, from
// Monday at the gate to Sunday night, tap by tap (test/player.js). A day's
// script says what the day needs; if the story changes, so does this.
//
// `opts`: { told: owns up to Wiesie about the chest, select: each day begun
// from the day select instead of the night before it, picture(name) }.
window.playWeek = async function playWeek(opts) {
  const p = await window.makePlayer({
    pick: opts.told ? ['kan nie vir jou jok', "can't lie to you"] : [],
  });
  const { has, use, view, enter, tap, door, to, sleep, until, settle, check, never, top, state, game } = p;
  const pic = async (name) => { if (opts.pictures) { await p.look(); await window.takePicture(name); } };

  // places on the maps
  const CAFE = [1000, 1450];
  const [STEFFI, MARINEL] = ['steffi', 'blue1'].map(id => window.johanTest.BEACH_HOUSES.find(h => h.id === id).area).map(a => [a.x + a.w / 2, a.y + a.h / 2]);
  const DERIK_FISHING = [294, 2460];
  const DERIK_FIRE = [1116, 1300];
  const DERIK_HOUSE = [900, 560];
  const FOUNTAIN = [770, 1360];
  const PATCH = [730, 300];
  const TAILOR = [1100, 1600];
  const RESTAURANT = [1130, 1060];
  const OUPA = [1011, 1790];
  const cafe = async () => { await to('Beach'); await door('cafe', ...CAFE); };
  const catchHens = (done, n = 2) => async (v) => {
    for (let i = 0; i < n; i++) {
      await settle(300);
      const hen = v.hens.at(0);
      v.input.emit('pointerdown', { worldX: hen.img.x, worldY: hen.img.y - 4, x: 0, y: 0 });
      await settle(900);
    }
    await until('two hens', () => has(done));
  };

  const days = [
    async function monday() {
      await enterLocked();
      await view(s => s.view === 'tractor', async (v) => {
        v.input.emit('pointerdown', { worldX: v.key.x, worldY: v.key.y + 6, x: 0, y: 0 });
        await until('the house key', () => has('key'));
      });
      await enter('house');
      await use('read', 'read');
      await enter('shed');
      await use('picker', 'picker');
      await view(s => s.view === 'apple', async (v) => {
        const a = v.apples[0];
        v.input.emit('pointerdown', { worldX: a.x, worldY: a.y + 5, x: 0, y: 0 });
        await until('an apple', () => has('apple'));
        await settle();
      });
      await enter('house');
      await use('cook', 'baked');
      await use('eat', 'ate');
      await settle();
      await sleep();
    },
    async function tuesday() {
      await to('Game');
      await tap(410, 1200, () => has('gavePie'), 'Pieter at the gate');
      await settle();
      await enter('house');
      await until('Pieter eats the pie, and a knock', () => has('sarahKnocked'), { seconds: 120 });
      await settle();
      await use('hide', 'sarahVisited');
      check(has('toldSarah') === !!opts.told, 'the reply about Pieter in the chest went the wrong way');
      await use('hide', 'chestStuck');
      await enter('shed');
      await use('crowbar', 'crowbar');
      await enter('house');
      await use('hide', 'bobHome');
      await settle();
      await cafe();
      await use('counter', 'noCash');
      await to('Beach');
      await tap(...DERIK_FISHING, () => has('loan'), 'Derik lends him R15');
      await cafe();
      await use('counter', 'coffee');
      await to('Beach');
      await enter('barn');
      await use('bike', () => p.place() === 'Game');
      for (let i = 0; i < 4 && !has('tired'); i++) { await to('Beach'); await to('Game'); } // (a good long ride)
      check(has('tired'), 'the bike ride never tires him');
      await sleep();
    },
    async function wednesday() {
      await enter('house');
      await use('keys', 'tractorKeys');
      await view(s => s.view === 'tractor', () => until('the land ploughed', () => has('plowed')));
      await view(s => s.id === 'wellTop', () => until('water', () => has('wellTop')));
      await view(s => s.id === 'wellBottom', () => until('the dry well', () => has('wellBottom')));
      await enter('shed');
      await use('rod', 'rod');
      await view(s => s.view === 'pond', () => until('the shoe', () => has('shoe')));
      await view(s => s.id === 'wellBottom', () => until('the well works', () => has('wellFixed')));
      await settle();
      await sleep();
    },
    async function thursday() {
      await to('Derik');
      await tap(...DERIK_FIRE, () => has('needMeat'), 'Derik by his fire');
      await enter('shed');
      await use('knife', 'knife');
      await view(s => s.view === 'coop', catchHens('chickens'));
      await to('Derik');
      await tap(...DERIK_FIRE, () => has('needSalt'), 'the chicken on the fire');
      await enter('house');
      await use('cook', 'noSaltHome');
      await cafe();
      await use('counter', 'salt');
      await to('Derik');
      await tap(...DERIK_FIRE, () => has('braaiDone'), 'the braai');
      await settle();
      await to('Beach');
      await tap(...CAFE);
      check(p.place() === 'Beach', 'the cafe is open on Thursday night');
      await sleep();
    },
    async function friday() {
      await enter('house');
      await use('hide', 'umbrella');
      await to('Derik');
      await door('derik', ...DERIK_HOUSE);
      await until('coffee with Derik and Abraham', () => has('metAbraham'));
      await to('Town');
      await tap(...FOUNTAIN, () => has('fountainLooked'), 'the dry fountain');
      await to('Derik');
      await door('derik', ...DERIK_HOUSE);
      await use('derikBooks', 'dowsePlan');
      await settle();
      await sleep();
    },
    async function saturday() {
      await enter('shed');
      await use('saw', 'saw');
      await to('River');
      await tap(586, 1450, () => has('dateSteffi'), 'Steffi at the river');
      await tap(1110, 1480, () => has('willowStick'), 'the willow');
      await to('Town');
      await tap(...FOUNTAIN, () => has('foundLeak'), 'dowsing');
      await enter('shed');
      await use('shovel', 'shovel');
      await to('Town');
      await tap(...PATCH, () => has('fountainFixed'), 'the fountain runs');
      await settle();
      await door('restaurant', ...RESTAURANT);
      await use('lize', 'tableBooked');
      await to('Town');
      await door('tailor', ...TAILOR);
      await use('faan', 'tuxAsked');
      await view(s => s.view === 'coop', catchHens('faanHens'));
      await view(s => s.view === 'veg', async (v) => {
        for (let i = 0; i < 20 && !has('tomatoes'); i++) {
          const b = v.tomatoes[0].getBounds();
          v.input.emit('pointerdown', { worldX: b.centerX, worldY: b.centerY, x: 0, y: 0 });
          await settle(600);
        }
        await settle();
      });
      await to('Town');
      await door('tailor', ...TAILOR);
      await use('faan', 'tuxedo');
      await settle();
      await to('Beach');
      await door('steffi', ...STEFFI);
      await until('a glass of wine', () => has('hadWine'));
      await use('portrait', 'dateGo');
      await to('Town');
      await door('restaurant', ...RESTAURANT);
      await until('dinner', () => has('walkHome'));
      await to('Beach');
      await tap(...STEFFI, () => has('dateDone'), 'goodnight at her door');
      await settle();
      await sleep();
    },
    async function sunday() {
      await enter('house');
      await use('saltPot', 'saltTaken');
      await use('tux', 'tuxTaken');
      await cafe();
      await use('counter', 'saltBack');
      await to('Beach');
      const heard = p.lines.length;
      await tap(...DERIK_FISHING);
      never(/aangetrek|dressed/, 'Derik talks as if he is in the tuxedo', heard);
      await tap(...STEFFI, () => has('teaSteffi'), 'Steffi comes along');
      await door('marinel', ...MARINEL);
      await until('tea at Marinel’s', () => has('teaDone'));
      await to('Church');
      await tap(...OUPA, () => p.place() === 'View', 'at his oupa’s grave');
      await settle();
      await p.away();
      await until('a word at the grave', () => has('sundayDone'));
      await settle();
      await to('Town');
      await door('tailor', ...TAILOR);
      await use('faan', 'tuxBack');
      await use('suits');
      await use('cubicle');
      never(/myne is die deftigste|mine is the smartest|oorpak kan maar hier|overalls can wait/, 'he talks as if he is in the tuxedo', heard);
      await sleep();
      const hurry = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'n' }));
      await until('the end of the week', () => document.querySelector('.week-done button'), { again: hurry, quiet: 200, seconds: 60 });
      await pic('the-end');
      document.querySelector('.week-done button').click();
      await until('a new week', () => p.day() === 0 && !has('key') && p.place() === 'Game', { seconds: 30 });
    },
  ];
  async function enterLocked() {
    await to('Game');
    const { area } = window.johanTest.BUILDINGS.house;
    await tap(area.x + area.w / 2, area.y + area.h / 2);
    check(p.place() === 'Game', 'the farmhouse is open without its key');
  }

  await until('the farm', () => p.place() === 'Game', { seconds: 30 });
  await settle();
  const only = opts.only ?? [0, 1, 2, 3, 4, 5, 6];
  for (const n of only) {
    if ((opts.select || opts.only) && n !== p.day()) {
      // from the day select, as when the two pine cones are found (src/menu.js)
      game.events.emit('days');
      document.querySelectorAll('#days .day-grid button')[n].click();
      await until(`day ${n} from the day select`, () => p.day() === n && p.place() === 'Game');
      await settle();
    }
    const t = window.clock.now;
    await days[n]();
    window.progress?.(`day ${n} done: ${Math.round((window.clock.now - t) / 1000)} s of play`);
  }
  return { problems: p.problems, lines: p.lines };
};
