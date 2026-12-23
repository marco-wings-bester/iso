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
  const linger = async (frames) => { for (let i = 0; i < frames; i++) await p.frame(); }; // (without tapping)
  const pic = async (name) => { if (opts.pictures) { await p.look(); await window.takePicture(name); } };

  // places on the maps
  const CAFE = [1000, 1450];
  const [STEFFI, MARINEL] = ['steffi', 'blue1'].map(id => window.johanTest.BEACH_HOUSES.find(h => h.id === id).area).map(a => [a.x + a.w / 2, a.y + a.h / 2]);
  const DERIK_FISHING = [294, 2460];
  const DERIK_FIRE = [1116, 1300];
  const DERIK_HOUSE = [900, 560];
  const FOUNTAIN = [770, 1360];
  const NEIGHBOUR = [690, 900];
  const FENCE = [246, 770];
  const PATCH = [730, 300];
  const TAILOR = [1100, 1600];
  const RESTAURANT = [1130, 1060];
  const OUPA = [1011, 1790];
  const cafe = async () => { await to('Beach'); await door('cafe', ...CAFE); };
  // a flag or two depends on what this player did
  const MINE = ['toldSarah', 'fenceCalled', 'fenceAsked', 'hammer', 'fenceFixed', 'coffeeDone', 'awake', 'metTokkie'];
  // everyone at the beach (Friday: nobody, in the rain)
  const atBeach = () => top().villagers.map(v => v.id);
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
      await to('Road');
      top().player.walkTo(350, 700);
      await until('the red-haired woman comes past', () => has('sawSteffi'));
      await linger(200);
      check(top().stranger?.active && top().stranger.x > 250, 'she never came down the road');
      await pic('tuesday-stranger');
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
      check(!has('tired'), 'he is tired before the eggs are sold');
      await enter('house');
      await use('sleep');
      check(p.day() === 2, 'he slept without Derik’s R15');
      await to('Town');
      await tap(...NEIGHBOUR);
      check(!has('eggsSold'), 'she bought eggs he does not have');
      await view(s => s.view === 'coop', async (v) => {
        await pic('wednesday-eggs');
        for (let i = 0; i < 3; i++) {
          await settle(300);
          const hen = v.hens.find(h => h.eggs);
          v.input.emit('pointerdown', { worldX: hen.img.x, worldY: hen.img.y - 6, x: 0, y: 0 });
          await settle(700);
        }
        await until('a dozen eggs', () => has('eggs'));
      });
      await to('Town');
      await tap(...NEIGHBOUR, () => /gestuur|godsend/.test(top().thought?.text ?? ''), 'the neighbour wants his eggs');
      await linger(20);
      await pic('wednesday-neighbour');
      await until('the neighbour buys his eggs', () => has('eggsSold'));
      await settle();
      check(has('tired') && has('choresDone'), 'the day’s work is not done with the eggs sold');
      await sleep();
    },
    async function thursday() {
      if (opts.told) {
        await to('Road');
        await tap(...FENCE, () => has('fenceAsked'), 'Pieter at his fence');
        await settle();
        await pic('thursday-fence');
        await enter('shed');
        await use('hammer', 'hammer');
        await to('Road');
        await tap(...FENCE, () => has('fenceFixed'), 'the fence mended');
        await settle();
        await pic('thursday-fence-mended');
      }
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
      await to('Beach');
      check(!atBeach().length, `out at the beach in the rain: ${atBeach()}`);
      await to('Derik');
      await door('derik', ...DERIK_HOUSE);
      await until('coffee with Derik and Abraham', () => has('metAbraham'));
      await to('Town');
      await tap(...FOUNTAIN, () => has('fountainLooked'), 'the dry fountain');
      await to('Derik');
      await door('derik', ...DERIK_HOUSE);
      await use('derikBooks', 'dowsePlan');
      await settle();
      await enter('house');
      await use('sleep');
      check(p.day() === 4, 'he slept before his tools were ready');
      await enter('shed');
      await use('saw', 'saw');
      await use('shovel', 'shovel');
      await settle();
      await sleep();
    },
    async function saturday() {
      const heard = p.lines.length;
      await to('River');
      await tap(586, 1450, () => has('dateSteffi'), 'Steffi at the river');
      check(p.lines.slice(heard).some(l => /pienk huis|pink house/.test(l.text)), 'Steffi never says where she lives');
      await tap(1110, 1480, () => has('willowStick'), 'the willow');
      await to('Town');
      await tap(...FOUNTAIN, () => has('foundLeak'), 'dowsing');
      await settle();
      await tap(...PATCH, () => p.place() === 'View', 'digging down to the spring');
      await settle();
      await pic('saturday-spring');
      for (let i = 0; i < 3; i++) {
        const { pts } = top().roots[0];
        top().input.emit('pointerdown', { worldX: pts[6].x, worldY: pts[6].y, x: 0, y: 0 });
        if (i < 2) await settle(700);
      }
      await until('the water wells up', () => has('springClear'));
      await until('the letters in the stone', () => !!top().caption);
      await linger(20);
      await pic('saturday-letters');
      await until('the fountain runs', () => has('fountainFixed'));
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
      // (the tuxedo back to Faan first thing; or he forgets, and Faan asks him
      // about it at the party)
      if (opts.told) await use('tux', 'tuxTaken');
      await cafe();
      await use('counter', 'saltBack');
      const heard = p.lines.length;
      if (opts.told) {
        await to('Town');
        await door('tailor', ...TAILOR);
        await use('faan', 'tuxBack');
        await use('suits');
        await use('cubicle');
        never(/myne is die deftigste|mine is the smartest|oorpak kan maar hier|overalls can wait/, 'he talks as if he is in the tuxedo', heard);
      }
      await to('Beach');
      await tap(...DERIK_FISHING);
      never(/aangetrek|dressed/, 'Derik talks as if he is in the tuxedo', heard);
      await tap(...STEFFI, () => has('teaSteffi'), 'Steffi comes along');
      await door('marinel', ...MARINEL);
      await until('tea at Marinel’s', () => has('teaDone'));
      await to('Church');
      await tap(...OUPA, () => p.place() === 'View', 'at his oupa’s grave');
      await settle();
      await p.away();
      await until('a word at the grave', () => has('graveDone'));
      await settle(300);
      await pic('sunday-dusk');
      if (!opts.told) {
        // the game closed and opened again before the party: he's back on the
        // farm, can't sleep for the music, and comes to it by the other road,
        // on his bicycle, Steffi with him still
        top().scene.start('Game', { fresh: true });
        await until('back on the farm', () => p.place() === 'Game');
        await settle();
        await enter('house');
        const before = p.lines.length;
        await use('sleep');
        check(p.day() === 6 && p.lines.slice(before).some(l => /music|musiek/.test(l.text)), 'he can go to bed without the party');
        await to('Game');
        const left = top().parkedBike; // (outside the house, since Tuesday; or else in the barn)
        if (left) await tap(left.x, left.y, () => !top().parkedBike, 'on his bicycle');
        else {
          await enter('barn');
          await use('bike', () => p.place() === 'Game');
        }
        await to('Road');
        check(top().player.texture === 'player-bike', 'he is not on his bicycle');
      }
      await until('the party at the fountain', () => p.place() === 'Town' && top().guests && top().busy, { again: () => { const s = top(); if (s.ends?.town) s.input.emit('pointerdown', { worldX: s.ends.town.x, worldY: s.ends.town.y, x: 0, y: 0 }); }, quiet: 200 });
      await until('everyone at the fountain', () => /Hiep|Hip/.test(top().thought?.text ?? ''));
      await linger(40);
      await pic('sunday-party');
      await until('the dance', () => /ysbaan|ice rink/.test(top().thought?.text ?? ''));
      await until('the dance', () => !top().thought);
      await linger(150);
      await pic('sunday-dance');
      check(has('sundayDone') && top().busy, 'the dance is not the last of it');
      check(p.lines.slice(heard).some(l => /my tuxedo/.test(l.text)) === !opts.told, 'Faan and his tuxedo, at the party');
      const spoken = p.lines.length;
      const hurry = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'n' }));
      await until('the end of the week', () => document.querySelector('.week-done button'), { again: hurry, quiet: 200, seconds: 60 });
      check(p.place() === 'Town' && p.lines.length === spoken, 'something comes between the dance and the end');
      await pic('the-end');
      document.querySelector('.week-done button').click();
      const newWeek = () => until('a new week', () => p.day() === 0 && !has('sundayDone') && p.place() === 'Game', { seconds: 30 });
      await newWeek();
      if (!opts.told) {
        // the game closed at the end, and opened again: it's still the end
        state.startDay(6);
        ['graveDone', 'sundayDone'].forEach(f => state.setFlag(f));
        await until('the last night to clear away', () => !document.querySelector('#night'));
        top().scene.start('Game', { fresh: true });
        await until('the end again', () => document.querySelector('.week-done button'), { again: hurry, quiet: 200, seconds: 60 });
        document.querySelector('.week-done button').click();
        await newWeek();
      }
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
    if (n > 0 && !opts.select && !opts.only) p.compare(n, MINE);
    const t = window.clock.now;
    await days[n]();
    window.progress?.(`day ${n} done: ${Math.round((window.clock.now - t) / 1000)} s of play`);
  }
  return { problems: p.problems, lines: p.lines };
};
