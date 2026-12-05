const CACHE_NAME = 'calcu-tome-v04';

const assetsToCache = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './img/favicon.ico',
  './img/icon-192.png',
  './img/icon-512.png',
  './js/firebase-config.js',
  './js/db_stats.js',
  './js/db_tome.js',
  './js/lang.js',
  './js/ui.js',
  './js/chat.js',
  './js/auth_sync.js',
  './js/script.js'
];

// 1. INSTALL: Ambil aset langsung dari server (lewati HTTP cache browser)
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.all(
        assetsToCache.map((url) => {
          return fetch(new Request(url, { cache: 'reload' }))
            .then((response) => {
              if (!response.ok) throw new Error(`HTTP ${response.status}`);
              return cache.put(url, response);
            })
            .catch((err) => {
              console.error(`PWA gagal menyimpan ke cache: ${url}`, err);
            });
        })
      );
    }).then(() => self.skipWaiting())
  );
});

// 2. ACTIVATE: Hapus cache versi lama dan langsung ambil alih halaman aktif
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// 3. FETCH: Network-First untuk kode (HTML/CSS/JS), Cache-First untuk gambar
self.addEventListener('fetch', (e) => {
  // Hanya tangani GET request dari domain sendiri (abaikan Firebase/CDN luar)
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) {
    return;
  }

  const url = new URL(e.request.url);
  const isImage = /\.(png|jpg|jpeg|gif|svg|webp|ico)$/i.test(url.pathname);

  // A. Cache-First untuk gambar/ikon agar tampilan tetap ringan
  if (isImage) {
    e.respondWith(
      caches.match(e.request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;

        return fetch(e.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(e.request, responseToCache));
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // B. Network-First untuk HTML, CSS, JS, dan JSON agar hasil deploy langsung tampil
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache' })
      .then((networkResponse) => {
        // Tangani jika URL navigasi mengalami redirect (misal tanpa slash di akhir)
        if (e.request.mode === 'navigate' && networkResponse.redirected) {
          return Response.redirect(networkResponse.url, 302);
        }

        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(e.request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        // Fallback ke cache lokal jika perangkat sedang offline
        return caches.match(e.request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          if (e.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
      })
  );
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.action === 'skipWaiting') {
    self.skipWaiting();
  }
});