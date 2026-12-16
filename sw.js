/* DepEd FY 2026 CSM Portal — service worker
   App-shell cache + offline fallback. Data itself lives in localStorage
   (and optionally Firestore), so a cached shell = the app works offline. */
const VERSION = 'csm-pwa-v1';
const SDK_CACHE = 'firebase-sdk-v1';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './maskable-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== SDK_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if(req.method !== 'GET') return;
  let url;
  try{ url = new URL(req.url); }catch(e){ return; }

  // in-app update checks (?vcheck=…) must always hit the network
  if(url.search && url.search.indexOf('vcheck') !== -1) return;

  // same-origin: navigations = network-first with cached shell fallback
  if(url.origin === self.location.origin){
    if(req.mode === 'navigate'){
      event.respondWith(
        fetch(req).then(res => {
          const copy = res.clone();
          caches.open(VERSION).then(c => c.put('./index.html', copy)).catch(() => {});
          return res;
        }).catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
      );
      return;
    }
    // static files: cache-first, fill from network on miss
    event.respondWith(
      caches.match(req).then(cached => cached || fetch(req).then(res => {
        if(res && res.ok){
          const copy = res.clone();
          caches.open(VERSION).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }))
    );
    return;
  }

  // Firebase SDK from gstatic: cache-first so cloud init works after first load
  if(url.hostname === 'www.gstatic.com' && url.pathname.indexOf('/firebasejs/') !== -1){
    event.respondWith(
      caches.open(SDK_CACHE).then(cache =>
        cache.match(req).then(cached => cached || fetch(req).then(res => {
          if(res && res.ok){
            const copy = res.clone();
            cache.put(req, copy).catch(() => {});
          }
          return res;
        }))
      )
    );
  }
});
