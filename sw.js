/* Офлайн-кэш оболочки. Лента и каталог — сеть с запасным кэшем, чтобы видеть свежее. */
const SHELL = 'narynke-shell-v2';
const DATA = 'narynke-data-v2';
const SHELL_URLS = [
  './', './index.html', './css/style.css', './js/config.js', './js/strings.js',
  './js/core.js', './js/data.js', './js/feed.js', './js/app.js',
  './vendor/fuse.min.js', './favicon.svg', './manifest.webmanifest'
];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_URLS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== SHELL && k !== DATA).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isData = /\/data\/(feed|catalog)\.json$/.test(url.pathname);
  if (isData) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const copy = fresh.clone();
        caches.open(DATA).then((c) => c.put(req, copy));
        return fresh;
      } catch (e) {
        const hit = await caches.match(req);
        if (hit) return hit;
        throw e;
      }
    })());
    return;
  }
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
