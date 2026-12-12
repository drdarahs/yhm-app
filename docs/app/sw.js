// YHM Coach offline cache, version 202612121452
const CACHE = 'yhm-202612121452';
const FILES = ["./","index.html","fonts.css","manifest.webmanifest","privacypolicy.html","fonts/montserrat-latin-400-normal.woff2","fonts/montserrat-latin-500-normal.woff2","fonts/montserrat-latin-600-normal.woff2","fonts/montserrat-latin-700-normal.woff2","fonts/montserrat-latin-800-normal.woff2","fonts/mukta-devanagari-400-normal.woff2","fonts/mukta-devanagari-500-normal.woff2","fonts/mukta-devanagari-600-normal.woff2","fonts/mukta-devanagari-700-normal.woff2","fonts/mukta-latin-400-normal.woff2","fonts/mukta-latin-500-normal.woff2","fonts/mukta-latin-600-normal.woff2","fonts/mukta-latin-700-normal.woff2","img/avaada-logo.webp","img/avaada.webp","img/ccrf-logo.webp","img/nehru-stadium.webp","img/yhm-logo-dark.webp","img/yhm-logo.webp","img/yhm-mark.webp","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const fresh = e.request.mode === 'navigate' || u.pathname.endsWith('updates.json') || u.pathname.endsWith('index.html');
  if (fresh) {   // network first, so updates arrive; cached copy when offline
    e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
  } else {
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
  }
});
// Push notifications (reminders sent by the YHM push service)
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'YHM Coach', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'YHM Coach', {
    body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: d.tag || undefined, renotify: !!d.tag,
    data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    for (const c of cs) if (c.url.startsWith(self.registration.scope) && 'focus' in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
