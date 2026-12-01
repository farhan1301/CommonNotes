// Lets the app open without a connection: pages come from the network when
// possible and from the cache otherwise; built assets (hashed names) are
// cached forever. Supabase and /api calls are never cached.
const CACHE = 'notes-shell-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(['/', '/icon.svg', '/manifest.webmanifest'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  const navigation = request.mode === 'navigate';
  const cached = navigation ? Promise.resolve() : caches.match(request);
  const fetched = cached.then((hit) => hit ? undefined : fetch(request));

  if (navigation || url.pathname.startsWith('/assets/') || url.pathname.endsWith('.png')) {
    // Keep the worker alive for the write while the browser uses the response.
    const key = navigation ? '/' : request;
    event.waitUntil(fetched.then((response) => {
      if (!response?.ok) return;
      const copy = response.clone();
      return caches.open(CACHE).then((cache) => cache.put(key, copy));
    }).catch(() => {}));
  }

  event.respondWith(navigation
    ? fetched.catch(() => caches.match('/'))
    : cached.then((hit) => hit || fetched));
});
