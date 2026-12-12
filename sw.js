// Offline support: keep the app files cached; serve them from the cache and refresh them in the background.
// AI API calls (other origins) always go straight to the network.
const CACHE = 'pptx-reader-v3';
const SHARE = 'pptx-reader-share';  // holds a file shared to the app until the page imports it
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== SHARE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Android "Share > PPTX Reader" (e.g. from WhatsApp) posts the file here.
  if (e.request.method === 'POST' && url.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      const file = (await e.request.formData()).get('deck');
      if (file && file.size) {
        const cache = await caches.open(SHARE);
        await cache.put('./shared-deck', new Response(file, { headers: { 'x-name': encodeURIComponent(file.name || 'shared.deck') } }));
      }
      return Response.redirect('./?shared=1', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || fresh;
  }));
});
