// Opens the app without a connection. Each version keeps its own complete copy, saved in one go when the version arrives,
// so the page and its parts always belong together. build.mjs fills in the version and the list of files.
const MINE = 'house-designer-', CACHE = MINE + '__BUILD__', FILES = __FILES__;
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); self.skipWaiting() });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(MINE) && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || !u.href.startsWith(self.registration.scope) || u.pathname.endsWith('/version.json')) return;
  const mine = k => caches.open(CACHE).then(c => c.match(k));
  if (q.mode === 'navigate') { // the newest page, or this version's own when the connection is slow or gone
    const net = fetch(u.href, { cache: 'no-cache' }); net.catch(() => { });
    e.respondWith(mine('./').then(old => old ? Promise.race([net.then(r => r.ok ? r : old), new Promise(ok => setTimeout(ok, 3500, old))]).catch(() => old) : net)); return }
  e.respondWith(mine(q).then(hit => hit || fetch(q))) });
