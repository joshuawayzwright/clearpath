// Offline support for the web version. The Android app loads files locally and never registers this.
const CACHE='clearpath-v1';
const FILES=['./','index.html','css/app.css','css/fonts.css','js/engine.js','js/game.js','manifest.webmanifest',
  'icons/icon-192.png','icons/icon-512.png','fonts/inter-400.woff2','fonts/inter-500.woff2','fonts/inter-600.woff2','fonts/sora-600.woff2','fonts/sora-700.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim()});
// network first so updates arrive; cache when offline
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
  e.respondWith(fetch(e.request).then(r=>{const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));return r}).catch(()=>caches.match(e.request)))});
