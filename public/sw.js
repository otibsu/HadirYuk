const CACHE = 'hadiryuk-shell-0.4.2';
const SHELL = ['/', '/icons/logo.svg', '/manifest.webmanifest', '/icons/logo-192.png', '/icons/logo-512.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)));
});
self.addEventListener('message', event => {
  if (event.data === 'ACTIVATE') event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('hadiryuk-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
async function saveCopy(request, response) {
  if (!response.ok || response.redirected || response.type === 'opaque') return;
  try {
    // Clone synchronously before opening the cache or exposing the response.
    const copy = response.clone();
    const cache = await caches.open(CACHE);
    await cache.put(request, copy);
  } catch (error) { console.warn('HadirYuk cache update failed', error); }
}
async function navigation(request) {
  try {
    const response = await fetch(request);
    if (new URL(request.url).pathname === '/' && !new URL(request.url).search) await saveCopy('/', response);
    return response;
  } catch (error) {
    const cached = await caches.match('/');
    return cached || new Response('HadirYuk belum tersedia offline. Hubungkan internet.', {status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}});
  }
}
async function asset(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  await saveCopy(request, response);
  return response;
}
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  // Never cache auth requests, API responses, personal data, or other origins.
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('Authorization')) return;
  if (request.mode === 'navigate') event.respondWith(navigation(request));
  else if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname === '/manifest.webmanifest') event.respondWith(asset(request));
});
