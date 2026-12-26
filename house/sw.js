// Opens the house without a connection. With one, it asks for the newest version first and falls back to the saved copy when that is slow.
const MINE='vleesbaai-house-',CACHE=MINE+'43a66b6a',FILES=['./','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith(MINE)&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
const keep=(key,r)=>{if(r&&(r.ok||r.type==='opaque')){const c=r.clone();return caches.open(CACHE).then(k=>k.put(key,c)).then(()=>r)}return r};
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET')return;
  if(u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){e.respondWith(caches.match(q).then(r=>r||fetch(q).then(r=>keep(q,r))));return}
  if(!u.href.startsWith(self.registration.scope))return;
  const key=q.mode==='navigate'?'./':q,net=fetch(u.href,{cache:'no-cache'}).then(r=>keep(key,r));e.waitUntil(net.catch(()=>{}));
  e.respondWith(caches.match(key).then(old=>old?Promise.race([net.then(r=>r.ok?r:old),new Promise(ok=>setTimeout(ok,3000,old))]).catch(()=>old):net))});
