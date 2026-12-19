import { hash, band, pixels, rgb, ellipse, OUTLINE } from './art.js';
import { t } from '../i18n.js';
import { FONT } from '../bubble.js';

// Johan at his oupa's grave in the churchyard (ChurchScene): the dark
// headstone with its cross before him, the words cut in it, red flowers in
// front, the grass round it. He has a quiet word with his oupa; tapping
// again looks away.

const GRASS = [[86, 130, 52], [104, 150, 60], [124, 168, 72], [146, 186, 86]];
const STONE = [[70, 70, 78], [92, 92, 100], [112, 112, 120], [134, 134, 142]];

function geometry(w, h) {
  const k = Math.min(w, h) / 160;
  const sw = Math.round(86 * k);           // the stone's width
  const sx = Math.round(w / 2 - sw / 2);
  const top = Math.round(h * 0.14);
  const bottom = Math.round(h * 0.74);
  return { k, sw, sx, top, bottom, r: sw / 2 };
}

function draw(ctx, w, h) {
  const { k, sw, sx, top, bottom, r } = geometry(w, h);
  // grass all round, darker in the stone's shadow
  pixels(ctx, w, h, (x, y) => {
    const shade = x > sx + sw && y > top + r && y < bottom + 20 * k ? -0.25 : 0;
    return band(GRASS, Math.max(0, Math.min(1, 0.55 + shade + (hash(x >> 1, y >> 1) - 0.5) * 0.6)), x, y);
  });
  // the headstone: an arch of polished dark stone, its edge bevelled
  const cx = sx + sw / 2;
  for (let y = top - 2; y < bottom; y++) {
    for (let x = sx - 2; x < sx + sw + 2; x++) {
      const inArch = y >= top + r || Math.hypot(x + 0.5 - cx, y + 0.5 - (top + r)) <= r;
      const inner = y >= top + r + 2 || Math.hypot(x + 0.5 - cx, y + 0.5 - (top + r)) <= r - 2;
      const inside = x >= sx && x < sx + sw && inArch;
      if (!inside) continue;
      const edge = !(x >= sx + 2 && x < sx + sw - 2 && inner);
      const tt = edge ? 0.85 : 0.35 + 0.25 * (1 - (x - sx) / sw) + (hash(x >> 2, y >> 2) - 0.5) * 0.12;
      ctx.fillStyle = rgb(band(STONE, tt, x, y));
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // its outline, and a little cross cut in at the top
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(sx - 1, top + r, 1, bottom - top - r);
  ctx.fillRect(sx + sw, top + r, 1, bottom - top - r);
  ctx.fillStyle = rgb([200, 200, 206]);
  ctx.fillRect(cx - 1 * k, top + 6 * k, 2 * k, 12 * k);
  ctx.fillRect(cx - 5 * k, top + 9 * k, 10 * k, 2 * k);
  // the base it stands on
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(sx - 9 * k, bottom - 1, sw + 18 * k, 13 * k);
  ctx.fillStyle = rgb([150, 150, 156]);
  ctx.fillRect(sx - 8 * k, bottom, sw + 16 * k, 11 * k);
  ctx.fillStyle = rgb([176, 176, 182]);
  ctx.fillRect(sx - 8 * k, bottom, sw + 16 * k, 2 * k);
  // fresh red flowers in front of it, and their leaves
  for (let i = 0; i < 18; i++) {
    const fx = sx + (i / 17) * sw + (hash(i, 3) - 0.5) * 6 * k;
    const fy = bottom + 16 * k + (hash(i, 7) - 0.5) * 8 * k;
    ellipse(ctx, fx, fy + 3 * k, 3.2 * k, 2.4 * k, () => [60, 112, 42]);
    ellipse(ctx, fx, fy, 2.4 * k, 2.2 * k, (u, v) => (u * u + v * v > 0.7 ? [150, 30, 40] : [214, 48, 58]));
  }
}

function animate(scene, w, h) {
  const { k, top, r, bottom } = geometry(w, h);
  const cam = scene.cameras.main;
  const line = (text, y, size, italic = false) => scene.add.text(w / 2, y, t(text), {
    fontFamily: italic ? 'Georgia, serif' : FONT, fontStyle: italic ? 'italic' : 'bold', fontSize: `${size * k}px`, color: '#e8e6e0', align: 'center',
  }).setOrigin(0.5, 0).setResolution(Math.max(2, cam.zoom * 1.5)).setDepth(5).setShadow(0, 0.4 * k, '#2a2a30', 0);
  let y = top + r + 2 * k;
  line({ af: 'HIER RUS', en: 'HERE LIES' }, y, 6.5);
  y += 10 * k;
  line({ af: 'JOHANNES DE WET', en: 'JOHANNES DE WET' }, y, 8);
  y += 12 * k;
  line({ af: '1921 – 2004', en: '1921 – 2004' }, y, 6.5);
  y += 12 * k;
  line({ af: 'Boer, oupa en vriend', en: 'Farmer, grandfather and friend' }, y, 5.5, true);
  y += 9 * k;
  line({ af: '“Wie saai, sal maai.”', en: '“Who sows, shall reap.”' }, Math.min(y, bottom - 9 * k), 5.5, true);
  scene.time.delayedCall(1200, () => {
    if (!scene.caption) scene.say({ af: 'Oupa… Oupa het my alles van die plaas geleer. Ek mis Oupa.', en: 'Grandpa… you taught me everything about the farm. I miss you.' });
  });
}

export default { draw, animate };
