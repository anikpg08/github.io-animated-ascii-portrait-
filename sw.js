/*
 * Service worker: makes the site installable as an app ("Add to Home
 * screen" / "Install app"). When the site is opened from the installed app,
 * Chrome and Edge allow the music to start automatically with sound.
 *
 * Strategy: network first (so GitHub updates show up straight away), with a
 * cached copy as a fallback when offline. Audio range requests pass through.
 */
const CACHE = 'ascii-portrait-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || req.headers.has('range')) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
