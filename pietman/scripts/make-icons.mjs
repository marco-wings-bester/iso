// Boer Pietman's app icon: Pietman himself (icon-pietman.svg, drawn by hand)
// in front of the farm (public/assets/laventel.jpg: the windmill, the hills
// and the road). Writes public/icons/. From the repository's top folder:
//   node pietman/scripts/make-icons.mjs
//
// The drawing is 640 across; the ordinary icon shows its middle 512, and the
// maskable one (which a phone cuts to a circle or a rounded square) all of
// it, so what matters stays inside the cut.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const at = path => fileURLToPath(new URL(path, import.meta.url));
const svg = readFileSync(at('icon-pietman.svg'), 'utf8');
const farm = readFileSync(at('../public/assets/laventel.jpg')).toString('base64');
// the piece of the farm picture behind the ordinary icon (of its 720 across)
const VIEW = { x: 112, y: 122, size: 480 };

// (new names whenever the icon changes: phones go by the name to see that
// there's a new one)
const ICONS = [
  { file: 'pietman-192.png', size: 192 },
  { file: 'pietman-512.png', size: 512 },
  { file: 'pietman-maskable-512.png', size: 512, all: true },
  { file: 'pietman-apple-180.png', size: 180 },
];

const browser = await chromium.launch();
for (const { file, size, all } of ICONS) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const k = size / (all ? 640 : 512); // page px per drawing unit
  const off = all ? 0 : -64 * k;
  const p = 512 / VIEW.size; // drawing units per picture px
  await page.setContent(`<style>*{margin:0}body{overflow:hidden}.d{position:absolute;left:${off}px;top:${off}px;width:${640 * k}px;height:${640 * k}px}</style>
    <img class="d" style="width:${720 * p * k}px;height:auto;left:${off + (64 - VIEW.x * p) * k}px;top:${off + (64 - VIEW.y * p) * k}px" src="data:image/jpeg;base64,${farm}">
    ${svg.replace('<svg ', '<svg class="d" ')}`);
  await page.waitForFunction(() => document.querySelector('img').complete);
  await page.screenshot({ path: at(`../public/icons/${file}`) });
  await page.close();
}
await browser.close();
