// Copies the app to dist/designer/ and gives this version its number (from the files themselves: no change, no update).
import { cpSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const from = fileURLToPath(new URL('./', import.meta.url)), to = fileURLToPath(new URL('../dist/designer/', import.meta.url)), SKIP = ['build.mjs', 'README.md'];
const all = (d = '') => readdirSync(from + d).sort().flatMap(f => statSync(from + d + f).isDirectory() ? all(d + f + '/') : [d + f]).filter(f => !SKIP.includes(f));
const files = all(), h = createHash('sha1'); for (const f of files) h.update(f).update(readFileSync(from + f)); const build = h.digest('hex').slice(0, 10);
rmSync(to, { recursive: true, force: true }); cpSync(from, to, { recursive: true, filter: f => !SKIP.some(s => f.endsWith('/' + s)) });
const offline = ['./', ...files.filter(f => !['index.html', 'sw.js'].includes(f) && !f.endsWith('.txt')).map(f => f.endsWith('.js') ? `${f}?v=${build}` : f)];
for (const f of ['index.html', 'phone.js', 'sw.js']) writeFileSync(to + f, readFileSync(to + f, 'utf8').replaceAll('__BUILD__', build).replace('__FILES__', JSON.stringify(offline)));
writeFileSync(to + 'version.json', JSON.stringify({ build })); console.log(`designer ${build}: ${files.length} files`);
