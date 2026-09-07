/**
 * პირადი ფინანსები - Service Worker
 * უზრუნველყოფს ოფლაინ მუშაობას ჰოსტინგის გარემოში.
 * ქეშავს მხოლოდ აპლიკაციის სტატიკურ ფაილებს და არასოდეს მომხმარებლის ამონაწერებს.
 */
const CACHE_NAME = 'pf-app-v1';

const STATIC_ASSETS = [
  './',
  './index.html',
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

self.addEventListener('fetch', (event) => {
  // მხოლოდ GET მოთხოვნები
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request).then((networkResponse) => {
        // თუ წარმატებული რესურსია, ვინახავთ ქეშში
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      });
    }).catch(() => {
      // Offline fallback
      if (event.request.mode === 'navigate') {
        return caches.match('./index.html');
      }
    })
  );
});
