/* Kendi's Market — service worker PWA (manual, tanpa dependensi).
 *
 * Strategi:
 * - Navigasi: network dulu, kalau offline tampilkan app shell dari cache.
 * - Aset statis + gambar produk: stale-while-revalidate (tampil dari
 *   cache dulu, lalu diperbarui di belakang layar).
 * - API (/api/): TIDAK pernah di-cache, data toko harus selalu fresh.
 *
 * Kalau service worker ini diubah, naikkan CACHE di bawah (kendi-v2, dst)
 * supaya cache lama dibersihkan saat aktivasi.
 */
const CACHE = 'kendi-v1';
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // API: selalu ke server, jangan sentuh cache.
  if (url.pathname.startsWith('/api/')) return;

  // Navigasi halaman: network dulu, offline -> app shell dari cache.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put('/index.html', copy));
          return response;
        })
        .catch(() => caches.match('/index.html')),
    );
    return;
  }

  // Aset statis + gambar produk (termasuk dari R2): stale-while-revalidate.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && (response.status === 200 || response.type === 'opaque')) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
