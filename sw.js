// KOVA Print Studio offline support.
// The studio page is fetched fresh when online and served from this cache when offline.
// Fonts and the smart background remover files are kept after their first download.
const CACHE = 'kova-print-v1';
const CORE = ['/', '/index.html', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.pathname.startsWith('/api/')) return;
  const page = r.mode === 'navigate' || (u.origin === location.origin && (u.pathname === '/' || u.pathname.endsWith('.html')));
  if (page) {
    e.respondWith(fetch(r).then((res) => { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(r, cp)); return res; })
      .catch(() => caches.match(r).then((m) => m || caches.match('/index.html'))));
    return;
  }
  const keep = u.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname) || /(jsdelivr\.net|staticimgly\.com)$/.test(u.hostname);
  if (!keep) return;
  e.respondWith(caches.match(r).then((m) => m || fetch(r).then((res) => { if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(r, cp)); } return res; })));
});
