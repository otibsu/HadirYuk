// HadirYuk 0.4.10. Build fills this manifest from actual Vite output.
const BUILD = /* BUILD_MANIFEST */ null;
const CACHE = 'hadiryuk-shell-0.4.10-' + (BUILD?.id || 'unbuilt');
const FILES = new Set(BUILD?.files || []);
const PREFIX = 'hadiryuk-shell-';
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    if (!BUILD) throw Error('Build manifest missing');
    const cache = await caches.open(CACHE);
    try {
      // Always fetch the deployed build, not an older HTTP cache. Validate content
      // types to reject a hosting fallback returning HTML for missing JS/CSS.
      for (const path of FILES) {
        const request = new Request(new URL(path, self.location.origin), {cache:'reload',credentials:'omit'});
        const response = await fetch(request);
        const type = response.headers.get('content-type') || '';
        if (!response.ok || response.redirected || (path.startsWith('/assets/') && type.includes('text/html'))) throw Error('Shell asset unavailable: '+path);
        await cache.put(path, response);
      }
    } catch (error) { await caches.delete(CACHE); throw error; }
  })());
});
self.addEventListener('message', event => {
  if (event.data === 'ACTIVATE') event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Keep one previous shell for open tabs. Never delete IndexedDB or other caches.
    const keys = (await caches.keys()).filter(key => key.startsWith(PREFIX) && key !== CACHE);
    await Promise.all(keys.slice(0, Math.max(0, keys.length-1)).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
async function navigation(request) {
  try { return await fetch(request); }
  catch {
    const cache = await caches.open(CACHE);
    return (await cache.match('/index.html')) || new Response('HadirYuk belum tersedia offline. Hubungkan internet.', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  }
}
async function asset(request, path) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(path);
  if (cached) return cached;
  try { return await fetch(request); }
  catch (error) {
    // Hashed assets from an older open tab can be recovered from its previous shell.
    if (path.startsWith('/assets/')) {
      for (const key of (await caches.keys()).filter(k=>k.startsWith(PREFIX)&&k!==CACHE).reverse()) {
        const previous = await (await caches.open(key)).match(path);
        if (previous) return previous;
      }
    }
    throw error;
  }
}
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('Authorization') || url.search) return;
  if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) event.respondWith(navigation(request));
  else if (FILES.has(url.pathname) || url.pathname.startsWith('/assets/')) event.respondWith(asset(request,url.pathname));
});
