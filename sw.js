// Lets the app open without internet. Tries for the newest version first, then falls back to the saved copy.
const CACHE = 'healthy-2027';
const FILES = ['./', 'styles.css', 'manifest.webmanifest', 'js/app.js', 'js/art.js', 'js/cloud.js', 'js/config.js', 'js/dates.js', 'js/logic.js', 'js/plan.js', 'js/store.js', 'fonts/gloock.woff2', 'fonts/figtree.woff2', 'fonts/reenie.woff2', 'icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
