// سيرفس وركر كورة صوت: بيخلي اللعبة تفتح بسرعة وتشتغل من غير نت
const CACHE = 'koora-sawt-v70';
const ASSETS = [
  './', './index.html', './css/app.css', './manifest.webmanifest',
  './js/app.js', './js/audio.js', './js/speak.js', './js/data.js', './js/clubs-real.js',
  './js/clubs-foreign.js', './js/clubs-div2.js', './js/nations.js', './js/league.js', './js/match.js',
  './js/matchui.js', './js/commentary.js', './js/ui.js', './js/screens.js', './js/listen.js', './js/career.js',
  './js/extras.js', './js/intl.js', './js/refs.js', './js/server.js',
  './js/clock.js', './js/deterministic.js', './js/continental.js', './js/confed.js', './js/joboffers.js', './js/board.js', './js/discipline.js', './js/staff.js', './js/salaries.js', './js/appeals.js', './js/boardmeeting.js', './js/postmatch.js', './js/federation.js', './js/draws.js', './js/hostcup.js', './js/shop.js', './js/studio.js', './js/world.js', './js/version.js', './js/ritual.js', './js/atmosphere.js', './js/stories.js', './js/season.js', './js/players.js', './js/fedcase.js', './js/tv.js', './js/weather.js', './js/pressure.js',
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
  // وقت السيرفر ما بيتحفظش في الكاش أبدًا
  if (url.pathname.indexOf('/api/') === 0) return;
  // النت الأول دايمًا (عشان النسخة الجديدة توصل فورًا)، والكاش بديل لما النت يقطع
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(req, { cache: 'no-cache' });
      if (fresh && fresh.ok) cache.put(req, fresh.clone());
      return fresh;
    } catch (err) {
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      const fallback = await cache.match('./index.html');
      if (fallback) return fallback;
      return new Response('مفيش نت ومفيش نسخة محفوظة.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
