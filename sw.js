const CACHE_NAME = 'calcu-tome-v04';

const assetsToCache = [
  './',
  './index.html',
  './css/style.css',
  './img/icon-192.png',
  './img/icon-512.png',
  './js/firebase-config.js',
  './js/db_stats.js',
  './js/db_tome.js',
  './js/lang.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.all(
        assetsToCache.map((url) => {
          return cache.add(url).catch((err) => {
            console.error(`❌ PWA gagal menyimpan file ini ke cache (Kemungkinan 404/Salah Jalur): ${url}`, err);
          });
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (!e.request.url.startsWith(self.location.origin)) {
    return;
  }

  e.respondWith(
    caches.match(e.request).then((cachedResponse) => {
      
      const fetchPromise = fetch(e.request).then((networkResponse) => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }

        const responseToCache = networkResponse.clone();

        caches.open(CACHE_NAME).then((cache) => {
          cache.put(e.request, responseToCache);
        });

        return networkResponse;
      }).catch(() => {
        console.log("Mode Offline Aktif untuk asset: " + e.request.url);
      });

      return cachedResponse || fetchPromise;
    })
  );
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.action === 'skipWaiting') {
    self.skipWaiting();
  }
});
