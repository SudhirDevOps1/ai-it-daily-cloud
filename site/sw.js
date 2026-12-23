const CACHE_NAME = 'ai-it-daily-v6';
const CORE_ASSETS = [
  './',
  './index.html',
  './about.html',
  './assets/styles.css',
  './assets/app.js',
  './assets/favicon.svg',
  './site.webmanifest',
  './images/ecosystem-architecture.png',
  './images/security-architecture.png',
  './brand-icon.png',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './favicon.svg',
  './favicon.ico',
  './favicon-32x32.png',
  './favicon-16x16.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for editions.json and HTML so daily updates always show fresh
  if (url.pathname.endsWith('editions.json') || req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // Cache-first for static icons and shell assets
  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req))
  );
});
