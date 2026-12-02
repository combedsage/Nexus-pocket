/* NEXUS POCKET service worker – offline app-shell + afbeeldingscache (Cache API). */
const VERSION = '__BUILD_VERSION__';
const SHELL = 'nexus-shell-' + VERSION;
const IMAGES = 'nexus-images-v1';
const MAX_IMAGES = 600;
const PRECACHE = self.__PRECACHE__ || ['./'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL).then((c) => c.addAll(PRECACHE.map((p) => new Request(new URL(p, self.registration.scope), { cache: 'reload' }))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('nexus-shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function trimImages() {
  const c = await caches.open(IMAGES);
  const keys = await c.keys();
  if (keys.length > MAX_IMAGES) for (const k of keys.slice(0, keys.length - MAX_IMAGES)) await c.delete(k);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;

  if (sameOrigin && (url.pathname.includes('/api/') || url.pathname.includes('/feeds/'))) return; // relay en feedspiegel: altijd netwerk

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const net = await Promise.race([fetch(req), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3500))]);
        return net;
      } catch {
        const c = await caches.open(SHELL);
        return (await c.match(new URL('./', self.registration.scope))) || (await c.match(new URL('./index.html', self.registration.scope))) || Response.error();
      }
    })());
    return;
  }

  if (sameOrigin) {
    event.respondWith((async () => {
      const cached = await caches.match(req);
      if (cached) return cached;
      const res = await fetch(req);
      if (res.ok) (await caches.open(SHELL)).put(req, res.clone());
      return res;
    })());
    return;
  }

  // Externe nieuwsafbeeldingen: cache-first zodat ze offline zichtbaar blijven.
  if (req.destination === 'image') {
    event.respondWith((async () => {
      const c = await caches.open(IMAGES);
      const hit = await c.match(req, { ignoreVary: true });
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') { c.put(req, res.clone()).then(trimImages).catch(() => {}); }
        return res;
      } catch {
        return new Response('', { status: 504 });
      }
    })());
  }
});

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
  if (event.data && event.data.type === 'clear-images') event.waitUntil(caches.delete(IMAGES));
});
