// سيرفس وركر كورة صوت: بيخلي اللعبة تفتح بسرعة وتشتغل من غير نت
const CACHE = 'koora-sawt-v3';
const ASSETS = [
  './', './index.html', './css/app.css', './manifest.webmanifest',
  './js/app.js', './js/audio.js', './js/speak.js', './js/data.js', './js/clubs-real.js',
  './js/clubs-foreign.js', './js/nations.js', './js/league.js', './js/match.js',
  './js/matchui.js', './js/commentary.js', './js/ui.js', './js/career.js',
  './js/extras.js', './js/intl.js', './js/refs.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // كل ملف لوحده عشان لو واحد فشل الباقي يكمل
    await Promise.all(ASSETS.map(async (url) => {
      try { await cache.add(new Request(url, { cache: 'reload' })); } catch (err) {}
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) {
      // نحدّث في الخلفية من غير ما نستنى النت
      e.waitUntil((async () => {
        try {
          const fresh = await fetch(req, { cache: 'no-cache' });
          if (fresh && fresh.ok) await cache.put(req, fresh.clone());
        } catch (err) {}
      })());
      return cached;
    }
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok) cache.put(req, fresh.clone());
      return fresh;
    } catch (err) {
      const fallback = await cache.match('./index.html');
      if (fallback) return fallback;
      return new Response('مفيش نت ومفيش نسخة محفوظة.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
