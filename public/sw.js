const SHELL_CACHE = 'gialaxy-shell-v1';
const MEDIA_CACHE = 'gialaxy-media-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.add('/').catch(() => {}))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key.startsWith('gialaxy-shell-') && key !== SHELL_CACHE) {
              return caches.delete(key);
            }
            // Explicitly preserve gialaxy-media-v1 across shell cache cleanups
            if (key === MEDIA_CACHE) {
              return Promise.resolve(false);
            }
            return Promise.resolve(false);
          }),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isNextFlightRequest(request) {
  return (
    request.headers.has('RSC') ||
    request.headers.has('Next-Router-State-Tree') ||
    request.headers.has('Next-Router-Prefetch')
  );
}

function isCacheableStudyNavigation(pathname) {
  return pathname === '/' || pathname.startsWith('/study/');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept API routes or Next.js App Router flight/RSC requests
  if (url.pathname.startsWith('/api/') || isNextFlightRequest(request)) {
    return;
  }

  // Runtime cache-first for visited /_next/static/* immutable chunks
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.open(SHELL_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((response) => {
            if (response && response.ok) {
              cache.put(request, response.clone()).catch(() => {});
            }
            return response;
          });
        }),
      ),
    );
    return;
  }

  // Network-first with cached HTML fallback strictly for document navigations on / and /study/*
  if (request.mode === 'navigate' && isCacheableStudyNavigation(url.pathname)) {
    event.respondWith(
      caches.open(SHELL_CACHE).then((cache) =>
        fetch(request)
          .then((response) => {
            if (response && response.ok) {
              cache.put(url.pathname, response.clone()).catch(() => {});
            }
            return response;
          })
          .catch(() =>
            cache.match(url.pathname).then((cachedExact) => {
              if (cachedExact) return cachedExact;
              return cache.match('/').then((cachedHome) => {
                if (cachedHome) return cachedHome;
                return new Response(
                  '<!doctype html><html><body><h1>Offline</h1><p>Reconnect briefly to load this study page.</p></body></html>',
                  { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
                );
              });
            }),
          ),
      ),
    );
  }
});
