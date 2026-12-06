// Bộ nhớ đệm để app mở được cả khi mạng yếu. Dữ liệu luôn ưu tiên bản mới nhất từ mạng.
const CACHE = 'tsh-v1';
const SHELL = ['./', 'app.html', 'index.html', 'css/style.css', 'js/app.js', 'js/analysis.js', 'js/lunar.js', 'data/embed.js', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
