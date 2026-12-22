// The player in the playthrough (test/playthrough.mjs), put into the page: it
// plays by tapping, the way a person does. It taps where things are on the
// screen (the game's own tap handling does the rest), moves speech and
// thoughts along with a tap, picks replies, and waits. If something it's
// waiting for never comes, Johan's stuck, and it says where and when.
//
//   const p = await makePlayer({ pick })
//   await p.to('Beach')            walk there, along the roads
//   await p.enter('house')         into a building on the farm
//   await p.use('cook')            tap a spot in a room
//   await p.until('it bakes', () => p.has('baked'))
//
// Everything said is kept in `p.lines` ({ day, place, text }).
window.makePlayer = async function makePlayer({ pick = [] } = {}) {
  const { clock } = window;
  const RUNNING = 5;
  const LOADING = 3;
  const errors = window.playErrors;
  while (!window.johanTest) await clock.really(20);
  const { game, state, BUILDINGS, SPOTS } = window.johanTest;
  const lines = [];
  const problems = [];
  const has = state.hasFlag;
  const day = () => state.getValue('day') ?? 0;
  const running = key => game.scene.getScene(key)?.sys.settings.status === RUNNING;
  // where he is: a view or a talk over it, or else the place itself
  const PLACES = ['View', 'Talk', 'Interior', 'Game', 'Road', 'Beach', 'Town', 'Derik', 'River', 'Church'];
  const place = () => PLACES.find(running) ?? null;
  const top = () => { const k = place(); return k ? game.scene.getScene(k) : null; };
  const where = () => (place() === 'Interior' ? `Interior:${top().building}` : place());

  // (no need to draw it all; `look` does, for a picture of the screen. The
  // cameras still work out what they show: bubbles and taps go by that)
  const drawing = game.loop.callback;
  const undrawn = (time, delta) => {
    game.headlessStep(time, delta);
    game.scene.scenes.forEach((s) => { if (s.sys.settings.status === RUNNING) s.cameras.cameras.forEach(c => c.preRender()); });
  };
  game.loop.callback = undrawn;

  const stuck = (what) => {
    const s = top();
    const at = s?.player ? ` at ${Math.round(s.player.x)}, ${Math.round(s.player.y)}` : '';
    const last = lines.slice(-6).map(l => `      [${l.place}] ${l.text}`).join('\n');
    return new Error(`Stuck on day ${day()} in ${where()}${at}: ${what}\n    The last things said:\n${last}`);
  };

  const tapAt = (scene, x, y) => {
    const v = scene.cameras.main.worldView;
    // (a talk and a view are tapped in their own pixels)
    if (scene.map || scene.scene.key === 'Game') {
      if (!v.contains(x, y)) throw stuck(`a tap at ${Math.round(x)}, ${Math.round(y)} would be off the screen`);
    }
    scene.input.emit('pointerdown', { worldX: x, worldY: y, x, y });
  };

  // Speech, thoughts and replies: moved along with a tap. Returns whether
  // there was one.
  let wait = 0;
  let seen = null;
  const note = (what, text, name) => {
    if (seen === what) return;
    seen = what;
    lines.push({ day: day(), place: where(), text, name });
  };
  const choose = (options) => {
    const i = options.findIndex(o => pick.some(p => new RegExp(p).test(o)));
    return i < 0 ? 0 : i;
  };
  const attend = () => {
    const s = top();
    if (!s || s.leaving) return false;
    const key = s.scene.key;
    if (key === 'Talk') {
      if (s.full) note(`${s.queue.length}:${s.full}`, s.full);
      if (wait-- > 0) return true;
      wait = 10;
      if (s.choices) {
        const c = s.choices[choose(s.choices.map(o => JSON.stringify(o.say)))];
        tapAt(s, c.area.x + c.area.w / 2, c.area.y + c.area.h / 2);
      } else tapAt(s, s.scale.width / 2, s.scale.height * 0.6);
      return true;
    }
    const said = key === 'View' ? s.caption : s.thought;
    if (said) note(said, said.text, said.name);
    if (!said && !s.choice) return false;
    if (key === 'View' && s.busy) return true;
    if (wait-- > 0) return true;
    wait = 10;
    if (s.choice) {
      const b = s.choice.options[choose(s.choice.options.map(o => o.text))];
      s.input.emit('pointerdown', { worldX: b.x, worldY: b.y, x: b.x, y: b.y });
    } else {
      const v = s.cameras.main.worldView;
      s.input.emit('pointerdown', { worldX: v.x + 1, worldY: v.y + 1, x: 1, y: 1 });
    }
    return true;
  };

  const frame = async () => {
    if (game.scene.scenes.some(s => s.sys.settings.status === LOADING)) await clock.really(4);
    await clock.frame();
    if (errors.length) throw new Error(`The game broke on day ${day()} in ${where()}: ${errors[0]}`);
  };
  const active = () => {
    const s = top();
    if (!s) return true;
    if (s.leaving || s.busy || s.scene.key === 'Talk') return true;
    return !!(s.player && (s.player.route.length || s.player.onArrive));
  };

  // On with the game till `done()`; `again` (if given) is tried once more
  // each time nothing at all has been going on for a while.
  const until = async (what, done, { seconds = 90, again = null, quiet = 2500 } = {}) => {
    const end = clock.now + seconds * 1000;
    let still = 0;
    while (!done()) {
      if (clock.now > end) throw stuck(what);
      const up = attend();
      await frame();
      if (up || active()) still = 0;
      else still += 1000 / 60;
      if (again && still > quiet) {
        still = 0;
        again();
      }
    }
  };
  // …till nothing's been going on for `quiet` ms.
  const settle = async (quiet = 1500) => {
    let since = clock.now;
    const end = clock.now + 180000;
    while (clock.now - since < quiet) {
      if (clock.now > end) throw stuck('it never ends');
      if (attend() || active()) since = clock.now;
      await frame();
    }
  };

  // ── Getting about ──

  const mid = a => [a.x + a.w / 2, a.y + a.h / 2];
  const NEXT = {
    Game: () => 'Road',
    Road: d => ({ Game: 'farm', Beach: 'beach', River: 'river', Town: 'town', Church: 'town', Derik: 'derik' }[d]),
    Town: d => (d === 'Church' ? 'church' : 'crossroads'),
    Church: () => 'town',
    Beach: () => 'crossroads',
    River: () => 'crossroads',
    Derik: () => 'crossroads',
  };
  const out = async () => {
    const s = top();
    const { room } = s;
    await until(`out of ${where()}`, () => place() && place() !== 'Interior', {
      again: () => tapAt(s, room.door.x + room.door.w / 2, room.h - 2), quiet: 50, seconds: 60,
    });
  };
  const to = async (dest) => {
    for (let i = 0; i < 8 && place() !== dest; i++) {
      await settle(200);
      const from = place();
      if (from === dest) break;
      if (from === 'Interior') {
        await out();
        continue;
      }
      const s = top();
      const road = NEXT[from](dest);
      const tap = from === 'Game' ? () => tapAt(s, 384, 1345) : () => tapAt(s, s.ends[road].x, s.ends[road].y);
      await until(`from ${from} towards ${dest}`, () => place() && place() !== from, { again: tap, quiet: 100 });
    }
    if (place() !== dest) throw stuck(`never got to ${dest}`);
    await settle(1200);
  };
  // Into a building on the farm.
  const enter = async (id) => {
    if (where() === `Interior:${id}`) return;
    await to('Game');
    const s = top();
    await until(`into the ${id}`, () => where() === `Interior:${id}`, { again: () => tapAt(s, ...mid(BUILDINGS[id].area)), quiet: 100 });
    await settle(1200);
  };
  // Tap somewhere in a place, and see it through (or till `done`).
  const tap = async (x, y, done, what = `a tap at ${x}, ${y}`) => {
    await settle(200);
    const s = top();
    tapAt(s, x, y);
    if (done) await until(what, done, { again: () => top() === s && tapAt(s, x, y), quiet: 6000 });
    else await settle();
  };
  // Into a building off a map: tap it at (x, y).
  const door = async (id, x, y) => {
    await tap(x, y, () => where() === `Interior:${id}`, `into the ${id}`);
    await settle(1200);
  };
  // Use a spot in a room.
  const use = async (id, done) => {
    await settle(200);
    const spot = top().room.spots[id];
    if (!spot) throw stuck(`no spot '${id}' here`);
    await tap(...mid(spot.area), done && (() => (typeof done === 'string' ? has(done) : done())), `using '${id}'${typeof done === 'string' ? ` for '${done}'` : ''}`);
  };
  // Done looking at a view: a tap beside whatever's in it.
  const away = async () => {
    await until('looking away', () => place() !== 'View', {
      again: () => { const v = top(); if (v?.scene.key === 'View') v.input.emit('pointerdown', { worldX: -99, worldY: -99, x: 0, y: 0 }); }, quiet: 600,
    });
    await settle();
  };
  // Look at something on the farm (its view), `act` there, and look away.
  const view = async (match, act) => {
    await to('Game');
    const spot = SPOTS.find(match);
    const s = top();
    await until(`a look at the ${spot.view}`, () => place() === 'View', { again: () => tapAt(s, ...mid(spot.area)), quiet: 100 });
    await settle(1200);
    if (place() === 'View' && act) await act(top());
    await away();
  };
  // To bed, and through the night, to the next morning.
  const sleep = async () => {
    await enter('house');
    const today = day();
    await use('sleep', () => top()?.sleeper?.visible || document.querySelector('.nighttime'));
    await until('in bed', () => document.body.classList.contains('nighttime'), {
      again: () => { const s = top(); if (s?.sleeper?.visible) tapAt(s, 70, 90); }, quiet: 1500, seconds: 60,
    });
    const hurry = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'n' }));
    if (today === 6) return; // (Sunday: the end)
    await until('the night', () => day() === today + 1 && !document.body.classList.contains('nighttime') && !top()?.leaving, { again: hurry, quiet: 200 });
    await settle(1800);
  };

  // A picture of the screen, for a person to look at: drawn for real.
  const look = async () => {
    game.loop.callback = drawing;
    for (let i = 0; i < 4; i++) { await clock.frame(); await clock.really(60); }
    game.loop.callback = undrawn;
    await clock.really(120);
  };

  const check = (ok, what) => { if (!ok) problems.push(`Day ${day()}: ${what}`); };
  // Nothing said since line `from` may match `re`.
  const never = (re, what, from = 0) => {
    const l = lines.slice(from).find(o => re.test(o.text));
    if (l) problems.push(`Day ${l.day} in ${l.place}: ${what}: “${l.text}”`);
  };

  // The day select's story up to each morning (src/state.js), against what a
  // player's really done by then: `mine`, the flags only that player has.
  const compare = (n, mine) => {
    const now = Object.entries(JSON.parse(localStorage.getItem('farm-walk-story-v2')) ?? {}).filter(([, v]) => v === true).map(([k]) => k);
    const then = state.storyBefore(n);
    const missing = then.filter(f => !now.includes(f));
    const extra = now.filter(f => !then.includes(f) && !mine.includes(f));
    check(!missing.length, `the day select has these done, but they aren't: ${missing.join(', ')}`);
    check(!extra.length, `these are done, but the day select doesn't have them: ${extra.join(', ')}`);
  };

  return {
    compare,
    game, state, lines, problems, has, day, place, where, top, until, settle, to, out, enter, tap, door, use, view, away, sleep, look, check, never, frame, attend,
  };
};
