const CACHE = 'nagahama-kaihin-v1';
const PRECACHE = [
  '/',
  '/index.html',
  '/favicon.svg',
  '/site.webmanifest',
  '/images/og-nagahama.jpg',
  '/images/nagahama-hero.webp',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Keep the map out of both cache fallback paths, including non-navigation GETs.
  if ([
    '/atami-travel-map/',
    '/atami-travel-map',
    '/atami-travel-map.html',
    '/atami-travel-map/index.html',
  ].includes(url.pathname)) {
    event.respondWith(
      fetch(req, { cache: 'no-store' }).catch(() => new Response(
        '<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>観光マップを表示できません</title><h1>観光マップを表示できません</h1><p>通信環境を確認し、オンラインで再読み込みしてください。</p></html>',
        {
          status: 503,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex',
          },
        }
      ))
    );
    return;
  }

  // Network-first for page navigations, fall back to cache.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('/index.html')))
    );
    return;
  }

  // Cache-first for static assets.
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        const isStatic =
          res.ok &&
          (url.pathname.startsWith('/_astro/') ||
            url.pathname.startsWith('/images/') ||
            url.pathname.endsWith('.webmanifest') ||
            url.pathname === '/favicon.svg');
        if (isStatic) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
