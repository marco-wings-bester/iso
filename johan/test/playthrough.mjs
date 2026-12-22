// Plays Boer Johan from Monday to Sunday, the way a player would (tapping
// what's there: test/week.js), before every publish (.github/workflows/
// deploy.yml). Fails, saying where, if Johan gets stuck, if the game breaks,
// or if someone says something that makes no sense that day. It plays the
// built game (npm run build first), twice: right through the week, and with
// each day begun from the day select; owning up to Wiesie and not; in
// Afrikaans and in English.
//
//   npm test                         build, and play both
//   node johan/test/playthrough.mjs --dev --only 3 --lines --pictures some/folder
//                                    the source as it is, Thursday only, with
//                                    all that's said, and pictures
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer, preview } from 'vite';
import { chromium } from 'playwright';

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? null : process.argv[i + 1] ?? true;
};
const flag = name => process.argv.includes(`--${name}`);
const here = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const root = fileURLToPath(new URL('..', import.meta.url));
const pictures = arg('pictures');
const only = arg('only')?.split(',').map(Number);
if (pictures) mkdirSync(pictures, { recursive: true });

const RUNS = [
  { name: 'the whole week, owning up to Wiesie (Afrikaans)', lang: 'af', hints: 'none', told: true },
  { name: 'each day from the day select, keeping mum (English)', lang: 'en', hints: 'explicit', told: false, select: true },
].filter((_, i) => !arg('run') || Number(arg('run')) === i + 1);

const server = flag('dev')
  ? await (await createServer({ root, server: { port: 5198 }, logLevel: 'error' })).listen()
  : await preview({ root, preview: { port: 5198 }, logLevel: 'error' });
const url = `${server.resolvedUrls.local[0]}?playthrough`;
const browser = await chromium.launch();
let failed = false;

for (const run of RUNS) {
  console.log(`\n▶ ${run.name}`);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: pictures ? 2 : 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.setDefaultTimeout(0);
  await page.addInitScript(`window.playErrors = [];
    window.addEventListener('error', e => window.playErrors.push(e.error?.stack ?? e.message));
    window.addEventListener('unhandledrejection', e => window.playErrors.push(e.reason?.stack ?? String(e.reason)));
    localStorage.setItem('farm-walk-settings', ${JSON.stringify(JSON.stringify({ v: 3, lang: run.lang, hints: run.hints }))});`);
  await page.addInitScript(here('./clock.js'));
  await page.exposeFunction('progress', text => console.log(`  ${text}`));
  // (the welcome card, which the player would close first)
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: '#welcome { display: none !important }' }))));
  await page.exposeFunction('takePicture', name => page.screenshot({ path: `${pictures}/${run.lang}-${name}.png` }));
  const began = Date.now();
  try {
    await page.goto(url);
    await page.addScriptTag({ content: here('./player.js') });
    await page.addScriptTag({ content: here('./week.js') });
    const { problems, lines } = await page.evaluate(opts => window.playWeek(opts), { ...run, only, pictures: !!pictures });
    if (flag('lines')) lines.forEach(l => console.log(`    ${l.day} ${l.place} ${l.name ? `${l.name}: ` : ''}${l.text.replaceAll('\n', ' ')}`));
    if (problems.length) {
      failed = true;
      problems.forEach(p => console.log(`  ✗ ${p}`));
    } else console.log(`  ✓ played through in ${Math.round((Date.now() - began) / 1000)} s`);
  } catch (e) {
    failed = true;
    console.log(`  ✗ ${e.message.replace(/^page\.evaluate: (Error: )?/, '')}`);
    if (pictures) await page.screenshot({ path: `${pictures}/${run.lang}-stuck.png` });
  }
  await context.close();
}
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
