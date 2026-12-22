// The playthrough's own time (test/playthrough.mjs), put into the page before
// the game starts: the game's timers, frames and clocks all go by it, and it
// only moves when `clock.frame()` is called, so a week goes by as fast as the
// computer can play it, and the same way every time.
(() => {
  const FRAME = 1000 / 60;
  const realTimeout = window.setTimeout.bind(window);
  const start = Date.now();
  let now = 0;
  let ids = 0;
  let timers = new Map(); // id → { at, every, fn }
  let frames = new Map(); // id → fn

  const add = (fn, ms, every, args) => {
    const wait = Math.max(0, Number(ms) || 0);
    timers.set(++ids, { at: now + wait, every: every ? Math.max(1, wait) : 0, fn: () => fn(...args) });
    return ids;
  };
  window.setTimeout = (fn, ms, ...args) => add(fn, ms, false, args);
  window.setInterval = (fn, ms, ...args) => add(fn, ms, true, args);
  window.clearTimeout = (id) => { timers.delete(id); };
  window.clearInterval = window.clearTimeout;
  window.requestAnimationFrame = (fn) => { frames.set(++ids, fn); return ids; };
  window.cancelAnimationFrame = (id) => { frames.delete(id); };
  window.performance.now = () => now;
  Date.now = () => start + Math.round(now);

  // the same dice every time
  let seed = 20261222;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // let promises (and anything else really waiting) go on
  const channel = new MessageChannel();
  let resume = null;
  channel.port1.onmessage = () => { const r = resume; resume = null; r?.(); };
  const breathe = () => new Promise((r) => { resume = r; channel.port2.postMessage(0); });

  window.clock = {
    get now() { return now; },
    // really wait: for pictures to load, or the screen to be drawn
    really: ms => new Promise(r => realTimeout(r, ms)),
    async frame() {
      now += FRAME;
      for (;;) {
        let due = null;
        timers.forEach((t, id) => { if (t.at <= now && (!due || t.at < due.at)) due = { ...t, id }; });
        if (!due) break;
        if (due.every) timers.get(due.id).at = due.at + due.every;
        else timers.delete(due.id);
        due.fn();
      }
      const batch = [...frames.values()];
      frames = new Map();
      batch.forEach(fn => fn(now));
      await breathe();
    },
  };
})();
