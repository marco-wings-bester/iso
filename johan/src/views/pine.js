import Phaser from 'phaser';
import { obj } from '../pixelArt.js';
import { hash, mix, band, pixels, rgb, GRASS } from './art.js';

// Boer Johan by the big pine at the bottom right of the farm, looking at it:
// tiers of drooping boughs from above his view down to its trunk, needles
// under it, and pine cones lying about. Tapping a cone gives it a little
// hop. A secret: the bottom right cone, then the top right one, opens the
// day select (`scene.close` then the game event 'days', src/menu.js).
// A robin sits out on the boughs: it looks about, sings, hops to another
// bough now and then, and if he taps it, it flies off and comes back a
// little later. Anything else looks away.

const SKY = [[118, 176, 228], [140, 192, 236], [170, 210, 242], [204, 228, 246]];
const NEEDLES = [[22, 52, 32], [32, 72, 44], [46, 96, 56], [66, 124, 70], [96, 152, 86]];
const NEEDLE_EDGE = [16, 36, 22];
const BARK = [[150, 92, 58], [118, 70, 44], [82, 48, 30]];
const LITTER = [[176, 132, 80], [152, 110, 64], [126, 88, 50]];
const FAR_TREES = [[92, 140, 112], [78, 126, 100]];

// The cones: two rows, further away (higher, smaller) and nearer; the code
// is 'br' then 'tr'.
const CONES = [
  { id: 'tl', fx: 0.2, fy: 0.71 }, { id: 'tr', fx: 0.83, fy: 0.69 },
  { id: 'ml', fx: 0.32, fy: 0.84 }, { id: 'mr', fx: 0.64, fy: 0.87 },
  { id: 'bl', fx: 0.15, fy: 0.95 }, { id: 'br', fx: 0.85, fy: 0.95 },
];

function geometry(w, h) {
  const k = Math.min(w, h) / 160;
  const cx = Math.round(w / 2);
  const horizon = Math.round(h * 0.58);
  const foot = Math.round(h * 0.79);
  const tiers = Array.from({ length: 7 }, (_, i) => {
    const top = -0.08 * h + i * 0.09 * h;
    return { top, bottom: top + 0.17 * h, hw: Math.min(w * 0.5, (26 + 9 * i) * k), i };
  });
  const cones = CONES.map(c => ({ ...c, x: Math.round(w * c.fx), y: Math.round(h * c.fy), big: c.fy > 0.8 }));
  return { k, cx, horizon, foot, tiers, cones };
}

function draw(ctx, w, h) {
  const { k, cx, horizon, foot, tiers, cones } = geometry(w, h);
  const litter = (x, y) => ((x - cx) / (w * 0.46)) ** 2 + ((y - foot) / (h * 0.13)) ** 2 <= 1 + (hash(x >> 1, y) - 0.5) * 0.25;

  // sky, a far line of trees on the horizon, the grass, needles under the tree
  pixels(ctx, w, h, (x, y) => {
    if (y < horizon) {
      const far = horizon - (6 + 8 * Math.abs(Math.sin(x * 0.21)) + 5 * Math.abs(Math.sin(x * 0.07 + 1))) * k;
      if (y > far) return FAR_TREES[(x >> 1) % 3 === 0 ? 1 : 0];
      return band(SKY, y / horizon, x, y);
    }
    if (litter(x, y)) {
      const streak = hash(x >> 2, y) > 0.86 || hash(x, y >> 2) > 0.92;
      return streak ? [196, 156, 98] : band(LITTER, hash(x >> 1, y >> 1), x, y);
    }
    const t = (y - horizon) / (h - horizon);
    return band(GRASS, 1 - t * 0.9 + (hash(x >> 1, y >> 1) - 0.5) * 0.4, x, y);
  });

  // the trunk, roots spreading into the needles
  for (let y = Math.round(h * 0.42); y <= foot + 2 * k; y++) {
    const t = (y - h * 0.42) / (foot - h * 0.42);
    const half = (3.5 + 2.5 * t + (y > foot - 4 * k ? (y - foot + 4 * k) * 1.4 : 0)) * k;
    for (let x = Math.floor(cx - half - 1); x <= Math.ceil(cx + half + 1); x++) {
      const u = (x + 0.5 - cx) / half;
      if (Math.abs(u) > 1) continue;
      let c = Math.abs(u) > 1 - 1.2 / half ? [46, 29, 12] : BARK[u < -0.35 ? 0 : u > 0.4 ? 2 : 1];
      if (Math.abs(u) <= 0.8 && hash(x >> 1, Math.floor(y / (3 * k))) > 0.78) c = mix(c, [60, 34, 20], 0.5);
      ctx.fillStyle = rgb(c);
      ctx.fillRect(x, y, 1, 1);
    }
  }

  // the boughs, top tier first so the lower ones come in front: each tier a
  // row of drooping fans of needles, lit from the left, creased between
  tiers.forEach(({ top, bottom, hw, i }) => {
    const fans = 3 + i;
    const fw = (2 * hw) / fans;
    for (let y = Math.floor(top); y <= Math.ceil(bottom + 6 * k); y++) {
      const t = (y - top) / (bottom - top);
      if (t < 0) continue;
      const half = hw * (0.28 + 0.72 * Math.min(1, t));
      for (let x = Math.floor(cx - half - 1); x <= Math.ceil(cx + half + 1); x++) {
        const u = (x + 0.5 - cx) / half;
        if (Math.abs(u) > 1) continue;
        const fx = (x + 0.5 - (cx - hw)) / fw;
        const f = fx - Math.floor(fx); // across one fan, 0…1
        const end = bottom + Math.sin(Math.PI * f) * 4 * k + Math.abs(u) * 2 * k;
        if (y > end) continue;
        let c = NEEDLE_EDGE;
        const edge = Math.abs(u) > 1 - 1.3 / half || y > end - 1.2;
        const crease = (f < 0.07 || f > 0.93) && t > 0.45;
        if (!edge && !crease) {
          let l = 0.62 - 0.35 * u - 0.45 * Math.max(0, t - 0.5) + (0.5 - f) * 0.25;
          if (hash((x + y) >> 1, y >> 2) > 0.8) l += 0.16; // needles catching the light…
          if (hash((x - y) >> 1, y >> 2) > 0.84) l -= 0.16; // …and in shadow
          c = band(NEEDLES, Math.max(0, Math.min(1, l)), x, y);
        } else if (crease && !edge) {
          c = NEEDLES[0];
        }
        ctx.fillStyle = rgb(c);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // little shadows where the cones lie
  cones.forEach(({ x, y, big }) => {
    ctx.fillStyle = 'rgba(40, 30, 16, 0.35)';
    ctx.fillRect(Math.round(x - (big ? 4 : 3) * k), y - 1, Math.round((big ? 9 : 6) * k), Math.max(1, Math.round(k)));
  });
}

// A pine cone: rows of woody scales, lit from the left.
function coneTexture(scene, key, w, h) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w + 2, h + 2);
  obj(tex.getContext(), 1, 1, w, h, (r) => {
    for (let y = 0; y < h; y++) {
      const half = (w / 2) * Math.sin(Math.PI * Math.min(1, (y + 1.2) / (h + 0.4)));
      const x0 = Math.round(w / 2 - half);
      const x1 = Math.round(w / 2 + half);
      for (let x = x0; x < x1; x++) {
        const scale = (x + (y % 2) * 1) % 2 === 0;
        r(x, y, 1, 1, y % 2 === 1 && scale ? '#5a3418' : x < w / 2 ? '#b07a44' : '#8c5c32');
      }
    }
    r(Math.floor(w / 2), 0, 1, 1, '#d09a5c');
  });
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return key;
}

// Where the robin can sit: out on a bough of tiers 2–5, left or right, on
// the top of its needles just in from the tip.
function perches(w, h) {
  const { k, cx, tiers } = geometry(w, h);
  const out = [];
  [2, 3, 4, 5].forEach(i => [-1, 1].forEach(side => {
    const { top, bottom, hw } = tiers[i];
    const u = 0.74;
    out.push({ x: Math.round(cx + side * u * hw), y: Math.round(top + ((u - 0.28) / 0.72) * (bottom - top) + 1.5 * k) });
  }));
  return out;
}

// The robin, the farm's bird (src/ambient.js) seen up close, facing right:
// 0 perched, 1 singing, 2–3 flying.
const BIRD_W = 11;
const BIRD_H = 8;
function birdTexture(scene) {
  const key = 'pov-robin';
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const fw = BIRD_W + 2;
  const fh = BIRD_H + 2;
  const tex = scene.textures.createCanvas(key, fw * 4, fh);
  const ctx = tex.getContext();
  const BR = '#8c5430', BRd = '#5e3820', OR = '#e8703a', ORd = '#c85a2a', PALE = '#e8d4b4', EYE = '#1a1008', BEAK = '#f0c040', LEG = '#c08040';
  const body = (r) => {
    r(2, 2, 6, 4, BR); r(3, 5, 4, 1, PALE); r(6, 3, 2, 3, OR); r(5, 4, 1, 1, ORd);
  };
  const head = (r, open) => {
    r(6, 0, 3, 3, BR); r(7, 2, 2, 1, OR); r(7, 1, 1, 1, EYE);
    if (open) { r(9, 0, 1, 1, BEAK); r(9, 2, 1, 1, BEAK); } else r(9, 1, 1, 1, BEAK);
  };
  const frames = [
    r => { r(0, 3, 2, 1, BRd); r(0, 4, 3, 1, BRd); body(r); r(3, 3, 3, 1, BRd); head(r, false); r(4, 6, 1, 2, LEG); r(6, 6, 1, 2, LEG); },
    r => { r(0, 2, 2, 1, BRd); r(0, 3, 3, 1, BRd); body(r); r(3, 3, 3, 1, BRd); head(r, true); r(4, 6, 1, 2, LEG); r(6, 6, 1, 2, LEG); },
    r => { r(0, 3, 3, 1, BRd); body(r); r(2, 0, 2, 2, BRd); r(3, 1, 3, 2, BRd); head(r, false); },
    r => { r(0, 3, 3, 1, BRd); body(r); r(3, 5, 3, 2, BRd); r(4, 7, 2, 1, BRd); head(r, false); },
  ];
  frames.forEach((paint, i) => {
    obj(ctx, i * fw + 1, 1, BIRD_W, BIRD_H, paint);
    tex.add(i, 0, i * fw, 0, fw, fh);
  });
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return key;
}

function robin(scene, w, h, k) {
  const key = birdTexture(scene);
  const spots = perches(w, h);
  let at = spots[3];
  const bird = scene.add.sprite(at.x, at.y, key, 0).setOrigin(0.5, 1).setScale(k).setDepth(5);
  const state = { bird, away: false, flying: false, timer: null };
  scene.robin = state;

  const fly = (from, to, arc, ms, then) => {
    state.flying = true;
    bird.setFlipX(to.x < from.x);
    let flap = 0;
    scene.tweens.addCounter({
      from: 0, to: 1, duration: ms, ease: 'Sine.easeInOut',
      onUpdate: (tw) => {
        const t = tw.getValue();
        bird.setPosition(Math.round(from.x + (to.x - from.x) * t), Math.round(from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * arc));
        bird.setFrame(2 + ((flap++ >> 2) % 2));
      },
      onComplete: () => { state.flying = false; bird.setFrame(0); then?.(); },
    });
  };

  const sing = () => {
    let n = 0;
    scene.time.addEvent({
      delay: 160, repeat: 5,
      callback: () => {
        if (state.flying || state.away) return;
        bird.setFrame(n++ % 2 ? 0 : 1);
        if (n % 2) note();
      },
    });
  };
  const note = () => {
    const dir = bird.flipX ? -1 : 1;
    const x = bird.x + dir * 5 * k;
    const y = bird.y - 8 * k;
    const s = Math.max(1, Math.round(k));
    const g = scene.add.container(x, y).setDepth(6);
    g.add(scene.add.rectangle(0, 0, 2 * s, s, 0xffffff).setOrigin(0));
    g.add(scene.add.rectangle(s, -2 * s, s, 2 * s, 0xffffff).setOrigin(0));
    scene.tweens.add({ targets: g, x: x + dir * 6 * k, y: y - 8 * k, alpha: 0, duration: 900, onComplete: () => g.destroy() });
  };

  // Now and then: look the other way, sing, bob, or hop to another bough.
  const idle = () => {
    state.timer = scene.time.delayedCall(1400 + Math.random() * 2200, () => {
      if (!state.away && !state.flying) {
        const r = Math.random();
        if (r < 0.3) bird.setFlipX(!bird.flipX);
        else if (r < 0.6) sing();
        else if (r < 0.8) {
          const next = Phaser.Utils.Array.GetRandom(spots.filter(p => p !== at));
          const from = at;
          at = next;
          fly(from, next, 10 * k, 700 + Math.abs(next.x - from.x) * 6, () => bird.setFlipX(Math.random() < 0.5));
        } else {
          scene.tweens.add({ targets: bird, y: bird.y - k, duration: 90, yoyo: true, repeat: 1 });
        }
      }
      idle();
    });
  };
  idle();

  // Startled: off over the top of the view, back a while later.
  state.startle = () => {
    state.away = true;
    const from = { x: bird.x, y: bird.y };
    const side = Math.random() < 0.5 ? -1 : 1;
    fly(from, { x: side < 0 ? -12 * k : w + 12 * k, y: -10 * k }, 6 * k, 900, () => {
      bird.setVisible(false);
      scene.time.delayedCall(4000 + Math.random() * 4000, () => {
        at = Phaser.Utils.Array.GetRandom(spots);
        const back = side < 0 ? w + 12 * k : -12 * k;
        bird.setVisible(true).setPosition(back, -10 * k);
        fly({ x: back, y: -10 * k }, at, -8 * k, 1400, () => { state.away = false; });
      });
    });
  };
}

function animate(scene, w, h) {
  const { k, cones, horizon } = geometry(w, h);
  robin(scene, w, h, k);
  const big = coneTexture(scene, 'pov-cone', Math.round(8 * k), Math.round(11 * k));
  const small = coneTexture(scene, 'pov-cone-far', Math.round(6 * k), Math.round(8 * k));
  scene.cones = cones.map(c => ({ ...c, img: scene.add.image(c.x, c.y, c.big ? big : small).setOrigin(0.5, 1).setDepth(5) }));
  scene.coneCode = null;

  // now and then a needle drifts down
  scene.time.addEvent({
    delay: 700,
    loop: true,
    callback: () => {
      const x = w * (0.2 + Math.random() * 0.6);
      const n = scene.add.rectangle(Math.round(x), Math.round(h * (0.1 + Math.random() * 0.3)), 1, Math.max(2, Math.round(2 * k)), 0x6a4a2a).setOrigin(0).setDepth(6);
      scene.tweens.add({
        targets: n, y: horizon + Math.random() * (h - horizon), x: x + (Math.random() - 0.5) * 20 * k, angle: 90,
        duration: 2600 + Math.random() * 1200, onComplete: () => n.destroy(),
      });
    },
  });
}

// Tapping the robin: it flies off. Tapping a cone: it hops; the bottom
// right one and then the top right one open the day select. Anything else
// isn't ours: the view closes.
function tap(scene, x, y) {
  const { k } = geometry(scene.pov.w, scene.pov.h);
  const robinAt = scene.robin;
  if (robinAt && !robinAt.away && !robinAt.flying && Math.hypot(robinAt.bird.x - x, robinAt.bird.y - 4 * k - y) < 9 * k) {
    robinAt.startle();
    return true;
  }
  const cone = scene.cones.find(c => Math.hypot(c.x - x, c.y - (c.big ? 5 : 3.5) * k - y) < (c.big ? 9 : 7) * k);
  if (!cone) return false;
  scene.tweens.killTweensOf(cone.img);
  cone.img.setY(cone.y);
  scene.tweens.add({ targets: cone.img, y: cone.y - 3 * k, duration: 120, yoyo: true, ease: 'Quad.easeOut' });
  if (cone.id === 'tr' && scene.coneCode === 'br') {
    scene.coneCode = null;
    scene.busy = true; // no looking away meanwhile
    sparkle(scene, cone, k);
    scene.time.delayedCall(450, () => scene.close(() => scene.game.events.emit('days')));
  } else {
    scene.coneCode = cone.id === 'br' ? 'br' : null;
  }
  return true;
}

function sparkle(scene, cone, k) {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const s = scene.add.rectangle(cone.x, cone.y - 5 * k, Math.max(1, k), Math.max(1, k), i % 2 ? 0xfff3a0 : 0xffffff).setDepth(8);
    scene.tweens.add({ targets: s, x: cone.x + Math.cos(a) * 12 * k, y: cone.y - 5 * k + Math.sin(a) * 12 * k, alpha: 0, duration: 450, onComplete: () => s.destroy() });
  }
}

export default { draw, animate, tap };
