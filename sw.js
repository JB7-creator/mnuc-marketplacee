// MNUC Market - built by JBEE Creations (bildadtechnologies.co.ke)
// CODEX FIX: Replaced dash with ASCII in service worker header comment.
// Last updated: May 2025
// DO NOT remove Firebase config - keys are domain-restricted
// CODEX FIX: Replaced dash with ASCII in Firebase config warning comment.
const CACHE_NAME = 'mnuc-market-v1780261446554';
// CODEX FIX: Bumped local service-worker cache after premium browse update.
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/events.html',
  '/deals.html',
  '/privacy.html',
  '/terms.html',
  '/404.html',
  'https://mnu.ac.ke/wp-content/uploads/2022/02/cropped-mamangina_1.png'
  // CODEX FIX: Removed missing local hero asset from the precache list.
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS)).catch(() => null));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // ✅ PASSTHROUGH — never intercept these
  const passthrough = [
    'cdn.jsdelivr.net',
    'cdn.tailwindcss.com',
    'supabase.co',
    'fonts.googleapis.com',
    'fonts.gstatic.com',
    'accounts.google.com',
    'mnu.ac.ke',
    'library.mnu.ac.ke',
  ];

  if (passthrough.some(h => url.hostname.includes(h))) {
    return; // Don't call event.respondWith() — let browser handle it
  }

  // Your existing cache-first logic only for local assets
  event.respondWith(
    caches.match(event.request)
      .then(cached => cached || fetch(event.request))
      .catch(() => caches.match('/offline.html'))
  );
});