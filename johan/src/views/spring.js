import { hash, band, noise, pixels, limb, ellipse, OUTLINE, GRASS, GRASS_HI } from './art.js';
import { setFlag } from '../state.js';

// Down in the hole Johan has dug at the wet patch in town (src/fountainFix.js):
// the spring that feeds the fountain, an old round eye built of dressed
// stone, choked with roots. Tapping each root, he chops it through with the
// spade; with the last one gone the water wells up clear and runs off down
// its stone channel to the square, washing the mud off the big stone at the
// front: letters cut in it, "J. d. W. 1958". Johannes de Wet: his oupa built
// it ('springClear').

const EARTH = [[44, 27, 15], [62, 39, 22], [84, 54, 31], [108, 72, 43], [130, 90, 56]];
const STONE = [[70, 68, 68], [100, 98, 96], [130, 128, 122], [160, 158, 150], [186, 184, 174]];
const WATER = [[20, 52, 76], [30, 78, 110], [48, 110, 146], [84, 150, 184], [170, 218, 236]];
const ROOT = [[60, 38, 22], [90, 58, 34], [122, 82, 50], [152, 108, 68]];
const MUD = [[52, 32, 18], [70, 44, 25], [90, 58, 34]];

// The letters, cut pixel by pixel.
const LETTERS = {
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  d: ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  '.': ['.', '.', '.', '.', '.', '.', '#'],
  ' ': ['..'],
  1: ['.#.', '##.', '.#.', '.#.', '###'],
  9: ['###', '#.#', '###', '..#', '###'],
  5: ['###', '#..', '###', '..#', '###'],
  8: ['###', '#.#', '###', '#.#', '###'],
};

const clamp = v => Math.max(0, Math.min(1, v));

function geometry(w, h) {
  const cx = Math.round(w / 2);
  const cy = Math.round(h * 0.38);
  return { cx, cy, rx: 42, ry: 33, stone: { x: cx - 50, y: cy + 47, w: 100, h: 34 }, channel: { x: cx - 13, y: cy + 80, w: 26 } };
}

function cut(ctx, text, cx, y, s) {
  const rows = [...text].map(c => LETTERS[c]);
  const width = rows.reduce((n, r) => n + (r[0].length + 1) * s, -s);
  let x = Math.round(cx - width / 2);
  rows.forEach((r) => {
    r.forEach((row, ry) => [...row].forEach((c, rx) => {
      if (c !== '#') return;
      ctx.fillStyle = '#c4c2b6'; // the light on its lower edge
      ctx.fillRect(x + rx * s, y + ry * s + 1, s, s);
    }));
    r.forEach((row, ry) => [...row].forEach((c, rx) => {
      if (c !== '#') return;
      ctx.fillStyle = '#35322f';
      ctx.fillRect(x + rx * s, y + ry * s, s, s);
    }));
    x += (r[0].length + 1) * s;
  });
}

// A dressed stone: lit from above, a dark joint round it.
function block(ctx, x, y, w, h, seed) {
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const corner = (px < 2 || px > w - 3) && (py < 2 || py > h - 3) && Math.min(px, w - 1 - px) + Math.min(py, h - 1 - py) < 2;
      if (corner) continue;
      const edge = px === 0 || py === 0 || px === w - 1 || py === h - 1;
      const b = 0.62 - (py / h) * 0.3 + (py < 3 ? 0.25 : 0) - (py > h - 4 ? 0.2 : 0) + (noise(px / 5 + seed * 9, py / 4) - 0.5) * 0.35;
      const c = edge ? OUTLINE : band(STONE, clamp(b), x + px, y + py);
      ctx.fillStyle = typeof c === 'string' ? c : `rgb(${c})`;
      ctx.fillRect(x + px, y + py, 1, 1);
    }
  }
}

function draw(ctx, w, h) {
  const { cx, cy, rx, ry, stone, channel } = geometry(w, h);
  // the hole: grass round its ragged edge, then the cut side of it, and the
  // wet earth at the bottom
  const depth = (x, y) => {
    const dx = Math.abs(x - cx) / (w / 2);
    const top = y / 34;
    const bottom = (h - 1 - y) / 26;
    const side = (1.06 - dx) * 5.5;
    return Math.min(top, bottom, side) + (noise(x / 7, y / 7) - 0.5) * 0.7;
  };
  pixels(ctx, w, h, (x, y) => {
    const d = depth(x, y);
    if (d < 0.42) return hash(x >> 1, y) > 0.9 ? GRASS_HI : GRASS[Math.floor(hash(x, y >> 1) * 3)];
    if (d < 0.5) return [60, 92, 36];
    if (d < 1) return band(EARTH, clamp(1.15 - (d - 0.5) * 1.3 + (noise(x / 4, y / 3) - 0.5) * 0.5), x, y);
    if (d < 1.08) return EARTH[0];
    const wet = Math.hypot((x - cx) / rx, (y - cy) / ry);
    return band(EARTH, clamp(0.28 + Math.min(0.32, wet * 0.12) + (noise(x / 9, y / 7) - 0.5) * 0.45 + (hash(x, y) - 0.5) * 0.12), x, y);
  });
  // blades of grass hanging over it, and pebbles in the earth
  for (let i = 0; i < w; i += 3) {
    let y = 0;
    while (y < h && depth(i, y) < 0.42) y++;
    if (y < 60 && y > 2 && hash(i, 3) > 0.35) {
      ctx.fillStyle = `rgb(${GRASS[i % 3]})`;
      ctx.fillRect(i, y - 1, 1, 2 + Math.floor(hash(i, 7) * 5));
    }
  }
  for (let i = 0; i < 46; i++) {
    const x = hash(i, 1) * w;
    const y = hash(i, 2) * h;
    if (depth(x, y) < 1.2) continue;
    const r = 1.4 + hash(i, 4) * 2;
    ellipse(ctx, x, y, r + 0.8, r * 0.75 + 0.6, () => EARTH[0]);
    ellipse(ctx, x, y - 0.4, r, r * 0.7, (u, v) => (v < -0.1 ? [150, 128, 100] : [112, 92, 68]));
  }
  // its channel, down towards the square (dry still), a course of stones on each side
  for (let y = channel.y, i = 0; y < h + 12; y += 13, i++) {
    block(ctx, channel.x - 13, y, 14, 13, i + 20);
    block(ctx, channel.x + channel.w - 1, y + (i % 2 ? 0 : 1), 14, 13, i + 40);
  }
  for (let y = channel.y; y < h; y++) {
    for (let x = channel.x; x < channel.x + channel.w; x++) {
      const c = band(EARTH, clamp(0.12 + Math.abs(x - cx) / 60 + (noise(x / 3, y / 5) - 0.5) * 0.3), x, y);
      ctx.fillStyle = `rgb(${c})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // the ring of stones round the eye
  const n = 15;
  ellipse(ctx, cx, cy + 1, rx + 17, ry + 15, () => [34, 21, 12]);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * (rx + 8);
    const y = cy + Math.sin(a) * (ry + 7);
    const sx = 10.6 - Math.abs(Math.cos(a)) * 1.6;
    const sy = 7.8 + Math.abs(Math.cos(a)) * 1.2;
    ellipse(ctx, x, y, sx, sy, () => [38, 24, 14]);
    ellipse(ctx, x, y - 0.3, sx - 1.2, sy - 1.2, (u, v, px, py) => band(STONE, clamp(0.55 - u * 0.15 - v * 0.42 + (noise(px / 4 + i * 5, py / 3) - 0.5) * 0.35), px, py));
    if (hash(i, 8) > 0.55) ellipse(ctx, x + 2, y + sy * 0.4, sx * 0.6, 2, (u, v, px, py) => (hash(px, py) > 0.35 ? [92, 118, 56] : null)); // moss
  }
  // the eye, choked with mud
  ellipse(ctx, cx, cy, rx, ry, () => [26, 16, 9]);
  ellipse(ctx, cx, cy + 1, rx - 2, ry - 2, (u, v, x, y) => band(EARTH, clamp(0.16 + v * 0.12 + (noise(x / 5, y / 4) - 0.5) * 0.4), x, y));
  // the big stone at the front, its letters
  block(ctx, stone.x, stone.y, stone.w, stone.h, 3);
  cut(ctx, 'J. d. W.', cx, stone.y + 6, 2);
  cut(ctx, '1958', cx, stone.y + 24, 1);
}

// The roots across it: each a crooked line from one side to the other (in
// radii from the middle), and how thick.
const ROOTS = [
  { a: [-1.4, -0.6], b: [1.35, -0.1], bend: 0.4, w: 4.6 },
  { a: [-1.25, 0.6], b: [1.4, 0.35], bend: -0.45, w: 4 },
  { a: [0.3, -1.45], b: [-0.3, 1.35], bend: 0.35, w: 5.2 },
];

// A see-through sheet over the whole view, in its pixels.
function sheet(scene, key, w, h, depth) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h);
  const img = scene.add.image(0, 0, key).setOrigin(0).setDepth(depth);
  const done = () => { tex.refresh(); tex.setFilter(1); }; // (nearest: crisp)
  return { ctx: tex.getContext(), img, done };
}

function animate(scene, w, h) {
  const { cx, cy, rx, ry, stone, channel } = geometry(w, h);
  // the water: how much of the eye it fills (`level`), and how far down the
  // channel it's run (`run`)
  scene.level = 0.3;
  scene.run = 0;
  const water = sheet(scene, 'spring-water', w, h, 2);
  const fill = () => {
    const { ctx } = water;
    const now = scene.time.now / 1000;
    ctx.clearRect(0, 0, w, h);
    const ax = (rx - 1) * scene.level;
    const ay = (ry - 1) * scene.level;
    ellipse(ctx, cx, cy, ax, ay, (u, v, x, y) => {
      const d = Math.hypot(u, v);
      const ring = Math.sin(d * 13 - now * 4) > 0.86 && d > 0.12 ? 0.3 : 0;
      const sky = Math.hypot((u + 0.35) / 0.42, (v + 0.45) / 0.2) < 1 ? 0.45 : 0;
      return band(WATER, clamp(0.55 - d * 0.5 + ring + sky + (d > 0.93 ? 0.35 : 0)), x, y);
    });
    const to = channel.y + (h - channel.y) * scene.run;
    for (let y = channel.y; y < to; y++) {
      for (let x = channel.x + 1; x < channel.x + channel.w - 1; x++) {
        const side = Math.abs(x - cx) / (channel.w / 2);
        const flow = noise(x / 2.4, y / 9 - now * 7) > 0.68 ? 0.4 : 0;
        ctx.fillStyle = `rgb(${band(WATER, clamp(0.5 - side * 0.35 + flow + (to - y < 4 && scene.run < 1 ? 0.5 : 0)), x, y)})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    water.done();
  };
  fill();
  scene.time.addEvent({ delay: 70, loop: true, callback: fill });
  // the roots
  scene.roots = ROOTS.map((o, n) => {
    const { ctx, img, done } = sheet(scene, `spring-root-${n}`, w, h, 5 + n);
    const A = { x: cx + o.a[0] * rx, y: cy + o.a[1] * ry };
    const B = { x: cx + o.b[0] * rx, y: cy + o.b[1] * ry };
    const len = Math.hypot(B.x - A.x, B.y - A.y);
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const s = i / 12;
      const off = Math.sin(s * Math.PI) * o.bend * ry * 0.5 + (hash(i, o.w) - 0.5) * 7;
      pts.push({ x: A.x + (B.x - A.x) * s - ((B.y - A.y) / len) * off, y: A.y + (B.y - A.y) * s + ((B.x - A.x) / len) * off });
    }
    const bark = up => (side, s, x, y) => `rgb(${band(ROOT, clamp(0.5 - side * up * 0.5 + (noise(x / 5, y / 2) - 0.5) * 0.5), x, y)})`;
    // (rootlets off it, then the root: outline first, so its joints don't show)
    [2, 5, 7, 10].forEach((i, j) => {
      const p = pts[i];
      limb(ctx, p.x, p.y, p.x + (j % 2 ? 8 : -6), p.y + 9 + hash(i, n) * 7, 1.6, () => `rgb(${ROOT[1]})`);
    });
    for (let i = 1; i < pts.length; i++) limb(ctx, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y, o.w + 1, () => OUTLINE);
    const up = Math.abs(B.x - A.x) > Math.abs(B.y - A.y) ? -1 : 1;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1];
      const q = pts[i];
      const shade = bark(up);
      for (let s = 0; s <= 1; s += 0.08) {
        ellipse(ctx, p.x + (q.x - p.x) * s, p.y + (q.y - p.y) * s, o.w, o.w, (u, v, x, y) => shade(up < 0 ? v : u, s, x, y));
      }
    }
    done();
    return { g: img, pts, w: o.w };
  });
  // the mud on the front stone, till it's washed clean: in four slabs, so it
  // comes away bit by bit
  scene.mud = [0, 1, 2, 3].map((n) => {
    const { ctx, img, done } = sheet(scene, `spring-mud-${n}`, w, h, 4);
    const x0 = stone.x - 4 + n * 27;
    for (let y = stone.y - 3; y < stone.y + stone.h + 6; y++) {
      for (let x = x0; x < x0 + 27; x++) {
        const inX = Math.min(x - stone.x + 5, stone.x + stone.w + 5 - x) / 9;
        const inY = Math.min(y - stone.y + 3, stone.y + stone.h + 6 - y) / 7;
        if (Math.min(1, inX) * Math.min(1, inY) + (noise(x / 6, y / 5) - 0.5) * 0.9 < 0.42) continue;
        const lump = noise(x / 7, y / 5) - noise(x / 7, (y - 2) / 5); // (lit from above)
        ctx.fillStyle = `rgb(${band(MUD, clamp(0.5 + lump * 2.6 + (noise(x / 3, y / 3) - 0.5) * 0.3), x, y)})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    done();
    return img;
  });
  scene.busy = true;
  scene.time.delayedCall(1100, () => {
    scene.busy = false;
    scene.say({ af: 'Dis ’n fonteinoog! Netjies met klip uitgebou, en stokoud. Maar die wortels het dit heeltemal toegegroei.', en: "It's the eye of a spring! Neatly built of stone, and ever so old. But the roots have choked it completely." });
  });
}

// Chopping the roots: tap one, and the spade goes through it.
function tap(scene, x, y) {
  if (!scene.roots.length) return false;
  const near = o => Math.min(...o.pts.map(p => Math.hypot(p.x - x, p.y - y)));
  const root = [...scene.roots].sort((a, b) => near(a) - near(b))[0];
  if (near(root) > 12) {
    scene.say({ af: 'Hierdie wortels moet eers uit.', en: 'These roots have to come out first.' });
    return true;
  }
  scene.roots = scene.roots.filter(o => o !== root);
  scene.busy = true;
  scene.cameras.main.shake(140, 0.008);
  for (let i = 0; i < 12; i++) {
    const c = scene.add.rectangle(x, y, 2, 1, i % 3 ? 0x6a4628 : 0xc89a68).setDepth(9);
    scene.tweens.add({ targets: c, x: x + (Math.random() - 0.5) * 60, y: y + (Math.random() - 0.7) * 50, angle: Math.random() * 360, alpha: 0, duration: 500 + Math.random() * 300, onComplete: () => c.destroy() });
  }
  scene.tweens.add({ targets: root.g, y: 16, alpha: 0, duration: 420, delay: 120, onComplete: () => root.g.destroy() });
  const left = scene.roots.length;
  scene.tweens.add({ targets: scene, level: 0.3 + (3 - left) * 0.12, duration: 500 });
  scene.time.delayedCall(560, () => {
    scene.busy = false;
    if (!left) wellUp(scene);
  });
  return true;
}

// All clear: the water wells up, and washes the stone clean.
function wellUp(scene) {
  scene.busy = true;
  scene.tweens.add({ targets: scene, level: 0.97, duration: 2200, ease: 'Sine.easeInOut' });
  scene.tweens.add({ targets: scene, run: 1, duration: 1400, delay: 1900, ease: 'Sine.easeIn' });
  scene.mud.forEach((m, i) => scene.tweens.add({ targets: m, y: 22, alpha: 0, duration: 800, delay: 900 + [0, 500, 250, 700][i], onComplete: () => m.destroy() }));
  scene.time.delayedCall(3300, () => {
    scene.busy = false;
    setFlag('springClear');
    scene.say({ af: 'Daar kom die water! En kyk… hier is letters in die klip gekap.', en: "Here comes the water! And look… there are letters cut in the stone." }, () => {
      scene.say({ af: 'J. d. W.… Johannes de Wet. Oupa! Oupa het hierdie fontein oopgegrawe, met dieselfde graaf.', en: 'J. d. W.… Johannes de Wet. Oupa! Oupa dug this spring open, with this very spade.' }, () => scene.close());
    });
  });
}

export default { draw, animate, tap };
