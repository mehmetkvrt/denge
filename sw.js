importScripts('./version.js');
const CACHE = 'rise-life-shell-' + VERSION;
const FILES = [
  './',
  './index.html',
  './styles.css',
  './premium.css',
  './manifest.webmanifest',
  './icon.svg',
  './icon-180.png',
  './metinler.js',
  './version.js',
  './src/catalog.js',
  './src/backup.js',
  './src/storage.js',
  './src/sleep.js',
  './src/economy.js',
  './src/life-review.js',
  './src/activities.js',
  './src/stats.js',
  './app.js',
  './src/dashboard.js',
  './rise-life.js',
];
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        c.addAll(
          FILES.map((path) => new Request(new URL(path, self.registration.scope), { cache: 'reload' })),
        ),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('rise-life-shell-') && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (e) => {
  const req = e.request,
    url = new URL(req.url);
  if (
    req.method !== 'GET' ||
    url.origin !== location.origin ||
    !req.url.startsWith(self.registration.scope)
  )
    return;
  e.respondWith(
    (async () => {
      const c = await caches.open(CACHE),
        cached = await c.match(req);
      if (cached && !url.pathname.endsWith('/metinler.js')) return cached;
      try {
        const r = await fetch(req);
        if (r.ok && url.pathname.endsWith('/metinler.js')) await c.put(req, r.clone());
        return r;
      } catch {
        return cached || (req.mode === 'navigate' ? await c.match('./index.html') : Response.error());
      }
    })(),
  );
});
self.addEventListener('message', (event) => {
  if (event.data?.type === 'RISE_VERSION') {
    event.source?.postMessage({ type: 'RISE_VERSION', version: VERSION });
  }
});
