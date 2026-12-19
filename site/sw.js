// Boer Johan's old service worker lived here, looking after everything under
// the site (Boer Pietman's pages too). Each game has its own now, in its own
// folder (johan/, pietman/). This one replaces the old one once: it drops the
// old offline copy and unregisters itself.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('farm-walk-')).map((k) => caches.delete(k)));
    await self.registration.unregister();
  })());
});
