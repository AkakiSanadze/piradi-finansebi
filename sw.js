/**
 * პირადი ფინანსები - Service Worker
 * უზრუნველყოფს ოფლაინ მუშაობას ჰოსტინგის გარემოში.
 * ქეშავს მხოლოდ აპლიკაციის სტატიკურ ფაილებს და არასოდეს მომხმარებლის ამონაწერებს.
 *
 * სტრატეგია: Network-First JS/CSS-ისთვის (კოდის ცვლილებები მყისიერად ამოქმედდეს),
 * Cache-First ვენდორ ბიბლიოთეკებისთვის (იშვიათად იცვლება).
 */
const CACHE_NAME = 'pf-app-v15';

const STATIC_ASSETS = [
  './',
  './index.html',
  './favicon.ico',
  './favicon.svg',
  './apple-touch-icon.png',
  './icons/icon-16.png',
  './icons/icon-32.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './manifest.webmanifest',
  './css/main.css',
  './css/components.css',
  './css/mobile.css',
  './vendor/xlsx.full.min.js',
  './vendor/pdf-text-extractor.js',
  './vendor/pdf.min.js',
  './vendor/pdf.worker.min.js',
  './js/core/money.js',
  './js/core/models.js',
  './js/core/state.js',
  './js/storage/memory-fallback.js',
  './js/storage/idb.js',
  './js/demo/demo-data.js',
  './js/import/file-readers.js',
  './js/import/bank-parsers.js',
  './js/import/generic-mapper.js',
  './js/import/deduplicator.js',
  './js/import/auto-categorizer.js',
  './js/ui/components.js',
  './js/ui/router.js',
  './js/ui/dashboard.js',
  './js/ui/transactions-ui.js',
  './js/ui/accounts-ui.js',
  './js/ui/budgets-ui.js',
  './js/ui/goals-ui.js',
  './js/ui/import-ui.js',
  './js/ui/backup-ui.js',
  './js/app.js'
];

// ვენდორ ფაილები იშვიათად იცვლება — cache-first
const VENDOR_PATHS = ['/vendor/'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

/**
 * ვენდორ ბიბლიოთეკებისთვის Cache-First (იშვიათად იცვლება).
 * ყველა სხვა რესურსისთვის Network-First (კოდის ცვლილებები მყისიერად ჩაიტვირთოს).
 */
self.addEventListener('fetch', (event) => {
  // მხოლოდ GET მოთხოვნები
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  const isVendor = VENDOR_PATHS.some(p => url.pathname.includes(p));

  if (isVendor) {
    // Cache-First ვენდორებისთვის
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        });
      }).catch(() => {
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
      })
    );
  } else {
    // Network-First ყველა სხვა რესურსისთვის (JS, CSS, HTML)
    event.respondWith(
      fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      }).catch(() => {
        // ოფლაინ Fallback — ვცდით ქეშიდან
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
      })
    );
  }
});
