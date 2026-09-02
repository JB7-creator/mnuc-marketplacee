// MNUC Market - built by JBEE Creations
// Clean MVP Architecture - Service Worker

const CACHE_NAME = 'mnuc-market-mvp-v2'; // Bumped version to purge old corrupted caches

// Core assets to pre-cache (kept minimal to avoid install errors)
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/css/style.css'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS)).catch(() => null)
  );
  self.skipWaiting(); // Force the waiting SW to become active immediately
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => 
      Promise.all(keys.map(key => {
        if (key !== CACHE_NAME) {
          return caches.delete(key); // Delete ALL old caches
        }
      }))
    )
  );
  self.clients.claim(); // Take control of all open tabs
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 🚫 BYPASS — Never intercept these domains (OAuth, APIs, CDNs, Images)
  const passthrough = [
    'cdn.jsdelivr.net',
    'supabase.co',
    'fonts.googleapis.com',
    'fonts.gstatic.com',
    'accounts.google.com',
    'mnu.ac.ke',
    'library.mnu.ac.ke',
    'res.cloudinary.com'
  ];

  if (passthrough.some(h => url.hostname.includes(h))) {
    return; // Let the browser handle it natively
  }

  // 🌐 NETWORK-FIRST for HTML, CSS, and JS
  // This ensures users always get the latest UI updates immediately.
  if (event.request.mode === 'navigate' || event.request.destination === 'style' || event.request.destination === 'script') {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseClone));
          return response;
        })
        .catch(() => caches.match(event.request).then(cached => cached || caches.match('/index.html')))
    );
    return;
  }

  // 📦 CACHE-FIRST for Images and other assets (Faster loading)
  event.respondWith(
    caches.match(event.request)
      .then(cached => {
        return cached || fetch(event.request).then(response => {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseClone));
          return response;
        });
      })
      .catch(() => caches.match('/index.html'))
  );
});
self.addEventListener('push', event => {
  let data = { title: 'MNUC Market', body: 'You have a new notification', link: '/' };
  try { data = event.data ? JSON.parse(event.data.text()) : data; } catch (_) {}

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/assets/logo.png',
      badge: '/assets/logo.png',
      data: { link: data.link || '/' },
      vibrate: [200, 100, 200],
      tag: 'mnuc-notif',
      renotify: true
    })
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const link = event.notification.data?.link || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      const existing = list.find(c => c.url.includes('mnucmarketplace.me') && 'focus' in c);
      if (existing) return existing.focus().then(c => c.navigate(link));
      return clients.openWindow(link);
    })
  );
});