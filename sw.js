
const CACHE_NAME = 'blindspot-v5.0.14';

const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

// INSTALL: Download new files and activate the new worker
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

// ACTIVATE: Remove old BLINDSPOT caches and take control
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter(key =>
            key.startsWith('blindspot-') && key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// FETCH: Always check the network first for HTML pages.
// This prevents an old cached index.html from being served.
self.addEventListener('fetch', (e) => {
  const request = e.request;
  const url = new URL(request.url);

  if (
    url.hostname.includes('supabase.co') ||
    url.pathname.includes('/functions/v1/')
  ) return;

  if (request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  // HTML navigation: network first, cache fallback for offline use
  if (request.mode === 'navigate') {
    e.respondWith(
      fetch(new Request(request, { cache: 'no-cache' }))
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache =>
              cache.put('./index.html', copy)
            );
          }
          return response;
        })
        .catch(async () => {
          return await caches.match(request) ||
                 await caches.match('./index.html') ||
                 Response.error();
        })
    );
    return;
  }

  // Other files: use current cache first, then network
  e.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;

      const response = await fetch(request);

      if (response.ok) {
        cache.put(request, response.clone());
      }

      return response;
    })
  );
});

// PUSH NOTIFICATION LISTENER
self.addEventListener('push', function(event) {
  if (event.data) {
    const data = event.data.json();

    const options = {
      body: data.body,
      icon: './icon-192.png',
      badge: './icon-192.png',
      vibrate: [100, 50, 100]
    };

    event.waitUntil(
      self.registration.showNotification(data.title, options)
    );
  }
});

// NOTIFICATION CLICK
self.addEventListener('notificationclick', function(event) {
  event.notification.close();

  event.waitUntil(
    clients.openWindow('/')
  );
});
