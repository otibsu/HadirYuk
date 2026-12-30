// HadirYuk 0.8.2. Build fills this manifest from actual Vite output.
const BUILD = /* BUILD_MANIFEST */ null;
const BASE = BUILD?.base || '/';
const ASSETS = BASE+'assets/';
const FILES = new Set(BUILD?.files || []);
const PREFIX = BASE==='/'?'hadiryuk-shell-':'hadiryuk-shell-path-'+encodeURIComponent(BASE)+'-';
const CACHE = PREFIX+'0.8.2-'+(BUILD?.id || 'unbuilt');
const belongsToScope = key => key.startsWith(PREFIX) && (BASE!=='/' || !key.startsWith('hadiryuk-shell-path-'));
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
        if (!response.ok || response.redirected || (path.startsWith(ASSETS) && type.includes('text/html'))) throw Error('Shell asset unavailable: '+path);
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
    const keys = (await caches.keys()).filter(key => belongsToScope(key) && key !== CACHE);
    await Promise.all(keys.slice(0, Math.max(0, keys.length-1)).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
async function cachedIndex() {
  try { return await (await caches.open(CACHE)).match(BASE+'index.html'); }
  catch { return undefined; }
}
async function navigation(request) {
  try {
    const response=await fetch(request,{cache:'no-store'});
    // A transient hosting 5xx may reuse the last verified static shell.
    // Never replace auth/permission/not-found responses with cached HTML.
    return response.status>=500 ? ((await cachedIndex()) || response) : response;
  } catch {
    return (await cachedIndex()) || new Response('HadirYuk belum tersedia offline. Hubungkan internet.', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  }
}
function usableAsset(response,path){
  return response?.ok&&!response.redirected&&(!path.startsWith(ASSETS)||!(response.headers.get('content-type')||'').toLowerCase().includes('text/html'));
}
async function asset(request, path) {
  try {
    const cached=await (await caches.open(CACHE)).match(path);
    if(usableAsset(cached,path))return cached;
    // Exact hashed file only: old tabs may request chunks removed by a new deploy.
    // Resolve the preserved shell before the network returns 404 or a HTML fallback.
    if(path.startsWith(ASSETS)){
      for(const key of (await caches.keys()).filter(k=>belongsToScope(k)&&k!==CACHE).reverse()){
        const previous=await (await caches.open(key)).match(path);
        if(usableAsset(previous,path))return previous;
      }
    }
  }catch {/* Cache errors must not stop the network fallback. */}
  const response=await fetch(request);
  if(path.startsWith(ASSETS)&&response.ok&&!usableAsset(response,path)){
    return new Response('Aset aplikasi tidak tersedia. Muat ulang HadirYuk.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  }
  return response;
}
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('Authorization') || url.search) return;
  if (request.mode === 'navigate' && (url.pathname === BASE || url.pathname === BASE+'index.html')) event.respondWith(navigation(request));
  else if (FILES.has(url.pathname) || url.pathname.startsWith(ASSETS)) event.respondWith(asset(request,url.pathname));
});
